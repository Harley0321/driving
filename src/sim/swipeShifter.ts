import {GEAR_LABELS} from '../constants';
import {
  checkHGateSynchro,
  type HGateContext,
  type SynchroBlockReason,
} from './hGateShifter';
import type {Gear} from '../types';

export type SwipeDirection = 'up' | 'down';

export type SwipeFeedbackTone =
  | 'none'
  | 'up'
  | 'down'
  | 'neutral'
  | 'reverse'
  | 'blocked';

export interface SwipeShifterConfig {
  /** Minimum vertical displacement (px) required to trigger a gear shift */
  minDistancePx: number;
  /** Minimum ratio of |dy| / |dx| required to accept a vertical swipe */
  minAxisRatio: number;
  /** Horizontal drift threshold (px) before vertical threshold that disqualifies the swipe */
  maxLateralSlipPx: number;
  /** Minimum average vertical speed (px/s) so slow thumb resting does not trigger shifts */
  minVelocityPxPerSec: number;
  /** Maximum duration (ms) of a single intentional swipe stroke */
  maxGestureDurationMs: number;
  /** Minimum interval (ms) between consecutive shifts */
  cooldownMs: number;
}

export const DEFAULT_SWIPE_SHIFTER_CONFIG: SwipeShifterConfig = {
  minDistancePx: 26,
  minAxisRatio: 1.45,
  maxLateralSlipPx: 42,
  minVelocityPxPerSec: 60,
  maxGestureDurationMs: 850,
  cooldownMs: 140,
};

export interface SwipeShifterState {
  activePointerId: number | null;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTimeMs: number;
  triggeredThisGesture: boolean;
  rejectedThisGesture: boolean;
  lastShiftTimeMs: number;
  /** Normalized lever travel (-1 = full UP throw, 0 = rest center, +1 = full DOWN throw) */
  throwOffsetY: number;
  /** Visual preview during active swipe before threshold triggers (-1..1) */
  previewNormY: number;
  feedbackTone: SwipeFeedbackTone;
  feedbackTimerSec: number;
  synchroBlockedReason: SynchroBlockReason;
  rattlePhase: number;
}

export interface SwipeStepOutcome {
  outcome: 'none' | 'preview' | 'shift' | 'blocked' | 'rejected';
  direction?: SwipeDirection;
  targetGear?: Gear;
  blockReason?: SynchroBlockReason;
  previewNormY: number;
}

export interface QuickGearOutcome {
  allowed: boolean;
  targetGear: Gear;
  blockReason: SynchroBlockReason;
}

export interface SwipeStepLabels {
  upGear: Gear | null;
  downGear: Gear | null;
  upLabel: string | null;
  downLabel: string | null;
}

const ORDERED_GEARS: readonly Gear[] = [-1, 0, 1, 2, 3, 4, 5, 6] as const;

export function createSwipeShifterState(): SwipeShifterState {
  return {
    activePointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTimeMs: 0,
    triggeredThisGesture: false,
    rejectedThisGesture: false,
    lastShiftTimeMs: -1000,
    throwOffsetY: 0,
    previewNormY: 0,
    feedbackTone: 'none',
    feedbackTimerSec: 0,
    synchroBlockedReason: 'none',
    rattlePhase: 0,
  };
}

export function computeSwipeTargetGear(
  currentGear: Gear,
  direction: SwipeDirection
): Gear | null {
  const idx = ORDERED_GEARS.indexOf(currentGear);
  if (idx < 0) return direction === 'up' ? 1 : 0;
  if (direction === 'up') {
    return idx < ORDERED_GEARS.length - 1 ? ORDERED_GEARS[idx + 1] : null;
  }
  return idx > 0 ? ORDERED_GEARS[idx - 1] : null;
}

export function getSwipeStepLabels(currentGear: Gear): SwipeStepLabels {
  const upGear = computeSwipeTargetGear(currentGear, 'up');
  const downGear = computeSwipeTargetGear(currentGear, 'down');
  return {
    upGear,
    downGear,
    upLabel: upGear !== null ? GEAR_LABELS[upGear] : null,
    downLabel: downGear !== null ? GEAR_LABELS[downGear] : null,
  };
}

export function startSwipeGesture(
  state: SwipeShifterState,
  pointerId: number,
  x: number,
  y: number,
  nowMs: number
): void {
  state.activePointerId = pointerId;
  state.startX = x;
  state.startY = y;
  state.lastX = x;
  state.lastY = y;
  state.startTimeMs = nowMs;
  state.triggeredThisGesture = false;
  state.rejectedThisGesture = false;
  state.previewNormY = 0;
  state.synchroBlockedReason = 'none';
}

export function evaluateQuickGearSelect(
  state: SwipeShifterState,
  currentGear: Gear,
  targetGear: Gear,
  ctx: HGateContext
): QuickGearOutcome {
  if (targetGear === currentGear) {
    return {
      allowed: false,
      targetGear,
      blockReason: 'none',
    };
  }
  const blockReason = checkHGateSynchro(targetGear, ctx);
  if (blockReason !== 'none') {
    state.synchroBlockedReason = blockReason;
    state.feedbackTone = 'blocked';
    state.feedbackTimerSec = 0.85;
    state.throwOffsetY = targetGear === -1 ? 0.55 : -0.45;
    state.rattlePhase = 0.1;
    return {
      allowed: false,
      targetGear,
      blockReason,
    };
  }
  state.synchroBlockedReason = 'none';
  state.lastShiftTimeMs = ctx.nowMs;
  state.throwOffsetY = targetGear === -1 ? 0.85 : 0;
  state.feedbackTone =
    targetGear === 0 ? 'neutral' : targetGear === -1 ? 'reverse' : 'up';
  state.feedbackTimerSec = 0.36;
  return {
    allowed: true,
    targetGear,
    blockReason: 'none',
  };
}

