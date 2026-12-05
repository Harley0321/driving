import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  buildNormalMapFromHeightfield,
  createAlcantaraPBRMaps,
  createSeatLeatherPBRMaps,
  type SeatStitchStyle,
} from './materials';

test('buildNormalMapFromHeightfield encodes flat surfaces to neutral +Z tangent normal and slopes cleanly', () => {
  const size = 16;
  const flat = new Float32Array(size * size).fill(0.5);
  const flatTex = buildNormalMapFromHeightfield(flat, size, 4.0);
  assert.equal(flatTex.colorSpace, THREE.NoColorSpace);
  assert.equal(flatTex.wrapS, THREE.RepeatWrapping);
  assert.equal(flatTex.wrapT, THREE.RepeatWrapping);

  const flatData = flatTex.image.data as Uint8Array;
  // Middle pixel of flat heightfield has normal (0, 0, 1) -> (128, 128, 255)
  const midIdx = (8 * size + 8) * 4;
  assert.equal(flatData[midIdx], 128);
  assert.equal(flatData[midIdx + 1], 128);
  assert.equal(flatData[midIdx + 2], 255);
  assert.equal(flatData[midIdx + 3], 255);

  // Sloped +X ramp: height rises left-to-right, so tangent normal tilts toward -X (R < 128)
  const ramp = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      ramp[y * size + x] = x / size;
    }
  }
  const rampTex = buildNormalMapFromHeightfield(ramp, size, 4.0);
  const rampData = rampTex.image.data as Uint8Array;
  assert.ok(rampData[midIdx] < 120, 'Positive X height slope tilts normal -X');
  assert.equal(rampData[midIdx + 1], 128);
  assert.ok(rampData[midIdx + 2] > 180, 'Normal Z component stays strongly positive');

  flatTex.dispose();
  rampTex.dispose();
});

test('createSeatLeatherPBRMaps produces valid linear normal/roughness maps and sRGB albedo with leather & stitch detail', () => {
  const styles: SeatStitchStyle[] = [
    'quilted_diamond',
    'ribbed_sport',
    'bolster',
    'smooth_nappa',
  ];

  for (const style of styles) {
    const maps = createSeatLeatherPBRMaps(style, 4);
    assert.equal(maps.colorMap.colorSpace, THREE.SRGBColorSpace);
    assert.equal(maps.normalMap.colorSpace, THREE.NoColorSpace);
    assert.equal(maps.roughnessMap.colorSpace, THREE.NoColorSpace);

    assert.equal(maps.normalMap.wrapS, THREE.RepeatWrapping);
    assert.equal(maps.normalMap.wrapT, THREE.RepeatWrapping);
    assert.equal(maps.normalMap.image.width, 256);
    assert.equal(maps.normalMap.image.height, 256);

    const nData = maps.normalMap.image.data as Uint8Array;
    const rData = maps.roughnessMap.image.data as Uint8Array;

    let minZ = 255;
    let sumZ = 0;
    let minR = 255;
    let maxR = 0;
    let minRough = 255;
    let maxRough = 0;

    const total = 256 * 256;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const nxByte = nData[p];
      const nzByte = nData[p + 2];
      const roughByte = rData[p];

      if (nzByte < minZ) minZ = nzByte;
      sumZ += nzByte;
      if (nxByte < minR) minR = nxByte;
      if (nxByte > maxR) maxR = nxByte;
      if (roughByte < minRough) minRough = roughByte;
      if (roughByte > maxRough) maxRough = roughByte;
    }

    assert.ok(
      minZ > 128,
      `${style}: tangent-space normal Z channel must remain front-facing (>128), got ${minZ}`
    );
    assert.ok(
      sumZ / total > 215,
      `${style}: average normal Z should stay cleanly forward-facing`
    );
    assert.ok(
      maxR - minR > 25,
      `${style}: normal map X channel must encode distinct leather grain and seam slopes`
    );
    assert.ok(
      maxRough - minRough > 20,
      `${style}: roughnessMap must distinguish matte seams/pores from satin leather grain`
    );

    maps.colorMap.dispose();
    maps.normalMap.dispose();
    maps.roughnessMap.dispose();
  }
});

test('seat leather PBR generator supports 512px close-up maps for zoom inspection', () => {
  const maps = createSeatLeatherPBRMaps('smooth_nappa', 8, 512);
  assert.equal(maps.colorMap.image.width, 512);
  assert.equal(maps.normalMap.image.width, 512);
  assert.equal(maps.roughnessMap.image.width, 512);
  assert.equal(maps.aoMap.image.width, 512);
  assert.equal(maps.colorMap.colorSpace, THREE.SRGBColorSpace);
  assert.equal(maps.normalMap.colorSpace, THREE.NoColorSpace);
  maps.colorMap.dispose();
  maps.normalMap.dispose();
  maps.roughnessMap.dispose();
  maps.aoMap.dispose();
});

test('createAlcantaraPBRMaps produces plush micro-suede maps with high roughness and forward-facing normals', () => {
  const maps = createAlcantaraPBRMaps(4);
  assert.equal(maps.colorMap.colorSpace, THREE.SRGBColorSpace);
  assert.equal(maps.normalMap.colorSpace, THREE.NoColorSpace);
  assert.equal(maps.roughnessMap.colorSpace, THREE.NoColorSpace);
  const size = maps.normalMap.image.width;
  assert.equal(size, 256);
  assert.equal(maps.normalMap.image.height, 256);

  const nData = maps.normalMap.image.data as Uint8Array;
  const rData = maps.roughnessMap.image.data as Uint8Array;
  let minZ = 255;
  let minRough = 255;
  let maxRough = 0;

  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    if (nData[p + 2] < minZ) minZ = nData[p + 2];
    if (rData[p] < minRough) minRough = rData[p];
    if (rData[p] > maxRough) maxRough = rData[p];
  }

  assert.ok(minZ > 128, `Alcantara normal Z should stay front-facing, got ${minZ}`);
  assert.ok(minRough >= 195, `Alcantara roughness should stay velvety matte (>=195), got ${minRough}`);
  assert.ok(maxRough <= 255 && maxRough - minRough >= 10);

  maps.colorMap.dispose();
  maps.normalMap.dispose();
  maps.roughnessMap.dispose();
});
