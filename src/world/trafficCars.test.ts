import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TRAFFIC_CAR_FLEET,
  buildTrafficCarGeometries,
  buildWheelArchetype,
  computeTrafficLightingLevels,
} from './trafficCars';

test('all 8 traffic fleet specs build sculpted body, glasshouse, trim, chrome, and LED light geometries', () => {
  assert.equal(TRAFFIC_CAR_FLEET.length, 8);
  const styles = new Set(TRAFFIC_CAR_FLEET.map((c) => c.style));
  assert.deepEqual(styles, new Set(['sedan', 'suv', 'supercar', 'coupe']));

  for (const spec of TRAFFIC_CAR_FLEET) {
    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.bodyGeo.computeBoundingBox();
    geoSet.glassGeo.computeBoundingBox();
    const bodyWidth =
      (geoSet.bodyGeo.boundingBox?.max.x ?? 0) - (geoSet.bodyGeo.boundingBox?.min.x ?? 0);
    const glassWidth =
      (geoSet.glassGeo.boundingBox?.max.x ?? 0) - (geoSet.glassGeo.boundingBox?.min.x ?? 0);
    assert.ok(
      bodyWidth > glassWidth,
      `${spec.id} lower body (${bodyWidth.toFixed(2)}m) should be wider than tucked greenhouse (${glassWidth.toFixed(2)}m)`
    );

    for (const [key, geo] of Object.entries(geoSet)) {
      const pos = geo.getAttribute('position');
      assert.ok(pos && pos.count > 12, `${spec.id}.${key} should contain vertices`);
      for (let i = 0; i < pos.count; i++) {
        assert.ok(
          Number.isFinite(pos.getX(i)) &&
            Number.isFinite(pos.getY(i)) &&
            Number.isFinite(pos.getZ(i)),
          `${spec.id}.${key} vertex ${i} must be finite`
        );
      }
      geo.dispose();
    }

    const wheel = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM, spec.wheelStyle);
    assert.ok(wheel.tireGeo.getAttribute('position').count > 20);
    assert.ok(wheel.rimGeo.getAttribute('position').count > 20);
    assert.ok(wheel.brakeGeo.getAttribute('position').count > 12);
    assert.ok(wheel.caliperGeo.getAttribute('position').count > 12);
    wheel.tireGeo.dispose();
    wheel.rimGeo.dispose();
    wheel.brakeGeo.dispose();
    wheel.caliperGeo.dispose();
  }

  const wheelCounts = new Set<number>();
  for (const style of [
    'prism_5',
    'helix_10',
    'aero_blade',
    'mesh_14',
    'monolith_disc',
    'forged_6',
    'drift_dish_5',
    'rally_multi_12',
  ] as const) {
    const wheel = buildWheelArchetype(0.36, 0.3, style);
    const rimPos = wheel.rimGeo.getAttribute('position');
    assert.ok(rimPos && rimPos.count > 40, `Wheel style ${style} must build detailed rim geometry`);
    wheelCounts.add(rimPos.count);
    wheel.tireGeo.dispose();
    wheel.rimGeo.dispose();
    wheel.brakeGeo.dispose();
    wheel.caliperGeo.dispose();
  }
  assert.ok(wheelCounts.size >= 5, 'Distinct wheel styles should produce varied spoke counts');
});

test('traffic headlight & taillight levels scale realistically between daylight, sunset, fog, and night', () => {
  const day = computeTrafficLightingLevels(0, 'clear', false);
  const fog = computeTrafficLightingLevels(0, 'fog', false);
  const sunset = computeTrafficLightingLevels(0.18, 'clear', true);
  const night = computeTrafficLightingLevels(1.0, 'clear', false);

  assert.ok(night.headlightEmissive > sunset.headlightEmissive);
  assert.ok(sunset.headlightEmissive > day.headlightEmissive);
  assert.ok(fog.headlightEmissive > day.headlightEmissive);
  assert.ok(night.headlightPoolOpacity > day.headlightPoolOpacity);
  assert.ok(night.taillightBrakeEmissive > night.taillightIdleEmissive);
});
