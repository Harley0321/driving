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
  tryCompletePendingSwipeShift,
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

  // While finger remains down after latching, spring settles to engaged detent instead of snapping to 0
  stepSwipeShifterSpring(state, 0.05);
  assert.ok(state.throwOffsetY < -0.5, `expected lever to stay held in gate while pressed, got ${state.throwOffsetY}`);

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

test('natural curved thumb arcs, resting thumb before throw, rapid shifts, and brisk release flicks succeed', () => {
  const ctx = {
    clutchDepressed: 0.92,
    engineRunning: true,
    rpm: 2800,
    speedMs: 12,
    nowMs: 1000,
  };

  // 1. Curved thumb arc: initial horizontal sway (dx=19, dy=-16) followed by vertical follow-through (dx=20, dy=-28)
  const arcState = createSwipeShifterState();
  startSwipeGesture(arcState, 1, 100, 200, 1000);
  const arcPreview = updateSwipeGesture(arcState, 1, 119, 184, 1040, 1, {...ctx, nowMs: 1040});
  assert.equal(arcPreview.outcome, 'preview');
  const arcShift = updateSwipeGesture(arcState, 1, 120, 172, 1080, 1, {...ctx, nowMs: 1080});
  assert.equal(arcShift.outcome, 'shift');
  assert.equal(arcShift.targetGear, 2);
  endSwipeGesture(arcState, 1);

  // 2. Resting thumb on knob for 1100ms before throwing upward still shifts cleanly
  const restState = createSwipeShifterState();
  startSwipeGesture(restState, 2, 100, 200, 2000);
  const rest1 = updateSwipeGesture(restState, 2, 101, 198, 2500, 2, {...ctx, nowMs: 2500});
  assert.equal(rest1.outcome, 'preview');
  const rest2 = updateSwipeGesture(restState, 2, 102, 197, 3100, 2, {...ctx, nowMs: 3100});
  assert.equal(rest2.outcome, 'preview');
  const restThrow = updateSwipeGesture(restState, 2, 103, 170, 3190, 2, {...ctx, nowMs: 3190});
  assert.equal(restThrow.outcome, 'shift');
  assert.equal(restThrow.targetGear, 3);
  endSwipeGesture(restState, 2);

  // 3. Brisk short flick (16px in 45ms) commits on pointerup instead of missing shift
  const flickState = createSwipeShifterState();
  startSwipeGesture(flickState, 3, 100, 200, 4000);
  const flickMove = updateSwipeGesture(flickState, 3, 101, 190, 4025, 3, {...ctx, nowMs: 4025});
  assert.equal(flickMove.outcome, 'preview');
  const flickEnd = endSwipeGesture(flickState, 3, {
    x: 102,
    y: 184,
    nowMs: 4045,
    currentGear: 3,
    ctx: {...ctx, nowMs: 4045},
  });
  assert.equal(flickEnd.outcome, 'shift');
  assert.equal(flickEnd.targetGear, 4);

  // 4. Rapid consecutive upshift 4 -> 5 70ms later does not get dropped by cooldown
  startSwipeGesture(flickState, 4, 100, 200, 4110);
  const rapidRes = endSwipeGesture(flickState, 4, {
    x: 100,
    y: 170,
    nowMs: 4145,
    currentGear: 4,
    ctx: {...ctx, nowMs: 4145},
  });
  assert.equal(rapidRes.outcome, 'shift');
  assert.equal(rapidRes.targetGear, 5);

  // 5. Same-coordinate pointerup after last pointermove preserves flick speed (doesn't halve velocity to 0)
  startSwipeGesture(flickState, 5, 100, 200, 4300);
  updateSwipeGesture(flickState, 5, 101, 190, 4410, 5, {...ctx, nowMs: 4410});
  updateSwipeGesture(flickState, 5, 102, 184, 4445, 5, {...ctx, nowMs: 4445});
  const sameCoordEnd = endSwipeGesture(flickState, 5, {
    x: 102,
    y: 184,
    nowMs: 4490,
    currentGear: 5,
    ctx: {...ctx, nowMs: 4490},
  });
  assert.equal(sameCoordEnd.outcome, 'shift');
  assert.equal(sameCoordEnd.targetGear, 6);
});

test('accidental taps, micro-jitter, horizontal swipes, and slow drifts are rejected', () => {
  const ctx = {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 900,
    speedMs: 0,
    nowMs: 1000,
  };

  // 1. Micro jitter / tap (< 14px) stays in preview and never shifts on release
  const tapState = createSwipeShifterState();
  startSwipeGesture(tapState, 1, 100, 200, 1000);
  const tapRes = updateSwipeGesture(tapState, 1, 102, 190, 1060, 0, ctx);
  assert.equal(tapRes.outcome, 'preview');
  const tapEnd = endSwipeGesture(tapState, 1, {
    x: 102,
    y: 190,
    nowMs: 1080,
    currentGear: 0,
    ctx: {...ctx, nowMs: 1080},
  });
  assert.equal(tapEnd.outcome, 'none');

  // 2. Horizontal / sideways swipe (e.g. steering bleed or side slip) is rejected
  const horizState = createSwipeShifterState();
  startSwipeGesture(horizState, 2, 100, 200, 1000);
  const diagStep = updateSwipeGesture(horizState, 2, 145, 190, 1060, 0, ctx);
  assert.equal(diagStep.outcome, 'rejected');
  const followUp = updateSwipeGesture(horizState, 2, 146, 140, 1120, 0, {...ctx, nowMs: 1120});
  assert.equal(followUp.outcome, 'rejected');

  // 3. Shallow diagonal swipe (dy=24, dx=28 -> ratio 0.86 < 1.1) is rejected
  const shallowDiag = createSwipeShifterState();
  startSwipeGesture(shallowDiag, 3, 100, 200, 1000);
  const shallowRes = updateSwipeGesture(shallowDiag, 3, 128, 176, 1080, 0, ctx);
  assert.equal(shallowRes.outcome, 'rejected');

  // 4. Very slow resting drag (> 1200ms after leaving deadzone) barely past threshold does not fire shift
  const slowState = createSwipeShifterState();
  startSwipeGesture(slowState, 4, 100, 200, 1000);
  updateSwipeGesture(slowState, 4, 100, 190, 1050, 0, {...ctx, nowMs: 1050});
  const slowRes = updateSwipeGesture(slowState, 4, 100, 177, 2350, 0, {...ctx, nowMs: 2350});
  assert.equal(slowRes.outcome, 'rejected');
});

test('synchro check blocks swipe into gear without clutch, retries if clutch completes while held, allows Neutral freely, and blocks Reverse above 1.5 m/s', () => {
  const state = createSwipeShifterState();

  // Swipe up from N -> 1 before clutch finishes depressing -> blocked ('clutch')
  startSwipeGesture(state, 1, 80, 200, 1000);
  const blockedClutch = updateSwipeGesture(state, 1, 80, 165, 1080, 0, {
    clutchDepressed: 0.2,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1080,
  });
  assert.equal(blockedClutch.outcome, 'blocked');
  assert.equal(blockedClutch.blockReason, 'clutch');
  assert.equal(state.synchroBlockedReason, 'clutch');

  // Driver finishes pressing clutch 120ms later while still holding lever in gate -> engages 1st cleanly!
  const retryShift = tryCompletePendingSwipeShift(state, 1200, 0, {
    clutchDepressed: 0.9,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1200,
  });
  assert.equal(retryShift.outcome, 'shift');
  assert.equal(retryShift.targetGear, 1);
  assert.equal(state.synchroBlockedReason, 'none');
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
