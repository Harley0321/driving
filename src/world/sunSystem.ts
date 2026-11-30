import type {
  BackgroundId,
  BackgroundPreset,
  TimeOfDayId,
  TimeOfDayPreset,
  WeatherPreset,
} from '../types';

export type ResolvedTimeOfDayId = Exclude<TimeOfDayId, 'auto'>;

export const TIME_OF_DAY_ORDER: TimeOfDayId[] = [
  'auto',
  'dawn',
  'morning',
  'noon',
  'golden_hour',
  'dusk',
  'night',
];

export const TIME_OF_DAY_PRESETS: Record<TimeOfDayId, TimeOfDayPreset> = {
  auto: {
    id: 'auto',
    label: 'Biome Auto',
    shortLabel: 'Auto',
    clockLabel: 'Auto',
    elevationDeg: 34,
    azimuthDeg: 145,
    kelvin: 5400,
    previewGradient:
      'linear-gradient(135deg, #38bdf8 0%, #fbbf24 55%, #1e293b 100%)',
  },
  dawn: {
    id: 'dawn',
    label: 'Early Dawn',
    shortLabel: 'Dawn',
    clockLabel: '06:15',
    elevationDeg: 7.5,
    azimuthDeg: 114,
    kelvin: 2450,
    previewGradient:
      'linear-gradient(180deg, #243b6b 0%, #c07b82 48%, #f4a574 100%)',
  },
  morning: {
    id: 'morning',
    label: 'Crisp Morning',
    shortLabel: 'Morning',
    clockLabel: '09:15',
    elevationDeg: 33,
    azimuthDeg: 138,
    kelvin: 4850,
    previewGradient:
      'linear-gradient(180deg, #2867b2 0%, #86c5f5 62%, #d8ecfc 100%)',
  },
  noon: {
    id: 'noon',
    label: 'Solar Noon',
    shortLabel: 'Noon',
    clockLabel: '12:30',
    elevationDeg: 68,
    azimuthDeg: 174,
    kelvin: 6200,
    previewGradient:
      'linear-gradient(180deg, #1b5eb8 0%, #74bff8 56%, #cfeafc 100%)',
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour',
    shortLabel: 'Golden',
    clockLabel: '17:50',
    elevationDeg: 9.5,
    azimuthDeg: 220,
    kelvin: 2700,
    previewGradient:
      'linear-gradient(180deg, #1e3868 0%, #bf5c6e 46%, #f58c49 100%)',
  },
  dusk: {
    id: 'dusk',
    label: 'Blue Dusk',
    shortLabel: 'Dusk',
    clockLabel: '19:20',
    elevationDeg: 3.0,
    azimuthDeg: 240,
    kelvin: 2150,
    previewGradient:
      'linear-gradient(180deg, #111b3b 0%, #5c4470 50%, #c75650 100%)',
  },
  night: {
    id: 'night',
    label: 'Starry Night',
    shortLabel: 'Night',
    clockLabel: '22:45',
    elevationDeg: 29,
    azimuthDeg: 204,
    kelvin: 8800,
    previewGradient:
      'linear-gradient(180deg, #040917 0%, #142544 65%, #274472 100%)',
  },
};

export const BACKGROUND_DEFAULT_TIMES: Record<
  BackgroundId,
  ResolvedTimeOfDayId
> = {
  alpine_day: 'morning',
  mountain_pass: 'morning',
  coastal_pacific: 'noon',
  snow_peaks: 'morning',
  desert_canyon: 'noon',
  golden_sunset: 'golden_hour',
  misty_valley: 'dawn',
  night_city: 'night',
};

interface SolarPalettePreset {
  zenithHex: number;
  horizonHex: number;
  groundTintHex: number;
  cloudHex: number;
  fogColorHex: number;
  hemiSkyHex: number;
  hemiGroundTintHex: number;
  baseSunIntensity: number;
  baseAmbientIntensity: number;
  fogDensityOffset: number;
  nightFactor: number;
  cloudDensity: number;
  headlightDemand: number;
  streetlampGlow: number;
}

