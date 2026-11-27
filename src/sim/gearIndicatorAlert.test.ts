import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_PRESETS, DEFAULT_CAR_ID} from '../constants';
import {createInitialDrivetrainState} from './drivetrain';
import {
  createGearIndicatorAlertTracker,
  evaluateGearIndicatorAlert,
  resetGearIndicatorAlertTracker,
} from './gearIndicatorAlert';

const car = CAR_PRESETS[DEFAULT_CAR_ID];

test('normal idle in neutral or clutch-in 1st produces no gear shake alert', () => {
  const tracker = createGearIndicatorAlertTracker();
  const state = createInitialDrivetrainState(true, car);

  const neutral = evaluateGearIndicatorAlert(state, car, tracker, 1000);
  assert.equal(neutral.alertKind, 'none');
  assert.equal(neutral.tone, 'none');

  state.gear = 1;
  state.clutchEngagement = 0; // clutch depressed waiting at light
  state.rpm = car.idleRpm;
  const waitingInFirst = evaluateGearIndicatorAlert(state, car, tracker, 1050);
  assert.equal(waitingInFirst.alertKind, 'none');
});

test('cruising smoothly in optimal RPM range produces no alert', () => {
  const tracker = createGearIndicatorAlertTracker();
  const state = createInitialDrivetrainState(true, car);
  state.gear = 3;
  state.clutchEngagement = 1;
  state.rpm = 4200;
  state.speedMs = 25;
  state.speedKmh = 90;

  const res = evaluateGearIndicatorAlert(state, car, tracker, 1000);
  assert.equal(res.alertKind, 'none');
  assert.equal(res.tone, 'none');
});

test('gear grind and rough shift trigger transient shake pulses that hold across HUD throttle frames', () => {
  const tracker = createGearIndicatorAlertTracker();
  const state = createInitialDrivetrainState(true, car);
  state.gear = 0;
  state.lastShiftQuality = 'grind';

  const grind = evaluateGearIndicatorAlert(state, car, tracker, 1000);
  assert.equal(grind.alertKind, 'grind');
  assert.equal(grind.shouldTriggerPulse, true);
  assert.equal(grind.tone, 'danger');
  assert.equal(tracker.pulseSeq, 1);

  // Subsequent frame after lastShiftQuality clears still keeps pulse alive within 420ms window
  state.lastShiftQuality = 'none';
  const held = evaluateGearIndicatorAlert(state, car, tracker, 1120);
  assert.equal(held.alertKind, 'grind');
  assert.equal(held.shouldTriggerPulse, false);

  // Expires cleanly after pulse window
  const expired = evaluateGearIndicatorAlert(state, car, tracker, 1500);
  assert.equal(expired.alertKind, 'none');

  // Rough shift triggers warn pulse
  state.gear = 2;
  state.rpm = 3500;
  state.lastShiftQuality = 'rough';
  const rough = evaluateGearIndicatorAlert(state, car, tracker, 2000);
  assert.equal(rough.alertKind, 'rough');
  assert.equal(rough.shouldTriggerPulse, true);
  assert.equal(rough.tone, 'warn');
  assert.equal(tracker.pulseSeq, 2);
});

test('redline over-rev and dangerous downshift sync RPM trigger danger shake in gear', () => {
  const tracker = createGearIndicatorAlertTracker();
  const state = createInitialDrivetrainState(true, car);
  state.gear = 2;
  state.clutchEngagement = 1;
  state.rpm = car.redlineRpm - 150;

  const redline = evaluateGearIndicatorAlert(state, car, tracker, 1000);
  assert.equal(redline.alertKind, 'redline');
  assert.equal(redline.tone, 'danger');

  // Even at lower engine RPM, if wheel sync RPM in current gear exceeds redline
  state.rpm = 4000;
  state.targetSyncRpm = car.redlineRpm + 200;
  const overSync = evaluateGearIndicatorAlert(state, car, tracker, 1100);
  assert.equal(overSync.alertKind, 'redline');
  assert.equal(overSync.tone, 'danger');
});

test('low-RPM lugging and near-stall in gear trigger warn shake, and reset clears tracker', () => {
  const tracker = createGearIndicatorAlertTracker();
  const state = createInitialDrivetrainState(true, car);
  state.gear = 4;
  state.clutchEngagement = 0.95;
  state.rpm = car.stallRpm + 80;
  state.isLugging = true;

  const lug = evaluateGearIndicatorAlert(state, car, tracker, 1000);
  assert.equal(lug.alertKind, 'lug');
  assert.equal(lug.tone, 'warn');

  state.stalled = true;
  state.engineRunning = false;
  state.rpm = 0;
  const stall = evaluateGearIndicatorAlert(state, car, tracker, 1100);
  assert.equal(stall.alertKind, 'stalled');
  assert.equal(stall.shouldTriggerPulse, true);
  assert.equal(stall.tone, 'danger');

  resetGearIndicatorAlertTracker(tracker);
  assert.equal(tracker.pulseKind, null);
  assert.equal(tracker.prevStalled, false);
});
