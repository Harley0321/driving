import type {
  BackgroundId,
  BackgroundPreset,
  HorizonMode,
  RaceTrackId,
  TerrainMode,
  WeatherId,
} from '../types';
import type {TreeSpecies} from './trees';

export type RaceLandmarkId =
  | 'spa_ardenne_tower'
  | 'nurburgring_eifel_castle'
  | 'lemans_dunlop_bridge'
  | 'suzuka_ferris_wheel'
  | 'bathurst_panorama_sign'
  | 'interlagos_sao_paulo_lake'
  | 'laguna_corkscrew_crest'
  | 'monza_royal_grandstand'
  | 'silverstone_airfield_tower'
  | 'cota_observation_spire';

export interface RaceEnvironmentSpec {
  trackId: RaceTrackId;
  locationLabel: string;
  backdropSummary: string;
  backgroundId: BackgroundId;
  terrainMode: TerrainMode;
  horizonMode: HorizonMode;
  treeSpeciesPool: readonly [TreeSpecies, TreeSpecies];
  foliageTintHex: number;
  grassTintHex: number;
  flowerTintHex: number;
  kerbPrimaryHex: string;
  kerbSecondaryHex: string;
  zenithHex: number;
  horizonHex: number;
  groundHex: number;
  fogColorHex: number;
  ridgeBaseRgb: readonly [number, number, number];
  ridgePeakRgb: readonly [number, number, number];
  showLake: boolean;
  lakeColorHex: number;
  showSkyline: boolean;
  landmarkId: RaceLandmarkId;
  landmarkLabel: string;
}

