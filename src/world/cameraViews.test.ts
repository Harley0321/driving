import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DRIVING_CAMERA_POV_ORDER,
  getNextDrivingCameraPov,
  isExteriorCameraPov,
  isValidDrivingCameraPov,
  solveExteriorChaseCameraPose,
  solveExteriorChaseCameraPoseInto,
} from './cameraViews';

test('driving camera POV cycling and validation covers cockpit, chase, and far_chase', () => {
  assert.deepEqual(DRIVING_CAMERA_POV_ORDER, ['cockpit', 'chase', 'far_chase']);
  assert.equal(getNextDrivingCameraPov('cockpit'), 'chase');
  assert.equal(getNextDrivingCameraPov('chase'), 'far_chase');
  assert.equal(getNextDrivingCameraPov('far_chase'), 'cockpit');

  assert.equal(isExteriorCameraPov('cockpit'), false);
  assert.equal(isExteriorCameraPov('chase'), true);
  assert.equal(isExteriorCameraPov('far_chase'), true);

  assert.equal(isValidDrivingCameraPov('chase'), true);
  assert.equal(isValidDrivingCameraPov('invalid'), false);
});

test('solveExteriorChaseCameraPose frames full car cleanly behind and above the vehicle', () => {
  const chase = solveExteriorChaseCameraPose({
    pov: 'chase',
    carLengthM: 4.6,
    carWidthM: 1.98,
    carHeightM: 1.24,
    aspect: 16 / 9,
    speedNorm: 0,
  });
  const far = solveExteriorChaseCameraPose({
    pov: 'far_chase',
    carLengthM: 4.6,
    carWidthM: 1.98,
    carHeightM: 1.24,
    aspect: 16 / 9,
    speedNorm: 0,
  });

  // Camera sits outside and behind the rear bumper (+Z) and above the roof
  assert.ok(chase.position[2] > 4.6 * 0.5 + 2.5);
  assert.ok(chase.position[1] > 1.24 + 0.5);
  assert.ok(far.position[2] > chase.position[2]);
  assert.ok(far.position[1] > chase.position[1]);
  assert.ok(chase.lookAt[2] < 0, 'Look target is ahead of car center to show track ahead');
});

test('solveExteriorChaseCameraPose respects orbit yaw/pitch without clipping below asphalt', () => {
  const sideOrbit = solveExteriorChaseCameraPose({
    pov: 'chase',
    carLengthM: 4.8,
    carWidthM: 2.0,
    carHeightM: 1.28,
    aspect: 16 / 9,
    speedNorm: 0.4,
    orbitYawRad: Math.PI * 0.5,
    orbitPitchRad: 0.95,
  });

  assert.ok(Math.abs(sideOrbit.position[0]) > 3.5);
  assert.ok(sideOrbit.position[1] >= 0.42, 'Camera never dips below road level');
});

test('solveExteriorChaseCameraPose pulls back in portrait viewports so full car stays framed', () => {
  const landscape = solveExteriorChaseCameraPose({
    pov: 'chase',
    carLengthM: 4.7,
    carWidthM: 2.02,
    carHeightM: 1.25,
    aspect: 16 / 9,
    speedNorm: 0,
  });
  const portrait = solveExteriorChaseCameraPose({
    pov: 'chase',
    carLengthM: 4.7,
    carWidthM: 2.02,
    carHeightM: 1.25,
    aspect: 9 / 16,
    speedNorm: 0,
  });

  assert.ok(portrait.position[2] > landscape.position[2]);
  assert.ok(portrait.fovDeg > landscape.fovDeg);
});

test('solveExteriorChaseCameraPoseInto reuses its position and look-at arrays', () => {
  const input = {
    pov: 'chase' as const,
    carLengthM: 4.6,
    carWidthM: 1.98,
    carHeightM: 1.24,
    aspect: 16 / 9,
    speedNorm: 0.35,
    chaseLagYawRad: -0.08,
    orbitYawRad: 0.12,
    orbitPitchRad: 0.04,
  };
  const expected = solveExteriorChaseCameraPose(input);
  const out = {position: [0, 0, 0] as [number, number, number], lookAt: [0, 0, 0] as [number, number, number], fovDeg: 0};
  const position = out.position;
  const lookAt = out.lookAt;
  const actual = solveExteriorChaseCameraPoseInto(out, input);
  assert.equal(actual, out);
  assert.equal(actual.position, position);
  assert.equal(actual.lookAt, lookAt);
  assert.deepEqual(actual, expected);
});
