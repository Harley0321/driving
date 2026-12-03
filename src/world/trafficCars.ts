import * as THREE from 'three';
import {
  buildAeroEndplateGeo,
  buildBrandBadgeGeo,
  buildCabinInteriorParts,
  buildCurvedLightBarGeo,
  buildFlyingButtressGeo,
  buildSwanNeckPylonGeo,
  buildSweptCurveBeam,
  buildTeardropMirrorCap,
  buildTriBarClawGeo,
  buildUnderbodyMechanicalParts,
  buildWheelArchetypeWithStyle,
  buildWingAirfoilGeo,
  extrudePlanProfile,
  extrudeSideProfile,
  mergeCarParts,
  type WheelStyle,
  type WingStyle,
} from './carSculpting';
import {getBrandForCar, getBrandIdentity} from './brandIdentity';
import {
  resolveFrontDesignProfile,
  type FrontDesignProfile,
  type FrontFaceShape,
} from './frontDesignProfiles';
import {
  buildFrontBumperAndIntakes,
  buildFrontGrilleAssembly,
  buildFrontHeadlightAssembly,
  buildFrontSplitterAssembly,
  buildHoodAndFenderSculpting,
  type FrontAssemblyContext,
} from './frontSculpting';
import type {BrandId, CarId, EngineSoundType} from '../types';

export type {WheelStyle, WingStyle};

export type TrafficBodyStyle = 'sedan' | 'suv' | 'supercar' | 'coupe' | 'hatchback';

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
  | 'jdm_liftback'
  | 'jdm_street_gt'
  | 'jdm_rotary_fastback'
  | 'jdm_widebody_drift'
  | 'jdm_track_awd'
  | 'jdm_rally_sedan'
  | 'jdm_tarmac_sedan'
  | 'jdm_hot_hatch'
  | 'jdm_awd_hatch'
  | 'jdm_mid_sports'
  | 'hyper_wedge'
  | 'track_gt'
  | 'sedan_sport'
  | 'suv_luxury';

