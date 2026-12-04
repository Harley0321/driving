import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_PRESETS, DEFAULT_CAR} from '../constants';
import {createInitialDrivetrainState} from './drivetrain';
import {
  SHIFT_LED_COUNT,
  computeOptimalShiftRpm,
  evaluateShiftPromptLight,
} from './shiftPromptLight';

test('computeOptimalShiftRpm scales progressively across comfort, sport, and track modes', () => {
  const car = DEFAULT_CAR;
  const comfort = computeOptimalShiftRpm(car, 'comfort');
  const sport = computeOptimalShiftRpm(car, 'sport');
  const track = computeOptimalShiftRpm(car, 'track');

  assert.ok(comfort > car.idleRpm + 800, 'comfort shift RPM well above idle');
  assert.ok(comfort < sport, 'comfort shifts earlier than sport');
  assert.ok(sport < track, 'sport shifts earlier than track');
  assert.ok(track <= car.redlineRpm - 450, 'track shift target leaves safety margin before redline');

  for (const preset of Object.values(CAR_PRESETS)) {
    const pTrack = computeOptimalShiftRpm(preset, 'track');
    assert.ok(pTrack < preset.redlineRpm, `${preset.id} shift target below redline`);
  }
});

test('evaluateShiftPromptLight reports off, stalled, neutral, and reverse states cleanly', () => {
  const off = createInitialDrivetrainState(false, DEFAULT_CAR);
  assert.equal(evaluateShiftPromptLight(off, DEFAULT_CAR).phase, 'off');
  assert.equal(evaluateShiftPromptLight(off, DEFAULT_CAR).litCount, 0);

  const stalled = createInitialDrivetrainState(false, DEFAULT_CAR);
  stalled.stalled = true;
  const stallEval = evaluateShiftPromptLight(stalled, DEFAULT_CAR);
  assert.equal(stallEval.phase, 'stall');
  assert.equal(stallEval.tone, 'danger');
  assert.equal(stallEval.pulse, true);

  const neutral = createInitialDrivetrainState(true, DEFAULT_CAR);
  neutral.gear = 0;
  neutral.speedKmh = 0;
  const neutralEval = evaluateShiftPromptLight(neutral, DEFAULT_CAR);
  assert.equal(neutralEval.phase, 'neutral');
  assert.equal(neutralEval.targetGear, 1);
  assert.equal(neutralEval.label, 'SELECT 1');

  const rev = createInitialDrivetrainState(true, DEFAULT_CAR);
  rev.gear = -1;
  rev.rpm = 2200;
  const revEval = evaluateShiftPromptLight(rev, DEFAULT_CAR);
  assert.equal(revEval.phase, 'reverse');
  assert.equal(revEval.label, 'REVERSE');
});

test('evaluateShiftPromptLight fills LEDs progressively through build, approach, optimal_up, and redline', () => {
  const state = createInitialDrivetrainState(true, DEFAULT_CAR);
  state.driveMode = 'sport';
  state.gear = 2;
  state.speedKmh = 45;
  state.shiftSuggestion = 'ok';

  const optRpm = computeOptimalShiftRpm(DEFAULT_CAR, 'sport');

  // Early RPM build
  state.rpm = 2400;
  const buildEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(buildEval.phase, 'build');
  assert.ok(buildEval.litCount >= 1 && buildEval.litCount < 5);

  // Approaching optimal shift zone
  state.rpm = Math.round(optRpm * 0.88);
  const approachEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(approachEval.phase, 'approach');
  assert.equal(approachEval.tone, 'warn');
  assert.ok(approachEval.litCount >= 5 && approachEval.litCount < SHIFT_LED_COUNT);

  // Optimal shift point reached
  state.rpm = optRpm + 50;
  const optimalEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(optimalEval.phase, 'optimal_up');
  assert.equal(optimalEval.litCount, SHIFT_LED_COUNT);
  assert.equal(optimalEval.targetGear, 3);
  assert.equal(optimalEval.tone, 'optimal');
  assert.equal(optimalEval.pulse, true);
  assert.equal(optimalEval.label, 'SHIFT ▲3');

  // Redline / over-rev takes precedence
  state.rpm = DEFAULT_CAR.redlineRpm - 100;
  const redlineEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(redlineEval.phase, 'redline');
  assert.equal(redlineEval.litCount, SHIFT_LED_COUNT);
  assert.equal(redlineEval.tone, 'danger');
  assert.equal(redlineEval.label, 'REDLINE ▲3');
});

