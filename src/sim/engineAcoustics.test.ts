import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {computeEngineAcoustics} from './engineAcoustics';

test('4-stroke firing frequencies match cylinder count at 6000 RPM across all engine layouts', () => {
  // Firing Hz = (6000 / 60) * (cylinders / 2) = 50 * cylinders
  const gt3 = computeEngineAcoustics(CAR_PRESETS.gt3rs, 6000, 0.8, 1.0);
  const jesko = computeEngineAcoustics(CAR_PRESETS.koenigsegg, 6000, 0.8, 1.0);
  const lfa = computeEngineAcoustics(CAR_PRESETS.lfa, 6000, 0.8, 1.0);
  const pagani = computeEngineAcoustics(CAR_PRESETS.pagani, 6000, 0.8, 1.0);
  const bugatti = computeEngineAcoustics(CAR_PRESETS.bugatti, 6000, 0.8, 1.0);

  assert.equal(gt3.firingHz, 300); // Flat-6: 3 pulses/rev -> 300 Hz
  assert.equal(jesko.firingHz, 400); // V8: 4 pulses/rev -> 400 Hz
  assert.equal(lfa.firingHz, 500); // V10: 5 pulses/rev -> 500 Hz
  assert.equal(pagani.firingHz, 600); // V12: 6 pulses/rev -> 600 Hz
  assert.equal(bugatti.firingHz, 800); // V16: 8 pulses/rev -> 800 Hz
});

test('turbocharged cars produce turbo whistle while naturally aspirated cars stay pure NA across all 30 cars', () => {
  const turboIds = new Set([
    'pagani',
    'koenigsegg',
    'mclaren',
    'p1',
    'venom_f5',
    'ford_gt',
    'amg_gt_black',
    'maserati_mc20',
    'rolls_phantom',
    'rolls_ghost',
    'maybach_s680',
    'bentley_flying_spur',
    'bentley_continental',
    'aston_db12',
    'ferrari_roma',
    'porsche_panamera',
    'bmw_m8',
  ]);
  assert.equal(CAR_ORDER.length, 30);
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const acoustics = computeEngineAcoustics(car, 5500, 1.0, 2.0);
    if (turboIds.has(id)) {
      assert.equal(acoustics.isTurbocharged, true);
      assert.ok(acoustics.turboSpoolLevel > 0.55, `${id} turbo should spool under WOT`);
      assert.ok(acoustics.turboWhistleHz > 2100, `${id} turbo whistle frequency`);
    } else {
      assert.equal(acoustics.isTurbocharged, false);
      assert.equal(acoustics.turboSpoolLevel, 0, `${id} NA car must have 0 turbo whistle`);
      assert.equal(acoustics.turboWhistleHz, 0);
    }
  }
});

test('rev limiter gate modulates gain near redline under throttle', () => {
  const car = CAR_PRESETS.ferrari;
  const normal = computeEngineAcoustics(car, 7000, 1.0, 0.01);
  assert.equal(normal.limiterGate, 1.0);

  const highHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.015);
  const lowHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.055);
  assert.ok(highHalf.limiterGate > lowHalf.limiterGate);
});
