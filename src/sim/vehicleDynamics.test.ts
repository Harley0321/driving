import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_PRESETS} from '../constants';
import {
  HANDLING_PRESET_ORDER,
  HANDLING_PRESETS,
  createInitialVehicleDynamicsState,
  getNextHandlingPreset,
  resolveBarrierInteraction,
  resolveBarrierInteractionInto,
  resolveTrackSurface,
  stepVehicleDynamics,
} from './vehicleDynamics';

test('getNextHandlingPreset cycles cleanly across all handling presets', () => {
  let current = HANDLING_PRESET_ORDER[0];
  const seen = new Set([current]);
  for (let i = 0; i < HANDLING_PRESET_ORDER.length - 1; i++) {
    current = getNextHandlingPreset(current);
    seen.add(current);
  }
  assert.equal(seen.size, HANDLING_PRESET_ORDER.length);
  assert.equal(getNextHandlingPreset(current), HANDLING_PRESET_ORDER[0]);
});

test('weight transfer shifts normal load forward under braking and rearward under acceleration', () => {
  const car = CAR_PRESETS.bellerive_lumiere;
  const brakeDyn = createInitialVehicleDynamicsState(car);
  brakeDyn.prevSpeedMs = 30;
  stepVehicleDynamics(brakeDyn, {
    car,
    carId: car.id,
    driveMode: 'sport',
    handlingPreset: 'baseline',
    weatherId: 'clear',
    speedMs: 24,
    steer: 0,
    throttle: 0,
    brake: 0.9,
    handbrake: false,
    carLateral: 2.0,
    roadHalfWidth: 4.2,
    isRace: false,
    dt: 0.05,
  });
  assert.ok(brakeDyn.longG < -0.5, `expected negative braking G, got ${brakeDyn.longG}`);
  assert.ok(brakeDyn.bodyPitchRad < 0, 'braking should produce negative nose-dive pitch');
  assert.ok(brakeDyn.frontNormalLoadN > brakeDyn.rearNormalLoadN, 'braking shifts load onto front axle');

  const accelDyn = createInitialVehicleDynamicsState(car);
  accelDyn.prevSpeedMs = 15;
  stepVehicleDynamics(accelDyn, {
    car,
    carId: car.id,
    driveMode: 'track',
    handlingPreset: 'baseline',
    weatherId: 'clear',
    speedMs: 21,
    steer: 0,
    throttle: 1.0,
    brake: 0,
    handbrake: false,
    carLateral: 2.0,
    roadHalfWidth: 4.2,
    isRace: false,
    dt: 0.05,
  });
  assert.ok(accelDyn.longG > 0.5, `expected positive accel G, got ${accelDyn.longG}`);
  assert.ok(accelDyn.bodyPitchRad > 0, 'hard acceleration should produce squat pitch');
  assert.ok(accelDyn.rearNormalLoadN > accelDyn.frontNormalLoadN, 'acceleration shifts load rearward');
});

test('handbrake + steering initiates physical drift with speed scrub and countersteer recovery', () => {
  const car = CAR_PRESETS.bellerive_lumiere;
  const dyn = createInitialVehicleDynamicsState(car);
  dyn.prevSpeedMs = 24;

  // Step 1: Turn left hard and tug handbrake (0.24s) then modulate throttle through 0.56s corner entry
  for (let i = 0; i < 28; i++) {
    stepVehicleDynamics(dyn, {
      car,
      carId: car.id,
      driveMode: 'track',
      handlingPreset: 'drift',
      weatherId: 'clear',
      speedMs: 22,
      steer: -0.75,
      throttle: 0.65,
      brake: 0,
      handbrake: i < 12,
      wheelTorqueNm: 1800,
      carLateral: 1.5,
      roadHalfWidth: 6.5,
      isRace: true,
      dt: 0.02,
    });
  }

  assert.ok(dyn.isDrifting, 'car should enter physical drift state');
  assert.ok(Math.abs(dyn.driftAngleDeg) > 8, `expected drift angle > 8 deg, got ${dyn.driftAngleDeg}`);
  assert.ok(dyn.driftSpeedScrubForceN > 100, 'sustained drift must scrub forward speed');
  assert.ok(Math.abs(dyn.bodyRollRad) > 0.005, 'cornering drift must produce visible body roll');

  // Step 2: Release throttle/handbrake and countersteer right to catch and stabilize the slide
  const peakDriftDeg = Math.abs(dyn.driftAngleDeg);
  for (let i = 0; i < 45; i++) {
    stepVehicleDynamics(dyn, {
      car,
      carId: car.id,
      driveMode: 'track',
      handlingPreset: 'drift',
      weatherId: 'clear',
      speedMs: 18,
      steer: i < 20 ? 0.55 : 0.0,
      throttle: 0.15,
      brake: 0,
      handbrake: false,
      wheelTorqueNm: 200,
      carLateral: 1.5,
      roadHalfWidth: 6.5,
      isRace: true,
      dt: 0.02,
    });
  }

  assert.ok(
    Math.abs(dyn.driftAngleDeg) < peakDriftDeg,
    `countersteering should recover drift angle (${dyn.driftAngleDeg} vs peak ${peakDriftDeg})`
  );
});

