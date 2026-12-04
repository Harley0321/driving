import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRpmIntensity,
  computeShiftFeedbackProfile,
  createShiftShakeState,
  resetShiftShake,
  stepShiftShake,
  triggerShiftShake,
} from './shiftFeedback';

test('computeRpmIntensity returns 0 when engine is off and increases monotonically from idle to redline', () => {
  assert.equal(computeRpmIntensity(2000, 900, 8500, false), 0);
  assert.equal(computeRpmIntensity(0, 900, 8500, true), 0);

  const idle = computeRpmIntensity(900, 900, 8500, true);
  const mid = computeRpmIntensity(4700, 900, 8500, true);
  const high = computeRpmIntensity(7800, 900, 8500, true);
  const redline = computeRpmIntensity(8500, 900, 8500, true);
  const overRev = computeRpmIntensity(9500, 900, 8500, true);

  assert.ok(idle > 0 && idle < 0.2, `expected low idle intensity, got ${idle}`);
  assert.ok(mid > idle && high > mid && redline >= high);
  assert.equal(redline, 1);
  assert.equal(overRev, 1);
});

test('computeShiftFeedbackProfile returns null when no gear transition or quality event occurs', () => {
  const none = computeShiftFeedbackProfile({
    fromGear: 2,
    toGear: 2,
    rpm: 4000,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'none',
  });
  assert.equal(none, null);
});

test('gear transitions scale haptic vibration and screen-shake intensity up with engine RPM', () => {
  const lowRpm = computeShiftFeedbackProfile({
    fromGear: 1,
    toGear: 2,
    rpm: 1400,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'good',
  });
  const highRpm = computeShiftFeedbackProfile({
    fromGear: 1,
    toGear: 2,
    rpm: 8200,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'good',
  });

  assert.ok(lowRpm && highRpm);
  assert.ok(highRpm.rpmIntensity > lowRpm.rpmIntensity);
  assert.ok(highRpm.haptic.weakMagnitude > lowRpm.haptic.weakMagnitude);
  assert.ok(highRpm.haptic.strongMagnitude > lowRpm.haptic.strongMagnitude);
  assert.ok(highRpm.haptic.durationMs > lowRpm.haptic.durationMs);
  assert.ok(highRpm.shake.amplitude > lowRpm.shake.amplitude);
  assert.ok(highRpm.shake.frequencyHz > lowRpm.shake.frequencyHz);
  assert.ok(highRpm.shake.fovKickDeg > lowRpm.shake.fovKickDeg);
});

test('neutral gate and stationary shifts still emit scaled feedback profiles', () => {
  const stationaryEngage = computeShiftFeedbackProfile({
    fromGear: 0,
    toGear: 1,
    rpm: 1100,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'none',
  });
  const neutralGateHighRpm = computeShiftFeedbackProfile({
    fromGear: 3,
    toGear: 0,
    rpm: 7500,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'none',
  });

  assert.ok(stationaryEngage);
  assert.equal(stationaryEngage.haptic.cue, 'GEAR LOCK');
  assert.ok(stationaryEngage.shake.amplitude > 0);

  assert.ok(neutralGateHighRpm);
  assert.equal(neutralGateHighRpm.haptic.cue, 'NEUTRAL GATE');
  assert.ok(
    neutralGateHighRpm.haptic.strongMagnitude >
      stationaryEngage.haptic.strongMagnitude
  );
});

test('rough and grind shifts emit stronger cues than clean shifts at matching RPM', () => {
  const clean = computeShiftFeedbackProfile({
    fromGear: 2,
    toGear: 3,
    rpm: 5000,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'perfect',
  });
  const rough = computeShiftFeedbackProfile({
    fromGear: 2,
    toGear: 3,
    rpm: 5000,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'rough',
  });
  const grind = computeShiftFeedbackProfile({
    fromGear: 2,
    toGear: 2,
    rpm: 5000,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'grind',
  });

  assert.ok(clean && rough && grind);
  assert.ok(rough.haptic.strongMagnitude > clean.haptic.strongMagnitude);
  assert.ok(rough.shake.amplitude > clean.shake.amplitude);
  assert.ok(grind.haptic.durationMs > rough.haptic.durationMs);
  assert.equal(grind.haptic.cue, 'GEAR GRIND');
});

test('stepShiftShake produces subtle bounded offsets and settles cleanly back to zero', () => {
  const shake = createShiftShakeState();
  const profile = computeShiftFeedbackProfile({
    fromGear: 1,
    toGear: 2,
    rpm: 8200,
    idleRpm: 900,
    redlineRpm: 8500,
    engineRunning: true,
    shiftQuality: 'good',
  });
  assert.ok(profile);

  triggerShiftShake(shake, profile.shake);
  assert.equal(shake.active, true);

  let maxOffset = 0;
  for (let i = 0; i < 6; i++) {
    stepShiftShake(shake, 0.016);
    maxOffset = Math.max(
      maxOffset,
      Math.abs(shake.offsetX),
      Math.abs(shake.offsetY),
      Math.abs(shake.offsetZ)
    );
  }
  assert.ok(maxOffset > 0.0005 && maxOffset < 0.012, `maxOffset=${maxOffset}`);

  // Step through remaining duration until settled
  for (let i = 0; i < 30; i++) {
    stepShiftShake(shake, 0.016);
  }
  assert.equal(shake.active, false);
  assert.equal(shake.offsetX, 0);
  assert.equal(shake.offsetY, 0);
  assert.equal(shake.offsetZ, 0);
  assert.equal(shake.currentFovKickDeg, 0);

  triggerShiftShake(shake, profile.shake);
  resetShiftShake(shake);
  assert.equal(shake.active, false);
  assert.equal(shake.offsetY, 0);
});

test('7th-gear shifts resolve real gate geometry with and without carId', () => {
  const euro7 = computeShiftFeedbackProfile({
    fromGear: 6,
    toGear: 7,
    rpm: 7200,
    idleRpm: 900,
    redlineRpm: 9000,
    engineRunning: true,
    shiftQuality: 'good',
    carId: 'tauern_grat9',
  });
  assert.ok(euro7);
  assert.equal(euro7.haptic.cue, 'GEAR LOCK');
  assert.equal(euro7.shake.dirX, 1);
  assert.equal(euro7.shake.dirY, 1);

  const dogleg7 = computeShiftFeedbackProfile({
    fromGear: 6,
    toGear: 7,
    rpm: 7200,
    idleRpm: 900,
    redlineRpm: 9000,
    engineRunning: true,
    shiftQuality: 'good',
    carId: 'veltari_solen',
  });
  assert.ok(dogleg7);
  assert.equal(dogleg7.shake.dirX, 0.35);
  assert.equal(dogleg7.shake.dirY, -1);

  const withoutCarId = computeShiftFeedbackProfile({
    fromGear: 6,
    toGear: 7,
    rpm: 7200,
    idleRpm: 900,
    redlineRpm: 9000,
    engineRunning: true,
    shiftQuality: 'good',
  });
  assert.ok(withoutCarId);
  assert.equal(withoutCarId.shake.dirX, 1);
  assert.equal(withoutCarId.shake.dirY, 1);
});
