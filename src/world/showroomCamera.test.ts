import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {
  DEFAULT_SHOWROOM_ZOOM,
  MAX_SHOWROOM_ZOOM,
  MIN_SHOWROOM_ZOOM,
  SHOWROOM_CYCLORAMA_SAFE_RADIUS_M,
  SHOWROOM_ORBIT_RADIUS_M,
  SHOWROOM_STAGE_Z,
  clampShowroomZoomFactor,
  getShowroomCameraPose,
  getShowroomHeightBoost,
  getShowroomOrbitPose,
  solveShowroomCameraFrame,
  type ShowroomCameraPreset,
} from './showroomCamera';

test('getShowroomCameraPose computes finite positions and distinct framing across all 44 cars and presets', () => {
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

  const cabinPose = getShowroomCameraPose('cabin', CAR_PRESETS.veltari_solen);
  const heroPose = getShowroomCameraPose('hero', CAR_PRESETS.veltari_solen);
  assert.ok(cabinPose.position[2] < heroPose.position[2], 'Cabin peek moves closer to the turntable');
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.margrave_bastion), 0.26);
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.eisenhart_colossus), 0.26);
  assert.equal(getShowroomHeightBoost(CAR_PRESETS.margrave_savile), 0.26);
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

test('solveShowroomCameraFrame pulls portrait camera back inside cyclorama bounds so full car fits horizontally', () => {
  const mobileAspect = 390 / 844;
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const hero = getShowroomCameraPose('hero', car);

    const desktopFrame = solveShowroomCameraFrame({
      position: hero.position,
      lookAt: hero.lookAt,
      fovDeg: hero.fovDeg,
      aspect: 1440 / 900,
      carLengthM: car.lengthM,
      preset: 'hero',
    });
    assert.deepEqual(desktopFrame.position, hero.position);
    assert.deepEqual(desktopFrame.lookAt, hero.lookAt);
    assert.equal(desktopFrame.fovDeg, hero.fovDeg);

    const mobileFrame = solveShowroomCameraFrame({
      position: hero.position,
      lookAt: hero.lookAt,
      fovDeg: hero.fovDeg,
      aspect: mobileAspect,
      carLengthM: car.lengthM,
      preset: 'hero',
    });
    const dist = Math.hypot(
      mobileFrame.position[0] - hero.lookAt[0],
      mobileFrame.position[1] - hero.lookAt[1],
      mobileFrame.position[2] - hero.lookAt[2]
    );
    const radialXZ = Math.hypot(
      mobileFrame.position[0],
      mobileFrame.position[2] - SHOWROOM_STAGE_Z
    );
    assert.ok(
      radialXZ <= SHOWROOM_CYCLORAMA_SAFE_RADIUS_M,
      `${car.id} portrait camera radialXZ (${radialXZ.toFixed(2)}m) must stay inside cyclorama safe radius`
    );
    const halfFovRad = (mobileFrame.fovDeg * Math.PI) / 360;
    const horizontalSpan = 2 * dist * Math.tan(halfFovRad) * mobileAspect;
    assert.ok(
      horizontalSpan >= car.lengthM * 1.15,
      `${car.id} horizontal span (${horizontalSpan.toFixed(2)}m) must fit car length (${car.lengthM}m)`
    );
    assert.ok(mobileFrame.position[1] >= 0.92, `${car.id} camera height stays above showroom floor`);
  }

  const cabinPose = getShowroomCameraPose('cabin', CAR_PRESETS.bellerive_lumiere);
  const mobileCabin = solveShowroomCameraFrame({
    position: cabinPose.position,
    lookAt: cabinPose.lookAt,
    fovDeg: cabinPose.fovDeg,
    aspect: mobileAspect,
    carLengthM: CAR_PRESETS.bellerive_lumiere.lengthM,
    preset: 'cabin',
  });
  const cabinDist = Math.hypot(
    mobileCabin.position[0] - cabinPose.lookAt[0],
    mobileCabin.position[1] - cabinPose.lookAt[1],
    mobileCabin.position[2] - cabinPose.lookAt[2]
  );
  assert.ok(cabinDist <= 5.0, `Cabin mobile view stays close (${cabinDist.toFixed(2)}m)`);

  // Verify car sits lower (centered in open stage window) on both mobile portrait and mobile landscape
  const sampleHero = getShowroomCameraPose('hero', CAR_PRESETS.bellerive_lumiere);
  const portraitCentered = solveShowroomCameraFrame({
    position: sampleHero.position,
    lookAt: sampleHero.lookAt,
    fovDeg: sampleHero.fovDeg,
    aspect: 390 / 844,
    carLengthM: CAR_PRESETS.bellerive_lumiere.lengthM,
    preset: 'hero',
    mobileLayout: true,
  });
  assert.ok(
    portraitCentered.lookAt[1] > sampleHero.lookAt[1] + 0.8 &&
      portraitCentered.position[1] > portraitCentered.lookAt[1],
    'Mobile portrait raises lookAt.y and camera.y to lower the car into center stage'
  );

  const landscapeCentered = solveShowroomCameraFrame({
    position: sampleHero.position,
    lookAt: sampleHero.lookAt,
    fovDeg: sampleHero.fovDeg,
    aspect: 844 / 390,
    carLengthM: CAR_PRESETS.bellerive_lumiere.lengthM,
    preset: 'hero',
    mobileLayout: true,
  });
  assert.ok(
    landscapeCentered.lookAt[1] > sampleHero.lookAt[1] + 0.8 &&
      landscapeCentered.position[1] > landscapeCentered.lookAt[1],
    'Mobile landscape raises lookAt.y and camera.y to lower the car below the top header card'
  );
});

