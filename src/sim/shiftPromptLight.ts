import {DEFAULT_CAR, GEAR_LABELS} from '../constants';
import type {CarPreset, DrivetrainState, Gear} from '../types';
import {clamp, clamp01} from './drivetrain';
import {getMaxForwardGear} from './shifterLayouts';

export type ShiftPromptPhase =
  | 'off'
  | 'stall'
  | 'neutral'
  | 'reverse'
  | 'build'
  | 'approach'
  | 'optimal_up'
  | 'redline'
  | 'downshift';

export type ShiftPromptTone = 'idle' | 'good' | 'warn' | 'optimal' | 'danger';

export interface ShiftPromptEvaluation {
  phase: ShiftPromptPhase;
  /** Number of progressive shift LEDs illuminated (0..8) */
  litCount: number;
  /** Calibrated upshift RPM target for the active vehicle and drive mode */
  optimalShiftRpm: number;
  /** Suggested target gear when a shift or launch gear is recommended */
  targetGear: Gear | null;
  /** Concise status label displayed next to the shift-light beacon */
  label: string;
  tone: ShiftPromptTone;
  /** Whether the shift prompt beacon should pulse visually */
  pulse: boolean;
}

export const SHIFT_LED_COUNT = 8;

const MODE_SHIFT_FRACTION: Record<DrivetrainState['driveMode'], number> = {
  comfort: 0.50,
  sport: 0.72,
  track: 0.86,
};

/**
 * Computes the calibrated upshift RPM target for the given car and drive mode.
 */
export function computeOptimalShiftRpm(
  car: Pick<CarPreset, 'idleRpm' | 'optimalRpmHigh' | 'redlineRpm'>,
  driveMode: DrivetrainState['driveMode']
): number {
  const span = Math.max(1200, car.redlineRpm - car.idleRpm);
  const frac = MODE_SHIFT_FRACTION[driveMode] ?? MODE_SHIFT_FRACTION.sport;
  const raw = car.idleRpm + span * frac;
  const minRpm = Math.max(car.idleRpm + 800, car.optimalRpmHigh * 0.9);
  const maxRpm = Math.max(minRpm, car.redlineRpm - 450);
  return Math.round(clamp(raw, minRpm, maxRpm));
}

function resolveMaxForwardGear(
  car: Partial<Pick<CarPreset, 'id' | 'gearRatios'>>
): number {
  if (car.gearRatios) {
    let maxGear = 0;
    for (const [gearKey, ratio] of Object.entries(car.gearRatios)) {
      const g = Number(gearKey);
      if (Number.isInteger(g) && g > 0 && typeof ratio === 'number' && ratio > 0) {
        if (g > maxGear) maxGear = g;
      }
    }
    if (maxGear >= 1) return maxGear;
  }
  if (car.id) {
    return getMaxForwardGear(car.id);
  }
  return 6;
}

/**
 * Evaluates the center-console shift-light array and prompt beacon state
 * so players can anticipate and hit optimal upshift/downshift points cleanly.
 */
