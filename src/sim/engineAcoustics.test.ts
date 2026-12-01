import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {computeOutsideNoiseIsolation} from '../systems/AudioEngine';
import {computeEngineAcoustics, computeEngineLoad, getCarAcousticSpec} from './engineAcoustics';

test('4-stroke firing frequencies match cylinder count at 6000 RPM across all engine layouts', () => {
  // Firing Hz = (6000 / 60) * (cylinders / 2) = 50 * cylinders
  const corsa6 = computeEngineAcoustics(CAR_PRESETS.halden_corsa6, 6000, 0.8, 1.0);
  const fenris = computeEngineAcoustics(CAR_PRESETS.nordmark_fenris, 6000, 0.8, 1.0);
  const regent = computeEngineAcoustics(CAR_PRESETS.aureon_regent, 6000, 0.8, 1.0);
  const raijin = computeEngineAcoustics(CAR_PRESETS.kurogane_raijin, 6000, 0.8, 1.0);
  const canto = computeEngineAcoustics(CAR_PRESETS.veltari_canto, 6000, 0.8, 1.0);
  const souverain = computeEngineAcoustics(CAR_PRESETS.bellerive_souverain, 6000, 0.8, 1.0);

  assert.equal(corsa6.firingHz, 300); // Flat-6: 3 pulses/rev -> 300 Hz
  assert.equal(fenris.firingHz, 400); // Flat-plane V8: 4 pulses/rev -> 400 Hz
  assert.equal(regent.firingHz, 400); // Cross-plane V8: 4 pulses/rev -> 400 Hz
  assert.equal(raijin.firingHz, 500); // V10: 5 pulses/rev -> 500 Hz
  assert.equal(canto.firingHz, 600); // V12: 6 pulses/rev -> 600 Hz
  assert.equal(souverain.firingHz, 600); // 7.2L V12: 6 pulses/rev -> 600 Hz
});

test('turbocharged cars produce turbo whistle while naturally aspirated cars stay pure NA across all 34 cars', () => {
  const turboIds = new Set([
    'veltari_canto',
    'nordmark_fenris',
    'hartwell_albion',
    'hartwell_vortex',
    'caldera_taipan',
    'caldera_strike',
    'eisenhart_sturm',
    'veltari_scatto',
    'aureon_sovereign',
    'aureon_nocturne',
    'aureon_bastion',
    'eisenhart_archon',
    'eisenhart_colossus',
    'aureon_regent',
    'aureon_citadel',
    'aureon_consort',
    'hartwell_halberd',
    'veltari_bellagio',
    'halden_meridian',
    'eisenhart_greif',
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
  const taipan = computeEngineAcoustics(CAR_PRESETS.caldera_taipan, 2200, 0.7, 1.0);
  const greif = computeEngineAcoustics(CAR_PRESETS.eisenhart_greif, 2200, 0.7, 1.0);
  const fenris = computeEngineAcoustics(CAR_PRESETS.nordmark_fenris, 7200, 0.9, 1.0);
  const albion = computeEngineAcoustics(CAR_PRESETS.hartwell_albion, 7200, 0.9, 1.0);
  const vortex = computeEngineAcoustics(CAR_PRESETS.hartwell_vortex, 6500, 0.9, 1.0);

  assert.equal(taipan.crankType, 'cross_plane');
  assert.equal(greif.crankType, 'cross_plane');
  assert.ok(taipan.lopeDepth > 0.25);
  assert.ok(greif.lopeDepth > 0.20);

  assert.equal(fenris.crankType, 'flat_plane');
  assert.equal(albion.crankType, 'flat_plane');
  assert.equal(vortex.crankType, 'flat_plane');
  assert.equal(fenris.lopeDepth, 0);
  assert.equal(albion.lopeDepth, 0);
  assert.ok(albion.overtoneGain > taipan.overtoneGain, 'Albion emphasizes 8th-order overtones');
});

test('V10 and V12 flagships preserve distinct odd-fire, surge-tank, twin-turbo deep, and hybrid traits', () => {
  const lampo = computeEngineAcoustics(CAR_PRESETS.zondria_lampo, 6500, 0.9, 1.0);
  const raijin = computeEngineAcoustics(CAR_PRESETS.kurogane_raijin, 7800, 0.9, 1.0);
  const canto = computeEngineAcoustics(CAR_PRESETS.veltari_canto, 6500, 0.9, 1.0);
  const ardente = computeEngineAcoustics(CAR_PRESETS.veltari_ardente, 8500, 0.9, 1.0);
  const souverain = computeEngineAcoustics(CAR_PRESETS.bellerive_souverain, 3200, 0.8, 1.0);
  const aether = computeEngineAcoustics(CAR_PRESETS.hartwell_aether, 9800, 1.0, 1.0);

  // Zondria Lampo 90deg odd-fire V10 vs Kurogane Raijin 72deg even-fire V10
  assert.equal(lampo.crankType, 'odd_fire');
  assert.ok(lampo.lopeDepth > 0.15);
  assert.equal(raijin.crankType, 'even_v10');
  assert.equal(raijin.lopeDepth, 0);
  assert.ok(raijin.secondaryPeakHz > 3000, 'Raijin carbon surge-tank upper formant');

  // Veltari Canto TT V12 is deeper & warmer than NA Veltari Ardente V12
  assert.equal(canto.crankType, 'v12_tt');
  assert.ok(canto.filterCutoffHz < ardente.filterCutoffHz);
  assert.ok(canto.subGain > ardente.subGain);

  // Bellerive Souverain 7.2L V12 has low-RPM bass lope + hybrid e-axle whine + zero turbo
  assert.equal(souverain.crankType, 'v12_na');
  assert.ok(souverain.lopeDepth > 0.1);
  assert.ok(souverain.hybridWhineGain > 0.008);
  const souverainHigh = computeEngineAcoustics(CAR_PRESETS.bellerive_souverain, 7500, 1.0, 1.0);
  assert.ok(souverainHigh.hybridWhineGain > 0.015);
  assert.equal(souverain.isTurbocharged, false);

  // Hartwell Aether straight-cut gearbox & KERS whine dominates track screamers
  assert.ok(aether.hybridWhineGain > souverain.hybridWhineGain);
});

test('ultra-luxury flagships suppress distortion, road noise, and overrun pops compared to track supercars', () => {
  const sovereign = computeEngineAcoustics(CAR_PRESETS.aureon_sovereign, 3500, 0.5, 1.0);
  const etna = computeEngineAcoustics(CAR_PRESETS.zondria_etna, 8200, 1.0, 1.0);

  assert.ok(sovereign.cabinIsolation >= 0.85);
  assert.ok(sovereign.exhaustDrive < 0.6);
  assert.equal(sovereign.overrunPopCount, 0);
  assert.equal(sovereign.overrunPopIntensity, 0);

  assert.ok(etna.exhaustDrive > 1.3);
  assert.ok(etna.overrunPopCount >= 4);
  assert.ok(etna.overrunPopIntensity > 1.0);
});

test('rev limiter gate modulates gain near redline under throttle', () => {
  const car = CAR_PRESETS.veltari_ardente;
  const normal = computeEngineAcoustics(car, 7000, 1.0, 0.01);
  assert.equal(normal.limiterGate, 1.0);

  const highHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.015);
  const lowHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.055);
  assert.ok(highHalf.limiterGate > lowHalf.limiterGate);
});

