import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSwipeTargetGear,
  createSwipeShifterState,
  endSwipeGesture,
  evaluateQuickGearSelect,
  getSwipeStepLabels,
  startSwipeGesture,
  stepSwipeShifterSpring,
  updateSwipeGesture,
} from './swipeShifter';

test('computeSwipeTargetGear follows sequential manual progression R <-> N <-> 1..6', () => {
  assert.equal(computeSwipeTargetGear(-1, 'up'), 0);
  assert.equal(computeSwipeTargetGear(0, 'up'), 1);
  assert.equal(computeSwipeTargetGear(1, 'up'), 2);
  assert.equal(computeSwipeTargetGear(5, 'up'), 6);
  assert.equal(computeSwipeTargetGear(6, 'up'), null);

  assert.equal(computeSwipeTargetGear(6, 'down'), 5);
  assert.equal(computeSwipeTargetGear(2, 'down'), 1);
  assert.equal(computeSwipeTargetGear(1, 'down'), 0);
  assert.equal(computeSwipeTargetGear(0, 'down'), -1);
  assert.equal(computeSwipeTargetGear(-1, 'down'), null);

  const labels = getSwipeStepLabels(0);
  assert.equal(labels.upGear, 1);
  assert.equal(labels.upLabel, '1');
  assert.equal(labels.downGear, -1);
  assert.equal(labels.downLabel, 'R');
});

test('swipe up shifts up and swipe down shifts down when clutch is depressed', () => {
  const state = createSwipeShifterState();
  const ctx = {
    clutchDepressed: 0.9,
    engineRunning: true,
    rpm: 900,
    speedMs: 0,
    nowMs: 1000,
  };

  // Swipe up from Neutral -> 1st
  startSwipeGesture(state, 1, 100, 200, 1000);
  const resUp = updateSwipeGesture(state, 1, 102, 160, 1090, 0, ctx);
  assert.equal(resUp.outcome, 'shift');
  assert.equal(resUp.direction, 'up');
  assert.equal(resUp.targetGear, 1);
  assert.ok(state.throwOffsetY < 0);

  // Continuing to drag higher in the same touch does NOT double-shift
  const resRepeat = updateSwipeGesture(state, 1, 102, 110, 1280, 1, {...ctx, nowMs: 1280});
  assert.equal(resRepeat.outcome, 'none');

  endSwipeGesture(state, 1);

  // Fresh swipe down from 1st -> Neutral (after cooldown)
  startSwipeGesture(state, 2, 100, 150, 1320);
  const resDown = updateSwipeGesture(state, 2, 99, 192, 1410, 1, {...ctx, nowMs: 1410});
  assert.equal(resDown.outcome, 'shift');
  assert.equal(resDown.direction, 'down');
  assert.equal(resDown.targetGear, 0);
  assert.ok(state.throwOffsetY > 0);
});

test('accidental taps, micro-jitter, horizontal swipes, and slow drifts are rejected', () => {
  const ctx = {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 900,
    speedMs: 0,
    nowMs: 1000,
  };

  // 1. Micro jitter / tap (< 26px) stays in preview and never shifts
  const tapState = createSwipeShifterState();
  startSwipeGesture(tapState, 1, 100, 200, 1000);
  const tapRes = updateSwipeGesture(tapState, 1, 102, 186, 1060, 0, ctx);
  assert.equal(tapRes.outcome, 'preview');
  endSwipeGesture(tapState, 1);

  // 2. Horizontal / diagonal swipe (e.g. steering bleed or side slip) is rejected
  const horizState = createSwipeShifterState();
  startSwipeGesture(horizState, 2, 100, 200, 1000);
  const diagStep = updateSwipeGesture(horizState, 2, 145, 190, 1060, 0, ctx);
  assert.equal(diagStep.outcome, 'rejected');
  const followUp = updateSwipeGesture(horizState, 2, 146, 140, 1120, 0, {...ctx, nowMs: 1120});
  assert.equal(followUp.outcome, 'rejected');

  // 3. Diagonal swipe with insufficient vertical axis dominance (dy=32, dx=26 -> ratio 1.23 < 1.45)
  const shallowDiag = createSwipeShifterState();
  startSwipeGesture(shallowDiag, 3, 100, 200, 1000);
  const shallowRes = updateSwipeGesture(shallowDiag, 3, 126, 168, 1080, 0, ctx);
  assert.equal(shallowRes.outcome, 'rejected');

  // 4. Very slow resting drag (> 850ms) does not fire shift
  const slowState = createSwipeShifterState();
  startSwipeGesture(slowState, 4, 100, 200, 1000);
  const slowRes = updateSwipeGesture(slowState, 4, 100, 155, 1900, 0, {...ctx, nowMs: 1900});
  assert.equal(slowRes.outcome, 'rejected');
});

