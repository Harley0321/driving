import type {
  BackgroundId,
  BackgroundPreset,
  HorizonMode,
  ScenarioId,
  TimeOfDayId,
  WeatherPreset,
} from '../types';
import {
  computeDynamicSunState,
  type ResolvedTimeOfDayId,
} from './sunSystem';

export const BACKGROUND_PRESETS: Record<BackgroundId, BackgroundPreset> = {
  alpine_day: {
    id: 'alpine_day',
    label: 'Alpine Valley',
    subtitle: 'Crisp Daylight · Snow Peaks',
    zenithHex: 0x2563a8,
    horizonHex: 0xbfe0f7,
    groundHex: 0x455f43,
    sunHex: 0xfff4dc,
    cloudHex: 0xf8fbff,
    sunDirection: [0.42, 0.56, -0.71],
    sunIntensity: 2.75,
    ambientIntensity: 1.4,
    hemiSkyHex: 0x9dd1ff,
    hemiGroundHex: 0x3b4d38,
    fogColorHex: 0xc5e0f5,
    fogBaseDensity: 0.0018,
    nightFactor: 0.0,
    cloudDensity: 0.42,
    terrainMode: 'grass',
    horizonMode: 'alpine',
    headlightDemand: 0.35,
    streetlampGlow: 0.0,
    previewGradient: 'linear-gradient(180deg, #2563a8 0%, #9ad0f5 58%, #3c5b3a 100%)',
  },
  golden_sunset: {
    id: 'golden_sunset',
    label: 'Golden Sunset',
    subtitle: 'Low Sun · Amber Dusk',
    zenithHex: 0x1d3461,
    horizonHex: 0xf58b4c,
    groundHex: 0x2f2533,
    sunHex: 0xffb347,
    cloudHex: 0xffc699,
    sunDirection: [-0.28, 0.13, -0.95],
    sunIntensity: 2.2,
    ambientIntensity: 0.92,
    hemiSkyHex: 0xf59e6c,
    hemiGroundHex: 0x2b2232,
    fogColorHex: 0xd98057,
    fogBaseDensity: 0.0026,
    nightFactor: 0.18,
    cloudDensity: 0.48,
    terrainMode: 'grass',
    horizonMode: 'sunset_ridge',
    headlightDemand: 2.2,
    streetlampGlow: 0.65,
    previewGradient: 'linear-gradient(180deg, #1d3461 0%, #c0567a 44%, #f58b4c 82%, #2c1e28 100%)',
  },
  coastal_pacific: {
    id: 'coastal_pacific',
    label: 'Coastal Pacific',
    subtitle: 'Ocean Horizon · Sea Cliffs',
    zenithHex: 0x2176ae,
    horizonHex: 0xc4eaf2,
    groundHex: 0x176273,
    sunHex: 0xfff8e6,
    cloudHex: 0xffffff,
    sunDirection: [0.58, 0.46, -0.67],
    sunIntensity: 2.65,
    ambientIntensity: 1.45,
    hemiSkyHex: 0xb6e6f5,
    hemiGroundHex: 0x2b5e6b,
    fogColorHex: 0xbfe6ef,
    fogBaseDensity: 0.002,
    nightFactor: 0.0,
    cloudDensity: 0.34,
    terrainMode: 'coastal',
    horizonMode: 'coastal_ocean',
    headlightDemand: 0.3,
    streetlampGlow: 0.0,
    previewGradient: 'linear-gradient(180deg, #2176ae 0%, #9ee0ec 55%, #126173 100%)',
  },
  night_city: {
    id: 'night_city',
    label: 'Night Metropolis',
    subtitle: 'Starry Sky · Lit Skyline',
    zenithHex: 0x050a18,
    horizonHex: 0x182b4d,
    groundHex: 0x090d16,
    sunHex: 0xdbeafe,
    cloudHex: 0x1f304f,
    sunDirection: [-0.36, 0.48, -0.8],
    sunIntensity: 0.55,
    ambientIntensity: 0.52,
    hemiSkyHex: 0x284375,
    hemiGroundHex: 0x111827,
    fogColorHex: 0x111e36,
    fogBaseDensity: 0.0032,
    nightFactor: 1.0,
    cloudDensity: 0.22,
    terrainMode: 'urban',
    horizonMode: 'skyline',
    headlightDemand: 5.2,
    streetlampGlow: 1.0,
    previewGradient: 'linear-gradient(180deg, #050a18 0%, #182b4d 68%, #f59e0b 88%, #0c121e 100%)',
  },
  desert_canyon: {
    id: 'desert_canyon',
    label: 'Desert Canyon',
    subtitle: 'Red Mesas · Arid Horizon',
    zenithHex: 0x246eb9,
    horizonHex: 0xf4cfa3,
    groundHex: 0x8f5d38,
    sunHex: 0xffe4b5,
    cloudHex: 0xfff0db,
    sunDirection: [0.46, 0.52, -0.72],
    sunIntensity: 2.9,
    ambientIntensity: 1.32,
    hemiSkyHex: 0x99d1ff,
    hemiGroundHex: 0x8a5434,
    fogColorHex: 0xebd0ad,
    fogBaseDensity: 0.0021,
    nightFactor: 0.0,
    cloudDensity: 0.16,
    terrainMode: 'desert',
    horizonMode: 'canyon',
    headlightDemand: 0.25,
    streetlampGlow: 0.0,
    previewGradient: 'linear-gradient(180deg, #246eb9 0%, #f4cfa3 62%, #8f4f2f 100%)',
  },
  misty_valley: {
    id: 'misty_valley',
    label: 'Misty Highlands',
    subtitle: 'Overcast Dawn · Pine Ridges',
    zenithHex: 0x52677d,
    horizonHex: 0xb6c5d1,
    groundHex: 0x304238,
    sunHex: 0xe6eef5,
    cloudHex: 0xd0dbe3,
    sunDirection: [0.18, 0.36, -0.92],
    sunIntensity: 1.35,
    ambientIntensity: 1.28,
    hemiSkyHex: 0xaabbc9,
    hemiGroundHex: 0x2e3b33,
    fogColorHex: 0xaebcc7,
    fogBaseDensity: 0.0052,
    nightFactor: 0.05,
    cloudDensity: 0.72,
    terrainMode: 'grass',
    horizonMode: 'misty_ridge',
    headlightDemand: 1.8,
    streetlampGlow: 0.35,
    previewGradient: 'linear-gradient(180deg, #52677d 0%, #b6c5d1 60%, #2f4237 100%)',
  },
};

