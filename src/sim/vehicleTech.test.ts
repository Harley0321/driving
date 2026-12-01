import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS, WEATHER_PRESETS} from '../constants';
import {
  VEHICLE_TECH_PROFILES,
  evaluateTractionAndTcs,
  getNextDriveMode,
  getVehicleTechProfile,
  stepActiveAero,
  stepBrakeThermal,
  stepHybridSystem,
  stepTurboBoost,
} from './vehicleTech';
import {getCarAcousticSpec} from './engineAcoustics';

test('all 34 vehicles have complete tech profiles matching engine aspiration & acoustics', () => {
  assert.equal(Object.keys(VEHICLE_TECH_PROFILES).length, 34);
  for (const id of CAR_ORDER) {
    const tech = getVehicleTechProfile(id);
    const acoustic = getCarAcousticSpec(id);
    assert.ok(tech, `missing tech profile for ${id}`);
    assert.equal(
      tech.maxBoostBar > 0,
      acoustic.isTurbocharged,
      `${id} turbo boost spec should match acoustic isTurbocharged=${acoustic.isTurbocharged}`
    );
    assert.ok(tech.brakeFadeTempC >= 700, `${id} realistic brake fade temp`);
    assert.ok(tech.powertrainBadge.length > 0);
    assert.ok(tech.aeroLabel.length > 0);
    assert.ok(tech.chassisBadge.length > 0);
  }
});

test('turbocharged cars build realistic boost pressure while NA engines stay 0 bar', () => {
  const albion = CAR_PRESETS.hartwell_albion;
  const albionTech = getVehicleTechProfile('hartwell_albion');
  let boostBar = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepTurboBoost({
      currentBoostBar: boostBar,
      profile: albionTech,
      car: albion,
      rpm: 5600,
      throttle: 1,
      engineRunning: true,
      dt: 0.016,
    });
    boostBar = res.boostBar;
  }
  assert.ok(boostBar > albionTech.maxBoostBar * 0.85, `expected near-full spool, got ${boostBar}`);

  const corsa6 = CAR_PRESETS.halden_corsa6;
  const corsa6Tech = getVehicleTechProfile('halden_corsa6');
  const naRes = stepTurboBoost({
    currentBoostBar: 0,
    profile: corsa6Tech,
    car: corsa6,
    rpm: 8200,
    throttle: 1,
    engineRunning: true,
    dt: 0.016,
  });
  assert.equal(naRes.boostBar, 0);
  assert.equal(naRes.torqueMultiplier, 1);
});

test('hybrid powertrains deploy e-boost under acceleration and recharge SoC under braking', () => {
  const vortex = CAR_PRESETS.hartwell_vortex;
  const vortexTech = getVehicleTechProfile('hartwell_vortex');

  const accel = stepHybridSystem({
    currentSocPct: 70,
    profile: vortexTech,
    car: vortex,
    rpm: 3500,
    speedMs: 28,
    throttle: 1.0,
    brake: 0,
    engineRunning: true,
    driveMode: 'track',
    dt: 0.1,
  });
  assert.ok(accel.hybridPowerKw > 60, `expected strong e-assist deploy, got ${accel.hybridPowerKw}`);
  assert.ok(accel.eMotorTorqueNm > 40);
  assert.ok(accel.batterySocPct < 70);

  const regen = stepHybridSystem({
    currentSocPct: 50,
    profile: vortexTech,
    car: vortex,
    rpm: 4800,
    speedMs: 42,
    throttle: 0,
    brake: 0.9,
    engineRunning: true,
    driveMode: 'sport',
    dt: 0.25,
  });
  assert.ok(regen.hybridPowerKw < -20, `expected negative kW regen, got ${regen.hybridPowerKw}`);
  assert.ok(regen.regenBrakeForceN > 500);
  assert.ok(regen.batterySocPct > 50);
});

test('active aero deploys DRS on high-speed straights, AIRBRAKE under braking, and GROUND_FAN on Kronos', () => {
  const corsa6 = CAR_PRESETS.halden_corsa6;
  const corsa6Tech = getVehicleTechProfile('halden_corsa6');

  const drs = stepActiveAero({
    currentDeploy: 0.5,
    profile: corsa6Tech,
    car: corsa6,
    speedMs: 65, // 234 km/h
    brake: 0,
    throttle: 1,
    steer: 0.02,
    driveMode: 'track',
    dt: 0.1,
  });
  assert.equal(drs.activeAeroMode, 'DRS');
  assert.ok(drs.dragMultiplier < 1.0);

  const airbrake = stepActiveAero({
    currentDeploy: 0.4,
    profile: corsa6Tech,
    car: corsa6,
    speedMs: 55,
    brake: 0.85,
    throttle: 0,
    steer: 0,
    driveMode: 'sport',
    dt: 0.2,
  });
  assert.equal(airbrake.activeAeroMode, 'AIRBRAKE');
  assert.ok(airbrake.dragMultiplier > 1.2);
  assert.ok(airbrake.downforceMultiplier > 1.3);

  const kronos = CAR_PRESETS.nordmark_kronos;
  const kronosTech = getVehicleTechProfile('nordmark_kronos');
  const fan = stepActiveAero({
    currentDeploy: 0,
    profile: kronosTech,
    car: kronos,
    speedMs: 25,
    brake: 0,
    throttle: 0.7,
    steer: 0.3,
    driveMode: 'track',
    dt: 0.1,
  });
  assert.equal(fan.activeAeroMode, 'GROUND_FAN');
  assert.ok(fan.downforceKg > 250, 'Kronos ground-effect suction must create significant downforce at mid speed');
});

