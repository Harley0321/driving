import {
  CLUTCH_BITE_MAX,
  CLUTCH_BITE_MIN,
  CLUTCH_BITE_SWEET_HIGH,
  CLUTCH_BITE_SWEET_LOW,
  DEFAULT_CAR,
} from '../constants';
import type {
  CarPreset,
  ControlInputs,
  DriveModeId,
  DrivetrainState,
  Gear,
  HandlingPresetId,
  WeatherPreset,
} from '../types';
import {getMaxForwardGear} from './shifterLayouts';
import {
  INITIAL_TIRE_TEMP_C,
  classifyTireCondition,
  classifyTireTemperature,
  computeTireTempStep,
  computeTireWearStep,
} from './tireWear';
import {
  DRIVE_MODE_PRESETS,
  type VehicleTechOptions,
  evaluateTractionAndTcs,
  getVehicleTechProfile,
  stepActiveAero,
  stepBrakeThermal,
  stepHybridSystem,
  stepTurboBoost,
} from './vehicleTech';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/**
 * Interpolates peak engine torque (Nm) from the active car's dyno lookup table.
 */
export function lookupMaxEngineTorque(
  rpm: number,
  car: CarPreset = DEFAULT_CAR
): number {
  const pts = car.torqueCurve;
  if (rpm <= pts[0][0]) return pts[0][1];
  if (rpm >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [r0, t0] = pts[i];
    const [r1, t1] = pts[i + 1];
    if (rpm >= r0 && rpm <= r1) {
      const alpha = (rpm - r0) / (r1 - r0);
      return t0 + (t1 - t0) * alpha;
    }
  }
  return pts[0][1];
}

/**
 * Maps clutch pedal depression [1 = floor, 0 = released] to non-linear
 * clamping engagement [0 = open, 1 = locked] with a realistic bite zone.
 */
export function computeClutchEngagement(clutchDepressed: number): number {
  const pedalRelease = clamp01(1 - clamp01(clutchDepressed));
  // Bottom free-play (0..0.16) has zero clamping
  if (pedalRelease <= 0.16) return 0;
  // Top lock-in (0.82..1.0) is fully clamped
  if (pedalRelease >= 0.82) return 1;
  // Smooth S-curve across the friction travel region
  const t = (pedalRelease - 0.16) / (0.82 - 0.16);
  return t * t * (3 - 2 * t);
}

/**
 * Computes haptic vibration strength [0..1] for the clutch biting point.
 * Peaks in the friction sweet spot (34%..58%) when flywheel and input shaft
 * have relative slip or torque load.
 */
export function computeBiteHapticStrength(
  engagement: number,
  slipRpm: number,
  engineRunning: boolean,
  inGear: boolean
): number {
  if (!engineRunning || !inGear) return 0;
  if (engagement < CLUTCH_BITE_MIN || engagement > CLUTCH_BITE_MAX) return 0;

  const center = (CLUTCH_BITE_SWEET_LOW + CLUTCH_BITE_SWEET_HIGH) * 0.5;
  const halfSpan = (CLUTCH_BITE_MAX - CLUTCH_BITE_MIN) * 0.5;
  const dist = Math.abs(engagement - center) / Math.max(halfSpan, 0.01);
  const zoneBell = clamp01(1 - dist * dist);

  // Slip factor ensures strong tactile feedback when plates kiss and transmit torque
  const slipFactor = clamp(Math.abs(slipRpm) / 650, 0.25, 1.0);
  return clamp01(zoneBell * slipFactor);
}

export function computeWheelSyncRpm(
  speedMs: number,
  gear: Gear,
  car: CarPreset = DEFAULT_CAR
): number {
  const ratio = car.gearRatios[gear] ?? 0;
  if (ratio === 0) return 0;
  const wheelRpm = (speedMs / (2 * Math.PI * car.wheelRadiusM)) * 60;
  return wheelRpm * ratio * car.finalDriveRatio;
}

