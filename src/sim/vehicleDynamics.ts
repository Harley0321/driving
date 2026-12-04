import {DEFAULT_CAR} from '../constants';
import type {
  CarId,
  CarPreset,
  DriveModeId,
  HandlingPresetId,
  SurfaceType,
  WeatherId,
} from '../types';
import {classifyTireCondition, classifyTireTemperature} from './tireWear';
import {DRIVE_MODE_PRESETS, getVehicleTechProfile} from './vehicleTech';

export interface HandlingPresetProfile {
  id: HandlingPresetId;
  label: string;
  shortLabel: string;
  description: string;
  /** Multiplier on peak tire cornering & longitudinal grip */
  gripScale: number;
  /** Front-to-total lateral stiffness bias (>0.5 sharper turn-in, <0.5 more understeer safety) */
  frontRollBias: number;
  /** Front-to-rear brake bias [0..1] */
  brakeBiasFront: number;
  /** Peak Pacejka cornering stiffness multiplier */
  corneringStiffnessScale: number;
  /** Rear lateral grip decay past peak slip angle (higher = snappier drift breakaway) */
  rearBreakawayDrop: number;
  /** Rear axle LSD locking factor [0..1] */
  lsdLockFactor: number;
  /** Suspension spring stiffness multiplier (affects roll/pitch amplitude) */
  suspensionStiffnessScale: number;
  /** Damper critical damping ratio */
  damperRatio: number;
  /** Roll stiffness multiplier */
  antiRollScale: number;
  /** Yaw damping multiplier (lower = freer rotation / drift hold) */
  yawDampingScale: number;
  /** Max steering angle multiplier */
  steerLockScale: number;
  /** Self-aligning countersteer assist multiplier */
  countersteerAssist: number;
}

export const HANDLING_PRESET_ORDER: HandlingPresetId[] = [
  'baseline',
  'street',
  'grip',
  'drift',
  'rally',
];

export const HANDLING_PRESETS: Record<HandlingPresetId, HandlingPresetProfile> = {
  baseline: {
    id: 'baseline',
    label: 'OEM Baseline',
    shortLabel: 'OEM',
    description: 'Factory balanced chassis calibration matching tuned chassis specs.',
    gripScale: 1.02,
    frontRollBias: 0.50,
    brakeBiasFront: 0.62,
    corneringStiffnessScale: 1.04,
    rearBreakawayDrop: 0.12,
    lsdLockFactor: 0.62,
    suspensionStiffnessScale: 1.0,
    damperRatio: 0.76,
    antiRollScale: 1.04,
    yawDampingScale: 1.08,
    steerLockScale: 1.0,
    countersteerAssist: 0.45,
  },
  street: {
    id: 'street',
    label: 'Street Touring',
    shortLabel: 'STREET',
    description: 'Compliant suspension with progressive, forgiving breakaway.',
    gripScale: 0.98,
    frontRollBias: 0.48,
    brakeBiasFront: 0.64,
    corneringStiffnessScale: 0.98,
    rearBreakawayDrop: 0.09,
    lsdLockFactor: 0.48,
    suspensionStiffnessScale: 0.85,
    damperRatio: 0.68,
    antiRollScale: 0.88,
    yawDampingScale: 1.16,
    steerLockScale: 0.98,
    countersteerAssist: 0.52,
  },
  grip: {
    id: 'grip',
    label: 'Track Grip',
    shortLabel: 'GRIP',
    description: 'Stiff anti-roll bars, aero balance, and razor-sharp apex bite.',
    gripScale: 1.13,
    frontRollBias: 0.51,
    brakeBiasFront: 0.60,
    corneringStiffnessScale: 1.18,
    rearBreakawayDrop: 0.14,
    lsdLockFactor: 0.74,
    suspensionStiffnessScale: 1.28,
    damperRatio: 0.86,
    antiRollScale: 1.32,
    yawDampingScale: 1.12,
    steerLockScale: 1.0,
    countersteerAssist: 0.40,
  },
  drift: {
    id: 'drift',
    label: 'Drift Spec',
    shortLabel: 'DRIFT',
    description: 'High steering lock, 2-way LSD, and progressive rear breakaway.',
    gripScale: 0.96,
    frontRollBias: 0.55,
    brakeBiasFront: 0.66,
    corneringStiffnessScale: 1.10,
    rearBreakawayDrop: 0.22,
    lsdLockFactor: 0.88,
    suspensionStiffnessScale: 1.08,
    damperRatio: 0.78,
    antiRollScale: 1.12,
    yawDampingScale: 0.88,
    steerLockScale: 1.32,
    countersteerAssist: 0.72,
  },
  rally: {
    id: 'rally',
    label: 'Rally Loose',
    shortLabel: 'RALLY',
    description: 'Long-travel compliant dampers tuned for dirt, snow, and trail braking.',
    gripScale: 1.04,
    frontRollBias: 0.53,
    brakeBiasFront: 0.56,
    corneringStiffnessScale: 1.02,
    rearBreakawayDrop: 0.11,
    lsdLockFactor: 0.84,
    suspensionStiffnessScale: 0.76,
    damperRatio: 0.62,
    antiRollScale: 0.78,
    yawDampingScale: 0.96,
    steerLockScale: 1.18,
    countersteerAssist: 0.58,
  },
};