test('AWD launch & wet traction outperforms RWD and TCS intervenes cleanly when enabled', () => {
  const souverainTech = getVehicleTechProfile('bellerive_souverain');
  const taipanTech = getVehicleTechProfile('caldera_taipan');
  const wet = WEATHER_PRESETS.rain.gripMultiplier;

  const awdRes = evaluateTractionAndTcs({
    rawDriveForceN: 14500,
    maxTireForceN: 12000,
    engagement: 1,
    profile: souverainTech,
    driveMode: 'sport',
    tcsEnabled: true,
    weatherGripMultiplier: wet,
    speedMs: 10,
  });

  const rwdNoTcs = evaluateTractionAndTcs({
    rawDriveForceN: 14500,
    maxTireForceN: 12000,
    engagement: 1,
    profile: taipanTech,
    driveMode: 'sport',
    tcsEnabled: false,
    weatherGripMultiplier: wet,
    speedMs: 10,
  });

  assert.ok(awdRes.driveForceN > rwdNoTcs.driveForceN, 'AWD should transfer more traction in rain');

  const rwdWithTcs = evaluateTractionAndTcs({
    rawDriveForceN: 18000,
    maxTireForceN: 10000,
    engagement: 1,
    profile: taipanTech,
    driveMode: 'comfort',
    tcsEnabled: true,
    weatherGripMultiplier: 1.0,
    speedMs: 15,
  });
  assert.equal(rwdWithTcs.tcsIntervening, true);
  assert.ok(rwdWithTcs.driveForceN < 10000);
});

test('brake thermal heats under sustained braking and carbon-carbon resists fade longer than steel', () => {
  const steelTech = getVehicleTechProfile('aureon_sovereign');
  const carbonTech = getVehicleTechProfile('hartwell_aether');

  let steelTemp = 600;
  let carbonTemp = 600;
  for (let i = 0; i < 40; i++) {
    steelTemp = stepBrakeThermal({
      currentBrakeTempC: steelTemp,
      profile: steelTech,
      speedMs: 65,
      brake: 1,
      massKg: 2490,
      dt: 0.1,
    }).brakeTempC;
    carbonTemp = stepBrakeThermal({
      currentBrakeTempC: carbonTemp,
      profile: carbonTech,
      speedMs: 65,
      brake: 1,
      massKg: 1135,
      dt: 0.1,
    }).brakeTempC;
  }

  const steelFade = stepBrakeThermal({
    currentBrakeTempC: 920,
    profile: steelTech,
    speedMs: 50,
    brake: 1,
    massKg: 2490,
    dt: 0.016,
  });
  const carbonFade = stepBrakeThermal({
    currentBrakeTempC: 920,
    profile: carbonTech,
    speedMs: 50,
    brake: 1,
    massKg: 1135,
    dt: 0.016,
  });

  assert.ok(steelTemp > 650);
  assert.ok(steelFade.brakeEfficiency < 1.0);
  assert.equal(carbonFade.brakeEfficiency, 1.0);
  assert.equal(getNextDriveMode('comfort'), 'sport');
  assert.equal(getNextDriveMode('sport'), 'track');
  assert.equal(getNextDriveMode('track'), 'comfort');
});

test('drivetrain layouts and vehicle preset specs remain calibrated across flagship classes', () => {
  // Aureon Sovereign is RWD; Nocturne & Bastion are AWD
  assert.equal(getVehicleTechProfile('aureon_sovereign').layout, 'RWD');
  assert.equal(getVehicleTechProfile('aureon_nocturne').layout, 'AWD');
  assert.equal(getVehicleTechProfile('aureon_bastion').layout, 'AWD');

  // Veltari Canto R12 6.0L Twin-Turbo V12 specs
  assert.equal(CAR_PRESETS.veltari_canto.peakTorqueNm, 1100);
  assert.equal(CAR_PRESETS.veltari_canto.redlineRpm, 6700);
  assert.equal(CAR_PRESETS.veltari_canto.topSpeedKmh, 350);

  // Bellerive Souverain, Zondria Etna, and Aureon Regent specs
  assert.equal(CAR_PRESETS.bellerive_souverain.massKg, 1940);
  assert.equal(CAR_PRESETS.zondria_etna.massKg, 1695);
  assert.equal(CAR_PRESETS.aureon_regent.topSpeedKmh, 285);
});

