import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BackgroundPreset, WeatherId} from '../types';
import type {RaceEnvironmentSpec} from './raceEnvironments';
import {mulberry32} from './trees';

export type BiomeKey =
  | 'grass_forest'
  | 'mountain'
  | 'coastal'
  | 'snow'
  | 'desert'
  | 'urban';

export type BiomeTerrainKind =
  | 'grass'
  | 'mountain'
  | 'coastal'
  | 'snow'
  | 'desert'
  | 'urban';

export interface BiomeSceneryProfile {
  biomeKey: BiomeKey;
  terrainKind: BiomeTerrainKind;
  isSnowy: boolean;
  isDesert: boolean;
  isMountain: boolean;
  isCoastal: boolean;
  isUrban: boolean;
  showGrassClumps: boolean;
  grassDensityScale: number;
  showWildflowers: boolean;
  showLeafyBushes: boolean;
  treeDensityScale: number;
  showMountainCliffs: boolean;
  showBoulders: boolean;
  showSnowDrifts: boolean;
  showIceCrystals: boolean;
  showDesertCacti: boolean;
  showSandDunes: boolean;
  showCoastalBeach: boolean;
  showOcean: boolean;
  showRollingHills: boolean;
  roadTintHex: number;
  shoulderTintHex: number;
  shoulderRoughness: number;
  boulderTintHex: number;
  cliffTintHex: number;
}

export interface ResolveBiomeSceneryInput {
  background: BackgroundPreset;
  weatherId: WeatherId;
  isUrbanBuildings: boolean;
  raceEnv: RaceEnvironmentSpec | null;
}

/**
 * Single authoritative biome resolver that enforces strict environment fidelity:
 * - Snow (snow_peaks OR weatherId === 'snow') strips ALL green grass, wildflowers,
 *   and leafy green bushes, and restricts trees to frosted conifers & bare winter branches.
 * - Desert strips ALL green grass, wildflowers, and normal green bushes/forests,
 *   replacing them with sand dunes, dry rocks, desert mesas, saguaros, and desert scrub.
 * - Mountain features rocky terrain, cliffs, boulders, and sparse hardy pines.
 * - Coastal features animated ocean waves, sandy beach slope, coastal rocks, palms & bluffs.
 * - Grass/Forest features lush green meadow grass, wildflowers, dense forest, bushes & hills.
 */
