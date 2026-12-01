import {GEAR_LABELS} from '../constants';
import {
  checkHGateSynchro,
  type HGateContext,
  type SynchroBlockReason,
} from './hGateShifter';
import {getMaxForwardGear} from './shifterLayouts';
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
  /** Minimum displacement (px) required for a brisk flick-on-release commit */
  flickMinDistancePx: number;
  /** Minimum recent vertical velocity (px/s) for a brisk flick-on-release commit */
  flickMinVelocityPxPerSec: number;
  /** Minimum ratio of |dy| / |dx| required to accept a vertical swipe */
  minAxisRatio: number;
  /** Horizontal drift threshold (px) before vertical threshold that disqualifies the swipe */
  maxLateralSlipPx: number;
  /** Minimum active-stroke vertical speed (px/s) before full-throw fallback */
  minVelocityPxPerSec: number;
  /** Maximum duration (ms) of an active swipe stroke after leaving deadzone */
  maxGestureDurationMs: number;
  /** Minimum interval (ms) between consecutive shifts */
  cooldownMs: number;
}

export const DEFAULT_SWIPE_SHIFTER_CONFIG: SwipeShifterConfig = {
  minDistancePx: 22,
  flickMinDistancePx: 14,
  flickMinVelocityPxPerSec: 95,
  minAxisRatio: 1.1,
  maxLateralSlipPx: 52,
  minVelocityPxPerSec: 25,
  maxGestureDurationMs: 1200,
  cooldownMs: 55,
};

export interface SwipeShifterState {
  activePointerId: number | null;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTimeMs: number;
  strokeStartTimeMs: number;
  lastSampleTimeMs: number;
  recentVelocityY: number;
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
  /** Direction held against synchro clutch stop for instant latch if clutch finishes pressing */
  pendingClutchRetryDir: SwipeDirection | null;
  pendingClutchRetryAtMs: number;
}

export interface SwipeStepOutcome {
  outcome: 'none' | 'preview' | 'shift' | 'blocked' | 'rejected';
  direction?: SwipeDirection;
  targetGear?: Gear;
  blockReason?: SynchroBlockReason;
  previewNormY: number;
}