export const BACKGROUND_ORDER: BackgroundId[] = [
  'alpine_day',
  'golden_sunset',
  'coastal_pacific',
  'night_city',
  'desert_canyon',
  'misty_valley',
];

export const SCENARIO_DEFAULT_BACKGROUNDS: Record<ScenarioId, BackgroundId> = {
  tutorial: 'alpine_day',
  city: 'night_city',
  hills: 'coastal_pacific',
  highway: 'golden_sunset',
  race: 'alpine_day',
};

export interface EffectiveAtmosphere {
  zenithHex: number;
  horizonHex: number;
  groundHex: number;
  sunHex: number;
  cloudHex: number;
  fogColorHex: number;
  fogDensity: number;
  fogBlend: number;
  sunDirection: [number, number, number];
  sunKelvin: number;
  solarClockLabel: string;
  solarElevationDeg: number;
  effectiveTimeOfDayId: ResolvedTimeOfDayId;
  sunIntensity: number;
  ambientIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  cloudDensity: number;
  nightFactor: number;
  headlightIntensity: number;
  streetlampGlow: number;
}

export function lerpHexColor(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * clamped);
  const g = Math.round(ag + (bg - ag) * clamped);
  const bl = Math.round(ab + (bb - ab) * clamped);
  return (r << 16) | (g << 8) | bl;
}

/**
 * Combines a realistic background biome, dynamic solar time of day, and active weather physics/visibility.
 */
