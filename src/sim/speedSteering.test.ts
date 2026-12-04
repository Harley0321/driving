import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRoadSteerKinematics,
  computeRoadSteerKinematicsInto,
  computeSpeedSteeringProfile,
  createSteeringProfileScratch,
  shapeAnalogSteering,
  shapeAnalogSteeringInto,
  stepKeyboardSteering,
  stepKeyboardSteeringInto,
} from './speedSteering';

test('steering sensitivity scales response rate and authority within safe bounds', () => {
  const lowSens = computeSpeedSteeringProfile(80, 350, 'touch', true, 1.0, 0.5);
  const midSens = computeSpeedSteeringProfile(80, 350, 'touch', true, 1.0, 1.0);
  const highSens = computeSpeedSteeringProfile(80, 350, 'touch', true, 1.0, 2.0);

  assert.ok(highSens.turnInRatePerSec > midSens.turnInRatePerSec);
  assert.ok(midSens.turnInRatePerSec > lowSens.turnInRatePerSec);
  assert.ok(highSens.maxSteerScale > lowSens.maxSteerScale);
  assert.ok(highSens.maxSteerScale <= 1.0);
});

test('touch steering profile responds briskly without sluggish lag and dampens at top speed', () => {
  const cityTouch = shapeAnalogSteering({
    rawAxis: 0.85,
    deadzone: 0.01,
    previousSteer: 0,
    dt: 0.016,
    speedKmh: 60,
    topSpeedKmh: 360,
    source: 'touch',
    enabled: true,
    sensitivity: 1.0,
  });

  // In a single 16ms frame, responsive touch slewing should cover a meaningful initial step
  assert.ok(
    cityTouch.steer > 0.2,
    `touch steering should feel immediate instead of sluggish (got ${cityTouch.steer})`
  );

  const highSpeedTouch = computeSpeedSteeringProfile(310, 360, 'touch', true, 1.0, 1.0);
  const lowSpeedTouch = computeSpeedSteeringProfile(30, 360, 'touch', true, 1.0, 1.0);
  assert.ok(
    highSpeedTouch.maxSteerScale < lowSpeedTouch.maxSteerScale,
    'high speed still tapers max steer authority for highway/straight stability'
  );
});

test('stepKeyboardSteering centers faster than turn-in and scales with sensitivity', () => {
  const normalStep = stepKeyboardSteering({
    currentSteer: 0,
    rawSteerDir: 1,
    dt: 0.05,
    speedKmh: 90,
    topSpeedKmh: 360,
    enabled: true,
    sensitivity: 1.0,
  });
  const sensitiveStep = stepKeyboardSteering({
    currentSteer: 0,
    rawSteerDir: 1,
    dt: 0.05,
    speedKmh: 90,
    topSpeedKmh: 360,
    enabled: true,
    sensitivity: 1.8,
  });

  assert.ok(sensitiveStep.steer > normalStep.steer);

  const recenter = stepKeyboardSteering({
    currentSteer: 0.6,
    rawSteerDir: 0,
    dt: 0.1,
    speedKmh: 120,
    topSpeedKmh: 360,
    enabled: true,
    sensitivity: 1.0,
  });
  assert.ok(recenter.steer < 0.3, 'releasing key should snap-center smoothly');
});

test('computeRoadSteerKinematics scales steering yaw rate cleanly with sensitivity', () => {
  const base = computeRoadSteerKinematics({
    steer: 0.25,
    speedMs: 16,
    carId: 'bellerive_lumiere',
    driveMode: 'sport',
    isRace: true,
    speedSensitiveEnabled: true,
    sensitivity: 1.0,
  });
  const sharp = computeRoadSteerKinematics({
    steer: 0.25,
    speedMs: 16,
    carId: 'bellerive_lumiere',
    driveMode: 'sport',
    isRace: true,
    speedSensitiveEnabled: true,
    sensitivity: 1.6,
  });
  assert.ok(Math.abs(sharp.yawRateRadSec) > Math.abs(base.yawRateRadSec));
  assert.ok(sharp.maxSteerAngleRad > base.maxSteerAngleRad);
});

test('touch steering keeps linear center curve and zero-alloc scratch helpers match outputs', () => {
  const touchLowSpeed = computeSpeedSteeringProfile(25, 340, 'touch', true, 1.0, 1.0);
  const touchHighSpeed = computeSpeedSteeringProfile(220, 340, 'touch', true, 1.0, 1.0);
  assert.equal(touchLowSpeed.centerExpo, 1.0);
  assert.equal(touchHighSpeed.centerExpo, 1.0);

  const analogOut = {
    steer: 0,
    targetSteer: 0,
    profile: createSteeringProfileScratch(),
  };
  const analogAlloc = shapeAnalogSteering({
    rawAxis: 0.72,
    deadzone: 0.004,
    previousSteer: 0.05,
    dt: 0.016,
    speedKmh: 65,
    topSpeedKmh: 340,
    source: 'touch',
    enabled: true,
    sensitivity: 1.1,
  });
  const analogZero = shapeAnalogSteeringInto(
    analogOut,
    0.72,
    0.004,
    0.05,
    0.016,
    65,
    340,
    'touch',
    true,
    1.0,
    1.1
  );
  assert.equal(analogZero.steer, analogAlloc.steer);
  assert.equal(analogZero.profile.maxSteerScale, analogAlloc.profile.maxSteerScale);

  const kbOut = {
    steer: 0,
    profile: createSteeringProfileScratch(),
  };
  const kbAlloc = stepKeyboardSteering({
    currentSteer: 0.1,
    rawSteerDir: 1,
    dt: 0.016,
    speedKmh: 80,
    topSpeedKmh: 340,
    enabled: true,
    sensitivity: 1.2,
  });
  const kbZero = stepKeyboardSteeringInto(
    kbOut,
    0.1,
    1,
    0.016,
    80,
    340,
    true,
    1.0,
    1.2
  );
  assert.equal(kbZero.steer, kbAlloc.steer);
  assert.equal(kbZero.profile.maxSteerScale, kbAlloc.profile.maxSteerScale);
});


test('computeRoadSteerKinematicsInto reuses its supplied result object', () => {
  const expected = computeRoadSteerKinematics({
    steer: 0.25,
    speedMs: 16,
    carId: 'bellerive_lumiere',
    driveMode: 'sport',
    isRace: true,
    speedSensitiveEnabled: true,
    sensitivity: 1.2,
  });
  const out = {
    maxSteerAngleRad: 0,
    steerAngleRad: 0,
    yawRateRadSec: 0,
    stabilityDampRate: 0,
  };
  const actual = computeRoadSteerKinematicsInto(
    out,
    0.25,
    16,
    'bellerive_lumiere',
    'sport',
    true,
    true,
    1.2
  );
  assert.equal(actual, out);
  assert.deepEqual(actual, expected);
});
