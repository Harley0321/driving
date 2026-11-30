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
  const mclaren = CAR_PRESETS.mclaren;
  const mclarenTech = getVehicleTechProfile('mclaren');
  let boostBar = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepTurboBoost({
      currentBoostBar: boostBar,
      profile: mclarenTech,
      car: mclaren,
      rpm: 5600,
      throttle: 1,
      engineRunning: true,
      dt: 0.016,
    });
    boostBar = res.boostBar;
  }
  assert.ok(boostBar > mclarenTech.maxBoostBar * 0.85, `expected near-full spool, got ${boostBar}`);

  const gt3 = CAR_PRESETS.gt3rs;
  const gt3Tech = getVehicleTechProfile('gt3rs');
  const naRes = stepTurboBoost({
    currentBoostBar: 0,
    profile: gt3Tech,
    car: gt3,
    rpm: 8200,
    throttle: 1,
    engineRunning: true,
    dt: 0.016,
  });
  assert.equal(naRes.boostBar, 0);
  assert.equal(naRes.torqueMultiplier, 1);
});

test('hybrid powertrains deploy e-boost under acceleration and recharge SoC under braking', () => {
  const p1 = CAR_PRESETS.p1;
  const p1Tech = getVehicleTechProfile('p1');

  const accel = stepHybridSystem({
    currentSocPct: 70,
    profile: p1Tech,
    car: p1,
    rpm: 3500,
    speedMs: 28,
    throttle: 1.0,
    brake: 0,
    engineRunning: true,
    driveMode: 'track',
    dt: 0.1,
  });
  assert.ok(accel.hybridPowerKw > 60, `expected strong IPAS deploy, got ${accel.hybridPowerKw}`);
  assert.ok(accel.eMotorTorqueNm > 40);
  assert.ok(accel.batterySocPct < 70);

  const regen = stepHybridSystem({
    currentSocPct: 50,
    profile: p1Tech,
    car: p1,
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

test('active aero deploys DRS on high-speed straights, AIRBRAKE under braking, and GROUND_FAN on T.50', () => {
  const gt3 = CAR_PRESETS.gt3rs;
  const gt3Tech = getVehicleTechProfile('gt3rs');

  const drs = stepActiveAero({
    currentDeploy: 0.5,
    profile: gt3Tech,
    car: gt3,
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
    profile: gt3Tech,
    car: gt3,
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

  const t50 = CAR_PRESETS.gma_t50;
  const t50Tech = getVehicleTechProfile('gma_t50');
  const fan = stepActiveAero({
    currentDeploy: 0,
    profile: t50Tech,
    car: t50,
    speedMs: 25,
    brake: 0,
    throttle: 0.7,
    steer: 0.3,
    driveMode: 'track',
    dt: 0.1,
  });
  assert.equal(fan.activeAeroMode, 'GROUND_FAN');
  assert.ok(fan.downforceKg > 250, 'T.50 fan must create significant suction downforce at mid speed');
});

test('AWD launch & wet traction outperforms RWD and TCS intervenes cleanly when enabled', () => {
  const bugattiTech = getVehicleTechProfile('bugatti');
  const viperTech = getVehicleTechProfile('venom_f5');
  const wet = WEATHER_PRESETS.rain.gripMultiplier;

  const awdRes = evaluateTractionAndTcs({
    rawDriveForceN: 14500,
    maxTireForceN: 12000,
    engagement: 1,
    profile: bugattiTech,
    driveMode: 'sport',
    tcsEnabled: true,
    weatherGripMultiplier: wet,
    speedMs: 10,
  });

  const rwdNoTcs = evaluateTractionAndTcs({
    rawDriveForceN: 14500,
    maxTireForceN: 12000,
    engagement: 1,
    profile: viperTech,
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
    profile: viperTech,
    driveMode: 'comfort',
    tcsEnabled: true,
    weatherGripMultiplier: 1.0,
    speedMs: 15,
  });
  assert.equal(rwdWithTcs.tcsIntervening, true);
  assert.ok(rwdWithTcs.driveForceN < 10000);
});

test('brake thermal heats under sustained braking and carbon-carbon resists fade longer than steel', () => {
  const steelTech = getVehicleTechProfile('rolls_phantom');
  const carbonTech = getVehicleTechProfile('valkyrie');

  let steelTemp = 600;
  let carbonTemp = 600;
  for (let i = 0; i < 40; i++) {
    steelTemp = stepBrakeThermal({
      currentBrakeTempC: steelTemp,
      profile: steelTech,
      speedMs: 65,
      brake: 1,
      massKg: 2560,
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
    massKg: 2560,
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

test('real-world drivetrain layouts and factory specs match official production data', () => {
  // Rolls-Royce Phantom VIII is RWD; Ghost Series II BB & Cullinan BB are AWD
  assert.equal(getVehicleTechProfile('rolls_phantom').layout, 'RWD');
  assert.equal(getVehicleTechProfile('rolls_ghost').layout, 'AWD');
  assert.equal(getVehicleTechProfile('rolls_cullinan').layout, 'AWD');

  // Pagani Utopia 6.0L AMG M158 Twin-Turbo V12 official specs
  assert.equal(CAR_PRESETS.pagani.peakTorqueNm, 1100);
  assert.equal(CAR_PRESETS.pagani.redlineRpm, 6700);
  assert.equal(CAR_PRESETS.pagani.topSpeedKmh, 350);

  // Bugatti Tourbillon, Lamborghini Revuelto, and 2025 Bentley Flying Spur Speed official specs
  assert.equal(CAR_PRESETS.bugatti.massKg, 1995);
  assert.equal(CAR_PRESETS.lamborghini.massKg, 1772);
  assert.equal(CAR_PRESETS.bentley_flying_spur.topSpeedKmh, 285);
});