test('baseline cornering stays planted without runaway spinout when steering is released', () => {
  const car = CAR_PRESETS.bellerive_lumiere;
  const dyn = createInitialVehicleDynamicsState(car);
  dyn.prevSpeedMs = 30;

  let maxDriftDeg = 0;
  for (let i = 0; i < 40; i++) {
    stepVehicleDynamics(dyn, {
      car,
      carId: car.id,
      driveMode: 'sport',
      handlingPreset: 'baseline',
      weatherId: 'clear',
      speedMs: 30,
      steer: -0.78,
      throttle: 0.8,
      brake: 0,
      handbrake: false,
      wheelTorqueNm: 1600,
      carLateral: 1.5,
      roadHalfWidth: 4.2,
      isRace: false,
      speedSensitiveSteering: true,
      dt: 0.016,
    });
    maxDriftDeg = Math.max(maxDriftDeg, Math.abs(dyn.driftAngleDeg));
  }
  assert.ok(maxDriftDeg < 11, `normal baseline turn should not spin out (${maxDriftDeg} deg)`);

  for (let i = 0; i < 50; i++) {
    stepVehicleDynamics(dyn, {
      car,
      carId: car.id,
      driveMode: 'sport',
      handlingPreset: 'baseline',
      weatherId: 'clear',
      speedMs: 31,
      steer: 0,
      throttle: 0.8,
      brake: 0,
      handbrake: false,
      wheelTorqueNm: 1400,
      carLateral: 0.2,
      roadHalfWidth: 4.2,
      isRace: false,
      speedSensitiveSteering: true,
      dt: 0.016,
    });
  }
  assert.ok(
    Math.abs(dyn.driftAngleDeg) < 2.0 && !dyn.isDrifting,
    `releasing steering should self-stabilize cleanly (got ${dyn.driftAngleDeg} deg)`
  );
});

test('resolveBarrierInteraction deflects angled guardrail contact smoothly without pinning yaw', () => {
  const car = CAR_PRESETS.bellerive_lumiere;
  const dyn = createInitialVehicleDynamicsState(car);
  dyn.latVelMs = 12.0;
  dyn.yawRateRadSec = 1.4;

  // Car nose angled strongly left (+0.65 rad) hitting left guardrail (-3.25m)
  const result = resolveBarrierInteraction({
    carLateral: -3.22,
    lateralDx: -0.25,
    carYaw: 0.65,
    maxLateral: 3.25,
    dyn,
    speedMs: 28,
    dt: 0.016,
  });

  assert.equal(result.hitBarrier, true);
  assert.equal(result.wallSign, -1);
  assert.equal(result.carLateral, -3.25);
  assert.ok(
    Math.abs(result.carYaw) < 0.12,
    `barrier should glance nose near parallel instead of pinning (${result.carYaw})`
  );
  assert.ok(dyn.yawRateRadSec < 0, 'outward yaw rate toward left wall should deflect');
  assert.ok(result.speedScrubFactor > 0.94, 'glancing wall rub must not stall forward speed');
});

test('resolveTrackSurface detects asphalt, race kerbs, gravel shoulders, rain, and snow grip drops', () => {
  const dryRoad = resolveTrackSurface({
    weatherId: 'clear',
    carLateral: 1.0,
    roadHalfWidth: 6.5,
    isRace: true,
  });
  const kerb = resolveTrackSurface({
    weatherId: 'clear',
    carLateral: 5.5,
    roadHalfWidth: 6.5,
    isRace: true,
  });
  const shoulder = resolveTrackSurface({
    weatherId: 'clear',
    carLateral: 6.1,
    roadHalfWidth: 6.5,
    isRace: true,
  });
  const snow = resolveTrackSurface({
    weatherId: 'snow',
    carLateral: 1.0,
    roadHalfWidth: 6.5,
    isRace: true,
  });

  assert.equal(dryRoad.surfaceType, 'asphalt');
  assert.equal(dryRoad.gripMultiplier, 1.0);
  assert.equal(kerb.surfaceType, 'kerb');
  assert.ok(kerb.gripMultiplier < dryRoad.gripMultiplier && kerb.rumbleStrength > 0.3);
  assert.equal(shoulder.surfaceType, 'shoulder');
  assert.ok(shoulder.gripMultiplier < kerb.gripMultiplier && shoulder.rollingResistanceMultiplier > 2.0);
  assert.equal(snow.surfaceType, 'snow');
  assert.ok(snow.gripMultiplier < 0.6);
  assert.ok(HANDLING_PRESETS.grip.gripScale > HANDLING_PRESETS.drift.gripScale);
});