export function getNextHandlingPreset(current: HandlingPresetId): HandlingPresetId {
  const idx = HANDLING_PRESET_ORDER.indexOf(current);
  return HANDLING_PRESET_ORDER[(idx + 1) % HANDLING_PRESET_ORDER.length];
}

export interface SurfacePhysicsProperties {
  surfaceType: SurfaceType;
  gripMultiplier: number;
  rollingResistanceMultiplier: number;
  smokeIntensity: number;
  rumbleStrength: number;
}

export function resolveTrackSurfaceInto(
  out: SurfacePhysicsProperties,
  weatherId: WeatherId,
  carLateral: number,
  roadHalfWidth: number,
  isRace: boolean
): SurfacePhysicsProperties {
  const distFromCenter = Math.abs(carLateral);
  const edgeMargin = roadHalfWidth - distFromCenter;

  if (edgeMargin < 0.72) {
    out.surfaceType = 'shoulder';
    out.gripMultiplier = weatherId === 'snow' ? 0.48 : weatherId === 'rain' ? 0.58 : 0.64;
    out.rollingResistanceMultiplier = 2.35;
    out.smokeIntensity = 0.85;
    out.rumbleStrength = 0.72;
    return out;
  }

  if (isRace && edgeMargin < 1.38) {
    out.surfaceType = 'kerb';
    out.gripMultiplier = weatherId === 'rain' ? 0.72 : weatherId === 'snow' ? 0.52 : 0.88;
    out.rollingResistanceMultiplier = 1.18;
    out.smokeIntensity = 0.35;
    out.rumbleStrength = 0.55;
    return out;
  }

  if (weatherId === 'snow') {
    out.surfaceType = 'snow';
    out.gripMultiplier = 0.52;
    out.rollingResistanceMultiplier = 1.48;
    out.smokeIntensity = 0.65;
    out.rumbleStrength = 0.14;
    return out;
  }

  if (weatherId === 'rain') {
    out.surfaceType = 'wet';
    out.gripMultiplier = 0.78;
    out.rollingResistanceMultiplier = 1.16;
    out.smokeIntensity = 0.42;
    out.rumbleStrength = 0.08;
    return out;
  }

  if (weatherId === 'fog') {
    out.surfaceType = 'fog_damp';
    out.gripMultiplier = 0.91;
    out.rollingResistanceMultiplier = 1.05;
    out.smokeIntensity = 0.55;
    out.rumbleStrength = 0.03;
    return out;
  }

  out.surfaceType = 'asphalt';
  out.gripMultiplier = 1.0;
  out.rollingResistanceMultiplier = 1.0;
  out.smokeIntensity = 1.0;
  out.rumbleStrength = 0.0;
  return out;
}

export function resolveTrackSurface(params: {
  weatherId: WeatherId;
  carLateral: number;
  roadHalfWidth: number;
  isRace: boolean;
}): SurfacePhysicsProperties {
  return resolveTrackSurfaceInto(
    {
      surfaceType: 'asphalt',
      gripMultiplier: 1.0,
      rollingResistanceMultiplier: 1.0,
      smokeIntensity: 1.0,
      rumbleStrength: 0.0,
    },
    params.weatherId,
    params.carLateral,
    params.roadHalfWidth,
    params.isRace
  );
}

export interface ChassisDynamicsSpec {
  wheelbaseM: number;
  trackWidthM: number;
  cgHeightM: number;
  frontMassShare: number;
  yawInertiaKgM2: number;
  maxSteerRad: number;
  peakSlipAngleRad: number;
}

const chassisSpecCache = new WeakMap<CarPreset, ChassisDynamicsSpec>();

export function getChassisDynamicsSpec(car: CarPreset = DEFAULT_CAR): ChassisDynamicsSpec {
  const cached = chassisSpecCache.get(car);
  if (cached) return cached;

  const isSuv =
    car.id === 'margrave_bastion' ||
    car.id === 'eisenhart_colossus' ||
    car.id === 'margrave_savile';
  const isSaloon =
    car.id === 'margrave_palladian' ||
    car.id === 'margrave_nocturne' ||
    car.id === 'eisenhart_archon' ||
    car.id === 'margrave_belgravia' ||
    car.id === 'tauern_brenner';
  const isTrackHyper = car.category === 'Hypercar';

  const wheelbaseM = car.wheelbaseM;
  const trackWidthM = (car.frontTrackM + car.rearTrackM) * 0.5;
  const cgHeightM = car.cgHeightM;
  const frontMassShare = car.frontMassShare;
  const yawInertiaKgM2 =
    car.massKg * (wheelbaseM * wheelbaseM * 0.24 + trackWidthM * trackWidthM * 0.18);

  const hasRws = getVehicleTechProfile(car.id).rearWheelSteerDeg > 0;
  const maxSteerRad = isTrackHyper
    ? 0.58
    : isSaloon || isSuv
      ? hasRws
        ? 0.65
        : 0.61
      : 0.62;
  const peakSlipAngleRad = isTrackHyper
    ? 0.126
    : isSuv
      ? 0.146
      : isSaloon
        ? 0.142
        : 0.136;

  const spec: ChassisDynamicsSpec = {
    wheelbaseM,
    trackWidthM,
    cgHeightM,
    frontMassShare,
    yawInertiaKgM2,
    maxSteerRad,
    peakSlipAngleRad,
  };
  chassisSpecCache.set(car, spec);
  return spec;
}