export interface TrafficCarSpec {
  id: string;
  carId?: string;
  frontDesignId?: string;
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
  if (spec.style === 'hatchback') return 'jdm_hot_hatch';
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

function isJdmArch(arch: CarVisualArchetype): boolean {
  return arch.startsWith('jdm_');
}

function isJdmWidebody(arch: CarVisualArchetype): boolean {
  return arch === 'jdm_widebody_drift' || arch === 'jdm_awd_hatch';
}

function isMidEngineBody(spec: TrafficCarSpec, arch: CarVisualArchetype): boolean {
  return (
    (spec.style === 'supercar' &&
      arch !== 'track_sturm' &&
      arch !== 'super_raijin' &&
      arch !== 'tauern_karst') ||
    arch === 'jdm_mid_sports'
  );
}

function resolveWheelStyle(spec: TrafficCarSpec, arch: CarVisualArchetype): WheelStyle {
  if (spec.wheelStyle) return spec.wheelStyle;
  if (arch === 'luxury_margrave' || arch === 'luxury_eisenhart') return 'monolith_disc';
  if (arch === 'jdm_liftback' || arch === 'jdm_widebody_drift') return 'drift_dish_5';
  if (arch === 'jdm_rally_sedan' || arch === 'jdm_tarmac_sedan' || arch === 'jdm_awd_hatch') {
    return 'rally_multi_12';
  }
  if (
    arch === 'jdm_street_gt' ||
    arch === 'jdm_rotary_fastback' ||
    arch === 'jdm_track_awd' ||
    arch === 'jdm_hot_hatch' ||
    arch === 'jdm_mid_sports'
  ) {
    return 'forged_6';
  }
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
  if (spec.style === 'hatchback' && spec.hasWing) return 'hatch_roof';
  if (!spec.hasWing) {
    return spec.style === 'coupe' || spec.style === 'supercar' ? 'ducktail' : 'none';
  }
  if (arch === 'jdm_rotary_fastback' || arch === 'jdm_widebody_drift') return 'gt_drift';
  if (arch === 'jdm_tarmac_sedan' || arch === 'jdm_track_awd') return 'dual_tier';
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
    arch === 'luxury_belgravia' ||
    arch === 'jdm_street_gt' ||
    arch === 'jdm_rotary_fastback' ||
    arch === 'jdm_widebody_drift' ||
    arch === 'jdm_track_awd'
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

function getNoseCrossSectionAdjust(
  noseShape: FrontFaceShape,
  zFromFront: number,
  isTapered: boolean
): {
  seamU: number;
  centerUnderLift: number;
  hoodEdgePullScale: number;
  shoulderPullScale: number;
  cornerPullScale: number;
  crownBrowLiftY: number;
} {
  const tipBlend = zFromFront < 0.30 ? smoothstep(0.30, 0, zFromFront) : 0;
  const baseSeamU = isTapered ? 0.64 : 0.68;
  let targetSeamU = baseSeamU;
  let centerUnderLift = 0;
  let hoodEdgePullScale = 0.44;
  let shoulderPullScale = 0.80;
  let cornerPullScale = 1.06;
  let crownBrowLiftY = 0;

  switch (noseShape) {
    case 'catamaran_twin_keel':
      targetSeamU = 0.62;
      centerUnderLift = 0.026 * tipBlend;
      hoodEdgePullScale = 0.36;
      shoulderPullScale = 0.76;
      cornerPullScale = 0.98;
      crownBrowLiftY = 0.004 * tipBlend;
      break;
    case 'low_sling_tunnel':
      targetSeamU = 0.66;
      centerUnderLift = 0.030 * tipBlend;
      hoodEdgePullScale = 0.42;
      shoulderPullScale = 0.82;
      cornerPullScale = 1.06;
      crownBrowLiftY = -0.008 * tipBlend;
      break;
    case 'delta_arrow_wedge':
      targetSeamU = 0.58;
      hoodEdgePullScale = 0.56;
      shoulderPullScale = 0.94;
      cornerPullScale = 1.24;
      crownBrowLiftY = 0.002 * tipBlend;
      break;
    case 'razor_needle':
      targetSeamU = 0.56;
      centerUnderLift = 0.014 * tipBlend;
      hoodEdgePullScale = 0.54;
      shoulderPullScale = 0.88;
      cornerPullScale = 1.16;
      crownBrowLiftY = 0.006 * tipBlend;
      break;
    case 'hammerhead_flat':
      targetSeamU = 0.70;
      hoodEdgePullScale = 0.36;
      shoulderPullScale = 0.74;
      cornerPullScale = 1.02;
      crownBrowLiftY = 0.002 * tipBlend;
      break;
    case 'monolith_vertical':
      targetSeamU = 0.72;
      hoodEdgePullScale = 0.28;
      shoulderPullScale = 0.66;
      cornerPullScale = 0.90;
      crownBrowLiftY = 0.010 * tipBlend;
      break;
    case 'fortress_prow':
      targetSeamU = 0.68;
      centerUnderLift = 0.016 * tipBlend;
      hoodEdgePullScale = 0.38;
      shoulderPullScale = 0.78;
      cornerPullScale = 1.04;
      crownBrowLiftY = 0.006 * tipBlend;
      break;
    case 'stepped_gt_brow':
      targetSeamU = 0.64;
      hoodEdgePullScale = 0.44;
      shoulderPullScale = 0.82;
      cornerPullScale = 1.10;
      crownBrowLiftY = 0.010 * tipBlend;
      break;
    case 'aero_bridge_nose':
      targetSeamU = 0.64;
      centerUnderLift = 0.020 * tipBlend;
      hoodEdgePullScale = 0.48;
      shoulderPullScale = 0.86;
      cornerPullScale = 1.14;
      crownBrowLiftY = 0.0;
      break;
    case 'sculpted_arch_coupe':
      targetSeamU = 0.62;
      hoodEdgePullScale = 0.48;
      shoulderPullScale = 0.86;
      cornerPullScale = 1.15;
      crownBrowLiftY = 0.003 * tipBlend;
      break;
    case 'bullnose_fastback':
      targetSeamU = 0.68;
      hoodEdgePullScale = 0.38;
      shoulderPullScale = 0.76;
      cornerPullScale = 0.98;
      crownBrowLiftY = 0.006 * tipBlend;
      break;
    case 'super_scuderia_beak':
      targetSeamU = 0.60;
      centerUnderLift = 0.022 * tipBlend;
      hoodEdgePullScale = 0.52;
      shoulderPullScale = 0.88;
      cornerPullScale = 1.16;
      crownBrowLiftY = 0.002 * tipBlend;
      break;
    case 'super_gt_widebody_arch':
      targetSeamU = 0.65;
      hoodEdgePullScale = 0.42;
      shoulderPullScale = 0.80;
      cornerPullScale = 1.06;
      crownBrowLiftY = 0.008 * tipBlend;
      break;
    case 'super_teardrop_canopy':
      targetSeamU = 0.62;
      hoodEdgePullScale = 0.48;
      shoulderPullScale = 0.86;
      cornerPullScale = 1.15;
      crownBrowLiftY = 0.003 * tipBlend;
      break;
    case 'super_endurance_blade':
      targetSeamU = 0.59;
      hoodEdgePullScale = 0.58;
      shoulderPullScale = 0.90;
      cornerPullScale = 1.20;
      crownBrowLiftY = 0.002 * tipBlend;
      break;
    case 'luxury_coach_crest':
      targetSeamU = 0.66;
      hoodEdgePullScale = 0.40;
      shoulderPullScale = 0.78;
      cornerPullScale = 1.02;
      crownBrowLiftY = 0.006 * tipBlend;
      break;
    case 'jdm_box_flare_dam':
      targetSeamU = 0.68;
      hoodEdgePullScale = 0.38;
      shoulderPullScale = 0.76;
      cornerPullScale = 1.02;
      crownBrowLiftY = 0.004 * tipBlend;
      break;
    case 'jdm_shark_touge':
      targetSeamU = 0.60;
      centerUnderLift = 0.018 * tipBlend;
      hoodEdgePullScale = 0.50;
      shoulderPullScale = 0.86;
      cornerPullScale = 1.14;
      crownBrowLiftY = 0.002 * tipBlend;
      break;
    case 'jdm_widebody_drift_prow':
      targetSeamU = 0.60;
      centerUnderLift = 0.012 * tipBlend;
      hoodEdgePullScale = 0.52;
      shoulderPullScale = 0.88;
      cornerPullScale = 1.18;
      crownBrowLiftY = 0.004 * tipBlend;
      break;
    case 'jdm_rally_hood_brow':
      targetSeamU = 0.68;
      hoodEdgePullScale = 0.36;
      shoulderPullScale = 0.76;
      cornerPullScale = 0.98;
      crownBrowLiftY = 0.008 * tipBlend;
      break;
    case 'broad_sculpted_saloon':
    default:
      targetSeamU = 0.70;
      hoodEdgePullScale = 0.36;
      shoulderPullScale = 0.76;
      cornerPullScale = 0.98;
      crownBrowLiftY = 0.004 * tipBlend;
      break;
  }

  return {
    seamU: baseSeamU + (targetSeamU - baseSeamU) * tipBlend,
    centerUnderLift,
    hoodEdgePullScale: 0.38 + (hoodEdgePullScale - 0.38) * tipBlend,
    shoulderPullScale: 0.78 + (shoulderPullScale - 0.78) * tipBlend,
    cornerPullScale: 1.0 + (cornerPullScale - 1.0) * tipBlend,
    crownBrowLiftY,
  };
}

/**
 * Builds a high-definition sculpted 3D lofted lower body shell with:
 * - Per-car unique front nose proportions, sweep, catamaran tunnels, brow creases, & hood crown profiles
 * - Flared curved wheel-arch fender lips + deep side-door waist tuck (extreme Venturi undercut on Stratum)
 * - Smooth quadratic plan-view front & rear bumper curvature
 */
function buildLoftedBodyShell(
  spec: TrafficCarSpec,
  arch: CarVisualArchetype,
  frontProfile: FrontDesignProfile
): {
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
  const isHatch = spec.style === 'hatchback';
  const isSaloon = spec.style === 'sedan';
  const isWidebody = isJdmWidebody(arch);
  const isJdm = isJdmArch(arch);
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
        : isHatch
          ? 0.89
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
  const baseNoseH = isMargrave
    ? 0.78
    : isSuv
      ? (isEisenhart ? 0.75 : isBelgravia ? 0.74 : 0.73)
      : isEisenhart
        ? (isSaloon ? 0.68 : 0.65)
        : isBelgravia
          ? (isSaloon ? 0.68 : 0.67)
          : isJdm
            ? (arch === 'jdm_awd_hatch' || arch === 'jdm_rally_sedan' || arch === 'jdm_tarmac_sedan'
                ? 0.70
                : arch === 'jdm_hot_hatch' || arch === 'jdm_track_awd'
                  ? 0.68
                  : arch === 'jdm_widebody_drift'
                    ? 0.65
                    : arch === 'jdm_street_gt'
                      ? 0.64
                      : arch === 'jdm_liftback'
                        ? 0.63
                        : arch === 'jdm_rotary_fastback'
                          ? 0.60
                          : 0.57)
            : isHatch
              ? 0.68
              : isSaloon
                ? (arch === 'tauern_brenner' ? 0.66 : 0.67)
                : isStratum
                  ? 0.60
                  : arch === 'hyper_couronne'
                    ? 0.63
                    : arch === 'hyper_grat9' || arch === 'tauern_karst' || arch === 'super_riptide'
                      ? 0.62
                      : arch === 'hyper_skagen' ||
                          arch === 'hyper_kalmar' ||
                          arch === 'hyper_cairn' ||
                          arch === 'hyper_mojave' ||
                          arch === 'tauern_kamm' ||
                          arch === 'super_svelto'
                        ? 0.61
                        : isTaperedNose(arch)
                          ? 0.61
                          : arch === 'hyper_solen' ||
                              arch === 'super_rubino' ||
                              arch === 'super_severn' ||
                              arch === 'track_redrock'
                            ? 0.60
                            : isMidEngine
                              ? 0.59
                              : isLumiere
                                ? 0.65
                                : arch === 'luxury_akira'
                                  ? 0.65
                                  : arch === 'luxury_cambria'
                                    ? 0.64
                                    : arch === 'super_raijin'
                                      ? 0.63
                                      : 0.62;
  const noseH = Math.max(
    spec.groundClearanceM + 0.14,
    Math.min(beltBase - 0.04, baseNoseH + frontProfile.face.noseHeightOffsetM)
  );
  const tailH = isSuv
    ? 1.0
    : isMargrave
      ? 0.95
      : isHatch
        ? 0.93
        : isSaloon
          ? 0.90
          : isStratum
            ? 0.71
            : isMidEngine
              ? 0.78
              : isLumiere
                ? 0.89
                : 0.84;

  const noseTaperSpan = isSuv || isMargrave ? 0.16 : isMidEngine || isTaperedNose(arch) ? 0.21 : 0.19;
  const sharpNoseTaper = isSuv
    ? frontProfile.face.noseTaper * 0.90
    : isMargrave
      ? frontProfile.face.noseTaper * 0.86
      : isMidEngine || isTaperedNose(arch)
        ? Math.max(0.46, frontProfile.face.noseTaper * 0.65)
        : Math.max(0.50, frontProfile.face.noseTaper * 0.69);

  const stations: BodyStation[] = zList.map((z) => {
    const t = (z - frontZ) / spec.lengthM; // 0 = front tip, 1 = rear tip

    const frontRound = smoothstep(0.0, noseTaperSpan, t);
    const rearRound = smoothstep(1.0, 0.85, t);
    const noseFactor = sharpNoseTaper + (1 - sharpNoseTaper) * frontRound;
    const tailFactor = isMargrave
      ? 0.90 + 0.10 * rearRound
      : isHatch
        ? 0.91 + 0.09 * rearRound
        : 0.81 + 0.19 * rearRound;

    const dFront = Math.abs(z - spec.frontAxleZ);
    const dRear = Math.abs(z - spec.rearAxleZ);
    const frontFlare =
      Math.exp(-(dFront * dFront) / 0.24) *
      (isStratum
        ? 0.085
        : isWidebody
          ? 0.056
          : isMidEngine
            ? 0.044
            : isLumiere
              ? 0.042
              : 0.025);
    const rearFlare =
      Math.exp(-(dRear * dRear) / (isLumiere ? 0.30 : 0.24)) *
      (isStratum
        ? 0.095
        : isLumiere
          ? 0.092
          : isWidebody
            ? 0.072
            : isMidEngine
              ? 0.068
              : isLongGt || isBelgravia
                ? 0.046
                : 0.028);
    const midWaist =
      Math.exp(-Math.pow((z - (isLongGt ? 0.12 : 0.02)) / 0.78, 2)) *
      (isStratum
        ? -0.155
        : isMidEngine
          ? -0.062
          : isLumiere
            ? -0.048
            : isWidebody
              ? -0.044
              : isLongGt
                ? -0.036
                : -0.016);

    const wScale = Math.min(noseFactor, tailFactor) + frontFlare + rearFlare + midWaist;
    const minWClamp = t < 0.19 ? 0.44 + 0.29 * smoothstep(0.0, 0.19, t) : 0.73;
    const stationHalfW = halfW * Math.max(minWClamp, Math.min(isLumiere ? 1.07 : 1.045, wScale));

    const frontLipRing = Math.exp(-Math.pow(dFront / (frontArchR * 0.95), 2));
    const rearLipRing = Math.exp(-Math.pow(dRear / (rearArchR * 0.95), 2));
    const archFlare =
      (frontLipRing + rearLipRing) *
      (isWidebody ? 0.032 : isMidEngine || isLongGt ? 0.022 : 0.015);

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
      const rawHoodT = Math.max(0, Math.min(1, (z - frontZ) / Math.max(0.1, hoodEndZ - frontZ)));
      const hoodT = rawHoodT * 0.72 + smoothstep(frontZ, hoodEndZ, z) * 0.28;
      const powExp = frontProfile.face.hoodPowExp;
      hoodLineY = noseH + (beltBase - noseH) * Math.pow(hoodT, powExp);
      beltY = hoodLineY;
      const crestBoost = frontProfile.face.fenderCrestBoost;
      if (isTaperedNose(arch)) {
        const dHaunch = z - (spec.frontAxleZ - 0.06);
        fenderCrestY = Math.exp(-(dHaunch * dHaunch) / 0.26) * crestBoost;
        beltY += fenderCrestY * 0.65;
      } else if (isMidEngine) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.26) * crestBoost;
        beltY += fenderCrestY * 0.72;
      } else if (isLumiere || isLongGt || crestBoost > 0.018) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.32) * crestBoost;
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

    // Central hood crown sculpted per car's front-face profile while outer fender shoulders clear tires
    let crownY: number;
    const crownBoost = frontProfile.face.hoodCrownBoost;
    if (z < hoodEndZ) {
      if (isTaperedNose(arch)) {
        crownY = hoodLineY + Math.max(0.002, 0.005 + crownBoost * 0.45) + fenderArchLift * 0.20;
      } else if (isMidEngine) {
        crownY = hoodLineY + Math.max(0.002, 0.010 + crownBoost * 0.65) + fenderArchLift * 0.35;
      } else if (isLumiere || isLongGt) {
        const powerDome =
          Math.exp(-Math.pow((z - spec.frontAxleZ * 0.56) / 0.58, 2)) *
          Math.max(0.010, crownBoost);
        crownY = hoodLineY + 0.016 + fenderArchLift * 0.45 + powerDome;
      } else {
        crownY = beltY + Math.max(0.014, 0.012 + crownBoost * 0.85);
      }
    } else {
      crownY = beltY + (isMargrave ? 0.024 : isLumiere ? 0.036 : isLongGt ? 0.034 : isMidEngine ? 0.014 : 0.024);
      if (t > 0.945 && !isHatch) {
        beltY -= (t - 0.945) * (isBastion ? 1.45 : 1.15);
        crownY -= (t - 0.945) * (isBastion ? 1.40 : 1.05);
      }
    }

    const cornerSweepBoost =
      isSuv || isMargrave
        ? 1.55
        : isMidEngine || isStratum || isTaperedNose(arch)
          ? 2.85
          : 2.32;
    const cornerPullZ =
      t < 0.19
        ? Math.pow(1 - t / 0.19, 1.08) * frontProfile.face.cornerPullM * cornerSweepBoost
        : t > 0.89
          ? -((t - 0.89) / 0.11) * (isMargrave ? 0.036 : 0.08)
          : 0;

    const frontNoseTip = smoothstep(0.18, 0.0, t);
    const noseUnderRake =
      frontNoseTip *
      Math.max(
        isSuv || isMargrave ? 0.026 : 0.056,
        frontProfile.face.noseUnderRakeM * (isSuv || isMargrave ? 1.45 : 2.85)
      );
    const upperRakeTarget =
      isSuv || isMargrave
        ? Math.max(0.032, Math.min(0.048, frontProfile.face.noseUpperRakeM * 1.75))
        : isMidEngine || isStratum || isTaperedNose(arch)
          ? Math.max(0.068, Math.min(0.082, frontProfile.face.noseUpperRakeM * 3.0))
          : Math.max(0.056, Math.min(0.074, frontProfile.face.noseUpperRakeM * 2.45));
    const noseUpperRake = frontNoseTip * upperRakeTarget;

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
    const noseAdj = getNoseCrossSectionAdjust(
      frontProfile.face.noseShape,
      st.z - frontZ,
      isTapered
    );
    const underY = Math.min(st.sillY, spec.groundClearanceM + 0.024) + noseAdj.centerUnderLift;
    const hSpan = Math.max(0.004, st.beltY - 0.016 - st.sillY);
    const midLowY = st.sillY + hSpan * 0.28;
    const midHighY = st.sillY + hSpan * 0.72;
    const tNorm = (st.z - frontZ) / spec.lengthM;
    const tipTuck = tNorm < 0.14 ? smoothstep(0.14, 0.0, tNorm) : 0;
    const tuckAmt = tipTuck * (isSuv || isMargrave ? 0.052 : isTapered || isMidEngine ? 0.155 : 0.115);
    const w = st.halfW;
    const wLow = Math.max(w * 0.60, w * 0.84 - st.wheelInset * 0.65 + st.archFlare * 0.35) * (1 - tuckAmt * 1.15);
    const wMid = Math.max(w * 0.70, w * 0.96 - st.wheelInset * 0.25 + st.archFlare * 0.75) * (1 - tuckAmt);
    const wPeak = Math.max(w * 0.74, w * 0.99 - st.wheelInset * 0.05 + st.archFlare) * (1 - tuckAmt * 0.90);
    const wShoulder = w * 0.91 * (1 - tuckAmt * 0.65);

    const effCornerPull = st.cornerPullZ * noseAdj.cornerPullScale;
    const lowerZ = st.z + st.noseUnderRake;
    const underCornerZ = lowerZ + effCornerPull * 0.86;
    const cornerZ = st.z + st.noseUnderRake * 0.34 + effCornerPull;
    const shoulderZ = st.z + st.noseUpperRake * 0.76 + effCornerPull * noseAdj.shoulderPullScale;
    const hoodEdgeZ = st.z + st.noseUpperRake * 0.94 + effCornerPull * noseAdj.hoodEdgePullScale;
    const crownZ = st.z + st.noseUpperRake;

    const fenderSeamFrac = noseAdj.seamU;
    const fenderSeamY =
      st.beltY + (isTapered ? 0.015 + st.fenderCrestY * 0.35 : 0.012 + st.fenderCrestY * 0.25);
    const crownPtY = st.crownY + noseAdj.crownBrowLiftY;

    return [
      [0, underY, lowerZ], // 0: bottom center
      [wLow, st.sillY, underCornerZ], // 1: right lower sill
      [wMid, midLowY, cornerZ], // 2: right lower flare
      [wPeak, midHighY, cornerZ], // 3: right fender/door peak
      [wShoulder, st.beltY - 0.016, shoulderZ], // 4: right shoulder crease
      [w * fenderSeamFrac, fenderSeamY, hoodEdgeZ], // 5: right fender crest / hood seam
      [0, crownPtY, crownZ], // 6: top center crown
      [-w * fenderSeamFrac, fenderSeamY, hoodEdgeZ], // 7: left fender crest / hood seam
      [-wShoulder, st.beltY - 0.016, shoulderZ], // 8: left shoulder crease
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
  const apexBiasScale = isSuv || isMargrave ? 0.84 : isTapered || isMidEngine ? 0.64 : 0.72;
  const frontApexY = fSt.sillY + (fSt.beltY - fSt.sillY) * (frontProfile.face.frontApexBiasY * apexBiasScale);
  const frontApexZ = fSt.z + 0.0045;
  const frontCap = buildEndCap(
    stationsPts[0],
    [0, frontApexY, frontApexZ],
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
  const isHatch = spec.style === 'hatchback';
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
  } else if (isHatch) {
    wsBotZ = spec.frontAxleZ * 0.44 + shiftZ * 0.25;
    wsTopZ = spec.frontAxleZ * 0.08 + shiftZ * 0.25;
    roofRearZ = rearZ - 0.54;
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
      : isHatch
        ? 0.89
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
  const beltW =
    halfW *
    (isStratum ? 0.62 : isMid ? 0.78 : isMargrave ? 0.85 : isHatch ? 0.85 : isLumiere ? 0.82 : 0.83);
  const roofW =
    halfW *
    (isStratum
      ? 0.44
      : isMid
        ? 0.56
        : isSuv
          ? 0.70
          : isMargrave
            ? 0.72
            : isHatch
              ? 0.69
              : isLumiere
                ? 0.62
                : 0.64);

  // 6-station curved glasshouse shell (windshield bow, header, mid-roof dome, rear header, fastback mid, base)
  const wsMidZ = (wsBotZ + wsTopZ) * 0.5 - 0.04;
  const wsMidY = baseY + (roofY - baseY) * 0.56;
  const roofMidZ = (wsTopZ + roofRearZ) * 0.5;
  const backMidZ = (roofRearZ + rearBotZ) * 0.5 + 0.025;
  const backMidY =
    isKarst || isBrenner || isLumiere || isHatch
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
      w: beltW * (isMid ? 0.74 : isHatch ? 0.88 : isCoupe ? 0.82 : 0.87),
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

  // Roof ram-air induction / rally tarmac scoop
  if (
    arch === 'hyper_kalmar' ||
    arch === 'hyper_cairn' ||
    arch === 'hyper_skagen' ||
    arch === 'hyper_mojave' ||
    arch === 'super_saetta' ||
    arch === 'jdm_tarmac_sedan' ||
    arch === 'jdm_rally_sedan'
  ) {
    const isRallyRoofScoop = arch === 'jdm_tarmac_sedan' || arch === 'jdm_rally_sedan';
    const scoop = new THREE.Shape();
    scoop.moveTo(isRallyRoofScoop ? -0.18 : -0.32, 0);
    scoop.lineTo(isRallyRoofScoop ? 0.14 : 0.28, 0);
    scoop.quadraticCurveTo(
      isRallyRoofScoop ? 0.08 : 0.18,
      isRallyRoofScoop ? 0.036 : 0.075,
      isRallyRoofScoop ? -0.05 : -0.08,
      isRallyRoofScoop ? 0.036 : 0.072
    );
    scoop.lineTo(isRallyRoofScoop ? -0.15 : -0.28, isRallyRoofScoop ? 0.024 : 0.042);
    scoop.closePath();
    const scoopGeo = extrudeSideProfile(scoop, isRallyRoofScoop ? 0.15 : 0.22, 0.006, 8);
    scoopGeo.translate(0, roofY + (isRallyRoofScoop ? 0.012 : 0.015), roofMidZ - (isRallyRoofScoop ? 0.14 : 0.05));
    if (isRallyRoofScoop) paintedRoofParts.push(scoopGeo);
    else trimFrameParts.push(scoopGeo);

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
      const pillarThick = isMargrave
        ? (isNocturne ? 0.036 : 0.044)
        : isHatch
          ? 0.036
          : isMid
            ? 0.036
            : isLumiere
              ? 0.034
              : 0.030;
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

  // 7. Ceramic Glass Frit Header/Footer, Cowl Louver Plenum, Flat Wiper Blades & Shark-Fin Antenna
  const wsFritTop = new THREE.BoxGeometry(roofW * 1.76, 0.018, 0.032);
  wsFritTop.translate(0, roofY - 0.022, wsTopZ - 0.012);
  trimFrameParts.push(wsFritTop);

  const cowlPlenum = new THREE.BoxGeometry(beltW * 1.66, 0.020, 0.068);
  cowlPlenum.translate(0, baseY - 0.014, wsBotZ - 0.028);
  trimFrameParts.push(cowlPlenum);

  // Twin aerodynamic flat windshield wiper blades
  const wiperW = beltW * 0.62;
  for (const wx of [-beltW * 0.34, beltW * 0.24]) {
    const wiper = new THREE.BoxGeometry(wiperW, 0.011, 0.016);
    wiper.rotateY(0.14);
    wiper.translate(wx, baseY + 0.004, wsBotZ - 0.016);
    trimFrameParts.push(wiper);
  }

  // Rear window ceramic frit bar
  const rearFrit = new THREE.BoxGeometry(beltW * 1.50, 0.016, 0.028);
  rearFrit.translate(0, baseY + 0.010, rearBotZ - 0.014);
  trimFrameParts.push(rearFrit);

  // Roof shark-fin aero antenna on enclosed road cars (sedans, SUVs, hatchbacks, GT coupes)
  if (!isTarga && !isMid && arch !== 'hyper_solen') {
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.075, 0);
    finShape.lineTo(0.065, 0);
    finShape.lineTo(0.060, 0.044);
    finShape.quadraticCurveTo(0.010, 0.038, -0.075, 0);
    finShape.closePath();
    const sharkFin = extrudeSideProfile(finShape, 0.016, 0.003, 4);
    sharkFin.translate(0, roofY + 0.014, roofRearZ - 0.16);
    trimFrameParts.push(sharkFin);
  }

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
  const frontProfile = resolveFrontDesignProfile(spec);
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

  const targetForgedCarbon = splitAccents ? forgedCarbonParts : trimParts;
  const targetBrushedAlum = splitAccents ? brushedAlumParts : chromeParts;

  // 1. Sculpted 3D lofted lower body + inner wheel-well liners
  const {bodyShell, wheelWells, stations} = buildLoftedBodyShell(spec, arch, frontProfile);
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
  const isMorven = isMorvenAero(arch);
  const isSuv = spec.style === 'suv';
  const isHatch = spec.style === 'hatchback';
  const isWidebody = isJdmWidebody(arch);
  const isMargrave = arch === 'luxury_margrave';
  const isEisenhart = arch === 'luxury_eisenhart';
  const isEisenhartArchon = carId === 'eisenhart_archon';
  const isBelgravia = arch === 'luxury_belgravia';
  const isLongGt = isLongHoodFrontMid(arch);

  // 3. Teardrop Aerodynamic Wing Mirrors on Swept Stalks
  const mirrorZ =
    arch === 'hyper_solen'
      ? Math.max(frontZ + 0.58, spec.frontAxleZ * 0.78) // Veltari Solen front-fender mounted stalk mirrors
      : isMid
        ? Math.min(-0.48, spec.frontAxleZ * 0.42)
        : isLongGt
          ? spec.frontAxleZ * 0.26
          : spec.style === 'sedan' || isSuv || isHatch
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

    // Dark inner mirror bezel housing collar
    const bezel = new THREE.BoxGeometry(0.128, 0.056, 0.020);
    bezel.rotateY(side * -0.16);
    bezel.translate(side * mirrorX, mirrorY + 0.008, mirrorZ + 0.044);
    trimParts.push(bezel);

    const lens = new THREE.CylinderGeometry(0.032, 0.032, 0.01, 12);
    lens.rotateX(Math.PI / 2);
    lens.scale(1.6, 0.85, 1.0);
    lens.rotateY(side * -0.16);
    lens.translate(side * mirrorX, mirrorY + 0.008, mirrorZ + 0.054);
    chromeParts.push(lens);

    // Amber LED side-repeater turn indicator blade integrated along mirror housing flank
    const repeater = new THREE.BoxGeometry(0.016, 0.011, 0.072);
    repeater.rotateY(side * -0.16);
    repeater.translate(side * (mirrorX + 0.058), mirrorY + 0.006, mirrorZ - 0.004);
    if (side < 0) leftSigParts.push(repeater);
    else rightSigParts.push(repeater);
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

      if (arch === 'jdm_mid_sports') {
        // Signature horizontal side intake dividing strake + lower aero sill winglet
        const strake = new THREE.BoxGeometry(0.056, 0.020, 0.26);
        strake.translate(side * (intakeSt.halfW * 0.94), 0.52, intakeZ);
        bodyParts.push(strake);
      }
    }

    if (isWidebody) {
      // Bolt-on widebody drift / rally fender arch overfenders + side skirt aero winglets
      for (const [axleZ, wRadius] of [
        [spec.frontAxleZ, spec.frontWheelRadiusM ?? spec.wheelRadiusM],
        [spec.rearAxleZ, spec.rearWheelRadiusM ?? spec.wheelRadiusM],
      ] as const) {
        const fSt = sampleBodyStation(axleZ);
        const flareArch = new THREE.TorusGeometry(wRadius + 0.045, 0.028, 8, 20, Math.PI * 0.92);
        flareArch.rotateY(Math.PI * 0.5);
        flareArch.rotateX(Math.PI * 0.04);
        flareArch.translate(side * (fSt.halfW * 0.985), wRadius - 0.01, axleZ);
        trimParts.push(flareArch);
      }
      const rearWinglet = buildAeroEndplateGeo(0.075, 0.16, 0.014);
      rearWinglet.translate(side * (midSt.halfW * 0.94), spec.groundClearanceM + 0.055, spec.rearAxleZ - 0.42);
      trimParts.push(rearWinglet);
    }

    if (arch === 'jdm_rally_sedan' || arch === 'jdm_tarmac_sedan' || arch === 'jdm_awd_hatch') {
      // Crisp rally tarmac mudflaps behind each wheel well
      for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
        const mSt = sampleBodyStation(axleZ + 0.28);
        const flap = new THREE.BoxGeometry(0.11, 0.14, 0.014);
        flap.translate(side * (mSt.halfW * 0.84), spec.groundClearanceM + 0.045, axleZ + 0.36);
        trimParts.push(flap);
      }
    }

    // Recessed precision door panel shutlines (A-pillar hinge line + latch cutline)
    const doorFrontZ = Math.min(-0.22, spec.frontAxleZ + (spec.frontWheelRadiusM ?? spec.wheelRadiusM) + 0.18);
    const doorRearZ = isSuv || spec.style === 'sedan'
      ? Math.min(spec.rearAxleZ - (spec.rearWheelRadiusM ?? spec.wheelRadiusM) - 0.14, 0.92)
      : Math.max(0.22, spec.rearAxleZ - (spec.rearWheelRadiusM ?? spec.wheelRadiusM) - 0.22);
    for (const seamZ of [doorFrontZ, doorRearZ]) {
      const sSt = sampleBodyStation(seamZ);
      const seamH = Math.max(0.26, sSt.beltY - (spec.groundClearanceM + 0.08));
      const seam = new THREE.BoxGeometry(0.008, seamH, 0.006);
      seam.translate(
        side * (sSt.halfW * 0.992),
        spec.groundClearanceM + 0.08 + seamH * 0.5,
        seamZ
      );
      trimParts.push(seam);
    }

    // Inner wheel-arch molded composite lip trim (skipped on widebody cars that already have bolt-on flares)
    if (!isWidebody) {
      for (const [axleZ, wRadius] of [
        [spec.frontAxleZ, spec.frontWheelRadiusM ?? spec.wheelRadiusM],
        [spec.rearAxleZ, spec.rearWheelRadiusM ?? spec.wheelRadiusM],
      ] as const) {
        const fSt = sampleBodyStation(axleZ);
        const archLip = new THREE.TorusGeometry(wRadius + 0.022, 0.011, 6, 16, Math.PI * 0.88);
        archLip.rotateY(Math.PI * 0.5);
        archLip.rotateX(Math.PI * 0.06);
        archLip.translate(side * (fSt.halfW * 0.955), wRadius, axleZ);
        trimParts.push(archLip);
      }
    }
  }

