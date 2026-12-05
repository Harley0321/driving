export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type ResolvedGraphicsTier = 'low' | 'medium' | 'high' | 'ultra';
export type MobileDeviceTier = 'low' | 'mid' | 'high';
export type TouchHandedness = 'right' | 'left';
export type TouchShifterMode = 'gate' | 'swipe';
export type TouchSteeringMode = 'wheel' | 'buttons';

export interface DrivingSettings {
  /** Global steering sensitivity multiplier [0.5 .. 2.0] (1.0 = 100%) */
  steeringSensitivity: number;
  /** Global tire grip multiplier [0.65 .. 1.35] (1.0 = 100%) */
  tireGripMultiplier: number;
  /** Drift initiation & oversteer slip strength [0.40 .. 1.60] (1.0 = 100%) */
  driftStrength: number;
  /** Graphics preset or 'auto' adaptive detection */
  graphicsQuality: GraphicsQuality;
  /** Automatically adapt DPR, shadows, particles & view distance to hold 60 FPS */
  adaptiveGraphics: boolean;
  /** Optional Clutch-Assist mode: automatically actuates clutch on shifts, takeoff & anti-stall */
  clutchAssist: boolean;
  /** Ergonomic mobile layout handedness: right-handed (wheel left, shifter/gas right) or left-handed mirror */
  touchHandedness: TouchHandedness;
  /** Preferred mobile touch shifter mode: full H-pattern gate (default) or sequential swipe */
  touchShifterMode: TouchShifterMode;
  /** Preferred mobile touch steering control: virtual steering wheel (default) or dual left/right steer pads */
  touchSteeringMode: TouchSteeringMode;
}

export interface ResolvedGraphicsConfig {
  requested: GraphicsQuality;
  tier: ResolvedGraphicsTier;
  dprCap: number;
  shadowsEnabled: boolean;
  sceneryShadowsEnabled: boolean;
  propShadowDetail: boolean;
  shadowMapSize: number;
  grassCount: number;
  flowerCount: number;
  weatherParticleRatio: number;
  tireVfxRatio: number;
  enableBumpMaps: boolean;
  envSwayThrottleFrames: number;
  dashRedrawIntervalMs: number;
  shadowDistanceM: number;
  propLodDistanceM: number;
  trafficLodDistanceM: number;
  farCullDistanceM: number;
  skyCloudOctaves: number;
  maxAnisotropyCap: number;
  trafficUseClearcoat: boolean;
  cockpitLightBudget: 'balanced' | 'full';
  cockpitDetailShadows: boolean;
  maxShadowCastingCars: number;
  reflectionScale: number;
}

export const DRIVING_SETTINGS_STORAGE_KEY = 'clutchcraft_xr_driving_settings_v1';

export const DEFAULT_DRIVING_SETTINGS: DrivingSettings = {
  steeringSensitivity: 1.0,
  tireGripMultiplier: 1.0,
  driftStrength: 1.0,
  graphicsQuality: 'auto',
  adaptiveGraphics: true,
  clutchAssist: false,
  touchHandedness: 'right',
  touchShifterMode: 'gate',
  touchSteeringMode: 'wheel',
};

export const GRAPHICS_QUALITY_ORDER: GraphicsQuality[] = [
  'auto',
  'low',
  'medium',
  'high',
  'ultra',
];