export function resolveBiomeSceneryProfile(
  input: ResolveBiomeSceneryInput
): BiomeSceneryProfile {
  const {background, weatherId, isUrbanBuildings, raceEnv} = input;
  const isNight = background.nightFactor >= 0.45;
  const isCoastal = raceEnv
    ? raceEnv.showLake
    : background.horizonMode === 'coastal_ocean' || background.terrainMode === 'coastal';
  const isSnowBiome =
    !isUrbanBuildings && (background.terrainMode === 'snow' || weatherId === 'snow');
  const isDesert = !isUrbanBuildings && !isSnowBiome && background.terrainMode === 'desert';
  const isMountain =
    !isUrbanBuildings && !isSnowBiome && !isDesert && background.terrainMode === 'mountain';

  let biomeKey: BiomeKey = 'grass_forest';
  if (isUrbanBuildings) {
    biomeKey = 'urban';
  } else if (isSnowBiome) {
    biomeKey = 'snow';
  } else if (isDesert) {
    biomeKey = 'desert';
  } else if (isCoastal) {
    biomeKey = 'coastal';
  } else if (isMountain) {
    biomeKey = 'mountain';
  }

  const terrainKind: BiomeTerrainKind =
    biomeKey === 'urban'
      ? weatherId === 'snow'
        ? 'snow'
        : 'urban'
      : biomeKey === 'grass_forest'
        ? 'grass'
        : biomeKey;

  const roadTintHex = isSnowBiome
    ? isNight
      ? 0xaec1d4
      : 0xcbd8e6
    : isDesert
      ? 0xe8d9c8
      : weatherId === 'rain'
        ? 0xadb8c4
        : 0xffffff;

  const shoulderTintHex = isSnowBiome
    ? isNight
      ? 0x8ea4ba
      : 0xd8e5f2
    : isDesert
      ? 0xc48b58
      : isCoastal
        ? 0xd6bd90
        : isMountain
          ? 0x767a80
          : raceEnv
            ? weatherId === 'rain'
              ? 0x525a64
              : 0x67707b
            : 0xffffff;

  const boulderTintHex = isSnowBiome
    ? 0xc2cedb
    : isDesert
      ? 0xc97b4c
      : isCoastal
        ? 0x9b968c
        : 0x9ea5ae;

  const cliffTintHex = isSnowBiome
    ? 0xc6d3e0
    : isDesert
      ? 0xd48352
      : isCoastal
        ? 0xa49c8d
        : isMountain
          ? 0x98a0aa
          : 0x8b9984;

  return {
    biomeKey,
    terrainKind,
    isSnowy: isSnowBiome || weatherId === 'snow',
    isDesert,
    isMountain,
    isCoastal,
    isUrban: isUrbanBuildings,
    showGrassClumps:
      biomeKey === 'grass_forest' || biomeKey === 'mountain' || biomeKey === 'coastal',
    grassDensityScale:
      biomeKey === 'grass_forest'
        ? 1.0
        : biomeKey === 'coastal'
          ? 0.72
          : biomeKey === 'mountain'
            ? 0.42
            : 0,
    showWildflowers: biomeKey === 'grass_forest' || biomeKey === 'coastal',
    showLeafyBushes:
      biomeKey === 'grass_forest' ||
      biomeKey === 'coastal' ||
      (biomeKey === 'urban' && weatherId !== 'snow'),
    treeDensityScale:
      biomeKey === 'grass_forest'
        ? 1.0
        : biomeKey === 'coastal'
          ? 0.78
          : biomeKey === 'snow'
            ? 0.65
            : biomeKey === 'desert'
              ? 0.5
              : biomeKey === 'mountain'
                ? 0.44
                : 0.75,
    showMountainCliffs:
      biomeKey === 'mountain' ||
      biomeKey === 'snow' ||
      biomeKey === 'desert' ||
      biomeKey === 'coastal',
    showBoulders:
      biomeKey === 'mountain' ||
      biomeKey === 'desert' ||
      biomeKey === 'coastal' ||
      biomeKey === 'snow',
    showSnowDrifts: biomeKey === 'snow',
    showIceCrystals: biomeKey === 'snow',
    showDesertCacti: biomeKey === 'desert',
    showSandDunes: biomeKey === 'desert',
    showCoastalBeach: biomeKey === 'coastal',
    showOcean: biomeKey === 'coastal',
    showRollingHills: biomeKey === 'grass_forest' || biomeKey === 'snow',
    roadTintHex,
    shoulderTintHex,
    shoulderRoughness: isSnowBiome ? 0.72 : isCoastal || isDesert ? 0.96 : 0.94,
    boulderTintHex,
    cliffTintHex,
  };
}

export type BiomeBermMode =
  | 'grass_hills'
  | 'mountain_cliff'
  | 'coastal_left_bluff'
  | 'coastal_right_beach'
  | 'snow_drifts'
  | 'desert_dunes';

/**
 * Evaluates tileable 3D roadside terrain height (meters relative to road crown)
 * for sculpted 16m-wide roadside berms. Periodic along `zPhase` in [0..1]
 * so adjacent 20m road segments stitch with zero seams.
 */
