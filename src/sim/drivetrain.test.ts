import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_PRESETS, WEATHER_PRESETS} from '../constants';
import {getMaxForwardGear} from './shifterLayouts';
import {
  attemptIgnition,
  computeBiteHapticStrength,
  computeClutchEngagement,
  createInitialDrivetrainState,
  lookupMaxEngineTorque,
  stepDrivetrain,
} from './drivetrain';
import type {ControlInputs, Gear} from '../types';

function makeInputs(overrides: Partial<ControlInputs> = {}): ControlInputs {
  return {
    steer: 0,
    throttle: 0,
    brake: 0,
    clutchDepressed: 0,
    handbrake: false,
    requestedGear: 0,
    turnSignal: 'none',
    ...overrides,
  };
}

test('clutch engagement curve has free play, smooth bite zone, and full lock', () => {
  assert.equal(computeClutchEngagement(1.0), 0);
  assert.equal(computeClutchEngagement(0.9), 0);
  const midBite = computeClutchEngagement(0.5);
  assert.ok(midBite > 0.25 && midBite < 0.75, `midBite=${midBite}`);
  assert.equal(computeClutchEngagement(0.0), 1);
});

test('bite haptic strength peaks in bite zone when running in gear', () => {
  assert.equal(computeBiteHapticStrength(0.46, 500, false, true), 0);
  assert.equal(computeBiteHapticStrength(0.46, 500, true, false), 0);
  const strength = computeBiteHapticStrength(0.46, 600, true, true);
  assert.ok(strength > 0.7, `expected strong bite haptic, got ${strength}`);
  assert.equal(computeBiteHapticStrength(0.98, 600, true, true), 0);
});

test('ignition requires neutral or clutch depressed', () => {
  const state = createInitialDrivetrainState(false);
  state.gear = 1;
  const fail = attemptIgnition(state, 0.1);
  assert.equal(fail.started, false);
  assert.equal(fail.reason, 'clutch_required');

  const ok = attemptIgnition(state, 0.85);
  assert.equal(ok.started, true);
  assert.equal(state.engineRunning, true);
});

test('shifting without depressing clutch triggers gear grind and blocks gear change', () => {
  const state = createInitialDrivetrainState(true);
  const inputs = makeInputs({clutchDepressed: 0.1, requestedGear: 1});
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.lastShiftQuality, 'grind');
  assert.equal(state.gear, 0);
});

test('holding clutch at bite point smoothly accelerates vehicle without stalling', () => {
  const state = createInitialDrivetrainState(true);
  // Shift to 1st with clutch pressed
  const inputs = makeInputs({clutchDepressed: 1.0, requestedGear: 1});
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.gear, 1);

  // Ease clutch to bite point (~52% depressed -> ~0.47 engagement) with light throttle
  inputs.clutchDepressed = 0.52;
  inputs.throttle = 0.22;
  for (let i = 0; i < 60; i++) {
    stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  }
  assert.equal(state.engineRunning, true);
  assert.equal(state.stalled, false);
  assert.ok(state.speedKmh > 3.5, `expected smooth launch, got ${state.speedKmh}`);
  assert.equal(state.inBiteZone, true);
  assert.ok(state.biteHapticStrength > 0.1);
});

test('dumping clutch in 1st with brake held stalls the engine', () => {
  const state = createInitialDrivetrainState(true);
  const inputs = makeInputs({clutchDepressed: 1.0, requestedGear: 1});
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);

  inputs.clutchDepressed = 0.0;
  inputs.brake = 1.0;
  inputs.throttle = 0.0;
  for (let i = 0; i < 40; i++) {
    stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  }
  assert.equal(state.stalled, true);
  assert.equal(state.engineRunning, false);
  assert.equal(state.rpm, 0);
});

test('snow weather increases braking distance / triggers ABS easier than clear dry road', () => {
  const dry = createInitialDrivetrainState(true);
  dry.speedMs = 20;
  const snow = createInitialDrivetrainState(true);
  snow.speedMs = 20;

  const brakeInputs = makeInputs({clutchDepressed: 1.0, brake: 0.9});
  for (let i = 0; i < 30; i++) {
    stepDrivetrain(dry, brakeInputs, WEATHER_PRESETS.clear, 0, 0.016);
    stepDrivetrain(snow, brakeInputs, WEATHER_PRESETS.snow, 0, 0.016);
  }
  assert.ok(snow.speedMs > dry.speedMs, 'snow should take longer to stop');
  assert.equal(snow.absActive, true);
});

