import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {SHOWROOM_BACKGROUND_SPECS} from '../sim/carCustomization';
import {
  createEquirectangularHdrDataTexture,
  encodeRadianceHdrBuffer,
  inspectHdrImageStats,
  parseRadianceHdrBuffer,
  renderOutdoorSkyHdrImage,
  renderShowroomBackgroundHdrImage,
  renderStudioCycloramaHdrImage,
} from './hdriEnvironment';

test('Studio cyclorama HDRI produces true >1.0 EV specular softboxes over dark contrast base', () => {
  const img = renderStudioCycloramaHdrImage(128, 64);
  const stats = inspectHdrImageStats(img);

  assert.equal(img.width, 128);
  assert.equal(img.height, 64);
  assert.equal(img.data.length, 128 * 64 * 3);
  for (let i = 0; i < img.data.length; i++) {
    assert.ok(Number.isFinite(img.data[i]) && img.data[i] >= 0);
  }
  // Overhead softboxes & asymmetric key bank must far exceed 1.0 SDR ceiling
  assert.ok(
    stats.peakLuminance > 6.0,
    `Expected studio HDR peak > 6.0 EV, got ${stats.peakLuminance}`
  );
  // Dark studio surround keeps average scene irradiance controlled
  assert.ok(
    stats.meanLuminance > 0.25 && stats.meanLuminance < 2.2,
    `Expected balanced mean studio irradiance, got ${stats.meanLuminance}`
  );
});

test('Outdoor sky HDRI adapts across daytime and night weather without NaNs', () => {
  const dayImg = renderOutdoorSkyHdrImage(0x2563a8, 0xbfe0f7, 0x455f43, 0xfff4dc, 0.0, 128, 64);
  const nightImg = renderOutdoorSkyHdrImage(0x070d1a, 0x16243d, 0x0a0f18, 0xcbd5e1, 0.92, 128, 64);

  const dayStats = inspectHdrImageStats(dayImg);
  const nightStats = inspectHdrImageStats(nightImg);

  assert.ok(dayStats.peakLuminance > 6.0, `Expected daytime solar HDR peak > 6.0, got ${dayStats.peakLuminance}`);
  assert.ok(nightStats.peakLuminance > 1.2, `Expected night moon/sky HDR peak > 1.2, got ${nightStats.peakLuminance}`);
  assert.ok(dayStats.meanLuminance > nightStats.meanLuminance);
});

test('All showroom background presets render valid HDR equirectangular fields', () => {
  for (const spec of Object.values(SHOWROOM_BACKGROUND_SPECS)) {
    const img = renderShowroomBackgroundHdrImage(spec, 96, 48);
    const stats = inspectHdrImageStats(img);
    for (let i = 0; i < img.data.length; i++) {
      assert.ok(Number.isFinite(img.data[i]) && img.data[i] >= 0, `Non-finite HDR pixel on ${spec.id}`);
    }
    assert.ok(
      stats.peakLuminance > 1.5,
      `Showroom HDRI ${spec.id} peak luminance should exceed SDR (> 1.5), got ${stats.peakLuminance}`
    );
  }
});

test('Radiance .hdr RGBE codec round-trips cleanly through Three.js HDRLoader', () => {
  const img = renderStudioCycloramaHdrImage(64, 32);
  const hdrBuffer = encodeRadianceHdrBuffer(img);
  const headerPrefix = new TextDecoder().decode(new Uint8Array(hdrBuffer, 0, 11));
  assert.equal(headerPrefix, '#?RADIANCE\n');

  const tex = parseRadianceHdrBuffer(hdrBuffer, THREE.FloatType);
  try {
    assert.equal(tex.image.width, 64);
    assert.equal(tex.image.height, 32);
    assert.equal(tex.type, THREE.FloatType);
    assert.equal(tex.colorSpace, THREE.LinearSRGBColorSpace);
    assert.equal(tex.mapping, THREE.EquirectangularReflectionMapping);

    const parsedData = tex.image.data as Float32Array;
    let parsedPeak = 0;
    for (let i = 0; i < parsedData.length; i += 4) {
      const lum = 0.2126 * parsedData[i] + 0.7152 * parsedData[i + 1] + 0.0722 * parsedData[i + 2];
      if (lum > parsedPeak) parsedPeak = lum;
    }
    assert.ok(parsedPeak > 6.0, `Parsed .hdr texture lost HDR peak luminance: ${parsedPeak}`);
  } finally {
    tex.dispose();
  }
});

test('createEquirectangularHdrDataTexture produces WebGL2 HalfFloatType bottom-up equirect texture', () => {
  const img = renderOutdoorSkyHdrImage(0x2563a8, 0xbfe0f7, 0x455f43, 0xfff4dc, 0.0, 64, 32);
  const tex = createEquirectangularHdrDataTexture(img, false);
  try {
    assert.equal(tex.type, THREE.HalfFloatType);
    assert.equal(tex.colorSpace, THREE.LinearSRGBColorSpace);
    assert.equal(tex.mapping, THREE.EquirectangularReflectionMapping);
    assert.equal(tex.flipY, false);
    assert.ok(tex.image.data instanceof Uint16Array);
    assert.equal(tex.image.data.length, 64 * 32 * 4);

    // Row 0 is nadir (ground bounce), top row (height - 1) is sky zenith
    const nadirB = THREE.DataUtils.fromHalfFloat(tex.image.data[2]);
    const zenithOffset = (31 * 64 + 32) * 4;
    const zenithB = THREE.DataUtils.fromHalfFloat(tex.image.data[zenithOffset + 2]);
    assert.ok(zenithB > nadirB, `Expected zenith blue (${zenithB}) > nadir blue (${nadirB})`);
  } finally {
    tex.dispose();
  }
});