export const RACE_ENVIRONMENTS: Record<RaceTrackId, RaceEnvironmentSpec> = {
  spa: {
    trackId: 'spa',
    locationLabel: 'Pinehurst Ridge · Pine Valley',
    backdropSummary: 'Misty pine valley ridges, Pinecrest Ring timing tower, red & gold kerbs',
    backgroundId: 'misty_valley',
    terrainMode: 'grass',
    horizonMode: 'misty_ridge',
    treeSpeciesPool: ['pine', 'pine'],
    foliageTintHex: 0x3b6339,
    grassTintHex: 0x5c8040,
    flowerTintHex: 0xfffbeb,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#facc15',
    zenithHex: 0x3b5875,
    horizonHex: 0xb7c9d8,
    groundHex: 0x2b3e2d,
    fogColorHex: 0xaabcc9,
    ridgeBaseRgb: [0.14, 0.24, 0.17],
    ridgePeakRgb: [0.24, 0.36, 0.29],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'spa_ardenne_tower',
    landmarkLabel: 'Pinecrest Ring Timing Tower & Pine Stand',
  },
  nurburgring: {
    trackId: 'nurburgring',
    locationLabel: 'Stonecrest Highlands',
    backdropSummary: 'Dense mountain pines, Stonecrest hilltop citadel, red & white kerbs',
    backgroundId: 'misty_valley',
    terrainMode: 'grass',
    horizonMode: 'alpine',
    treeSpeciesPool: ['pine', 'broadleaf'],
    foliageTintHex: 0x2f5a30,
    grassTintHex: 0x4f7836,
    flowerTintHex: 0xfef9c3,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#f8fafc',
    zenithHex: 0x2e4e6e,
    horizonHex: 0xacc2d4,
    groundHex: 0x283828,
    fogColorHex: 0x9fb4c4,
    ridgeBaseRgb: [0.12, 0.22, 0.16],
    ridgePeakRgb: [0.27, 0.36, 0.30],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'nurburgring_eifel_castle',
    landmarkLabel: 'Stonecrest Hilltop Citadel',
  },
  lemans: {
    trackId: 'lemans',
    locationLabel: 'Golden Mesa · Westbound Plains',
    backdropSummary: 'Golden dusk plains, sweeping pine avenues, Sunridge Speedway arch bridge',
    backgroundId: 'golden_sunset',
    terrainMode: 'grass',
    horizonMode: 'sunset_ridge',
    treeSpeciesPool: ['pine', 'broadleaf'],
    foliageTintHex: 0x4b7438,
    grassTintHex: 0x718d44,
    flowerTintHex: 0xfde68a,
    kerbPrimaryHex: '#2563eb',
    kerbSecondaryHex: '#facc15',
    zenithHex: 0x1c3563,
    horizonHex: 0xf39252,
    groundHex: 0x352c26,
    fogColorHex: 0xd9875c,
    ridgeBaseRgb: [0.18, 0.17, 0.22],
    ridgePeakRgb: [0.34, 0.23, 0.26],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'lemans_dunlop_bridge',
    landmarkLabel: 'Sunridge Arch Footbridge & Grandstand',
  },
  suzuka: {
    trackId: 'suzuka',
    locationLabel: 'Blossom Ridge · Alpine Valley',
    backdropSummary: 'Cedar & blossom hills, Helix Loop Ferris wheel, crossover grandstands',
    backgroundId: 'alpine_day',
    terrainMode: 'grass',
    horizonMode: 'alpine',
    treeSpeciesPool: ['broadleaf', 'pine'],
    foliageTintHex: 0xf7b2c8,
    grassTintHex: 0x629648,
    flowerTintHex: 0xfbcfe8,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#f8fafc',
    zenithHex: 0x2468ad,
    horizonHex: 0xc2e2f8,
    groundHex: 0x3f5e3b,
    fogColorHex: 0xc4def4,
    ridgeBaseRgb: [0.18, 0.30, 0.23],
    ridgePeakRgb: [0.42, 0.49, 0.56],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'suzuka_ferris_wheel',
    landmarkLabel: 'Helix Loop Ferris Wheel & Blossom Hills',
  },
  bathurst: {
    trackId: 'bathurst',
    locationLabel: 'Crestline Ridge · Ochre Peaks',
    backdropSummary: 'Sun-baked mountain ridge, Crestline Loop crest signboard, ochre cliffs',
    backgroundId: 'desert_canyon',
    terrainMode: 'coastal',
    horizonMode: 'canyon',
    treeSpeciesPool: ['broadleaf', 'desert'],
    foliageTintHex: 0x738452,
    grassTintHex: 0x998b4e,
    flowerTintHex: 0xfef08a,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#f8fafc',
    zenithHex: 0x1e6bb8,
    horizonHex: 0xe6d6b8,
    groundHex: 0x6f5a3a,
    fogColorHex: 0xdecbb0,
    ridgeBaseRgb: [0.34, 0.29, 0.21],
    ridgePeakRgb: [0.56, 0.45, 0.31],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'bathurst_panorama_sign',
    landmarkLabel: 'Crestline Loop Hillside Signboard',
  },
  interlagos: {
    trackId: 'interlagos',
    locationLabel: 'Emerald Bay Waterfront',
    backdropSummary: 'Emerald Bay reservoir waterfront, harbor high-rise skyline, green & gold kerbs',
    backgroundId: 'coastal_pacific',
    terrainMode: 'coastal',
    horizonMode: 'coastal_ocean',
    treeSpeciesPool: ['palm', 'broadleaf'],
    foliageTintHex: 0x4ea042,
    grassTintHex: 0x5ea142,
    flowerTintHex: 0xfde047,
    kerbPrimaryHex: '#16a34a',
    kerbSecondaryHex: '#facc15',
    zenithHex: 0x1d70b8,
    horizonHex: 0xbde6f2,
    groundHex: 0x2b5e46,
    fogColorHex: 0xb7e0ec,
    ridgeBaseRgb: [0.16, 0.28, 0.20],
    ridgePeakRgb: [0.28, 0.40, 0.30],
    showLake: true,
    lakeColorHex: 0x1a788c,
    showSkyline: true,
    landmarkId: 'interlagos_sao_paulo_lake',
    landmarkLabel: 'Emerald Bay & Harbor Skyline',
  },
  laguna_seca: {
    trackId: 'laguna_seca',
    locationLabel: 'Copper Canyon · High Desert',
    backdropSummary: 'Golden copper-rock canyon hills, canyon oaks & Blind Drop crest bridge',
    backgroundId: 'desert_canyon',
    terrainMode: 'desert',
    horizonMode: 'canyon',
    treeSpeciesPool: ['broadleaf', 'desert'],
    foliageTintHex: 0x7d8a4b,
    grassTintHex: 0xb59553,
    flowerTintHex: 0xfdba74,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#f8fafc',
    zenithHex: 0x216ab4,
    horizonHex: 0xf2cfa1,
    groundHex: 0x856039,
    fogColorHex: 0xe8cba5,
    ridgeBaseRgb: [0.46, 0.34, 0.20],
    ridgePeakRgb: [0.72, 0.56, 0.35],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'laguna_corkscrew_crest',
    landmarkLabel: 'Copper Canyon & Blind Drop Crest',
  },
  monza: {
    trackId: 'monza',
    locationLabel: 'Jetstream Park · Northern Pines',
    backdropSummary: 'High-speed park umbrella pines, emerald & crimson kerbs, grandstands',
    backgroundId: 'alpine_day',
    terrainMode: 'grass',
    horizonMode: 'alpine',
    treeSpeciesPool: ['pine', 'broadleaf'],
    foliageTintHex: 0x4b873b,
    grassTintHex: 0x629642,
    flowerTintHex: 0xfef08a,
    kerbPrimaryHex: '#16a34a',
    kerbSecondaryHex: '#dc2626',
    zenithHex: 0x2268b2,
    horizonHex: 0xc6e4f7,
    groundHex: 0x41603b,
    fogColorHex: 0xc5e0f4,
    ridgeBaseRgb: [0.18, 0.28, 0.21],
    ridgePeakRgb: [0.48, 0.54, 0.62],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'monza_royal_grandstand',
    landmarkLabel: 'Jetstream Park & Speed Grandstand',
  },
  silverstone: {
    trackId: 'silverstone',
    locationLabel: 'Northwind Airfield Meadows',
    backdropSummary: 'Sweeping airfield meadows, control tower & wing hangars, brooding storm sky',
    backgroundId: 'misty_valley',
    terrainMode: 'grass',
    horizonMode: 'misty_ridge',
    treeSpeciesPool: ['broadleaf', 'pine'],
    foliageTintHex: 0x4f7c42,
    grassTintHex: 0x5c8a44,
    flowerTintHex: 0xf8fafc,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#f8fafc',
    zenithHex: 0x4c6782,
    horizonHex: 0xc2d0dc,
    groundHex: 0x394f39,
    fogColorHex: 0xbac7d2,
    ridgeBaseRgb: [0.19, 0.26, 0.20],
    ridgePeakRgb: [0.29, 0.37, 0.30],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'silverstone_airfield_tower',
    landmarkLabel: 'Crosswind Control Tower & Wing Hangars',
  },
  cota: {
    trackId: 'cota',
    locationLabel: 'Dusk Mesa · Pulse Basin',
    backdropSummary: 'Limestone basin terrain, glowing dusk sky & 77m Pulse Spire Tower',
    backgroundId: 'golden_sunset',
    terrainMode: 'desert',
    horizonMode: 'sunset_ridge',
    treeSpeciesPool: ['desert', 'broadleaf'],
    foliageTintHex: 0x878d4a,
    grassTintHex: 0xa68d52,
    flowerTintHex: 0xfecaca,
    kerbPrimaryHex: '#dc2626',
    kerbSecondaryHex: '#2563eb',
    zenithHex: 0x1f4276,
    horizonHex: 0xf49859,
    groundHex: 0x594230,
    fogColorHex: 0xdc8d5f,
    ridgeBaseRgb: [0.34, 0.25, 0.21],
    ridgePeakRgb: [0.54, 0.37, 0.28],
    showLake: false,
    lakeColorHex: 0x176273,
    showSkyline: false,
    landmarkId: 'cota_observation_spire',
    landmarkLabel: 'Pulse Spire Tower & Turn 1 Hill',
  },
};

