import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTireCondition,
  classifyTireTemperature,
  computeTireTempStep,
  computeTireWearStep,
} from './tireWear';

test('classifyTireCondition maps percentage bands to tones, labels, and grip', () => {
  const fresh = classifyTireCondition(100);
  assert.equal(fresh.pctRounded, 100);
  assert.equal(fresh.tone, 'good');
  assert.equal(fresh.statusLabel, 'OPTIMAL');
  assert.equal(fresh.gripFactor, 1.0);

  const goodEdge = classifyTireCondition(70);
  assert.equal(goodEdge.tone, 'good');
  assert.equal(goodEdge.statusLabel, 'OPTIMAL');

  const warn = classifyTireCondition(69.4);
  assert.equal(warn.tone, 'warn');
  assert.equal(warn.statusLabel, 'WEARING');
  assert.ok(warn.gripFactor < 1.0 && warn.gripFactor > 0.9);

  const worn = classifyTireCondition(44.2);
  assert.equal(worn.tone, 'worn');
  assert.equal(worn.statusLabel, 'WORN');

  const critical = classifyTireCondition(19.4);
  assert.equal(critical.tone, 'critical');
  assert.equal(critical.statusLabel, 'CRITICAL');

  const empty = classifyTireCondition(-12);
  assert.equal(empty.pct, 0);
  assert.equal(empty.pctRounded, 0);
  assert.equal(empty.tone, 'critical');
  assert.equal(empty.gripFactor, 0.78);
});

test('classifyTireTemperature maps thermal bands, grip peak, and bar percentage', () => {
  const cold = classifyTireTemperature(28);
  assert.equal(cold.tone, 'cold');
  assert.equal(cold.statusLabel, 'COLD');
  assert.ok(cold.gripFactor < 1.0 && cold.gripFactor >= 0.95);
  assert.ok(cold.barPct > 0 && cold.barPct < 30);

  const optimal = classifyTireTemperature(76);
  assert.equal(optimal.tone, 'optimal');
  assert.equal(optimal.statusLabel, 'PEAK');
  assert.ok(optimal.gripFactor >= 1.0);

  const hot = classifyTireTemperature(106);
  assert.equal(hot.tone, 'hot');
  assert.equal(hot.statusLabel, 'HOT');
  assert.ok(hot.gripFactor < 1.0);

  const overheat = classifyTireTemperature(126);
  assert.equal(overheat.tone, 'overheat');
  assert.equal(overheat.statusLabel, 'OVERHEAT');
  assert.ok(overheat.gripFactor < hot.gripFactor);
  assert.ok(overheat.barPct > 85);
});

test('computeTireTempStep warms tires under load and cools toward ambient in rain/stationary', () => {
  let temp = 28;
  for (let i = 0; i < 600; i++) {
    temp = computeTireTempStep({
      currentTempC: temp,
      speedMs: 42,
      dt: 0.05,
      absActive: false,
      tractionSlip: false,
      brake: 0,
      steer: 0.55,
      weatherId: 'clear',
      massKg: 1500,
    });
  }
  assert.ok(
    temp > 60 && temp < 115,
    `expected fast cornering to warm tires into operating window, got ${temp.toFixed(1)}C`
  );

  const cooled = computeTireTempStep({
    currentTempC: 100,
    speedMs: 25,
    dt: 0.25,
    absActive: false,
    tractionSlip: false,
    brake: 0,
    steer: 0,
    weatherId: 'rain',
    massKg: 1500,
  });
  assert.ok(cooled < 100, `expected rain cooling from 100C, got ${cooled}`);
});

test('overheated tires accelerate tread wear compared to optimal temperature', () => {
  const optimalWear = computeTireWearStep({
    currentPct: 80,
    speedMs: 40,
    dt: 0.2,
    absActive: false,
    tractionSlip: false,
    steer: 0.4,
    weatherGripMultiplier: 1.0,
    massKg: 1500,
    tireTempC: 75,
  });
  const overheatedWear = computeTireWearStep({
    currentPct: 80,
    speedMs: 40,
    dt: 0.2,
    absActive: false,
    tractionSlip: false,
    steer: 0.4,
    weatherGripMultiplier: 1.0,
    massKg: 1500,
    tireTempC: 128,
  });

  assert.ok(
    overheatedWear < optimalWear,
    `expected overheated wear (${overheatedWear.toFixed(4)}) < optimal (${optimalWear.toFixed(4)})`
  );
});

test('computeTireWearStep stays stationary when parked and wears progressively over long sessions', () => {
  const parked = computeTireWearStep({
    currentPct: 100,
    speedMs: 0,
    dt: 0.05,
    absActive: false,
    tractionSlip: false,
    steer: 0.8,
    weatherGripMultiplier: 1.0,
    massKg: 1500,
  });
  assert.equal(parked, 100);

  let cruisePct = 100;
  for (let i = 0; i < 6000; i++) {
    cruisePct = computeTireWearStep({
      currentPct: cruisePct,
      speedMs: 32,
      dt: 0.05,
      absActive: false,
      tractionSlip: false,
      steer: 0.05,
      weatherGripMultiplier: 1.0,
      massKg: 1500,
    });
  }
  assert.ok(
    cruisePct < 92 && cruisePct > 70,
    `expected gradual long-session cruise wear, got ${cruisePct.toFixed(2)}%`
  );
});

test('aggressive cornering, ABS lockups, and wheelspin accelerate tire wear', () => {
  let gentle = 100;
  let aggressive = 100;

  for (let i = 0; i < 1200; i++) {
    gentle = computeTireWearStep({
      currentPct: gentle,
      speedMs: 28,
      dt: 0.05,
      absActive: false,
      tractionSlip: false,
      steer: 0,
      weatherGripMultiplier: 1.0,
      massKg: 1500,
    });
    aggressive = computeTireWearStep({
      currentPct: aggressive,
      speedMs: 28,
      dt: 0.05,
      absActive: true,
      tractionSlip: true,
      steer: 0.9,
      weatherGripMultiplier: 1.0,
      massKg: 1500,
    });
  }

  assert.ok(
    aggressive < gentle - 15,
    `expected aggressive driving (${aggressive.toFixed(1)}%) to wear far more than gentle (${gentle.toFixed(1)}%)`
  );
});
