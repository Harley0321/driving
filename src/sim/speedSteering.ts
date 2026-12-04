import {DRIVE_MODE_PRESETS, getVehicleTechProfile} from './vehicleTech';
import type {CarId, DriveModeId} from '../types';

export type SteeringInputSource = 'keyboard' | 'controller' | 'wheel' | 'touch' | 'xr';
export type ControllerInputMode = 'auto' | 'gamepad' | 'wheel';

export interface SpeedSteeringProfile {
  /** Maximum normalized steering lock [0..1] allowed at current speed */
  maxSteerScale: number;
  /** Turn-in slew rate (normalized units/sec) for digital/keyboard input */
  turnInRatePerSec: number;
  /** Self-centering caster return rate (normalized units/sec) */
  returnRatePerSec: number;
  /** Non-linear center precision exponent (>= 1.0; higher = calmer center micro-corrections) */
  centerExpo: number;
  /** Maximum slew rate (units/sec) for analog controller flick damping */
  analogSlewLimitPerSec: number;
  /** Dynamic speed factor [0..1] where 0 = stationary, 1 = near high-speed saturation */
  speedFactor: number;
}

export interface RoadSteerKinematics {
  maxSteerAngleRad: number;
  steerAngleRad: number;
  yawRateRadSec: number;
  stabilityDampRate: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

const RACING_WHEEL_REGEX =
  /logitech|g29|g920|g923|g27|g25|thrustmaster|t300|t150|t248|tgt|ts-pc|fanatec|csl|dd1|dd2|simucube|moza|simagic|camus|driving force|racing wheel|steering wheel/i;

/**
 * Classifies a Web Gamepad API device as a handheld thumbstick controller vs a dedicated racing wheel.
 */
export function detectHardwareSteerSource(
  gamepadId: string | undefined,
  mapping: GamepadMappingType | string | undefined,
  modeOverride: ControllerInputMode = 'auto'
): 'controller' | 'wheel' {
  if (modeOverride === 'wheel') return 'wheel';
  if (modeOverride === 'gamepad') return 'controller';
  if (gamepadId && RACING_WHEEL_REGEX.test(gamepadId)) {
    return 'wheel';
  }
  if (mapping === 'standard') {
    return 'controller';
  }
  // Unmapped / custom HID controllers with no wheel signature behave closer to analog controllers
  return 'controller';
}

/**
 * Computes speed-sensitive steering sensitivity parameters tailored to the active input device.
 */
export function computeSpeedSteeringProfile(
  speedKmh: number,
  topSpeedKmh: number,
  source: SteeringInputSource,
  enabled = true,
  assistStrength = 1.0,
  sensitivity = 1.0
): SpeedSteeringProfile {
  const absSpeed = Math.max(0, speedKmh);
  const strength = clamp(assistStrength, 0.25, 1.5);
  const sens = clamp(sensitivity, 0.5, 2.0);
  const rateScale = 0.62 + sens * 0.38;
  const refTop = Math.max(260, Math.min(500, topSpeedKmh || 380));

  // Parking / tight maneuvers (< 25 km/h) keep 100% agility; high-speed curve rolls off smoothly across 25..refTop
  const lowThreshold = 24;
  const normalized =
    absSpeed <= lowThreshold
      ? 0
      : clamp01((absSpeed - lowThreshold) / Math.max(160, refTop * 0.78 - lowThreshold));
  const speedFactor = smoothstep01(normalized);

  if (!enabled) {
    return {
      maxSteerScale: 1.0,
      turnInRatePerSec: clamp(2.85 * rateScale, 1.5, 6.5),
      returnRatePerSec: 3.4,
      centerExpo: source === 'controller' ? 1.12 : 1.0,
      analogSlewLimitPerSec: clamp(18.0 * rateScale, 10.0, 30.0),
      speedFactor,
    };
  }

  // Inverse-speed + smoothstep blend for progressive, predictable stability up to 480+ km/h
  const highSpeedRatio = clamp01(absSpeed / Math.max(300, refTop));
  const curveMix = clamp01(speedFactor * 0.65 + Math.pow(highSpeedRatio, 0.85) * 0.35);

  switch (source) {
    case 'keyboard': {
      // Keyboard taps jump straight to full digital intent, so high-speed ceiling & turn-in rate taper significantly
      const minScale = clamp(0.24 / Math.pow(strength, 0.55), 0.12, 0.42);
      const maxSteerScale = clamp(
        (1.0 - curveMix * (1.0 - minScale) * clamp(0.72 + strength * 0.28, 0.75, 1.15)) *
          clamp(0.85 + sens * 0.15, 0.85, 1.12),
        minScale,
        1.0
      );
      const turnInRatePerSec = clamp(
        (2.85 - curveMix * (1.68 * clamp(strength, 0.5, 1.35))) * rateScale,
        0.68,
        4.6
      );
      const returnRatePerSec = clamp((3.0 + absSpeed * 0.044) * Math.max(0.85, rateScale), 2.85, 14.0);
      return {
        maxSteerScale,
        turnInRatePerSec,
        returnRatePerSec,
        centerExpo: 1.0,
        analogSlewLimitPerSec: turnInRatePerSec,
        speedFactor,
      };
    }
    case 'controller': {
      // Thumbsticks have ~12mm physical throw: combine speed ceiling + progressive center-precision expo + flick damping
      const minScale = clamp(0.32 / Math.pow(strength, 0.45), 0.18, 0.48);
      const maxSteerScale = clamp(
        1.0 - curveMix * (1.0 - minScale) * clamp(0.7 + strength * 0.3, 0.75, 1.15),
        minScale,
        1.0
      );
      const centerExpo = clamp(1.18 + curveMix * (0.92 * strength), 1.05, 2.45);
      const analogSlewLimitPerSec = clamp(
        (8.2 - curveMix * (4.5 * clamp(strength, 0.5, 1.35))) * rateScale,
        2.2,
        14.0
      );
      return {
        maxSteerScale,
        turnInRatePerSec: analogSlewLimitPerSec,
        returnRatePerSec: 4.8 + absSpeed * 0.032,
        centerExpo,
        analogSlewLimitPerSec,
        speedFactor,
      };
    }
    case 'touch': {
      // Touch wheel & buttons track directly under the user's fingers: keep center linear and slew instant
      // while preserving speed-sensitive maxSteerScale stability at high speeds.
      const minScale = clamp(0.36 / Math.pow(strength, 0.4), 0.22, 0.52);
      const maxSteerScale = clamp(
        (1.0 - curveMix * (1.0 - minScale) * clamp(0.65 + strength * 0.28, 0.70, 1.08)) *
          clamp(0.88 + sens * 0.12, 0.85, 1.12),
        minScale,
        1.0
      );
      const centerExpo = 1.0;
      const analogSlewLimitPerSec = clamp((42.0 - curveMix * 6.0) * rateScale, 24.0, 60.0);
      return {
        maxSteerScale,
        turnInRatePerSec: analogSlewLimitPerSec,
        returnRatePerSec: 12.0 + absSpeed * 0.05,
        centerExpo,
        analogSlewLimitPerSec,
        speedFactor,
      };
    }
    case 'wheel':
    case 'xr': {
      // Physical racing wheels / XR wheels keep wide authority, with gentle optional stabilization at extreme speed
      const maxSteerScale = clamp(
        1.0 - curveMix * (0.26 * strength),
        0.60,
        1.0
      );
      return {
        maxSteerScale,
        turnInRatePerSec: clamp(14.0 * rateScale, 8.0, 24.0),
        returnRatePerSec: 8.5,
        centerExpo: 1.0 + curveMix * 0.16 * strength,
        analogSlewLimitPerSec: clamp(18.0 * rateScale, 10.0, 28.0),
        speedFactor,
      };
    }
  }
}

function computeSpeedSteeringProfileInto(
  out: SpeedSteeringProfile,
  speedKmh: number,
  topSpeedKmh: number,
  source: SteeringInputSource,
  enabled = true,
  assistStrength = 1.0,
  sensitivity = 1.0
): SpeedSteeringProfile {
  const absSpeed = Math.max(0, speedKmh);
  const strength = clamp(assistStrength, 0.25, 1.5);
  const sens = clamp(sensitivity, 0.5, 2.0);
  const rateScale = 0.62 + sens * 0.38;
  const refTop = Math.max(260, Math.min(500, topSpeedKmh || 380));

  const lowThreshold = 24;
  const normalized =
    absSpeed <= lowThreshold
      ? 0
      : clamp01((absSpeed - lowThreshold) / Math.max(160, refTop * 0.78 - lowThreshold));
  const speedFactor = smoothstep01(normalized);
  out.speedFactor = speedFactor;

  if (!enabled) {
    out.maxSteerScale = 1.0;
    out.turnInRatePerSec = clamp(2.85 * rateScale, 1.5, 6.5);
    out.returnRatePerSec = 3.4;
    out.centerExpo = source === 'controller' ? 1.12 : 1.0;
    out.analogSlewLimitPerSec = clamp(18.0 * rateScale, 10.0, 30.0);
    return out;
  }

  const highSpeedRatio = clamp01(absSpeed / Math.max(300, refTop));
  const curveMix = clamp01(speedFactor * 0.65 + Math.pow(highSpeedRatio, 0.85) * 0.35);

  switch (source) {
    case 'keyboard': {
      const minScale = clamp(0.24 / Math.pow(strength, 0.55), 0.12, 0.42);
      const maxSteerScale = clamp(
        (1.0 - curveMix * (1.0 - minScale) * clamp(0.72 + strength * 0.28, 0.75, 1.15)) *
          clamp(0.85 + sens * 0.15, 0.85, 1.12),
        minScale,
        1.0
      );
      const turnInRatePerSec = clamp(
        (2.85 - curveMix * (1.68 * clamp(strength, 0.5, 1.35))) * rateScale,
        0.68,
        4.6
      );
      const returnRatePerSec = clamp((3.0 + absSpeed * 0.044) * Math.max(0.85, rateScale), 2.85, 14.0);
      out.maxSteerScale = maxSteerScale;
      out.turnInRatePerSec = turnInRatePerSec;
      out.returnRatePerSec = returnRatePerSec;
      out.centerExpo = 1.0;
      out.analogSlewLimitPerSec = turnInRatePerSec;
      return out;
    }
    case 'controller': {
      const minScale = clamp(0.32 / Math.pow(strength, 0.45), 0.18, 0.48);
      const maxSteerScale = clamp(
        1.0 - curveMix * (1.0 - minScale) * clamp(0.7 + strength * 0.3, 0.75, 1.15),
        minScale,
        1.0
      );
      const centerExpo = clamp(1.18 + curveMix * (0.92 * strength), 1.05, 2.45);
      const analogSlewLimitPerSec = clamp(
        (8.2 - curveMix * (4.5 * clamp(strength, 0.5, 1.35))) * rateScale,
        2.2,
        14.0
      );
      out.maxSteerScale = maxSteerScale;
      out.turnInRatePerSec = analogSlewLimitPerSec;
      out.returnRatePerSec = 4.8 + absSpeed * 0.032;
      out.centerExpo = centerExpo;
      out.analogSlewLimitPerSec = analogSlewLimitPerSec;
      return out;
    }
    case 'touch': {
      const minScale = clamp(0.36 / Math.pow(strength, 0.4), 0.22, 0.52);
      const maxSteerScale = clamp(
        (1.0 - curveMix * (1.0 - minScale) * clamp(0.65 + strength * 0.28, 0.70, 1.08)) *
          clamp(0.88 + sens * 0.12, 0.85, 1.12),
        minScale,
        1.0
      );
      const analogSlewLimitPerSec = clamp((42.0 - curveMix * 6.0) * rateScale, 24.0, 60.0);
      out.maxSteerScale = maxSteerScale;
      out.turnInRatePerSec = analogSlewLimitPerSec;
      out.returnRatePerSec = 12.0 + absSpeed * 0.05;
      out.centerExpo = 1.0;
      out.analogSlewLimitPerSec = analogSlewLimitPerSec;
      return out;
    }
    case 'wheel':
    case 'xr': {
      out.maxSteerScale = clamp(1.0 - curveMix * (0.26 * strength), 0.60, 1.0);
      out.turnInRatePerSec = clamp(14.0 * rateScale, 8.0, 24.0);
      out.returnRatePerSec = 8.5;
      out.centerExpo = 1.0 + curveMix * 0.16 * strength;
      out.analogSlewLimitPerSec = clamp(18.0 * rateScale, 10.0, 28.0);
      return out;
    }
  }
}

export interface KeyboardSteeringOut {
  steer: number;
  profile: SpeedSteeringProfile;
}

export function createSteeringProfileScratch(): SpeedSteeringProfile {
  return {
    maxSteerScale: 1,
    turnInRatePerSec: 3,
    returnRatePerSec: 3,
    centerExpo: 1,
    analogSlewLimitPerSec: 18,
    speedFactor: 0,
  };
}

export function stepKeyboardSteeringInto(
  out: KeyboardSteeringOut,
  currentSteer: number,
  rawSteerDir: -1 | 0 | 1,
  dt: number,
  speedKmh: number,
  topSpeedKmh: number,
  enabled = true,
  assistStrength = 1.0,
  sensitivity = 1.0
): KeyboardSteeringOut {
  const safeDt = clamp(dt, 0.0001, 0.05);
  const profile = computeSpeedSteeringProfileInto(
    out.profile,
    speedKmh,
    topSpeedKmh,
    'keyboard',
    enabled,
    assistStrength,
    sensitivity
  );

  let next = currentSteer;
  if (rawSteerDir !== 0) {
    const isCounterSteering =
      Math.abs(currentSteer) > 0.04 && Math.sign(currentSteer) !== rawSteerDir;
    const rate = isCounterSteering
      ? Math.max(profile.turnInRatePerSec * 1.85, profile.returnRatePerSec * 0.95)
      : profile.turnInRatePerSec;
    const target = rawSteerDir * profile.maxSteerScale;
    const step = rate * safeDt;
    if (Math.abs(target - currentSteer) <= step) {
      next = target;
    } else {
      next = currentSteer + Math.sign(target - currentSteer) * step;
    }
    next = clamp(next, -profile.maxSteerScale, profile.maxSteerScale);
  } else {
    const returnStep = profile.returnRatePerSec * safeDt;
    if (Math.abs(currentSteer) <= returnStep) {
      next = 0;
    } else {
      next = currentSteer - Math.sign(currentSteer) * returnStep;
    }
  }

  out.steer = clamp(next, -1, 1);
  return out;
}

/**
 * Advances keyboard steering smoothly with speed-sensitive authority, gentle highway turn-in rate,
 * quick counter-steering recovery, and caster self-centering.
 */
export function stepKeyboardSteering(params: {
  currentSteer: number;
  rawSteerDir: -1 | 0 | 1;
  dt: number;
  speedKmh: number;
  topSpeedKmh: number;
  enabled?: boolean;
  assistStrength?: number;
  sensitivity?: number;
}): {steer: number; profile: SpeedSteeringProfile} {
  return stepKeyboardSteeringInto(
    {steer: 0, profile: createSteeringProfileScratch()},
    params.currentSteer,
    params.rawSteerDir,
    params.dt,
    params.speedKmh,
    params.topSpeedKmh,
    params.enabled ?? true,
    params.assistStrength ?? 1.0,
    params.sensitivity ?? 1.0
  );
}

export interface AnalogSteeringOut {
  steer: number;
  targetSteer: number;
  profile: SpeedSteeringProfile;
}

export function shapeAnalogSteeringInto(
  out: AnalogSteeringOut,
  rawAxis: number,
  deadzone: number,
  previousSteer: number,
  dt: number,
  speedKmh: number,
  topSpeedKmh: number,
  source: 'controller' | 'wheel' | 'touch' | 'xr',
  enabled = true,
  assistStrength = 1.0,
  sensitivity = 1.0
): AnalogSteeringOut {
  const safeDt = clamp(dt, 0.0001, 0.05);
  const sens = clamp(sensitivity, 0.5, 2.0);
  const profile = computeSpeedSteeringProfileInto(
    out.profile,
    speedKmh,
    topSpeedKmh,
    source,
    enabled,
    assistStrength,
    sens
  );

  const dz = clamp(deadzone, 0, 0.45);
  const clampedRaw = clamp(rawAxis, -1, 1);
  const absRaw = Math.abs(clampedRaw);

  let normalizedAxis = 0;
  if (absRaw > dz) {
    const rescaled = (absRaw - dz) / Math.max(0.05, 1 - dz);
    const curved =
      profile.centerExpo === 1.0
        ? clamp01(rescaled)
        : Math.pow(clamp01(rescaled), profile.centerExpo);
    const analogGain = source === 'touch' ? 1.0 : clamp(0.65 + sens * 0.35, 0.7, 1.35);
    normalizedAxis = clamp(Math.sign(clampedRaw) * curved * analogGain, -1, 1);
  }

  const targetSteer = clamp(
    normalizedAxis * profile.maxSteerScale,
    -profile.maxSteerScale,
    profile.maxSteerScale
  );

  // Touch drag stays crisp and responsive; controller thumbsticks smooth rapid flicks at speed
  const movingTowardCenter =
    Math.abs(targetSteer) < Math.abs(previousSteer) ||
    (targetSteer !== 0 && previousSteer !== 0 && Math.sign(targetSteer) !== Math.sign(previousSteer));
  const slewRate = movingTowardCenter
    ? Math.max(profile.analogSlewLimitPerSec * 2.0, 14.0)
    : profile.analogSlewLimitPerSec;
  const maxStep = slewRate * safeDt;
  const delta = targetSteer - previousSteer;
  const next =
    Math.abs(delta) <= maxStep
      ? targetSteer
      : previousSteer + Math.sign(delta) * maxStep;

  out.steer = clamp(next, -1, 1);
  out.targetSteer = targetSteer;
  return out;
}

/**
 * Shapes analog controller / wheel / touch steering with smooth radial deadzone rescaling,
 * speed-dependent center-precision curve (gamma), sensitivity scaling, speed ceiling, and flick slew damping.
 */
export function shapeAnalogSteering(params: {
  rawAxis: number;
  deadzone: number;
  previousSteer: number;
  dt: number;
  speedKmh: number;
  topSpeedKmh: number;
  source: 'controller' | 'wheel' | 'touch' | 'xr';
  enabled?: boolean;
  assistStrength?: number;
  sensitivity?: number;
}): {steer: number; targetSteer: number; profile: SpeedSteeringProfile} {
  return shapeAnalogSteeringInto(
    {steer: 0, targetSteer: 0, profile: createSteeringProfileScratch()},
    params.rawAxis,
    params.deadzone,
    params.previousSteer,
    params.dt,
    params.speedKmh,
    params.topSpeedKmh,
    params.source,
    params.enabled ?? true,
    params.assistStrength ?? 1.0,
    params.sensitivity ?? 1.0
  );
}

/**
 * Computes road-world vehicle bicycle steering angle and lateral-G-bounded yaw rate
 * so high-speed lane changes feel weighted, planted, and realistic.
 */
export function computeRoadSteerKinematicsInto(
  out: RoadSteerKinematics,
  steer: number,
  speedMs: number,
  carId: CarId,
  driveMode: DriveModeId,
  isRace: boolean,
  speedSensitiveEnabled = true,
  sensitivity = 1.0
): RoadSteerKinematics {
  const tech = getVehicleTechProfile(carId);
  const modeCal = DRIVE_MODE_PRESETS[driveMode];
  const sensGain = clamp(0.75 + clamp(sensitivity, 0.5, 2.0) * 0.25, 0.85, 1.25);
  const absSpeed = Math.abs(speedMs);
  const rwsNorm = tech.rearWheelSteerDeg / 3.0;
  const rwsSteerFactor =
    absSpeed < 18
      ? 1 + rwsNorm * 0.12 * (1 - absSpeed / 18)
      : 1 - rwsNorm * 0.05 * clamp01((absSpeed - 18) / 45);

  // Speed-dependent front wheel lock envelope + realistic cornering lateral-G ceiling
  const speedDenominator = speedSensitiveEnabled
    ? 1 + absSpeed * 0.068 + Math.pow(absSpeed / 42, 1.55) * 0.35
    : 1 + absSpeed * 0.045;

  const maxSteerAngleRad = clamp(
    (0.54 * modeCal.steeringResponseGain * rwsSteerFactor * sensGain) / speedDenominator,
    0.022,
    0.60
  );

  const clampedSteer = clamp(steer, -1, 1);
  const steerAngleRad = -clampedSteer * maxSteerAngleRad;
  let yawRateRadSec =
    absSpeed > 0.001 ? (speedMs / 2.65) * Math.tan(steerAngleRad) : 0;

  // Enforce realistic high-speed lateral tire grip / chassis stability cap (prevents instant snap-spins)
  if (speedSensitiveEnabled && absSpeed > 6.0) {
    const maxLateralAccelMs2 = isRace ? 15.8 : 12.4;
    const maxYawByGrip = maxLateralAccelMs2 / absSpeed;
    yawRateRadSec = clamp(yawRateRadSec, -maxYawByGrip, maxYawByGrip);
  }

  const stabilityDampRate =
    0.48 + rwsNorm * 0.16 + clamp01(absSpeed / 65) * (speedSensitiveEnabled ? 0.48 : 0.08);

  out.maxSteerAngleRad = maxSteerAngleRad;
  out.steerAngleRad = steerAngleRad;
  out.yawRateRadSec = yawRateRadSec;
  out.stabilityDampRate = stabilityDampRate;
  return out;
}

export function computeRoadSteerKinematics(params: {
  steer: number;
  speedMs: number;
  carId: CarId;
  driveMode: DriveModeId;
  isRace: boolean;
  speedSensitiveEnabled?: boolean;
  sensitivity?: number;
}): RoadSteerKinematics {
  return computeRoadSteerKinematicsInto(
    {maxSteerAngleRad: 0, steerAngleRad: 0, yawRateRadSec: 0, stabilityDampRate: 0},
    params.steer,
    params.speedMs,
    params.carId,
    params.driveMode,
    params.isRace,
    params.speedSensitiveEnabled ?? true,
    params.sensitivity ?? 1.0
  );
}
