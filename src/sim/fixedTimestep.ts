export interface FixedTimestepAdvance {
  /** Number of fixed simulation updates to execute this render frame. */
  steps: number;
  /** Fraction between the previous and current simulation states for rendering. */
  alpha: number;
  /** Time intentionally discarded to prevent an unbounded catch-up spiral. */
  droppedTimeSeconds: number;
}

/**
 * Accumulates variable render-frame time into deterministic fixed simulation steps.
 * Excessive backlog is discarded after maxSubSteps so a slow frame cannot trigger
 * an ever-growing "spiral of death" on mobile hardware.
 */
export class FixedTimestepClock {
  private accumulatorSeconds = 0;

  constructor(
    public readonly stepSeconds = 1 / 60,
    public readonly maxSubSteps = 5,
    public readonly maxFrameDeltaSeconds = 0.25
  ) {
    if (!Number.isFinite(stepSeconds) || stepSeconds <= 0) {
      throw new RangeError('stepSeconds must be a finite positive number');
    }
    if (!Number.isInteger(maxSubSteps) || maxSubSteps < 1) {
      throw new RangeError('maxSubSteps must be a positive integer');
    }
    if (!Number.isFinite(maxFrameDeltaSeconds) || maxFrameDeltaSeconds < stepSeconds) {
      throw new RangeError('maxFrameDeltaSeconds must be finite and at least one step');
    }
  }

  advance(frameDeltaSeconds: number): FixedTimestepAdvance {
    const safeDelta = Number.isFinite(frameDeltaSeconds)
      ? Math.max(0, frameDeltaSeconds)
      : 0;
    const acceptedDelta = Math.min(safeDelta, this.maxFrameDeltaSeconds);
    let droppedTimeSeconds = safeDelta - acceptedDelta;
    this.accumulatorSeconds += acceptedDelta;

    const availableSteps = Math.floor(
      (this.accumulatorSeconds + this.stepSeconds * 1e-9) / this.stepSeconds
    );
    const steps = Math.min(availableSteps, this.maxSubSteps);
    this.accumulatorSeconds -= steps * this.stepSeconds;

    if (availableSteps > this.maxSubSteps) {
      const retained = Math.min(this.accumulatorSeconds, this.stepSeconds * 0.999999);
      droppedTimeSeconds += this.accumulatorSeconds - retained;
      this.accumulatorSeconds = retained;
    }

    return {
      steps,
      alpha: Math.min(1, Math.max(0, this.accumulatorSeconds / this.stepSeconds)),
      droppedTimeSeconds,
    };
  }

  reset(): void {
    this.accumulatorSeconds = 0;
  }

  get interpolationAlpha(): number {
    return Math.min(1, Math.max(0, this.accumulatorSeconds / this.stepSeconds));
  }
}