const SOLAR_PALETTES: Record<ResolvedTimeOfDayId, SolarPalettePreset> = {
  dawn: {
    zenithHex: 0x243b6b,
    horizonHex: 0xf4a574,
    groundTintHex: 0x2b242c,
    cloudHex: 0xffd2b3,
    fogColorHex: 0xd9997b,
    hemiSkyHex: 0x9cb5df,
    hemiGroundTintHex: 0x2c2529,
    baseSunIntensity: 1.72,
    baseAmbientIntensity: 0.96,
    fogDensityOffset: 0.0005,
    nightFactor: 0.22,
    cloudDensity: 0.44,
    headlightDemand: 2.1,
    streetlampGlow: 0.56,
  },
  morning: {
    zenithHex: 0x2666b0,
    horizonHex: 0xc5e3f8,
    groundTintHex: 0x3b533b,
    cloudHex: 0xf9fcff,
    fogColorHex: 0xc5e1f4,
    hemiSkyHex: 0xa4d4ff,
    hemiGroundTintHex: 0x394b38,
    baseSunIntensity: 2.58,
    baseAmbientIntensity: 1.38,
    fogDensityOffset: 0.0,
    nightFactor: 0.0,
    cloudDensity: 0.38,
    headlightDemand: 0.4,
    streetlampGlow: 0.0,
  },
  noon: {
    zenithHex: 0x1b5eb8,
    horizonHex: 0xbde1fb,
    groundTintHex: 0x456044,
    cloudHex: 0xffffff,
    fogColorHex: 0xc6e2f7,
    hemiSkyHex: 0xb8e0ff,
    hemiGroundTintHex: 0x435640,
    baseSunIntensity: 3.05,
    baseAmbientIntensity: 1.54,
    fogDensityOffset: -0.0003,
    nightFactor: 0.0,
    cloudDensity: 0.32,
    headlightDemand: 0.25,
    streetlampGlow: 0.0,
  },
  golden_hour: {
    zenithHex: 0x1d3663,
    horizonHex: 0xf58b4c,
    groundTintHex: 0x312633,
    cloudHex: 0xffc699,
    fogColorHex: 0xd98057,
    hemiSkyHex: 0xf59e6c,
    hemiGroundTintHex: 0x2e2432,
    baseSunIntensity: 2.15,
    baseAmbientIntensity: 0.94,
    fogDensityOffset: 0.0006,
    nightFactor: 0.18,
    cloudDensity: 0.48,
    headlightDemand: 2.35,
    streetlampGlow: 0.68,
  },
  dusk: {
    zenithHex: 0x101a38,
    horizonHex: 0xc75650,
    groundTintHex: 0x181724,
    cloudHex: 0x8b6178,
    fogColorHex: 0x5c3c50,
    hemiSkyHex: 0x5b6499,
    hemiGroundTintHex: 0x181826,
    baseSunIntensity: 1.05,
    baseAmbientIntensity: 0.68,
    fogDensityOffset: 0.0011,
    nightFactor: 0.56,
    cloudDensity: 0.36,
    headlightDemand: 4.1,
    streetlampGlow: 0.9,
  },
  night: {
    zenithHex: 0x040917,
    horizonHex: 0x16284a,
    groundTintHex: 0x090e18,
    cloudHex: 0x1d2d4a,
    fogColorHex: 0x0f1c33,
    hemiSkyHex: 0x274275,
    hemiGroundTintHex: 0x0e1421,
    baseSunIntensity: 0.56,
    baseAmbientIntensity: 0.52,
    fogDensityOffset: 0.0012,
    nightFactor: 1.0,
    cloudDensity: 0.22,
    headlightDemand: 5.3,
    streetlampGlow: 1.0,
  },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function mixHex(a: number, b: number, t: number): number {
  const c = clamp(t, 0, 1);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * c);
  const g = Math.round(ag + (bg - ag) * c);
  const bl = Math.round(ab + (bb - ab) * c);
  return (r << 16) | (g << 8) | bl;
}

/**
 * Converts a Planckian blackbody color temperature in Kelvin (1500K - 12000K)
 * into a crisp sRGB 0xRRGGBB hex value using Tanner Helland's approximation.
 */
export function kelvinToHex(kelvin: number): number {
  const temp = clamp(kelvin, 1200, 15000) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const ri = Math.round(clamp(r, 0, 255));
  const gi = Math.round(clamp(g, 0, 255));
  const bi = Math.round(clamp(b, 0, 255));
  return (ri << 16) | (gi << 8) | bi;
}

