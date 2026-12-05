import type {
  GraphicsQuality,
  ResolvedGraphicsConfig,
  ResolvedGraphicsTier,
} from '../sim/drivingSettings';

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

/**
 * Smooth cubic-Hermite visibility scale in [0, 1] across near-behind and far-ahead
 * boundaries so instanced grass, foliage, and biome props fade smoothly without pop-in.
 */
export function computeDistanceFadeScale(
  relS: number,
  behindFadeStartM: number,
  behindCullM: number,
  aheadFadeStartM: number,
  aheadCullM: number
): number {
  if (relS <= behindCullM || relS >= aheadCullM) return 0;
  let factor = 1;
  if (relS < behindFadeStartM) {
    const span = Math.max(0.001, behindFadeStartM - behindCullM);
    const t = Math.max(0, Math.min(1, (relS - behindCullM) / span));
    factor = t * t * (3 - 2 * t);
  }
  if (relS > aheadFadeStartM) {
    const span = Math.max(0.001, aheadCullM - aheadFadeStartM);
    const t = Math.max(0, Math.min(1, (aheadCullM - relS) / span));
    const aheadFactor = t * t * (3 - 2 * t);
    if (aheadFactor < factor) factor = aheadFactor;
  }
  return factor;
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

  reset(): void {
    this.cursor = 0;
    this.count = 0;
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

export const MAX_ADAPTIVE_GRAPHICS_LEVEL = 5;

/**
 * Applies progressive thermal/frame-rate adaptation levels [0..5] onto a baseline
 * ResolvedGraphicsConfig without exceeding any user-selected baseline budget.
 */
export function applyAdaptiveLevelToConfig(
  base: ResolvedGraphicsConfig,
  rawLevel: number
): ResolvedGraphicsConfig {
  const level = Math.max(0, Math.min(MAX_ADAPTIVE_GRAPHICS_LEVEL, Math.round(rawLevel)));
  if (level <= 0) {
    return {...base};
  }

  const next: ResolvedGraphicsConfig = {...base};
  const round2 = (v: number) => Number(v.toFixed(2));

  switch (level) {
    case 1:
      // Level 1: Trim only least-visible peripheral costs (excess DPR > 1.15x, secondary prop
      // shadow passes, distant grass/flowers, sky octaves, & dash redraw cadence). Cars & track unchanged.
      next.dprCap = Math.min(base.dprCap, round2(Math.max(1.15, base.dprCap * 0.88)));
      next.propShadowDetail = false;
      next.envSwayThrottleFrames = Math.max(base.envSwayThrottleFrames, 2);
      next.dashRedrawIntervalMs = Math.max(base.dashRedrawIntervalMs, 58);
      next.grassCount = Math.round(base.grassCount * 0.72);
      next.flowerCount = Math.round(base.flowerCount * 0.62);
      next.weatherParticleRatio = Math.min(
        base.weatherParticleRatio,
        round2(Math.max(0.35, base.weatherParticleRatio * 0.82))
      );
      next.tireVfxRatio = Math.min(
        base.tireVfxRatio,
        round2(Math.max(0.42, base.tireVfxRatio * 0.85))
      );
      next.propLodDistanceM = Math.min(base.propLodDistanceM, Math.round(base.propLodDistanceM * 0.86));
      next.skyCloudOctaves = Math.min(base.skyCloudOctaves, 3);
      next.cockpitDetailShadows = false;
      next.reflectionScale = Math.min(base.reflectionScale, 0.85);
      break;
    case 2:
      // Level 2: Drop background scenery shadows (trees/buildings/cliffs) while keeping close car
      // shadows, car clearcoat, cockpit lighting, and nearby road bumps completely intact.
      next.dprCap = Math.min(base.dprCap, 1.1);
      next.sceneryShadowsEnabled = false;
      next.propShadowDetail = false;
      next.shadowDistanceM = Math.min(base.shadowDistanceM, 36);
      next.maxShadowCastingCars = Math.min(base.maxShadowCastingCars, 3);
      next.farCullDistanceM = Math.min(base.farCullDistanceM, Math.max(145, Math.round(base.farCullDistanceM * 0.82)));
      next.propLodDistanceM = Math.min(base.propLodDistanceM, Math.round(base.propLodDistanceM * 0.74));
      next.trafficLodDistanceM = Math.min(
        base.trafficLodDistanceM,
        Math.max(66, Math.round(base.trafficLodDistanceM * 0.92))
      );
      next.grassCount = Math.round(base.grassCount * 0.5);
      next.flowerCount = Math.round(base.flowerCount * 0.35);
      next.weatherParticleRatio = Math.min(base.weatherParticleRatio, 0.65);
      next.tireVfxRatio = Math.min(base.tireVfxRatio, 0.72);
      next.skyCloudOctaves = Math.min(base.skyCloudOctaves, 2);
      next.cockpitDetailShadows = false;
      next.envSwayThrottleFrames = Math.max(base.envSwayThrottleFrames, 3);
      next.dashRedrawIntervalMs = Math.max(base.dashRedrawIntervalMs, 66);
      next.reflectionScale = Math.min(base.reflectionScale, 0.68);
      next.maxAnisotropyCap = Math.min(base.maxAnisotropyCap, 8);
      break;
    case 3:
      // Level 3: Native 1.0x DPR & tighter distant scenery culling while keeping cars & nearby track High.
      next.dprCap = Math.min(base.dprCap, 1.0);
      next.sceneryShadowsEnabled = false;
      next.propShadowDetail = false;
      next.shadowMapSize = Math.min(base.shadowMapSize, 1024);
      next.shadowDistanceM = Math.min(base.shadowDistanceM, 30);
      next.maxShadowCastingCars = Math.min(base.maxShadowCastingCars, 2);
      next.farCullDistanceM = Math.min(base.farCullDistanceM, Math.max(125, Math.round(base.farCullDistanceM * 0.7)));
      next.propLodDistanceM = Math.min(base.propLodDistanceM, 48);
      next.trafficLodDistanceM = Math.min(base.trafficLodDistanceM, 60);
      next.grassCount = Math.round(base.grassCount * 0.3);
      next.flowerCount = 0;
      next.weatherParticleRatio = Math.min(base.weatherParticleRatio, 0.5);
      next.tireVfxRatio = Math.min(base.tireVfxRatio, 0.58);
      next.skyCloudOctaves = 2;
      next.cockpitDetailShadows = false;
      next.envSwayThrottleFrames = Math.max(base.envSwayThrottleFrames, 3);
      next.dashRedrawIntervalMs = Math.max(base.dashRedrawIntervalMs, 74);
      next.reflectionScale = Math.min(base.reflectionScale, 0.52);
      next.maxAnisotropyCap = Math.min(base.maxAnisotropyCap, 4);
      break;
    case 4:
      // Level 4: Focused 512 near-car shadow frustum & minimal roadside flora; preserves car clearcoat,
      // cockpit lighting, nearby track bumps, and crisp road anisotropy without shader recompiles.
      next.dprCap = Math.min(base.dprCap, 0.94);
      next.sceneryShadowsEnabled = false;
      next.propShadowDetail = false;
      next.shadowMapSize = Math.min(base.shadowMapSize, 512);
      next.shadowDistanceM = Math.min(base.shadowDistanceM, 24);
      next.maxShadowCastingCars = Math.min(base.maxShadowCastingCars, 2);
      next.farCullDistanceM = Math.min(base.farCullDistanceM, 118);
      next.propLodDistanceM = Math.min(base.propLodDistanceM, 40);
      next.trafficLodDistanceM = Math.min(base.trafficLodDistanceM, 52);
      next.grassCount = Math.min(base.grassCount, 140);
      next.flowerCount = 0;
      next.weatherParticleRatio = Math.min(base.weatherParticleRatio, 0.36);
      next.tireVfxRatio = Math.min(base.tireVfxRatio, 0.45);
      next.skyCloudOctaves = 2;
      next.maxAnisotropyCap = Math.min(base.maxAnisotropyCap, 4);
      next.cockpitDetailShadows = false;
      next.envSwayThrottleFrames = 4;
      next.dashRedrawIntervalMs = 82;
      next.reflectionScale = Math.min(base.reflectionScale, 0.35);
      break;
    case 5:
    default: {
      // Level 5: Emergency 60 FPS floor for low-end GPUs — disables directional shadow pass and
      // trims peripheral scenery/DPR while still preserving hero car clearcoat, cockpit & road detail on High/Ultra.
      const isLowerBaseline = base.tier === 'low' || base.tier === 'medium';
      next.dprCap = Math.min(base.dprCap, isLowerBaseline ? 0.78 : 0.88);
      next.shadowsEnabled = false;
      next.sceneryShadowsEnabled = false;
      next.propShadowDetail = false;
      next.shadowMapSize = Math.min(base.shadowMapSize, 512);
      next.shadowDistanceM = Math.min(base.shadowDistanceM, 18);
      next.maxShadowCastingCars = 0;
      next.farCullDistanceM = Math.min(base.farCullDistanceM, isLowerBaseline ? 88 : 105);
      next.propLodDistanceM = Math.min(base.propLodDistanceM, isLowerBaseline ? 28 : 34);
      next.trafficLodDistanceM = Math.min(base.trafficLodDistanceM, isLowerBaseline ? 38 : 46);
      next.grassCount = isLowerBaseline ? 0 : Math.min(base.grassCount, 72);
      next.flowerCount = 0;
      next.weatherParticleRatio = Math.min(base.weatherParticleRatio, isLowerBaseline ? 0.22 : 0.28);
      next.tireVfxRatio = Math.min(base.tireVfxRatio, isLowerBaseline ? 0.28 : 0.36);
      next.skyCloudOctaves = 2;
      next.maxAnisotropyCap = Math.min(base.maxAnisotropyCap, isLowerBaseline ? 1 : 4);
      if (base.tier === 'low') {
        next.enableBumpMaps = false;
      }
      if (isLowerBaseline) {
        next.cockpitLightBudget = 'balanced';
        next.trafficUseClearcoat = false;
      }
      next.reflectionScale = Math.min(base.reflectionScale, isLowerBaseline ? 0.18 : 0.28);
      next.cockpitDetailShadows = false;
      next.envSwayThrottleFrames = 4;
      next.dashRedrawIntervalMs = isLowerBaseline ? 95 : 90;
      break;
    }
  }

  return next;
}

/**
 * Last-resort smoothness floor engaged if the device still renders below ~41 FPS
 * even at Adaptive Level 5: shuts down clearcoat reflections, bump maps, anisotropy,
 * particles, and long draw distances to keep steering/physics input smooth first.
 */
export function applyCriticalSmoothnessFloor(
  base: ResolvedGraphicsConfig
): ResolvedGraphicsConfig {
  const lvl5 = applyAdaptiveLevelToConfig(base, MAX_ADAPTIVE_GRAPHICS_LEVEL);
  return {
    ...lvl5,
    dprCap: Math.min(lvl5.dprCap, 0.72),
    shadowsEnabled: false,
    sceneryShadowsEnabled: false,
    propShadowDetail: false,
    shadowMapSize: 512,
    shadowDistanceM: 16,
    maxShadowCastingCars: 0,
    grassCount: 0,
    flowerCount: 0,
    weatherParticleRatio: Math.min(base.weatherParticleRatio, 0.16),
    tireVfxRatio: Math.min(base.tireVfxRatio, 0.2),
    enableBumpMaps: false,
    envSwayThrottleFrames: 4,
    dashRedrawIntervalMs: 100,
    propLodDistanceM: Math.min(lvl5.propLodDistanceM, 26),
    trafficLodDistanceM: Math.min(lvl5.trafficLodDistanceM, 34),
    farCullDistanceM: Math.min(lvl5.farCullDistanceM, 80),
    skyCloudOctaves: 1,
    maxAnisotropyCap: 1,
    trafficUseClearcoat: false,
    cockpitLightBudget: 'balanced',
    cockpitDetailShadows: false,
    reflectionScale: Math.min(lvl5.reflectionScale, 0.12),
  };
}

/**
 * Coarse browser-exposed resource hints. Device memory and core count are
 * intentionally treated as conservative capability hints, not live OS metrics.
 * GPU/thermal pressure is inferred separately from sustained frame timings.
 */
export interface RuntimeResourceSnapshot {
  deviceMemoryGb?: number | null;
  hardwareConcurrency?: number | null;
  jsHeapUsedMb?: number | null;
  jsHeapLimitMb?: number | null;
}

/**
 * Returns a minimum adaptive quality level for constrained resources.
 * The controller may reduce visual workload to this floor, but never changes
 * fixed-step vehicle physics, collision rules, or player input sampling.
 */
export function resolveAdaptiveResourceFloor(snapshot: RuntimeResourceSnapshot): number {
  let floor = 0;
  const deviceMemoryGb = snapshot.deviceMemoryGb;
  if (typeof deviceMemoryGb === 'number' && Number.isFinite(deviceMemoryGb) && deviceMemoryGb > 0) {
    if (deviceMemoryGb <= 2) floor = Math.max(floor, 2);
    else if (deviceMemoryGb <= 4) floor = Math.max(floor, 1);
  }

  const cores = snapshot.hardwareConcurrency;
  if (typeof cores === 'number' && Number.isFinite(cores) && cores > 0) {
    if (cores <= 2) floor = Math.max(floor, 2);
    else if (cores <= 4) floor = Math.max(floor, 1);
  }

  const used = snapshot.jsHeapUsedMb;
  const limit = snapshot.jsHeapLimitMb;
  if (
    typeof used === 'number' &&
    Number.isFinite(used) &&
    used >= 0 &&
    typeof limit === 'number' &&
    Number.isFinite(limit) &&
    limit > 0
  ) {
    const ratio = used / limit;
    if (ratio >= 0.9) floor = Math.max(floor, 3);
    else if (ratio >= 0.82) floor = Math.max(floor, 2);
    else if (ratio >= 0.72) floor = Math.max(floor, 1);
  }

  return Math.min(MAX_ADAPTIVE_GRAPHICS_LEVEL, floor);
}

export interface AdaptiveGraphicsDecision {
  level: number;
  criticalMode: boolean;
  changed: boolean;
  config: ResolvedGraphicsConfig;
}

/**
 * Hysteresis-protected runtime adaptive quality controller targeting stable 60 FPS.
 */
export class AdaptiveGraphicsController {
  private baseConfig: ResolvedGraphicsConfig;
  private currentConfig: ResolvedGraphicsConfig;
  private level = 0;
  private criticalMode = false;
  private enabled = true;
  private lastAdaptationMs = -Infinity;
  private lastStepDownMs = -Infinity;
  private lastStepUpMs = -Infinity;
  private bounceCount = 0;

  private readonly minSamples = 24;
  private readonly stepDownCooldownMs = 1800;
  private readonly stepUpCooldownMs = 5500;
  private readonly bounceWindowMs = 12000;
  private readonly lagAvgMs = 17.3; // < 57.8 FPS triggers adaptation toward 60 FPS
  private readonly severeAvgMs = 27.5; // ~36.4 FPS
  private readonly criticalAvgMs = 24.0; // < 41.7 FPS at level 5 engages critical smoothness floor
  private readonly spikeP95Ms = 26.5;
  private readonly recoverAvgMs = 16.0; // >= 62.5 FPS
  private readonly recoverLevel0AvgMs = 14.8; // >= 67.5 FPS headroom before restoring Level 0
  private readonly recoverP95Ms = 21.5;

  constructor(baseConfig: ResolvedGraphicsConfig, enabled = true) {
    this.baseConfig = {...baseConfig};
    this.enabled = enabled;
    this.currentConfig = applyAdaptiveLevelToConfig(this.baseConfig, 0);
  }

  getLevel(): number {
    return this.level;
  }

  isCriticalMode(): boolean {
    return this.criticalMode;
  }

  getBaseConfig(): ResolvedGraphicsConfig {
    return this.baseConfig;
  }

  getCurrentConfig(): ResolvedGraphicsConfig {
    return this.currentConfig;
  }

  setBaseline(baseConfig: ResolvedGraphicsConfig, enabled: boolean): ResolvedGraphicsConfig {
    this.baseConfig = {...baseConfig};
    this.enabled = enabled;
    this.level = 0;
    this.criticalMode = false;
    this.lastAdaptationMs = -Infinity;
    this.lastStepDownMs = -Infinity;
    this.lastStepUpMs = -Infinity;
    this.bounceCount = 0;
    this.currentConfig = applyAdaptiveLevelToConfig(this.baseConfig, 0);
    return this.currentConfig;
  }

  evaluate(snap: PerfTrackerSnapshot, nowMs: number, resourceFloor = 0): AdaptiveGraphicsDecision {
    if (!this.enabled || this.baseConfig.dprCap <= 0.7) {
      if (this.level !== 0 || this.criticalMode) {
        this.level = 0;
        this.criticalMode = false;
        this.currentConfig = applyAdaptiveLevelToConfig(this.baseConfig, 0);
        return {
          level: this.level,
          criticalMode: false,
          changed: true,
          config: this.currentConfig,
        };
      }
      return {
        level: this.level,
        criticalMode: false,
        changed: false,
        config: this.currentConfig,
      };
    }

    if (snap.sampleCount < this.minSamples) {
      return {
        level: this.level,
        criticalMode: this.criticalMode,
        changed: false,
        config: this.currentConfig,
      };
    }

    const minimumLevel = Math.max(0, Math.min(MAX_ADAPTIVE_GRAPHICS_LEVEL, Math.round(resourceFloor)));
    const isSevereLag = snap.avgFrameMs >= this.severeAvgMs;
    const isResourceConstrained = this.level < minimumLevel;
    const isLagging =
      isResourceConstrained ||
      snap.avgFrameMs > this.lagAvgMs || snap.p95FrameMs > this.spikeP95Ms;

    if (
      isLagging &&
      this.level < MAX_ADAPTIVE_GRAPHICS_LEVEL &&
      nowMs - this.lastAdaptationMs >= this.stepDownCooldownMs
    ) {
      if (nowMs - this.lastStepUpMs <= this.bounceWindowMs) {
        this.bounceCount = Math.min(4, this.bounceCount + 1);
      }
      const step = isResourceConstrained
        ? Math.max(1, minimumLevel - this.level)
        : isSevereLag && this.level + 2 <= MAX_ADAPTIVE_GRAPHICS_LEVEL
          ? 2
          : 1;
      this.level = Math.min(MAX_ADAPTIVE_GRAPHICS_LEVEL, this.level + step);
      this.lastAdaptationMs = nowMs;
      this.lastStepDownMs = nowMs;
      this.currentConfig = applyAdaptiveLevelToConfig(this.baseConfig, this.level);
      return {
        level: this.level,
        criticalMode: this.criticalMode,
        changed: true,
        config: this.currentConfig,
      };
    }

    // If already at Level 5 and device still drops too low (< ~41.7 FPS), engage critical floor
    if (
      this.level === MAX_ADAPTIVE_GRAPHICS_LEVEL &&
      !this.criticalMode &&
      snap.avgFrameMs >= this.criticalAvgMs &&
      nowMs - this.lastAdaptationMs >= this.stepDownCooldownMs
    ) {
      this.criticalMode = true;
      this.lastAdaptationMs = nowMs;
      this.lastStepDownMs = nowMs;
      this.currentConfig = applyCriticalSmoothnessFloor(this.baseConfig);
      return {
        level: this.level,
        criticalMode: true,
        changed: true,
        config: this.currentConfig,
      };
    }

    const effectiveStepUpCooldownMs =
      this.stepUpCooldownMs * Math.pow(3, this.bounceCount);
    const levelTargetRecoverMs =
      this.level === 1 ? this.recoverLevel0AvgMs : this.recoverAvgMs;
    const effectiveRecoverAvgMs =
      this.bounceCount > 0
        ? Math.min(levelTargetRecoverMs, 14.5)
        : levelTargetRecoverMs;

    const hasHeadroom =
      snap.avgFrameMs > 0 &&
      snap.avgFrameMs <= effectiveRecoverAvgMs &&
      snap.p95FrameMs <= this.recoverP95Ms;

    if (
      hasHeadroom &&
      (this.level > minimumLevel || this.criticalMode) &&
      nowMs - this.lastAdaptationMs >= effectiveStepUpCooldownMs &&
      nowMs - this.lastStepDownMs >= effectiveStepUpCooldownMs
    ) {
      if (this.criticalMode) {
        this.criticalMode = false;
      } else {
        this.level -= 1;
      }
      this.lastAdaptationMs = nowMs;
      this.lastStepUpMs = nowMs;
      this.currentConfig = applyAdaptiveLevelToConfig(this.baseConfig, this.level);
      return {
        level: this.level,
        criticalMode: this.criticalMode,
        changed: true,
        config: this.currentConfig,
      };
    }

    return {
      level: this.level,
      criticalMode: this.criticalMode,
      changed: false,
      config: this.currentConfig,
    };
  }
}

export type AdaptiveReductionTag =
  | 'shadows'
  | 'reflections'
  | 'particles'
  | 'draw_distance'
  | 'textures';

export interface PerformanceMonitorSnapshot {
  fps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  fpsTone: 'smooth' | 'warn' | 'low';
  memoryLabel: string;
  jsHeapUsedMb: number | null;
  jsHeapLimitMb: number | null;
  textures: number;
  geometries: number;
  drawCalls: number;
  loadTimeMs: number | null;
  loadTimeLabel: string;
  requestedQuality: GraphicsQuality;
  activeTier: ResolvedGraphicsTier;
  adaptiveLevel: number;
  criticalMode: boolean;
  dpr: number;
  graphicsLabel: string;
  reducedSubsystems: AdaptiveReductionTag[];
  reductionSummary: string;
}

export function formatLoadTimeLabel(loadTimeMs: number | null | undefined): string {
  if (loadTimeMs === null || loadTimeMs === undefined || !Number.isFinite(loadTimeMs) || loadTimeMs < 0) {
    return '--';
  }
  if (loadTimeMs < 1000) {
    return `${Math.round(loadTimeMs)} ms`;
  }
  return `${(loadTimeMs / 1000).toFixed(2)}s`;
}

export function formatMemoryUsageLabel(params: {
  jsHeapUsedMb: number | null;
  jsHeapLimitMb?: number | null;
  textures: number;
  geometries: number;
}): string {
  const tex = Math.max(0, Math.round(params.textures));
  const geo = Math.max(0, Math.round(params.geometries));
  if (params.jsHeapUsedMb !== null && Number.isFinite(params.jsHeapUsedMb)) {
    const used = Math.round(params.jsHeapUsedMb);
    return `${used} MB · ${tex}T/${geo}G`;
  }
  return `${tex} tex · ${geo} geo`;
}

const TIER_DISPLAY_NAMES: Record<ResolvedGraphicsTier, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  ultra: 'Ultra',
};

const REDUCTION_TAG_LABELS: Record<AdaptiveReductionTag, string> = {
  shadows: 'Shadows',
  reflections: 'Reflections',
  particles: 'Particles',
  draw_distance: 'Draw Dist',
  textures: 'Textures',
};

export function buildPerformanceMonitorSnapshot(input: {
  perf: PerfTrackerSnapshot;
  baseConfig: ResolvedGraphicsConfig;
  activeConfig: ResolvedGraphicsConfig;
  adaptiveLevel: number;
  criticalMode: boolean;
  dpr: number;
  loadTimeMs: number | null;
  jsHeapUsedMb: number | null;
  jsHeapLimitMb?: number | null;
  textures: number;
  geometries: number;
  drawCalls: number;
}): PerformanceMonitorSnapshot {
  const {
    perf,
    baseConfig,
    activeConfig,
    adaptiveLevel,
    criticalMode,
    dpr,
    loadTimeMs,
    jsHeapUsedMb,
    jsHeapLimitMb = null,
    textures,
    geometries,
    drawCalls,
  } = input;

  const fps = perf.sampleCount > 0 ? perf.fps : 0;
  const fpsTone: PerformanceMonitorSnapshot['fpsTone'] =
    fps === 0 || fps >= 54 ? 'smooth' : fps >= 38 ? 'warn' : 'low';

  const reducedSubsystems: AdaptiveReductionTag[] = [];
  if (
    (!activeConfig.shadowsEnabled && baseConfig.shadowsEnabled) ||
    (!activeConfig.sceneryShadowsEnabled && baseConfig.sceneryShadowsEnabled) ||
    (!activeConfig.propShadowDetail && baseConfig.propShadowDetail) ||
    activeConfig.shadowMapSize < baseConfig.shadowMapSize ||
    activeConfig.shadowDistanceM < baseConfig.shadowDistanceM
  ) {
    reducedSubsystems.push('shadows');
  }
  if (
    activeConfig.reflectionScale < baseConfig.reflectionScale - 0.02 ||
    (!activeConfig.trafficUseClearcoat && baseConfig.trafficUseClearcoat)
  ) {
    reducedSubsystems.push('reflections');
  }
  if (
    activeConfig.weatherParticleRatio < baseConfig.weatherParticleRatio - 0.02 ||
    activeConfig.tireVfxRatio < baseConfig.tireVfxRatio - 0.02
  ) {
    reducedSubsystems.push('particles');
  }
  if (
    activeConfig.farCullDistanceM < baseConfig.farCullDistanceM ||
    activeConfig.propLodDistanceM < baseConfig.propLodDistanceM ||
    activeConfig.grassCount < baseConfig.grassCount
  ) {
    reducedSubsystems.push('draw_distance');
  }
  if (
    activeConfig.dprCap < baseConfig.dprCap - 0.02 ||
    activeConfig.maxAnisotropyCap < baseConfig.maxAnisotropyCap ||
    (!activeConfig.enableBumpMaps && baseConfig.enableBumpMaps)
  ) {
    reducedSubsystems.push('textures');
  }

  const tierName = TIER_DISPLAY_NAMES[activeConfig.tier];
  const baseLabel =
    activeConfig.requested === 'auto' ? `Auto · ${tierName}` : tierName;
  const graphicsLabel = criticalMode
    ? `${baseLabel} (Safe Mode)`
    : adaptiveLevel > 0
      ? `${baseLabel} (-L${adaptiveLevel})`
      : baseLabel;

  const reductionSummary =
    reducedSubsystems.length > 0
      ? `Trimmed: ${reducedSubsystems.map((k) => REDUCTION_TAG_LABELS[k]).join(', ')}`
      : 'Full preset quality';

  return {
    fps,
    avgFrameMs: perf.avgFrameMs,
    p95FrameMs: perf.p95FrameMs,
    fpsTone,
    memoryLabel: formatMemoryUsageLabel({
      jsHeapUsedMb,
      jsHeapLimitMb,
      textures,
      geometries,
    }),
    jsHeapUsedMb,
    jsHeapLimitMb,
    textures: Math.max(0, Math.round(textures)),
    geometries: Math.max(0, Math.round(geometries)),
    drawCalls: Math.max(0, Math.round(drawCalls)),
    loadTimeMs,
    loadTimeLabel: formatLoadTimeLabel(loadTimeMs),
    requestedQuality: activeConfig.requested,
    activeTier: activeConfig.tier,
    adaptiveLevel,
    criticalMode,
    dpr: Number(dpr.toFixed(2)),
    graphicsLabel,
    reducedSubsystems,
    reductionSummary,
  };
}