export interface VehicleDynamicsState {
  /** Lateral velocity in car body frame (+ = rightward, - = leftward), m/s */
  latVelMs: number;
  /** Yaw angular rate (+ = turning left / increasing road yaw, - = turning right), rad/s */
  yawRateRadSec: number;
  /** Suspension body roll angle (+ = body leans right during left turn), rad */
  bodyRollRad: number;
  /** Suspension body pitch angle (+ = nose lifts on squat, - = nose dips on brake dive), rad */
  bodyPitchRad: number;
  /** Last forward speed sample used to derive longitudinal acceleration */
  prevSpeedMs: number;
  /** Front axle normal load (N) */
  frontNormalLoadN: number;
  /** Rear axle normal load (N) */
  rearNormalLoadN: number;
  /** Front axle slip angle (rad) */
  frontSlipAngleRad: number;
  /** Rear axle slip angle (rad) */
  rearSlipAngleRad: number;
  /** Vehicle sideslip / drift angle (deg) */
  driftAngleDeg: number;
  /** Lateral acceleration in G (+ = right turn centripetal, - = left turn centripetal) */
  latG: number;
  /** Longitudinal acceleration in G (+ = accel, - = braking) */
  longG: number;
  /** Active surface under the vehicle */
  surfaceType: SurfaceType;
  /** True when drifting cleanly with measurable rear slip angle */
  isDrifting: boolean;
  /** Scrub resistance force (N) opposing forward speed during sustained drift */
  driftSpeedScrubForceN: number;
  /** Estimated front tire slip saturation [0..1] */
  frontTireSlipRatio: number;
  /** Estimated rear tire slip saturation [0..1] */
  rearTireSlipRatio: number;
  /** Surface rumble intensity for haptics & camera feel [0..1] */
  surfaceRumbleIntensity: number;
  /** Damped lateral force fraction for smooth steering feel */
  frontLateralForceN: number;
  rearLateralForceN: number;
  /** Progressive handbrake slip ramp [0..1] for smooth drift initiation & exit */
  handbrakeBlend: number;
}

