import type {CarId, DrivetrainState, Gear} from '../types';
import {SHIFTER_SLOTS} from '../world/cockpitSpecs';
import {clamp, clamp01} from './drivetrain';
import {getCarShifterLayout, getLayoutSlot3D} from './shifterLayouts';

export interface ShiftHapticPulse {
  weakMagnitude: number;
  strongMagnitude: number;
  durationMs: number;
  cue: string;
}

export interface ShiftShakeImpulse {
  /** Normalized shake amplitude [0 .. 1.4] */
  amplitude: number;
  /** Direction bias along X (-1..1) from H-gate lateral movement */
  dirX: number;
  /** Direction bias along Y (-1..1) from H-gate fore/aft throw */
  dirY: number;
  /** Oscillation frequency in Hz (rises with engine RPM) */
  frequencyHz: number;
  /** Decay window duration in seconds */
  durationSec: number;
  /** Subtle camera FOV pulse in degrees (desktop only) */
  fovKickDeg: number;
}

export interface ShiftFeedbackProfile {
  rpmIntensity: number;
  haptic: ShiftHapticPulse;
  shake: ShiftShakeImpulse;
}

export interface ShiftShakeState {
  active: boolean;
  elapsedSec: number;
  durationSec: number;
  amplitude: number;
  frequencyHz: number;
  dirX: number;
  dirY: number;
  fovKickDeg: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  currentFovKickDeg: number;
}

/**
 * Normalizes engine RPM into a [0..1] tactile intensity curve:
 * - 0 when engine is off (mechanical gate click only)
 * - ~0.12 at idle RPM
 * - 1.0 at/above redline RPM
 */
export function computeRpmIntensity(
  rpm: number,
  idleRpm: number,
  redlineRpm: number,
  engineRunning: boolean
): number {
  if (!engineRunning || rpm <= 0) return 0;
  const span = Math.max(500, redlineRpm - idleRpm);
  const normalized = clamp01((rpm - idleRpm) / span);
  return clamp01(0.12 + 0.88 * Math.pow(normalized, 1.15));
}

export interface ShiftFeedbackParams {
  fromGear: Gear;
  toGear: Gear;
  rpm: number;
  idleRpm: number;
  redlineRpm: number;
  engineRunning: boolean;
  shiftQuality: DrivetrainState['lastShiftQuality'];
  carId?: CarId;
}

/**
 * Computes coordinated controller haptic vibration and subtle camera/cockpit
 * shake parameters whenever the gear shifter transitions between positions
 * or encounters a gate grind.
 */
export function computeShiftFeedbackProfile(
  params: ShiftFeedbackParams
): ShiftFeedbackProfile | null {
  const {
    fromGear,
    toGear,
    rpm,
    idleRpm,
    redlineRpm,
    engineRunning,
    shiftQuality,
    carId,
  } = params;

  const gearChanged = fromGear !== toGear;
  if (!gearChanged && shiftQuality === 'none') {
    return null;
  }

  const rpmIntensity = computeRpmIntensity(
    rpm,
    idleRpm,
    redlineRpm,
    engineRunning
  );

  const layout = carId ? getCarShifterLayout(carId) : null;
  const resolveSlot = (gear: Gear) =>
    layout
      ? getLayoutSlot3D(layout, gear)
      : (SHIFTER_SLOTS[gear] ??
        (gear === 7 ? {x: 0.042, z: -0.04} : SHIFTER_SLOTS[0]));
  const fromSlot = resolveSlot(fromGear);
  const toSlot = resolveSlot(toGear);
  const rawDx = toSlot.x - fromSlot.x;
  const rawDz = toSlot.z - fromSlot.z;
  const dirX = Math.abs(rawDx) > 0.004 ? Math.sign(rawDx) : 0.35;
  const dirY = Math.abs(rawDz) > 0.004 ? -Math.sign(rawDz) : 0.6;

  if (shiftQuality === 'grind') {
    return {
      rpmIntensity,
      haptic: {
        weakMagnitude: clamp01(0.75 + rpmIntensity * 0.25),
        strongMagnitude: clamp01(0.70 + rpmIntensity * 0.30),
        durationMs: Math.round(145 + rpmIntensity * 65),
        cue: 'GEAR GRIND',
      },
      shake: {
        amplitude: clamp(0.72 + rpmIntensity * 0.58, 0, 1.35),
        dirX: 1,
        dirY: 0.85,
        frequencyHz: 34 + rpmIntensity * 18,
        durationSec: 0.21 + rpmIntensity * 0.07,
        fovKickDeg: 0.35 + rpmIntensity * 0.45,
      },
    };
  }

  if (shiftQuality === 'rough') {
    return {
      rpmIntensity,
      haptic: {
        weakMagnitude: clamp01(0.45 + rpmIntensity * 0.45),
        strongMagnitude: clamp01(0.55 + rpmIntensity * 0.45),
        durationMs: Math.round(78 + rpmIntensity * 54),
        cue: 'SHIFT SHOCK',
      },
      shake: {
        amplitude: clamp(0.48 + rpmIntensity * 0.64, 0, 1.2),
        dirX,
        dirY,
        frequencyHz: 28 + rpmIntensity * 20,
        durationSec: 0.17 + rpmIntensity * 0.09,
        fovKickDeg: 0.3 + rpmIntensity * 0.55,
      },
    };
  }

  // Crisp gate transition (neutral, stationary engage, good, or perfect shift)
  const isNeutral = toGear === 0;
  const gateScale = isNeutral ? 0.72 : 1.0;

  return {
    rpmIntensity,
    haptic: {
      weakMagnitude: clamp01((0.20 + rpmIntensity * 0.58) * gateScale),
      strongMagnitude: clamp01((0.12 + rpmIntensity * 0.62) * gateScale),
      durationMs: Math.round((30 + rpmIntensity * 46) * (isNeutral ? 0.82 : 1.0)),
      cue: isNeutral ? 'NEUTRAL GATE' : 'GEAR LOCK',
    },
    shake: {
      amplitude: clamp((0.16 + rpmIntensity * 0.72) * gateScale, 0, 1.0),
      dirX,
      dirY,
      frequencyHz: 24 + rpmIntensity * 22,
      durationSec: 0.13 + rpmIntensity * 0.10,
      fovKickDeg: (0.10 + rpmIntensity * 0.55) * gateScale,
    },
  };
}