export function evaluateShiftPromptLight(
  state: Pick<
    DrivetrainState,
    | 'engineRunning'
    | 'stalled'
    | 'rpm'
    | 'gear'
    | 'speedKmh'
    | 'shiftSuggestion'
    | 'recommendedGear'
    | 'driveMode'
    | 'isLugging'
    | 'targetSyncRpm'
  >,
  car: Pick<
    CarPreset,
    'idleRpm' | 'optimalRpmLow' | 'optimalRpmHigh' | 'redlineRpm' | 'maxRpm'
  > &
    Partial<Pick<CarPreset, 'id' | 'gearRatios'>> = DEFAULT_CAR
): ShiftPromptEvaluation {
  const optimalShiftRpm = computeOptimalShiftRpm(car, state.driveMode);
  const maxGear = resolveMaxForwardGear(car);

  if (state.stalled) {
    return {
      phase: 'stall',
      litCount: 0,
      optimalShiftRpm,
      targetGear: null,
      label: 'STALL · IGN',
      tone: 'danger',
      pulse: true,
    };
  }

  if (!state.engineRunning) {
    return {
      phase: 'off',
      litCount: 0,
      optimalShiftRpm,
      targetGear: null,
      label: 'ENGINE OFF',
      tone: 'idle',
      pulse: false,
    };
  }

  if (state.gear === 0) {
    const targetGear: Gear = state.speedKmh < 3 ? 1 : state.recommendedGear;
    const blipStart = car.idleRpm + 250;
    const revProgress = clamp01(
      (state.rpm - blipStart) / Math.max(800, optimalShiftRpm - blipStart)
    );
    return {
      phase: 'neutral',
      litCount: Math.round(revProgress * 6),
      optimalShiftRpm,
      targetGear,
      label: `SELECT ${GEAR_LABELS[targetGear]}`,
      tone: 'idle',
      pulse: false,
    };
  }

  if (state.gear === -1) {
    const start = car.idleRpm + 200;
    const revProgress = clamp01(
      (state.rpm - start) / Math.max(800, car.redlineRpm - car.idleRpm)
    );
    return {
      phase: 'reverse',
      litCount: Math.round(revProgress * 5),
      optimalShiftRpm,
      targetGear: -1,
      label: 'REVERSE',
      tone: 'idle',
      pulse: false,
    };
  }

  // Forward gears (1..maxGear)
  const redlineThreshold = car.redlineRpm - 300;
  if (state.rpm >= redlineThreshold || state.targetSyncRpm >= car.redlineRpm) {
    const nextGear = state.gear < maxGear ? ((state.gear + 1) as Gear) : null;
    return {
      phase: 'redline',
      litCount: SHIFT_LED_COUNT,
      optimalShiftRpm,
      targetGear: nextGear,
      label: nextGear ? `REDLINE ▲${GEAR_LABELS[nextGear]}` : 'REDLINE',
      tone: 'danger',
      pulse: true,
    };
  }

  if (
    state.gear < maxGear &&
    (state.rpm >= optimalShiftRpm || state.shiftSuggestion === 'up')
  ) {
    const nextGear: Gear =
      state.shiftSuggestion === 'up' && state.recommendedGear > state.gear
        ? state.recommendedGear
        : ((state.gear + 1) as Gear);
    return {
      phase: 'optimal_up',
      litCount: SHIFT_LED_COUNT,
      optimalShiftRpm,
      targetGear: nextGear,
      label: `SHIFT ▲${GEAR_LABELS[nextGear]}`,
      tone: 'optimal',
      pulse: true,
    };
  }

  if (
    state.gear >= 2 &&
    (state.shiftSuggestion === 'down' || state.isLugging)
  ) {
    const downGear: Gear =
      state.recommendedGear >= 1 && state.recommendedGear < state.gear
        ? state.recommendedGear
        : ((state.gear - 1) as Gear);
    return {
      phase: 'downshift',
      litCount: 2,
      optimalShiftRpm,
      targetGear: downGear,
      label: `DOWN ▼${GEAR_LABELS[downGear]}`,
      tone: 'warn',
      pulse: true,
    };
  }

  const startRpm = car.idleRpm + 250;
  if (state.gear >= maxGear) {
    const topProgress = clamp01(
      (state.rpm - startRpm) / Math.max(600, redlineThreshold - startRpm)
    );
    const litCount =
      topProgress <= 0.04
        ? 0
        : Math.min(SHIFT_LED_COUNT - 1, Math.max(1, Math.ceil(topProgress * 7)));
    const approachingRedline = topProgress >= 0.8;
    return {
      phase: approachingRedline ? 'approach' : 'build',
      litCount,
      optimalShiftRpm,
      targetGear: null,
      label: approachingRedline ? 'NEAR REDLINE' : 'TOP GEAR',
      tone: approachingRedline ? 'warn' : 'good',
      pulse: false,
    };
  }

  const progress = clamp01(
    (state.rpm - startRpm) / Math.max(600, optimalShiftRpm - startRpm)
  );
  const litCount =
    progress <= 0.04
      ? 0
      : Math.min(SHIFT_LED_COUNT - 1, Math.max(1, Math.ceil(progress * 7)));
  const approaching = progress >= 0.72;

  return {
    phase: approaching ? 'approach' : 'build',
    litCount,
    optimalShiftRpm,
    targetGear: (state.gear + 1) as Gear,
    label: approaching
      ? 'SHIFT SOON'
      : litCount === 0
        ? 'IN GEAR'
        : 'RPM BUILD',
    tone: approaching ? 'warn' : 'good',
    pulse: false,
  };
}
