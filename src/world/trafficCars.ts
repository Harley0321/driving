import * as THREE from 'three';
import {
  buildAeroEndplateGeo,
  buildArchedGrilleFrame,
  buildBrandBadgeGeo,
  buildCabinInteriorParts,
  buildCurvedLightBarGeo,
  buildCurvedSplitterGeo,
  buildFlyingButtressGeo,
  buildOrbitalArcLightGeo,
  buildSwanNeckPylonGeo,
  buildSweptCurveBeam,
  buildTeardropMirrorCap,
  buildTriBarClawGeo,
  buildWheelArchetypeWithStyle,
  buildWingAirfoilGeo,
  extrudeFrontProfile,
  extrudePlanProfile,
  extrudeSideProfile,
  mergeCarParts,
  type WheelStyle,
  type WingStyle,
} from './carSculpting';
import {getBrandForCar, getBrandIdentity} from './brandIdentity';
import type {BrandId, CarId, EngineSoundType} from '../types';

export type {WheelStyle, WingStyle};

export type TrafficBodyStyle = 'sedan' | 'suv' | 'supercar' | 'coupe';

export type CarVisualArchetype =
  | 'hyper_solen'
  | 'hyper_skagen'
  | 'hyper_couronne'
  | 'hyper_breva'
  | 'super_rubino'
  | 'super_severn'
  | 'tauern_karst'
  | 'hyper_stratum'
  | 'hyper_kalmar'
  | 'hyper_astrale'
  | 'hyper_cairn'
  | 'hyper_grat9'
  | 'hyper_mojave'
  | 'tauern_kamm'
  | 'super_raijin'
  | 'super_saetta'
  | 'track_redrock'
  | 'super_riptide'
  | 'track_sturm'
  | 'super_svelto'
  | 'luxury_margrave'
  | 'luxury_eisenhart'
  | 'luxury_belgravia'
  | 'luxury_cambria'
  | 'luxury_lario'
  | 'tauern_brenner'
  | 'luxury_greif'
  | 'luxury_akira'
  | 'luxury_lumiere'
  | 'hyper_wedge'
  | 'track_gt'
  | 'sedan_sport'
  | 'suv_luxury';

export interface TrafficCarSpec {
  id: string;
  carId?: string;
  brandId?: BrandId;
  style: TrafficBodyStyle;
  archetype?: CarVisualArchetype;
  wheelStyle?: WheelStyle;
  wingStyle?: WingStyle;
  cabinPhilosophy?: 'hypercar' | 'supercar' | 'luxury';
  cabinShiftZ?: number;
  darkChrome?: boolean;
  name: string;
  paintHex: number;
  caliperHex: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelRadiusM: number;
  wheelWidthM: number;
  frontWheelRadiusM?: number;
  rearWheelRadiusM?: number;
  frontWheelWidthM?: number;
  rearWheelWidthM?: number;
  frontTrackM?: number;
  rearTrackM?: number;
  frontAxleZ: number; // negative Z = front
  rearAxleZ: number; // positive Z = rear
  groundClearanceM: number;
  hasWing: boolean;
  quadExhaust: boolean;
  engineType: EngineSoundType;
  engineLabel: string;
  cylinders: 4 | 6 | 8 | 10 | 12;
  isTurbocharged: boolean;
  powerHp: number;
  peakTorqueNm: number;
  idleRpm: number;
  redlineRpm: number;
}

export const TRAFFIC_CAR_FLEET: TrafficCarSpec[] = [
  {
    id: 'exec_sedan_silver',
    brandId: 'eisenhart',
    style: 'sedan',
    archetype: 'sedan_sport',
    wheelStyle: 'mesh_14',
    wingStyle: 'none',
    name: 'Eisenhart Touring Saloon',
    paintHex: 0xcbd5e1,
    caliperHex: 0xdc2626,
    lengthM: 4.68,
    widthM: 1.86,
    heightM: 1.42,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.24,
    frontAxleZ: -1.42,
    rearAxleZ: 1.42,
    groundClearanceM: 0.16,
    hasWing: false,
    quadExhaust: false,
    engineType: 'turbo',
    engineLabel: '2.0L Turbo Petrol I4',
    cylinders: 4,
    isTurbocharged: true,
    powerHp: 280,
    peakTorqueNm: 400,
    idleRpm: 720,
    redlineRpm: 6800,
  },
  {
    id: 'luxury_suv_obsidian',
    brandId: 'margrave',
    style: 'suv',
    archetype: 'suv_luxury',
    wheelStyle: 'mesh_14',
    wingStyle: 'none',
    name: 'Margrave Urban Estate',
    paintHex: 0x1e293b,
    caliperHex: 0xf59e0b,
    lengthM: 4.82,
    widthM: 1.96,
    heightM: 1.72,
    wheelRadiusM: 0.39,
    wheelWidthM: 0.27,
    frontAxleZ: -1.46,
    rearAxleZ: 1.46,
    groundClearanceM: 0.22,
    hasWing: false,
    quadExhaust: true,
    engineType: 'diesel',
    engineLabel: '3.5L V6 Turbodiesel',
    cylinders: 6,
    isTurbocharged: true,
    powerHp: 340,
    peakTorqueNm: 750,
    idleRpm: 640,
    redlineRpm: 4600,
  },
  {
    id: 'exotic_supercar_rosso',
    brandId: 'veltari',
    style: 'supercar',
    archetype: 'super_rubino',
    wheelStyle: 'prism_5',
    wingStyle: 'swan_neck',
    cabinShiftZ: -0.14,
    name: 'Veltari Track Coupe',
    paintHex: 0xdc2626,
    caliperHex: 0xfbbf24,
    lengthM: 4.54,
    widthM: 1.98,
    heightM: 1.16,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.34,
    groundClearanceM: 0.11,
    hasWing: true,
    quadExhaust: true,
    engineType: 'other',
    engineLabel: '6.3L NA V12',
    cylinders: 12,
    isTurbocharged: false,
    powerHp: 825,
    peakTorqueNm: 710,
    idleRpm: 880,
    redlineRpm: 9250,
  },
  {
    id: 'gt_coupe_sapphire',
    brandId: 'eisenhart',
    style: 'coupe',
    archetype: 'luxury_greif',
    wheelStyle: 'prism_5',
    wingStyle: 'ducktail',
    cabinShiftZ: 0.14,
    name: 'Eisenhart Fastback GT',
    paintHex: 0x1d4ed8,
    caliperHex: 0xe2e8f0,
    lengthM: 4.68,
    widthM: 1.9,
    heightM: 1.32,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.25,
    frontAxleZ: -1.42,
    rearAxleZ: 1.38,
    groundClearanceM: 0.14,
    hasWing: false,
    quadExhaust: true,
    engineType: 'v8',
    engineLabel: '4.4L Twin-Turbo V8',
    cylinders: 8,
    isTurbocharged: true,
    powerHp: 625,
    peakTorqueNm: 760,
    idleRpm: 720,
    redlineRpm: 7200,
  },
  {
    id: 'suv_pearl',
    brandId: 'tauern',
    style: 'suv',
    archetype: 'suv_luxury',
    wheelStyle: 'mesh_14',
    wingStyle: 'none',
    name: 'Tauern Touring Crossover',
    paintHex: 0xe2e8f0,
    caliperHex: 0x0284c7,
    lengthM: 4.74,
    widthM: 1.92,
    heightM: 1.66,
    wheelRadiusM: 0.38,
    wheelWidthM: 0.26,
    frontAxleZ: -1.42,
    rearAxleZ: 1.42,
    groundClearanceM: 0.21,
    hasWing: false,
    quadExhaust: false,
    engineType: 'electric',
    engineLabel: 'Dual-Motor AWD Electric',
    cylinders: 4,
    isTurbocharged: false,
    powerHp: 480,
    peakTorqueNm: 780,
    idleRpm: 0,
    redlineRpm: 14000,
  },
  {
    id: 'sedan_emerald',
    brandId: 'morven',
    style: 'sedan',
    archetype: 'sedan_sport',
    wheelStyle: 'mesh_14',
    wingStyle: 'none',
    name: 'Morven Touring Saloon',
    paintHex: 0x065f46,
    caliperHex: 0xd97706,
    lengthM: 4.7,
    widthM: 1.86,
    heightM: 1.42,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.24,
    frontAxleZ: -1.42,
    rearAxleZ: 1.42,
    groundClearanceM: 0.16,
    hasWing: false,
    quadExhaust: false,
    engineType: 'petrol',
    engineLabel: '2.4L NA Petrol I4',
    cylinders: 4,
    isTurbocharged: false,
    powerHp: 215,
    peakTorqueNm: 260,
    idleRpm: 700,
    redlineRpm: 6600,
  },
  {
    id: 'supercar_amber',
    brandId: 'valcaro',
    style: 'supercar',
    archetype: 'super_saetta',
    wheelStyle: 'prism_5',
    wingStyle: 'swan_neck',
    cabinShiftZ: -0.16,
    name: 'Valcaro Aero Coupe',
    paintHex: 0xd97706,
    caliperHex: 0x0f172a,
    lengthM: 4.56,
    widthM: 1.99,
    heightM: 1.15,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.34,
    groundClearanceM: 0.11,
    hasWing: true,
    quadExhaust: true,
    engineType: 'other',
    engineLabel: '5.3L NA V10',
    cylinders: 10,
    isTurbocharged: false,
    powerHp: 645,
    peakTorqueNm: 575,
    idleRpm: 860,
    redlineRpm: 8500,
  },
  {
    id: 'coupe_graphite',
    brandId: 'morven',
    style: 'coupe',
    archetype: 'luxury_cambria',
    wheelStyle: 'mesh_14',
    wingStyle: 'ducktail',
    cabinShiftZ: 0.16,
    name: 'Morven Grand Tourer',
    paintHex: 0x334155,
    caliperHex: 0xef4444,
    lengthM: 4.68,
    widthM: 1.92,
    heightM: 1.31,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.25,
    frontAxleZ: -1.42,
    rearAxleZ: 1.38,
    groundClearanceM: 0.13,
    hasWing: false,
    quadExhaust: true,
    engineType: 'v6',
    engineLabel: '3.4L Twin-Turbo V6',
    cylinders: 6,
    isTurbocharged: true,
    powerHp: 510,
    peakTorqueNm: 650,
    idleRpm: 760,
    redlineRpm: 7400,
  },
];

export interface TrafficBodyGeometrySet {
  bodyGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  chromeGeo: THREE.BufferGeometry;
  headlightGeo: THREE.BufferGeometry;
  taillightGeo: THREE.BufferGeometry;
  leftSignalGeo: THREE.BufferGeometry;
  rightSignalGeo: THREE.BufferGeometry;
}

export interface ShowroomCarGeometrySet {
  geoSet: TrafficBodyGeometrySet;
  forgedCarbonGeo: THREE.BufferGeometry | null;
  brushedAluminumGeo: THREE.BufferGeometry | null;
}

export interface TrafficLightingLevels {
  headlightEmissive: number;
  taillightIdleEmissive: number;
  taillightBrakeEmissive: number;
  headlightPoolOpacity: number;
}

export function computeTrafficLightingLevels(
  nightFactor: number,
  weatherId: 'clear' | 'rain' | 'snow' | 'fog',
  isDusk = false
): TrafficLightingLevels {
  const lowVis = weatherId === 'fog' || weatherId === 'rain' || weatherId === 'snow';
  const darkBoost = Math.max(nightFactor, isDusk ? 0.55 : lowVis ? 0.45 : 0.08);
  return {
    headlightEmissive: Number((0.45 + darkBoost * 2.4).toFixed(2)),
    taillightIdleEmissive: Number((0.28 + darkBoost * 0.95).toFixed(2)),
    taillightBrakeEmissive: Number((2.6 + darkBoost * 1.4).toFixed(2)),
    headlightPoolOpacity: Number(
      Math.max(
        0,
        nightFactor * 0.85 + (isDusk ? 0.32 : 0) + (weatherId === 'fog' ? 0.25 : 0)
      ).toFixed(2)
    ),
  };
}

export function getAxleWheelDimensions(
  spec: TrafficCarSpec,
  axle: 'front' | 'rear'
): {radiusM: number; widthM: number} {
  return {
    radiusM:
      axle === 'front'
        ? (spec.frontWheelRadiusM ?? spec.wheelRadiusM)
        : (spec.rearWheelRadiusM ?? spec.wheelRadiusM),
    widthM:
      axle === 'front'
        ? (spec.frontWheelWidthM ?? spec.wheelWidthM)
        : (spec.rearWheelWidthM ?? spec.wheelWidthM),
  };
}

export function computeWheelMountHalfTrack(
  spec: TrafficCarSpec,
  axle: 'front' | 'rear'
): number {
  const {widthM: wheelW} = getAxleWheelDimensions(spec, axle);
  const rawTrack =
    axle === 'front'
      ? (spec.frontTrackM ?? (spec.widthM - wheelW * 0.92))
      : (spec.rearTrackM ?? (spec.widthM - wheelW * 0.90));
  const rawHalf = rawTrack * 0.5;
  const minFlush = Math.max(0.66, spec.widthM * 0.5 - wheelW * 0.65);
  const maxFlush = Math.max(0.68, spec.widthM * 0.503 - wheelW * 0.48);
  return Math.min(maxFlush, Math.max(minFlush, rawHalf));
}

function resolveArchetype(spec: TrafficCarSpec): CarVisualArchetype {
  if (spec.archetype) return spec.archetype;
  if (spec.style === 'suv') return 'suv_luxury';
  if (spec.style === 'sedan') return 'sedan_sport';
  if (spec.style === 'coupe') return 'luxury_cambria';
  return 'hyper_breva';
}

function isWedgeArch(arch: CarVisualArchetype): boolean {
  return arch === 'hyper_wedge' || arch === 'hyper_breva' || arch === 'super_saetta';
}

function isMorvenAero(arch: CarVisualArchetype): boolean {
  return arch === 'hyper_stratum' || arch === 'hyper_cairn' || arch === 'super_severn';
}

function isMidEngineBody(spec: TrafficCarSpec, arch: CarVisualArchetype): boolean {
  return (
    spec.style === 'supercar' &&
    arch !== 'track_sturm' &&
    arch !== 'super_raijin' &&
    arch !== 'tauern_karst'
  );
}

function resolveWheelStyle(spec: TrafficCarSpec, arch: CarVisualArchetype): WheelStyle {
  if (spec.wheelStyle) return spec.wheelStyle;
  if (arch === 'luxury_margrave' || arch === 'luxury_eisenhart') return 'monolith_disc';
  if (
    arch === 'luxury_belgravia' ||
    arch === 'luxury_cambria' ||
    arch === 'luxury_lario' ||
    arch === 'luxury_akira' ||
    arch === 'tauern_brenner' ||
    arch === 'sedan_sport' ||
    arch === 'suv_luxury'
  ) {
    return 'mesh_14';
  }
  if (
    arch === 'hyper_solen' ||
    arch === 'hyper_skagen' ||
    arch === 'hyper_couronne' ||
    arch === 'hyper_kalmar'
  ) {
    return 'aero_blade';
  }
  if (arch === 'luxury_lumiere') {
    return 'helix_10';
  }
  return 'prism_5';
}

function resolveWingStyle(spec: TrafficCarSpec, arch: CarVisualArchetype): WingStyle {
  if (spec.wingStyle) return spec.wingStyle;
  if (!spec.hasWing) {
    return spec.style === 'coupe' || spec.style === 'supercar' ? 'ducktail' : 'none';
  }
  if (arch === 'hyper_skagen') return 'twin_fins';
  if (arch === 'track_sturm') return 'dual_tier';
  if (isMorvenAero(arch) || arch === 'track_gt') return 'active_curved';
  return 'swan_neck';
}

function isTaperedNose(arch: CarVisualArchetype): boolean {
  return (
    arch === 'tauern_karst' ||
    arch === 'tauern_kamm' ||
    arch === 'hyper_grat9' ||
    arch === 'tauern_brenner'
  );
}