test('tireGripScale and driftStrength customize cornering hold and sustained drift angle', () => {
  const car = CAR_PRESETS.bellerive_lumiere;
  const highGripDyn = createInitialVehicleDynamicsState(car);
  const driftDyn = createInitialVehicleDynamicsState(car);
  highGripDyn.prevSpeedMs = 28;
  driftDyn.prevSpeedMs = 28;

  for (let i = 0; i < 42; i++) {
    stepVehicleDynamics(highGripDyn, {
      car,
      carId: car.id,
      driveMode: 'track',
      handlingPreset: 'baseline',
      weatherId: 'clear',
      speedMs: 28,
      steer: -0.7,
      throttle: 0.8,
      brake: 0,
      handbrake: i < 8,
      wheelTorqueNm: 1850,
      tcsEnabled: false,
      carLateral: 1.0,
      roadHalfWidth: 6.5,
      isRace: true,
      tireGripScale: 1.35,
      driftStrength: 0.45,
      dt: 0.02,
    });
    stepVehicleDynamics(driftDyn, {
      car,
      carId: car.id,
      driveMode: 'track',
      handlingPreset: 'baseline',
      weatherId: 'clear',
      speedMs: 28,
      steer: -0.7,
      throttle: 0.8,
      brake: 0,
      handbrake: i < 8,
      wheelTorqueNm: 1850,
      tcsEnabled: false,
      carLateral: 1.0,
      roadHalfWidth: 6.5,
      isRace: true,
      tireGripScale: 0.75,
      driftStrength: 1.55,
      dt: 0.02,
    });
  }

  assert.ok(
    driftDyn.isDrifting && Math.abs(driftDyn.driftAngleDeg) > Math.abs(highGripDyn.driftAngleDeg) + 4,
    `higher driftStrength & lower grip should sustain a much wider drift (${driftDyn.driftAngleDeg} vs ${highGripDyn.driftAngleDeg})`
  );
  assert.ok(
    Math.abs(highGripDyn.latG) > 0.7,
    `high grip car should generate crisp cornering lateral G (${highGripDyn.latG})`
  );
});

test('high-speed driving at 320 km/h stays stable and settles micro-yaw oscillation', () => {
  const car = CAR_PRESETS.nordmark_skagen;
  const dyn = createInitialVehicleDynamicsState(car);
  dyn.prevSpeedMs = 88.9;
  dyn.yawRateRadSec = 0.22;
  dyn.latVelMs = 1.6;

  for (let i = 0; i < 60; i++) {
    stepVehicleDynamics(dyn, {
      car,
      carId: car.id,
      driveMode: 'track',
      handlingPreset: 'baseline',
      weatherId: 'clear',
      speedMs: 88.9,
      steer: 0,
      throttle: 0.85,
      brake: 0,
      handbrake: false,
      wheelTorqueNm: 1200,
      downforceKg: 420,
      carLateral: 0,
      roadHalfWidth: 6.5,
      isRace: true,
      speedSensitiveSteering: true,
      dt: 0.016,
    });
  }

  assert.ok(
    Math.abs(dyn.yawRateRadSec) < 0.04,
    `high-speed disturbance must damp cleanly (got yawRate=${dyn.yawRateRadSec})`
  );
  assert.ok(
    Math.abs(dyn.driftAngleDeg) < 1.5,
    `high-speed slip angle should settle back to straight (got ${dyn.driftAngleDeg} deg)`
  );
});


test('resolveBarrierInteractionInto reuses its result object and matches the safe wrapper', () => {
  const wrappedDyn = createInitialVehicleDynamicsState();
  const reusedDyn = createInitialVehicleDynamicsState();
  wrappedDyn.latVelMs = 2.4;
  reusedDyn.latVelMs = 2.4;
  wrappedDyn.yawRateRadSec = 1.1;
  reusedDyn.yawRateRadSec = 1.1;

  const expected = resolveBarrierInteraction({
    carLateral: -3.22,
    lateralDx: -0.25,
    carYaw: 0.65,
    maxLateral: 3.25,
    dyn: wrappedDyn,
    speedMs: 28,
    dt: 0.016,
  });
  const out = {
    hitBarrier: false,
    wallSign: 0 as -1 | 0 | 1,
    carLateral: 0,
    carYaw: 0,
    speedScrubFactor: 1,
  };
  const actual = resolveBarrierInteractionInto(
    out,
    -3.22,
    -0.25,
    0.65,
    3.25,
    reusedDyn,
    28,
    0.016
  );

  assert.equal(actual, out);
  assert.deepEqual(actual, expected);
  assert.deepEqual(reusedDyn, wrappedDyn);
});