export function evaluateBiomeBermHeight(
  absLateral: number,
  roadHalfWidth: number,
  mode: BiomeBermMode,
  zPhase: number
): number {
  const edge = roadHalfWidth + 1.45;
  if (absLateral <= edge) return -0.02;
  const d = absLateral - edge; // 0 .. 16m
  const angleZ = zPhase * Math.PI * 2;

  switch (mode) {
    case 'coastal_right_beach': {
      // Smooth sandy beach slope down to wet shoreline and sea floor
      const gentleSwale = Math.sin(angleZ) * 0.04 * Math.min(1, d / 4);
      const slope = -0.02 - d * 0.088 + gentleSwale;
      return Math.max(-0.78, slope);
    }
    case 'coastal_left_bluff': {
      const swale = -0.14 * Math.exp(-Math.pow((d - 1.1) / 1.1, 2));
      const rise = Math.min(2.8, Math.max(0, d - 1.8) * 0.14);
      const ridge = Math.max(0, d - 3.5) * 0.055 * (0.5 + 0.5 * Math.sin(angleZ + d * 0.35));
      return -0.02 + swale + rise + ridge;
    }
    case 'mountain_cliff': {
      const ditch = -0.18 * Math.exp(-Math.pow((d - 1.0) / 1.0, 2));
      const steepRise = Math.pow(Math.max(0, d - 1.8), 1.18) * 0.24;
      const crag =
        Math.max(0, d - 3.0) *
        0.09 *
        (0.5 + 0.5 * Math.sin(angleZ * 2 + d * 0.55) * Math.cos(angleZ - d * 0.25));
      return -0.02 + ditch + Math.min(5.6, steepRise + crag);
    }
    case 'snow_drifts': {
      const driftWave =
        Math.sin(angleZ + d * 0.42) * 0.24 + Math.cos(angleZ * 2 - d * 0.3) * 0.11;
      const rise = Math.min(2.6, Math.max(0, d - 1.4) * 0.13);
      return -0.01 + rise + Math.min(1, d / 3.5) * driftWave;
    }
    case 'desert_dunes': {
      const ditch = -0.1 * Math.exp(-Math.pow((d - 0.9) / 0.9, 2));
      const duneCrest = Math.sin(angleZ + d * 0.36) * 0.36 + 0.18;
      const rise = Math.min(2.2, Math.max(0, d - 2.0) * 0.11);
      return -0.02 + ditch + rise + Math.max(0, (d - 1.8) / 14) * duneCrest * 1.4;
    }
    case 'grass_hills':
    default: {
      const swale = -0.14 * Math.exp(-Math.pow((d - 1.1) / 1.1, 2));
      const berm = Math.min(2.1, Math.max(0, d - 2.0) * 0.085);
      const undulation = Math.max(0, (d - 2.5) / 13.5) * Math.sin(angleZ + d * 0.25) * 0.34;
      return -0.02 + swale + berm + undulation;
    }
  }
}

export interface BiomePropPlacement {
  side: -1 | 1;
  lateralDist: number; // distance outside roadHalfWidth
  relS: number; // 0..loopLength
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  yaw: number;
  pitch: number;
  roll: number;
  tintFactor: number;
}

export interface BiomePropBounds {
  radiusXM: number;
  radiusZM: number;
  radiusM?: number;
}

/**
 * Horizontal half-extents (with small safety padding for pitch/roll jitter)
 * matching the procedural geometries built in this module.
 */
export const BIOME_PROP_BOUNDS = {
  cliff: {radiusXM: 8.4, radiusZM: 9.9, radiusM: 10.2},
  boulder: {radiusXM: 1.7, radiusZM: 1.3, radiusM: 1.75},
  mound: {radiusXM: 4.55, radiusZM: 6.8},
  ice: {radiusXM: 0.85, radiusZM: 0.75},
  agave: {radiusXM: 0.58, radiusZM: 0.58},
} as const satisfies Record<string, BiomePropBounds>;

export interface BiomePropClearanceSpec {
  bounds: BiomePropBounds;
  minInnerEdgeFromRoadM: number;
  minRaceInnerEdgeFromRoadM?: number;
}

/**
 * Exact lateral half-width (along world/track X) of an axis-aligned elliptical footprint
 * (or conservative bounding circle for asymmetric multi-part clusters) rotated by `yaw`.
 */
