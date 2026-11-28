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
  assistStrength = 1.0
): SpeedSteeringProfile {
  const absSpeed = Math.max(0, speedKmh);
  const strength = clamp(assistStrength, 0.25, 1.5);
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
      turnInRatePerSec: 2.65,
      returnRatePerSec: 3.1,
      centerExpo: source === 'controller' ? 1.15 : 1.0,
      analogSlewLimitPerSec: 18.0,
      speedFactor,
    };
  }

  // Inverse-speed + smoothstep blend for progressive, predictable stability up to 480+ km/h
  const highSpeedRatio = clamp01(absSpeed / Math.max(300, refTop));
  const curveMix = clamp01(speedFactor * 0.65 + Math.pow(highSpeedRatio, 0.85) * 0.35);

  switch (source) {
    case 'keyboard': {
      // Keyboard taps jump straight to full digital intent, so high-speed ceiling & turn-in rate taper significantly
      const minScale = clamp(0.24 / Math.pow(strength, 0.55), 0.12, 0.38);
      const maxSteerScale = clamp(
        1.0 - curveMix * (1.0 - minScale) * clamp(0.72 + strength * 0.28, 0.75, 1.15),
        minScale,
        1.0
      );
      const turnInRatePerSec = clamp(
        2.75 - curveMix * (1.72 * clamp(strength, 0.5, 1.35)),
        0.72,
        2.9
      );
      const returnRatePerSec = clamp(2.85 + absSpeed * 0.042, 2.85, 12.5);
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
      const centerExpo = clamp(1.22 + curveMix * (0.98 * strength), 1.1, 2.55);
      const analogSlewLimitPerSec = clamp(
        7.5 - curveMix * (4.6 * clamp(strength, 0.5, 1.35)),
        2.1,
        8.5
      );
      return {
        maxSteerScale,
        turnInRatePerSec: analogSlewLimitPerSec,
        returnRatePerSec: 4.5 + absSpeed * 0.03,
        centerExpo,
        analogSlewLimitPerSec,
        speedFactor,
      };
    }
    case 'touch': {
      const minScale = clamp(0.28 / Math.pow(strength, 0.45), 0.16, 0.44);
      const maxSteerScale = clamp(
        1.0 - curveMix * (1.0 - minScale) * clamp(0.7 + strength * 0.3, 0.75, 1.15),
        minScale,
        1.0
      );
      const centerExpo = clamp(1.1 + curveMix * 0.55 * strength, 1.05, 1.9);
      return {
        maxSteerScale,
        turnInRatePerSec: clamp(4.2 - curveMix * 2.1, 1.6, 4.5),
        returnRatePerSec: 4.0 + absSpeed * 0.03,
        centerExpo,
        analogSlewLimitPerSec: clamp(6.0 - curveMix * 3.1, 2.2, 6.5),
        speedFactor,
      };
    }
    case 'wheel':
    case 'xr': {
      // Physical racing wheels / XR wheels keep wide authority, with gentle optional stabilization at extreme speed
      const maxSteerScale = clamp(
        1.0 - curveMix * (0.28 * strength),
        0.58,
        1.0
      );
      return {
        maxSteerScale,
        turnInRatePerSec: 12.0,
        returnRatePerSec: 8.0,
        centerExpo: 1.0 + curveMix * 0.18 * strength,
        analogSlewLimitPerSec: 16.0,
        speedFactor,
      };
    }
  }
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
}): {steer: number; profile: SpeedSteeringProfile} {
  const {
    currentSteer,
    rawSteerDir,
    dt,
    speedKmh,
    topSpeedKmh,
    enabled = true,
    assistStrength = 1.0,
  } = params;
  const safeDt = clamp(dt, 0.0001, 0.05);
  const profile = computeSpeedSteeringProfile(
    speedKmh,
    topSpeedKmh,
    'keyboard',
    enabled,
    assistStrength
  );

  let next = currentSteer;
  if (rawSteerDir !== 0) {
    // Counter-steering back toward center or opposite lock responds faster than turning deeper
    const isCounterSteering =
      Math.abs(currentSteer) > 0.04 && Math.sign(currentSteer) !== rawSteerDir;
    const rate = isCounterSteering
      ? Math.max(profile.turnInRatePerSec * 1.75, profile.returnRatePerSec * 0.9)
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

  return {steer: clamp(next, -1, 1), profile};
}

/**
 * Shapes analog controller / wheel steering with smooth radial deadzone rescaling,
 * speed-dependent center-precision curve (gamma), speed ceiling, and flick slew damping.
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
}): {steer: number; targetSteer: number; profile: SpeedSteeringProfile} {
  const {
    rawAxis,
    deadzone,
    previousSteer,
    dt,
    speedKmh,
    topSpeedKmh,
    source,
    enabled = true,
    assistStrength = 1.0,
  } = params;

  const safeDt = clamp(dt, 0.0001, 0.05);
  const profile = computeSpeedSteeringProfile(
    speedKmh,
    topSpeedKmh,
    source,
    enabled,
    assistStrength
  );

  const dz = clamp(deadzone, 0, 0.45);
  const clampedRaw = clamp(rawAxis, -1, 1);
  const absRaw = Math.abs(clampedRaw);

  let normalizedAxis = 0;
  if (absRaw > dz) {
    const rescaled = (absRaw - dz) / Math.max(0.05, 1 - dz);
    const curved = Math.pow(clamp01(rescaled), profile.centerExpo);
    normalizedAxis = Math.sign(clampedRaw) * curved;
  }

  const targetSteer = clamp(
    normalizedAxis * profile.maxSteerScale,
    -profile.maxSteerScale,
    profile.maxSteerScale
  );

  // Smooth rapid stick flicks at speed while allowing rapid counter-steering back toward center
  const movingTowardCenter =
    Math.abs(targetSteer) < Math.abs(previousSteer) ||
    (targetSteer !== 0 && previousSteer !== 0 && Math.sign(targetSteer) !== Math.sign(previousSteer));
  const slewRate = movingTowardCenter
    ? Math.max(profile.analogSlewLimitPerSec * 1.85, 11.0)
    : profile.analogSlewLimitPerSec;
  const maxStep = slewRate * safeDt;
  const delta = targetSteer - previousSteer;
  const next =
    Math.abs(delta) <= maxStep
      ? targetSteer
      : previousSteer + Math.sign(delta) * maxStep;

  return {
    steer: clamp(next, -1, 1),
    targetSteer,
    profile,
  };
}

/**
 * Computes road-world vehicle bicycle steering angle and lateral-G-bounded yaw rate
 * so high-speed lane changes feel weighted, planted, and realistic.
 */
export function computeRoadSteerKinematics(params: {
  steer: number;
  speedMs: number;
  carId: CarId;
  driveMode: DriveModeId;
  isRace: boolean;
  speedSensitiveEnabled?: boolean;
}): RoadSteerKinematics {
  const {
    steer,
    speedMs,
    carId,
    driveMode,
    isRace,
    speedSensitiveEnabled = true,
  } = params;

  const tech = getVehicleTechProfile(carId);
  const modeCal = DRIVE_MODE_PRESETS[driveMode];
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
    (0.54 * modeCal.steeringResponseGain * rwsSteerFactor) / speedDenominator,
    0.022,
    0.58
  );

  const clampedSteer = clamp(steer, -1, 1);
  const steerAngleRad = -clampedSteer * maxSteerAngleRad;
  let yawRateRadSec =
    absSpeed > 0.001 ? (speedMs / 2.65) * Math.tan(steerAngleRad) : 0;

  // Enforce realistic high-speed lateral tire grip / chassis stability cap (prevents instant snap-spins)
  if (speedSensitiveEnabled && absSpeed > 6.0) {
    const maxLateralAccelMs2 = isRace ? 15.5 : 12.2;
    const maxYawByGrip = maxLateralAccelMs2 / absSpeed;
    yawRateRadSec = clamp(yawRateRadSec, -maxYawByGrip, maxYawByGrip);
  }

  const stabilityDampRate =
    0.45 + rwsNorm * 0.16 + clamp01(absSpeed / 65) * (speedSensitiveEnabled ? 0.45 : 0.08);

  return {
    maxSteerAngleRad,
    steerAngleRad,
    yawRateRadSec,
    stabilityDampRate,
  };
}