/**
 * Converts solar elevation and azimuth (degrees) into a unit 3D sky vector.
 * Azimuth 180 deg aims straight down the forward (-Z) driving corridor;
 * <180 deg sits east/right (+X), >180 deg sits west/left (-X).
 */
export function computeSolarDirection(
  elevationDeg: number,
  azimuthDeg: number
): [number, number, number] {
  const el = (clamp(elevationDeg, -15, 89) * Math.PI) / 180;
  const az = (azimuthDeg * Math.PI) / 180;
  const cosEl = Math.cos(el);
  const x = cosEl * Math.sin(az);
  const y = Math.sin(el);
  const z = cosEl * Math.cos(az);
  const len = Math.hypot(x, y, z) || 1;
  return [
    Number((x / len).toFixed(4)),
    Number((y / len).toFixed(4)),
    Number((z / len).toFixed(4)),
  ];
}

export function resolveEffectiveTimeOfDayId(
  timeOfDay: TimeOfDayId,
  backgroundId: BackgroundId
): ResolvedTimeOfDayId {
  return timeOfDay === 'auto'
    ? (BACKGROUND_DEFAULT_TIMES[backgroundId] ?? 'morning')
    : timeOfDay;
}

export interface DynamicSunState {
  requestedTimeId: TimeOfDayId;
  effectiveTimeId: ResolvedTimeOfDayId;
  clockLabel: string;
  kelvin: number;
  elevationDeg: number;
  azimuthDeg: number;
  sunDirection: [number, number, number];
  sunHex: number;
  sunIntensity: number;
  ambientIntensity: number;
  zenithHex: number;
  horizonHex: number;
  groundHex: number;
  cloudHex: number;
  fogColorHex: number;
  fogBaseDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  cloudDensity: number;
  nightFactor: number;
  headlightDemand: number;
  streetlampGlow: number;
}

/**
 * Computes the complete dynamic sun geometry, color temperature, atmospheric sky
 * colors, and night/streetlamp demands from the requested Time of Day + biome.
 */