export function computeRotatedPropLateralHalfWidth(
  bounds: BiomePropBounds,
  scaleX: number,
  scaleZ: number,
  yawRad: number
): number {
  const sx = Math.max(0, scaleX);
  const sz = Math.max(0, scaleZ);
  const rx = bounds.radiusXM * sx;
  const rz = bounds.radiusZM * sz;
  const ellipseHalf = Math.hypot(rx * Math.cos(yawRad), rz * Math.sin(yawRad));
  if (bounds.radiusM !== undefined) {
    return Math.max(ellipseHalf, bounds.radiusM * Math.max(sx, sz));
  }
  return ellipseHalf;
}

/**
 * Returns a guaranteed-clear lateral center distance outside `roadHalfWidth`
 * so no vertex of the scaled & rotated biome prop invades the roadway, kerbs, or barriers.
 */
export function resolveSafeBiomePropLateralDist(
  placement: Pick<BiomePropPlacement, 'lateralDist' | 'scaleX' | 'scaleZ' | 'yaw'>,
  isRace: boolean,
  clearance?: BiomePropClearanceSpec
): number {
  if (!clearance) return placement.lateralDist;
  const requiredEdge = isRace
    ? (clearance.minRaceInnerEdgeFromRoadM ?? clearance.minInnerEdgeFromRoadM)
    : clearance.minInnerEdgeFromRoadM;
  const halfExtentX = computeRotatedPropLateralHalfWidth(
    clearance.bounds,
    placement.scaleX,
    placement.scaleZ,
    placement.yaw
  );
  return Math.max(placement.lateralDist, requiredEdge + halfExtentX);
}

export function computeBiomePropPlacements(
  seed: number,
  count: number,
  loopLengthM: number,
  minLateralM: number,
  maxLateralM: number,
  minScale = 0.85,
  maxScale = 1.45,
  sideMode: 'both' | 'left_only' | 'right_only' = 'both',
  clearance?: BiomePropClearanceSpec
): BiomePropPlacement[] {
  const rand = mulberry32(seed);
  const items: BiomePropPlacement[] = [];

  for (let i = 0; i < count; i++) {
    const side: -1 | 1 =
      sideMode === 'left_only' ? -1 : sideMode === 'right_only' ? 1 : i % 2 === 0 ? -1 : 1;
    const rawLateralDist = minLateralM + Math.pow(rand(), 1.15) * (maxLateralM - minLateralM);
    const relS = ((i / Math.max(1, count)) * loopLengthM + rand() * 8.5) % loopLengthM;
    const s = minScale + rand() * (maxScale - minScale);
    const scaleX = s * (0.85 + rand() * 0.35);
    const scaleY = s * (0.8 + rand() * 0.45);
    const scaleZ = s * (0.85 + rand() * 0.35);
    const yaw = rand() * Math.PI * 2;
    const pitch = (rand() - 0.5) * 0.14;
    const roll = (rand() - 0.5) * 0.14;
    const tintFactor = 0.8 + rand() * 0.36;

    const lateralDist = resolveSafeBiomePropLateralDist(
      {lateralDist: rawLateralDist, scaleX, scaleZ, yaw},
      false,
      clearance
    );

    items.push({
      side,
      lateralDist,
      relS,
      scaleX,
      scaleY,
      scaleZ,
      yaw,
      pitch,
      roll,
      tintFactor,
    });
  }
  return items;
}

function finalizeGeo(geoSrc: THREE.BufferGeometry, colorTop: number, colorBot: number, minY: number, maxY: number): THREE.BufferGeometry {
  const geo = geoSrc.index ? geoSrc.toNonIndexed() : geoSrc.clone();
  geoSrc.dispose();
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  if (!geo.getAttribute('uv')) {
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.18 + pos.getZ(i) * 0.12;
      uvs[i * 2 + 1] = pos.getY(i) * 0.18;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  const top = new THREE.Color(colorTop);
  const bot = new THREE.Color(colorBot);
  const tmp = new THREE.Color();
  const cols = new Float32Array(pos.count * 3);
  const span = Math.max(0.01, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) - minY) / span));
    tmp.copy(bot).lerp(top, t);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Multi-tiered craggy rock cliff / mesa slab grounded cleanly at y = -0.8 .. 11m.
 */
