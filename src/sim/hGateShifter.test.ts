import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_PRESETS} from '../constants';
import {
  H_GATE_NEUTRAL_REST_X,
  H_GATE_SLOT_Y,
  H_GATE_SYNCHRO_BLOCK_Y,
  createHGateShifterState,
  getGateSlotCoords,
  moveHGateToward,
  releaseHGateGesture,
  releaseHGateKnob,
  setHGateLayout,
  startHGateGesture,
  stepHGateSpring,
  tryCompletePendingHGateShift,
  updateHGateGesture,
} from './hGateShifter';
import {getCarShifterLayout, isValidGearForLayout} from './shifterLayouts';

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

test('Veltari Solen R12 7-speed dogleg engages R (top-left), 1st (bottom-left), and 7th (bottom-right) in real positions', () => {
  const solenLayout = getCarShifterLayout('veltari_solen');
  const shifter = createHGateShifterState(0, solenLayout);
  shifter.dragging = true;

  // Bottom-left is 1st gear in dogleg
  const slot1 = getGateSlotCoords(1, solenLayout);
  const res1 = moveHGateToward(shifter, slot1.x, slot1.y, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 1200,
    speedMs: 0,
    car: CAR_PRESETS.veltari_solen,
    nowMs: 1000,
  });
  assert.equal(res1.gearChange, 1);
  assert.equal(shifter.engagedGear, 1);

  // Diagonal omnidirectional swipe from 1st (bottom-left) across Neutral up-right into 2nd (col 1 top)
  const slot2 = getGateSlotCoords(2, solenLayout);
  const res2 = moveHGateToward(shifter, slot2.x, slot2.y, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 5000,
    speedMs: 22,
    car: CAR_PRESETS.veltari_solen,
    nowMs: 1100,
  });
  assert.equal(res2.gearChange, 2);
  assert.equal(res2.crossedNeutral, true);

  // Move to 7th (col 3 bottom)
  const toN = moveHGateToward(shifter, slot2.x, 0, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 5000,
    speedMs: 65,
    car: CAR_PRESETS.veltari_solen,
    nowMs: 1200,
  });
  assert.equal(toN.gearChange, 0);

  const slot7 = getGateSlotCoords(7, solenLayout);
  const res7 = moveHGateToward(shifter, slot7.x, slot7.y, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 6500,
    speedMs: 75,
    car: CAR_PRESETS.veltari_solen,
    nowMs: 1300,
  });
  assert.equal(res7.gearChange, 7);
});

test('5-speed classic and Tauern 7-speed euro gate honor blank stops and overspeed money-shift lockout', () => {
  const shifter = createHGateShifterState(0, getCarShifterLayout('tauern_karst6'));
  shifter.dragging = true;

  // Far-left bottom on Karst-6 euro_7 has NO gear (R is top-left, bottom-left is blank billet)
  const slotR = getGateSlotCoords(-1, shifter.layout);
  const blankRes = moveHGateToward(shifter, slotR.x, 0.85, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 1500,
    speedMs: 0,
    car: CAR_PRESETS.tauern_karst6,
    nowMs: 1000,
  });
  assert.equal(blankRes.gearChange, null);
  assert.ok(shifter.y <= 0.23, `blank lower-left stop should block travel, got y=${shifter.y}`);

  // Overspeed money-shift protection: trying to grab 1st gear at 75 m/s (270 km/h) blocks even with clutch depressed!
  setHGateLayout(shifter, getCarShifterLayout('caldera_riptide'), 0);
  shifter.dragging = true;
  const slot1 = getGateSlotCoords(1, shifter.layout);
  const moneyShift = moveHGateToward(shifter, slot1.x, slot1.y, {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 6000,
    speedMs: 75,
    car: CAR_PRESETS.caldera_riptide,
    nowMs: 2000,
  });
  assert.equal(moneyShift.gearChange, null);
  assert.equal(moneyShift.grindReason, 'overspeed');
  assert.equal(shifter.synchroBlockedReason, 'overspeed');
});

test('same-column 1st-to-2nd swipe crosses Neutral cleanly even if 2nd synchro blocks, and 5-speed stops at 5', () => {
  const classic5Layout = getCarShifterLayout('margrave_palladian');
  const shifter = createHGateShifterState(1, classic5Layout);
  shifter.dragging = true;
  const col1 = getGateSlotCoords(1, classic5Layout);

  // Swiping straight down from 1st to 2nd WITHOUT clutch must drop out of 1st into Neutral and grind 2nd
  const blockedRes = moveHGateToward(shifter, col1.x, 0.82, {
    clutchDepressed: 0.0,
    engineRunning: true,
    rpm: 2800,
    speedMs: 5,
    car: CAR_PRESETS.margrave_palladian,
    nowMs: 1000,
  });
  assert.equal(blockedRes.crossedNeutral, true);
  assert.equal(blockedRes.grindReason, 'clutch');
  assert.equal(shifter.engagedGear, 0);

  // Bottom-right on classic_5 is Reverse, and 6/7 do not exist in slots2d
  assert.equal(classic5Layout.forwardGears, 5);
  assert.equal(classic5Layout.slots2d[6], undefined);
  assert.equal(isValidGearForLayout(6, classic5Layout), false);
  const slotR = getGateSlotCoords(-1, classic5Layout);
  assert.ok(slotR.x > 0 && slotR.y > 0);
});

