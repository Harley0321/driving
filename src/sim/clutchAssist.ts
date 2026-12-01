import type {Gear} from '../types';

export interface ClutchAssistTracker {
  /** Current auto-actuated clutch depression [0..1] */
  assistedClutch: number;
  /** Countdown seconds holding full clutch during shift engagement */
  shiftHoldTimerSec: number;
  /** Last gear observed by the tracker */
  lastObservedGear: Gear;
  /** Last target gear requested via H-gate or buttons */
  lastRequestedGear: Gear;
}

export interface ClutchAssistContext {
  enabled: boolean;
  engineRunning: boolean;
  currentGear: Gear;
  requestedGear: Gear;
  speedKmh: number;
  rpm: number;
  idleRpm: number;
  throttle: number;
  brake: number;
  /** True while player is actively dragging/swiping the H-pattern shifter */
  isShifterDragging: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function createClutchAssistTracker(
  initialGear: Gear = 0
): ClutchAssistTracker {
  return {
    assistedClutch: 0,
    shiftHoldTimerSec: 0,
    lastObservedGear: initialGear,
    lastRequestedGear: initialGear,
  };
}

export function resetClutchAssistTracker(
  tracker: ClutchAssistTracker,
  gear: Gear = 0
): void {
  tracker.assistedClutch = 0;
  tracker.shiftHoldTimerSec = 0;
  tracker.lastObservedGear = gear;
  tracker.lastRequestedGear = gear;
}

/**
 * Pure optional Clutch-Assist actuator:
 * - Holds clutch cleanly during H-gate drags and gear shifts (both button/key & H-pattern)
 * - Releases smoothly through the friction bite point when launching from a stop
 * - Prevents low-RPM stalls when braking or coasting slowly in gear
 * - Immediately yields 0 when `enabled === false` so manual mode remains 100% pure
 */
export function stepClutchAssist(
  tracker: ClutchAssistTracker,
  ctx: ClutchAssistContext,
  rawDt: number
): number {
  const dt = Math.max(0.0001, Math.min(0.05, rawDt));

  if (!ctx.enabled) {
    tracker.assistedClutch = 0;
    tracker.shiftHoldTimerSec = 0;
    tracker.lastObservedGear = ctx.currentGear;
    tracker.lastRequestedGear = ctx.requestedGear;
    return 0;
  }

  // Trigger a clean shift-hold pulse whenever gear changes or a new gear is requested
  if (
    ctx.requestedGear !== ctx.currentGear ||
    ctx.currentGear !== tracker.lastObservedGear ||
    ctx.requestedGear !== tracker.lastRequestedGear
  ) {
    if (ctx.requestedGear !== 0 || ctx.currentGear !== 0) {
      tracker.shiftHoldTimerSec = Math.max(tracker.shiftHoldTimerSec, 0.16);
    }
  }
  tracker.lastObservedGear = ctx.currentGear;
  tracker.lastRequestedGear = ctx.requestedGear;

  if (tracker.shiftHoldTimerSec > 0) {
    tracker.shiftHoldTimerSec = Math.max(0, tracker.shiftHoldTimerSec - dt);
  }

  let targetClutch = 0;

  if (ctx.isShifterDragging || tracker.shiftHoldTimerSec > 0 || ctx.requestedGear !== ctx.currentGear) {
    // Full clutch while manipulating H-gate or during synchro engagement window
    targetClutch = 1.0;
  } else if (!ctx.engineRunning && ctx.currentGear !== 0) {
    // Keep clutch depressed if cranking starter in gear
    targetClutch = 0.85;
  } else if (ctx.currentGear !== 0) {
    const t = clamp01(ctx.throttle);
    const b = clamp01(ctx.brake);

    // Anti-stall & standstill bite feathering at low speeds
    if (ctx.speedKmh < 16) {
      if (b > 0.25 && ctx.speedKmh < 10) {
        // Braking to a stop in gear: push clutch in so car stops smoothly without stalling
        targetClutch = 0.92;
      } else if (t < 0.06 && ctx.speedKmh < 6) {
        // Idle waiting at standstill in gear: hold just at light bite/disengaged threshold
        targetClutch = 0.72;
      } else {
        // Launching from a stop: feather smoothly from bite (~0.56) toward locked (0) as speed & throttle rise
        const speedAlpha = clamp01(ctx.speedKmh / 14);
        const launchRelease = clamp01(t * 0.7 + speedAlpha * 0.65);
        targetClutch = 0.56 * (1 - launchRelease);
      }
    }

    // Low-RPM anti-stall safeguard at any speed
    if (ctx.engineRunning && ctx.rpm < ctx.idleRpm + 160 && t < 0.18) {
      targetClutch = Math.max(targetClutch, 0.86);
    }
  }

  // Asymmetric actuation rate: instant synchro open on active shift request, progressive bite release
  if (ctx.requestedGear !== ctx.currentGear) {
    tracker.assistedClutch = Math.max(tracker.assistedClutch, 0.94);
  }
  const rate = targetClutch > tracker.assistedClutch ? (ctx.isShifterDragging ? 38 : 24) : 5.2;
  const blend = Math.min(1, dt * rate);
  tracker.assistedClutch = clamp01(
    tracker.assistedClutch + (targetClutch - tracker.assistedClutch) * blend
  );
  if (ctx.requestedGear !== ctx.currentGear) {
    tracker.assistedClutch = Math.max(tracker.assistedClutch, 0.94);
  }
  return tracker.assistedClutch;
}