test('engine load differentiates free-revving in neutral from coupled uphill/torque acceleration and lugging', () => {
  const car = CAR_PRESETS.halden_meridian;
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

  const lugging = computeEngineLoad(CAR_PRESETS.eisenhart_greif, 1250, 0.85, {
    gear: 5,
    clutchEngagement: 1,
    wheelTorqueNm: 900,
    isLugging: true,
  });
  assert.ok(lugging.luggingDepth > 0.75);
  assert.ok(lugging.engineLoad > 0.75);
});

test('closed-throttle engine braking produces overrun load while transmission gear whine scales with gear and speed', () => {
  const corsa6 = CAR_PRESETS.halden_corsa6;
  const neutralCoast = computeEngineAcoustics(corsa6, 5600, 0.0, 1.0, {
    gear: 0,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const gearCoast = computeEngineAcoustics(corsa6, 5600, 0.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const reverse = computeEngineAcoustics(corsa6, 3200, 0.35, 1.0, {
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
  const ardente = CAR_PRESETS.veltari_ardente;
  const fullPull = computeEngineAcoustics(ardente, 8200, 1.0, 1.0, {
    gear: 2,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0,
  });
  const midShiftDip = computeEngineAcoustics(ardente, 8200, 1.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0.8,
  });

  assert.ok(midShiftDip.masterEngineGain < fullPull.masterEngineGain * 0.65);
});

test('outside-world traffic horn and road-tire hiss are heavily muffled inside ultra-luxury cabins compared to stripped hypercars', () => {
  const bastionSpec = getCarAcousticSpec('aureon_bastion');
  const sovereignSpec = getCarAcousticSpec('aureon_sovereign');
  const aetherSpec = getCarAcousticSpec('hartwell_aether');
  const cantoSpec = getCarAcousticSpec('veltari_canto');

  const bastionIso = computeOutsideNoiseIsolation(bastionSpec.cabinIsolation);
  const sovereignIso = computeOutsideNoiseIsolation(sovereignSpec.cabinIsolation);
  const aetherIso = computeOutsideNoiseIsolation(aetherSpec.cabinIsolation);
  const cantoIso = computeOutsideNoiseIsolation(cantoSpec.cabinIsolation);

  assert.ok(bastionIso.hornGainScale < aetherIso.hornGainScale * 0.45);
  assert.ok(sovereignIso.hornFilterHz < aetherIso.hornFilterHz * 0.65);
  assert.ok(bastionIso.roadLevelScale < cantoIso.roadLevelScale * 0.65);
  assert.ok(bastionIso.roadCutoffScale < cantoIso.roadCutoffScale);
  assert.ok(bastionIso.hornGainScale > 0 && bastionIso.roadLevelScale > 0);
});