export function createShiftShakeState(): ShiftShakeState {
  return {
    active: false,
    elapsedSec: 0,
    durationSec: 0.15,
    amplitude: 0,
    frequencyHz: 26,
    dirX: 0,
    dirY: 1,
    fovKickDeg: 0,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    currentFovKickDeg: 0,
  };
}

export function triggerShiftShake(
  state: ShiftShakeState,
  impulse: ShiftShakeImpulse
): void {
  state.active = true;
  state.elapsedSec = 0;
  state.durationSec = Math.max(0.08, impulse.durationSec);
  state.amplitude = Math.max(state.amplitude * 0.35, impulse.amplitude);
  state.frequencyHz = impulse.frequencyHz;
  state.dirX = impulse.dirX;
  state.dirY = impulse.dirY;
  state.fovKickDeg = impulse.fovKickDeg;
}

export function resetShiftShake(state: ShiftShakeState): void {
  state.active = false;
  state.elapsedSec = 0;
  state.amplitude = 0;
  state.offsetX = 0;
  state.offsetY = 0;
  state.offsetZ = 0;
  state.currentFovKickDeg = 0;
}

/**
 * Advances the damped spring/impulse screen-shake state by `dt` seconds.
 * Produces subtle millimeter-scale camera offsets that settle smoothly to zero.
 */
export function stepShiftShake(state: ShiftShakeState, rawDt: number): void {
  if (!state.active) {
    state.offsetX = 0;
    state.offsetY = 0;
    state.offsetZ = 0;
    state.currentFovKickDeg = 0;
    return;
  }

  const dt = clamp(rawDt, 0.0001, 0.05);
  state.elapsedSec += dt;

  if (state.elapsedSec >= state.durationSec || state.amplitude <= 0.0005) {
    resetShiftShake(state);
    return;
  }

  const t = state.elapsedSec;
  const progress = t / state.durationSec;
  const envelope = Math.exp(-13.5 * t) * (1 - progress);
  const omega = 2 * Math.PI * state.frequencyHz;

  // Subtle physical displacement (up to ~6.5mm at full redline impulse)
  const basePosMeters = 0.0062 * state.amplitude * envelope;
  const wavePrimary = Math.sin(omega * t);
  const waveSecondary = Math.cos(omega * 0.72 * t);

  state.offsetX = basePosMeters * 0.78 * (state.dirX * 0.55 + waveSecondary * 0.65);
  state.offsetY = basePosMeters * (state.dirY * 0.45 + wavePrimary * 0.85);
  state.offsetZ = basePosMeters * 0.42 * Math.sin(omega * 0.85 * t + 0.6);
  state.currentFovKickDeg = state.fovKickDeg * envelope;
}