function isLongHoodFrontMid(arch: CarVisualArchetype): boolean {
  return (
    arch === 'track_sturm' ||
    arch === 'super_raijin' ||
    arch === 'luxury_cambria' ||
    arch === 'luxury_lumiere' ||
    arch === 'luxury_lario' ||
    arch === 'luxury_greif' ||
    arch === 'luxury_akira' ||
    arch === 'luxury_belgravia'
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface BodyStation {
  z: number;
  halfW: number;
  sillY: number;
  beltY: number;
  crownY: number;
  fenderCrestY: number;
  cornerPullZ: number;
  noseUnderRake: number;
  noseUpperRake: number;
  tuckWaist: number;
  wheelInset: number;
  archFlare: number;
}

function buildPanelStrip(
  stationsPts: Array<Array<[number, number, number]>>,
  ringIndices: number[],
  closeAtEnd = false
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const m = ringIndices.length;
  const sCount = stationsPts.length;

  for (let si = 0; si < sCount; si++) {
    const vCoord = si / (sCount - 1);
    for (let k = 0; k < m; k++) {
      const [x, y, z] = stationsPts[si][ringIndices[k]];
      pos.push(x, y, z);
      uvs.push(k / Math.max(1, m - 1), vCoord);
    }
  }

  const quadSteps = closeAtEnd ? m : m - 1;
  for (let si = 0; si < sCount - 1; si++) {
    const r0 = si * m;
    const r1 = (si + 1) * m;
    for (let k = 0; k < quadSteps; k++) {
      const next = (k + 1) % m;
      const a = r0 + k;
      const b = r0 + next;
      const c = r1 + next;
      const d = r1 + k;
      // Verified outward normal for CCW cross-section viewed from +Z looking toward -Z
      idx.push(a, b, d);
      idx.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildEndCap(
  ringPts: Array<[number, number, number]>,
  centerPt: [number, number, number],
  isFront: boolean
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const n = ringPts.length;

  pos.push(centerPt[0], centerPt[1], centerPt[2]);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = ringPts[i];
    pos.push(x, y, z);
    uvs.push(0.5 + x * 0.25, 0.5 + y * 0.25);
  }
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    if (isFront) {
      idx.push(0, b, a);
    } else {
      idx.push(0, a, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a high-definition sculpted 3D lofted lower body shell with:
 * - Sculpted front fender crests & dipped central hood (supercars/hypercars/track coupes)
 * - Long sculpted front-mid GT hoods vs formal architectural coachbuilt prows
 * - Flared curved wheel-arch fender lips + deep side-door waist tuck (extreme Venturi undercut on Stratum)
 * - Smooth quadratic plan-view front & rear bumper curvature
 */
function buildLoftedBodyShell(spec: TrafficCarSpec, arch: CarVisualArchetype): {
  bodyShell: THREE.BufferGeometry;
  wheelWells: THREE.BufferGeometry[];
  stations: BodyStation[];
} {
  const halfL = spec.lengthM * 0.5;
  const halfW = spec.widthM * 0.5;
  const frontZ = -halfL;
  const rearZ = halfL;
  const isLumiere = arch === 'luxury_lumiere';
  const isMidEngine = isMidEngineBody(spec, arch);
  const isLongGt = isLongHoodFrontMid(arch);
  const isSuv = spec.style === 'suv';
  const isSaloon = spec.style === 'sedan';
  const isMargrave = arch === 'luxury_margrave';
  const isEisenhart = arch === 'luxury_eisenhart';
  const isBelgravia = arch === 'luxury_belgravia';
  const isStratum = arch === 'hyper_stratum';
  const isBastion = spec.carId === 'margrave_bastion';
  const frontWheel = getAxleWheelDimensions(spec, 'front');
  const rearWheel = getAxleWheelDimensions(spec, 'rear');
  const frontArchR = frontWheel.radiusM + (isSuv ? 0.044 : 0.030);
  const rearArchR = rearWheel.radiusM + (isSuv ? 0.044 : 0.030);
  const frontWheelCY = frontWheel.radiusM - 0.014;
  const rearWheelCY = rearWheel.radiusM - 0.014;

  const rawArchStops: number[] = [];
  for (const [axleZ, archR] of [
    [spec.frontAxleZ, frontArchR],
    [spec.rearAxleZ, rearArchR],
  ] as const) {
    rawArchStops.push(
      axleZ - archR * 1.16,
      axleZ - archR * 1.06,
      axleZ - archR * 0.95,
      axleZ - archR * 0.78,
      axleZ - archR * 0.44,
      axleZ,
      axleZ + archR * 0.44,
      axleZ + archR * 0.78,
      axleZ + archR * 0.95,
      axleZ + archR * 1.06,
      axleZ + archR * 1.16
    );
  }
  const nearArchZone = (z: number) =>
    Math.abs(z - spec.frontAxleZ) < frontArchR * 1.20 ||
    Math.abs(z - spec.rearAxleZ) < rearArchR * 1.20;
  const nonArchStops = [
    frontZ,
    frontZ + 0.055,
    frontZ + 0.14,
    frontZ + 0.26,
    frontZ + 0.39,
    -0.68,
    -0.32,
    0.04,
    0.42,
    rearZ - 0.30,
    rearZ - 0.16,
    rearZ - 0.06,
    rearZ,
  ].filter((z) => z === frontZ || z === rearZ || !nearArchZone(z));

  const sortedStops = [...nonArchStops, ...rawArchStops]
    .filter((z) => z >= frontZ - 0.001 && z <= rearZ + 0.001)
    .sort((a, b) => a - b);
  const zList: number[] = [];
  for (const z of sortedStops) {
    if (zList.length === 0 || z - zList[zList.length - 1] >= 0.025) {
      zList.push(z);
    } else if (Math.abs(z - rearZ) < 0.005) {
      zList[zList.length - 1] = rearZ;
    }
  }

  const rawBeltBase = isSuv
    ? 1.01
    : isMargrave
      ? 0.96
      : isEisenhart || isBelgravia
        ? 0.91
        : isSaloon
          ? 0.88
          : isStratum
            ? 0.70
            : isMidEngine
              ? 0.76
              : isLumiere
                ? 0.87
                : 0.84;
  const beltBase = Math.max(
    rawBeltBase,
    Math.max(frontWheelCY + frontArchR, rearWheelCY + rearArchR) + (isSuv ? 0.045 : 0.026)
  );
  const noseH = isMargrave
    ? 0.78
    : isSuv
      ? (isEisenhart ? 0.74 : isBelgravia ? 0.72 : 0.73)
      : isEisenhart
        ? 0.62
        : isBelgravia
          ? (isSaloon ? 0.60 : 0.585)
          : isSaloon
            ? (arch === 'tauern_brenner' ? 0.45 : 0.55)
            : isStratum
              ? 0.34
              : arch === 'hyper_couronne'
                ? 0.42
                : isTaperedNose(arch)
                  ? 0.39
                  : isMidEngine
                    ? 0.36
                    : isLumiere
                      ? 0.49
                      : 0.48;
  const tailH = isSuv
    ? 1.0
    : isMargrave
      ? 0.95
      : isSaloon
        ? 0.90
        : isStratum
          ? 0.71
          : isMidEngine
            ? 0.78
            : isLumiere
              ? 0.89
              : 0.84;

  const stations: BodyStation[] = zList.map((z) => {
    const t = (z - frontZ) / spec.lengthM; // 0 = front tip, 1 = rear tip

    const frontRound = smoothstep(0.0, 0.17, t);
    const rearRound = smoothstep(1.0, 0.85, t);
    const noseFactor = isMargrave
      ? 0.89 + 0.11 * frontRound
      : isSuv || isSaloon
        ? 0.84 + 0.16 * frontRound
        : isStratum
          ? 0.74 + 0.26 * frontRound
          : isLumiere
            ? 0.82 + 0.18 * frontRound
            : 0.79 + 0.21 * frontRound;
    const tailFactor = isMargrave ? 0.90 + 0.10 * rearRound : 0.81 + 0.19 * rearRound;

    const dFront = Math.abs(z - spec.frontAxleZ);
    const dRear = Math.abs(z - spec.rearAxleZ);
    const frontFlare =
      Math.exp(-(dFront * dFront) / 0.24) *
      (isStratum ? 0.085 : isMidEngine ? 0.044 : isLumiere ? 0.042 : 0.025);
    const rearFlare =
      Math.exp(-(dRear * dRear) / (isLumiere ? 0.30 : 0.24)) *
      (isStratum
        ? 0.095
        : isLumiere
          ? 0.092
          : isMidEngine
            ? 0.068
            : isLongGt || isBelgravia
              ? 0.046
              : 0.028);
    const midWaist =
      Math.exp(-Math.pow((z - (isLongGt ? 0.12 : 0.02)) / 0.78, 2)) *
      (isStratum ? -0.155 : isMidEngine ? -0.062 : isLumiere ? -0.048 : isLongGt ? -0.036 : -0.016);

    const wScale = Math.min(noseFactor, tailFactor) + frontFlare + rearFlare + midWaist;
    const stationHalfW = halfW * Math.max(0.73, Math.min(isLumiere ? 1.07 : 1.045, wScale));

    const frontLipRing = Math.exp(-Math.pow(dFront / (frontArchR * 0.95), 2));
    const rearLipRing = Math.exp(-Math.pow(dRear / (rearArchR * 0.95), 2));
    const archFlare = (frontLipRing + rearLipRing) * (isMidEngine || isLongGt ? 0.022 : 0.015);

    let sillY = spec.groundClearanceM;
    let wheelInset = 0;
    const frontOuterSpan = frontArchR * 1.14;
    const rearOuterSpan = rearArchR * 1.14;
    if (dFront < frontOuterSpan) {
      const ratio = dFront / frontArchR;
      const rawArcY =
        ratio < 0.90
          ? frontWheelCY + Math.sqrt(Math.max(0, 1 - ratio * ratio)) * frontArchR
          : (frontWheelCY + 0.436 * frontArchR) * (1 - smoothstep(0.90, 1.14, ratio)) +
            spec.groundClearanceM * smoothstep(0.90, 1.14, ratio);
      sillY = Math.max(sillY, rawArcY);
      wheelInset =
        0.034 *
        Math.pow(Math.max(0, 1 - Math.min(1, ratio)), 0.85) *
        smoothstep(1.06, 0.78, ratio);
    } else if (dRear < rearOuterSpan) {
      const ratio = dRear / rearArchR;
      const rawArcY =
        ratio < 0.90
          ? rearWheelCY + Math.sqrt(Math.max(0, 1 - ratio * ratio)) * rearArchR
          : (rearWheelCY + 0.436 * rearArchR) * (1 - smoothstep(0.90, 1.14, ratio)) +
            spec.groundClearanceM * smoothstep(0.90, 1.14, ratio);
      sillY = Math.max(sillY, rawArcY);
      wheelInset =
        0.038 *
        Math.pow(Math.max(0, 1 - Math.min(1, ratio)), 0.85) *
        smoothstep(1.06, 0.78, ratio);
    } else if (isStratum && z > spec.frontAxleZ + frontArchR && z < spec.rearAxleZ - rearArchR) {
      sillY = spec.groundClearanceM + 0.092;
    }
    if (t < 0.05) sillY += (0.05 - t) * (isMargrave ? 0.45 : isSuv ? 0.55 : 0.42);
    if (t > 0.92) sillY += (t - 0.92) * 1.32;

    const frontArchTopY = frontWheelCY + frontArchR;
    const rearArchTopY = rearWheelCY + rearArchR;
    let beltY = beltBase;
    let hoodLineY = beltBase;
    let fenderCrestY = 0;
    let fenderArchLift = 0;
    const hoodEndZ = isLumiere
      ? spec.frontAxleZ * 0.14
      : isLongGt
        ? spec.frontAxleZ * 0.36
        : isMargrave
          ? spec.frontAxleZ * 0.42
          : isSaloon
            ? spec.frontAxleZ * 0.46
            : isSuv
              ? spec.frontAxleZ * 0.56
              : spec.frontAxleZ * 0.58 + (spec.cabinShiftZ ?? -0.14) * 0.45;
    if (z < hoodEndZ) {
      const hoodT = smoothstep(frontZ, hoodEndZ, z);
      const powExp = isMargrave || isEisenhart
        ? 0.40
        : isTaperedNose(arch)
          ? 0.52
          : isMidEngine
            ? 0.46
            : isLumiere
              ? 0.36
              : 0.42;
      hoodLineY = noseH + (beltBase - noseH) * Math.pow(hoodT, powExp);
      beltY = hoodLineY;
      if (isTaperedNose(arch)) {
        // Subtle sculpted front fender haunches flanking an aero hood
        const dHaunch = z - (spec.frontAxleZ - 0.06);
        fenderCrestY = Math.exp(-(dHaunch * dHaunch) / 0.26) * 0.024;
        beltY += fenderCrestY * 0.65;
      } else if (isMidEngine) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.26) * (isStratum ? 0.044 : 0.028);
        beltY += fenderCrestY * 0.72;
      } else if (isLumiere || isLongGt) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.32) * (isLumiere ? 0.026 : 0.022);
        beltY += fenderCrestY * 0.70;
      }
    } else if (z > spec.rearAxleZ - 0.34) {
      const rearT = smoothstep(spec.rearAxleZ - 0.34, rearZ, z);
      beltY = beltBase + (tailH - beltBase) * rearT;
      hoodLineY = beltY;
      if (isMidEngine || isBelgravia || isLongGt) {
        const haunch =
          Math.exp(-(dRear * dRear) / 0.26) * (isLumiere ? 0.052 : isMidEngine ? 0.042 : 0.028);
        beltY += haunch;
        hoodLineY = beltY;
        fenderCrestY = haunch * 0.65;
      }
    }

    // Broad, smooth wheel-arch fender envelope so front fenders never spike into a hump over the axle
    const frontClearFloor =
      frontArchTopY + (isSuv ? 0.040 : isMargrave || isEisenhart ? 0.034 : 0.024);
    const broadFrontSpread = Math.max(0.46, frontArchR * 1.45);
    const frontArchEnv = Math.exp(-Math.pow(dFront / broadFrontSpread, 2));
    if (beltY < frontClearFloor && dFront < broadFrontSpread * 1.5) {
      const neededLift = Math.max(0, frontClearFloor - beltY) * frontArchEnv;
      fenderArchLift = neededLift;
      beltY += neededLift;
    }
    const minRearBelt = rearArchTopY + (isSuv ? 0.045 : 0.036);
    if (dRear < rearArchR * 1.35 && beltY < minRearBelt) {
      const blend = 1 - smoothstep(0, rearArchR * 1.35, dRear);
      beltY = beltY + (minRearBelt - beltY) * blend;
    }
    if (beltY < sillY + 0.024) {
      beltY = sillY + 0.024;
    }

    // Central hood crown stays sleek and aerodynamic while outer fender shoulders clear the tires
    let crownY: number;
    if (z < hoodEndZ) {
      if (isTaperedNose(arch)) {
        crownY = hoodLineY + 0.008 + fenderArchLift * 0.20;
      } else if (isMidEngine) {
        crownY = hoodLineY + 0.014 + fenderArchLift * 0.35;
      } else if (isLumiere || isLongGt) {
        const powerDome =
          Math.exp(-Math.pow((z - spec.frontAxleZ * 0.56) / 0.58, 2)) *
          (isLumiere ? 0.022 : 0.020);
        crownY = hoodLineY + 0.022 + fenderArchLift * 0.45 + powerDome;
      } else {
        crownY = beltY + 0.024;
      }
    } else {
      crownY = beltY + (isMargrave ? 0.024 : isLumiere ? 0.036 : isLongGt ? 0.034 : isMidEngine ? 0.014 : 0.024);
      if (t > 0.945) {
        beltY -= (t - 0.945) * (isBastion ? 1.45 : 1.15);
        crownY -= (t - 0.945) * (isBastion ? 1.40 : 1.05);
      }
    }

    const cornerPullZ =
      t < 0.12
        ? (1 - t / 0.12) *
          (isMargrave
            ? 0.048
            : isSuv
              ? 0.068
              : isTaperedNose(arch)
                ? 0.124
                : isLumiere
                  ? 0.105
                  : 0.112)
        : t > 0.89
          ? -((t - 0.89) / 0.11) * (isMargrave ? 0.036 : 0.08)
          : 0;

    const frontNoseTip = smoothstep(0.11, 0.0, t);
    const noseUnderRake = frontNoseTip * (isMargrave || isEisenhart ? 0.014 : 0.024);
    const noseUpperRake =
      frontNoseTip *
      (isMargrave || isEisenhart
        ? 0.024
        : isSuv
          ? 0.036
          : isMidEngine || isTaperedNose(arch)
            ? 0.086
            : isLumiere
              ? 0.068
              : 0.054);

    return {
      z,
      halfW: stationHalfW,
      sillY,
      beltY,
      crownY,
      fenderCrestY,
      cornerPullZ,
      noseUnderRake,
      noseUpperRake,
      tuckWaist: midWaist,
      wheelInset,
      archFlare,
    };
  });

  // Enforce smooth monotonic front fender progression so no dip forms behind front wheel arches
  for (let i = 1; i < stations.length; i++) {
    const st = stations[i];
    if (st.z <= -0.20) {
      const minNext = stations[i - 1].beltY - (isTaperedNose(arch) ? 0.003 : 0.001);
      if (st.beltY < minNext) {
        const delta = minNext - st.beltY;
        st.beltY = minNext;
        st.crownY = Math.max(st.crownY, st.crownY + delta * 0.65);
      }
    }
  }

  const isTapered = isTaperedNose(arch);
  const stationsPts: Array<Array<[number, number, number]>> = stations.map((st) => {
    const underY = Math.min(st.sillY, spec.groundClearanceM + 0.024);
    const hSpan = Math.max(0.004, st.beltY - 0.016 - st.sillY);
    const midLowY = st.sillY + hSpan * 0.28;
    const midHighY = st.sillY + hSpan * 0.72;
    const w = st.halfW;
    const wLow = Math.max(w * 0.78, w * 0.87 - st.wheelInset * 0.65 + st.archFlare * 0.35);
    const wMid = Math.max(w * 0.88, w * 0.99 - st.wheelInset * 0.25 + st.archFlare * 0.75);
    const wPeak = Math.max(w * 0.92, w * 1.01 - st.wheelInset * 0.05 + st.archFlare);

    const lowerZ = st.z + st.noseUnderRake;
    const underCornerZ = lowerZ + st.cornerPullZ * 0.68;
    const cornerZ = st.z + st.noseUnderRake * 0.5 + st.cornerPullZ;
    const shoulderZ = st.z + st.noseUpperRake * 0.72 + st.cornerPullZ * 0.74;
    const hoodEdgeZ = st.z + st.noseUpperRake * 0.92 + st.cornerPullZ * 0.34;
    const crownZ = st.z + st.noseUpperRake;

    const fenderSeamFrac = isTapered ? 0.70 : 0.72;
    const fenderSeamY =
      st.beltY + (isTapered ? 0.015 + st.fenderCrestY * 0.35 : 0.012 + st.fenderCrestY * 0.25);

    return [
      [0, underY, lowerZ], // 0: bottom center
      [wLow, st.sillY, underCornerZ], // 1: right lower sill
      [wMid, midLowY, cornerZ], // 2: right lower flare
      [wPeak, midHighY, cornerZ], // 3: right fender/door peak
      [w * 0.93, st.beltY - 0.016, shoulderZ], // 4: right shoulder crease
      [w * fenderSeamFrac, fenderSeamY, hoodEdgeZ], // 5: right fender crest / hood seam
      [0, st.crownY, crownZ], // 6: top center crown
      [-w * fenderSeamFrac, fenderSeamY, hoodEdgeZ], // 7: left fender crest / hood seam
      [-w * 0.93, st.beltY - 0.016, shoulderZ], // 8: left shoulder crease
      [-wPeak, midHighY, cornerZ], // 9: left fender/door peak
      [-wMid, midLowY, cornerZ], // 10: left lower flare
      [-wLow, st.sillY, underCornerZ], // 11: left lower sill
    ];
  });

  const underPanel = buildPanelStrip(stationsPts, [11, 0, 1]);
  const rightFlank = buildPanelStrip(stationsPts, [1, 2, 3, 4]);
  const upperDeck = buildPanelStrip(stationsPts, [4, 5, 6, 7, 8]);
  const leftFlank = buildPanelStrip(stationsPts, [8, 9, 10, 11]);

  const fSt = stations[0];
  const rSt = stations[stations.length - 1];
  const frontCap = buildEndCap(
    stationsPts[0],
    [0, (fSt.sillY + fSt.beltY) * 0.46, fSt.z + (isMargrave || isEisenhart ? 0.008 : 0.014)],
    true
  );
  const rearCap = buildEndCap(
    stationsPts[stationsPts.length - 1],
    [0, (rSt.sillY + rSt.beltY) * 0.5, rSt.z],
    false
  );

  const bodyShell = mergeCarParts([
    underPanel,
    rightFlank,
    upperDeck,
    leftFlank,
    frontCap,
    rearCap,
  ]);

  // Dark inner wheel-well liners behind all 4 wheel arches (staggered front/rear radii & widths)
  const wheelWells: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (const [axleZ, wDim, cy] of [
      [spec.frontAxleZ, frontWheel, frontWheelCY],
      [spec.rearAxleZ, rearWheel, rearWheelCY],
    ] as const) {
      const wellDepth = Math.min(wDim.widthM + 0.07, halfW * 0.42);
      const wellRadius = wDim.radiusM + (isSuv ? 0.022 : 0.015);
      const well = new THREE.CylinderGeometry(
        wellRadius,
        wellRadius,
        wellDepth,
        20,
        1,
        true,
        0,
        Math.PI
      );
      well.rotateZ(Math.PI / 2);
      if (well.index) {
        const arr = well.index.array as Uint16Array | Uint32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const tmp = arr[i + 1];
          arr[i + 1] = arr[i + 2];
          arr[i + 2] = tmp;
        }
        well.index.needsUpdate = true;
        well.computeVertexNormals();
      }
      well.translate(side * (halfW - 0.062 - wellDepth * 0.5), cy, axleZ);
      wheelWells.push(well);
    }
  }

  return {bodyShell, wheelWells, stations};
}

/**
 * Builds an authentic sculpted cabin greenhouse with curved lofted glass & roof,
 * swept Catmull-Rom A/C-pillars, flying buttresses / targa nacelles, and exposed interior seats/wheel.
 */
function buildGreenhouseAssembly(
  spec: TrafficCarSpec,
  arch: CarVisualArchetype
): {
  glassParts: THREE.BufferGeometry[];
  paintedRoofParts: THREE.BufferGeometry[];
  trimFrameParts: THREE.BufferGeometry[];
  chromeFrameParts: THREE.BufferGeometry[];
  brushedAlumFrameParts: THREE.BufferGeometry[];
} {
  const glassParts: THREE.BufferGeometry[] = [];
  const paintedRoofParts: THREE.BufferGeometry[] = [];
  const trimFrameParts: THREE.BufferGeometry[] = [];
  const chromeFrameParts: THREE.BufferGeometry[] = [];
  const brushedAlumFrameParts: THREE.BufferGeometry[] = [];

  const halfW = spec.widthM * 0.5;
  const rearZ = spec.lengthM * 0.5;
  const isMid = isMidEngineBody(spec, arch);
  const isSuv = spec.style === 'suv';
  const isCoupe = spec.style === 'coupe';
  const isSaloon = spec.style === 'sedan';
  const isLumiere = arch === 'luxury_lumiere';
  const isMargrave = arch === 'luxury_margrave';
  const isEisenhart = arch === 'luxury_eisenhart';
  const isBrenner = arch === 'tauern_brenner';
  const isKarst = arch === 'tauern_karst';
  const isTarga = arch === 'tauern_kamm' || arch === 'hyper_grat9';
  const isStratum = arch === 'hyper_stratum';
  const isLongGt = isLongHoodFrontMid(arch);

  const shiftZ = spec.cabinShiftZ ?? (isLumiere ? 0.30 : isLongGt ? 0.16 : isMid ? -0.14 : 0);

  // Proportional longitudinal glasshouse anchors (-Z front, +Z rear) scaled to wheelbase/overhangs
  let wsBotZ: number;
  let wsTopZ: number;
  let roofRearZ: number;
  let rearBotZ: number;

  if (isLumiere) {
    wsBotZ = -0.58 + shiftZ;
    wsTopZ = 0.04 + shiftZ;
    roofRearZ = 0.72 + shiftZ;
    rearBotZ = 1.66 + shiftZ;
  } else if (isSuv) {
    wsBotZ = spec.frontAxleZ * 0.56 + shiftZ * 0.25;
    wsTopZ = spec.frontAxleZ * 0.22 + shiftZ * 0.25;
    roofRearZ =
      isMargrave
        ? rearZ - 0.50
        : arch === 'luxury_belgravia'
          ? rearZ - 0.68
          : rearZ - 0.56;
    rearBotZ = rearZ - 0.14;
  } else if (isSaloon) {
    wsBotZ = spec.frontAxleZ * 0.43 + shiftZ * 0.35;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ * 0.35;
    if (isBrenner) {
      roofRearZ = spec.rearAxleZ * 0.68;
      rearBotZ = rearZ - 0.32;
    } else {
      const isNocturne = spec.carId === 'margrave_nocturne';
      roofRearZ = spec.rearAxleZ * (isMargrave ? (isNocturne ? 0.76 : 0.84) : 0.74);
      rearBotZ = Math.min(rearZ - 0.42, spec.rearAxleZ + (isMargrave ? (isNocturne ? 0.28 : 0.31) : 0.30));
    }
  } else if (isKarst) {
    wsBotZ = spec.frontAxleZ * 0.52 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ;
    roofRearZ = spec.rearAxleZ * 0.48 + shiftZ;
    rearBotZ = rearZ - 0.36;
  } else if (isMid) {
    wsBotZ = spec.frontAxleZ * 0.58 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.14 + shiftZ;
    roofRearZ =
      (isStratum ? 0.28 : isTarga ? 0.34 : spec.rearAxleZ * 0.36) + shiftZ;
    rearBotZ = Math.min(rearZ - 0.26, (isStratum ? 0.92 : spec.rearAxleZ * 0.88) + shiftZ);
  } else {
    wsBotZ = spec.frontAxleZ * 0.48 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ;
    roofRearZ = spec.rearAxleZ * 0.48 + shiftZ;
    rearBotZ = Math.min(rearZ - 0.26, spec.rearAxleZ + 0.18 + shiftZ * 0.4);
  }

  const baseY = isSuv
    ? 1.00
    : isMargrave
      ? 0.95
      : isSaloon
        ? 0.88
        : isStratum
          ? 0.68
          : isMid
            ? 0.74
            : isLumiere
              ? 0.87
              : 0.83;
  const roofY = spec.heightM;

  // Tumblehome widths
  const beltW = halfW * (isStratum ? 0.62 : isMid ? 0.78 : isMargrave ? 0.85 : isLumiere ? 0.82 : 0.83);
  const roofW = halfW * (isStratum ? 0.44 : isMid ? 0.56 : isSuv ? 0.70 : isMargrave ? 0.72 : isLumiere ? 0.62 : 0.64);

  // 6-station curved glasshouse shell (windshield bow, header, mid-roof dome, rear header, fastback mid, base)
  const wsMidZ = (wsBotZ + wsTopZ) * 0.5 - 0.04;
  const wsMidY = baseY + (roofY - baseY) * 0.56;
  const roofMidZ = (wsTopZ + roofRearZ) * 0.5;
  const backMidZ = (roofRearZ + rearBotZ) * 0.5 + 0.025;
  const backMidY =
    isKarst || isBrenner || isLumiere
      ? baseY + (roofY - baseY) * 0.56
      : baseY + (roofY - baseY) * 0.48;

  const gStations = [
    {z: wsBotZ, y: baseY - 0.012, w: beltW * 0.90, crown: 0.012, zBow: -0.055},
    {z: wsMidZ, y: wsMidY, w: (beltW * 0.9 + roofW * 0.95) * 0.5, crown: 0.022, zBow: -0.042},
    {z: wsTopZ, y: roofY - 0.016, w: roofW * 0.96, crown: 0.026, zBow: -0.022},
    {z: roofMidZ, y: roofY - 0.005, w: roofW * 0.95, crown: 0.030, zBow: 0},
    {z: roofRearZ, y: roofY - 0.022, w: roofW * 0.91, crown: 0.020, zBow: 0.018},
    {z: backMidZ, y: backMidY, w: (roofW * 0.91 + beltW * 0.84) * 0.5, crown: 0.016, zBow: 0.028},
    {
      z: rearBotZ,
      y: baseY + (isMid ? 0.018 : isLumiere ? 0.016 : 0.006),
      w: beltW * (isMid ? 0.74 : isCoupe ? 0.82 : 0.87),
      crown: 0.010,
      zBow: 0.038,
    },
  ];

  const gStationPts: Array<Array<[number, number, number]>> = gStations.map((s) => [
    [s.w, baseY - 0.035, s.z], // 0: right base
    [s.w * 0.96, s.y - 0.010, s.z], // 1: right upper shoulder
    [0, s.y + s.crown, s.z + s.zBow], // 2: top center
    [-s.w * 0.96, s.y - 0.010, s.z], // 3: left upper shoulder
    [-s.w, baseY - 0.035, s.z], // 4: left base
    [0, baseY - 0.055, s.z], // 5: bottom center
  ]);

  const gRightSide = buildPanelStrip(gStationPts, [0, 1]);
  const gTopRoofGlass = buildPanelStrip(gStationPts, [1, 2, 3]);
  const gLeftSide = buildPanelStrip(gStationPts, [3, 4]);
  const gBottomFloor = buildPanelStrip(gStationPts, [4, 5, 0]);
  const gFrontCap = buildEndCap(
    gStationPts[0],
    [0, (baseY + roofY) * 0.47, wsBotZ - 0.05],
    true
  );
  const gRearCap = buildEndCap(
    gStationPts[gStationPts.length - 1],
    [0, (baseY + roofY) * 0.47, rearBotZ + 0.04],
    false
  );
  glassParts.push(
    mergeCarParts([gRightSide, gTopRoofGlass, gLeftSide, gBottomFloor, gFrontCap, gRearCap])
  );

  // 2. Curved Lofted Painted Roof Panel (matches exact glasshouse roof arc & tumblehome)
  const rStations = [gStations[2], gStations[3], gStations[4]];
  const roofPts: Array<Array<[number, number, number]>> = rStations.map((s, idx) => {
    const rw = s.w * 0.96;
    const ry = s.y + 0.012;
    const doubleBubble =
      (arch === 'hyper_solen' ||
        arch === 'hyper_breva' ||
        arch === 'luxury_lario' ||
        arch === 'track_sturm' ||
        arch === 'super_riptide') &&
      idx === 1
        ? 0.014
        : 0;
    return [
      [rw, ry - 0.018, s.z],
      [rw * 0.55, ry + s.crown * 0.85 + doubleBubble, s.z + s.zBow * 0.6],
      [0, ry + s.crown + (doubleBubble > 0 ? -0.004 : 0.008), s.z + s.zBow],
      [-rw * 0.55, ry + s.crown * 0.85 + doubleBubble, s.z + s.zBow * 0.6],
      [-rw, ry - 0.018, s.z],
    ];
  });
  const roofShell = buildPanelStrip(roofPts, [0, 1, 2, 3, 4]);
  const roofUnderPts: Array<Array<[number, number, number]>> = rStations.map((s) => {
    const rw = s.w * 0.94;
    const ry = s.y - 0.008;
    return [
      [-rw, ry, s.z],
      [0, ry + 0.006, s.z],
      [rw, ry, s.z],
    ];
  });
  const roofBottom = buildPanelStrip(roofUnderPts, [0, 1, 2]);
  const roofFrontCap = buildEndCap(
    [...roofPts[0], ...roofUnderPts[0].slice().reverse()],
    [0, roofY, wsTopZ],
    true
  );
  const roofRearCap = buildEndCap(
    [...roofPts[2], ...roofUnderPts[2].slice().reverse()],
    [0, roofY - 0.005, roofRearZ],
    false
  );
  const fullRoofGeo = mergeCarParts([roofShell, roofBottom, roofFrontCap, roofRearCap]);
  if (isTarga || arch === 'hyper_astrale') {
    trimFrameParts.push(fullRoofGeo); // Exposed carbon targa roof insert
  } else {
    paintedRoofParts.push(fullRoofGeo);
  }

  // Roof ram-air induction scoop (Nordmark Kalmar, Morven Cairn, Nordmark Skagen, Caldera Mojave, Valcaro Saetta)
  if (
    arch === 'hyper_kalmar' ||
    arch === 'hyper_cairn' ||
    arch === 'hyper_skagen' ||
    arch === 'hyper_mojave' ||
    arch === 'super_saetta'
  ) {
    const scoop = new THREE.Shape();
    scoop.moveTo(-0.32, 0);
    scoop.lineTo(0.28, 0);
    scoop.quadraticCurveTo(0.18, 0.075, -0.08, 0.072);
    scoop.lineTo(-0.28, 0.042);
    scoop.closePath();
    const scoopGeo = extrudeSideProfile(scoop, 0.22, 0.008, 8);
    scoopGeo.translate(0, roofY + 0.015, roofMidZ - 0.05);
    trimFrameParts.push(scoopGeo);

    if (arch === 'super_saetta') {
      // Twin outer roof-edge aero strakes (original twin-strake deck stabilizers)
      const strakeShape = new THREE.Shape();
      strakeShape.moveTo(0, 0);
      strakeShape.lineTo(0.74, 0);
      strakeShape.lineTo(0.68, 0.062);
      strakeShape.lineTo(0.06, 0.095);
      strakeShape.closePath();
      for (const side of [-1, 1]) {
        const edgeStrake = extrudeSideProfile(strakeShape, 0.018, 0.004, 6);
        edgeStrake.translate(side * (roofW * 0.62), baseY + 0.11, roofRearZ - 0.04);
        trimFrameParts.push(edgeStrake);
      }
    }
  }

  // Flush luxury SUV longitudinal roof rails
  if (isSuv) {
    for (const side of [-1, 1]) {
      const railPts = [
        new THREE.Vector3(side * (roofW * 0.84), roofY + 0.018, wsTopZ + 0.14),
        new THREE.Vector3(side * (roofW * 0.84), roofY + 0.026, roofMidZ),
        new THREE.Vector3(side * (roofW * 0.82), roofY + 0.012, roofRearZ - 0.12),
      ];
      const rail = buildSweptCurveBeam(railPts, 0.014, 0.85, 1.4, 10, 6);
      if (spec.darkChrome) trimFrameParts.push(rail);
      else chromeFrameParts.push(rail);
    }
  }

  // 3. Swept Curved A-Pillars
  const isBlackedVisor = arch === 'hyper_skagen' || arch === 'hyper_astrale' || arch === 'hyper_kalmar';
  for (const side of [-1, 1]) {
    const aPts = [
      new THREE.Vector3(side * (beltW * 0.89), baseY - 0.015, wsBotZ),
      new THREE.Vector3(
        side * ((beltW * 0.89 + roofW * 0.90) * 0.5 + 0.006),
        wsMidY + 0.002,
        wsMidZ
      ),
      new THREE.Vector3(side * (roofW * 0.89), roofY - 0.032, wsTopZ),
    ];
    const aPillar = buildSweptCurveBeam(aPts, 0.022, 1.0, 1.15, 12, 8);
    if (isBlackedVisor) trimFrameParts.push(aPillar);
    else paintedRoofParts.push(aPillar);
  }

  // 4. Swept Curved C-Pillars / Flying Buttresses / Targa Nacelles
  if (
    arch === 'track_redrock' ||
    arch === 'super_rubino' ||
    arch === 'hyper_breva' ||
    arch === 'hyper_wedge'
  ) {
    for (const side of [-1, 1]) {
      const bStart = new THREE.Vector3(side * (roofW * 0.88), roofY - 0.015, roofRearZ - 0.04);
      const bEnd = new THREE.Vector3(side * (halfW * 0.88), baseY + 0.03, rearBotZ + 0.16);
      paintedRoofParts.push(buildFlyingButtressGeo(bStart, bEnd, 0.048, 0.046));
    }
  } else if (isTarga) {
    // Open-cockpit targa twin aerodynamic speedster nacelles behind headrests
    const nacShape = new THREE.Shape();
    nacShape.moveTo(-0.36, 0);
    nacShape.lineTo(0.46, 0);
    nacShape.quadraticCurveTo(0.18, 0.17, -0.22, 0.19);
    nacShape.quadraticCurveTo(-0.34, 0.18, -0.36, 0);
    nacShape.closePath();
    for (const side of [-1, 1]) {
      const nacelle = extrudeSideProfile(nacShape, 0.28, 0.014, 10);
      nacelle.translate(side * (roofW * 0.56), baseY + 0.01, roofRearZ + 0.36);
      paintedRoofParts.push(nacelle);

      const rollHoop = new THREE.TorusGeometry(0.088, 0.016, 8, 16, Math.PI);
      rollHoop.translate(side * (roofW * 0.56), baseY + 0.16, roofRearZ + 0.08);
      chromeFrameParts.push(rollHoop);
    }
  } else {
    for (const side of [-1, 1]) {
      const cPts = [
        new THREE.Vector3(side * (roofW * 0.86), roofY - 0.042, roofRearZ),
        new THREE.Vector3(
          side * ((roofW * 0.86 + beltW * 0.84) * 0.5 + 0.006),
          backMidY + 0.004,
          backMidZ
        ),
        new THREE.Vector3(side * (beltW * 0.84), baseY + 0.005, rearBotZ),
      ];
      const isNocturne = spec.carId === 'margrave_nocturne';
      const pillarThick = isMargrave ? (isNocturne ? 0.036 : 0.044) : isMid ? 0.036 : isLumiere ? 0.034 : 0.030;
      paintedRoofParts.push(buildSweptCurveBeam(cPts, pillarThick, 1.0, isMargrave ? 1.25 : isLumiere ? 1.35 : 1.20, 12, 8));

      // Coachbuilt Margrave saloon privacy C-pillar sail panel
      if (isMargrave && isSaloon) {
        const sailFwd = isNocturne ? 0.22 : 0.34;
        const midY = (roofY + baseY) * 0.5 - 0.016;
        const topHalfH = (roofY - baseY) * 0.5 - 0.018;
        const botHalfH = (roofY - baseY) * 0.5;
        const midZ = (roofRearZ + rearBotZ) * 0.5;
        const topOffZ = roofRearZ - midZ;
        const botOffZ = rearBotZ - midZ;
        const sailShape = new THREE.Shape();
        sailShape.moveTo(topOffZ - sailFwd, topHalfH);
        sailShape.lineTo(topOffZ + 0.01, topHalfH);
        sailShape.lineTo(botOffZ + 0.02, -botHalfH);
        sailShape.lineTo(botOffZ - sailFwd * 1.15, -botHalfH);
        sailShape.closePath();
        const sailSlab = extrudeSideProfile(sailShape, 0.042, 0.005, 6);
        const tumbleRad = Math.atan2(beltW * 0.84 - roofW * 0.86, Math.max(0.2, roofY - baseY));
        sailSlab.rotateZ(side * tumbleRad);
        sailSlab.translate(side * ((roofW * 0.86 + beltW * 0.84) * 0.5), midY, midZ);
        paintedRoofParts.push(sailSlab);
      }
    }
  }

  // 5. B-Pillars & Chrome/Brushed-Aluminum/Black Window Beltline Surround
  const bZ = (wsTopZ + roofRearZ) * 0.44;
  for (const side of [-1, 1]) {
    const bPts = [
      new THREE.Vector3(side * (beltW * 0.92), baseY - 0.02, bZ),
      new THREE.Vector3(side * (roofW * 0.94), roofY - 0.02, bZ),
    ];
    const bPillar = buildSweptCurveBeam(bPts, 0.018, 0.9, 1.7, 6, 8);
    if (isEisenhart) chromeFrameParts.push(bPillar);
    else trimFrameParts.push(bPillar);

    // Beltline trim strip along door window sill
    const sillPts = [
      new THREE.Vector3(side * (beltW * 0.93), baseY - 0.012, wsBotZ + 0.06),
      new THREE.Vector3(side * (beltW * 0.94), baseY - 0.008, (wsBotZ + rearBotZ) * 0.5),
      new THREE.Vector3(side * (beltW * 0.87), baseY + 0.004, rearBotZ - 0.06),
    ];
    const sillTrim = buildSweptCurveBeam(sillPts, isLumiere ? 0.010 : 0.012, 1.05, 1.0, 12, 6);
    if (isLumiere) {
      // Continuous brushed aluminum daylight-opening window surround (sill + swept upper roof arch)
      brushedAlumFrameParts.push(sillTrim);
      const upperSurroundPts = [
        new THREE.Vector3(side * (beltW * 0.925), baseY - 0.006, wsBotZ + 0.08),
        new THREE.Vector3(side * ((beltW * 0.90 + roofW * 0.94) * 0.5 + 0.010), wsMidY + 0.006, wsMidZ + 0.02),
        new THREE.Vector3(side * (roofW * 0.938), roofY - 0.010, wsTopZ + 0.02),
        new THREE.Vector3(side * (roofW * 0.935), roofY - 0.004, roofMidZ),
        new THREE.Vector3(side * (roofW * 0.90), roofY - 0.014, roofRearZ),
        new THREE.Vector3(side * ((roofW * 0.89 + beltW * 0.84) * 0.5 + 0.008), backMidY + 0.004, backMidZ - 0.04),
        new THREE.Vector3(side * (beltW * 0.86), baseY + 0.008, rearBotZ - 0.14),
      ];
      brushedAlumFrameParts.push(buildSweptCurveBeam(upperSurroundPts, 0.0095, 0.78, 1.0, 22, 6));
    } else if (isMargrave || isEisenhart || arch === 'luxury_belgravia') {
      chromeFrameParts.push(sillTrim);
    } else {
      trimFrameParts.push(sillTrim);
    }
  }

  // 6. Sculpted Cabin Interior Silhouette (bolstered seats, dash, console, steering wheel + philosophy cues)
  const inferredPhilosophy: 'hypercar' | 'supercar' | 'luxury' =
    spec.cabinPhilosophy ??
    (arch.startsWith('hyper_')
      ? 'hypercar'
      : arch.startsWith('luxury_') ||
          arch === 'tauern_brenner' ||
          arch === 'sedan_sport' ||
          arch === 'suv_luxury'
        ? 'luxury'
        : 'supercar');
  const interiorParts = buildCabinInteriorParts(
    beltW,
    baseY,
    roofY,
    wsTopZ,
    roofRearZ,
    isMid,
    inferredPhilosophy
  );
  trimFrameParts.push(...interiorParts);

  return {glassParts, paintedRoofParts, trimFrameParts, chromeFrameParts, brushedAlumFrameParts};
}

/**
 * Builds sculpted automotive exterior geometries for all vehicles, with optional split
 * showroom accent meshes (forged carbon aero + brushed aluminum window surrounds).
 */
function buildCarGeometriesDetailed(
  spec: TrafficCarSpec,
  splitAccents: boolean
): ShowroomCarGeometrySet {
  const arch = resolveArchetype(spec);
  const wingStyle = resolveWingStyle(spec, arch);
  const isLumiere = arch === 'luxury_lumiere';
  const bodyParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const forgedCarbonParts: THREE.BufferGeometry[] = [];
  const brushedAlumParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const leftSigParts: THREE.BufferGeometry[] = [];
  const rightSigParts: THREE.BufferGeometry[] = [];

  const targetForgedCarbon = splitAccents && isLumiere ? forgedCarbonParts : trimParts;
  const targetBrushedAlum = splitAccents && isLumiere ? brushedAlumParts : chromeParts;

  // 1. Sculpted 3D lofted lower body + inner wheel-well liners
  const {bodyShell, wheelWells, stations} = buildLoftedBodyShell(spec, arch);
  bodyParts.push(bodyShell);
  trimParts.push(...wheelWells);

  const sampleBodyStation = (targetZ: number): BodyStation => {
    let best = stations[0];
    let bestDist = Math.abs(best.z - targetZ);
    for (let i = 1; i < stations.length; i++) {
      const d = Math.abs(stations[i].z - targetZ);
      if (d < bestDist) {
        best = stations[i];
        bestDist = d;
      }
    }
    return best;
  };

  // 2. Sculpted curved cabin greenhouse + interior silhouette
  const {glassParts, paintedRoofParts, trimFrameParts, chromeFrameParts, brushedAlumFrameParts} =
    buildGreenhouseAssembly(spec, arch);
  bodyParts.push(...paintedRoofParts);
  trimParts.push(...trimFrameParts);
  chromeParts.push(...chromeFrameParts);
  targetBrushedAlum.push(...brushedAlumFrameParts);

  const frontZ = -spec.lengthM * 0.5;
  const rearZ = spec.lengthM * 0.5;
  const carId = spec.carId;
  const isMid = isMidEngineBody(spec, arch);
  const isWedge = isWedgeArch(arch);
  const isMorven = isMorvenAero(arch);
  const isSuv = spec.style === 'suv';
  const isMargrave = arch === 'luxury_margrave';
  const isMargraveNocturne = carId === 'margrave_nocturne';
  const isEisenhart = arch === 'luxury_eisenhart';
  const isEisenhartArchon = carId === 'eisenhart_archon';
  const isEisenhartColossus = carId === 'eisenhart_colossus';
  const isBelgravia = arch === 'luxury_belgravia';
  const isBelgraviaHenley = carId === 'margrave_henley';
  const isLongGt = isLongHoodFrontMid(arch);

  // 3. Teardrop Aerodynamic Wing Mirrors on Swept Stalks
  const mirrorZ =
    arch === 'hyper_solen'
      ? Math.max(frontZ + 0.58, spec.frontAxleZ * 0.78) // Veltari Solen front-fender mounted stalk mirrors
      : isMid
        ? Math.min(-0.48, spec.frontAxleZ * 0.42)
        : isLongGt
          ? spec.frontAxleZ * 0.26
          : spec.style === 'sedan' || isSuv
            ? spec.frontAxleZ * 0.40
            : -0.56;
  const mirrorSt = sampleBodyStation(mirrorZ);
  const mirrorX = mirrorSt.halfW * 0.94 + (arch === 'hyper_solen' ? 0.11 : 0.092);
  const mirrorY =
    arch === 'hyper_solen'
      ? mirrorSt.beltY + 0.12
      : isSuv
        ? mirrorSt.beltY + 0.04
        : isMid
          ? Math.max(0.78, mirrorSt.beltY + 0.04)
          : mirrorSt.beltY + 0.03;
  for (const side of [-1, 1]) {
    const stalkPts = [
      new THREE.Vector3(side * (mirrorSt.halfW * 0.91), mirrorSt.beltY - 0.02, mirrorZ + 0.03),
      new THREE.Vector3(side * (mirrorX - 0.04), mirrorY - 0.01, mirrorZ),
    ];
    trimParts.push(buildSweptCurveBeam(stalkPts, 0.013, 0.9, 1.6, 6, 6));

    const cap = buildTeardropMirrorCap(0.145, 0.142, 0.068);
    cap.rotateY(side * -0.16);
    cap.translate(side * mirrorX, mirrorY + 0.008, mirrorZ);
    bodyParts.push(cap);

    const lens = new THREE.CylinderGeometry(0.032, 0.032, 0.01, 12);
    lens.rotateX(Math.PI / 2);
    lens.scale(1.6, 0.85, 1.0);
    lens.rotateY(side * -0.16);
    lens.translate(side * mirrorX, mirrorY + 0.008, mirrorZ + 0.052);
    chromeParts.push(lens);
  }

  // 4. Flush Pop-Out / Seamless Aero Door Handles, Fender Vents & Side Strakes
  const handleY = isSuv ? 0.94 : isMid ? 0.65 : isLumiere ? 0.785 : isMargrave ? 0.85 : 0.78;
  const handleZ = isLumiere ? 0.34 : isLongGt ? 0.16 : isMid ? -0.05 : -0.04;
  const handleSt = sampleBodyStation(handleZ);
  for (const side of [-1, 1]) {
    if (isLumiere) {
      // Seamless flush body-integrated door handle with hairline dark micro-recess
      const hRecess = new THREE.BoxGeometry(0.010, 0.022, 0.136);
      hRecess.translate(side * (handleSt.halfW * 0.950), handleY, handleZ);
      trimParts.push(hRecess);

      const hFlush = new THREE.BoxGeometry(0.012, 0.016, 0.124);
      hFlush.translate(side * (handleSt.halfW * 0.952), handleY, handleZ);
      bodyParts.push(hFlush);
    } else {
      const hPocket = new THREE.BoxGeometry(0.016, 0.028, 0.148);
      hPocket.translate(side * (handleSt.halfW * 0.945), handleY, handleZ);
      trimParts.push(hPocket);

      const hFront = new THREE.CapsuleGeometry(0.010, 0.112, 4, 6);
      hFront.rotateX(Math.PI / 2);
      hFront.translate(side * (handleSt.halfW * 0.962), handleY, handleZ);
      chromeParts.push(hFront);
    }
    if (spec.style === 'sedan' || spec.style === 'suv') {
      const rearHandleZ = Math.min(0.92, spec.rearAxleZ * 0.46);
      const rHandleSt = sampleBodyStation(rearHandleZ);
      const rPocket = new THREE.BoxGeometry(0.016, 0.028, 0.148);
      rPocket.translate(side * (rHandleSt.halfW * 0.945), handleY, rearHandleZ);
      trimParts.push(rPocket);

      const hRear = new THREE.CapsuleGeometry(0.010, 0.112, 4, 6);
      hRear.rotateX(Math.PI / 2);
      hRear.translate(side * (rHandleSt.halfW * 0.962), handleY, rearHandleZ);
      chromeParts.push(hRear);
    }

    // Front fender aerodynamic wheel-arch extractor louvers on supercars & GT coupes
    if (spec.style === 'supercar' || arch === 'track_sturm' || arch === 'luxury_cambria') {
      const fVentZ = spec.frontAxleZ + 0.42;
      const fVentSt = sampleBodyStation(fVentZ);
      const fenderRecess = new THREE.BoxGeometry(0.018, 0.11, 0.14);
      fenderRecess.translate(side * (fVentSt.halfW * 0.948), fVentSt.beltY - 0.14, fVentZ);
      trimParts.push(fenderRecess);
      for (let li = -1; li <= 1; li++) {
        const louverBlade = new THREE.BoxGeometry(0.022, 0.012, 0.11);
        louverBlade.rotateZ(side * -0.18);
        louverBlade.translate(
          side * (fVentSt.halfW * 0.960),
          fVentSt.beltY - 0.14 + li * 0.030,
          fVentZ
        );
        chromeParts.push(louverBlade);
      }
    }

    // Margrave & Eisenhart chrome lower sill strip + Cambria/Sturm side fender strake
    if (isMargrave || isEisenhart) {
      const sillChrome = buildSweptCurveBeam(
        [
          new THREE.Vector3(
            side * (handleSt.halfW * 0.90),
            spec.groundClearanceM + 0.04,
            spec.frontAxleZ * 0.62
          ),
          new THREE.Vector3(
            side * (handleSt.halfW * 0.90),
            spec.groundClearanceM + 0.04,
            spec.rearAxleZ * 0.62
          ),
        ],
        0.012,
        1.0,
        1.0,
        6,
        6
      );
      chromeParts.push(sillChrome);
    } else if (arch === 'luxury_cambria' || arch === 'track_sturm') {
      const strakeZ = spec.frontAxleZ + 0.56;
      const strakeSt = sampleBodyStation(strakeZ);
      const strake = new THREE.BoxGeometry(0.022, 0.018, 0.34);
      strake.translate(side * (strakeSt.halfW * 0.97), strakeSt.beltY - 0.14, strakeZ);
      chromeParts.push(strake);
    }
  }

  // 5. Sculpted Rocker Skirts, Aero Strakes & Mid/Rear-Engine Intakes
  const midSt = sampleBodyStation(0.15);
  const skirtLen = Math.max(0.8, spec.rearAxleZ - spec.frontAxleZ - spec.wheelRadiusM * 2.15);
  for (const side of [-1, 1]) {
    const skirtProfile = new THREE.Shape();
    skirtProfile.moveTo(0, -skirtLen * 0.5);
    skirtProfile.lineTo(0.08, -skirtLen * 0.46);
    skirtProfile.lineTo(0.10, skirtLen * 0.46);
    skirtProfile.lineTo(0, skirtLen * 0.5);
    skirtProfile.closePath();
    const skirt = extrudePlanProfile(skirtProfile, 0.052, 0.006, 8);
    if (side < 0) skirt.rotateY(Math.PI);
    skirt.translate(side * (midSt.halfW * 0.90), spec.groundClearanceM + 0.022, 0);
    trimParts.push(skirt);

    if (arch === 'hyper_couronne') {
      // Bellerive Couronne dual angular upper & lower carbon shoulder aero blades
      const upperBlade = new THREE.BoxGeometry(0.044, 0.022, 0.48);
      upperBlade.rotateX(0.14);
      upperBlade.rotateY(side * -0.08);
      upperBlade.translate(side * (midSt.halfW * 0.96), spec.heightM - 0.18, 0.34);
      targetForgedCarbon.push(upperBlade);

      const lowerBlade = new THREE.BoxGeometry(0.052, 0.026, 0.56);
      lowerBlade.rotateX(-0.08);
      lowerBlade.rotateY(side * -0.06);
      lowerBlade.translate(side * (midSt.halfW * 0.96), spec.groundClearanceM + 0.24, 0.36);
      targetForgedCarbon.push(lowerBlade);
    } else if (arch === 'super_riptide') {
      // Caldera Riptide twin-blade horizontal side intake vane
      const vane = new THREE.BoxGeometry(0.048, 0.024, 0.42);
      vane.rotateY(side * -0.10);
      vane.translate(side * (midSt.halfW * 0.96), 0.52, 0.42);
      trimParts.push(vane);
      const upperVane = new THREE.BoxGeometry(0.044, 0.018, 0.34);
      upperVane.rotateY(side * -0.10);
      upperVane.translate(side * (midSt.halfW * 0.96), 0.60, 0.46);
      trimParts.push(upperVane);
    } else if (arch === 'tauern_karst') {
      // Tauern Karst-6 rear-quarter fender air intake ducts ahead of rear wheels
      const qZ = spec.rearAxleZ - 0.50;
      const qSt = sampleBodyStation(qZ);
      const qShape = new THREE.Shape();
      qShape.moveTo(-0.16, -0.07);
      qShape.lineTo(0.12, -0.09);
      qShape.lineTo(0.14, 0.10);
      qShape.lineTo(-0.10, 0.08);
      qShape.closePath();
      const qDuct = extrudeSideProfile(qShape, 0.052, 0.007, 6);
      qDuct.translate(side * (qSt.halfW * 0.94), 0.62, qZ);
      trimParts.push(qDuct);
    } else if (arch === 'super_raijin') {
      // Kurogane Raijin upper rear-fender C-pillar intake scoops
      const cIntakeZ = spec.rearAxleZ - 0.44;
      const cSt = sampleBodyStation(cIntakeZ);
      const cIntake = new THREE.BoxGeometry(0.052, 0.085, 0.24);
      cIntake.rotateY(side * -0.12);
      cIntake.translate(side * (cSt.halfW * 0.89), cSt.beltY + 0.03, cIntakeZ);
      trimParts.push(cIntake);
    } else if (arch === 'super_saetta') {
      // Valcaro Saetta rear-fender intake scoops ahead of rear haunches
      const qZ = spec.rearAxleZ - 0.52;
      const qSt = sampleBodyStation(qZ);
      const qIntake = new THREE.BoxGeometry(0.056, 0.14, 0.26);
      qIntake.rotateY(side * -0.08);
      qIntake.translate(side * (qSt.halfW * 0.93), 0.64, qZ);
      trimParts.push(qIntake);
    } else if (isMorven) {
      // Deep sculpted door air channel + upper rear quarter intake on Severn
      const dZ = Math.min(0.42, spec.rearAxleZ * 0.32);
      const dSt = sampleBodyStation(dZ);
      const dScoop = new THREE.Shape();
      dScoop.moveTo(-0.28, -0.08);
      dScoop.lineTo(0.20, -0.14);
      dScoop.lineTo(0.24, 0.14);
      dScoop.lineTo(-0.16, 0.12);
      dScoop.closePath();
      const doorChannel = extrudeSideProfile(dScoop, 0.065, 0.008, 8);
      doorChannel.rotateY(side * -0.05);
      doorChannel.translate(side * (dSt.halfW * 0.93), 0.52, dZ);
      trimParts.push(doorChannel);

      if (arch === 'super_severn') {
        const qDuctZ = spec.rearAxleZ - 0.42;
        const qSt = sampleBodyStation(qDuctZ);
        const upperDuct = new THREE.BoxGeometry(0.052, 0.072, 0.24);
        upperDuct.rotateY(side * -0.10);
        upperDuct.translate(side * (qSt.halfW * 0.90), qSt.beltY - 0.04, qDuctZ);
        trimParts.push(upperDuct);
      }
    } else if (isMid) {
      // Sculpted mid-engine side scoop behind cabin door
      const intakeZ = Math.min(0.48, spec.rearAxleZ * 0.34);
      const intakeSt = sampleBodyStation(intakeZ);
      const scoopShape = new THREE.Shape();
      scoopShape.moveTo(-0.24, -0.09);
      scoopShape.lineTo(0.18, -0.13);
      scoopShape.lineTo(0.22, 0.14);
      scoopShape.lineTo(-0.14, 0.11);
      scoopShape.closePath();
      const scoop = extrudeSideProfile(scoopShape, 0.065, 0.008, 8);
      scoop.rotateY(side * -0.05);
      scoop.translate(side * (intakeSt.halfW * 0.93), 0.52, intakeZ);
      trimParts.push(scoop);
    }
  }

  // 6. Curved Front Aero Splitter, Canards & Marque-Signature Grilles
  const frontLipSt = sampleBodyStation(frontZ + 0.08);
  const splitterHalfW = frontLipSt.halfW * (isLumiere ? 0.92 : isMid || isLongGt ? 0.95 : 0.89);
  if (!isSuv && !isMargrave) {
    const splitter = buildCurvedSplitterGeo(
      splitterHalfW,
      isLumiere ? 0.24 : 0.21,
      0.026,
      isLumiere ? 0.064 : isMid ? 0.072 : 0.054
    );
    splitter.translate(0, spec.groundClearanceM + 0.004, frontZ + (isLumiere ? 0.058 : 0.050));
    targetForgedCarbon.push(splitter);
  }

  if (isMid || arch === 'track_sturm' || arch === 'track_gt' || arch === 'tauern_karst' || isLumiere) {
    for (const side of [-1, 1]) {
      const fin = buildAeroEndplateGeo(isLumiere ? 0.068 : 0.072, 0.19, 0.016);
      fin.translate(
        side * (splitterHalfW * 0.97),
        spec.groundClearanceM + 0.032,
        frontZ + (isLumiere ? 0.145 : 0.135)
      );
      targetForgedCarbon.push(fin);
    }
  }

  // Hood vents & aero extractor ducts on track supercars & hypercars
  if (
    arch === 'tauern_karst' ||
    arch === 'super_rubino' ||
    arch === 'hyper_solen' ||
    isWedge ||
    arch === 'hyper_cairn' ||
    arch === 'track_sturm' ||
    arch === 'luxury_cambria'
  ) {
    const ventZ = isLongGt ? spec.frontAxleZ * 0.72 : spec.frontAxleZ - 0.14;
    const ventSt = sampleBodyStation(ventZ);
    for (const side of [-1, 1]) {
      const vShape = new THREE.Shape();
      vShape.moveTo(-0.08, -0.14);
      vShape.lineTo(0.08, -0.14);
      vShape.lineTo(0.11, 0.14);
      vShape.lineTo(-0.07, 0.14);
      vShape.closePath();
      const vent = extrudePlanProfile(vShape, 0.018, 0.003, 6);
      vent.rotateX(0.14);
      vent.translate(side * (ventSt.halfW * 0.34), ventSt.crownY + 0.006, ventZ);
      trimParts.push(vent);

      // Tauern Karst-6 front fender arch top louvers above front wheels
      if (arch === 'tauern_karst') {
        const fArchSt = sampleBodyStation(spec.frontAxleZ);
        for (let li = -1; li <= 1; li++) {
          const fenderSlit = new THREE.BoxGeometry(0.12, 0.012, 0.036);
          fenderSlit.rotateX(0.12);
          fenderSlit.translate(
            side * (fArchSt.halfW * 0.74),
            fArchSt.beltY + 0.016,
            spec.frontAxleZ + li * 0.065
          );
          trimParts.push(fenderSlit);
        }
      }
    }
  }

  const fNose = stations[0];
  const addPodPart = (
    geo: THREE.BufferGeometry,
    target: THREE.BufferGeometry[],
    lx: number,
    ly: number,
    lz: number,
    pose: {x: number; y: number; z: number; rx?: number; ry?: number; rz?: number}
  ) => {
    geo.translate(lx, ly, lz);
    if (pose.rx) geo.rotateX(pose.rx);
    if (pose.ry) geo.rotateY(pose.ry);
    if (pose.rz) geo.rotateZ(pose.rz);
    geo.translate(pose.x, pose.y, pose.z);
    target.push(geo);
  };

  // Curves a front-mounted X-Y geometry backward toward outer edges so wide grilles wrap the bumper cleanly
  const curveFrontGeometry = (
    geo: THREE.BufferGeometry,
    refHalfW: number,
    pullBackZ = fNose.cornerPullZ * 0.64
  ): THREE.BufferGeometry => {
    const pos = geo.getAttribute('position');
    const denom = Math.max(0.25, refHalfW);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const u = Math.min(1.15, Math.abs(x) / denom);
      pos.setZ(i, pos.getZ(i) + u * u * pullBackZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const frontCornerZ = (xAbs: number, scale = 0.64) => {
    const u = Math.min(1, xAbs / Math.max(0.2, fNose.halfW));
    return frontZ + fNose.noseUnderRake * 0.5 + fNose.cornerPullZ * (u * u * scale);
  };

  // Samples the exact upper front deck/fender surface height, Z, and hood pitch angle for flush headlight seating
  const isTapered = isTaperedNose(arch);
  const sampleUpperFrontSurface = (zOffset: number, uFrac: number) => {
    const zSample = frontZ + zOffset;
    const st = sampleBodyStation(zSample);
    const stBack = sampleBodyStation(zSample + 0.08);
    const evalSurf = (s: BodyStation) => {
      const seamU = isTapered ? 0.70 : 0.72;
      const seamY =
        s.beltY + (isTapered ? 0.015 + s.fenderCrestY * 0.35 : 0.012 + s.fenderCrestY * 0.25);
      const seamZ = s.z + s.noseUpperRake * 0.92 + s.cornerPullZ * 0.34;
      const shoulderY = s.beltY - 0.016;
      const shoulderZ = s.z + s.noseUpperRake * 0.72 + s.cornerPullZ * 0.74;
      const crownZ = s.z + s.noseUpperRake;
      if (uFrac <= seamU) {
        const k = uFrac / seamU;
        return {
          y: s.crownY + (seamY - s.crownY) * k,
          z: crownZ + (seamZ - crownZ) * k,
        };
      }
      const k = Math.min(1, (uFrac - seamU) / (0.93 - seamU));
      return {
        y: seamY + (shoulderY - seamY) * k,
        z: seamZ + (shoulderZ - seamZ) * k,
      };
    };
    const p0 = evalSurf(st);
    const p1 = evalSurf(stBack);
    const slopeRad = Math.max(
      0.08,
      Math.min(0.85, Math.atan2(p1.y - p0.y, Math.max(0.02, p1.z - p0.z)))
    );
    return {
      xAbs: st.halfW * uFrac,
      y: p0.y,
      z: p0.z,
      slopeRad,
    };
  };

  const grilleY = isMargrave
    ? (isSuv ? 0.55 : 0.52)
    : isSuv
      ? 0.52
      : isEisenhart
        ? 0.43
        : isBelgravia
          ? (spec.style === 'sedan' ? 0.42 : 0.36)
          : isLumiere
            ? spec.groundClearanceM + 0.215
            : arch === 'hyper_couronne'
              ? 0.31
              : isMid
                ? 0.235
                : arch === 'luxury_greif'
                  ? 0.39
                  : 0.34;

  if (arch === 'hyper_couronne') {
    // Bellerive Couronne sculpted vortex-arch grille + wing air curtains + central hood spine
    const {frame, backing} = buildArchedGrilleFrame(0.42, 0.26, 'vortex_arch', 0.068);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.45);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.45);
    frame.translate(0, grilleY, frontZ - 0.016);
    backing.translate(0, grilleY, frontZ - 0.016);
    chromeParts.push(frame);
    trimParts.push(backing);

    for (const dy of [-0.055, 0, 0.055]) {
      const meshBar = new THREE.BoxGeometry(0.28, 0.010, 0.044);
      meshBar.translate(0, grilleY + dy, frontZ - 0.028);
      trimParts.push(meshBar);
    }

    const centerSpine = new THREE.BoxGeometry(0.036, 0.016, 0.54);
    centerSpine.rotateX(-0.24);
    centerSpine.translate(0, fNose.crownY + 0.04, frontZ + 0.32);
    bodyParts.push(centerSpine);

    for (const side of [-1, 1]) {
      const ix = side * (frontLipSt.halfW * 0.56);
      const iz = frontCornerZ(Math.abs(ix), 0.72) - 0.012;
      const wingMouth = new THREE.BoxGeometry(frontLipSt.halfW * 0.50, 0.115, 0.066);
      wingMouth.rotateY(side * -0.24);
      wingMouth.translate(ix, grilleY - 0.035, iz);
      trimParts.push(wingMouth);

      const wingBlade = new THREE.BoxGeometry(frontLipSt.halfW * 0.46, 0.016, 0.070);
      wingBlade.rotateY(side * -0.24);
      wingBlade.translate(ix, grilleY - 0.035, iz - 0.008);
      targetForgedCarbon.push(wingBlade);
    }
  } else if (isMargrave || isEisenhart) {
    const gw = isMargrave ? 0.68 : 0.72;
    const gh = isMargrave ? (isSuv ? 0.44 : 0.42) : (isSuv ? 0.30 : 0.28);
    const {frame, backing} = buildArchedGrilleFrame(gw, gh, 'monolith_slat', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.5);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.5);
    frame.translate(0, grilleY, frontZ - 0.015);
    backing.translate(0, grilleY, frontZ - 0.015);
    chromeParts.push(frame);
    trimParts.push(backing);

    // Stepped horizontal architectural louvers + faceted center prism spine
    const barCount = isEisenhart ? 5 : 6;
    for (let b = 0; b < barCount; b++) {
      const frac = barCount > 1 ? b / (barCount - 1) : 0.5;
      const by = grilleY - gh * 0.34 + frac * (gh * 0.68);
      const horizBar = new THREE.BoxGeometry(gw * 0.84, 0.012, 0.044);
      curveFrontGeometry(horizBar, fNose.halfW, fNose.cornerPullZ * 0.5);
      horizBar.translate(0, by, frontZ - 0.032);
      chromeParts.push(horizBar);
    }
    const prismSpine = new THREE.BoxGeometry(0.026, gh * 0.86, 0.050);
    prismSpine.translate(0, grilleY, frontZ - 0.036);
    chromeParts.push(prismSpine);

    const lowerDam = new THREE.BoxGeometry(frontLipSt.halfW * 1.38, 0.072, 0.056);
    curveFrontGeometry(lowerDam, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerDam.translate(0, fNose.sillY + 0.052, frontZ - 0.006);
    trimParts.push(lowerDam);

    const lowerBar = new THREE.BoxGeometry(frontLipSt.halfW * (isEisenhart ? 1.44 : 1.24), 0.016, 0.052);
    curveFrontGeometry(lowerBar, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerBar.translate(0, fNose.sillY + (isEisenhart ? 0.068 : 0.028), frontZ - 0.020);
    chromeParts.push(lowerBar);

    if (isEisenhart) {
      const headerStrip = new THREE.BoxGeometry(gw * 0.82, 0.024, 0.044);
      headerStrip.translate(0, grilleY + gh * 0.44, frontZ - 0.024);
      chromeParts.push(headerStrip);

      if (isEisenhartColossus) {
        const skidBar = new THREE.BoxGeometry(frontLipSt.halfW * 1.48, 0.048, 0.046);
        curveFrontGeometry(skidBar, fNose.halfW, fNose.cornerPullZ * 0.65);
        skidBar.translate(0, fNose.sillY + 0.024, frontZ - 0.014);
        chromeParts.push(skidBar);
      }
    }

    if (isMargrave && isMargraveNocturne) {
      const illumStrip = new THREE.BoxGeometry(gw * 0.74, 0.010, 0.028);
      illumStrip.translate(0, grilleY + gh * 0.36, frontZ - 0.036);
      headParts.push(illumStrip);
    }
  } else if (isBelgravia) {
    const gh = isSuv ? 0.28 : 0.23;
    const {frame, backing} = buildArchedGrilleFrame(0.66, gh, 'prism_bridge', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.55);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.55);
    frame.translate(0, grilleY, frontZ - 0.014);
    backing.translate(0, grilleY, frontZ - 0.014);
    chromeParts.push(frame);
    trimParts.push(backing);

    const centerBar = new THREE.BoxGeometry(0.58, 0.013, 0.048);
    curveFrontGeometry(centerBar, fNose.halfW, fNose.cornerPullZ * 0.55);
    centerBar.translate(0, grilleY, frontZ - 0.028);
    chromeParts.push(centerBar);

    const lowerBumper = new THREE.BoxGeometry(frontLipSt.halfW * 1.42, 0.072, 0.056);
    curveFrontGeometry(lowerBumper, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerBumper.translate(0, fNose.sillY + 0.048, frontZ - 0.006);
    trimParts.push(lowerBumper);
  } else if (isLumiere) {
    // Bellerive Lumiere wide forged-carbon GT horizon grille
    const gw = frontLipSt.halfW * 1.18;
    const gh = 0.195;
    const {frame, backing} = buildArchedGrilleFrame(gw, gh, 'horizon_blade', 0.074);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.62);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.62);
    frame.translate(0, grilleY, frontZ - 0.018);
    backing.translate(0, grilleY, frontZ - 0.018);
    targetForgedCarbon.push(frame);
    trimParts.push(backing);

    for (const dy of [-0.042, 0.042]) {
      const meshBar = new THREE.BoxGeometry(gw * 0.86, 0.010, 0.048);
      curveFrontGeometry(meshBar, fNose.halfW, fNose.cornerPullZ * 0.62);
      meshBar.translate(0, grilleY + dy, frontZ - 0.026);
      trimParts.push(meshBar);
    }
    const innerBlade = new THREE.BoxGeometry(gw * 0.88, 0.013, 0.052);
    curveFrontGeometry(innerBlade, fNose.halfW, fNose.cornerPullZ * 0.62);
    innerBlade.translate(0, grilleY, frontZ - 0.032);
    targetForgedCarbon.push(innerBlade);

    for (const side of [-1, 1]) {
      const ix = side * (frontLipSt.halfW * 0.68);
      const iz = frontCornerZ(Math.abs(ix), 0.72) - 0.014;
      const cheek = new THREE.BoxGeometry(0.22, 0.102, 0.060);
      cheek.rotateY(side * -0.28);
      cheek.translate(ix, grilleY - 0.018, iz);
      trimParts.push(cheek);

      const cheekVane = new THREE.BoxGeometry(0.19, 0.012, 0.058);
      cheekVane.rotateY(side * -0.28);
      cheekVane.translate(ix, grilleY - 0.018, iz - 0.010);
      targetForgedCarbon.push(cheekVane);
    }
  } else if (arch === 'luxury_cambria') {
    const gw = frontLipSt.halfW * 1.18;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.21, 'horizon_blade', 0.064);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.62);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.62);
    frame.translate(0, grilleY, frontZ - 0.014);
    backing.translate(0, grilleY, frontZ - 0.014);
    chromeParts.push(frame);
    trimParts.push(backing);

    for (const dy of [-0.052, -0.017, 0.017, 0.052]) {
      const vane = new THREE.BoxGeometry(gw * 0.86, 0.010, 0.050);
      curveFrontGeometry(vane, fNose.halfW, fNose.cornerPullZ * 0.62);
      vane.translate(0, grilleY + dy, frontZ - 0.028);
      chromeParts.push(vane);
    }
  } else if (arch === 'luxury_lario') {
    const gw = frontLipSt.halfW * 1.06;
    const baseDark = new THREE.BoxGeometry(gw, 0.145, 0.056);
    curveFrontGeometry(baseDark, fNose.halfW, fNose.cornerPullZ * 0.60);
    baseDark.translate(0, grilleY, frontZ - 0.010);
    trimParts.push(baseDark);

    for (const dy of [-0.042, 0, 0.042]) {
      const bodyBar = new THREE.BoxGeometry(gw * 0.96, 0.018, 0.056);
      curveFrontGeometry(bodyBar, fNose.halfW, fNose.cornerPullZ * 0.60);
      bodyBar.translate(0, grilleY + dy, frontZ - 0.020);
      bodyParts.push(bodyBar);
    }
  } else if (arch === 'luxury_greif') {
    // Eisenhart Greif unified twin-octa architectural grille + flanking intakes
    const gw = frontLipSt.halfW * 0.92;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.20, 'twin_octa', 0.060);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.55);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.55);
    frame.translate(0, grilleY + 0.012, frontZ - 0.016);
    backing.translate(0, grilleY + 0.012, frontZ - 0.016);
    trimParts.push(frame, backing);

    for (const dy of [-0.04, 0, 0.04]) {
      const bar = new THREE.BoxGeometry(gw * 0.78, 0.011, 0.044);
      curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.55);
      bar.translate(0, grilleY + 0.012 + dy, frontZ - 0.024);
      chromeParts.push(bar);
    }

    for (const side of [-1, 1]) {
      const airX = side * (frontLipSt.halfW * 0.63);
      const airIntake = new THREE.BoxGeometry(0.28, 0.095, 0.060);
      airIntake.rotateY(side * -0.24);
      airIntake.translate(airX, fNose.sillY + 0.058, frontCornerZ(Math.abs(airX), 0.72) - 0.010);
      trimParts.push(airIntake);
    }

    const centerLower = new THREE.BoxGeometry(0.62, 0.088, 0.054);
    curveFrontGeometry(centerLower, fNose.halfW, fNose.cornerPullZ * 0.45);
    centerLower.translate(0, fNose.sillY + 0.052, frontZ - 0.010);
    trimParts.push(centerLower);
  } else if (arch === 'luxury_akira') {
    const gw = frontLipSt.halfW * 1.02;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.27, 'hex_turbine', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.58);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.58);
    frame.translate(0, grilleY + 0.01, frontZ - 0.014);
    backing.translate(0, grilleY + 0.01, frontZ - 0.014);
    chromeParts.push(frame);
    trimParts.push(backing);

    for (const dy of [-0.08, -0.03, 0.02, 0.07]) {
      const bar = new THREE.BoxGeometry(gw * 0.68, 0.010, 0.048);
      curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.58);
      bar.translate(0, grilleY + 0.01 + dy, frontZ - 0.028);
      trimParts.push(bar);
    }
  } else if (arch === 'track_sturm') {
    const gw = frontLipSt.halfW * 1.18;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.21, 'twin_intake', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.60);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.60);
    frame.translate(0, grilleY - 0.01, frontZ - 0.014);
    backing.translate(0, grilleY - 0.01, frontZ - 0.014);
    trimParts.push(frame, backing);

    for (const dy of [-0.044, 0, 0.044]) {
      const crossVane = new THREE.BoxGeometry(gw * 0.88, 0.012, 0.048);
      curveFrontGeometry(crossVane, fNose.halfW, fNose.cornerPullZ * 0.60);
      crossVane.translate(0, grilleY - 0.01 + dy, frontZ - 0.030);
      chromeParts.push(crossVane);
    }
  } else if (arch === 'hyper_solen') {
    const gw = frontLipSt.halfW * 1.16;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.145, 'prism_bridge', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.60);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.60);
    frame.translate(0, grilleY, frontZ - 0.014);
    backing.translate(0, grilleY, frontZ - 0.014);
    targetForgedCarbon.push(frame);
    trimParts.push(backing);

    const centerVane = new THREE.BoxGeometry(0.022, 0.115, 0.052);
    centerVane.translate(0, grilleY, frontZ - 0.028);
    chromeParts.push(centerVane);

    const crossBar = new THREE.BoxGeometry(gw * 0.88, 0.012, 0.048);
    curveFrontGeometry(crossBar, fNose.halfW, fNose.cornerPullZ * 0.60);
    crossBar.translate(0, grilleY, frontZ - 0.028);
    targetForgedCarbon.push(crossBar);
  } else if (arch === 'super_svelto') {
    const gw = frontLipSt.halfW * 1.12;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.145, 'vortex_arch', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.60);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.60);
    frame.translate(0, grilleY, frontZ - 0.014);
    backing.translate(0, grilleY, frontZ - 0.014);
    trimParts.push(frame, backing);

    const centerSpine = new THREE.BoxGeometry(0.022, 0.105, 0.050);
    centerSpine.translate(0, grilleY, frontZ - 0.030);
    chromeParts.push(centerSpine);
  } else if (arch === 'super_raijin') {
    const noseSlot = new THREE.BoxGeometry(0.46, 0.022, 0.050);
    curveFrontGeometry(noseSlot, fNose.halfW, fNose.cornerPullZ * 0.45);
    noseSlot.translate(0, fNose.beltY - 0.022, frontZ + fNose.noseUpperRake * 0.45 - 0.010);
    trimParts.push(noseSlot);

    const lowerCenter = new THREE.BoxGeometry(frontLipSt.halfW * 0.84, 0.115, 0.056);
    curveFrontGeometry(lowerCenter, fNose.halfW, fNose.cornerPullZ * 0.55);
    lowerCenter.translate(0, grilleY - 0.03, frontZ - 0.010);
    trimParts.push(lowerCenter);

    for (const side of [-1, 1]) {
      const ix = side * (frontLipSt.halfW * 0.62);
      const duct = new THREE.BoxGeometry(0.24, 0.10, 0.056);
      duct.rotateY(side * -0.24);
      duct.translate(ix, grilleY - 0.02, frontCornerZ(Math.abs(ix), 0.72) - 0.010);
      trimParts.push(duct);
    }
  } else if (arch === 'super_rubino') {
    const lowerMouth = new THREE.BoxGeometry(frontLipSt.halfW * 1.36, 0.125, 0.066);
    curveFrontGeometry(lowerMouth, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerMouth.translate(0, grilleY - 0.005, frontZ - 0.016);
    trimParts.push(lowerMouth);

    const blade = new THREE.BoxGeometry(frontLipSt.halfW * 1.42, 0.014, 0.056);
    curveFrontGeometry(blade, fNose.halfW, fNose.cornerPullZ * 0.65);
    blade.translate(0, grilleY - 0.005, frontZ + 0.008);
    bodyParts.push(blade);
  } else if (isTaperedNose(arch)) {
    const ductY = fNose.sillY + 0.050;
    const centerDuct = new THREE.BoxGeometry(frontLipSt.halfW * 0.74, 0.084, 0.054);
    curveFrontGeometry(centerDuct, fNose.halfW, fNose.cornerPullZ * 0.55);
    centerDuct.translate(0, ductY, frontZ - 0.010);
    trimParts.push(centerDuct);

    const centerLouvre = new THREE.BoxGeometry(frontLipSt.halfW * 0.68, 0.012, 0.056);
    curveFrontGeometry(centerLouvre, fNose.halfW, fNose.cornerPullZ * 0.55);
    centerLouvre.translate(0, ductY, frontZ - 0.018);
    targetForgedCarbon.push(centerLouvre);

    for (const side of [-1, 1]) {
      const ix = side * (frontLipSt.halfW * 0.60);
      const iz = frontCornerZ(Math.abs(ix), 0.72) - 0.010;
      const sideDuct = new THREE.BoxGeometry(frontLipSt.halfW * 0.38, 0.080, 0.054);
      sideDuct.rotateY(side * -0.26);
      sideDuct.translate(ix, ductY, iz);
      trimParts.push(sideDuct);

      if (arch === 'tauern_brenner') {
        const drlStrip = new THREE.BoxGeometry(frontLipSt.halfW * 0.32, 0.011, 0.050);
        drlStrip.rotateY(side * -0.26);
        drlStrip.translate(ix, ductY + 0.016, iz - 0.014);
        headParts.push(drlStrip);
      }
    }
  } else if (isWedge || arch === 'super_riptide') {
    for (const side of [-1, 1]) {
      const ix = side * (frontLipSt.halfW * 0.50);
      const iz = frontCornerZ(Math.abs(ix), 0.70) - 0.018;
      const intake = new THREE.BoxGeometry(frontLipSt.halfW * 0.60, 0.122, 0.066);
      intake.rotateY(side * -0.22);
      intake.translate(ix, grilleY + 0.006, iz);
      trimParts.push(intake);

      const fang = new THREE.BoxGeometry(0.022, 0.122, 0.056);
      fang.rotateZ(side * 0.24);
      fang.translate(side * (frontLipSt.halfW * 0.26), grilleY + 0.006, frontZ - 0.018);
      targetForgedCarbon.push(fang);
    }
  } else {
    const lowerMouth = new THREE.BoxGeometry(frontLipSt.halfW * 1.18, 0.11, 0.062);
    curveFrontGeometry(lowerMouth, fNose.halfW, fNose.cornerPullZ * 0.62);
    lowerMouth.translate(0, grilleY, frontZ - 0.012);
    trimParts.push(lowerMouth);

    if (arch === 'hyper_breva' || arch === 'hyper_stratum' || isMorven) {
      const nosePylon = new THREE.BoxGeometry(0.09, 0.125, 0.060);
      nosePylon.translate(0, grilleY + 0.01, frontZ + 0.006);
      bodyParts.push(nosePylon);
    }
    if (isSuv || arch === 'sedan_sport') {
      const {frame, backing} = buildArchedGrilleFrame(frontLipSt.halfW * 0.96, 0.19, 'prism_bridge', 0.060);
      curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.55);
      curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.55);
      frame.translate(0, grilleY + 0.07, frontZ - 0.014);
      backing.translate(0, grilleY + 0.07, frontZ - 0.014);
      chromeParts.push(frame);
      trimParts.push(backing);

      const bar = new THREE.BoxGeometry(frontLipSt.halfW * 0.82, 0.016, 0.048);
      curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.55);
      bar.translate(0, grilleY + 0.07, frontZ - 0.028);
      chromeParts.push(bar);
    }
  }

  // Original 3D Brand Badge on Front Hood Nose
  const resolvedBrand = spec.brandId
    ? getBrandIdentity(spec.brandId)
    : carId
      ? getBrandForCar(carId as CarId)
      : getBrandIdentity(isMargrave ? 'margrave' : isEisenhart ? 'eisenhart' : isMorven ? 'morven' : 'veltari');
  const noseBadgeSurf = sampleUpperFrontSurface(isMargrave ? 0.04 : isMid ? 0.10 : 0.07, 0.01);
  const frontBadge = buildBrandBadgeGeo(
    resolvedBrand.emblemKind,
    isMargrave || isSuv ? 0.062 : 0.052
  );
  frontBadge.rotateX(-(Math.PI * 0.5 - noseBadgeSurf.slopeRad * 0.85));
  frontBadge.translate(0, noseBadgeSurf.y + 0.005, noseBadgeSurf.z);
  chromeParts.push(frontBadge);

  // 7. Multi-Layer Optical Headlights (seated flush on the sampled front nose/fender surface contour)
  const surfPose = (
    side: number,
    zOffset: number,
    uFrac: number,
    ryAbs: number,
    yLift = 0.004,
    rzAbs = 0.04,
    rxScale = 0.72
  ) => {
    const s = sampleUpperFrontSurface(zOffset, uFrac);
    return {
      x: side * s.xAbs,
      y: s.y + yLift,
      z: s.z,
      rx: s.slopeRad * rxScale,
      ry: side * -ryAbs,
      rz: side * rzAbs,
    };
  };

  for (const side of [-1, 1]) {
    if (isTaperedNose(arch)) {
      // Angular dual-projector blade pods + swept DRL bar seated flush in front fender
      const pose = surfPose(side, 0.16, 0.65, 0.25, 0.005, 0.05, 0.86);
      const housing = new THREE.BoxGeometry(0.24, 0.058, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.054, 0.054]) {
        const proj = new THREE.BoxGeometry(0.056, 0.022, 0.036);
        addPodPart(proj, headParts, lx, 0.006, -0.022, pose);
      }

      const sweptDrl = new THREE.BoxGeometry(0.22, 0.010, 0.036);
      addPodPart(sweptDrl, headParts, 0, -0.018, -0.024, pose);
    } else if (isMargrave) {
      const pose = {
        x: side * (fNose.halfW * 0.64),
        y: grilleY + 0.115,
        z: frontCornerZ(fNose.halfW * 0.64, 0.65),
        ry: side * -0.06,
      };
      const housingW = Math.min(0.28, fNose.halfW * 0.32);
      const housingH = 0.080;
      const housing = new THREE.BoxGeometry(housingW, housingH, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.008, pose);

      const topBar = new THREE.BoxGeometry(housingW * 0.94, 0.012, 0.036);
      addPodPart(topBar, headParts, 0, housingH * 0.36, -0.022, pose);

      const botBar = new THREE.BoxGeometry(housingW * 0.94, 0.010, 0.036);
      addPodPart(botBar, headParts, 0, -housingH * 0.36, -0.022, pose);

      for (const sx of [-housingW * 0.44, housingW * 0.44]) {
        const sideBar = new THREE.BoxGeometry(0.011, housingH * 0.80, 0.036);
        addPodPart(sideBar, headParts, sx, 0, -0.022, pose);
      }
      for (const px of [-0.048, 0.048]) {
        const proj = new THREE.CylinderGeometry(0.016, 0.016, 0.034, 12);
        proj.rotateX(Math.PI / 2);
        addPodPart(proj, headParts, px, 0, -0.020, pose);
      }
    } else if (isBelgravia) {
      const pose = surfPose(side, 0.11, 0.59, 0.24, -0.014, 0.03, 0.68);
      if (isBelgraviaHenley) {
        const bucket = new THREE.CylinderGeometry(0.064, 0.068, 0.054, 20);
        bucket.rotateX(Math.PI / 2);
        bucket.scale(1.22, 0.90, 1.0);
        addPodPart(bucket, trimParts, 0, 0, 0.008, pose);

        const crystalRing = new THREE.TorusGeometry(0.048, 0.008, 8, 20);
        crystalRing.scale(1.15, 0.90, 1.0);
        addPodPart(crystalRing, headParts, 0, 0, -0.016, pose);

        const core = new THREE.CylinderGeometry(0.028, 0.028, 0.030, 14);
        core.rotateX(Math.PI / 2);
        addPodPart(core, chromeParts, 0, 0, -0.014, pose);

        const browBlade = new THREE.BoxGeometry(0.165, 0.011, 0.034);
        addPodPart(browBlade, headParts, side * 0.012, 0, -0.018, pose);
      } else {
        const bucket = new THREE.CylinderGeometry(0.082, 0.088, 0.054, 18);
        bucket.rotateX(Math.PI / 2);
        bucket.scale(1.56, 0.68, 1.0);
        addPodPart(bucket, trimParts, 0, 0, 0.008, pose);

        for (const [offset, rad] of [[-side * 0.058, 0.045], [side * 0.064, 0.030]] as Array<[number, number]>) {
          const crystalRing = new THREE.TorusGeometry(rad, 0.008, 8, 18);
          addPodPart(crystalRing, headParts, offset, 0, -0.016, pose);

          const core = new THREE.CylinderGeometry(rad * 0.56, rad * 0.56, 0.030, 12);
          core.rotateX(Math.PI / 2);
          addPodPart(core, chromeParts, offset, 0, -0.014, pose);
        }
      }
    } else if (arch === 'hyper_couronne') {
      const pose = surfPose(side, 0.13, 0.66, 0.25, 0.006, 0.05, 0.85);
      const housing = new THREE.BoxGeometry(0.25, 0.044, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.072, -0.024, 0.024, 0.072]) {
        const microLed = new THREE.BoxGeometry(0.032, 0.014, 0.036);
        addPodPart(microLed, headParts, lx, 0.004, -0.022, pose);
      }
      const drlBar = new THREE.BoxGeometry(0.22, 0.009, 0.034);
      addPodPart(drlBar, headParts, 0, -0.013, -0.024, pose);
    } else if (isWedge) {
      // Original Valcaro triple-bar chevron claw LED signature
      const pose = surfPose(side, 0.14, 0.64, 0.26, 0.008, 0.05, 0.88);
      const pod = new THREE.BoxGeometry(0.24, 0.074, 0.060);
      addPodPart(pod, trimParts, 0, 0, 0.004, pose);

      const clawLed = buildTriBarClawGeo(arch === 'super_saetta' ? 0.135 : 0.150, 0.034);
      if (side < 0) clawLed.rotateY(Math.PI);
      addPodPart(clawLed, headParts, 0, 0, -0.024, pose);
    } else if (isMorven) {
      // Original Morven orbital dual-arc LED blade sculpted into front fender slope
      const pose = surfPose(side, 0.15, 0.64, 0.27, 0.010, 0.06, 0.92);
      const socket = new THREE.BoxGeometry(0.25, 0.095, 0.066);
      addPodPart(socket, trimParts, 0, -0.002, 0.004, pose);

      const blade = buildOrbitalArcLightGeo(0.21, 0.094, 0.020, 0.036);
      if (side < 0) blade.rotateY(Math.PI);
      addPodPart(blade, headParts, 0, 0.002, -0.024, pose);
    } else if (arch === 'hyper_solen') {
      const pose = surfPose(side, 0.16, 0.64, 0.24, 0.008, 0.04, 0.88);
      const pod = new THREE.BoxGeometry(0.22, 0.078, 0.058);
      addPodPart(pod, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.048, 0.048]) {
        const ring = new THREE.TorusGeometry(0.026, 0.0065, 8, 16);
        addPodPart(ring, chromeParts, lx, 0, -0.022, pose);

        const bulb = new THREE.CylinderGeometry(0.019, 0.019, 0.034, 12);
        bulb.rotateX(Math.PI / 2);
        addPodPart(bulb, headParts, lx, 0, -0.020, pose);
      }
    } else if (arch === 'luxury_greif') {
      const pose = surfPose(side, 0.07, 0.67, 0.24, -0.012, 0.06, 0.58);
      const housing = new THREE.BoxGeometry(0.30, 0.064, 0.062);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.062, 0.062]) {
        const proj = new THREE.CylinderGeometry(0.016, 0.016, 0.036, 12);
        proj.rotateX(Math.PI / 2);
        addPodPart(proj, headParts, lx, 0.006, -0.022, pose);

        const uBar = new THREE.BoxGeometry(0.095, 0.010, 0.036);
        addPodPart(uBar, headParts, lx, -0.018, -0.024, pose);
      }
      const outerWing = new THREE.BoxGeometry(0.012, 0.038, 0.036);
      addPodPart(outerWing, headParts, side * 0.115, -0.004, -0.024, pose);
    } else if (arch === 'luxury_lario') {
      const pose = surfPose(side, 0.09, 0.66, 0.25, -0.008, 0.05, 0.65);
      const housing = new THREE.BoxGeometry(0.28, 0.058, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      const midBlade = new THREE.BoxGeometry(0.27, 0.014, 0.038);
      addPodPart(midBlade, headParts, 0, 0, -0.022, pose);

      const proj = new THREE.CylinderGeometry(0.015, 0.015, 0.034, 12);
      proj.rotateX(Math.PI / 2);
      addPodPart(proj, headParts, -side * 0.05, 0.012, -0.020, pose);
    } else if (arch === 'super_rubino') {
      const pose = surfPose(side, 0.16, 0.64, 0.24, 0.010, 0.04, 0.90);
      const eyelid = new THREE.BoxGeometry(0.27, 0.046, 0.060);
      addPodPart(eyelid, trimParts, 0, 0.012, 0.004, pose);

      const ledStrip = new THREE.BoxGeometry(0.26, 0.016, 0.044);
      addPodPart(ledStrip, headParts, 0, -0.012, -0.022, pose);
    } else if (arch === 'luxury_akira') {
      const pose = surfPose(side, 0.09, 0.66, 0.24, -0.006, 0.05, 0.72);
      const housing = new THREE.BoxGeometry(0.24, 0.072, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.048, 0, 0.048]) {
        const triLed = new THREE.BoxGeometry(0.024, 0.018, 0.034);
        addPodPart(triLed, headParts, lx, 0.010, -0.022, pose);
      }
      const lowerBar = new THREE.BoxGeometry(0.22, 0.012, 0.034);
      addPodPart(lowerBar, headParts, 0, -0.020, -0.024, pose);
    } else if (isLumiere) {
      // Bellerive Lumiere swept razor-sharp LED DRL blades + twin micro-projectors
      const housingW = Math.min(0.36, fNose.halfW * 0.40);
      const pose = surfPose(side, 0.10, 0.66, 0.27, -0.004, 0.08, 0.68);

      const housing = new THREE.BoxGeometry(housingW, 0.056, 0.066);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      const upperSpear = new THREE.BoxGeometry(housingW * 0.98, 0.012, 0.042);
      addPodPart(upperSpear, headParts, 0, 0.015, -0.022, pose);

      const lowerSpear = new THREE.BoxGeometry(housingW * 0.78, 0.009, 0.040);
      addPodPart(lowerSpear, headParts, -side * 0.018, -0.014, -0.024, pose);

      for (const px of [-0.046, 0.046]) {
        const proj = new THREE.CylinderGeometry(0.012, 0.012, 0.040, 12);
        proj.rotateX(Math.PI / 2);
        addPodPart(proj, headParts, px, 0, -0.022, pose);
      }
    } else {
      const zOff = isSuv ? 0.04 : isMid ? 0.15 : 0.09;
      const pose = surfPose(
        side,
        zOff,
        0.65,
        isSuv ? 0.18 : 0.24,
        isSuv ? -0.022 : 0.006,
        0.04,
        isSuv ? 0.35 : 0.80
      );
      const housingW = Math.min(0.30, fNose.halfW * 0.34);
      const housingH = 0.072;

      const housing = new THREE.BoxGeometry(housingW, housingH, 0.062);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const px of [-0.050, 0.050]) {
        const shroud = new THREE.TorusGeometry(0.022, 0.0055, 6, 14);
        addPodPart(shroud, chromeParts, px, 0, -0.022, pose);

        const proj = new THREE.CylinderGeometry(0.017, 0.017, 0.036, 12);
        proj.rotateX(Math.PI / 2);
        addPodPart(proj, headParts, px, 0, -0.020, pose);
      }

      const upperBrow = new THREE.BoxGeometry(housingW * 0.88, 0.010, 0.036);
      addPodPart(upperBrow, headParts, 0, housingH * 0.34, -0.023, pose);

      const drl = new THREE.BoxGeometry(housingW * 0.92, 0.013, 0.038);
      addPodPart(drl, headParts, 0, -housingH * 0.34, -0.024, pose);
    }
  }

  // 8. Sculpted Rear Diffuser with Tapered Venturi Fins & Rear Engine Louvers
  const rearLipSt = sampleBodyStation(rearZ - 0.08);
  const diffW = rearLipSt.halfW * (isLumiere ? 1.72 : 1.68);
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-diffW * 0.5, -0.14);
  diffuserShape.lineTo(diffW * 0.5, -0.14);
  diffuserShape.lineTo(diffW * 0.46, 0.12);
  diffuserShape.lineTo(-diffW * 0.46, 0.12);
  diffuserShape.closePath();
  const diffuser = extrudePlanProfile(diffuserShape, isLumiere ? 0.145 : 0.13, 0.008, 8);
  diffuser.translate(0, spec.groundClearanceM + 0.068, rearZ - 0.075);
  targetForgedCarbon.push(diffuser);

  const finCount = isMid || isLumiere ? 6 : 4;
  for (let fi = 0; fi < finCount; fi++) {
    const fx = -diffW * 0.36 + (fi / (finCount - 1)) * (diffW * 0.72);
    const fin = buildAeroEndplateGeo(isLumiere ? 0.135 : 0.125, 0.24, 0.018);
    fin.translate(fx, spec.groundClearanceM + 0.064, rearZ - 0.055);
    targetForgedCarbon.push(fin);
  }

  // Rear engine deck louvers (Veltari Rubino carbon spine + louvers / Valcaro & Tauern mid/rear louvers)
  if (arch === 'super_rubino') {
    const centerSpine = new THREE.BoxGeometry(0.036, 0.24, 0.044);
    centerSpine.translate(0, 0.62, rearZ - 0.028);
    targetForgedCarbon.push(centerSpine);
    for (const side of [-1, 1]) {
      for (let li = 0; li < 2; li++) {
        const louver = new THREE.BoxGeometry(rearLipSt.halfW * 0.56, 0.014, 0.044);
        louver.rotateZ(side * 0.14);
        louver.translate(side * (rearLipSt.halfW * 0.42), 0.58 + li * 0.072, rearZ - 0.030);
        trimParts.push(louver);
      }
    }
  } else if (isWedge || arch === 'hyper_solen' || arch === 'tauern_kamm') {
    const louverSt = sampleBodyStation(rearZ - 0.65);
    for (let li = 0; li < 4; li++) {
      const lz = rearZ - 0.88 + li * 0.14;
      const louver = new THREE.BoxGeometry(louverSt.halfW * 0.84, 0.016, 0.07);
      louver.rotateX(-0.18);
      louver.translate(0, louverSt.crownY + 0.01, lz);
      trimParts.push(louver);
    }
  }

  // 9. Metallic Exhaust Tips & Signature Rear Clusters
  const pipeY = spec.groundClearanceM + 0.088;
  const addExhaust = (x: number, y: number, r = 0.044, scaleX = 1.0, sides = 16) => {
    const outer = new THREE.CylinderGeometry(r, r, 0.14, sides);
    outer.rotateX(Math.PI / 2);
    outer.scale(scaleX, 1.0, 1.0);
    outer.translate(x, y, rearZ - 0.008);
    chromeParts.push(outer);

    const bore = new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.15, Math.min(14, sides));
    bore.rotateX(Math.PI / 2);
    bore.scale(scaleX, 1.0, 1.0);
    bore.translate(x, y, rearZ - 0.002);
    trimParts.push(bore);
  };

  if (arch === 'hyper_solen') {
    // Veltari Solen 4-pipe central circular titanium bezel & pipes
    const bezel = new THREE.TorusGeometry(0.145, 0.016, 8, 24);
    bezel.translate(0, pipeY + 0.25, rearZ - 0.02);
    chromeParts.push(bezel);
    for (const [ex, ey] of [[-0.062, 0.062], [0.062, 0.062], [-0.062, -0.052], [0.062, -0.052]]) {
      addExhaust(ex, pipeY + 0.25 + ey, 0.038);
    }
  } else if (arch === 'hyper_cairn') {
    // Morven Cairn sculpted central twin Venturi exhaust nozzles + carbon aero spine
    const shroud = new THREE.BoxGeometry(0.36, 0.13, 0.06);
    shroud.translate(0, pipeY + 0.23, rearZ - 0.028);
    targetForgedCarbon.push(shroud);
    addExhaust(-0.085, pipeY + 0.23, 0.048, 1.25, 6);
    addExhaust(0.085, pipeY + 0.23, 0.048, 1.25, 6);
  } else if (arch === 'super_raijin') {
    // Kurogane Raijin twin outboard trapezoidal titanium exhaust cannons
    for (const side of [-1, 1]) {
      const shroud = new THREE.BoxGeometry(0.16, 0.082, 0.072);
      shroud.translate(side * 0.46, pipeY + 0.04, rearZ - 0.022);
      targetForgedCarbon.push(shroud);
      addExhaust(side * 0.46, pipeY + 0.04, 0.040, 1.32, 4);
    }
  } else if (arch === 'hyper_grat9') {
    // Tauern Grat-9 flush rear-deck louvered cooling extractor + low outboard diffuser exhausts
    const deckExtractor = new THREE.BoxGeometry(0.46, 0.024, 0.22);
    deckExtractor.rotateX(-0.14);
    deckExtractor.translate(0, rearLipSt.crownY + 0.008, 0.62);
    targetForgedCarbon.push(deckExtractor);
    addExhaust(-0.44, pipeY + 0.02, 0.046, 1.15);
    addExhaust(0.44, pipeY + 0.02, 0.046, 1.15);
  } else if (arch === 'hyper_breva' || arch === 'hyper_wedge') {
    // Twin outboard trapezoidal exhaust pods flanking a central carbon aero fin
    const centerFin = new THREE.BoxGeometry(0.032, 0.16, 0.11);
    centerFin.translate(0, pipeY + 0.26, rearZ - 0.032);
    targetForgedCarbon.push(centerFin);
    for (const side of [-1, 1]) {
      const pod = new THREE.BoxGeometry(0.16, 0.086, 0.068);
      pod.translate(side * 0.24, pipeY + 0.27, rearZ - 0.028);
      trimParts.push(pod);
      addExhaust(side * 0.24, pipeY + 0.27, 0.046, 1.24, 4);
    }
  } else if (arch === 'super_saetta' || arch === 'hyper_mojave') {
    addExhaust(-0.095, pipeY + 0.23, 0.044);
    addExhaust(0.095, pipeY + 0.23, 0.044);
    if (arch === 'hyper_mojave') {
      addExhaust(-0.19, pipeY + 0.23, 0.038);
      addExhaust(0.19, pipeY + 0.23, 0.038);
    }
  } else if (arch === 'hyper_stratum' || arch === 'super_severn' || arch === 'hyper_kalmar') {
    addExhaust(0, pipeY + 0.24, arch === 'hyper_stratum' ? 0.056 : 0.050, 1.68);
  } else if (arch === 'track_gt' || arch === 'super_rubino') {
    addExhaust(-0.09, pipeY + 0.24, 0.046);
    addExhaust(0.09, pipeY + 0.24, 0.046);
  } else if (arch === 'super_riptide' || arch === 'tauern_karst') {
    const offsets = arch === 'tauern_karst' ? [-0.07, 0.07] : [-0.15, -0.05, 0.05, 0.15];
    for (const ex of offsets) addExhaust(ex, pipeY, 0.042);
  } else if (isBelgravia) {
    addExhaust(-0.56, pipeY, 0.044, 1.55);
    addExhaust(0.56, pipeY, 0.044, 1.55);
  } else {
    const exhaustOffsets = spec.quadExhaust
      ? arch === 'tauern_brenner'
        ? [-0.64, -0.52, 0.52, 0.64]
        : [-0.58, -0.46, 0.46, 0.58]
      : [-0.52, 0.52];
    for (const ex of exhaustOffsets) {
      addExhaust(ex, pipeY, 0.042);
    }
  }

  // 10. Multi-Element Curved LED Taillights
  const tailTipSt = sampleBodyStation(rearZ - 0.06);
  const tlY = isSuv
    ? Math.min(0.92, tailTipSt.beltY - 0.06)
    : Math.min(tailTipSt.beltY - 0.04, isMid ? 0.65 : isMargrave || isEisenhart ? 0.76 : 0.72);
  const tlX = rearLipSt.halfW * 0.65;
  for (const side of [-1, 1]) {
    if (arch === 'hyper_solen' || arch === 'track_gt' || arch === 'luxury_lario') {
      // Sculpted dual-slot horizontal light pods
      const podH = arch === 'track_gt' ? 0.068 : 0.044;
      const podW = arch === 'track_gt' ? 0.14 : 0.22;
      const pod = new THREE.BoxGeometry(podW, podH, 0.048);
      pod.rotateY(side * 0.20);
      pod.translate(side * tlX, tlY, rearZ - 0.030);
      trimParts.push(pod);

      for (const dy of [-0.012, 0.012]) {
        const slotBar = new THREE.BoxGeometry(podW * 0.86, 0.011, 0.036);
        slotBar.rotateY(side * 0.20);
        slotBar.translate(side * tlX, tlY + dy, rearZ - 0.016);
        tailParts.push(slotBar);
      }
    } else if (arch === 'hyper_breva' || arch === 'hyper_wedge' || arch === 'super_saetta') {
      const clawTail = buildTriBarClawGeo(0.145, 0.034);
      if (side < 0) clawTail.rotateY(Math.PI);
      clawTail.rotateY(side * 0.20);
      clawTail.translate(side * tlX, tlY, rearZ - 0.02);
      tailParts.push(clawTail);
    } else if (arch === 'hyper_stratum') {
      const ribbon = buildCurvedLightBarGeo(0.20, 0.013, 0.038);
      ribbon.rotateZ(side * -0.22);
      ribbon.rotateY(side * 0.26);
      ribbon.translate(side * (rearLipSt.halfW * 0.66), tlY - 0.02, rearZ - 0.028);
      tailParts.push(ribbon);
    } else if (arch === 'super_severn' || arch === 'hyper_kalmar') {
      const meshVent = new THREE.BoxGeometry(rearLipSt.halfW * 0.42, 0.088, 0.050);
      meshVent.rotateY(side * 0.20);
      meshVent.translate(side * tlX, tlY - 0.01, rearZ - 0.032);
      trimParts.push(meshVent);

      const slimBlade = new THREE.BoxGeometry(0.28, 0.016, 0.040);
      slimBlade.rotateY(side * 0.20);
      slimBlade.translate(side * tlX, tlY + 0.028, rearZ - 0.022);
      tailParts.push(slimBlade);
    } else if (isBelgravia) {
      const jewelOval = new THREE.TorusGeometry(0.052, 0.011, 8, 20);
      jewelOval.scale(1.65, 0.75, 1.0);
      jewelOval.rotateY(side * 0.18);
      jewelOval.translate(side * tlX, tlY, rearZ - 0.018);
      tailParts.push(jewelOval);
    } else if (isMargrave || isEisenhart) {
      if (isMargrave) {
        const bezel = new THREE.BoxGeometry(0.112, 0.188, 0.044);
        bezel.rotateY(side * 0.12);
        bezel.translate(side * (rearLipSt.halfW * 0.76), tlY, rearZ - 0.028);
        chromeParts.push(bezel);

        const tower = new THREE.BoxGeometry(0.088, 0.165, 0.046);
        tower.rotateY(side * 0.12);
        tower.translate(side * (rearLipSt.halfW * 0.76), tlY, rearZ - 0.020);
        tailParts.push(tower);
      } else if (isEisenhartArchon) {
        const tailS = new THREE.BoxGeometry(0.32, 0.068, 0.048);
        tailS.rotateY(side * 0.16);
        tailS.translate(side * (rearLipSt.halfW * 0.68), tlY, rearZ - 0.024);
        tailParts.push(tailS);
      } else {
        const tower = new THREE.BoxGeometry(0.095, 0.17, 0.048);
        tower.rotateY(side * 0.12);
        tower.translate(side * (rearLipSt.halfW * 0.76), tlY, rearZ - 0.02);
        tailParts.push(tower);
      }
    } else {
      const tailBucket = new THREE.BoxGeometry(Math.min(0.34, rearLipSt.halfW * 0.40), 0.076, 0.068);
      tailBucket.rotateY(side * 0.22);
      tailBucket.translate(side * tlX, tlY, rearZ - 0.048);
      trimParts.push(tailBucket);

      if (arch === 'super_raijin') {
        const raijinMesh = new THREE.BoxGeometry(0.28, 0.095, 0.056);
        raijinMesh.rotateY(side * 0.22);
        raijinMesh.translate(side * tlX, tlY - 0.065, rearZ - 0.042);
        trimParts.push(raijinMesh);
      }

      const tailBlade = new THREE.BoxGeometry(Math.min(0.29, rearLipSt.halfW * 0.34), 0.020, 0.042);
      tailBlade.rotateY(side * 0.22);
      tailBlade.translate(side * tlX, tlY + 0.016, rearZ - 0.020);
      tailParts.push(tailBlade);

      const tailLowerBlade = new THREE.BoxGeometry(Math.min(0.25, rearLipSt.halfW * 0.30), 0.014, 0.038);
      tailLowerBlade.rotateY(side * 0.22);
      tailLowerBlade.translate(side * tlX, tlY - 0.014, rearZ - 0.022);
      tailParts.push(tailLowerBlade);
    }
  }
  if (isEisenhartArchon) {
    const trunkChromeBar = buildCurvedLightBarGeo(rearLipSt.halfW * 0.56, 0.014, 0.040);
    trunkChromeBar.translate(0, tlY + 0.030, rearZ - 0.036);
    chromeParts.push(trunkChromeBar);
  }
  if (
    arch === 'tauern_karst' ||
    arch === 'tauern_brenner' ||
    arch === 'hyper_grat9' ||
    arch === 'hyper_couronne' ||
    arch === 'super_rubino' ||
    arch === 'super_saetta' ||
    arch === 'luxury_cambria' ||
    arch === 'luxury_lumiere' ||
    (isSuv && !isMargrave && !isBelgravia && !isEisenhart)
  ) {
    const lightBarChannel = buildCurvedLightBarGeo(rearLipSt.halfW * 0.76, isLumiere ? 0.032 : 0.048, 0.056);
    if (isLumiere) {
      lightBarChannel.rotateY(Math.PI);
      lightBarChannel.translate(0, tlY + 0.012, rearZ + 0.014);
    } else {
      lightBarChannel.translate(0, tlY + 0.012, rearZ - 0.058);
    }
    trimParts.push(lightBarChannel);

    const lightBar = buildCurvedLightBarGeo(rearLipSt.halfW * 0.72, isLumiere ? 0.014 : 0.022, 0.042);
    if (isLumiere) {
      lightBar.rotateY(Math.PI);
      lightBar.translate(0, tlY + 0.012, rearZ + 0.020);
    } else {
      lightBar.translate(0, tlY + 0.012, rearZ - 0.044);
    }
    tailParts.push(lightBar);
  }

  // Original 3D Brand Badge on Rear Fascia Deck
  const rearBadge = buildBrandBadgeGeo(
    resolvedBrand.emblemKind,
    isMargrave || isSuv ? 0.054 : 0.046
  );
  rearBadge.translate(0, tlY + (isMid ? 0.068 : 0.078), rearZ - 0.022);
  chromeParts.push(rearBadge);

  // 11. Authentic Cambered Rear Wings, Swan-Neck Pylons, Subtle Active Aero, or Contoured Ducktail
  const wingDeckSt = sampleBodyStation(rearZ - 0.22);
  if (isLumiere && wingStyle === 'active_curved') {
    const deckSt = sampleBodyStation(rearZ - 0.20);
    const activeWingY = deckSt.crownY + 0.046;
    const activeWingZ = rearZ - 0.19;
    const activeSpan = rearLipSt.halfW * 1.56;
    const activePlane = buildWingAirfoilGeo(activeSpan, 0.17, 0.020, 0.052, -0.010);
    activePlane.rotateX(-0.08);
    activePlane.translate(0, activeWingY, activeWingZ);
    targetForgedCarbon.push(activePlane);

    for (const side of [-1, 1]) {
      const actuator = new THREE.BoxGeometry(0.024, 0.056, 0.062);
      actuator.rotateX(0.18);
      actuator.translate(side * 0.36, activeWingY - 0.028, activeWingZ);
      trimParts.push(actuator);
    }
  } else if (wingStyle === 'swan_neck' || wingStyle === 'dual_tier' || wingStyle === 'active_curved') {
    const wingY =
      arch === 'tauern_karst'
        ? Math.max(wingDeckSt.crownY + 0.28, spec.heightM - 0.08)
        : arch === 'track_sturm'
          ? Math.max(wingDeckSt.crownY + 0.24, spec.heightM - 0.09)
          : Math.max(wingDeckSt.crownY + 0.17, isMid ? 0.99 : 1.07);
    const wingZ = rearZ - 0.22;
    const wingSpan = rearLipSt.halfW * 1.98;
    const mainPlane = buildWingAirfoilGeo(
      wingSpan,
      wingStyle === 'active_curved' ? 0.24 : 0.28,
      0.030,
      wingStyle === 'active_curved' ? 0.075 : 0.040,
      wingStyle === 'active_curved' ? -0.025 : 0.015
    );
    mainPlane.rotateX(-0.12);
    mainPlane.translate(0, wingY, wingZ);
    trimParts.push(mainPlane);

    if (wingStyle === 'dual_tier') {
      const upperPlane = buildWingAirfoilGeo(wingSpan * 0.94, 0.16, 0.022, 0.035, 0.018);
      upperPlane.rotateX(-0.16);
      upperPlane.translate(0, wingY + 0.085, wingZ + 0.04);
      trimParts.push(upperPlane);
    }

    const pylonHeight = Math.max(0.18, wingY - wingDeckSt.crownY + 0.04);
    for (const side of [-1, 1]) {
      if (wingStyle !== 'active_curved') {
        const endplate = buildAeroEndplateGeo(
          wingStyle === 'dual_tier' ? 0.20 : 0.15,
          0.31,
          0.018
        );
        endplate.translate(side * (wingSpan * 0.5), wingY - 0.01, wingZ + 0.03);
        bodyParts.push(endplate);
      }
      const pylon = buildSwanNeckPylonGeo(pylonHeight, 0.18, 0.024);
      pylon.translate(side * 0.34, wingY - pylonHeight + 0.02, wingZ - 0.02);
      trimParts.push(pylon);
    }
  } else if (wingStyle === 'twin_fins') {
    // Nordmark Skagen dual vertical low-drag speed-record tail fins
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.34, 0);
    finShape.lineTo(0.24, 0);
    finShape.lineTo(0.28, 0.26);
    finShape.lineTo(0.06, 0.28);
    finShape.closePath();
    for (const side of [-1, 1]) {
      const fin = extrudeSideProfile(finShape, 0.024, 0.004, 6);
      fin.rotateZ(side * -0.08);
      fin.translate(side * 0.42, wingDeckSt.crownY + 0.01, rearZ - 0.26);
      bodyParts.push(fin);
    }
  } else if (wingStyle === 'ducktail') {
    const lip = buildCurvedLightBarGeo(rearLipSt.halfW * 0.72, 0.032, 0.055);
    lip.rotateX(-0.26);
    lip.translate(0, wingDeckSt.crownY + 0.014, rearZ - 0.12);
    bodyParts.push(lip);
  }

  // 12. Amber Turn Indicators (Left = -X, Right = +X)
  for (const side of [-1, 1]) {
    const frontSigSurf = sampleUpperFrontSurface(isMargrave ? 0.04 : isMid ? 0.12 : 0.08, 0.80);
    const frontSig = new THREE.BoxGeometry(0.088, 0.016, 0.044);
    frontSig.rotateX(isMargrave ? 0.05 : frontSigSurf.slopeRad * 0.55);
    frontSig.rotateY(side * -0.26);
    frontSig.translate(
      side * frontSigSurf.xAbs,
      frontSigSurf.y - 0.038,
      frontSigSurf.z - 0.012
    );

    const rearSig = new THREE.BoxGeometry(0.095, 0.022, 0.044);
    rearSig.rotateY(side * 0.24);
    rearSig.translate(side * (rearLipSt.halfW * 0.82), tlY - 0.036, rearZ - 0.056);

    if (side < 0) leftSigParts.push(frontSig, rearSig);
    else rightSigParts.push(frontSig, rearSig);
  }

  return {
    geoSet: {
      bodyGeo: mergeCarParts(bodyParts),
      glassGeo: mergeCarParts(glassParts),
      trimGeo: mergeCarParts(trimParts),
      chromeGeo: mergeCarParts(chromeParts),
      headlightGeo: mergeCarParts(headParts),
      taillightGeo: mergeCarParts(tailParts),
      leftSignalGeo: mergeCarParts(leftSigParts),
      rightSignalGeo: mergeCarParts(rightSigParts),
    },
    forgedCarbonGeo:
      forgedCarbonParts.length > 0 ? mergeCarParts(forgedCarbonParts) : null,
    brushedAluminumGeo:
      brushedAlumParts.length > 0 ? mergeCarParts(brushedAlumParts) : null,
  };
}

/**
 * Builds sculpted automotive exterior geometries for all 34 vehicles (core 8-mesh set).
 */
export function buildTrafficCarGeometries(
  spec: TrafficCarSpec
): TrafficBodyGeometrySet {
  return buildCarGeometriesDetailed(spec, false).geoSet;
}

/**
 * Builds sculpted showroom geometries with optional separate exposed forged-carbon
 * and brushed-aluminum accent meshes for bespoke hero rendering.
 */
export function buildShowroomCarGeometries(
  spec: TrafficCarSpec
): ShowroomCarGeometrySet {
  return buildCarGeometriesDetailed(spec, true);
}

/**
 * Builds shared spinning wheel geometry with category-authentic spoke design,
 * vented brake rotor, and curved multi-piston radial caliper.
 */
export function buildWheelArchetype(
  radius: number,
  width: number,
  wheelStyle: WheelStyle = 'prism_5'
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
} {
  return buildWheelArchetypeWithStyle(radius, width, wheelStyle);
}
