import type {CarPreset, DrivetrainState, Gear} from '../types';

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

export interface GearEngagementPulseEvaluation {
  active: boolean;
  shouldTrigger: boolean;
  variant: 'a' | 'b' | null;
}

export interface GearIndicatorAlertTracker {
  pulseKind: 'grind' | 'rough' | 'stalled' | null;
  pulseExpiresAtMs: number;
  pulseSeq: number;
  prevStalled: boolean;
  prevGear: Gear;
  engagePulseSeq: number;
  engagePulseExpiresAtMs: number;
}

export function createGearIndicatorAlertTracker(): GearIndicatorAlertTracker {
  return {
    pulseKind: null,
    pulseExpiresAtMs: 0,
    pulseSeq: 0,
    prevStalled: false,
    prevGear: 0,
    engagePulseSeq: 0,
    engagePulseExpiresAtMs: 0,
  };
}

export function resetGearIndicatorAlertTracker(
  tracker: GearIndicatorAlertTracker
): void {
  tracker.pulseKind = null;
  tracker.pulseExpiresAtMs = 0;
  tracker.prevStalled = false;
  tracker.prevGear = 0;
  tracker.engagePulseExpiresAtMs = 0;
}

const TRANSIENT_PULSE_MS = 420;
const ENGAGEMENT_PULSE_MS = 260;

/**
 * Tracks discrete gear changes and returns an alternating 'a' | 'b' pulse
 * token so CSS keyframe animations reliably replay on consecutive shifts.
 */
export function evaluateGearEngagementPulse(
  gear: Gear,
  tracker: GearIndicatorAlertTracker,
  nowMs: number
): GearEngagementPulseEvaluation {
  let shouldTrigger = false;
  if (gear !== tracker.prevGear) {
    tracker.prevGear = gear;
    tracker.engagePulseSeq += 1;
    tracker.engagePulseExpiresAtMs = nowMs + ENGAGEMENT_PULSE_MS;
    shouldTrigger = true;
  }

  if (tracker.engagePulseSeq > 0 && nowMs < tracker.engagePulseExpiresAtMs) {
    return {
      active: true,
      shouldTrigger,
      variant: tracker.engagePulseSeq % 2 === 0 ? 'a' : 'b',
    };
  }

  return {
    active: false,
    shouldTrigger: false,
    variant: null,
  };
}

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