export function updateSwipeGesture(
  state: SwipeShifterState,
  pointerId: number,
  x: number,
  y: number,
  nowMs: number,
  currentGear: Gear,
  ctx: HGateContext,
  config: SwipeShifterConfig = DEFAULT_SWIPE_SHIFTER_CONFIG
): SwipeStepOutcome {
  if (state.activePointerId === null || state.activePointerId !== pointerId) {
    return {outcome: 'none', previewNormY: 0};
  }

  state.lastX = x;
  state.lastY = y;

  if (state.triggeredThisGesture || state.rejectedThisGesture) {
    return {
      outcome: state.rejectedThisGesture ? 'rejected' : 'none',
      previewNormY: state.previewNormY,
    };
  }

  const dx = x - state.startX;
  const dy = y - state.startY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const elapsedMs = Math.max(1, nowMs - state.startTimeMs);

  // Guard against horizontal slips, diagonal drifts, or lateral gestures bleeding in
  if (
    absDx > config.maxLateralSlipPx &&
    absDy < config.minDistancePx
  ) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  if (absDx >= 18 && absDy < absDx * 0.95) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  if (elapsedMs > config.maxGestureDurationMs && absDy < config.minDistancePx) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  // Smooth preview deflection inside throw distance
  const rawNorm = Math.max(-1, Math.min(1, dy / config.minDistancePx));
  state.previewNormY = rawNorm * 0.65;
  state.throwOffsetY = state.previewNormY;

  if (absDy < config.minDistancePx) {
    return {outcome: 'preview', previewNormY: state.previewNormY};
  }

  // Require vertical-dominant swipe angle
  if (absDx > 0 && absDy / absDx < config.minAxisRatio) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  // Require intentional swipe speed & duration
  const velocityPxPerSec = (absDy / elapsedMs) * 1000;
  if (
    elapsedMs > config.maxGestureDurationMs ||
    velocityPxPerSec < config.minVelocityPxPerSec
  ) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  // Prevent double-firing within cooldown
  if (nowMs - state.lastShiftTimeMs < config.cooldownMs) {
    state.triggeredThisGesture = true;
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  const direction: SwipeDirection = dy < 0 ? 'up' : 'down';
  state.triggeredThisGesture = true;
  const targetGear = computeSwipeTargetGear(currentGear, direction);
  if (targetGear === null) {
    // At gear limit (6th or R): give tactile end-stop bump
    state.throwOffsetY = direction === 'up' ? -0.45 : 0.45;
    state.feedbackTone = 'none';
    state.feedbackTimerSec = 0.2;
    return {outcome: 'none', direction, previewNormY: state.throwOffsetY};
  }

  const blockReason = checkHGateSynchro(targetGear, ctx);
  if (blockReason !== 'none') {
    state.synchroBlockedReason = blockReason;
    state.feedbackTone = 'blocked';
    state.feedbackTimerSec = 0.85;
    state.throwOffsetY = direction === 'up' ? -0.48 : 0.48;
    state.rattlePhase = 0.1;
    state.lastShiftTimeMs = nowMs;
    return {
      outcome: 'blocked',
      direction,
      targetGear,
      blockReason,
      previewNormY: state.throwOffsetY,
    };
  }

  state.synchroBlockedReason = 'none';
  state.lastShiftTimeMs = nowMs;
  state.throwOffsetY = direction === 'up' ? -1.0 : 1.0;
  state.feedbackTone =
    targetGear === 0
      ? 'neutral'
      : targetGear === -1
        ? 'reverse'
        : direction === 'up'
          ? 'up'
          : 'down';
  state.feedbackTimerSec = 0.36;
  return {
    outcome: 'shift',
    direction,
    targetGear,
    previewNormY: state.throwOffsetY,
  };
}

export function endSwipeGesture(
  state: SwipeShifterState,
  pointerId: number
): void {
  if (state.activePointerId !== null && state.activePointerId !== pointerId) {
    return;
  }
  state.activePointerId = null;
  state.triggeredThisGesture = false;
  state.rejectedThisGesture = false;
  state.previewNormY = 0;
}

export function stepSwipeShifterSpring(
  state: SwipeShifterState,
  rawDt: number
): void {
  const dt = Math.max(0.0001, Math.min(0.05, rawDt));

  if (state.feedbackTimerSec > 0) {
    state.feedbackTimerSec = Math.max(0, state.feedbackTimerSec - dt);
    if (state.feedbackTimerSec === 0) {
      state.feedbackTone = 'none';
      state.synchroBlockedReason = 'none';
      state.rattlePhase = 0;
    }
  }

  if (state.synchroBlockedReason !== 'none' && state.feedbackTimerSec > 0.45) {
    state.rattlePhase += dt * 52;
  } else {
    state.rattlePhase = 0;
  }

  if (state.activePointerId === null || state.triggeredThisGesture || state.rejectedThisGesture) {
    const blend = Math.min(1, dt * 16);
    state.throwOffsetY += (0 - state.throwOffsetY) * blend;
    if (Math.abs(state.throwOffsetY) < 0.005) {
      state.throwOffsetY = 0;
    }
  }
}
