import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getMaxForwardGear} from './shifterLayouts';
import {computeOutsideNoiseIsolation} from '../systems/AudioEngine';
import {
  AudioVoiceBudget,
  computeBandLimitedHarmonics,
  computeEngineAcoustics,
  computeEngineLoad,
  computeMasterDynamicsConfig,
  computeRpmBandWeights,
  CrankArchitecture,
  createMasterLimiterCurve,
  createSeamlessNoiseSamples,
  detectAudioDeviceProfile,
  getCarAcousticSpec,
  smoothSlewRpm,
} from './engineAcoustics';

test('4-stroke firing frequencies match cylinder count at 6000 RPM across all engine layouts', () => {
  // Firing Hz = (6000 / 60) * (cylinders / 2) = 50 * cylinders
  const karst6 = computeEngineAcoustics(CAR_PRESETS.tauern_karst6, 6000, 0.8, 1.0);
  const skagen = computeEngineAcoustics(CAR_PRESETS.nordmark_skagen, 6000, 0.8, 1.0);
  const belgravia = computeEngineAcoustics(CAR_PRESETS.margrave_belgravia, 6000, 0.8, 1.0);
  const raijin = computeEngineAcoustics(CAR_PRESETS.kurogane_raijin, 6000, 0.8, 1.0);
  const solen = computeEngineAcoustics(CAR_PRESETS.veltari_solen, 6000, 0.8, 1.0);
  const couronne = computeEngineAcoustics(CAR_PRESETS.bellerive_couronne, 6000, 0.8, 1.0);

  assert.equal(karst6.firingHz, 300); // Flat-6: 3 pulses/rev -> 300 Hz
  assert.equal(skagen.firingHz, 400); // Flat-plane V8: 4 pulses/rev -> 400 Hz
  assert.equal(belgravia.firingHz, 400); // Cross-plane V8: 4 pulses/rev -> 400 Hz
  assert.equal(raijin.firingHz, 500); // V10: 5 pulses/rev -> 500 Hz
  assert.equal(solen.firingHz, 600); // V12: 6 pulses/rev -> 600 Hz
  assert.equal(couronne.firingHz, 600); // 7.2L V12: 6 pulses/rev -> 600 Hz
});