test('Veltari Solen R12 reaches 100 km/h in ~3s and tops 350+ km/h across 7-speed dogleg gearbox', () => {
  const solen = CAR_PRESETS.veltari_solen;
  const state = createInitialDrivetrainState(true, solen);
  const inputs = makeInputs({clutchDepressed: 1.0, requestedGear: 1});
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, solen);

  // Quick clutch release launch to 100 km/h in 1st gear (~3.0 seconds)
  inputs.throttle = 1.0;
  inputs.clutchDepressed = 0.0;
  for (let i = 0; i < 190; i++) {
    stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, solen);
  }
  assert.ok(
    state.speedKmh >= 98,
    `expected Solen R12 0-100 km/h in ~3.0s, got ${state.speedKmh.toFixed(1)} km/h`
  );

  // Shift progressively through 2 -> 7 and hold WOT to test hypercar Vmax
  for (const gear of [2, 3, 4, 5, 6, 7] as const) {
    inputs.clutchDepressed = 1.0;
    inputs.requestedGear = gear;
    stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, solen);
    inputs.clutchDepressed = 0.0;
    const steps = gear === 7 ? 420 : 200;
    for (let i = 0; i < steps; i++) {
      stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, solen);
    }
  }
  assert.ok(
    state.speedKmh >= 350 && state.speedKmh <= 410,
    `expected Solen R12 top speed 350-410 km/h, got ${state.speedKmh.toFixed(1)} km/h`
  );
});

test('all 44 hypercar, supercar, JDM, and luxury presets have valid dyno curves and RPM limits', () => {
  assert.equal(CAR_ORDER.length, 44);
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    assert.ok(car.redlineRpm < car.maxRpm, `${id} redline < maxRpm`);
    assert.ok(car.idleRpm > car.stallRpm, `${id} idle > stall`);
    assert.ok(car.optimalRpmLow < car.optimalRpmHigh, `${id} optimal RPM band`);
    assert.ok(car.torqueCurve.length >= 6, `${id} torque curve points`);
    assert.ok(lookupMaxEngineTorque(car.optimalRpmHigh, car) > 200, `${id} torque > 200`);
  }
});

test('all 44 vehicles achieve realistic top speeds near their rated topSpeedKmh using their real gear count', () => {
  const runTopSpeed = (carId: (typeof CAR_ORDER)[number]) => {
    const car = CAR_PRESETS[carId];
    const maxGear = getMaxForwardGear(car);
    const state = createInitialDrivetrainState(true, car);
    const inputs = makeInputs({clutchDepressed: 1.0, requestedGear: 1});
    stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, car);
    inputs.clutchDepressed = 0.0;
    inputs.throttle = 1.0;
    for (let i = 0; i < 160; i++) {
      stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, car);
    }
    for (let g = 2; g <= maxGear; g++) {
      const gear = g as Gear;
      inputs.clutchDepressed = 1.0;
      inputs.requestedGear = gear;
      stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, car);
      inputs.clutchDepressed = 0.0;
      const steps = g === maxGear ? 1600 : 200;
      for (let i = 0; i < steps; i++) {
        stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016, car);
      }
    }
    return state.speedKmh;
  };

  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const topSpeed = runTopSpeed(id);
    assert.ok(
      topSpeed >= car.topSpeedKmh * 0.85 && topSpeed <= car.topSpeedKmh * 1.15,
      `${id} top speed ${topSpeed.toFixed(1)} km/h outside expected band near ${car.topSpeedKmh} km/h`
    );
  }
});

test('reverse gear lockout, overspeed protection, and non-existent gear guards behave realistically', () => {
  const state = createInitialDrivetrainState(true);
  state.gear = 2;
  state.speedMs = 12; // ~43 km/h forward
  const inputs = makeInputs({clutchDepressed: 1.0, requestedGear: -1});

  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.gear, 2);
  assert.equal(state.lastShiftQuality, 'grind');
  assert.equal(state.lastShiftBlockReason, 'direction');
  assert.equal(inputs.requestedGear, 2);

  // Overspeed protection: trying to grab 1st gear at 75 m/s blocks shift with overspeed reason
  state.gear = 5;
  state.speedMs = 75;
  inputs.requestedGear = 1;
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.gear, 5);
  assert.equal(state.lastShiftQuality, 'grind');
  assert.equal(state.lastShiftBlockReason, 'overspeed');

  // 5-speed car ignores requests for 6th gear cleanly
  const palladian = CAR_PRESETS.margrave_palladian;
  const palladianState = createInitialDrivetrainState(true, palladian);
  palladianState.gear = 5;
  const palladianInputs = makeInputs({clutchDepressed: 1.0, requestedGear: 6});
  stepDrivetrain(palladianState, palladianInputs, WEATHER_PRESETS.clear, 0, 0.016, palladian);
  assert.equal(palladianState.gear, 5);
  assert.equal(palladianInputs.requestedGear, 5);

  // Slow below threshold (<= 1.5 m/s) -> Reverse engages smoothly
  state.gear = 0;
  state.speedMs = 0.4;
  inputs.requestedGear = -1;
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.gear, -1);
  assert.equal(state.lastShiftBlockReason, 'none');

  // Reversing fast blocks forward 1st gear
  state.speedMs = -6.0;
  inputs.requestedGear = 1;
  stepDrivetrain(state, inputs, WEATHER_PRESETS.clear, 0, 0.016);
  assert.equal(state.gear, -1);
  assert.equal(state.lastShiftQuality, 'grind');
  assert.equal(state.lastShiftBlockReason, 'direction');
});