test('relative omni-directional H-swipe shifts left, right, up, down, and diagonally from anywhere on pad', () => {
  const layout = getCarShifterLayout('veltari_rubino'); // bottom_right_6: N at col 1 (-0.25, 0)
  const shifter = createHGateShifterState(0, layout);
  const ctx = {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 3000,
    speedMs: 12,
    car: CAR_PRESETS.veltari_rubino,
    nowMs: 1000,
  };

  // Start swipe away from knob at (+0.4, +0.3), swipe up-left -> engages 1st (-0.75, -0.82)
  startHGateGesture(shifter, 1, 0.4, 0.3, 1000, 'swipe', ctx);
  const to1 = updateHGateGesture(shifter, 0.02, -0.3, 1060, ctx);
  assert.equal(to1.gearChange, 1);
  assert.equal(shifter.engagedGear, 1);
  releaseHGateGesture(shifter, ctx);

  // From 1st (-0.75, -0.82), start swipe at (0, -0.4), swipe straight down -> crosses Neutral into 2nd
  startHGateGesture(shifter, 2, 0.0, -0.4, 1200, 'swipe', ctx);
  const to2 = updateHGateGesture(shifter, 0.0, 0.78, 1270, ctx);
  assert.equal(to2.gearChange, 2);
  assert.equal(to2.crossedNeutral, true);
  releaseHGateGesture(shifter, ctx);

  // From 2nd (-0.75, +0.82), start swipe at (-0.3, +0.5), swipe diagonally up-right -> routes through Neutral into 3rd
  startHGateGesture(shifter, 3, -0.3, 0.5, 1400, 'swipe', ctx);
  const crossDiag = updateHGateGesture(shifter, 0.06, -0.68, 1470, ctx);
  assert.equal(crossDiag.crossedNeutral, true);
  assert.equal(crossDiag.gearChange, 3);
  assert.equal(shifter.engagedGear, 3);
  releaseHGateGesture(shifter, ctx);
});

test('brisk flick velocity completes H-gate engagement on release and returns cleanly to Neutral when flicked out', () => {
  const layout = getCarShifterLayout('caldera_riptide'); // transaxle_7
  const shifter = createHGateShifterState(0, layout);
  const ctx = {
    clutchDepressed: 1.0,
    engineRunning: true,
    rpm: 2200,
    speedMs: 25,
    car: CAR_PRESETS.caldera_riptide,
    nowMs: 2000,
  };

  // Brisk upward flick into 3rd (col 1, -0.25) releasing early at y = -0.36 with upward velocity
  startHGateGesture(shifter, 1, -0.25, 0.0, 2000, 'drag', ctx);
  updateHGateGesture(shifter, -0.25, -0.22, 2020, ctx);
  updateHGateGesture(shifter, -0.25, -0.36, 2040, {...ctx, nowMs: 2040});
  const releaseEngage = releaseHGateGesture(shifter, {...ctx, nowMs: 2045});
  assert.equal(releaseEngage.gearChange, 3);
  assert.equal(shifter.engagedGear, 3);

  // Brisk downward flick out of 3rd into Neutral
  startHGateGesture(shifter, 2, -0.25, -0.8, 2200, 'drag', ctx);
  updateHGateGesture(shifter, -0.25, -0.46, 2220, {...ctx, nowMs: 2220});
  const releaseNeutral = releaseHGateGesture(shifter, {...ctx, nowMs: 2235});
  assert.equal(releaseNeutral.gearChange, 0);
  assert.equal(shifter.engagedGear, 0);
});

test('holding knob against synchro clutch block slips smoothly into gear when clutch is pressed and flags billet walls', () => {
  const layout = getCarShifterLayout('tauern_karst6'); // euro_7: R top-left, bottom-left is blank wall
  const shifter = createHGateShifterState(0, layout);

  // Push into 1st without clutch -> synchro blocks
  const slot1 = getGateSlotCoords(1, layout);
  startHGateGesture(shifter, 1, slot1.x, slot1.y, 1000, 'drag', {
    clutchDepressed: 0,
    engineRunning: true,
    rpm: 1200,
    speedMs: 0,
    car: CAR_PRESETS.tauern_karst6,
    nowMs: 1000,
  });
  assert.equal(shifter.synchroBlockedReason, 'clutch');
  assert.equal(shifter.engagedGear, 0);

  // Now depress clutch while still holding shifter -> engages 1st immediately
  const retry = tryCompletePendingHGateShift(shifter, {
    clutchDepressed: 0.95,
    engineRunning: true,
    rpm: 1200,
    speedMs: 0,
    car: CAR_PRESETS.tauern_karst6,
    nowMs: 1120,
  });
  assert.equal(retry.gearChange, 1);
  assert.equal(shifter.engagedGear, 1);
  releaseHGateKnob(shifter);

  // Push into blank bottom-left stop on Karst-6 -> wallBlocked=true, no wrong gear
  shifter.dragging = true;
  const slotR = getGateSlotCoords(-1, layout);
  moveHGateToward(shifter, slot1.x, 0, {
    clutchDepressed: 1,
    engineRunning: true,
    rpm: 1200,
    speedMs: 0,
    car: CAR_PRESETS.tauern_karst6,
    nowMs: 1300,
  });
  const wallRes = moveHGateToward(shifter, slotR.x, 0.85, {
    clutchDepressed: 1,
    engineRunning: true,
    rpm: 1200,
    speedMs: 0,
    car: CAR_PRESETS.tauern_karst6,
    nowMs: 1400,
  });
  assert.equal(wallRes.gearChange, null);
  assert.equal(wallRes.wallBlocked, true);
  assert.equal(shifter.wallBlocked, true);
});