test('clampShowroomZoomFactor and solveShowroomCameraFrame smoothly zoom inside cyclorama bounds', () => {
  assert.equal(clampShowroomZoomFactor(Number.NaN), DEFAULT_SHOWROOM_ZOOM);
  assert.equal(clampShowroomZoomFactor(0.1), MIN_SHOWROOM_ZOOM);
  assert.equal(clampShowroomZoomFactor(4.0), MAX_SHOWROOM_ZOOM);
  assert.equal(clampShowroomZoomFactor(0.5, 'cabin'), 0.78);
  assert.equal(clampShowroomZoomFactor(2.0, 'cabin'), 1.30);

  const hero = getShowroomCameraPose('hero', CAR_PRESETS.veltari_solen);
  const normal = solveShowroomCameraFrame({
    position: hero.position,
    lookAt: hero.lookAt,
    fovDeg: hero.fovDeg,
    aspect: 16 / 9,
    carLengthM: CAR_PRESETS.veltari_solen.lengthM,
    preset: 'hero',
    zoomFactor: 1.0,
  });
  assert.deepEqual(normal.position, hero.position);

  const zoomedIn = solveShowroomCameraFrame({
    position: hero.position,
    lookAt: hero.lookAt,
    fovDeg: hero.fovDeg,
    aspect: 16 / 9,
    carLengthM: CAR_PRESETS.veltari_solen.lengthM,
    preset: 'hero',
    zoomFactor: 0.65,
  });
  const zoomedOut = solveShowroomCameraFrame({
    position: hero.position,
    lookAt: hero.lookAt,
    fovDeg: hero.fovDeg,
    aspect: 390 / 844,
    carLengthM: CAR_PRESETS.veltari_solen.lengthM,
    preset: 'hero',
    mobileLayout: true,
    zoomFactor: 1.48,
  });

  const distNormal = Math.hypot(
    normal.position[0] - normal.lookAt[0],
    normal.position[1] - normal.lookAt[1],
    normal.position[2] - normal.lookAt[2]
  );
  const distIn = Math.hypot(
    zoomedIn.position[0] - zoomedIn.lookAt[0],
    zoomedIn.position[1] - zoomedIn.lookAt[1],
    zoomedIn.position[2] - zoomedIn.lookAt[2]
  );
  assert.ok(distIn < distNormal * 0.75, 'Zooming in moves camera smoothly closer');

  const radialOutXZ = Math.hypot(
    zoomedOut.position[0],
    zoomedOut.position[2] - SHOWROOM_STAGE_Z
  );
  assert.ok(
    radialOutXZ <= SHOWROOM_CYCLORAMA_SAFE_RADIUS_M,
    `Zoomed-out mobile portrait radialXZ (${radialOutXZ.toFixed(2)}m) stays inside cyclorama`
  );
  assert.ok(zoomedOut.position[1] >= 0.78, 'Zoomed camera stays safely above floor');
});