export function getRaceEnvironmentSpec(trackId: RaceTrackId): RaceEnvironmentSpec {
  return RACE_ENVIRONMENTS[trackId] ?? RACE_ENVIRONMENTS.spa;
}

export function getRaceTreeSpecies(
  trackId: RaceTrackId,
  index: number,
  side: number
): TreeSpecies {
  const pool = getRaceEnvironmentSpec(trackId).treeSpeciesPool;
  return Math.abs(index + (side > 0 ? 1 : 0)) % 2 === 0 ? pool[0] : pool[1];
}

export function resolveRaceBackgroundPreset(
  presets: Record<BackgroundId, BackgroundPreset>,
  selectedBackgroundId: BackgroundId,
  trackId: RaceTrackId
): {bg: BackgroundPreset; raceEnv: RaceEnvironmentSpec} {
  const env = getRaceEnvironmentSpec(trackId);
  const selected = presets[selectedBackgroundId] ?? presets[env.backgroundId];
  const biomeBase = presets[env.backgroundId] ?? selected;

  // When using the circuit's matched biome or daytime defaults, preserve distinct
  // sky/sun/terrain/horizon colors from env while keeping biome lighting physics aligned.
  const userChoseDifferentBiome = selectedBackgroundId !== env.backgroundId;
  const base = userChoseDifferentBiome ? selected : biomeBase;
  const keepUserBiome =
    userChoseDifferentBiome &&
    (base.nightFactor >= 0.25 ||
      base.terrainMode === 'snow' ||
      base.terrainMode === 'desert' ||
      base.terrainMode === 'coastal' ||
      base.terrainMode === 'mountain');

  const merged: BackgroundPreset = {
    ...base,
    terrainMode: keepUserBiome ? base.terrainMode : env.terrainMode,
    horizonMode: keepUserBiome ? base.horizonMode : env.horizonMode,
    ...(keepUserBiome
      ? {}
      : {
          zenithHex: env.zenithHex,
          horizonHex: env.horizonHex,
          groundHex: env.groundHex,
          fogColorHex: env.fogColorHex,
        }),
  };
  return {bg: merged, raceEnv: env};
}

export function resolveRaceTreeFoliageHex(
  env: RaceEnvironmentSpec,
  species: TreeSpecies,
  weatherId: WeatherId,
  fallbackSeasonTint: number
): number {
  if (weatherId === 'snow') return fallbackSeasonTint;
  // Helix Loop combines pink blossom broadleaf trees with dark green alpine pines
  if (env.trackId === 'suzuka') {
    return species === 'broadleaf' ? 0xffe2ec : 0x356137;
  }
  return env.foliageTintHex;
}

export function resolveRaceBushFoliageHex(
  env: RaceEnvironmentSpec,
  weatherId: WeatherId,
  fallbackSeasonTint: number
): number {
  if (weatherId === 'snow') return fallbackSeasonTint;
  if (env.trackId === 'suzuka') {
    return 0x46733f;
  }
  return env.foliageTintHex;
}

export function shouldShowRaceStreetlamps(
  isRace: boolean,
  nightFactor: number,
  weatherId: WeatherId
): boolean {
  if (!isRace) return true;
  return nightFactor > 0.25 || weatherId === 'fog';
}

