export type ObjectLodDetail = 'near' | 'lod1' | 'culled';

export interface ObjectLodInput {
  /** Longitudinal distance relative to the player/camera in meters (positive = ahead). */
  relS: number;
  /** How far behind the camera (meters) the object stays visible before culling. */
  behindCullM?: number;
  /** How far behind the camera (meters) the object can still cast directional shadows. */
  shadowBehindM?: number;
  /** Maximum distance ahead (meters) to cast directional shadows. */
  shadowDistanceM: number;
  /** Distance threshold ahead (meters) beyond which LOD1 replaces hero geometry/details. */
  lodDistanceM: number;
  /** Maximum distance ahead (meters) before culling visibility completely. */
  cullDistanceM: number;
  /** Whether directional shadows are enabled by the active graphics tier. */
  shadowsAllowed: boolean;
}

export interface ObjectLodResult {
  visible: boolean;
  detail: ObjectLodDetail;
  castShadow: boolean;
  animateDetail: boolean;
}

export function evaluateObjectLod(input: ObjectLodInput): ObjectLodResult {
  const behindCullM = input.behindCullM ?? 26;
  const shadowBehindM = input.shadowBehindM ?? 14;
  const {relS, shadowDistanceM, lodDistanceM, cullDistanceM, shadowsAllowed} = input;

  if (relS < -behindCullM || relS > cullDistanceM) {
    return {
      visible: false,
      detail: 'culled',
      castShadow: false,
      animateDetail: false,
    };
  }

  const isNear = relS <= lodDistanceM;
  const castShadow =
    shadowsAllowed && relS >= -shadowBehindM && relS <= shadowDistanceM;

  return {
    visible: true,
    detail: isNear ? 'near' : 'lod1',
    castShadow,
    animateDetail: isNear,
  };
}

export interface FastRandomResult {
  value: number;
  nextState: number;
}

/**
 * Deterministic zero-allocation-friendly xorshift32 PRNG step returning [0, 1).
 */
export function nextFastRandom(seedState: number): FastRandomResult {
  let x = (seedState | 0) || 0x9e3779b9;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  const nextState = x >>> 0;
  return {
    value: nextState / 4294967296,
    nextState,
  };
}

export interface DisposableTexture {
  dispose(): void;
}

/**
 * Bounded LRU cache for generated PMREM environment maps so sky/weather/showroom
 * transitions reuse existing textures without regenerating PMREM shaders.
 */
export class EnvironmentMapCache<T extends DisposableTexture = DisposableTexture> {
  private readonly maxEntries: number;
  private entries = new Map<string, T>();

  constructor(maxEntries = 10) {
    this.maxEntries = Math.max(2, Math.floor(maxEntries));
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string): T | null {
    const existing = this.entries.get(key);
    if (!existing) return null;
    // Refresh recency order
    this.entries.delete(key);
    this.entries.set(key, existing);
    return existing;
  }

  set(key: string, texture: T): void {
    const prev = this.entries.get(key);
    if (prev && prev !== texture) {
      prev.dispose();
    }
    this.entries.delete(key);
    this.entries.set(key, texture);

    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldest && oldest !== texture) {
        oldest.dispose();
      }
    }
  }

  dispose(): void {
    for (const tex of this.entries.values()) {
      tex.dispose();
    }
    this.entries.clear();
  }
}

export interface PerfTrackerSnapshot {
  sampleCount: number;
  fps: number;
  avgFrameMs: number;
  p95FrameMs: number;
}

/**
 * Fixed-ring rolling frame-time tracker for telemetry without per-frame allocations.
 */
export class RollingPerfTracker {
  private readonly samples: Float64Array;
  private readonly sortedScratch: Float64Array;
  private cursor = 0;
  private count = 0;

  constructor(windowSize = 60) {
    const size = Math.max(8, Math.floor(windowSize));
    this.samples = new Float64Array(size);
    this.sortedScratch = new Float64Array(size);
  }

  recordFrame(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    this.samples[this.cursor] = Math.min(frameMs, 250);
    this.cursor = (this.cursor + 1) % this.samples.length;
    if (this.count < this.samples.length) {
      this.count++;
    }
  }

  getSnapshot(): PerfTrackerSnapshot {
    if (this.count === 0) {
      return {sampleCount: 0, fps: 0, avgFrameMs: 0, p95FrameMs: 0};
    }
    let sum = 0;
    for (let i = 0; i < this.count; i++) {
      const v = this.samples[i];
      sum += v;
      this.sortedScratch[i] = v;
    }
    const slice = this.sortedScratch.subarray(0, this.count);
    slice.sort();
    const p95Idx = Math.min(this.count - 1, Math.floor(this.count * 0.95));
    const avgFrameMs = sum / this.count;
    const fps = avgFrameMs > 0 ? Math.min(240, 1000 / avgFrameMs) : 0;
    return {
      sampleCount: this.count,
      fps: Number(fps.toFixed(1)),
      avgFrameMs: Number(avgFrameMs.toFixed(2)),
      p95FrameMs: Number(slice[p95Idx].toFixed(2)),
    };
  }
}