export function recommendGearForSpeed(
  speedKmh: number,
  currentGear: Gear,
  car: CarPreset = DEFAULT_CAR,
  driveMode: DriveModeId = 'sport'
): {
  recommendedGear: Gear;
  shiftSuggestion: 'up' | 'down' | 'ok';
} {
  if (currentGear === -1) {
    return {recommendedGear: -1, shiftSuggestion: 'ok'};
  }
  const maxGear = getMaxForwardGear(car);
  const modeShiftScale = DRIVE_MODE_PRESETS[driveMode].shiftScale;
  const scale = (car.topSpeedKmh / 375) * modeShiftScale;
  let ideal: Gear = 1;
  if (maxGear >= 7 && speedKmh >= 275 * scale) ideal = 7;
  else if (maxGear >= 6 && speedKmh >= 215 * scale) ideal = 6;
  else if (speedKmh >= 145 * scale) ideal = 5;
  else if (speedKmh >= 95 * scale) ideal = 4;
  else if (speedKmh >= 55 * scale) ideal = 3;
  else if (speedKmh >= 22 * modeShiftScale) ideal = 2;

  if (currentGear === 0) {
    return {recommendedGear: speedKmh < 3 ? 1 : ideal, shiftSuggestion: 'ok'};
  }

  if (ideal > currentGear) return {recommendedGear: ideal, shiftSuggestion: 'up'};
  if (ideal < currentGear && speedKmh > 8) {
    return {recommendedGear: ideal, shiftSuggestion: 'down'};
  }
  return {recommendedGear: currentGear, shiftSuggestion: 'ok'};
}

export function createInitialDrivetrainState(
  engineRunning = false,
  car: CarPreset = DEFAULT_CAR
): DrivetrainState {
  const tech = getVehicleTechProfile(car.id);
  return {
    engineRunning,
    stalled: false,
    rpm: engineRunning ? car.idleRpm : 0,
    gear: 0,
    clutchEngagement: 1,
    inBiteZone: false,
    biteHapticStrength: 0,
    clutchSlipRpm: 0,
    speedMs: 0,
    speedKmh: 0,
    targetSyncRpm: 0,
    wheelTorqueNm: 0,
    fuelRateL100Km: 0,
    lastShiftQuality: 'none',
    lastShiftBlockReason: 'none',
    absActive: false,
    tractionSlip: false,
    roadGradeRad: 0,
    recommendedGear: 1,
    shiftSuggestion: 'ok',
    distanceM: 0,
    isLugging: false,
    tireConditionPct: 100,
    tireTempC: INITIAL_TIRE_TEMP_C,
    driveMode: tech.defaultDriveMode,
    handlingPreset: 'baseline',
    tcsEnabled: true,
    autoRevMatchEnabled: false,
    boostBar: 0,
    hybridPowerKw: 0,
    batterySocPct: tech.hybridPeakKw > 0 ? 82 : 0,
    activeAeroMode: tech.aeroSystem === 'ground_fan' ? 'GROUND_FAN' : 'STOWED',
    aeroWingDeploy: 0,
    downforceKg: 0,
    brakeTempC: 28,
    tcsIntervening: false,
    revMatchBlipActive: false,
    latG: 0,
    longG: 0,
    slipAngleDeg: 0,
    driftAngleDeg: 0,
    bodyRollRad: 0,
    bodyPitchRad: 0,
    surfaceType: 'asphalt',
    isDrifting: false,
  };
}

export interface IgnitionAttemptResult {
  started: boolean;
  reason: 'started' | 'already_running' | 'clutch_required' | 'turned_off';
}

export function attemptIgnition(
  state: DrivetrainState,
  clutchDepressed: number,
  forceStart = false,
  car: CarPreset = DEFAULT_CAR
): IgnitionAttemptResult {
  if (state.engineRunning && !forceStart) {
    state.engineRunning = false;
    state.rpm = 0;
    state.stalled = false;
    return {started: false, reason: 'turned_off'};
  }
  if (state.engineRunning && forceStart) {
    return {started: true, reason: 'already_running'};
  }
  if (state.gear === 0 || clutchDepressed >= 0.65) {
    state.engineRunning = true;
    state.stalled = false;
    state.rpm = car.idleRpm + 220; // startup flare
    return {started: true, reason: 'started'};
  }
  // Attempting to crank in gear without clutch depressed lurches slightly
  state.speedMs += Math.sign(car.gearRatios[state.gear] ?? 0) * 0.25;
  return {started: false, reason: 'clutch_required'};
}