  // Flush rear-quarter fuel-filler / charging port seam on passenger rear flank (+X)
  {
    const fuelZ = Math.max(0.32, spec.rearAxleZ - 0.34);
    const fuelSt = sampleBodyStation(fuelZ);
    const fuelCap = new THREE.CylinderGeometry(0.052, 0.052, 0.008, 14);
    fuelCap.rotateZ(Math.PI / 2);
    fuelCap.translate(fuelSt.halfW * 0.985, fuelSt.beltY - 0.095, fuelZ);
    trimParts.push(fuelCap);
  }

  // Detailed mechanical underbody: aero floorpan, suspension A-arms, axle half-shafts, differential & exhaust routing
  const underbody = buildUnderbodyMechanicalParts({
    halfW: midSt.halfW,
    frontAxleZ: spec.frontAxleZ,
    rearAxleZ: spec.rearAxleZ,
    rearZ,
    groundClearanceM: spec.groundClearanceM,
    quadExhaust: spec.quadExhaust,
    isMidEngine: isMid,
    isSuv,
  });
  trimParts.push(...underbody.trimParts);
  chromeParts.push(...underbody.chromeParts);

  // 6 & 7. Per-Car Unique Front Splitter, Hood, Intakes, Bumper, Grille, Emblem & Multi-Layer Headlights
  const frontLipSt = sampleBodyStation(frontZ + 0.08);
  const fNose = stations[0];