export function buildCraggyCliffGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(7101);
  const parts: THREE.BufferGeometry[] = [];
  const specs = [
    {rx: 6.4, ry: 5.8, rz: 7.4, ox: 0, oy: 2.3, oz: 0},
    {rx: 5.0, ry: 4.4, rz: 5.6, ox: -2.8, oy: 1.7, oz: 3.6},
    {rx: 4.8, ry: 6.6, rz: 5.8, ox: 2.6, oy: 2.6, oz: -2.8},
  ];
  for (const s of specs) {
    const g = new THREE.DodecahedronGeometry(1, 1);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vyRaw = pos.getY(i);
      const vy = vyRaw > 0.45 ? 0.45 + (vyRaw - 0.45) * 0.28 : vyRaw;
      const vz = pos.getZ(i);
      const strat = 0.88 + Math.sin(vy * 5.0) * 0.08 + (rand() - 0.5) * 0.2;
      const taper = vy > 0 ? 1 - vy * 0.16 : 1.12;
      pos.setXYZ(i, vx * s.rx * taper * strat + s.ox, vy * s.ry + s.oy, vz * s.rz * taper * strat + s.oz);
    }
    parts.push(finalizeGeo(g, 0xffffff, 0x9aa2ab, -1.0, 8.2));
  }
  return mergeParts(parts);
}

/**
 * Simplified LOD1 rock cliff / mesa silhouette (~4x fewer triangles) within BIOME_PROP_BOUNDS.cliff.
 */
export function buildCraggyCliffLodGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(7109);
  const parts: THREE.BufferGeometry[] = [];
  const specs = [
    {rx: 6.3, ry: 5.7, rz: 7.3, ox: 0, oy: 2.3, oz: 0},
    {rx: 4.9, ry: 4.3, rz: 5.5, ox: -2.7, oy: 1.7, oz: 3.5},
    {rx: 4.7, ry: 6.5, rz: 5.7, ox: 2.5, oy: 2.5, oz: -2.7},
  ];
  for (const s of specs) {
    const g = new THREE.DodecahedronGeometry(1, 0);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vyRaw = pos.getY(i);
      const vy = vyRaw > 0.45 ? 0.45 + (vyRaw - 0.45) * 0.28 : vyRaw;
      const vz = pos.getZ(i);
      const strat = 0.89 + Math.sin(vy * 4.8) * 0.06 + (rand() - 0.5) * 0.16;
      const taper = vy > 0 ? 1 - vy * 0.16 : 1.11;
      pos.setXYZ(i, vx * s.rx * taper * strat + s.ox, vy * s.ry + s.oy, vz * s.rz * taper * strat + s.oz);
    }
    parts.push(finalizeGeo(g, 0xffffff, 0x9aa2ab, -1.0, 8.2));
  }
  return mergeParts(parts);
}

/**
 * Angular natural boulder cluster (3 interlocking rocks) for mountain, coastal & desert verges.
 */
export function buildNaturalBoulderGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(7205);
  const parts: THREE.BufferGeometry[] = [];
  const sub = [
    {rx: 1.25, ry: 0.85, rz: 1.05, ox: 0, oy: 0.42, oz: 0},
    {rx: 0.72, ry: 0.52, rz: 0.68, ox: 0.85, oy: 0.22, oz: 0.32},
    {rx: 0.58, ry: 0.42, rz: 0.62, ox: -0.78, oy: 0.18, oz: -0.35},
  ];
  for (const s of sub) {
    const g = new THREE.DodecahedronGeometry(1, 1);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const j = 0.82 + rand() * 0.3;
      const flat = vy < -0.25 ? 0.62 : 1.0;
      pos.setXYZ(i, vx * s.rx * j + s.ox, vy * s.ry * flat + s.oy, vz * s.rz * j + s.oz);
    }
    parts.push(finalizeGeo(g, 0xffffff, 0x9aa0a6, -0.2, 1.3));
  }
  return mergeParts(parts);
}

