import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {computeOutsideNoiseIsolation} from '../systems/AudioEngine';
import {computeEngineAcoustics, computeEngineLoad, getCarAcousticSpec} from './engineAcoustics';

test('4-stroke firing frequencies match cylinder count at 6000 RPM across all engine layouts', () => {
  // Firing Hz = (6000 / 60) * (cylinders / 2) = 50 * cylinders
  const gt3 = computeEngineAcoustics(CAR_PRESETS.gt3rs, 6000, 0.8, 1.0);
  const jesko = computeEngineAcoustics(CAR_PRESETS.koenigsegg, 6000, 0.8, 1.0);
  const flyingSpur = computeEngineAcoustics(CAR_PRESETS.bentley_flying_spur, 6000, 0.8, 1.0);
  const lfa = computeEngineAcoustics(CAR_PRESETS.lfa, 6000, 0.8, 1.0);
  const pagani = computeEngineAcoustics(CAR_PRESETS.pagani, 6000, 0.8, 1.0);
  const bugatti = computeEngineAcoustics(CAR_PRESETS.bugatti, 6000, 0.8, 1.0);

  assert.equal(gt3.firingHz, 300); // Flat-6: 3 pulses/rev -> 300 Hz
  assert.equal(jesko.firingHz, 400); // Flat-plane V8: 4 pulses/rev -> 400 Hz
  assert.equal(flyingSpur.firingHz, 400); // 2025 4.0L V8 PHEV: 4 pulses/rev -> 400 Hz
  assert.equal(lfa.firingHz, 500); // V10: 5 pulses/rev -> 500 Hz
  assert.equal(pagani.firingHz, 600); // V12: 6 pulses/rev -> 600 Hz
  assert.equal(bugatti.firingHz, 800); // V16: 8 pulses/rev -> 800 Hz
});

test('turbocharged cars produce turbo whistle while naturally aspirated cars stay pure NA across all 34 cars', () => {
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
    'rolls_cullinan',
    'maybach_s680',
    'maybach_gls600',
    'bentley_flying_spur',
    'bentley_bentayga',
    'bentley_continental',
    'aston_db12',
    'ferrari_roma',
    'porsche_panamera',
    'bmw_m8',
  ]);
  assert.equal(CAR_ORDER.length, 34);
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const acoustics = computeEngineAcoustics(car, 5500, 1.0, 2.0);
    if (turboIds.has(id)) {
      assert.equal(acoustics.isTurbocharged, true);
      assert.ok(acoustics.turboSpoolLevel > 0.55, `${id} turbo should spool under WOT`);
      assert.ok(acoustics.turboWhistleHz > 2100, `${id} turbo whistle frequency`);
      assert.ok(acoustics.turboAirGain > 0, `${id} turbo air rush active`);
    } else {
      assert.equal(acoustics.isTurbocharged, false);
      assert.equal(acoustics.turboSpoolLevel, 0, `${id} NA car must have 0 turbo whistle`);
      assert.equal(acoustics.turboWhistleHz, 0);
      assert.equal(acoustics.turboAirGain, 0);
    }
  }
});

test('cross-plane V8s have pronounced crank lope while flat-plane V8s fire symmetrically with 8th-order prominence', () => {
  const venom = computeEngineAcoustics(CAR_PRESETS.venom_f5, 2200, 0.7, 1.0);
  const bmwM8 = computeEngineAcoustics(CAR_PRESETS.bmw_m8, 2200, 0.7, 1.0);
  const jesko = computeEngineAcoustics(CAR_PRESETS.koenigsegg, 7200, 0.9, 1.0);
  const mclaren750s = computeEngineAcoustics(CAR_PRESETS.mclaren, 7200, 0.9, 1.0);
  const amgBlack = computeEngineAcoustics(CAR_PRESETS.amg_gt_black, 6500, 0.9, 1.0);

  assert.equal(venom.crankType, 'cross_plane');
  assert.equal(bmwM8.crankType, 'cross_plane');
  assert.ok(venom.lopeDepth > 0.25);
  assert.ok(bmwM8.lopeDepth > 0.20);

  assert.equal(jesko.crankType, 'flat_plane');
  assert.equal(mclaren750s.crankType, 'flat_plane');
  assert.equal(amgBlack.crankType, 'flat_plane');
  assert.equal(jesko.lopeDepth, 0);
  assert.equal(mclaren750s.lopeDepth, 0);
  assert.ok(mclaren750s.overtoneGain > venom.overtoneGain, '750S emphasizes 8th-order overtones');
});

