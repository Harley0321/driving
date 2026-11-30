import test from 'node:test';
import assert from 'node:assert/strict';
import {
  H_GATE_NEUTRAL_REST_X,
  H_GATE_SLOT_Y,
  H_GATE_SYNCHRO_BLOCK_Y,
  createHGateShifterState,
  getGateSlotCoords,
  moveHGateToward,
  releaseHGateKnob,
  stepHGateSpring,
} from './hGateShifter';

test('H-gate blocks engaging 1st gear without clutch depressed and emits clutch grind', () => {
  const shifter = createHGateShifterState(0);
  shifter.dragging = true;

  // Slide left into column 0 and push up into 1st without clutch
  const res = moveHGateToward(shifter, -0.75, -0.85, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1000,
  });

  assert.equal(res.gearChange, null);
  assert.equal(res.grindReason, 'clutch');
  assert.equal(shifter.engagedGear, 0);
  assert.equal(shifter.synchroBlockedReason, 'clutch');
  assert.ok(
    Math.abs(shifter.y) <= H_GATE_SYNCHRO_BLOCK_Y + 0.001,
    `expected knob clamped at synchro gate, got y=${shifter.y}`
  );
});

test('H-gate engages 1st cleanly when clutch is pressed and holds gear on release', () => {
  const shifter = createHGateShifterState(0);
  shifter.dragging = true;

  const res = moveHGateToward(shifter, -0.75, -0.82, {
    clutchDepressed: 0.9,
    engineRunning: true,
    rpm: 850,
    speedMs: 0,
    nowMs: 1000,
  });

  assert.equal(res.gearChange, 1);
  assert.equal(res.grindReason, 'none');
  assert.equal(shifter.engagedGear, 1);

  const releaseGear = releaseHGateKnob(shifter);
  assert.equal(releaseGear, null);
  stepHGateSpring(shifter, 0.2, 1);
  const slot1 = getGateSlotCoords(1);
  assert.ok(Math.abs(shifter.x - slot1.x) < 0.05);
  assert.ok(Math.abs(shifter.y - slot1.y) < 0.05);
});

test('diagonal and sideways drags obey machined H-gate rails without cutting metal walls', () => {
  const shifter = createHGateShifterState(2);
  shifter.dragging = true;

  // Trying to drag straight sideways from 2nd (-0.75, +0.82) into 4th (-0.25, +0.65)
  // is physically blocked by the metal divider wall until pulled up into Neutral.
  const wallSideRes = moveHGateToward(shifter, -0.25, 0.65, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 3000,
    speedMs: 12,
    nowMs: 950,
  });
  assert.equal(wallSideRes.gearChange, null);
  assert.equal(shifter.engagedGear, 2);
  assert.equal(shifter.x, -0.75);

  // Pulling up into Neutral disengages 2nd cleanly
  const toNeutral = moveHGateToward(shifter, -0.55, 0.05, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 3000,
    speedMs: 12,
    nowMs: 1000,
  });
  assert.equal(toNeutral.gearChange, 0);
  assert.equal(toNeutral.crossedNeutral, true);
  assert.equal(shifter.engagedGear, 0);

  // Pushing up into 3rd engages cleanly; fast diagonal swipe from 4th to 5th also routes cleanly
  const toThird = moveHGateToward(shifter, -0.25, -0.82, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 3000,
    speedMs: 12,
    nowMs: 1030,
  });
  assert.equal(toThird.gearChange, 3);
  assert.equal(shifter.engagedGear, 3);

  // Put in 4th, then fast diagonal pull up-right toward 5th crosses neutral and enters 5th
  const toFourth = moveHGateToward(shifter, -0.25, 0.82, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 3000,
    speedMs: 18,
    nowMs: 1060,
  });
  assert.equal(toFourth.gearChange, 4);
  const fastDiag = moveHGateToward(shifter, 0.25, -0.82, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 3000,
    speedMs: 22,
    nowMs: 1090,
  });
  assert.equal(fastDiag.crossedNeutral, true);
  assert.equal(fastDiag.gearChange, 5);
  assert.equal(shifter.engagedGear, 5);
});

test('reverse lockout blocks engaging Reverse while rolling forward fast and top of R column is a solid wall', () => {
  const shifter = createHGateShifterState(0);
  shifter.dragging = true;

  // Top of column 3 has no gear (solid billet lockout plate)
  const wallRes = moveHGateToward(shifter, 0.75, -0.8, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 1500,
    speedMs: 15,
    nowMs: 1000,
  });
  assert.equal(wallRes.gearChange, null);
  assert.ok(shifter.y >= -0.23, `top of R column should block upward travel, got y=${shifter.y}`);

  // Bottom of column 3 (Reverse) blocked while rolling forward > 1.5 m/s
  const revRes = moveHGateToward(shifter, 0.75, 0.85, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 1500,
    speedMs: 15,
    nowMs: 1200,
  });
  assert.equal(revRes.gearChange, null);
  assert.equal(revRes.grindReason, 'direction');
  assert.equal(shifter.engagedGear, 0);

  // Releasing while unlatched springs smoothly back to neutral center
  releaseHGateKnob(shifter);
  for (let i = 0; i < 30; i++) stepHGateSpring(shifter, 0.05, 0);
  assert.ok(Math.abs(shifter.x - H_GATE_NEUTRAL_REST_X) < 0.05);
  assert.ok(Math.abs(shifter.y) < 0.05);
  assert.ok(H_GATE_SLOT_Y > 0.7);
});

test('H-gate funnels slightly off-center diagonal swipes cleanly into target column without missing shifts', () => {
  const shifter = createHGateShifterState(0);
  shifter.dragging = true;

  // Slightly off-center swipe toward 3rd (-0.43, -0.60) funnels into column 1 (-0.25) and engages 3rd
  const res3 = moveHGateToward(shifter, -0.43, -0.60, {
    clutchDepressed: 0.9,
    engineRunning: true,
    rpm: 1500,
    speedMs: 8,
    nowMs: 1000,
  });
  assert.equal(res3.gearChange, 3);
  assert.equal(shifter.engagedGear, 3);
});