export function computeEffectiveAtmosphere(
  bg: BackgroundPreset,
  weather: WeatherPreset,
  timeOfDay: TimeOfDayId = 'auto'
): EffectiveAtmosphere {
  const sunState = computeDynamicSunState({
    timeOfDay,
    background: bg,
    weather,
  });

  const isClear = weather.id === 'clear';
  const weatherTintWeight =
    weather.id === 'fog'
      ? 0.72
      : weather.id === 'rain'
        ? 0.56
        : weather.id === 'snow'
          ? 0.52
          : 0.0;

  // Keep night atmosphere authentically dark even under rain/fog/snow
  const nightPreservation = 1 - sunState.nightFactor * 0.86;
  const tintWeight = weatherTintWeight * nightPreservation;

  const zenithHex = isClear
    ? sunState.zenithHex
    : lerpHexColor(sunState.zenithHex, weather.skyColorHex, tintWeight);
  const horizonHex = isClear
    ? sunState.horizonHex
    : lerpHexColor(sunState.horizonHex, weather.fogColorHex, tintWeight);
  const fogColorHex = isClear
    ? sunState.fogColorHex
    : lerpHexColor(
        sunState.fogColorHex,
        weather.fogColorHex,
        Math.min(0.88, tintWeight + 0.14 * nightPreservation)
      );
  const hemiSkyHex = isClear
    ? sunState.hemiSkyHex
    : lerpHexColor(sunState.hemiSkyHex, weather.skyColorHex, tintWeight * 0.85);

  const weatherSunScale =
    weather.id === 'clear'
      ? 1.0
      : weather.id === 'snow'
        ? 0.62
        : weather.id === 'rain'
          ? 0.45
          : 0.34;
  const weatherAmbientScale =
    weather.id === 'clear'
      ? 1.0
      : weather.id === 'snow'
        ? 0.94
        : weather.id === 'fog'
          ? 0.86
          : 0.75;

  const fogDensity =
    weather.id === 'clear'
      ? sunState.fogBaseDensity
      : Math.max(sunState.fogBaseDensity, weather.fogDensity);

  const fogBlend =
    weather.id === 'fog'
      ? 0.74
      : weather.id === 'rain'
        ? 0.42
        : weather.id === 'snow'
          ? 0.46
          : 0.08;

  const cloudDensity = Math.min(
    0.96,
    sunState.cloudDensity +
      (weather.id === 'rain' ? 0.46 : weather.id === 'snow' ? 0.4 : weather.id === 'fog' ? 0.35 : 0)
  );

  const weatherHeadlight =
    weather.id === 'fog' ? 4.2 : weather.id === 'rain' || weather.id === 'snow' ? 2.4 : 0.3;

  return {
    zenithHex,
    horizonHex,
    groundHex: sunState.groundHex,
    sunHex: isClear
      ? sunState.sunHex
      : lerpHexColor(sunState.sunHex, weather.fogColorHex, tintWeight * 0.5),
    cloudHex: isClear
      ? sunState.cloudHex
      : lerpHexColor(sunState.cloudHex, weather.fogColorHex, Math.min(0.8, tintWeight + 0.1)),
    fogColorHex,
    fogDensity,
    fogBlend,
    sunDirection: sunState.sunDirection,
    sunKelvin: sunState.kelvin,
    solarClockLabel: sunState.clockLabel,
    solarElevationDeg: sunState.elevationDeg,
    effectiveTimeOfDayId: sunState.effectiveTimeId,
    sunIntensity: Number((sunState.sunIntensity * weatherSunScale).toFixed(3)),
    ambientIntensity: Number((sunState.ambientIntensity * weatherAmbientScale).toFixed(3)),
    hemiSkyHex,
    hemiGroundHex: sunState.hemiGroundHex,
    cloudDensity: Number(cloudDensity.toFixed(3)),
    nightFactor: sunState.nightFactor,
    headlightIntensity: Number(Math.max(sunState.headlightDemand, weatherHeadlight).toFixed(2)),
    streetlampGlow: Math.min(
      1,
      Math.max(sunState.streetlampGlow, weather.id === 'fog' ? 0.8 : weather.id === 'rain' ? 0.65 : 0)
    ),
  };
}

/**
 * Deterministic multi-octave horizon silhouette height (in meters) around 360 degrees.
 */