export interface DrivetrainStepExtraOptions extends VehicleTechOptions {
  handlingPreset?: HandlingPresetId;
  driftSpeedScrubForceN?: number;
  surfaceGripMultiplier?: number;
  rollingResistanceMultiplier?: number;
  tireGripMultiplier?: number;
}

export function stepDrivetrain(
  state: DrivetrainState,
  inputs: ControlInputs,
  weather: WeatherPreset,
  roadGradeRad: number,
  rawDt: number,
  car: CarPreset = DEFAULT_CAR,
  techOptions?: DrivetrainStepExtraOptions
): DrivetrainState {
  const dt = clamp(rawDt, 0.0001, 0.05);
  state.roadGradeRad = roadGradeRad;
  state.lastShiftQuality = 'none';
  state.lastShiftBlockReason = 'none';
  state.revMatchBlipActive = false;

  if (techOptions?.driveMode) state.driveMode = techOptions.driveMode;
  if (techOptions?.handlingPreset) state.handlingPreset = techOptions.handlingPreset;
  if (techOptions?.tcsEnabled !== undefined) state.tcsEnabled = techOptions.tcsEnabled;
  if (techOptions?.autoRevMatchEnabled !== undefined) {
    state.autoRevMatchEnabled = techOptions.autoRevMatchEnabled;
  }

  const profile = getVehicleTechProfile(car.id);
  const driveCal = DRIVE_MODE_PRESETS[state.driveMode];

  const engagement = computeClutchEngagement(inputs.clutchDepressed);
  state.clutchEngagement = engagement;

  // Handle gear selector changes
  if (inputs.requestedGear !== state.gear) {
    if (inputs.requestedGear === 0) {
      state.gear = 0;
    } else if (!(car.gearRatios[inputs.requestedGear] ?? 0)) {
      // Gear does not exist in this car's manual gearbox (e.g. 6th/7th on a 5/6-speed car)
      inputs.requestedGear = state.gear;
    } else {
      const directionalLockout =
        (inputs.requestedGear === -1 && state.speedMs > 1.5) ||
        (inputs.requestedGear >= 1 && state.speedMs < -1.5);

      if (directionalLockout) {
        // Prevent engaging reverse while rolling forward (or forward gears while reversing fast)
        state.lastShiftQuality = 'grind';
        state.lastShiftBlockReason = 'direction';
        inputs.requestedGear = state.gear;
      } else {
        const targetSync = computeWheelSyncRpm(state.speedMs, inputs.requestedGear, car);
        const overspeedLockout =
          inputs.requestedGear >= 1 &&
          state.speedMs > 2.0 &&
          targetSync > car.maxRpm * 1.06;

        if (overspeedLockout) {
          // Money-shift protection: block downshift that would catastrophically over-rev the engine
          state.lastShiftQuality = 'grind';
          state.lastShiftBlockReason = 'overspeed';
          inputs.requestedGear = state.gear;
        } else {
          const clutchOpenEnough = inputs.clutchDepressed >= 0.58;
          const isDownshift =
            inputs.requestedGear >= 1 &&
            (state.gear === 0 || inputs.requestedGear < state.gear);

          // Electronic Auto Rev-Match downshift throttle blip
          if (
            state.autoRevMatchEnabled &&
            state.engineRunning &&
            clutchOpenEnough &&
            isDownshift &&
            state.speedMs > 2.5 &&
            targetSync > state.rpm &&
            targetSync < car.redlineRpm * 0.96
          ) {
            state.rpm = clamp(targetSync, car.idleRpm, car.redlineRpm - 120);
            state.revMatchBlipActive = true;
          }

          const rpmDiff = Math.abs(state.rpm - targetSync);
          const revMatchedFloating = rpmDiff <= 220 && state.engineRunning;

          if (clutchOpenEnough || revMatchedFloating) {
            state.gear = inputs.requestedGear;
            if (state.engineRunning && Math.abs(state.speedMs) > 1.2) {
              if (rpmDiff <= 320) state.lastShiftQuality = 'perfect';
              else if (rpmDiff <= 850) state.lastShiftQuality = 'good';
              else state.lastShiftQuality = 'rough';
            }
          } else {
            // Gear grind! Refuse engagement and emit grind feedback
            state.lastShiftQuality = 'grind';
            state.lastShiftBlockReason = 'clutch';
            inputs.requestedGear = state.gear;
          }
        }
      }
    }
  }

  const aeroStep = stepActiveAero({
    currentDeploy: state.aeroWingDeploy,
    profile,
    car,
    speedMs: state.speedMs,
    brake: inputs.brake,
    throttle: inputs.throttle,
    steer: inputs.steer,
    driveMode: state.driveMode,
    dt,
  });
  state.activeAeroMode = aeroStep.activeAeroMode;
  state.aeroWingDeploy = aeroStep.aeroWingDeploy;
  state.downforceKg = aeroStep.downforceKg;

  const brakeThermal = stepBrakeThermal({
    currentBrakeTempC: state.brakeTempC,
    profile,
    speedMs: state.speedMs,
    brake: inputs.brake,
    massKg: car.massKg,
    dt,
  });
  state.brakeTempC = brakeThermal.brakeTempC;

  const ratio = car.gearRatios[state.gear] ?? 0;
  const totalRatio = ratio * car.finalDriveRatio;
  const subSteps = 4;
  const subDt = dt / subSteps;
  const tireCondition = classifyTireCondition(state.tireConditionPct);
  const tireTemp = classifyTireTemperature(state.tireTempC);

  let lastWheelTorque = 0;
  let absTriggered = false;
  let tractionTriggered = false;
  let tcsActive = false;

  for (let s = 0; s < subSteps; s++) {
    const rawThrottle = state.engineRunning ? clamp01(inputs.throttle) : 0;
    const throttle =
      rawThrottle > 0 ? Math.pow(rawThrottle, driveCal.throttleExponent) : 0;

    const turbo = stepTurboBoost({
      currentBoostBar: state.boostBar,
      profile,
      car,
      rpm: state.rpm,
      throttle,
      engineRunning: state.engineRunning,
      dt: subDt,
    });
    state.boostBar = turbo.boostBar;

    const hybrid = stepHybridSystem({
      currentSocPct: state.batterySocPct,
      profile,
      car,
      rpm: state.rpm,
      speedMs: state.speedMs,
      throttle,
      brake: inputs.brake,
      engineRunning: state.engineRunning,
      driveMode: state.driveMode,
      dt: subDt,
    });
    state.batterySocPct = hybrid.batterySocPct;
    state.hybridPowerKw = hybrid.hybridPowerKw;

    // Engine torque + turbo boost + hybrid e-motor fill + ECU idle governor
    let engineTorque = 0;
    if (state.engineRunning) {
      const peakTorque = lookupMaxEngineTorque(state.rpm, car) * turbo.torqueMultiplier;
      // Soft rev limiter near max RPM + optional factory electronic speed governor
      const limiterScale =
        state.rpm > car.redlineRpm
          ? clamp01(1 - (state.rpm - car.redlineRpm) / (car.maxRpm - car.redlineRpm))
          : 1;
      const speedKmhNow = Math.abs(state.speedMs) * 3.6;
      const speedGovernorScale =
        car.speedLimiterKmh && car.speedLimiterKmh > 0
          ? clamp01(1 - Math.max(0, speedKmhNow - (car.speedLimiterKmh - 1.8)) / 3.0)
          : 1;
      engineTorque =
        (throttle * peakTorque + hybrid.eMotorTorqueNm) *
        limiterScale *
        speedGovernorScale;

      // ECU idle air control (adds modest torque to keep idle steady and allow gentle bite creep)
      if (state.rpm < car.idleRpm + 70) {
        const idleDeficit = (car.idleRpm + 70 - state.rpm) / car.idleRpm;
        engineTorque += clamp(idleDeficit * 165, 0, 125);
      }
    }

    // Internal pumping & friction drag (produces engine braking when off-throttle)
    const engineFrictionTorque =
      state.engineRunning
        ? 14 + (state.rpm / car.maxRpm) * 52
        : 36 + (state.rpm / car.maxRpm) * 58;

    // Compute sync RPM from wheel speed
    const syncRpm = computeWheelSyncRpm(state.speedMs, state.gear, car);
    state.targetSyncRpm = syncRpm;

    let clutchTorque = 0; // torque pulled from engine toward transmission
    if (state.gear !== 0 && engagement > 0.005) {
      // Progressive carbon clutch clamping curve (gentle in bite zone, locks hard near 1.0)
      const clampCurve = engagement * engagement * 0.82 + engagement * 0.18;
      const maxClutchCapacity = clampCurve * car.maxClutchCapacityNm;
      const rpmSlip = state.rpm - syncRpm;
      const transferCoeff = 0.18 * engagement + 0.72 * Math.pow(engagement, 3);
      const rawTransfer = rpmSlip * transferCoeff;
      clutchTorque = clamp(rawTransfer, -maxClutchCapacity, maxClutchCapacity);
      state.clutchSlipRpm = rpmSlip;
    } else {
      state.clutchSlipRpm = 0;
    }

    // Update engine angular speed
    const netEngineTorque = engineTorque - engineFrictionTorque - clutchTorque;
    const radPerSecDelta = (netEngineTorque / car.engineInertia) * subDt;
    const rpmDelta = (radPerSecDelta * 60) / (2 * Math.PI);
    state.rpm = clamp(state.rpm + rpmDelta, 0, car.maxRpm);

    // Check stall condition (engine running, clutch engaged under load below stall RPM)
    if (
      state.engineRunning &&
      state.gear !== 0 &&
      engagement > 0.28 &&
      state.rpm < car.stallRpm &&
      rawThrottle < 0.25
    ) {
      state.engineRunning = false;
      state.stalled = true;
      state.rpm = 0;
    }

    // Wheel torque & hypercar traction physics (with active aero downforce & AWD / TCS)
    const rawWheelTorque = clutchTorque * totalRatio * 0.94;
    lastWheelTorque = rawWheelTorque;
    const rawDriveForce = rawWheelTorque / car.wheelRadiusM;

    const surfaceGrip = techOptions?.surfaceGripMultiplier ?? 1.0;
    const userTireGrip = clamp(techOptions?.tireGripMultiplier ?? 1.0, 0.65, 1.35);
    const effectiveWeatherGrip = weather.gripMultiplier * surfaceGrip;
    const aeroDownforceN = aeroStep.downforceKg * 9.81 * effectiveWeatherGrip;
    const maxTireForce =
      (car.massKg * 9.81 + aeroDownforceN) *
      car.tireGripCoeff *
      userTireGrip *
      effectiveWeatherGrip *
      tireCondition.gripFactor *
      tireTemp.gripFactor;

    const tractionRes = evaluateTractionAndTcs({
      rawDriveForceN: rawDriveForce,
      maxTireForceN: maxTireForce,
      engagement,
      profile,
      driveMode: state.driveMode,
      tcsEnabled: state.tcsEnabled,
      weatherGripMultiplier: effectiveWeatherGrip,
      speedMs: state.speedMs,
    });
    const driveForce = tractionRes.driveForceN;
    if (tractionRes.tractionSlip) tractionTriggered = true;
    if (tractionRes.tcsIntervening) tcsActive = true;

    // Resistances: active hypercar aero drag + rolling resistance + drift scrub + road grade
    const aeroDrag =
      -car.aeroDragCoeff *
      aeroStep.dragMultiplier *
      state.speedMs *
      Math.abs(state.speedMs) *
      weather.dragMultiplier;
    const rollingResistance =
      Math.abs(state.speedMs) > 0.05
        ? -Math.sign(state.speedMs) * 210 * (techOptions?.rollingResistanceMultiplier ?? 1.0)
        : 0;
    const driftScrub =
      Math.abs(state.speedMs) > 0.25 && (techOptions?.driftSpeedScrubForceN ?? 0) > 0
        ? -Math.sign(state.speedMs) * (techOptions?.driftSpeedScrubForceN ?? 0)
        : 0;
    const gradeForce = -car.massKg * 9.81 * Math.sin(roadGradeRad);

    // Carbon-ceramic / steel braking with progressive light-pedal modulation (foot brake + handbrake + hybrid regen)
    const rawBrakeAmount = clamp01(inputs.brake);
    const brakeAmount = rawBrakeAmount > 0 ? Math.pow(rawBrakeAmount, 1.06) : 0;
    const handbrakeForce = inputs.handbrake ? Math.min(4800, car.massKg * 3.1) : 0;
    const requestedBrakeMag =
      brakeAmount * car.brakeForceN * brakeThermal.brakeEfficiency +
      handbrakeForce +
      hybrid.regenBrakeForceN;
    const maxBrakeGrip = maxTireForce * 0.985;
    let effectiveBrakeMag = requestedBrakeMag;
    if (requestedBrakeMag > maxBrakeGrip && Math.abs(state.speedMs) > 1.8) {
      effectiveBrakeMag = maxBrakeGrip;
      absTriggered = true;
    }

    const netNonBrakeForce =
      driveForce + aeroDrag + rollingResistance + driftScrub + gradeForce;

    // Static hold when stopped with brake/handbrake or gentle idle
    if (
      Math.abs(state.speedMs) < 0.08 &&
      effectiveBrakeMag > Math.abs(netNonBrakeForce)
    ) {
      state.speedMs = 0;
    } else {
      const brakeForce =
        Math.abs(state.speedMs) > 0.02
          ? -Math.sign(state.speedMs) * effectiveBrakeMag
          : 0;
      const totalForce = netNonBrakeForce + brakeForce;
      const accel = totalForce / car.massKg;
      const prevSign = Math.sign(state.speedMs);
      state.speedMs += accel * subDt;

      // Prevent brake oscillation across zero
      if (
        prevSign !== 0 &&
        Math.sign(state.speedMs) !== prevSign &&
        effectiveBrakeMag > Math.abs(netNonBrakeForce)
      ) {
        state.speedMs = 0;
      }
    }
  }

  state.wheelTorqueNm = lastWheelTorque;
  state.absActive = absTriggered;
  state.tractionSlip = tractionTriggered;
  state.tcsIntervening = tcsActive;
  state.speedKmh = Math.abs(state.speedMs) * 3.6;
  state.distanceM += Math.abs(state.speedMs) * dt;
  state.tireTempC = computeTireTempStep({
    currentTempC: state.tireTempC,
    speedMs: state.speedMs,
    dt,
    absActive: absTriggered,
    tractionSlip: tractionTriggered,
    brake: inputs.brake,
    steer: inputs.steer,
    weatherId: weather.id,
    massKg: car.massKg,
  });
  state.tireConditionPct = computeTireWearStep({
    currentPct: state.tireConditionPct,
    speedMs: state.speedMs,
    dt,
    absActive: absTriggered,
    tractionSlip: tractionTriggered,
    steer: inputs.steer,
    weatherGripMultiplier: weather.gripMultiplier,
    massKg: car.massKg,
    tireTempC: state.tireTempC,
  });

  // Bite-zone telemetry & haptics
  state.inBiteZone =
    state.gear !== 0 &&
    engagement >= CLUTCH_BITE_MIN &&
    engagement <= CLUTCH_BITE_MAX;
  state.biteHapticStrength = computeBiteHapticStrength(
    engagement,
    state.clutchSlipRpm,
    state.engineRunning,
    state.gear !== 0
  );

  // Lugging check (too high a gear at low RPM under heavy throttle)
  state.isLugging =
    state.engineRunning &&
    state.gear >= 2 &&
    engagement > 0.7 &&
    state.rpm < 1200 &&
    inputs.throttle > 0.45;

  // Fuel rate estimation (L/100km scaled by engine displacement/power & hybrid electric assist)
  if (!state.engineRunning) {
    state.fuelRateL100Km = 0;
  } else {
    const powerScale = clamp(car.powerHp / 864, 0.7, 1.8);
    const hybridOffset = state.hybridPowerKw > 20 ? 0.88 : 1.0;
    const lPerHour =
      (1.4 + (state.rpm / 3000) * 2.2 + clamp01(inputs.throttle) * 26.0) *
      powerScale *
      hybridOffset;
    state.fuelRateL100Km =
      state.speedKmh > 3 ? clamp((lPerHour / state.speedKmh) * 100, 4.5, 68) : 0;
  }

  const suggestion = recommendGearForSpeed(state.speedKmh, state.gear, car, state.driveMode);
  state.recommendedGear = suggestion.recommendedGear;
  state.shiftSuggestion = suggestion.shiftSuggestion;

  return state;
}