test('synchro check blocks swipe into gear without clutch, allows Neutral freely, and blocks Reverse above 1.5 m/s', () => {
  const state = createSwipeShifterState();

  // Swipe up from N -> 1 without clutch -> blocked ('clutch')
  startSwipeGesture(state, 1, 80, 200, 1000);
  const blockedClutch = updateSwipeGesture(state, 1, 80, 155, 1080, 0, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1080,
  });
  assert.equal(blockedClutch.outcome, 'blocked');
  assert.equal(blockedClutch.blockReason, 'clutch');
  assert.equal(state.synchroBlockedReason, 'clutch');
  endSwipeGesture(state, 1);

  // Swipe down from 1 -> N without clutch -> allowed cleanly!
  startSwipeGesture(state, 2, 80, 150, 1300);
  const toNeutral = updateSwipeGesture(state, 2, 80, 195, 1380, 1, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 2400,
    speedMs: 8.0,
    nowMs: 1380,
  });
  assert.equal(toNeutral.outcome, 'shift');
  assert.equal(toNeutral.targetGear, 0);
  endSwipeGesture(state, 2);

  // Swipe down from N -> R while rolling forward (> 1.5 m/s) -> blocked ('direction')
  startSwipeGesture(state, 3, 80, 150, 1600);
  const blockedRev = updateSwipeGesture(state, 3, 80, 195, 1680, 0, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 900,
    speedMs: 3.0,
    nowMs: 1680,
  });
  assert.equal(blockedRev.outcome, 'blocked');
  assert.equal(blockedRev.blockReason, 'direction');
});

test('quick N and R selection & spring recovery behave smoothly', () => {
  const state = createSwipeShifterState();

  const revBlocked = evaluateQuickGearSelect(state, 0, -1, {
    clutchDepressed: 0.1,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1000,
  });
  assert.equal(revBlocked.allowed, false);
  assert.equal(revBlocked.blockReason, 'clutch');

  const revAllowed = evaluateQuickGearSelect(state, 0, -1, {
    clutchDepressed: 0.9,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1100,
  });
  assert.equal(revAllowed.allowed, true);
  assert.equal(revAllowed.targetGear, -1);

  const neutralAllowed = evaluateQuickGearSelect(state, 3, 0, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 2500,
    speedMs: 15,
    nowMs: 1200,
  });
  assert.equal(neutralAllowed.allowed, true);

  state.throwOffsetY = -1.0;
  for (let i = 0; i < 20; i++) {
    stepSwipeShifterSpring(state, 0.025);
  }
  assert.ok(Math.abs(state.throwOffsetY) < 0.05);
  assert.equal(state.feedbackTimerSec, 0);

  // Blocked warning persists for ~0.85s so driver can read HOLD CLUTCH! / REV LOCKOUT
  evaluateQuickGearSelect(state, 0, 1, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1400,
  });
  for (let i = 0; i < 16; i++) {
    stepSwipeShifterSpring(state, 0.025);
  }
  assert.equal(state.synchroBlockedReason, 'clutch');
  for (let i = 0; i < 20; i++) {
    stepSwipeShifterSpring(state, 0.025);
  }
  assert.equal(state.synchroBlockedReason, 'none');
});