test('V10 and V12/V16 flagships preserve distinct odd-fire, surge-tank, twin-turbo deep, and hybrid traits', () => {
  const sto = computeEngineAcoustics(CAR_PRESETS.huracan_sto, 6500, 0.9, 1.0);
  const lfa = computeEngineAcoustics(CAR_PRESETS.lfa, 7800, 0.9, 1.0);
  const utopia = computeEngineAcoustics(CAR_PRESETS.pagani, 6500, 0.9, 1.0);
  const sp3 = computeEngineAcoustics(CAR_PRESETS.ferrari, 8500, 0.9, 1.0);
  const tourbillon = computeEngineAcoustics(CAR_PRESETS.bugatti, 3200, 0.8, 1.0);
  const valkyrie = computeEngineAcoustics(CAR_PRESETS.valkyrie, 9800, 1.0, 1.0);

  // Huracan STO 90deg odd-fire V10 vs LFA 72deg even-fire Yamaha V10
  assert.equal(sto.crankType, 'odd_fire');
  assert.ok(sto.lopeDepth > 0.15);
  assert.equal(lfa.crankType, 'even_v10');
  assert.equal(lfa.lopeDepth, 0);
  assert.ok(lfa.secondaryPeakHz > 3000, 'LFA carbon surge-tank upper formant');

  // Pagani Utopia AMG M158 TT V12 is deeper & warmer than NA Ferrari SP3 V12
  assert.equal(utopia.crankType, 'v12_tt');
  assert.ok(utopia.filterCutoffHz < sp3.filterCutoffHz);
  assert.ok(utopia.subGain > sp3.subGain);

  // Bugatti Tourbillon cross-plane V16 has low-RPM bass lope + hybrid e-axle whine + zero turbo
  assert.equal(tourbillon.crankType, 'v16_cross');
  assert.ok(tourbillon.lopeDepth > 0.1);
  assert.ok(tourbillon.hybridWhineGain > 0.008);
  const tourbillonHigh = computeEngineAcoustics(CAR_PRESETS.bugatti, 7500, 1.0, 1.0);
  assert.ok(tourbillonHigh.hybridWhineGain > 0.015);
  assert.equal(tourbillon.isTurbocharged, false);

  // Aston Valkyrie straight-cut gearbox & KERS whine dominates track screamers
  assert.ok(valkyrie.hybridWhineGain > tourbillon.hybridWhineGain);
});

test('ultra-luxury flagships suppress distortion, road noise, and overrun pops compared to track supercars', () => {
  const phantom = computeEngineAcoustics(CAR_PRESETS.rolls_phantom, 3500, 0.5, 1.0);
  const revuelto = computeEngineAcoustics(CAR_PRESETS.lamborghini, 8200, 1.0, 1.0);

  assert.ok(phantom.cabinIsolation >= 0.85);
  assert.ok(phantom.exhaustDrive < 0.6);
  assert.equal(phantom.overrunPopCount, 0);
  assert.equal(phantom.overrunPopIntensity, 0);

  assert.ok(revuelto.exhaustDrive > 1.3);
  assert.ok(revuelto.overrunPopCount >= 4);
  assert.ok(revuelto.overrunPopIntensity > 1.0);
});

test('rev limiter gate modulates gain near redline under throttle', () => {
  const car = CAR_PRESETS.ferrari;
  const normal = computeEngineAcoustics(car, 7000, 1.0, 0.01);
  assert.equal(normal.limiterGate, 1.0);

  const highHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.015);
  const lowHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.055);
  assert.ok(highHalf.limiterGate > lowHalf.limiterGate);
});

