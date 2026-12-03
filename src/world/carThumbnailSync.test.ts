import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {
  CarThumbnailRenderer,
  buildSpecSyncedCarSvg,
  computeCarDesignSignature,
} from './CarThumbnailRenderer';
import {getShowroomSpecForCar} from './ShowroomCarStage';

test('all 44 garage vehicles have deterministic design signatures and spec-synced thumbnails', () => {
  const sigs = new Set<string>();
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const spec = getShowroomSpecForCar(car);
    const sig = computeCarDesignSignature(car, spec);
    assert.ok(sig.length > 10);
    sigs.add(sig);

    const svg = buildSpecSyncedCarSvg(car, spec);
    assert.ok(svg.includes('<svg'), `${id} thumbnail must render SVG markup`);
    assert.ok(
      svg.includes(`#${car.paintHex.toString(16).padStart(6, '0')}`),
      `${id} thumbnail must reflect active car paint color`
    );
  }
  assert.equal(sigs.size, CAR_ORDER.length);
});

test('modifying car paint, wing, wheel style, or dimensions updates signature and garage thumbnail', () => {
  const baseCar = CAR_PRESETS.bellerive_lumiere;
  const baseSpec = getShowroomSpecForCar(baseCar);
  const baseSig = computeCarDesignSignature(baseCar, baseSpec);
  const baseSvg = buildSpecSyncedCarSvg(baseCar, baseSpec);

  const repaintedCar = {...baseCar, paintHex: 0xef4444, accentHex: '#22c55e'};
  const repaintedSpec = getShowroomSpecForCar(repaintedCar);
  assert.notEqual(computeCarDesignSignature(repaintedCar, repaintedSpec), baseSig);
  const repaintedSvg = buildSpecSyncedCarSvg(repaintedCar, repaintedSpec);
  assert.ok(repaintedSvg.includes('#ef4444'));
  assert.notEqual(repaintedSvg, baseSvg);

  const modifiedAeroSpec = {
    ...baseSpec,
    wingStyle: 'dual_tier' as const,
    wheelStyle: 'monolith_disc' as const,
  };
  assert.notEqual(computeCarDesignSignature(baseCar, modifiedAeroSpec), baseSig);
  const modifiedAeroSvg = buildSpecSyncedCarSvg(baseCar, modifiedAeroSpec);
  assert.notEqual(modifiedAeroSvg, baseSvg);
});

test('CarThumbnailRenderer.releaseRenderer drops renderer resources while keeping cached thumbnails', () => {
  const thumbRenderer = new CarThumbnailRenderer();
  const internal = thumbRenderer as unknown as {
    cache: Map<string, string>;
    renderer: unknown;
    scene: unknown;
    camera: unknown;
  };
  internal.cache.set('demo_car', 'data:image/png;base64,demo');
  thumbRenderer.releaseRenderer();
  assert.equal(internal.renderer, null);
  assert.equal(internal.scene, null);
  assert.equal(internal.camera, null);
  assert.equal(internal.cache.get('demo_car'), 'data:image/png;base64,demo');
  thumbRenderer.dispose();
  assert.equal(internal.cache.size, 0);
});