  const curveFrontGeometry = (
    geo: THREE.BufferGeometry,
    refHalfW: number,
    pullBackZ = fNose.cornerPullZ * 0.92
  ): THREE.BufferGeometry => {
    const pos = geo.getAttribute('position');
    const denom = Math.max(0.22, refHalfW);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const u = Math.min(1.18, Math.abs(x) / denom);
      const wedge = 0.68 * u + 0.32 * u * u;
      pos.setZ(i, pos.getZ(i) + wedge * pullBackZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const frontCornerZ = (xAbs: number, scale = 0.92) => {
    const u = Math.min(1, xAbs / Math.max(0.18, fNose.halfW));
    const wedge = 0.68 * u + 0.32 * u * u;
    return frontZ + fNose.noseUnderRake * 0.34 + fNose.cornerPullZ * (wedge * scale);
  };

  // Samples the exact upper front deck/fender surface height, Z, and hood pitch angle for flush headlight seating
  const isTapered = isTaperedNose(arch);
  const sampleUpperFrontSurface = (zOffset: number, uFrac: number) => {
    const zSample = frontZ + zOffset;
    const st = sampleBodyStation(zSample);
    const stBack = sampleBodyStation(zSample + 0.08);
    const evalSurf = (s: BodyStation) => {
      const noseAdj = getNoseCrossSectionAdjust(
        frontProfile.face.noseShape,
        s.z - frontZ,
        isTapered
      );
      const effCornerPull = s.cornerPullZ * noseAdj.cornerPullScale;
      const seamU = noseAdj.seamU;
      const seamY =
        s.beltY + (isTapered ? 0.015 + s.fenderCrestY * 0.35 : 0.012 + s.fenderCrestY * 0.25);
      const seamZ = s.z + s.noseUpperRake * 0.92 + effCornerPull * noseAdj.hoodEdgePullScale;
      const shoulderY = s.beltY - 0.016;
      const shoulderZ = s.z + s.noseUpperRake * 0.72 + effCornerPull * noseAdj.shoulderPullScale;
      const crownZ = s.z + s.noseUpperRake;
      const crownY = s.crownY + noseAdj.crownBrowLiftY;
      if (uFrac <= seamU) {
        const k = uFrac / seamU;
        return {
          y: crownY + (seamY - crownY) * k,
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
        ? (spec.style === 'sedan' ? 0.44 : 0.40)
        : isBelgravia
          ? (spec.style === 'sedan' ? 0.43 : 0.41)
          : isJdmArch(arch)
            ? (arch === 'jdm_rally_sedan' || arch === 'jdm_tarmac_sedan' || arch === 'jdm_awd_hatch'
                ? 0.41
                : arch === 'jdm_hot_hatch'
                  ? 0.39
                  : arch === 'jdm_track_awd'
                    ? 0.38
                    : arch === 'jdm_rotary_fastback'
                      ? 0.35
                      : arch === 'jdm_mid_sports'
                        ? 0.30
                        : 0.36)
            : isLumiere
              ? spec.groundClearanceM + 0.255
              : arch === 'sedan_sport' || arch === 'tauern_brenner'
                ? 0.40
                : arch === 'luxury_akira'
                  ? 0.40
                  : arch === 'luxury_cambria' || arch === 'super_raijin'
                    ? 0.38
                    : arch === 'luxury_lario'
                      ? 0.37
                      : arch === 'hyper_couronne'
                        ? 0.35
                        : arch === 'hyper_grat9' || arch === 'tauern_karst' || arch === 'super_riptide'
                          ? 0.34
                          : arch === 'hyper_kalmar' ||
                              arch === 'hyper_cairn' ||
                              arch === 'hyper_mojave' ||
                              arch === 'tauern_kamm' ||
                              arch === 'super_svelto'
                            ? 0.33
                            : arch === 'hyper_skagen' || arch === 'track_redrock'
                              ? 0.32
                              : arch === 'hyper_stratum'
                                ? 0.315
                                : isMid
                                  ? 0.32
                                  : 0.38;

  const frontCtx: FrontAssemblyContext = {
    frontZ,
    frontAxleZ: spec.frontAxleZ,
    groundClearanceM: spec.groundClearanceM,
    heightM: spec.heightM,
    widthM: spec.widthM,
    powerHp: spec.powerHp,
    category: frontProfile.category,
    isSuv,
    isMid,
    isLongGt,
    isMargrave,
    isEisenhart,
    fNose,
    frontLipSt,
    grilleY,
    bodyParts,
    trimParts,
    chromeParts,
    targetForgedCarbon,
    targetBrushedAlum,
    headParts,
    sampleBodyStation,
    sampleUpperFrontSurface,
    curveFrontGeometry,
    frontCornerZ,
  };

  buildFrontSplitterAssembly(frontCtx, frontProfile);
  buildHoodAndFenderSculpting(frontCtx, frontProfile);
  buildFrontBumperAndIntakes(frontCtx, frontProfile);
  buildFrontGrilleAssembly(frontCtx, frontProfile);
  buildFrontHeadlightAssembly(frontCtx, frontProfile);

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
  } else if (
    arch === 'hyper_breva' ||
    arch === 'super_saetta' ||
    arch === 'hyper_wedge' ||
    arch === 'hyper_solen' ||
    arch === 'tauern_kamm'
  ) {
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
  } else if (arch === 'jdm_mid_sports') {
    addExhaust(-0.085, pipeY + 0.12, 0.044);
    addExhaust(0.085, pipeY + 0.12, 0.044);
  } else if (arch === 'jdm_liftback' || arch === 'jdm_widebody_drift' || arch === 'jdm_rotary_fastback') {
    // Classic angled JDM titanium drift cannon(s)
    if (arch === 'jdm_liftback') {
      addExhaust(0.46, pipeY + 0.01, 0.054);
    } else {
      addExhaust(-0.48, pipeY + 0.01, 0.052);
      addExhaust(0.48, pipeY + 0.01, 0.052);
    }
  } else if (
    arch === 'jdm_rally_sedan' ||
    arch === 'jdm_tarmac_sedan' ||
    arch === 'jdm_hot_hatch' ||
    arch === 'jdm_awd_hatch'
  ) {
    addExhaust(-0.50, pipeY + 0.01, 0.050);
    addExhaust(0.50, pipeY + 0.01, 0.050);
  } else if (arch === 'jdm_street_gt' || arch === 'jdm_track_awd') {
    for (const ex of [-0.60, -0.48, 0.48, 0.60]) addExhaust(ex, pipeY + 0.01, 0.045);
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
    } else if (arch === 'jdm_track_awd') {
      // Twin circular halo rings per rear quarter in smoked cassette
      const cassette = new THREE.BoxGeometry(0.32, 0.105, 0.054);
      cassette.rotateY(side * 0.18);
      cassette.translate(side * (rearLipSt.halfW * 0.66), tlY, rearZ - 0.036);
      trimParts.push(cassette);

      for (const dx of [-0.076, 0.076]) {
        const ring = new THREE.TorusGeometry(0.036, 0.010, 8, 20);
        ring.rotateY(side * 0.18);
        ring.translate(side * (rearLipSt.halfW * 0.66 + dx), tlY, rearZ - 0.012);
        tailParts.push(ring);
      }
    } else if (isJdmArch(arch)) {
      // JDM smoked light pods & C-bracket hatch/rally tail signatures
      const tailBucket = new THREE.BoxGeometry(Math.min(0.32, rearLipSt.halfW * 0.38), 0.088, 0.062);
      tailBucket.rotateY(side * 0.20);
      tailBucket.translate(side * tlX, tlY + (isHatch ? 0.04 : 0), rearZ - 0.042);
      trimParts.push(tailBucket);

      const topBar = new THREE.BoxGeometry(Math.min(0.27, rearLipSt.halfW * 0.33), 0.018, 0.040);
      topBar.rotateY(side * 0.20);
      topBar.translate(side * tlX, tlY + (isHatch ? 0.064 : 0.022), rearZ - 0.016);
      tailParts.push(topBar);

      const lowBar = new THREE.BoxGeometry(Math.min(0.24, rearLipSt.halfW * 0.29), 0.016, 0.038);
      lowBar.rotateY(side * 0.20);
      lowBar.translate(side * tlX, tlY + (isHatch ? 0.024 : -0.016), rearZ - 0.018);
      tailParts.push(lowBar);

      if (isHatch || arch === 'jdm_rally_sedan' || arch === 'jdm_tarmac_sedan') {
        const sideLeg = new THREE.BoxGeometry(0.020, 0.064, 0.040);
        sideLeg.rotateY(side * 0.20);
        sideLeg.translate(side * (tlX + 0.105), tlY + (isHatch ? 0.044 : 0.004), rearZ - 0.024);
        tailParts.push(sideLeg);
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
    arch === 'jdm_rotary_fastback' ||
    arch === 'jdm_street_gt' ||
    arch === 'jdm_mid_sports' ||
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

  // Original 3D Brand Badge & Recessed License-Plate Plinth on Rear Fascia
  const rearBadge = buildBrandBadgeGeo(
    resolvedBrand.emblemKind,
    isMargrave || isSuv ? 0.054 : 0.046
  );
  rearBadge.translate(0, tlY + (isMid ? 0.068 : 0.078), rearZ - 0.022);
  chromeParts.push(rearBadge);

  const plateY = Math.max(spec.groundClearanceM + 0.24, tlY - 0.105);
  const plateBack = new THREE.BoxGeometry(0.42, 0.102, 0.014);
  plateBack.translate(0, plateY, rearZ - 0.022);
  trimParts.push(plateBack);
  const plateFrame = new THREE.BoxGeometry(0.436, 0.114, 0.008);
  plateFrame.translate(0, plateY, rearZ - 0.026);
  chromeParts.push(plateFrame);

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
  } else if (wingStyle === 'hatch_roof') {
    // Hatchback twin-plane roof trailing-edge rally/track spoiler
    const roofTailY = spec.heightM + 0.018;
    const roofTailZ = rearZ - 0.44;
    const hatchSpan = spec.widthM * 0.72;
    const mainSpoiler = buildWingAirfoilGeo(hatchSpan, 0.22, 0.024, 0.025, 0.012);
    mainSpoiler.rotateX(-0.14);
    mainSpoiler.translate(0, roofTailY, roofTailZ);
    trimParts.push(mainSpoiler);

    const gurneyLip = buildWingAirfoilGeo(hatchSpan * 0.96, 0.11, 0.018, 0.015, 0.015);
    gurneyLip.rotateX(-0.22);
    gurneyLip.translate(0, roofTailY + 0.032, roofTailZ + 0.09);
    bodyParts.push(gurneyLip);

    for (const side of [-1, 1]) {
      const fin = buildAeroEndplateGeo(0.11, 0.24, 0.016);
      fin.translate(side * (hatchSpan * 0.5), roofTailY + 0.005, roofTailZ + 0.02);
      bodyParts.push(fin);
    }
  } else if (
    wingStyle === 'swan_neck' ||
    wingStyle === 'dual_tier' ||
    wingStyle === 'active_curved' ||
    wingStyle === 'gt_drift'
  ) {
    const wingY =
      arch === 'tauern_karst'
        ? Math.max(wingDeckSt.crownY + 0.28, spec.heightM - 0.08)
        : arch === 'track_sturm' || wingStyle === 'gt_drift'
          ? Math.max(wingDeckSt.crownY + 0.25, spec.heightM - 0.06)
          : Math.max(wingDeckSt.crownY + 0.17, isMid ? 0.99 : 1.07);
    const wingZ = rearZ - 0.22;
    const wingSpan = rearLipSt.halfW * (wingStyle === 'gt_drift' ? 2.04 : 1.98);
    const mainPlane = buildWingAirfoilGeo(
      wingSpan,
      wingStyle === 'active_curved' ? 0.24 : wingStyle === 'gt_drift' ? 0.30 : 0.28,
      0.030,
      wingStyle === 'active_curved' ? 0.075 : 0.042,
      wingStyle === 'active_curved' ? -0.025 : 0.016
    );
    mainPlane.rotateX(wingStyle === 'gt_drift' ? -0.15 : -0.12);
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
          wingStyle === 'dual_tier' ? 0.20 : wingStyle === 'gt_drift' ? 0.21 : 0.15,
          wingStyle === 'gt_drift' ? 0.34 : 0.31,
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