test('evaluateShiftPromptLight honors drivetrain shiftSuggestion up/down and caps 6th gear upshift prompts', () => {
  const state = createInitialDrivetrainState(true, DEFAULT_CAR);
  state.gear = 1;
  state.rpm = 2400;
  state.shiftSuggestion = 'up';
  state.recommendedGear = 2;

  const earlyUp = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(earlyUp.phase, 'optimal_up');
  assert.equal(earlyUp.litCount, SHIFT_LED_COUNT);
  assert.equal(earlyUp.label, 'SHIFT ▲2');

  // Downshift prompt when lugging or drivetrain recommends downshift
  state.gear = 4;
  state.rpm = 1150;
  state.shiftSuggestion = 'down';
  state.recommendedGear = 2;
  const downEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(downEval.phase, 'downshift');
  assert.equal(downEval.targetGear, 2);
  assert.equal(downEval.label, 'DOWN ▼2');
  assert.equal(downEval.tone, 'warn');

  // Top gear (6th) never prompts shifting into a nonexistent 7th gear
  state.gear = 6;
  state.rpm = DEFAULT_CAR.redlineRpm - 500;
  state.shiftSuggestion = 'ok';
  state.recommendedGear = 6;
  const topGearEval = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.notEqual(topGearEval.phase, 'optimal_up');
  assert.equal(topGearEval.targetGear, null);

  state.rpm = DEFAULT_CAR.redlineRpm - 100;
  const topRedline = evaluateShiftPromptLight(state, DEFAULT_CAR);
  assert.equal(topRedline.phase, 'redline');
  assert.equal(topRedline.label, 'REDLINE');
});

test('evaluateShiftPromptLight adapts dynamically to 5-speed and 7-speed transmissions', () => {
  const sevenSpeedCar = CAR_PRESETS.veltari_solen;
  const sevenState = createInitialDrivetrainState(true, sevenSpeedCar);
  sevenState.driveMode = 'sport';
  sevenState.gear = 6;
  sevenState.shiftSuggestion = 'up';
  sevenState.recommendedGear = 7;
  sevenState.rpm = computeOptimalShiftRpm(sevenSpeedCar, 'sport') + 50;

  const sixthUpshift = evaluateShiftPromptLight(sevenState, sevenSpeedCar);
  assert.equal(sixthUpshift.phase, 'optimal_up');
  assert.equal(sixthUpshift.targetGear, 7);
  assert.equal(sixthUpshift.label, 'SHIFT ▲7');

  sevenState.gear = 7;
  sevenState.shiftSuggestion = 'ok';
  sevenState.recommendedGear = 7;
  sevenState.rpm = sevenSpeedCar.redlineRpm - 600;
  const seventhTop = evaluateShiftPromptLight(sevenState, sevenSpeedCar);
  assert.notEqual(seventhTop.phase, 'optimal_up');
  assert.equal(seventhTop.targetGear, null);

  sevenState.rpm = sevenSpeedCar.redlineRpm - 100;
  const seventhRedline = evaluateShiftPromptLight(sevenState, sevenSpeedCar);
  assert.equal(seventhRedline.phase, 'redline');
  assert.equal(seventhRedline.targetGear, null);
  assert.equal(seventhRedline.label, 'REDLINE');

  const fiveSpeedCar = CAR_PRESETS.asagiri_hakone_lt;
  const fiveState = createInitialDrivetrainState(true, fiveSpeedCar);
  fiveState.gear = 5;
  fiveState.shiftSuggestion = 'ok';
  fiveState.recommendedGear = 5;
  fiveState.rpm = fiveSpeedCar.redlineRpm - 550;
  const fifthTop = evaluateShiftPromptLight(fiveState, fiveSpeedCar);
  assert.notEqual(fifthTop.phase, 'optimal_up');
  assert.equal(fifthTop.targetGear, null);

  fiveState.rpm = fiveSpeedCar.redlineRpm - 100;
  const fifthRedline = evaluateShiftPromptLight(fiveState, fiveSpeedCar);
  assert.equal(fifthRedline.phase, 'redline');
  assert.equal(fifthRedline.targetGear, null);
  assert.equal(fifthRedline.label, 'REDLINE');
});
