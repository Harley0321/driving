import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {
  SHOWROOM_ORBIT_RADIUS_M,
  SHOWROOM_STAGE_Z,
  getShowroomCameraPose,
  getShowroomHeightBoost,
  getShowroomOrbitPose,
  type ShowroomCameraPreset,
} from './showroomCamera';

test('getShowroomCameraPose computes finite positions and distinct framing across all 34 cars and presets', () => {
  const presets: ShowroomCameraPreset[] = ['hero', 'profile', 'rear', 'cabin'];
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const hero = getShowroomCameraPose('hero', car);
    assert.equal(hero.autoRotate, true);
    assert.equal(hero.turntableAngleRad, null);
    assert.equal(hero.fovDeg, 38);

    for (const preset of presets) {
      const pose = getShowroomCameraPose(preset, car);
      assert.equal(pose.preset, preset);
      assert.ok(pose.fovDeg >= 35 && pose.fovDeg <= 65);
      for (const n of [...pose.position, ...pose.lookAt]) {
        assert.ok(Number.isFinite(n), `${car.id}.${preset} coordinate must be finite`);
      }
      assert.ok(pose.position[2] > pose.lookAt[2], 'Camera must remain in front of turntable center');
      if (preset !== 'hero') {
        assert.equal(pose.autoRotate, false);
        assert.notEqual(pose.turntableAngleRad, null);
      }
    }
  }

  const cabinPose = getShowroomCameraPose('cabin', CAR_PRESETS.pagani);
  const heroPose = getShowroomCameraPose('hero', CAR_PRESETS.pagani);
  assert.ok(cabinPose.position[2] < heroPose.position[2], 'Cabin peek moves closer to the turntable');
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.rolls_cullinan), 0.26);
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.maybach_gls600), 0.26);
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.bentley_bentayga), 0.26);
});

test('getShowroomOrbitPose orbits smoothly 360 degrees at constant corridor-safe radius for all cars', () => {
  const angles = [0, Math.PI * 0.25, Math.PI * 0.5, Math.PI, Math.PI * 1.5, Math.PI * 2];
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    for (const angle of angles) {
      const orbit = getShowroomOrbitPose(angle, car);
      const dx = orbit.position[0] - orbit.lookAt[0];
      const dz = orbit.position[2] - SHOWROOM_STAGE_Z;
      const radius = Math.hypot(dx, dz);
      assert.ok(
        Math.abs(radius - SHOWROOM_ORBIT_RADIUS_M) < 1e-6,
        `${car.id} orbit radius must stay invariant around stage center`
      );
      assert.ok(
        Math.abs(orbit.position[0]) < 4.5,
        `${car.id} camera X stays safely inside roadside guardrails`
      );
      assert.ok(
        orbit.position[1] > orbit.lookAt[1] && orbit.position[1] < 2.2,
        `${car.id} orbit elevation stays cleanly above ground and below studio lights`
      );
    }

    const start = getShowroomOrbitPose(0, car);
    const fullTurn = getShowroomOrbitPose(Math.PI * 2, car);
    assert.ok(Math.abs(start.position[0] - fullTurn.position[0]) < 1e-6);
    assert.ok(Math.abs(start.position[2] - fullTurn.position[2]) < 1e-6);
  }
});