export function computeDynamicSunState(params: {
  timeOfDay: TimeOfDayId;
  background: BackgroundPreset;
  weather: WeatherPreset;
}): DynamicSunState {
  const {timeOfDay, background, weather} = params;
  const effectiveTimeId = resolveEffectiveTimeOfDayId(timeOfDay, background.id);
  const timePreset = TIME_OF_DAY_PRESETS[effectiveTimeId];

  // When set to Auto, preserve each biome's signature artistic lighting & direction
  // while exposing coherent solar metadata for UI telemetry & shadow tuning.
  if (timeOfDay === 'auto') {
    const [sx, sy, sz] = background.sunDirection;
    const mag = Math.hypot(sx, sy, sz) || 1;
    const ny = sy / mag;
    const derivedElevDeg = Number(
      ((Math.asin(clamp(ny, -1, 1)) * 180) / Math.PI).toFixed(1)
    );
    const derivedAzDeg = Number(
      (((Math.atan2(sx / mag, sz / mag) * 180) / Math.PI + 360) % 360).toFixed(1)
    );
    return {
      requestedTimeId: 'auto',
      effectiveTimeId,
      clockLabel: timePreset.clockLabel,
      kelvin: timePreset.kelvin,
      elevationDeg: derivedElevDeg,
      azimuthDeg: derivedAzDeg,
      sunDirection: [
        Number((sx / mag).toFixed(4)),
        Number((sy / mag).toFixed(4)),
        Number((sz / mag).toFixed(4)),
      ],
      sunHex: background.sunHex,
      sunIntensity: background.sunIntensity,
      ambientIntensity: background.ambientIntensity,
      zenithHex: background.zenithHex,
      horizonHex: background.horizonHex,
      groundHex: background.groundHex,
      cloudHex: background.cloudHex,
      fogColorHex: background.fogColorHex,
      fogBaseDensity: background.fogBaseDensity,
      hemiSkyHex: background.hemiSkyHex,
      hemiGroundHex: background.hemiGroundHex,
      cloudDensity: background.cloudDensity,
      nightFactor: background.nightFactor,
      headlightDemand: background.headlightDemand,
      streetlampGlow: background.streetlampGlow,
    };
  }

  const palette = SOLAR_PALETTES[effectiveTimeId];
  const sunDirection = computeSolarDirection(
    timePreset.elevationDeg,
    timePreset.azimuthDeg
  );

  // Physical Kelvin blackbody hue, cooled slightly into silver-blue at night or snow, warmed in desert air
  let sunHex = kelvinToHex(timePreset.kelvin);
  if (effectiveTimeId === 'night') {
    sunHex = mixHex(sunHex, 0xdbeafe, 0.38);
  } else if (background.terrainMode === 'snow' && palette.nightFactor < 0.45) {
    sunHex = mixHex(sunHex, 0xf0f7ff, 0.28);
  } else if (background.terrainMode === 'desert' && palette.nightFactor < 0.5) {
    sunHex = mixHex(sunHex, 0xffe4b5, 0.14);
  }

  // Elevation & biome air-mass solar intensity curve
  const biomeSunScale =
    background.terrainMode === 'desert'
      ? 1.07
      : background.terrainMode === 'snow'
        ? 1.04
        : background.horizonMode === 'misty_ridge'
          ? 0.8
          : background.terrainMode === 'coastal'
            ? 1.02
            : 1.0;

  const weatherAttenuation = weather.id === 'clear' ? 1.0 : 0.94;
  const sunIntensity = Number(
    (palette.baseSunIntensity * biomeSunScale * weatherAttenuation).toFixed(3)
  );
  const ambientIntensity = Number(
    (
      palette.baseAmbientIntensity *
      (background.terrainMode === 'snow'
        ? 1.12
        : background.horizonMode === 'misty_ridge'
          ? 0.96
          : 1.0)
    ).toFixed(3)
  );

  // Preserve subtle biome character on terrain & sky while cleanly expressing time of day
  const isMisty = background.horizonMode === 'misty_ridge';
  const zenithHex = isMisty
    ? mixHex(palette.zenithHex, 0x5c6d7e, 0.25 * (1 - palette.nightFactor))
    : background.terrainMode === 'snow' && palette.nightFactor < 0.35
      ? mixHex(palette.zenithHex, 0x5d84b0, 0.22)
      : palette.zenithHex;
  const horizonHex = isMisty
    ? mixHex(palette.horizonHex, 0xb6c5d1, 0.28 * (1 - palette.nightFactor))
    : background.terrainMode === 'desert' && palette.nightFactor < 0.35
      ? mixHex(palette.horizonHex, 0xf2cfa5, 0.28)
      : background.terrainMode === 'snow' && palette.nightFactor < 0.35
        ? mixHex(palette.horizonHex, 0xdcebf7, 0.34)
        : palette.horizonHex;

  const groundHex = mixHex(
    background.groundHex,
    palette.groundTintHex,
    clamp(0.18 + palette.nightFactor * 0.74, 0, 0.94)
  );
  const hemiGroundHex = mixHex(
    background.hemiGroundHex,
    palette.hemiGroundTintHex,
    clamp(0.24 + palette.nightFactor * 0.72, 0, 0.94)
  );
  const hemiSkyHex = isMisty
    ? mixHex(palette.hemiSkyHex, 0xaabbc9, 0.25 * (1 - palette.nightFactor))
    : background.terrainMode === 'snow' && palette.nightFactor < 0.35
      ? mixHex(palette.hemiSkyHex, 0xdbeafe, 0.28)
      : palette.hemiSkyHex;

  const fogBaseDensity = clamp(
    background.fogBaseDensity + palette.fogDensityOffset,
    0.0014,
    0.0068
  );
  const cloudDensity = clamp(
    background.cloudDensity * 0.4 + palette.cloudDensity * 0.6,
    0.12,
    0.92
  );

  return {
    requestedTimeId: timeOfDay,
    effectiveTimeId,
    clockLabel: timePreset.clockLabel,
    kelvin: timePreset.kelvin,
    elevationDeg: timePreset.elevationDeg,
    azimuthDeg: timePreset.azimuthDeg,
    sunDirection,
    sunHex,
    sunIntensity,
    ambientIntensity,
    zenithHex,
    horizonHex,
    groundHex,
    cloudHex: palette.cloudHex,
    fogColorHex: palette.fogColorHex,
    fogBaseDensity,
    hemiSkyHex,
    hemiGroundHex,
    cloudDensity,
    nightFactor: palette.nightFactor,
    headlightDemand: palette.headlightDemand,
    streetlampGlow: palette.streetlampGlow,
  };
}
