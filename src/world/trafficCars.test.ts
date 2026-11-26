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
    for (const [key, geo] of Object.entries(geoSet)) {
      const pos = geo.getAttribute('position');
      assert.ok(pos && pos.count > 12, `${spec.id}.${key} should contain vertices`);
      geo.dispose();
    }

    const wheel = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM);
    assert.ok(wheel.tireGeo.getAttribute('position').count > 20);
    assert.ok(wheel.rimGeo.getAttribute('position').count > 20);
    assert.ok(wheel.brakeGeo.getAttribute('position').count > 12);
    wheel.tireGeo.dispose();
    wheel.rimGeo.dispose();
    wheel.brakeGeo.dispose();
  }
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