export function createInitialVehicleDynamicsState(
  car: CarPreset = DEFAULT_CAR
): VehicleDynamicsState {
  const chassis = getChassisDynamicsSpec(car);
  const weightN = car.massKg * 9.81;
  return {
    latVelMs: 0,
    yawRateRadSec: 0,
    bodyRollRad: 0,
    bodyPitchRad: 0,
    prevSpeedMs: 0,
    frontNormalLoadN: weightN * chassis.frontMassShare,
    rearNormalLoadN: weightN * (1 - chassis.frontMassShare),
    frontSlipAngleRad: 0,
    rearSlipAngleRad: 0,
    driftAngleDeg: 0,
    latG: 0,
    longG: 0,
    surfaceType: 'asphalt',
    isDrifting: false,
    driftSpeedScrubForceN: 0,
    frontTireSlipRatio: 0,
    rearTireSlipRatio: 0,
    surfaceRumbleIntensity: 0,
    frontLateralForceN: 0,
    rearLateralForceN: 0,
    handbrakeBlend: 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

const _surfaceScratch: SurfacePhysicsProperties = {
  surfaceType: 'asphalt',
  gripMultiplier: 1.0,
  rollingResistanceMultiplier: 1.0,
  smokeIntensity: 1.0,
  rumbleStrength: 0.0,
};

function computeAxleLateralCapacity(
  normalLoadN: number,
  mu: number,
  longitudinalRatio: number
): number {
  const safeLoad = Math.max(250, normalLoadN);
  const loadSensitivity = Math.pow(safeLoad / 6800, -0.035);
  const peakLateralForce = safeLoad * mu * clamp(loadSensitivity, 0.92, 1.05);
  const longUsed = clamp(Math.abs(longitudinalRatio), 0, 0.96);
  return peakLateralForce * Math.sqrt(Math.max(0.08, 1 - longUsed * longUsed));
}

export interface StepVehicleDynamicsParams {
  car: CarPreset;
  carId: CarId;
  driveMode: DriveModeId;
  handlingPreset: HandlingPresetId;
  weatherId: WeatherId;
  speedMs: number;
  steer: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  clutchSlipRpm?: number;
  wheelTorqueNm?: number;
  downforceKg?: number;
  tireConditionPct?: number;
  tireTempC?: number;
  tcsEnabled?: boolean;
  carLateral: number;
  roadHalfWidth: number;
  isRace: boolean;
  speedSensitiveSteering?: boolean;
  /** User-adjustable global tire grip multiplier [0.65 .. 1.35] */
  tireGripScale?: number;
  /** User-adjustable drift slip & oversteer strength [0.40 .. 1.60] */
  driftStrength?: number;
  dt: number;
}

/**
 * Advances rigid-body planar bicycle + load-transfer + combined-slip tire dynamics.
 *
 * Sign conventions matching RoadWorld:
 * - Steer input: -1 = left, +1 = right
 * - World yaw (`carYaw`): + = nose turned left (`lateralDx = -sin(carYaw) * speedMs * dt`)
 * - Car lateral velocity (`latVelMs`): + = car moving toward right side (+X when yaw=0)
 */
export function stepVehicleDynamics(
  dyn: VehicleDynamicsState,
  params: StepVehicleDynamicsParams
): VehicleDynamicsState {
  const {
    car,
    carId,
    driveMode,
    handlingPreset,
    weatherId,
    speedMs,
    steer,
    throttle,
    brake,
    handbrake,
    clutchSlipRpm = 0,
    wheelTorqueNm = 0,
    downforceKg = 0,
    tireConditionPct = 100,
    tireTempC = 72,
    tcsEnabled = true,
    carLateral,
    roadHalfWidth,
    isRace,
    speedSensitiveSteering = true,
    tireGripScale = 1.0,
    driftStrength = 1.0,
    dt,
  } = params;

  const safeDt = clamp(dt, 0.001, 0.05);
  const preset = HANDLING_PRESETS[handlingPreset] ?? HANDLING_PRESETS.baseline;
  const tech = getVehicleTechProfile(carId);
  const modeCal = DRIVE_MODE_PRESETS[driveMode] ?? DRIVE_MODE_PRESETS.sport;
  const chassis = getChassisDynamicsSpec(car);
  const surface = resolveTrackSurfaceInto(
    _surfaceScratch,
    weatherId,
    carLateral,
    roadHalfWidth,
    isRace
  );

  const userGripScale = clamp(tireGripScale, 0.65, 1.35);
  const userDriftScale = clamp(driftStrength, 0.4, 1.6);

  // Smooth handbrake engagement & release ramp prevents abrupt single-frame snap-spins
  const targetHb = handbrake ? 1 : 0;
  const hbRate = handbrake ? 16.0 : 10.5;
  const currentHb = dyn.handbrakeBlend ?? 0;
  dyn.handbrakeBlend = currentHb + (targetHb - currentHb) * (1 - Math.exp(-hbRate * safeDt));
  const hbFactor = dyn.handbrakeBlend;

  const absSpeed = Math.abs(speedMs);
  const tireCondGrip = classifyTireCondition(tireConditionPct).gripFactor;
  const tireTempGrip = classifyTireTemperature(tireTempC).gripFactor;
  const totalMu =
    car.tireGripCoeff *
    preset.gripScale *
    userGripScale *
    surface.gripMultiplier *
    tireCondGrip *
    tireTempGrip;

  // Longitudinal acceleration & dynamic weight transfer (includes subtle trail-braking nose load)
  const rawLongAccel = clamp((speedMs - dyn.prevSpeedMs) / safeDt, -22, 22);
  dyn.prevSpeedMs = speedMs;
  const longBlend = 1 - Math.exp(-13 * safeDt);
  dyn.longG += ((rawLongAccel / 9.81) - dyn.longG) * longBlend;

  const staticWeightN = car.massKg * 9.81;
  const downforceN = Math.max(0, downforceKg) * 9.81 * surface.gripMultiplier;
  const totalNormalN = staticWeightN + downforceN;
  const longTransferN =
    (car.massKg * (dyn.longG * 9.81) * chassis.cgHeightM) / chassis.wheelbaseM;
  const frontLoad = clamp(
    totalNormalN * chassis.frontMassShare - longTransferN * 0.88,
    totalNormalN * 0.24,
    totalNormalN * 0.76
  );
  const rearLoad = Math.max(totalNormalN * 0.24, totalNormalN - frontLoad);
  dyn.frontNormalLoadN = frontLoad;
  dyn.rearNormalLoadN = rearLoad;

  // Compute steered wheel angle (right-positive) calibrated to speed-dependent lateral-G envelope
  const rwsNorm = tech.rearWheelSteerDeg / 3.0;
  const currentDriftAngleRad =
    absSpeed > 2.0 ? Math.atan2(dyn.latVelMs, Math.max(2.0, absSpeed)) : 0;
  const isDriverCountersteering =
    Math.abs(dyn.latVelMs) > 0.45 && Math.sign(steer) === Math.sign(dyn.latVelMs);
  const aeroGripBoost = 1 + downforceN / Math.max(1000, staticWeightN);
  const estLatGCap = clamp(totalMu * 1.15 * aeroGripBoost, 0.55, 2.45);

  // Ideal front angle to achieve peak cornering without instant front-tire saturation & snap oversteer
  const turnInLimit = speedSensitiveSteering
    ? (chassis.wheelbaseM * estLatGCap * 9.81 * 1.08) / Math.max(10.0, absSpeed * absSpeed) +
      chassis.peakSlipAngleRad * 0.74
    : (chassis.maxSteerRad * modeCal.steeringResponseGain * preset.steerLockScale) /
      (1 + absSpeed * 0.032);

  const driftSteerBonus =
    (preset.id === 'drift' ? 0.048 : hbFactor > 0.15 ? 0.032 * hbFactor : 0) +
    Math.max(0, userDriftScale - 1.0) * 0.042;
  const normalMaxSteer = clamp(
    (turnInLimit + driftSteerBonus) * modeCal.steeringResponseGain * (preset.id === 'drift' ? 1.12 : 1.0),
    0.034,
    chassis.maxSteerRad * preset.steerLockScale
  );
  const countersteerMax = clamp(
    Math.abs(currentDriftAngleRad) * 1.05 + normalMaxSteer * 1.48,
    normalMaxSteer,
    chassis.maxSteerRad * Math.max(1.22, preset.steerLockScale)
  );
  const maxSteerAngle = isDriverCountersteering ? countersteerMax : normalMaxSteer;
  const steerRightRad = clamp(steer, -1, 1) * maxSteerAngle;

  // At very low speed (< 1.2 m/s), use crisp kinematic Ackermann steering so parking never crabs
  if (absSpeed < 1.2) {
    const kinematicYawRate =
      absSpeed > 0.02
        ? -(speedMs / chassis.wheelbaseM) * Math.tan(steerRightRad)
        : 0;
    const lowDamp = Math.exp(-14 * safeDt);
    dyn.latVelMs *= lowDamp;
    dyn.yawRateRadSec += (kinematicYawRate - dyn.yawRateRadSec) * (1 - lowDamp);
    dyn.frontSlipAngleRad = 0;
    dyn.rearSlipAngleRad = 0;
    dyn.driftAngleDeg = 0;
    dyn.latG *= lowDamp;
    dyn.bodyRollRad *= lowDamp;
    dyn.bodyPitchRad +=
      ((-dyn.longG * 0.022) / preset.suspensionStiffnessScale - dyn.bodyPitchRad) *
      (1 - Math.exp(-10 * safeDt));
    dyn.surfaceType = surface.surfaceType;
    dyn.isDrifting = false;
    dyn.driftSpeedScrubForceN = 0;
    dyn.frontTireSlipRatio = 0;
    dyn.rearTireSlipRatio = 0;
    dyn.surfaceRumbleIntensity = absSpeed > 0.2 ? surface.rumbleStrength * 0.5 : 0;
    dyn.frontLateralForceN = 0;
    dyn.rearLateralForceN = 0;
    return dyn;
  }

  // Front and rear axle CG distances
  const a = chassis.wheelbaseM * (1 - chassis.frontMassShare);
  const b = chassis.wheelbaseM * chassis.frontMassShare;

  // Effective rear axle steer (active RWS assists low-speed agility and high-speed stability)
  const rearSteerRightRad =
    absSpeed < 22
      ? -steerRightRad * rwsNorm * 0.055
      : steerRightRad * rwsNorm * 0.048;

  // Distribute longitudinal demand across axles for friction ellipse combined-slip
  const rawDriveForce = wheelTorqueNm / Math.max(0.24, car.wheelRadiusM);
  const awdFrontSplit = tech.layout === 'AWD' ? 0.36 : 0.0;
  const frontDriveForce = rawDriveForce * awdFrontSplit;
  const rearDriveForce = rawDriveForce * (1 - awdFrontSplit);

  // Trail braking shifts minor dynamic brake demand when steering firmly into a corner
  const trailBrakeTurn = clamp01(brake) * clamp01((Math.abs(steer) - 0.12) / 0.65);
  const brakeMagN = clamp01(brake) * car.brakeForceN;
  const frontBrakeN = brakeMagN * preset.brakeBiasFront;
  const rearBrakeN =
    brakeMagN * (1 - preset.brakeBiasFront + trailBrakeTurn * 0.06 * clamp(userDriftScale, 0.5, 1.3)) +
    hbFactor * 5200;

  // Preserve front bite when driver actively countersteers into a slide
  const frontCountersteerRelief = isDriverCountersteering ? 0.78 : 1.0;
  const frontLongRatio = clamp(
    ((Math.abs(frontDriveForce) + frontBrakeN) / Math.max(400, frontLoad * totalMu)) *
      frontCountersteerRelief,
    0,
    0.90
  );

  // Handbrake + heavy RWD throttle + clutch-kick induce progressive rear longitudinal slip
  const clutchKickBoost =
    tech.layout === 'RWD' && clutchSlipRpm > 420 && throttle > 0.45
      ? 0.22 * clamp(0.75 + userDriftScale * 0.25, 0.7, 1.2)
      : 0;
  const tcsRearCap = tcsEnabled ? 0.58 : 0.88;
  const rwdPowerOversteerScale =
    (tech.layout === 'RWD'
      ? (preset.id === 'drift' ? 1.24 : 0.86) * (tcsEnabled ? 0.74 : 1.12)
      : 0.68) * clamp(0.55 + userDriftScale * 0.45, 0.60, 1.42);
  const throttleSlipDemand =
    (Math.abs(rearDriveForce) * rwdPowerOversteerScale) /
    Math.max(400, rearLoad * totalMu);
  // Already-sliding rear tires carry controllable kinetic slip under active throttle + drift steering
  const isActivelyDriftingOrTurning = dyn.isDrifting || Math.abs(steer) > 0.14 || hbFactor > 0.2;
  const kineticCarryBase =
    (preset.id === 'drift' ? 0.22 : dyn.isDrifting ? 0.16 : userDriftScale > 1.15 ? 0.08 : 0) *
    clamp(0.45 + userDriftScale * 0.55, 0.45, 1.45);
  const ongoingSlideCarry =
    throttle > 0.28 && isActivelyDriftingOrTurning
      ? kineticCarryBase * clamp01(throttle)
      : 0;
  const rearLongRatio = clamp(
    hbFactor * clamp(0.70 + userDriftScale * 0.16, 0.70, 0.92) +
      Math.max(throttleSlipDemand, rearBrakeN / Math.max(400, rearLoad * totalMu)) *
        (hbFactor > 0.25 ? 0.14 : tcsRearCap) +
      clutchKickBoost +
      ongoingSlideCarry,
    0,
    0.945
  );

  // Positive front caster trail aligns unsteered front wheels into the travel vector so releasing the wheel recovers cleanly
  const steerAbs = Math.abs(steer);
  const casterHoldFade = clamp01(1 - steerAbs * steerAbs * 0.86);
  const casterAssistGain =
    0.50 + preset.countersteerAssist * 0.44 + clamp(1.15 - userDriftScale * 0.15, 0, 0.14);
  const casterSelfAlignRad =
    absSpeed > 3.6 && Math.abs(currentDriftAngleRad) > 0.012
      ? clamp(
          currentDriftAngleRad * casterAssistGain * casterHoldFade,
          -0.34,
          0.34
        )
      : 0;
  const effectiveFrontSteerRightRad = steerRightRad + casterSelfAlignRad * Math.sign(speedMs || 1);

  // Staggered rear tire static-margin balance ensures cars settle cleanly instead of spinouts,
  // while Drift Strength smoothly shifts rear oversteer vs planted apex balance.
  const frontMuScale =
    1 +
    (preset.frontRollBias - 0.5) * 0.08 -
    0.018 +
    Math.max(0, userDriftScale - 1.0) * 0.05;
  const rearMuScale =
    1 -
    (preset.frontRollBias - 0.5) * 0.08 +
    0.042 -
    (userDriftScale - 1.0) * 0.11;
  const effectiveRearBreakaway = clamp(
    preset.rearBreakawayDrop * clamp(0.6 + userDriftScale * 0.4, 0.65, 1.35),
    0.06,
    0.30
  );

  // Internal 4-substep integration for crisp high-speed numerical stability (350+ km/h)
  const innerSteps = 4;
  const h = safeDt / innerSteps;
  const forwardRef = Math.max(3.6, absSpeed) * Math.sign(speedMs || 1);
  const absForwardRef = Math.abs(forwardRef);
  const forwardSign = Math.sign(forwardRef);
  const highSpeedYawStability =
    absSpeed > 45 && !dyn.isDrifting && hbFactor < 0.15
      ? clamp01((absSpeed - 45) / 55) * 0.55
      : 0;

  // Hoist substep-invariant lateral tire capacity and stiffness scalars
  const frontLatCap = computeAxleLateralCapacity(
    frontLoad,
    totalMu * frontMuScale,
    frontLongRatio
  );
  const rearLatCap = computeAxleLateralCapacity(
    rearLoad,
    totalMu * rearMuScale,
    rearLongRatio
  );
  const frontStiffFactor =
    1.52 * preset.corneringStiffnessScale * (isDriverCountersteering ? 1.08 : 1.0);
  const frontPeakSlip = Math.max(0.05, chassis.peakSlipAngleRad);
  const invFrontPeakSlip135 = 1 / (frontPeakSlip * 1.35);

  const rearStiffMult =
    (1 - hbFactor * 0.62) *
    Math.max(0.72, 1.08 - clutchKickBoost * 0.32 - ongoingSlideCarry * 0.30);
  const rearStiffFactor = 1.52 * preset.corneringStiffnessScale * rearStiffMult;
  const rearPeakSlip = Math.max(
    0.05,
    chassis.peakSlipAngleRad * (preset.id === 'drift' ? 1.08 : 1.12)
  );
  const invRearPeakSlip135 = 1 / (rearPeakSlip * 1.35);
  const driftDampScale = clamp(1.16 - userDriftScale * 0.16, 0.82, 1.18);
  const lowSpeedLatCap = absSpeed < 5.0 ? 0.28 + 0.34 * clamp01((absSpeed - 1.2) / 3.8) : 0.64;
  const latVelCap = absSpeed * lowSpeedLatCap;
  const invMass = 1 / car.massKg;
  const invYawInertia = 1 / Math.max(600, chassis.yawInertiaKgM2);
  const hbYawDampRelease = 1 - hbFactor * 0.64;
  const steerRightSign = Math.sign(steerRightRad);
  const radToDeg = 180 / Math.PI;
  const speedDenomBeta = Math.max(3.6, absSpeed);
  const frontSteerAligned = effectiveFrontSteerRightRad * forwardSign;
  const rearSteerAligned = rearSteerRightRad * forwardSign;

  for (let s = 0; s < innerSteps; s++) {
    const vyFront = dyn.latVelMs - a * dyn.yawRateRadSec;
    const vyRear = dyn.latVelMs + b * dyn.yawRateRadSec;

    const frontVelAngle = Math.atan2(vyFront, absForwardRef);
    const rearVelAngle = Math.atan2(vyRear, absForwardRef);

    const alphaFront = frontVelAngle - frontSteerAligned;
    const alphaRear = rearVelAngle - rearSteerAligned;

    const absAlphaF = Math.abs(alphaFront);
    const uF = absAlphaF / frontPeakSlip;
    const dropF = uF > 1.0 ? 1 - 0.11 * clamp01((uF - 1.0) / 2.6) : 1.0;
    const fForceN = -Math.sign(alphaFront) * (frontLatCap * Math.tanh(uF * frontStiffFactor) * dropF);
    const fSlipRatio = clamp01(absAlphaF * invFrontPeakSlip135);

    const absAlphaR = Math.abs(alphaRear);
    const uR = absAlphaR / rearPeakSlip;
    const dropR = uR > 1.0 ? 1 - effectiveRearBreakaway * clamp01((uR - 1.0) / 2.6) : 1.0;
    const rForceN = -Math.sign(alphaRear) * (rearLatCap * Math.tanh(uR * rearStiffFactor) * dropR);
    const rSlipRatio = clamp01(absAlphaR * invRearPeakSlip135);

    dyn.frontSlipAngleRad = alphaFront;
    dyn.rearSlipAngleRad = alphaRear;
    dyn.frontTireSlipRatio = fSlipRatio;
    dyn.rearTireSlipRatio = Math.max(rSlipRatio, hbFactor * 0.94);
    dyn.frontLateralForceN = fForceN;
    dyn.rearLateralForceN = rForceN;

    const totalFy = fForceN + rForceN;
    const isCountersteering =
      steerRightSign === Math.sign(dyn.latVelMs) && Math.abs(dyn.latVelMs) > 0.45;
    const absBetaDeg = Math.abs(Math.atan2(dyn.latVelMs, speedDenomBeta)) * radToDeg;
    const highSlipStabilizer = clamp01((absBetaDeg - 17) / 10);
    const lsdStabilizingTorque =
      -dyn.yawRateRadSec *
      chassis.yawInertiaKgM2 *
      (0.34 +
        preset.lsdLockFactor * 0.24 +
        highSpeedYawStability +
        highSlipStabilizer * 1.32 +
        (isCountersteering ? preset.countersteerAssist * 0.68 : 0)) *
      preset.yawDampingScale *
      driftDampScale *
      hbYawDampRelease;
    const yawTorque = -a * fForceN + b * rForceN + lsdStabilizingTorque;

    const latAccel = totalFy * invMass + forwardRef * dyn.yawRateRadSec;
    const yawAccel = yawTorque * invYawInertia;

    dyn.latVelMs = clamp(dyn.latVelMs + latAccel * h, -latVelCap, latVelCap);
    dyn.yawRateRadSec = clamp(dyn.yawRateRadSec + yawAccel * h, -2.1, 2.1);
  }

  // Smoothly blend out low-speed (< 5.0 m/s) lateral crabbing so 1st-gear launch corners feel planted
  if (absSpeed < 5.0) {
    const tLow = clamp01((absSpeed - 1.2) / 3.8);
    const smoothLow = tLow * tLow * (3 - 2 * tLow);
    dyn.latVelMs *= 0.65 + 0.35 * smoothLow;
  }

  // Straight-line micro-slip settling when wheel is centered and not in a drift
  if (Math.abs(steer) < 0.025 && hbFactor < 0.1 && absSpeed > 8.0 && Math.abs(dyn.latVelMs) < 1.2) {
    dyn.latVelMs *= Math.exp(-3.5 * safeDt);
  }

  // Lateral G-force experienced by chassis
  const netLateralForceAccel = (dyn.frontLateralForceN + dyn.rearLateralForceN) / car.massKg;
  const targetLatG = clamp(-netLateralForceAccel / 9.81, -2.6, 2.6);
  const gBlend = 1 - Math.exp(-14 * safeDt);
  dyn.latG += (targetLatG - dyn.latG) * gBlend;

  // Suspension body roll & pitch
  const rollTarget = clamp(
    (-dyn.latG * 0.032) / (preset.suspensionStiffnessScale * preset.antiRollScale),
    -0.065,
    0.065
  );
  const pitchTarget = clamp(
    (dyn.longG * 0.024) / preset.suspensionStiffnessScale,
    -0.048,
    0.048
  );
  const suspRate = 10.5 * preset.damperRatio;
  const suspBlend = 1 - Math.exp(-suspRate * safeDt);
  dyn.bodyRollRad += (rollTarget - dyn.bodyRollRad) * suspBlend;
  dyn.bodyPitchRad += (pitchTarget - dyn.bodyPitchRad) * suspBlend;

  // Sideslip / drift angle and calibrated drift speed scrub
  const driftAngleRad =
    absSpeed > 2.2 ? Math.atan2(dyn.latVelMs, Math.max(2.2, absSpeed)) : 0;
  dyn.driftAngleDeg = clamp((driftAngleRad * 180) / Math.PI, -45, 45);

  const absDriftDeg = Math.abs(dyn.driftAngleDeg);
  const rearSlipDeg = Math.abs((dyn.rearSlipAngleRad * 180) / Math.PI);
  dyn.isDrifting =
    absSpeed > 6.5 && (absDriftDeg >= 7.5 || (rearSlipDeg >= 9.0 && (handbrake || throttle > 0.3)));

  // Calibrated tire slip scrub above 6.5 deg so normal corners carry speed and drifts stay fluid
  if (absSpeed > 4.0 && absDriftDeg > 6.5) {
    const excessSlipRad = ((absDriftDeg - 6.5) * Math.PI) / 180;
    const slipDragFactor = Math.sin(Math.min(Math.PI * 0.4, excessSlipRad));
    const scrubScale = preset.id === 'drift' ? 0.22 : 0.30;
    const rawScrub =
      Math.abs(dyn.rearLateralForceN + dyn.frontLateralForceN) * slipDragFactor * scrubScale;
    dyn.driftSpeedScrubForceN = Math.min(rawScrub, car.massKg * 3.2);
  } else {
    dyn.driftSpeedScrubForceN = 0;
  }

  dyn.surfaceType = surface.surfaceType;
  dyn.surfaceRumbleIntensity = clamp01(
    surface.rumbleStrength * clamp01(absSpeed / 16) +
      (dyn.isDrifting ? clamp01((absDriftDeg - 6) / 26) * 0.45 : 0)
  );

  return dyn;
}

export interface BarrierInteractionResult {
  hitBarrier: boolean;
  wallSign: -1 | 0 | 1;
  carLateral: number;
  carYaw: number;
  speedScrubFactor: number;
}

/**
 * Resolves smooth glancing barrier deflection so hitting a guardrail aligns the chassis
 * along the barrier rather than wedging the nose into the wall or stalling forward travel.
 */
export function resolveBarrierInteractionInto(
  out: BarrierInteractionResult,
  carLateral: number,
  lateralDx: number,
  carYaw: number,
  maxLateral: number,
  dyn: VehicleDynamicsState,
  speedMs: number,
  dt: number
): BarrierInteractionResult {
  const safeDt = clamp(dt, 0.001, 0.05);
  const nextLateral = carLateral + lateralDx;

  if (Math.abs(nextLateral) <= maxLateral) {
    out.hitBarrier = false;
    out.wallSign = 0;
    out.carLateral = nextLateral;
    out.carYaw = carYaw;
    out.speedScrubFactor = 1;
    return out;
  }

  const wallSign: -1 | 1 = nextLateral > maxLateral ? 1 : -1;
  const clampedLateral = wallSign * maxLateral;

  // Positive carYaw faces left (-1). Thus noseIntoWall > 0 means nose is angled into wallSign.
  const noseIntoWall = -carYaw * wallSign;
  let nextYaw = carYaw;
  if (noseIntoWall > 0) {
    const deflectedIntoWall = Math.min(
      0.085,
      noseIntoWall * Math.exp(-16 * safeDt)
    );
    const gentleBounceOut = noseIntoWall > 0.12 ? -0.025 : 0;
    nextYaw = -(deflectedIntoWall + gentleBounceOut) * wallSign;
  }

  // Transform barrier-aligned world travel into the deflected chassis lateral frame
  // so deflecting the nose parallel to the wall absorbs sideslip instead of slingshotting across lanes.
  const alignedLatVel = Math.sin(nextYaw) * speedMs;
  dyn.latVelMs = dyn.latVelMs * 0.25 + alignedLatVel * 0.75;
  if (dyn.latVelMs * wallSign > 0) {
    dyn.latVelMs *= -0.15;
  }
  if (-dyn.yawRateRadSec * wallSign > 0) {
    dyn.yawRateRadSec *= -0.15;
  }

  const scrubLoss = clamp(Math.max(0, noseIntoWall) * 0.55 * safeDt, 0, 0.035);
  out.hitBarrier = true;
  out.wallSign = wallSign;
  out.carLateral = clampedLateral;
  out.carYaw = clamp(nextYaw, -0.82, 0.82);
  out.speedScrubFactor = 1 - scrubLoss;
  return out;
}

export function resolveBarrierInteraction(params: {
  carLateral: number;
  lateralDx: number;
  carYaw: number;
  maxLateral: number;
  dyn: VehicleDynamicsState;
  speedMs?: number;
  dt: number;
}): BarrierInteractionResult {
  return resolveBarrierInteractionInto(
    {hitBarrier: false, wallSign: 0, carLateral: 0, carYaw: 0, speedScrubFactor: 1},
    params.carLateral,
    params.lateralDx,
    params.carYaw,
    params.maxLateral,
    params.dyn,
    params.speedMs ?? 0,
    params.dt
  );
}