export function computeRidgeHeight(
  angleRad: number,
  mode: HorizonMode,
  tier: 'inner' | 'outer'
): number {
  const phase = tier === 'outer' ? 1.37 : 0.0;
  const a = angleRad + phase;

  if (mode === 'canyon') {
    // Stepped flat-top sandstone mesas
    const raw =
      0.5 +
      0.32 * Math.sin(a * 3 + 0.4) +
      0.18 * Math.cos(a * 7 - 0.9) +
      0.12 * Math.sin(a * 13);
    const plateau = Math.min(1, Math.max(0.15, Math.round(raw * 4.5) / 4.5));
    return (tier === 'outer' ? 32 : 20) * plateau + 4;
  }

  if (mode === 'coastal_ocean') {
    // Open ocean on the east/right side (cos(a) > 0.15); coastal cliffs on the west/left
    const rightOpen = Math.sin(angleRad);
    if (rightOpen > 0.05) {
      return 0.4;
    }
    const cliffBlend = Math.min(1, Math.max(0, (-rightOpen - 0.05) * 1.4));
    const ridge =
      14 +
      9 * Math.sin(a * 4 + 0.7) +
      5 * Math.cos(a * 9 - 0.3) +
      2.5 * Math.sin(a * 17);
    return Math.max(0.5, cliffBlend * ridge * (tier === 'outer' ? 1.25 : 0.95));
  }

  if (mode === 'skyline') {
    // Low rolling distant foothills behind skyscrapers
    const hills = 7 + 3.5 * Math.sin(a * 5 + 1.1) + 2.2 * Math.cos(a * 11);
    return Math.max(2, hills * (tier === 'outer' ? 1.2 : 0.85));
  }

  // Alpine, sunset_ridge, misty_ridge: dramatic multi-harmonic mountain ranges
  const basePeak =
    Math.abs(Math.sin(a * 3 + 0.25)) * 18 +
    Math.abs(Math.cos(a * 5 - 0.6)) * 11 +
    Math.sin(a * 11 + 1.4) * 4.2 +
    Math.cos(a * 19) * 1.8;

  const scale =
    mode === 'alpine'
      ? tier === 'outer'
        ? 1.35
        : 0.88
      : mode === 'sunset_ridge'
        ? tier === 'outer'
          ? 1.1
          : 0.72
        : tier === 'outer'
          ? 1.0
          : 0.68;

  return Math.max(3, (6 + basePeak) * scale);
}

/**
 * Vertex tint RGB [0..1] for distant ridge silhouettes by normalized elevation.
 */
export function computeRidgeColor(
  heightNorm: number,
  mode: HorizonMode,
  snowyWeather: boolean
): [number, number, number] {
  const h = Math.max(0, Math.min(1, heightNorm));
  if (mode === 'canyon') {
    // Layered terracotta sandstone strata
    const r = 0.52 + h * 0.24;
    const g = 0.27 + h * 0.16;
    const b = 0.16 + h * 0.1;
    return [r, g, b];
  }
  if (mode === 'sunset_ridge') {
    const r = 0.2 + h * 0.16;
    const g = 0.14 + h * 0.08;
    const b = 0.24 + h * 0.08;
    return [r, g, b];
  }
  if (mode === 'skyline') {
    return [0.07 + h * 0.04, 0.1 + h * 0.05, 0.16 + h * 0.08];
  }
  if (mode === 'coastal_ocean') {
    return [0.22 + h * 0.16, 0.31 + h * 0.14, 0.26 + h * 0.1];
  }
  // Alpine & misty ridges: forested foothills -> granite -> snow caps
  const snowThreshold = snowyWeather ? 0.32 : mode === 'alpine' ? 0.64 : 0.78;
  if (h > snowThreshold) {
    const blend = Math.min(1, (h - snowThreshold) / 0.18);
    return [
      0.34 + blend * 0.56,
      0.38 + blend * 0.54,
      0.42 + blend * 0.54,
    ];
  }
  return [0.16 + h * 0.18, 0.24 + h * 0.15, 0.21 + h * 0.18];
}