export const GRAPHICS_QUALITY_LABELS: Record<GraphicsQuality, string> = {
  auto: 'Auto',
  low: 'Low (60 FPS)',
  medium: 'Medium',
  high: 'High',
  ultra: 'Ultra',
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function roundToStep(v: number, step: number): number {
  return Math.round(v / step) * step;
}

export function clampDrivingSettings(
  partial: Partial<DrivingSettings> | null | undefined
): DrivingSettings {
  const raw = partial ?? {};
  const sensRaw = Number(raw.steeringSensitivity);
  const gripRaw = Number(raw.tireGripMultiplier);
  const driftRaw = Number(raw.driftStrength);
  const q = raw.graphicsQuality;

  const steeringSensitivity = Number.isFinite(sensRaw)
    ? clamp(Number(roundToStep(sensRaw, 0.05).toFixed(2)), 0.5, 2.0)
    : DEFAULT_DRIVING_SETTINGS.steeringSensitivity;

  const tireGripMultiplier = Number.isFinite(gripRaw)
    ? clamp(Number(roundToStep(gripRaw, 0.05).toFixed(2)), 0.65, 1.35)
    : DEFAULT_DRIVING_SETTINGS.tireGripMultiplier;

  const driftStrength = Number.isFinite(driftRaw)
    ? clamp(Number(roundToStep(driftRaw, 0.05).toFixed(2)), 0.4, 1.6)
    : DEFAULT_DRIVING_SETTINGS.driftStrength;

  const graphicsQuality: GraphicsQuality =
    q === 'low' || q === 'medium' || q === 'high' || q === 'ultra' || q === 'auto'
      ? q
      : 'auto';

  // Persisted values can be stale or manually edited. Only accept actual booleans;
  // strings such as "false" must not become true through JavaScript truthiness.
  const adaptiveGraphics =
    typeof raw.adaptiveGraphics === 'boolean'
      ? raw.adaptiveGraphics
      : DEFAULT_DRIVING_SETTINGS.adaptiveGraphics;

  const clutchAssist =
    typeof raw.clutchAssist === 'boolean'
      ? raw.clutchAssist
      : DEFAULT_DRIVING_SETTINGS.clutchAssist;
  const touchHandedness: TouchHandedness =
    raw.touchHandedness === 'left' ? 'left' : 'right';
  const touchShifterMode: TouchShifterMode =
    raw.touchShifterMode === 'swipe' ? 'swipe' : 'gate';
  const touchSteeringMode: TouchSteeringMode =
    raw.touchSteeringMode === 'buttons' ? 'buttons' : 'wheel';

  return {
    steeringSensitivity,
    tireGripMultiplier,
    driftStrength,
    graphicsQuality,
    adaptiveGraphics,
    clutchAssist,
    touchHandedness,
    touchShifterMode,
    touchSteeringMode,
  };
}

export function loadDrivingSettings(): DrivingSettings {
  try {
    const raw = localStorage.getItem(DRIVING_SETTINGS_STORAGE_KEY);
    if (!raw) return {...DEFAULT_DRIVING_SETTINGS};
    return clampDrivingSettings(JSON.parse(raw) as Partial<DrivingSettings>);
  } catch {
    return {...DEFAULT_DRIVING_SETTINGS};
  }
}

export function saveDrivingSettings(settings: Partial<DrivingSettings>): DrivingSettings {
  const clamped = clampDrivingSettings(settings);
  try {
    localStorage.setItem(DRIVING_SETTINGS_STORAGE_KEY, JSON.stringify(clamped));
  } catch {
    // ignore storage quota errors
  }
  return clamped;
}

export interface GraphicsEnvironmentHint {
  isSoftwareGl: boolean;
  isMobileOrTablet?: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  devicePixelRatio?: number;
  /** GPU renderer string, when exposed by WEBGL_debug_renderer_info. */
  gpuRenderer?: string;
  mobileTier?: MobileDeviceTier;
}

export function detectMobileDeviceTier(env?: {
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  devicePixelRatio?: number;
  gpuRenderer?: string;
}): MobileDeviceTier {
  const cores =
    env?.hardwareConcurrency ??
    (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 8 : 8);
  const navMem =
    typeof navigator !== 'undefined'
      ? (navigator as {deviceMemory?: number}).deviceMemory
      : undefined;
  const memGb = env?.deviceMemoryGb ?? navMem;
  const dpr =
    env?.devicePixelRatio ??
    (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const gpu = (env?.gpuRenderer ?? '').toLowerCase();

  // Known mobile GPUs override RAM/CPU heuristics. The Mali-G57 MC2 found in
  // phones such as the itel RS4 is a mid-range graphics part, not flagship GPU.
  if (/mali[-\s]?g57/.test(gpu)) {
    return 'mid';
  }
  if (/mali[-\s]?(g31|g51|g52)|adreno[-\s]?5[0-9]{2}/.test(gpu)) {
    return 'low';
  }
  if (/immortalis|mali[-\s]?g7[0-9]{2}|adreno[-\s]?7[0-9]{2}/.test(gpu)) {
    return 'high';
  }

  if (
    cores <= 2 ||
    (memGb !== undefined && memGb <= 2.5) ||
    (cores <= 4 && (memGb !== undefined ? memGb <= 3.5 : dpr < 2.0))
  ) {
    return 'low';
  }

  // Require a high-resolution display and real reported memory before assuming
  // an unknown GPU can sustain flagship rendering budgets.
  if (
    memGb !== undefined &&
    memGb >= 8 &&
    cores >= 8 &&
    dpr >= 2.5
  ) {
    return 'high';
  }

  return 'mid';
}

export function detectMobileOrTabletDevice(env?: {
  maxTouchPoints?: number;
  viewportWidth?: number;
  coarsePointer?: boolean;
  userAgent?: string;
}): boolean {
  const maxTouchPoints =
    env?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const viewportWidth =
    env?.viewportWidth ??
    (typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280);
  const coarsePointer =
    env?.coarsePointer ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false);
  const ua =
    env?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const mobileUa = /android|iphone|ipad|ipod|mobile|tablet/i.test(ua);
  return mobileUa || (coarsePointer && maxTouchPoints > 0) || (maxTouchPoints > 0 && viewportWidth <= 1180);
}

export function resolveGraphicsConfig(
  quality: GraphicsQuality,
  hint: GraphicsEnvironmentHint
): ResolvedGraphicsConfig {
  const nativeDpr =
    hint.devicePixelRatio ??
    (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const mobile = hint.isMobileOrTablet ?? detectMobileOrTabletDevice();
  const mobileTier = mobile
    ? hint.mobileTier ??
      detectMobileDeviceTier({
        hardwareConcurrency: hint.hardwareConcurrency,
        deviceMemoryGb: hint.deviceMemoryGb,
        devicePixelRatio: nativeDpr,
        gpuRenderer: hint.gpuRenderer,
      })
    : 'high';

  if (hint.isSoftwareGl) {
    return {
      requested: quality,
      tier: 'low',
      dprCap: 0.65,
      shadowsEnabled: false,
      sceneryShadowsEnabled: false,
      propShadowDetail: false,
      shadowMapSize: 512,
      grassCount: 0,
      flowerCount: 0,
      weatherParticleRatio: 0.35,
      tireVfxRatio: 0.35,
      enableBumpMaps: false,
      envSwayThrottleFrames: 4,
      dashRedrawIntervalMs: 85,
      shadowDistanceM: 20,
      propLodDistanceM: 42,
      trafficLodDistanceM: 40,
      farCullDistanceM: 105,
      skyCloudOctaves: 2,
      maxAnisotropyCap: 2,
      trafficUseClearcoat: false,
      cockpitLightBudget: 'balanced',
      cockpitDetailShadows: false,
      maxShadowCastingCars: 0,
      reflectionScale: 0.25,
    };
  }

  let tier: ResolvedGraphicsTier;
  if (quality === 'auto') {
    const cores =
      hint.hardwareConcurrency ??
      (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 8 : 8);
    if (mobile) {
      // Low-end phones/tablets launch directly in Low (no shadow pass) for immediate 60 FPS;
      // mid-range and high-end mobile devices launch in Medium with crisp LODs + shadows.
      tier = mobileTier === 'low' ? 'low' : 'medium';
    } else {
      tier = cores <= 2 ? 'medium' : 'high';
    }
  } else {
    tier = quality;
  }

  switch (tier) {
    case 'low':
      return {
        requested: quality,
        tier: 'low',
        dprCap: Math.min(nativeDpr, 1.0),
        shadowsEnabled: false,
        sceneryShadowsEnabled: false,
        propShadowDetail: false,
        shadowMapSize: 512,
        grassCount: 240,
        flowerCount: 60,
        weatherParticleRatio: 0.42,
        tireVfxRatio: 0.45,
        enableBumpMaps: false,
        envSwayThrottleFrames: 3,
        dashRedrawIntervalMs: 75,
        shadowDistanceM: 20,
        propLodDistanceM: 46,
        trafficLodDistanceM: 44,
        farCullDistanceM: 120,
        skyCloudOctaves: 2,
        maxAnisotropyCap: 2,
        trafficUseClearcoat: false,
        cockpitLightBudget: 'balanced',
        cockpitDetailShadows: false,
        maxShadowCastingCars: 0,
        reflectionScale: 0.45,
      };
    case 'medium':
      return {
        requested: quality,
        tier: 'medium',
        dprCap: Math.min(nativeDpr, mobile ? 1.35 : 1.5),
        shadowsEnabled: true,
        sceneryShadowsEnabled: !mobile || mobileTier !== 'low',
        propShadowDetail: false,
        shadowMapSize: 1024,
        grassCount: 500,
        flowerCount: 110,
        weatherParticleRatio: 0.72,
        tireVfxRatio: 0.7,
        enableBumpMaps: true,
        envSwayThrottleFrames: 2,
        dashRedrawIntervalMs: 56,
        shadowDistanceM: 34,
        propLodDistanceM: 66,
        trafficLodDistanceM: 62,
        farCullDistanceM: 165,
        skyCloudOctaves: 3,
        maxAnisotropyCap: 4,
        trafficUseClearcoat: false,
        cockpitLightBudget: 'balanced',
        cockpitDetailShadows: false,
        maxShadowCastingCars: 3,
        reflectionScale: 0.78,
      };
    case 'high':
      if (mobile) {
        if (mobileTier === 'low') {
          // Low-end phones/tablets on High keep cars (clearcoat, hero LOD, shadows) & nearby track
          // (bump maps, anisotropy) detailed while trimming distant scenery shadows & background grass.
          return {
            requested: quality,
            tier: 'high',
            dprCap: Math.min(nativeDpr, 1.1),
            shadowsEnabled: true,
            sceneryShadowsEnabled: false,
            propShadowDetail: false,
            shadowMapSize: 1024,
            grassCount: 360,
            flowerCount: 56,
            weatherParticleRatio: 0.65,
            tireVfxRatio: 0.75,
            enableBumpMaps: true,
            envSwayThrottleFrames: 3,
            dashRedrawIntervalMs: 60,
            shadowDistanceM: 32,
            propLodDistanceM: 60,
            trafficLodDistanceM: 66,
            farCullDistanceM: 160,
            skyCloudOctaves: 2,
            maxAnisotropyCap: 4,
            trafficUseClearcoat: true,
            cockpitLightBudget: 'full',
            cockpitDetailShadows: false,
            maxShadowCastingCars: 3,
            reflectionScale: 0.88,
          };
        }
        if (mobileTier === 'mid') {
          // Mid-range phones/tablets on High trim peripheral prop shadow passes & far clutter
          // while preserving full car clearcoat, cockpit lighting, and crisp nearby track detail.
          return {
            requested: quality,
            tier: 'high',
            dprCap: Math.min(nativeDpr, 1.25),
            shadowsEnabled: true,
            sceneryShadowsEnabled: true,
            propShadowDetail: false,
            shadowMapSize: 1024,
            grassCount: 540,
            flowerCount: 96,
            weatherParticleRatio: 0.78,
            tireVfxRatio: 0.82,
            enableBumpMaps: true,
            envSwayThrottleFrames: 2,
            dashRedrawIntervalMs: 55,
            shadowDistanceM: 38,
            propLodDistanceM: 70,
            trafficLodDistanceM: 70,
            farCullDistanceM: 185,
            skyCloudOctaves: 3,
            maxAnisotropyCap: 4,
            trafficUseClearcoat: true,
            cockpitLightBudget: 'full',
            cockpitDetailShadows: false,
            maxShadowCastingCars: 3,
            reflectionScale: 0.94,
          };
        }
        // High-end phones/tablets keep full mobile High richness while capping desktop 2048/1.75 bottlenecks.
        return {
          requested: quality,
          tier: 'high',
          dprCap: Math.min(nativeDpr, 1.35),
          shadowsEnabled: true,
          sceneryShadowsEnabled: true,
          propShadowDetail: true,
          shadowMapSize: 1024,
          grassCount: 720,
          flowerCount: 140,
          weatherParticleRatio: 0.85,
          tireVfxRatio: 0.85,
          enableBumpMaps: true,
          envSwayThrottleFrames: 2,
          dashRedrawIntervalMs: 52,
          shadowDistanceM: 38,
          propLodDistanceM: 76,
          trafficLodDistanceM: 74,
          farCullDistanceM: 200,
          skyCloudOctaves: 3,
          maxAnisotropyCap: 4,
          trafficUseClearcoat: true,
          cockpitLightBudget: 'full',
          cockpitDetailShadows: false,
          maxShadowCastingCars: 4,
          reflectionScale: 1.0,
        };
      }
      return {
        requested: quality,
        tier: 'high',
        dprCap: Math.min(nativeDpr, 1.75),
        shadowsEnabled: true,
        sceneryShadowsEnabled: true,
        propShadowDetail: true,
        shadowMapSize: 2048,
        grassCount: 1200,
        flowerCount: 260,
        weatherParticleRatio: 1.0,
        tireVfxRatio: 1.0,
        enableBumpMaps: true,
        envSwayThrottleFrames: 1,
        dashRedrawIntervalMs: 42,
        shadowDistanceM: 54,
        propLodDistanceM: 95,
        trafficLodDistanceM: 92,
        farCullDistanceM: 260,
        skyCloudOctaves: 4,
        maxAnisotropyCap: 8,
        trafficUseClearcoat: true,
        cockpitLightBudget: 'full',
        cockpitDetailShadows: false,
        maxShadowCastingCars: 6,
        reflectionScale: 1.0,
      };
    case 'ultra':
      if (mobile) {
        if (mobileTier === 'low') {
          // Mobile Ultra prioritizes the hero car, cockpit and nearby road. Distant
          // scenery shadows and excess particles are trimmed to avoid GPU spikes.
          return {
            requested: quality,
            tier: 'ultra',
            dprCap: Math.min(nativeDpr, 1.0),
            shadowsEnabled: true,
            sceneryShadowsEnabled: false,
            propShadowDetail: false,
            shadowMapSize: 1024,
            grassCount: 400,
            flowerCount: 64,
            weatherParticleRatio: 0.66,
            tireVfxRatio: 0.78,
            enableBumpMaps: true,
            envSwayThrottleFrames: 3,
            dashRedrawIntervalMs: 58,
            shadowDistanceM: 28,
            propLodDistanceM: 62,
            trafficLodDistanceM: 66,
            farCullDistanceM: 170,
            skyCloudOctaves: 3,
            maxAnisotropyCap: 4,
            trafficUseClearcoat: true,
            cockpitLightBudget: 'full',
            cockpitDetailShadows: false,
            maxShadowCastingCars: 2,
            reflectionScale: 0.84,
          };
        }
        if (mobileTier === 'mid') {
          return {
            requested: quality,
            tier: 'ultra',
            dprCap: Math.min(nativeDpr, 1.2),
            shadowsEnabled: true,
            sceneryShadowsEnabled: false,
            propShadowDetail: false,
            shadowMapSize: 1024,
            grassCount: 620,
            flowerCount: 110,
            weatherParticleRatio: 0.76,
            tireVfxRatio: 0.82,
            enableBumpMaps: true,
            envSwayThrottleFrames: 2,
            dashRedrawIntervalMs: 50,
            shadowDistanceM: 32,
            propLodDistanceM: 78,
            trafficLodDistanceM: 76,
            farCullDistanceM: 205,
            skyCloudOctaves: 3,
            maxAnisotropyCap: 6,
            trafficUseClearcoat: true,
            cockpitLightBudget: 'full',
            cockpitDetailShadows: false,
            maxShadowCastingCars: 3,
            reflectionScale: 0.94,
          };
        }
        // Flagship mobile Ultra keeps the richest nearby geometry and materials,
        // but caps the pixel workload and limits background shadow casting.
        return {
          requested: quality,
          tier: 'ultra',
          dprCap: Math.min(nativeDpr, 1.4),
          shadowsEnabled: true,
          sceneryShadowsEnabled: false,
          propShadowDetail: false,
          shadowMapSize: 1024,
          grassCount: 780,
          flowerCount: 155,
          weatherParticleRatio: 0.88,
          tireVfxRatio: 0.9,
          enableBumpMaps: true,
          envSwayThrottleFrames: 2,
          dashRedrawIntervalMs: 44,
          shadowDistanceM: 34,
          propLodDistanceM: 90,
          trafficLodDistanceM: 85,
          farCullDistanceM: 230,
          skyCloudOctaves: 4,
          maxAnisotropyCap: 8,
          trafficUseClearcoat: true,
          cockpitLightBudget: 'full',
          cockpitDetailShadows: false,
          maxShadowCastingCars: 4,
          reflectionScale: 1.0,
        };
      }
      return {
        requested: quality,
        tier: 'ultra',
        dprCap: Math.min(nativeDpr, 2.0),
        shadowsEnabled: true,
        sceneryShadowsEnabled: true,
        propShadowDetail: true,
        shadowMapSize: 2048,
        grassCount: 1600,
        flowerCount: 360,
        weatherParticleRatio: 1.0,
        tireVfxRatio: 1.0,
        enableBumpMaps: true,
        envSwayThrottleFrames: 1,
        dashRedrawIntervalMs: 32,
        shadowDistanceM: 68,
        propLodDistanceM: 120,
        trafficLodDistanceM: 115,
        farCullDistanceM: 320,
        skyCloudOctaves: 4,
        maxAnisotropyCap: 16,
        trafficUseClearcoat: true,
        cockpitLightBudget: 'full',
        cockpitDetailShadows: false,
        maxShadowCastingCars: 8,
        reflectionScale: 1.0,
      };
  }
}