export interface SwipeReleaseInput {
  x: number;
  y: number;
  nowMs: number;
  currentGear: Gear;
  ctx: HGateContext;
  config?: SwipeShifterConfig;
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

const ORDERED_GEARS: readonly Gear[] = [-1, 0, 1, 2, 3, 4, 5, 6, 7] as const;
const REST_DEADZONE_PX = 5;
const CLUTCH_RETRY_WINDOW_MS = 500;

export function createSwipeShifterState(): SwipeShifterState {
  return {
    activePointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTimeMs: 0,
    strokeStartTimeMs: 0,
    lastSampleTimeMs: 0,
    recentVelocityY: 0,
    triggeredThisGesture: false,
    rejectedThisGesture: false,
    lastShiftTimeMs: -1000,
    throwOffsetY: 0,
    previewNormY: 0,
    feedbackTone: 'none',
    feedbackTimerSec: 0,
    synchroBlockedReason: 'none',
    rattlePhase: 0,
    pendingClutchRetryDir: null,
    pendingClutchRetryAtMs: 0,
  };
}

export function computeSwipeTargetGear(
  currentGear: Gear,
  direction: SwipeDirection,
  maxForwardGear: 5 | 6 | 7 = 6
): Gear | null {
  const idx = ORDERED_GEARS.indexOf(currentGear);
  if (idx < 0) return direction === 'up' ? 1 : 0;
  if (direction === 'up') {
    const next = idx < ORDERED_GEARS.length - 1 ? ORDERED_GEARS[idx + 1] : null;
    return next !== null && next <= maxForwardGear ? next : null;
  }
  return idx > 0 ? ORDERED_GEARS[idx - 1] : null;
}

export function getSwipeStepLabels(
  currentGear: Gear,
  maxForwardGear: 5 | 6 | 7 = 6
): SwipeStepLabels {
  const upGear = computeSwipeTargetGear(currentGear, 'up', maxForwardGear);
  const downGear = computeSwipeTargetGear(currentGear, 'down', maxForwardGear);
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
  state.strokeStartTimeMs = nowMs;
  state.lastSampleTimeMs = nowMs;
  state.recentVelocityY = 0;
  state.triggeredThisGesture = false;
  state.rejectedThisGesture = false;
  state.previewNormY = 0;
  state.synchroBlockedReason = 'none';
  state.pendingClutchRetryDir = null;
  state.pendingClutchRetryAtMs = 0;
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

function commitSwipeDirection(
  state: SwipeShifterState,
  direction: SwipeDirection,
  nowMs: number,
  currentGear: Gear,
  ctx: HGateContext,
  config: SwipeShifterConfig
): SwipeStepOutcome {
  // Prevent involuntary bounce double-firing within cooldown
  if (nowMs - state.lastShiftTimeMs < config.cooldownMs) {
    state.triggeredThisGesture = true;
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  state.triggeredThisGesture = true;
  const maxGear = ctx.car ? getMaxForwardGear(ctx.car) : 6;
  const targetGear = computeSwipeTargetGear(currentGear, direction, maxGear);
  if (targetGear === null) {
    // At gear limit (6th or R): give tactile end-stop bump
    state.throwOffsetY = direction === 'up' ? -0.48 : 0.48;
    state.previewNormY = state.throwOffsetY;
    state.feedbackTone = 'none';
    state.feedbackTimerSec = 0.2;
    state.pendingClutchRetryDir = null;
    return {outcome: 'none', direction, previewNormY: state.throwOffsetY};
  }

  const blockReason = checkHGateSynchro(targetGear, ctx);
  if (blockReason !== 'none') {
    state.synchroBlockedReason = blockReason;
    state.feedbackTone = 'blocked';
    state.feedbackTimerSec = 0.85;
    state.throwOffsetY = direction === 'up' ? -0.48 : 0.48;
    state.previewNormY = state.throwOffsetY;
    state.rattlePhase = 0.1;
    state.lastShiftTimeMs = nowMs;
    if (blockReason === 'clutch') {
      state.pendingClutchRetryDir = direction;
      state.pendingClutchRetryAtMs = nowMs;
    } else {
      state.pendingClutchRetryDir = null;
    }
    return {
      outcome: 'blocked',
      direction,
      targetGear,
      blockReason,
      previewNormY: state.throwOffsetY,
    };
  }

  state.synchroBlockedReason = 'none';
  state.pendingClutchRetryDir = null;
  state.lastShiftTimeMs = nowMs;
  state.throwOffsetY = direction === 'up' ? -1.0 : 1.0;
  state.previewNormY = state.throwOffsetY;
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

export function tryCompletePendingSwipeShift(
  state: SwipeShifterState,
  nowMs: number,
  currentGear: Gear,
  ctx: HGateContext,
  config: SwipeShifterConfig = DEFAULT_SWIPE_SHIFTER_CONFIG
): SwipeStepOutcome {
  if (
    state.activePointerId === null ||
    state.pendingClutchRetryDir === null ||
    nowMs - state.pendingClutchRetryAtMs > CLUTCH_RETRY_WINDOW_MS
  ) {
    if (
      state.pendingClutchRetryDir !== null &&
      nowMs - state.pendingClutchRetryAtMs > CLUTCH_RETRY_WINDOW_MS
    ) {
      state.pendingClutchRetryDir = null;
    }
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  const absDy = Math.abs(state.lastY - state.startY);
  if (absDy < config.minDistancePx * 0.72) {
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  const dir = state.pendingClutchRetryDir;
  const maxGear = ctx.car ? getMaxForwardGear(ctx.car) : 6;
  const targetGear = computeSwipeTargetGear(currentGear, dir, maxGear);
  if (targetGear === null) {
    state.pendingClutchRetryDir = null;
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  if (checkHGateSynchro(targetGear, ctx) !== 'none') {
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  state.pendingClutchRetryDir = null;
  state.synchroBlockedReason = 'none';
  state.rattlePhase = 0;
  state.lastShiftTimeMs = nowMs;
  state.throwOffsetY = dir === 'up' ? -1.0 : 1.0;
  state.previewNormY = state.throwOffsetY;
  state.feedbackTone =
    targetGear === 0
      ? 'neutral'
      : targetGear === -1
        ? 'reverse'
        : dir === 'up'
          ? 'up'
          : 'down';
  state.feedbackTimerSec = 0.36;
  return {
    outcome: 'shift',
    direction: dir,
    targetGear,
    previewNormY: state.throwOffsetY,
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

  const prevY = state.lastY;
  const stepDtMs = Math.max(1, nowMs - state.lastSampleTimeMs);
  const instVy = ((y - prevY) / stepDtMs) * 1000;
  if (y !== prevY || stepDtMs > 80) {
    state.recentVelocityY =
      state.lastSampleTimeMs === state.startTimeMs
        ? instVy
        : state.recentVelocityY * 0.4 + instVy * 0.6;
    state.lastSampleTimeMs = nowMs;
  }
  state.lastX = x;
  state.lastY = y;

  if (state.triggeredThisGesture) {
    const retry = tryCompletePendingSwipeShift(state, nowMs, currentGear, ctx, config);
    if (retry.outcome === 'shift') return retry;
    return {outcome: 'none', previewNormY: state.previewNormY};
  }

  if (state.rejectedThisGesture) {
    return {outcome: 'rejected', previewNormY: state.previewNormY};
  }

  const dx = x - state.startX;
  const dy = y - state.startY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  // Allow resting thumb on the knob before throwing the lever without timing out
  if (absDy < REST_DEADZONE_PX && absDx < REST_DEADZONE_PX) {
    state.strokeStartTimeMs = nowMs;
  }
  const strokeElapsedMs = Math.max(1, nowMs - state.strokeStartTimeMs);

  // Reject genuine horizontal/sideways gestures (e.g. steering bleed), while allowing natural thumb arcs
  if (absDx > config.maxLateralSlipPx && absDy < config.minDistancePx * 0.75) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  if (absDx >= 28 && absDy < absDx * 0.65) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  if (strokeElapsedMs > config.maxGestureDurationMs && absDy < config.minDistancePx) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  // Responsive 1:1 lever tracking into gate approach
  const rawNorm = Math.max(-1, Math.min(1, dy / config.minDistancePx));
  state.previewNormY = rawNorm * 0.84;
  state.throwOffsetY = state.previewNormY;

  if (absDy < config.minDistancePx) {
    return {outcome: 'preview', previewNormY: state.previewNormY};
  }

  // Require vertical-dominant swipe angle (accommodating curved thumb sweeps)
  if (absDx > 0 && absDy / absDx < config.minAxisRatio) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  // Require intentional active stroke speed unless user deliberately pushed past full throw
  const strokeVelocityPxPerSec = (absDy / strokeElapsedMs) * 1000;
  const recentSpeed = Math.abs(state.recentVelocityY);
  const effectiveSpeed = Math.max(strokeVelocityPxPerSec, recentSpeed);
  const fullDeliberateThrow = absDy >= config.minDistancePx * 1.15;
  if (
    !fullDeliberateThrow &&
    (strokeElapsedMs > config.maxGestureDurationMs ||
      effectiveSpeed < config.minVelocityPxPerSec)
  ) {
    state.rejectedThisGesture = true;
    state.previewNormY = 0;
    return {outcome: 'rejected', previewNormY: 0};
  }

  const direction: SwipeDirection = dy < 0 ? 'up' : 'down';
  return commitSwipeDirection(state, direction, nowMs, currentGear, ctx, config);
}

export function endSwipeGesture(
  state: SwipeShifterState,
  pointerId: number,
  release?: SwipeReleaseInput
): SwipeStepOutcome {
  if (state.activePointerId !== null && state.activePointerId !== pointerId) {
    return {outcome: 'none', previewNormY: 0};
  }

  let finalOutcome: SwipeStepOutcome = {outcome: 'none', previewNormY: 0};

  if (release && !state.triggeredThisGesture && !state.rejectedThisGesture) {
    const config = release.config ?? DEFAULT_SWIPE_SHIFTER_CONFIG;
    const prevRecentVy = state.recentVelocityY;
    const stepOutcome = updateSwipeGesture(
      state,
      pointerId,
      release.x,
      release.y,
      release.nowMs,
      release.currentGear,
      release.ctx,
      config
    );
    if (stepOutcome.outcome === 'shift' || stepOutcome.outcome === 'blocked') {
      finalOutcome = stepOutcome;
    } else if (stepOutcome.outcome === 'preview') {
      const dx = release.x - state.startX;
      const dy = release.y - state.startY;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const totalElapsedMs = Math.max(1, release.nowMs - state.strokeStartTimeMs);
      const avgVelocity = (absDy / totalElapsedMs) * 1000;
      const effectiveRecentVy =
        Math.abs(state.recentVelocityY) >= Math.abs(prevRecentVy)
          ? state.recentVelocityY
          : prevRecentVy;
      const flickSpeed = Math.max(avgVelocity, Math.abs(effectiveRecentVy));
      const axisOk = absDx === 0 || absDy / absDx >= config.minAxisRatio;
      const dirAligned =
        dy !== 0 &&
        (effectiveRecentVy === 0 || Math.sign(effectiveRecentVy) === Math.sign(dy));
      const isBriskFlick =
        absDy >= config.flickMinDistancePx && flickSpeed >= config.flickMinVelocityPxPerSec;
      const isShortDeliberatePull = absDy >= config.minDistancePx * 0.8;

      if ((isBriskFlick || isShortDeliberatePull) && axisOk && dirAligned) {
        const direction: SwipeDirection = dy < 0 ? 'up' : 'down';
        finalOutcome = commitSwipeDirection(
          state,
          direction,
          release.nowMs,
          release.currentGear,
          release.ctx,
          config
        );
      }
    }
  }

  state.activePointerId = null;
  state.triggeredThisGesture = false;
  state.rejectedThisGesture = false;
  state.previewNormY = 0;
  state.pendingClutchRetryDir = null;
  return finalOutcome;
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

  if (state.activePointerId === null || state.rejectedThisGesture) {
    // Return smoothly to center rest after finger release or gesture rejection
    const blend = Math.min(1, dt * 16);
    state.throwOffsetY += (0 - state.throwOffsetY) * blend;
    if (Math.abs(state.throwOffsetY) < 0.005) {
      state.throwOffsetY = 0;
    }
  } else if (state.triggeredThisGesture) {
    // While finger remains pressed after latching, settle gently into the engaged gate stop
    const heldTarget = Math.sign(state.throwOffsetY) * 0.78;
    const blend = Math.min(1, dt * 14);
    state.throwOffsetY += (heldTarget - state.throwOffsetY) * blend;
  }
}