test('turbocharged cars produce turbo whistle while naturally aspirated cars stay pure NA across all 34 cars', () => {
  const turboIds = new Set([
    'veltari_solen',
    'nordmark_skagen',
    'morven_severn',
    'morven_cairn',
    'caldera_mojave',
    'caldera_redrock',
    'eisenhart_sturm',
    'veltari_svelto',
    'margrave_palladian',
    'margrave_nocturne',
    'margrave_bastion',
    'eisenhart_archon',
    'eisenhart_colossus',
    'margrave_belgravia',
    'margrave_savile',
    'margrave_henley',
    'morven_cambria',
    'veltari_lario',
    'tauern_brenner',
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
  const mojave = computeEngineAcoustics(CAR_PRESETS.caldera_mojave, 2200, 0.7, 1.0);
  const greif = computeEngineAcoustics(CAR_PRESETS.eisenhart_greif, 2200, 0.7, 1.0);
  const skagen = computeEngineAcoustics(CAR_PRESETS.nordmark_skagen, 7200, 0.9, 1.0);
  const severn = computeEngineAcoustics(CAR_PRESETS.morven_severn, 7200, 0.9, 1.0);
  const cairn = computeEngineAcoustics(CAR_PRESETS.morven_cairn, 6500, 0.9, 1.0);

  assert.equal(mojave.crankType, 'cross_plane');
  assert.equal(greif.crankType, 'cross_plane');
  assert.ok(mojave.lopeDepth > 0.25);
  assert.ok(greif.lopeDepth > 0.20);

  assert.equal(skagen.crankType, 'flat_plane');
  assert.equal(severn.crankType, 'flat_plane');
  assert.equal(cairn.crankType, 'flat_plane');
  assert.equal(skagen.lopeDepth, 0);
  assert.equal(severn.lopeDepth, 0);
  assert.ok(severn.overtoneGain > mojave.overtoneGain, 'Severn emphasizes 8th-order overtones');
});

test('V10 and V12 flagships preserve distinct odd-fire, surge-tank, twin-turbo deep, and hybrid traits', () => {
  const saetta = computeEngineAcoustics(CAR_PRESETS.valcaro_saetta, 6500, 0.9, 1.0);
  const raijin = computeEngineAcoustics(CAR_PRESETS.kurogane_raijin, 7800, 0.9, 1.0);
  const solen = computeEngineAcoustics(CAR_PRESETS.veltari_solen, 6500, 0.9, 1.0);
  const rubino = computeEngineAcoustics(CAR_PRESETS.veltari_rubino, 8500, 0.9, 1.0);
  const couronne = computeEngineAcoustics(CAR_PRESETS.bellerive_couronne, 3200, 0.8, 1.0);
  const stratum = computeEngineAcoustics(CAR_PRESETS.morven_stratum, 9800, 1.0, 1.0);

  // Valcaro Saetta 90deg odd-fire V10 vs Kurogane Raijin 72deg even-fire V10
  assert.equal(saetta.crankType, 'odd_fire');
  assert.ok(saetta.lopeDepth > 0.15);
  assert.equal(raijin.crankType, 'even_v10');
  assert.equal(raijin.lopeDepth, 0);
  assert.ok(raijin.secondaryPeakHz > 3000, 'Raijin carbon surge-tank upper formant');

  // Veltari Solen TT V12 is deeper & warmer than NA Veltari Rubino V12
  assert.equal(solen.crankType, 'v12_tt');
  assert.ok(solen.filterCutoffHz < rubino.filterCutoffHz);
  assert.ok(solen.subGain > rubino.subGain);

  // Bellerive Couronne 7.2L V12 has low-RPM bass lope + hybrid e-axle whine + zero turbo
  assert.equal(couronne.crankType, 'v12_na');
  assert.ok(couronne.lopeDepth > 0.1);
  assert.ok(couronne.hybridWhineGain > 0.008);
  const couronneHigh = computeEngineAcoustics(CAR_PRESETS.bellerive_couronne, 7500, 1.0, 1.0);
  assert.ok(couronneHigh.hybridWhineGain > 0.015);
  assert.equal(couronne.isTurbocharged, false);

  // Morven Stratum straight-cut gearbox & KERS whine dominates track screamers
  assert.ok(stratum.hybridWhineGain > couronne.hybridWhineGain);
});

test('ultra-luxury flagships suppress distortion, road noise, and overrun pops compared to track supercars', () => {
  const palladian = computeEngineAcoustics(CAR_PRESETS.margrave_palladian, 3500, 0.5, 1.0);
  const breva = computeEngineAcoustics(CAR_PRESETS.valcaro_breva, 8200, 1.0, 1.0);

  assert.ok(palladian.cabinIsolation >= 0.85);
  assert.ok(palladian.exhaustDrive < 0.6);
  assert.equal(palladian.overrunPopCount, 0);
  assert.equal(palladian.overrunPopIntensity, 0);

  assert.ok(breva.exhaustDrive > 1.3);
  assert.ok(breva.overrunPopCount >= 4);
  assert.ok(breva.overrunPopIntensity > 1.0);
});

test('rev limiter gate modulates gain smoothly near redline under throttle without cutting out', () => {
  const car = CAR_PRESETS.veltari_rubino;
  const normal = computeEngineAcoustics(car, 7000, 1.0, 0.01);
  assert.equal(normal.limiterGate, 1.0);

  const highHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.015);
  const lowHalf = computeEngineAcoustics(car, car.redlineRpm, 1.0, 0.055);
  assert.ok(highHalf.limiterGate > lowHalf.limiterGate);
  assert.ok(lowHalf.limiterGate >= 0.7, 'limiter should bounce smoothly without cutting audio out');
});

test('engine load differentiates free-revving in neutral from coupled uphill/torque acceleration and lugging', () => {
  const car = CAR_PRESETS.tauern_brenner;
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
  const karst6 = CAR_PRESETS.tauern_karst6;
  const neutralCoast = computeEngineAcoustics(karst6, 5600, 0.0, 1.0, {
    gear: 0,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const gearCoast = computeEngineAcoustics(karst6, 5600, 0.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 120,
  });
  const reverse = computeEngineAcoustics(karst6, 3200, 0.35, 1.0, {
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
  const rubino = CAR_PRESETS.veltari_rubino;
  const fullPull = computeEngineAcoustics(rubino, 8200, 1.0, 1.0, {
    gear: 2,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0,
  });
  const midShiftDip = computeEngineAcoustics(rubino, 8200, 1.0, 1.0, {
    gear: 3,
    clutchEngagement: 1,
    speedKmh: 135,
    shiftDipAmount: 0.8,
  });

  assert.ok(midShiftDip.masterEngineGain < fullPull.masterEngineGain * 0.65);
});

test('outside-world traffic horn and road-tire hiss are heavily muffled inside ultra-luxury cabins compared to stripped hypercars', () => {
  const bastionSpec = getCarAcousticSpec('margrave_bastion');
  const palladianSpec = getCarAcousticSpec('margrave_palladian');
  const stratumSpec = getCarAcousticSpec('morven_stratum');
  const solenSpec = getCarAcousticSpec('veltari_solen');

  const bastionIso = computeOutsideNoiseIsolation(bastionSpec.cabinIsolation);
  const palladianIso = computeOutsideNoiseIsolation(palladianSpec.cabinIsolation);
  const stratumIso = computeOutsideNoiseIsolation(stratumSpec.cabinIsolation);
  const solenIso = computeOutsideNoiseIsolation(solenSpec.cabinIsolation);

  assert.ok(bastionIso.hornGainScale < stratumIso.hornGainScale * 0.45);
  assert.ok(palladianIso.hornFilterHz < stratumIso.hornFilterHz * 0.65);
  assert.ok(bastionIso.roadLevelScale < solenIso.roadLevelScale * 0.65);
  assert.ok(bastionIso.roadCutoffScale < solenIso.roadCutoffScale);
  assert.ok(bastionIso.hornGainScale > 0 && bastionIso.roadLevelScale > 0);
});

test('5-band RPM weights transition continuously from idle through low, medium, high, and maximum without abrupt jumps', () => {
  const car = CAR_PRESETS.morven_stratum;
  const idleWeights = computeRpmBandWeights(car, car.idleRpm, 0.05, 0, 0, 0.1, 0, 0, 0.1);
  const lowWeights = computeRpmBandWeights(car, 3400, 0.55, 65, 2, 0.65, 0, 0, 0.35);
  const midWeights = computeRpmBandWeights(car, 6500, 0.75, 150, 3, 0.8, 0, 0, 0.65);
  const highWeights = computeRpmBandWeights(car, 9500, 0.92, 240, 5, 0.9, 0, 0, 0.9);
  const maxWeights = computeRpmBandWeights(car, car.redlineRpm, 1.0, car.topSpeedKmh, 6, 0.95, 0, 0, 1.0);

  assert.ok(idleWeights.idle > idleWeights.medium && idleWeights.idle > idleWeights.maximum);
  assert.ok(lowWeights.low > lowWeights.idle && lowWeights.low > lowWeights.high);
  assert.ok(midWeights.medium > midWeights.idle && midWeights.medium > midWeights.maximum);
  assert.ok(highWeights.high > highWeights.low && highWeights.high > highWeights.idle);
  assert.ok(maxWeights.maximum > maxWeights.idle && maxWeights.maximum > 0.85);
  assert.ok(maxWeights.low >= 0.18 && maxWeights.medium >= 0.22, 'top gear keeps low/mid body anchored');

  // Verify C1 continuity across dense RPM sweep
  let prev = computeRpmBandWeights(car, car.idleRpm, 0.8, 80, 3, 0.75, 0, 0, 0.5);
  for (let rpm = car.idleRpm + 200; rpm <= car.maxRpm; rpm += 200) {
    const cur = computeRpmBandWeights(car, rpm, 0.8, 80, 3, 0.75, 0, 0, 0.5);
    for (const band of ['idle', 'low', 'medium', 'high', 'maximum'] as const) {
      assert.ok(Number.isFinite(cur[band]) && cur[band] >= 0 && cur[band] <= 1);
      assert.ok(Math.abs(cur[band] - prev[band]) < 0.22, `${band} stepped abruptly at ${rpm} RPM`);
    }
    prev = cur;
  }
});

test('all 34 cars remain finite, non-clipping, and stable at maximum gear, redline, and top speed', () => {
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const maxGear = getMaxForwardGear(id);
    for (const rpm of [car.idleRpm, car.optimalRpmHigh, car.redlineRpm, car.maxRpm]) {
      const p = computeEngineAcoustics(car, rpm, 1.0, 2.5, {
        gear: maxGear,
        clutchEngagement: 1,
        speedKmh: rpm >= car.redlineRpm ? car.topSpeedKmh : car.topSpeedKmh * 0.55,
        wheelTorqueNm: rpm >= car.redlineRpm ? 0 : car.peakTorqueNm * 0.8,
        driveMode: 'track',
        boostBar: pIsTurbo(id) ? 1.5 : 0,
      });

      assert.ok(Number.isFinite(p.firingHz) && p.firingHz >= 30, `${id} firingHz finite`);
      assert.ok(Number.isFinite(p.filterCutoffHz) && p.filterCutoffHz <= 9200, `${id} cutoff bounded`);
      assert.ok(Number.isFinite(p.masterEngineGain) && p.masterEngineGain >= 0.045, `${id} audio never cuts out at ${rpm}`);
      assert.ok(p.masterEngineGain < 0.75, `${id} gain stays below saturation overload`);
      assert.ok(p.limiterGate >= 0.72, `${id} limiter does not chop audio`);
    }
  }
});

function pIsTurbo(id: string): boolean {
  return getCarAcousticSpec(id as keyof typeof CAR_PRESETS).isTurbocharged;
}

test('mobile/tablet device profile, master compressor, soft-limiter, and seamless noise buffers prevent clipping & repetition', () => {
  const mobile = detectAudioDeviceProfile({
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)',
    maxTouchPoints: 5,
    hardwareConcurrency: 6,
    coarsePointer: true,
  });
  const desktop = detectAudioDeviceProfile({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    maxTouchPoints: 0,
    hardwareConcurrency: 16,
    coarsePointer: false,
  });

  assert.equal(mobile.isMobileOrTablet, true);
  assert.ok(mobile.maxTransientVoices < desktop.maxTransientVoices);
  assert.equal(mobile.waveshaperOversample, 'none');
  assert.equal(desktop.waveshaperOversample, '2x');

  const dyn = computeMasterDynamicsConfig(mobile.isMobileOrTablet);
  assert.ok(dyn.compressorThresholdDb < 0 && dyn.compressorRatio >= 4);
  assert.ok(dyn.limiterCeiling < 1.0);

  const limiterCurve = createMasterLimiterCurve(dyn.limiterCeiling);
  assert.ok(limiterCurve[0] >= -dyn.limiterCeiling - 0.001);
  assert.ok(limiterCurve[limiterCurve.length - 1] <= dyn.limiterCeiling + 0.001);

  for (const mode of ['warm_intake', 'air_rush', 'tire_grain'] as const) {
    const samples = createSeamlessNoiseSamples(4096, mode, 42);
    // Seam wrap continuity: loop wrap delta stays within normal single-sample variation (zero click/step)
    let maxStep = 0;
    for (let i = 1; i < samples.length; i++) {
      assert.ok(Number.isFinite(samples[i]));
      const step = Math.abs(samples[i] - samples[i - 1]);
      if (step > maxStep) maxStep = step;
    }
    const seamJump = Math.abs(samples[samples.length - 1] - samples[0]);
    assert.ok(
      seamJump <= maxStep + 0.01 && seamJump < 0.45,
      `${mode} loop seam jump ${seamJump} should match continuous audio`
    );
  }
});

test('band-limited PeriodicWave harmonics, RPM slew smoother, and AudioVoiceBudget prevent aliasing, pitch spikes, and voice overload', () => {
  const cranks: CrankArchitecture[] = [
    'flat_plane',
    'cross_plane',
    'odd_fire',
    'even_v10',
    'flat_6',
    'v12_na',
    'v12_tt',
    'v12_luxury',
    'v6_tt_90',
    'v6_tt_60',
  ];
  for (const crank of cranks) {
    for (const role of ['sub', 'main', 'harmonic', 'upper'] as const) {
      const {real, imag} = computeBandLimitedHarmonics(crank, role);
      assert.equal(real.length, imag.length);
      assert.equal(imag[0], 0);
      assert.ok(imag[1] > 0.5);
      // Higher harmonics strictly taper downward at top edge to avoid aliasing
      assert.ok(imag[imag.length - 1] < imag[1] * 0.25);
    }
  }

  // Sudden RPM spike is slew-limited smoothly and NaN target is safely sanitized
  const slewed = smoothSlewRpm(2000, 9000, 0.016, 12000);
  assert.ok(slewed > 2000 && slewed <= 2000 + 12000 * 0.016 + 1);
  assert.equal(smoothSlewRpm(3200, Number.NaN, 0.016), 3200);

  // Voice budget caps simultaneous sounds while allowing high-priority player shifts to preempt low-priority traffic horns
  const budget = new AudioVoiceBudget(3);
  assert.equal(budget.acquire('traffic_horn', 3, 1.0, 0.35), true);
  assert.equal(budget.acquire('bov', 6, 1.01, 0.3), true);
  assert.equal(budget.acquire('overrun_pop', 5, 1.02, 0.3), true);
  assert.equal(budget.activeCount(1.03), 3);
  // Lower/equal priority transient is rejected when pool is full
  assert.equal(budget.acquire('relay_tick', 2, 1.04, 0.3), false);
  assert.equal(budget.acquire('traffic_horn', 3, 1.045, 0.3), false);
  // Critical gear_change preempts lowest-priority voice without exceeding cap
  assert.equal(budget.acquire('gear_change', 9, 1.05, 0.2), true);
  assert.equal(budget.activeCount(1.06), 3);
  // Expired voices release cleanly
  assert.equal(budget.activeCount(1.5), 0);
});

