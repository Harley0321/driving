export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedGraphicsTier = 'low' | 'medium' | 'high';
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
  shadowMapSize: number;
  grassCount: number;
  flowerCount: number;
  weatherParticleRatio: number;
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
}

export const DRIVING_SETTINGS_STORAGE_KEY = 'clutchcraft_xr_driving_settings_v1';

export const DEFAULT_DRIVING_SETTINGS: DrivingSettings = {
  steeringSensitivity: 1.0,
  tireGripMultiplier: 1.0,
  driftStrength: 1.0,
  graphicsQuality: 'auto',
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
];

export const GRAPHICS_QUALITY_LABELS: Record<GraphicsQuality, string> = {
  auto: 'Auto',
  low: 'Low (60 FPS)',
  high: 'High',
  medium: 'Medium',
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
    q === 'low' || q === 'medium' || q === 'high' || q === 'auto' ? q : 'auto';

  const clutchAssist = Boolean(raw.clutchAssist);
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
  devicePixelRatio?: number;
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

  if (hint.isSoftwareGl) {
    return {
      requested: quality,
      tier: 'low',
      dprCap: 0.65,
      shadowsEnabled: false,
      shadowMapSize: 512,
      grassCount: 0,
      flowerCount: 0,
      weatherParticleRatio: 0.35,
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
    };
  }

  let tier: ResolvedGraphicsTier;
  if (quality === 'auto') {
    const mobile = hint.isMobileOrTablet ?? detectMobileOrTabletDevice();
    const cores =
      hint.hardwareConcurrency ??
      (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 8 : 8);
    if (mobile) {
      // Preserve shadows, reflections, and foreground richness on all phones/tablets via LODs
      tier = 'medium';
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
        shadowMapSize: 512,
        grassCount: 0,
        flowerCount: 0,
        weatherParticleRatio: 0.38,
        enableBumpMaps: false,
        envSwayThrottleFrames: 3,
        dashRedrawIntervalMs: 75,
        shadowDistanceM: 20,
        propLodDistanceM: 42,
        trafficLodDistanceM: 40,
        farCullDistanceM: 105,
        skyCloudOctaves: 2,
        maxAnisotropyCap: 2,
        trafficUseClearcoat: false,
        cockpitLightBudget: 'balanced',
        cockpitDetailShadows: false,
      };
    case 'medium':
      return {
        requested: quality,
        tier: 'medium',
        dprCap: Math.min(nativeDpr, 1.5),
        shadowsEnabled: true,
        shadowMapSize: 1024,
        grassCount: 440,
        flowerCount: 100,
        weatherParticleRatio: 0.72,
        enableBumpMaps: true,
        envSwayThrottleFrames: 2,
        dashRedrawIntervalMs: 56,
        shadowDistanceM: 34,
        propLodDistanceM: 62,
        trafficLodDistanceM: 60,
        farCullDistanceM: 145,
        skyCloudOctaves: 3,
        maxAnisotropyCap: 4,
        trafficUseClearcoat: false,
        cockpitLightBudget: 'balanced',
        cockpitDetailShadows: false,
      };
    case 'high':
      return {
        requested: quality,
        tier: 'high',
        dprCap: Math.min(nativeDpr, 1.75),
        shadowsEnabled: true,
        shadowMapSize: 2048,
        grassCount: 1200,
        flowerCount: 260,
        weatherParticleRatio: 1.0,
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
        cockpitDetailShadows: true,
      };
  }
}
