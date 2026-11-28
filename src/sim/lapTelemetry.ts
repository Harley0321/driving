import type {Gear, LapTelemetrySample, LapTelemetrySeries} from '../types';

export const TELEMETRY_SAMPLE_INTERVAL_SEC = 0.2;
export const MAX_SAMPLES_PER_LAP = 450;

interface LapBucket {
  lap: number;
  elapsedSec: number;
  lastRecordedElapsedSec: number;
  lastGear: Gear | null;
  shiftCount: number;
  maxSpeedKmh: number;
  throttleSum: number;
  brakeSum: number;
  sampleWeightCount: number;
  samples: LapTelemetrySample[];
}

function createBucket(lap: number): LapBucket {
  return {
    lap,
    elapsedSec: 0,
    lastRecordedElapsedSec: -Infinity,
    lastGear: null,
    shiftCount: 0,
    maxSpeedKmh: 0,
    throttleSum: 0,
    brakeSum: 0,
    sampleWeightCount: 0,
    samples: [],
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function thinSamplesIfNeeded(samples: LapTelemetrySample[], maxCount: number): LapTelemetrySample[] {
  if (samples.length <= maxCount) return samples;
  const result: LapTelemetrySample[] = [];
  const lastIdx = samples.length - 1;
  const stride = lastIdx / (maxCount - 1);
  for (let i = 0; i < maxCount - 1; i++) {
    result.push(samples[Math.round(i * stride)]);
  }
  result.push(samples[lastIdx]);
  return result;
}

/**
 * Records per-lap throttle, brake, gear, and speed telemetry time-series
 * for post-session D3 visualization, preserving exact gear-transition edges.
 */
export class LapTelemetryRecorder {
  private buckets = new Map<number, LapBucket>();
  private activeLap = 1;

  reset(): void {
    this.buckets.clear();
    this.activeLap = 1;
  }

  record(
    dt: number,
    lap: number,
    throttle: number,
    brake: number,
    gear: Gear,
    speedKmh: number
  ): void {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    const safeLap = Math.max(1, Math.floor(lap || 1));
    const safeThrottle = clamp01(throttle);
    const safeBrake = clamp01(brake);
    const safeSpeed = Math.max(0, Number.isFinite(speedKmh) ? speedKmh : 0);

    if (safeLap !== this.activeLap) {
      this.activeLap = safeLap;
    }

    let bucket = this.buckets.get(safeLap);
    if (!bucket) {
      bucket = createBucket(safeLap);
      this.buckets.set(safeLap, bucket);
    }

    bucket.elapsedSec += safeDt;
    if (safeSpeed > bucket.maxSpeedKmh) {
      bucket.maxSpeedKmh = safeSpeed;
    }
    bucket.throttleSum += safeThrottle;
    bucket.brakeSum += safeBrake;
    bucket.sampleWeightCount += 1;

    const gearChanged = bucket.lastGear !== null && bucket.lastGear !== gear;
    if (gearChanged) {
      bucket.shiftCount += 1;
    }
    bucket.lastGear = gear;

    const timeSinceSample = bucket.elapsedSec - bucket.lastRecordedElapsedSec;
    const isFirst = bucket.samples.length === 0;

    if (isFirst || gearChanged || timeSinceSample >= TELEMETRY_SAMPLE_INTERVAL_SEC) {
      bucket.lastRecordedElapsedSec = bucket.elapsedSec;
      bucket.samples.push({
        tSec: Math.round(bucket.elapsedSec * 100) / 100,
        lap: safeLap,
        throttle: Math.round(safeThrottle * 1000) / 1000,
        brake: Math.round(safeBrake * 1000) / 1000,
        gear,
        speedKmh: Math.round(safeSpeed * 10) / 10,
      });

      if (bucket.samples.length > MAX_SAMPLES_PER_LAP * 1.4) {
        bucket.samples = thinSamplesIfNeeded(bucket.samples, MAX_SAMPLES_PER_LAP);
      }
    }
  }

  buildSeries(): LapTelemetrySeries[] {
    const sortedLaps = Array.from(this.buckets.keys()).sort((a, b) => a - b);
    return sortedLaps
      .map((lapNum) => {
        const b = this.buckets.get(lapNum)!;
        const samples = thinSamplesIfNeeded(b.samples, MAX_SAMPLES_PER_LAP).map((s) => ({
          ...s,
        }));
        const count = Math.max(1, b.sampleWeightCount);
        return {
          lap: b.lap,
          durationSec: Math.round(Math.max(b.elapsedSec, samples[samples.length - 1]?.tSec ?? 0) * 10) / 10,
          maxSpeedKmh: Math.round(b.maxSpeedKmh),
          avgThrottlePct: Math.round((b.throttleSum / count) * 100),
          avgBrakePct: Math.round((b.brakeSum / count) * 100),
          shiftCount: b.shiftCount,
          samples,
        };
      })
      .filter((s) => s.samples.length > 0);
  }
}