/**
 * Simplified LOD1 boulder cluster (~6x fewer triangles) within BIOME_PROP_BOUNDS.boulder.
 */
export function buildNaturalBoulderLodGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(7213);
  const parts: THREE.BufferGeometry[] = [];
  const sub = [
    {rx: 1.24, ry: 0.85, rz: 1.04, ox: 0, oy: 0.42, oz: 0},
    {rx: 0.7, ry: 0.5, rz: 0.66, ox: 0.82, oy: 0.21, oz: 0.3},
  ];
  for (const s of sub) {
    const g = new THREE.DodecahedronGeometry(1, 0);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const j = 0.84 + rand() * 0.24;
      const flat = vy < -0.25 ? 0.64 : 1.0;
      pos.setXYZ(i, vx * s.rx * j + s.ox, vy * s.ry * flat + s.oy, vz * s.rz * j + s.oz);
    }
    parts.push(finalizeGeo(g, 0xffffff, 0x9aa0a6, -0.2, 1.3));
  }
  return mergeParts(parts);
}

/**
 * Wind-sculpted soft snowbank / sand dune / rolling hillside mound.
 */
export function buildSoftDuneMoundGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Asymmetric windward/leeward ridge profile
    const crestSkew = x * 0.28 * y;
    pos.setXYZ(i, x * 4.4 + crestSkew, y * 1.65 - 0.18, z * 6.8);
  }
  return finalizeGeo(g, 0xffffff, 0xbfc8d4, -0.2, 1.5);
}

/**
 * Faceted glacial ice formation cluster for Snow & Ice environments.
 */
export function buildIceCrystalClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const spires = [
    {r: 0.42, h: 1.9, ox: 0, oz: 0, rx: 0.08, rz: -0.06},
    {r: 0.3, h: 1.35, ox: 0.44, oz: 0.18, rx: -0.22, rz: 0.28},
    {r: 0.26, h: 1.15, ox: -0.38, oz: -0.22, rx: 0.24, rz: -0.26},
    {r: 0.22, h: 0.9, ox: 0.18, oz: -0.4, rx: -0.3, rz: -0.14},
  ];
  for (const s of spires) {
    const c = new THREE.CylinderGeometry(s.r * 0.14, s.r, s.h, 6, 1);
    c.translate(0, s.h * 0.45 - 0.15, 0);
    c.rotateX(s.rx);
    c.rotateZ(s.rz);
    c.translate(s.ox, 0, s.oz);
    parts.push(finalizeGeo(c, 0xf2fbff, 0x9ed4f0, -0.15, 1.8));
  }
  return mergeParts(parts);
}

/**
 * Desert agave / yucca succulent rosette (tan/olive-bronze spines, zero meadow grass).
 */
export function buildDesertAgaveGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(7411);
  const parts: THREE.BufferGeometry[] = [];
  const blades = 12;
  for (let i = 0; i < blades; i++) {
    const ring = i < 7 ? 0 : 1;
    const yaw = (i / (ring === 0 ? 7 : 5)) * Math.PI * 2 + ring * 0.42;
    const h = ring === 0 ? 0.68 + rand() * 0.18 : 0.48 + rand() * 0.14;
    const cone = new THREE.ConeGeometry(0.085, h, 4, 1);
    cone.scale(1.0, 1.0, 0.36);
    cone.translate(0, h * 0.45, 0);
    cone.rotateX(ring === 0 ? 0.68 : 0.34);
    cone.rotateY(yaw);
    parts.push(finalizeGeo(cone, 0xe4d69e, 0x8d8154, 0, 0.7));
  }
  return mergeParts(parts);
}
