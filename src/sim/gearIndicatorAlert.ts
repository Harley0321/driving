import type {CarPreset, DrivetrainState} from '../types';

export type GearAlertKind =
  | 'none'
  | 'lug'
  | 'redline'
  | 'stalled'
  | 'rough'
  | 'grind';

export interface GearAlertEvaluation {
  /** Active visual alert kind for the HUD gear indicator */
  alertKind: GearAlertKind;
  /** True when a discrete error pulse should trigger/restart */
  shouldTriggerPulse: boolean;
  /** Visual severity tone for styling */
  tone: 'none' | 'warn' | 'danger';
}

export interface GearIndicatorAlertTracker {
  pulseKind: 'grind' | 'rough' | 'stalled' | null;
  pulseExpiresAtMs: number;
  pulseSeq: number;
  prevStalled: boolean;
}

export function createGearIndicatorAlertTracker(): GearIndicatorAlertTracker {
  return {
    pulseKind: null,
    pulseExpiresAtMs: 0,
    pulseSeq: 0,
    prevStalled: false,
  };
}

export function resetGearIndicatorAlertTracker(
  tracker: GearIndicatorAlertTracker
): void {
  tracker.pulseKind = null;
  tracker.pulseExpiresAtMs = 0;
  tracker.prevStalled = false;
}

const TRANSIENT_PULSE_MS = 420;

/**
 * Evaluates whether the HUD gear indicator should display a subtle shake
 * animation due to incorrect gear engagement (grind / rough shift / stall)
 * or operating outside safe RPM bounds (redline over-rev or low-RPM lugging).
 */
export function evaluateGearIndicatorAlert(
  state: DrivetrainState,
  car: Pick<CarPreset, 'idleRpm' | 'stallRpm' | 'redlineRpm'>,
  tracker: GearIndicatorAlertTracker,
  nowMs: number
): GearAlertEvaluation {
  let shouldTriggerPulse = false;

  if (state.lastShiftQuality === 'grind') {
    tracker.pulseKind = 'grind';
    tracker.pulseExpiresAtMs = nowMs + TRANSIENT_PULSE_MS;
    tracker.pulseSeq += 1;
    shouldTriggerPulse = true;
  } else if (state.lastShiftQuality === 'rough') {
    tracker.pulseKind = 'rough';
    tracker.pulseExpiresAtMs = nowMs + TRANSIENT_PULSE_MS;
    tracker.pulseSeq += 1;
    shouldTriggerPulse = true;
  } else if (state.stalled && !tracker.prevStalled) {
    tracker.pulseKind = 'stalled';
    tracker.pulseExpiresAtMs = nowMs + TRANSIENT_PULSE_MS;
    tracker.pulseSeq += 1;
    shouldTriggerPulse = true;
  }
  tracker.prevStalled = state.stalled;

  // Active transient mis-shift pulse takes visual precedence while active
  if (tracker.pulseKind && nowMs < tracker.pulseExpiresAtMs) {
    return {
      alertKind: tracker.pulseKind,
      shouldTriggerPulse,
      tone: tracker.pulseKind === 'rough' ? 'warn' : 'danger',
    };
  }
  tracker.pulseKind = null;

  if (state.stalled) {
    return {
      alertKind: 'stalled',
      shouldTriggerPulse: false,
      tone: 'danger',
    };
  }

  if (!state.engineRunning || state.gear === 0) {
    return {
      alertKind: 'none',
      shouldTriggerPulse: false,
      tone: 'none',
    };
  }

  // Over-rev / redline zone while engaged in gear
  if (
    state.rpm >= car.redlineRpm - 300 ||
    state.targetSyncRpm >= car.redlineRpm
  ) {
    return {
      alertKind: 'redline',
      shouldTriggerPulse: false,
      tone: 'danger',
    };
  }

  // Under-rev / lugging / near-stall while clutch is engaged in gear
  const clutchEngaged = state.clutchEngagement > 0.55;
  const nearStallFloor = Math.max(car.stallRpm + 200, car.idleRpm * 0.88);
  const luggingInHighGear =
    state.gear >= 2 &&
    clutchEngaged &&
    state.shiftSuggestion === 'down' &&
    state.rpm < car.idleRpm + 250;

  if (
    state.isLugging ||
    (clutchEngaged && state.rpm < nearStallFloor) ||
    luggingInHighGear
  ) {
    return {
      alertKind: 'lug',
      shouldTriggerPulse: false,
      tone: 'warn',
    };
  }

  return {
    alertKind: 'none',
    shouldTriggerPulse: false,
    tone: 'none',
  };
}