test('engine load differentiates free-revving in neutral from coupled uphill/torque acceleration and lugging', () => {
  const car = CAR_PRESETS.porsche_panamera;
  const freeRev = computeEngineAcoustics(car, 4200, 0.75, 1.0, {
    gear: 0,
    clutchEngagement: 1,
    speedKmh: 0,
  });
  const loadedPull = computeEngineAcoustics(car, 4200, 0.75, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    wheelTorqueNm: 1400,
    roadGradeRad: 0.08,
    speedKmh: 112,
  });

  assert.equal(freeRev.freeRevFactor, 1);
  assert.equal(loadedPull.freeRevFactor, 0);
  assert.ok(loadedPull.engineLoad > freeRev.engineLoad + 0.35);
  assert.ok(loadedPull.exhaustDrive > freeRev.exhaustDrive);
  assert.ok(loadedPull.subGain > freeRev.subGain);
  assert.ok(loadedPull.masterEngineGain > freeRev.masterEngineGain);
  assert.ok(loadedPull.turboSpoolLevel > freeRev.turboSpoolLevel);

  const lugging = computeEngineLoad(CAR_PRESETS.bmw_m8, 1250, 0.85, {
    gear: 5,
    clutchEngagement: 1,
    wheelTorqueNm: 900,
    isLugging: true,
  });
  assert.ok(lugging.luggingDepth > 0.75);
  assert.ok(lugging.engineLoad > 0.75);
});

test('closed-throttle engine braking produces overrun load while transmission gear whine scales with gear and speed', () => {
  const gt3 = CAR_PRESETS.gt3rs;
  const neutralCoast = computeEngineAcoustics(gt3, 5600, 0.0, 1.0, {
    gear: 0,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const gearCoast = computeEngineAcoustics(gt3, 5600, 0.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const reverse = computeEngineAcoustics(gt3, 3200, 0.35, 1.0, {
    gear: -1,
    clutchEngagement: 1,
    speedKmh: 24,
  });

  assert.equal(neutralCoast.overrunLoad, 0);
  assert.equal(neutralCoast.transmissionWhineGain, 0);
  assert.ok(gearCoast.overrunLoad > 0.6);
  assert.ok(gearCoast.masterEngineGain > neutralCoast.masterEngineGain);
  assert.ok(gearCoast.transmissionWhineGain > 0.004);
  assert.ok(gearCoast.transmissionWhineHz > 700);
  assert.ok(reverse.transmissionWhineGain > 0.005);
  assert.ok(reverse.transmissionWhineHz > 500);
});

test('upshift torque-cut envelope attenuates master engine gain during gear changes', () => {
  const ferrari = CAR_PRESETS.ferrari;
  const fullPull = computeEngineAcoustics(ferrari, 8200, 1.0, 1.0, {
    gear: 2,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0,
  });
  const midShiftDip = computeEngineAcoustics(ferrari, 8200, 1.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0.8,
  });

  assert.ok(midShiftDip.masterEngineGain < fullPull.masterEngineGain * 0.65);
});

test('outside-world traffic horn and road-tire hiss are heavily muffled inside ultra-luxury cabins compared to stripped hypercars', () => {
  const cullinanSpec = getCarAcousticSpec('rolls_cullinan');
  const phantomSpec = getCarAcousticSpec('rolls_phantom');
  const valkyrieSpec = getCarAcousticSpec('valkyrie');
  const paganiSpec = getCarAcousticSpec('pagani');

  const cullinanIso = computeOutsideNoiseIsolation(cullinanSpec.cabinIsolation);
  const phantomIso = computeOutsideNoiseIsolation(phantomSpec.cabinIsolation);
  const valkyrieIso = computeOutsideNoiseIsolation(valkyrieSpec.cabinIsolation);
  const paganiIso = computeOutsideNoiseIsolation(paganiSpec.cabinIsolation);

  assert.ok(cullinanIso.hornGainScale < valkyrieIso.hornGainScale * 0.45);
  assert.ok(phantomIso.hornFilterHz < valkyrieIso.hornFilterHz * 0.65);
  assert.ok(cullinanIso.roadLevelScale < paganiIso.roadLevelScale * 0.65);
  assert.ok(cullinanIso.roadCutoffScale < paganiIso.roadCutoffScale);
  assert.ok(cullinanIso.hornGainScale > 0 && cullinanIso.roadLevelScale > 0);
});
