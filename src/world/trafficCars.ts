import * as THREE from 'three';
import {
  buildAeroEndplateGeo,
  buildArchedGrilleFrame,
  buildBoomerangLightGeo,
  buildCabinInteriorParts,
  buildCurvedLightBarGeo,
  buildCurvedSplitterGeo,
  buildFlyingButtressGeo,
  buildSwanNeckPylonGeo,
  buildSweptCurveBeam,
  buildTeardropMirrorCap,
  buildWheelArchetypeWithStyle,
  buildWingAirfoilGeo,
  buildYLightSignature,
  extrudeFrontProfile,
  extrudePlanProfile,
  extrudeSideProfile,
  mergeCarParts,
  type WheelStyle,
  type WingStyle,
} from './carSculpting';

export type {WheelStyle, WingStyle};

export type TrafficBodyStyle = 'sedan' | 'suv' | 'supercar' | 'coupe';

export type CarVisualArchetype =
  | 'hyper_pagani'
  | 'hyper_koenigsegg'
  | 'hyper_bugatti'
  | 'hyper_wedge'
  | 'hyper_revuelto'
  | 'super_huracan_sto'
  | 'hyper_valkyrie'
  | 'hyper_t50'
  | 'hyper_ferrari'
  | 'hyper_mclaren'
  | 'hyper_p1'
  | 'super_750s'
  | 'hyper_918'
  | 'hyper_venom'
  | 'super_daytona'
  | 'super_lfa'
  | 'super_corvette'
  | 'super_mc20'
  | 'porsche_gt'
  | 'porsche_cgt'
  | 'porsche_panamera'
  | 'track_ford_gt'
  | 'track_amg_gt'
  | 'track_gt'
  | 'luxury_rolls'
  | 'luxury_maybach'
  | 'luxury_bentley'
  | 'luxury_aston'
  | 'luxury_aurelia'
  | 'luxury_roma'
  | 'luxury_bmw'
  | 'luxury_lexus'
  | 'sedan_sport'
  | 'suv_luxury';

export interface TrafficCarSpec {
  id: string;
  carId?: string;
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
}

export const TRAFFIC_CAR_FLEET: TrafficCarSpec[] = [
  {
    id: 'exec_sedan_silver',
    style: 'sedan',
    archetype: 'sedan_sport',
    wheelStyle: 'luxury_multispoke',
    wingStyle: 'none',
    name: 'Executive Sport Sedan',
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
  },
  {
    id: 'luxury_suv_obsidian',
    style: 'suv',
    archetype: 'suv_luxury',
    wheelStyle: 'luxury_multispoke',
    wingStyle: 'none',
    name: 'Performance Luxury SUV',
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
  },
  {
    id: 'exotic_supercar_rosso',
    style: 'supercar',
    archetype: 'hyper_ferrari',
    wheelStyle: 'forged_y_spoke',
    wingStyle: 'swan_neck',
    cabinShiftZ: -0.14,
    name: 'Mid-Engine Supercar',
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
  },
  {
    id: 'gt_coupe_sapphire',
    style: 'coupe',
    archetype: 'luxury_bmw',
    wheelStyle: 'forged_y_spoke',
    wingStyle: 'ducktail',
    cabinShiftZ: 0.14,
    name: 'Grand Touring Coupe',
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
  },
  {
    id: 'suv_pearl',
    style: 'suv',
    archetype: 'suv_luxury',
    wheelStyle: 'luxury_multispoke',
    wingStyle: 'none',
    name: 'Touring Crossover SUV',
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
  },
  {
    id: 'sedan_emerald',
    style: 'sedan',
    archetype: 'sedan_sport',
    wheelStyle: 'luxury_multispoke',
    wingStyle: 'none',
    name: 'British Touring Saloon',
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
  },
  {
    id: 'supercar_amber',
    style: 'supercar',
    archetype: 'super_huracan_sto',
    wheelStyle: 'forged_y_spoke',
    wingStyle: 'swan_neck',
    cabinShiftZ: -0.16,
    name: 'Track Aero Coupe',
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
  },
  {
    id: 'coupe_graphite',
    style: 'coupe',
    archetype: 'luxury_aston',
    wheelStyle: 'luxury_multispoke',
    wingStyle: 'ducktail',
    cabinShiftZ: 0.16,
    name: 'Stealth Fastback GT',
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
  if (spec.style === 'coupe') return 'luxury_aston';
  return 'hyper_ferrari';
}

function isLamboWedge(arch: CarVisualArchetype): boolean {
  return arch === 'hyper_wedge' || arch === 'hyper_revuelto' || arch === 'super_huracan_sto';
}

function isMcLarenArch(arch: CarVisualArchetype): boolean {
  return arch === 'hyper_mclaren' || arch === 'hyper_p1' || arch === 'super_750s';
}

function isMidEngineBody(spec: TrafficCarSpec, arch: CarVisualArchetype): boolean {
  return (
    spec.style === 'supercar' &&
    arch !== 'track_amg_gt' &&
    arch !== 'super_lfa' &&
    arch !== 'porsche_gt'
  );
}

function resolveWheelStyle(spec: TrafficCarSpec, arch: CarVisualArchetype): WheelStyle {
  if (spec.wheelStyle) return spec.wheelStyle;
  if (arch === 'luxury_rolls' || arch === 'luxury_maybach') return 'luxury_monoblock';
  if (
    arch === 'luxury_bentley' ||
    arch === 'luxury_aston' ||
    arch === 'luxury_roma' ||
    arch === 'luxury_lexus' ||
    arch === 'porsche_panamera' ||
    arch === 'sedan_sport' ||
    arch === 'suv_luxury'
  ) {
    return 'luxury_multispoke';
  }
  if (
    arch === 'hyper_pagani' ||
    arch === 'hyper_koenigsegg' ||
    arch === 'hyper_bugatti' ||
    arch === 'hyper_valkyrie'
  ) {
    return 'aero_turbine';
  }
  return 'forged_y_spoke';
}

function resolveWingStyle(spec: TrafficCarSpec, arch: CarVisualArchetype): WingStyle {
  if (spec.wingStyle) return spec.wingStyle;
  if (!spec.hasWing) {
    return spec.style === 'coupe' || spec.style === 'supercar' ? 'ducktail' : 'none';
  }
  if (arch === 'hyper_koenigsegg') return 'twin_fins';
  if (arch === 'track_amg_gt') return 'dual_tier';
  if (isMcLarenArch(arch) || arch === 'track_ford_gt') return 'active_curved';
  return 'swan_neck';
}

function isPorscheNose(arch: CarVisualArchetype): boolean {
  return (
    arch === 'porsche_gt' ||
    arch === 'porsche_cgt' ||
    arch === 'hyper_918' ||
    arch === 'porsche_panamera'
  );
}

function isLongHoodFrontMid(arch: CarVisualArchetype): boolean {
  return (
    arch === 'track_amg_gt' ||
    arch === 'super_lfa' ||
    arch === 'luxury_aston' ||
    arch === 'luxury_aurelia' ||
    arch === 'luxury_roma' ||
    arch === 'luxury_bmw' ||
    arch === 'luxury_lexus' ||
    arch === 'luxury_bentley'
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
 * - Authentic exotic front fender crests & dipped central hood (supercars/hypercars/Porsche)
 * - Long sculpted front-mid GT hoods vs formal architectural luxury prows
 * - Flared curved wheel-arch fender lips + deep side-door waist tuck (extreme Venturi undercut on Valkyrie)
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
  const isAurelia = arch === 'luxury_aurelia';
  const isMidEngine = isMidEngineBody(spec, arch);
  const isLongGt = isLongHoodFrontMid(arch);
  const isSuv = spec.style === 'suv';
  const isSaloon = spec.style === 'sedan';
  const isRolls = arch === 'luxury_rolls';
  const isMaybach = arch === 'luxury_maybach';
  const isBentley = arch === 'luxury_bentley';
  const isValkyrie = arch === 'hyper_valkyrie';
  const isCullinan = spec.carId === 'rolls_cullinan';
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
    : isRolls
      ? 0.96
      : isMaybach || isBentley
        ? 0.91
        : isSaloon
          ? 0.88
          : isValkyrie
            ? 0.70
            : isMidEngine
              ? 0.76
              : isAurelia
                ? 0.87
                : 0.84;
  const beltBase = Math.max(
    rawBeltBase,
    Math.max(frontWheelCY + frontArchR, rearWheelCY + rearArchR) + (isSuv ? 0.045 : 0.026)
  );
  const noseH = isRolls
    ? 0.81
    : isSuv
      ? (isMaybach ? 0.74 : isBentley ? 0.72 : 0.73)
      : isMaybach
        ? 0.63
        : isBentley
          ? (isSaloon ? 0.60 : 0.585)
          : isSaloon
            ? (arch === 'porsche_panamera' ? 0.45 : 0.55)
            : isValkyrie
              ? 0.34
              : arch === 'hyper_bugatti'
                ? 0.43
                : isPorscheNose(arch)
                  ? 0.39
                  : isMidEngine
                    ? 0.36
                    : isAurelia
                      ? 0.49
                      : 0.48;
  const tailH = isSuv
    ? 1.0
    : isRolls
      ? 0.95
      : isSaloon
        ? 0.90
        : isValkyrie
          ? 0.71
          : isMidEngine
            ? 0.78
            : isAurelia
              ? 0.89
              : 0.84;

  const stations: BodyStation[] = zList.map((z) => {
    const t = (z - frontZ) / spec.lengthM; // 0 = front tip, 1 = rear tip

    const frontRound = smoothstep(0.0, 0.17, t);
    const rearRound = smoothstep(1.0, 0.85, t);
    const noseFactor = isRolls
      ? 0.91 + 0.09 * frontRound
      : isSuv || isSaloon
        ? 0.84 + 0.16 * frontRound
        : isValkyrie
          ? 0.74 + 0.26 * frontRound
          : isAurelia
            ? 0.82 + 0.18 * frontRound
            : 0.79 + 0.21 * frontRound;
    const tailFactor = isRolls ? 0.90 + 0.10 * rearRound : 0.81 + 0.19 * rearRound;

    const dFront = Math.abs(z - spec.frontAxleZ);
    const dRear = Math.abs(z - spec.rearAxleZ);
    const frontFlare =
      Math.exp(-(dFront * dFront) / 0.24) *
      (isValkyrie ? 0.085 : isMidEngine ? 0.044 : isAurelia ? 0.042 : 0.025);
    const rearFlare =
      Math.exp(-(dRear * dRear) / (isAurelia ? 0.30 : 0.24)) *
      (isValkyrie
        ? 0.095
        : isAurelia
          ? 0.092
          : isMidEngine
            ? 0.068
            : isLongGt || isBentley
              ? 0.046
              : 0.028);
    const midWaist =
      Math.exp(-Math.pow((z - (isLongGt ? 0.12 : 0.02)) / 0.78, 2)) *
      (isValkyrie ? -0.155 : isMidEngine ? -0.062 : isAurelia ? -0.048 : isLongGt ? -0.036 : -0.016);

    const wScale = Math.min(noseFactor, tailFactor) + frontFlare + rearFlare + midWaist;
    const stationHalfW = halfW * Math.max(0.73, Math.min(isAurelia ? 1.07 : 1.045, wScale));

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
    } else if (isValkyrie && z > spec.frontAxleZ + frontArchR && z < spec.rearAxleZ - rearArchR) {
      sillY = spec.groundClearanceM + 0.092;
    }
    if (t < 0.05) sillY += (0.05 - t) * (isRolls ? 0.45 : isSuv ? 0.55 : 0.42);
    if (t > 0.92) sillY += (t - 0.92) * 1.32;

    const frontArchTopY = frontWheelCY + frontArchR;
    const rearArchTopY = rearWheelCY + rearArchR;
    let beltY = beltBase;
    let hoodLineY = beltBase;
    let fenderCrestY = 0;
    let fenderArchLift = 0;
    const hoodEndZ = isAurelia
      ? spec.frontAxleZ * 0.14
      : isLongGt
        ? spec.frontAxleZ * 0.36
        : isRolls
          ? spec.frontAxleZ * 0.42
          : isSaloon
            ? spec.frontAxleZ * 0.46
            : isSuv
              ? spec.frontAxleZ * 0.56
              : spec.frontAxleZ * 0.58 + (spec.cabinShiftZ ?? -0.14) * 0.45;
    if (z < hoodEndZ) {
      const hoodT = smoothstep(frontZ, hoodEndZ, z);
      const powExp = isRolls || isMaybach
        ? 0.40
        : isPorscheNose(arch)
          ? 0.52
          : isMidEngine
            ? 0.46
            : isAurelia
              ? 0.36
              : 0.42;
      hoodLineY = noseH + (beltBase - noseH) * Math.pow(hoodT, powExp);
      beltY = hoodLineY;
      if (isPorscheNose(arch)) {
        // Signature raised tubular Porsche front fender barrels flanking a sunken hood
        const dBarrel = z - (spec.frontAxleZ - 0.06);
        fenderCrestY = Math.exp(-(dBarrel * dBarrel) / 0.24) * 0.052;
        beltY += fenderCrestY * 0.85;
      } else if (isMidEngine) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.26) * (isValkyrie ? 0.044 : 0.028);
        beltY += fenderCrestY * 0.72;
      } else if (isAurelia || isLongGt) {
        fenderCrestY = Math.exp(-(dFront * dFront) / 0.32) * (isAurelia ? 0.026 : 0.022);
        beltY += fenderCrestY * 0.70;
      }
    } else if (z > spec.rearAxleZ - 0.34) {
      const rearT = smoothstep(spec.rearAxleZ - 0.34, rearZ, z);
      beltY = beltBase + (tailH - beltBase) * rearT;
      hoodLineY = beltY;
      if (isMidEngine || isBentley || isLongGt) {
        const haunch =
          Math.exp(-(dRear * dRear) / 0.26) * (isAurelia ? 0.052 : isMidEngine ? 0.042 : 0.028);
        beltY += haunch;
        hoodLineY = beltY;
        fenderCrestY = haunch * 0.65;
      }
    }

    // Broad, smooth wheel-arch fender envelope so front fenders never spike into a hump over the axle
    const frontClearFloor =
      frontArchTopY + (isSuv ? 0.040 : isRolls || isMaybach ? 0.034 : 0.024);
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
      if (isPorscheNose(arch)) {
        crownY = hoodLineY + 0.008 + fenderArchLift * 0.20;
      } else if (isMidEngine) {
        crownY = hoodLineY + 0.014 + fenderArchLift * 0.35;
      } else if (isAurelia || isLongGt) {
        const powerDome =
          Math.exp(-Math.pow((z - spec.frontAxleZ * 0.56) / 0.58, 2)) *
          (isAurelia ? 0.022 : 0.020);
        crownY = hoodLineY + 0.022 + fenderArchLift * 0.45 + powerDome;
      } else {
        crownY = beltY + 0.024;
      }
    } else {
      crownY = beltY + (isRolls ? 0.024 : isAurelia ? 0.036 : isLongGt ? 0.034 : isMidEngine ? 0.014 : 0.024);
      if (t > 0.945) {
        beltY -= (t - 0.945) * (isCullinan ? 1.45 : 1.15);
        crownY -= (t - 0.945) * (isCullinan ? 1.40 : 1.05);
      }
    }

    const cornerPullZ =
      t < 0.12
        ? (1 - t / 0.12) *
          (isRolls
            ? 0.032
            : isSuv
              ? 0.068
              : isPorscheNose(arch)
                ? 0.124
                : isAurelia
                  ? 0.105
                  : 0.112)
        : t > 0.89
          ? -((t - 0.89) / 0.11) * (isRolls ? 0.026 : 0.08)
          : 0;

    const frontNoseTip = smoothstep(0.11, 0.0, t);
    const noseUnderRake = frontNoseTip * (isRolls || isMaybach ? 0.008 : 0.024);
    const noseUpperRake =
      frontNoseTip *
      (isRolls || isMaybach
        ? 0.016
        : isSuv
          ? 0.036
          : isMidEngine || isPorscheNose(arch)
            ? 0.086
            : isAurelia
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
      const minNext = stations[i - 1].beltY - (isPorscheNose(arch) ? 0.003 : 0.001);
      if (st.beltY < minNext) {
        const delta = minNext - st.beltY;
        st.beltY = minNext;
        st.crownY = Math.max(st.crownY, st.crownY + delta * 0.65);
      }
    }
  }

  const isPorsche = isPorscheNose(arch);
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

    const fenderSeamFrac = isPorsche ? 0.68 : 0.72;
    const fenderSeamY =
      st.beltY + (isPorsche ? 0.022 + st.fenderCrestY * 0.55 : 0.012 + st.fenderCrestY * 0.25);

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
    [0, (fSt.sillY + fSt.beltY) * 0.46, fSt.z + (isRolls || isMaybach ? 0.008 : 0.014)],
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
  const isAurelia = arch === 'luxury_aurelia';
  const isRolls = arch === 'luxury_rolls';
  const isMaybach = arch === 'luxury_maybach';
  const isPanamera = arch === 'porsche_panamera';
  const is911 = arch === 'porsche_gt';
  const isTarga = arch === 'porsche_cgt' || arch === 'hyper_918';
  const isValkyrie = arch === 'hyper_valkyrie';
  const isLongGt = isLongHoodFrontMid(arch);

  const shiftZ = spec.cabinShiftZ ?? (isAurelia ? 0.30 : isLongGt ? 0.16 : isMid ? -0.14 : 0);

  // Proportional longitudinal glasshouse anchors (-Z front, +Z rear) scaled to real wheelbase/overhangs
  let wsBotZ: number;
  let wsTopZ: number;
  let roofRearZ: number;
  let rearBotZ: number;

  if (isAurelia) {
    wsBotZ = -0.58 + shiftZ;
    wsTopZ = 0.04 + shiftZ;
    roofRearZ = 0.72 + shiftZ;
    rearBotZ = 1.66 + shiftZ;
  } else if (isSuv) {
    wsBotZ = spec.frontAxleZ * 0.56 + shiftZ * 0.25;
    wsTopZ = spec.frontAxleZ * 0.22 + shiftZ * 0.25;
    roofRearZ =
      isRolls
        ? rearZ - 0.50
        : arch === 'luxury_bentley'
          ? rearZ - 0.68
          : rearZ - 0.56;
    rearBotZ = rearZ - 0.14;
  } else if (isSaloon) {
    wsBotZ = spec.frontAxleZ * 0.43 + shiftZ * 0.35;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ * 0.35;
    if (isPanamera) {
      roofRearZ = spec.rearAxleZ * 0.68;
      rearBotZ = rearZ - 0.32;
    } else {
      const isGhost = spec.carId === 'rolls_ghost';
      roofRearZ = spec.rearAxleZ * (isRolls ? (isGhost ? 0.76 : 0.84) : 0.74);
      rearBotZ = Math.min(rearZ - 0.42, spec.rearAxleZ + (isRolls ? (isGhost ? 0.28 : 0.31) : 0.30));
    }
  } else if (is911) {
    wsBotZ = spec.frontAxleZ * 0.52 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ;
    roofRearZ = spec.rearAxleZ * 0.48 + shiftZ;
    rearBotZ = rearZ - 0.36;
  } else if (isMid) {
    wsBotZ = spec.frontAxleZ * 0.58 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.14 + shiftZ;
    roofRearZ =
      (isValkyrie ? 0.28 : isTarga ? 0.34 : spec.rearAxleZ * 0.36) + shiftZ;
    rearBotZ = Math.min(rearZ - 0.26, (isValkyrie ? 0.92 : spec.rearAxleZ * 0.88) + shiftZ);
  } else {
    wsBotZ = spec.frontAxleZ * 0.48 + shiftZ;
    wsTopZ = spec.frontAxleZ * 0.10 + shiftZ;
    roofRearZ = spec.rearAxleZ * 0.48 + shiftZ;
    rearBotZ = Math.min(rearZ - 0.26, spec.rearAxleZ + 0.18 + shiftZ * 0.4);
  }

  const baseY = isSuv
    ? 1.00
    : isRolls
      ? 0.95
      : isSaloon
        ? 0.88
        : isValkyrie
          ? 0.68
          : isMid
            ? 0.74
            : isAurelia
              ? 0.87
              : 0.83;
  const roofY = spec.heightM;

  // Tumblehome widths
  const beltW = halfW * (isValkyrie ? 0.62 : isMid ? 0.78 : isRolls ? 0.85 : isAurelia ? 0.82 : 0.83);
  const roofW = halfW * (isValkyrie ? 0.44 : isMid ? 0.56 : isSuv ? 0.70 : isRolls ? 0.72 : isAurelia ? 0.62 : 0.64);

  // 6-station curved glasshouse shell (windshield bow, header, mid-roof dome, rear header, fastback mid, base)
  const wsMidZ = (wsBotZ + wsTopZ) * 0.5 - 0.04;
  const wsMidY = baseY + (roofY - baseY) * 0.56;
  const roofMidZ = (wsTopZ + roofRearZ) * 0.5;
  const backMidZ = (roofRearZ + rearBotZ) * 0.5 + 0.025;
  const backMidY =
    is911 || isPanamera || isAurelia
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
      y: baseY + (isMid ? 0.018 : isAurelia ? 0.016 : 0.006),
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
      (arch === 'hyper_pagani' ||
        arch === 'hyper_revuelto' ||
        arch === 'luxury_roma' ||
        arch === 'track_amg_gt' ||
        arch === 'super_corvette') &&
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
  if (isTarga || arch === 'super_daytona') {
    trimFrameParts.push(fullRoofGeo); // Exposed carbon targa roof insert
  } else {
    paintedRoofParts.push(fullRoofGeo);
  }

  // Roof ram-air induction scoop (P1, T.50, Koenigsegg, Venom F5, Huracan STO + STO dorsal fin)
  if (
    arch === 'hyper_t50' ||
    arch === 'hyper_p1' ||
    arch === 'hyper_mclaren' ||
    arch === 'hyper_koenigsegg' ||
    arch === 'hyper_venom' ||
    arch === 'super_huracan_sto'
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

    if (arch === 'super_huracan_sto') {
      const fin = new THREE.Shape();
      fin.moveTo(0, 0);
      fin.lineTo(0.86, 0);
      fin.lineTo(0.82, 0.085);
      fin.lineTo(0.08, 0.145);
      fin.closePath();
      const dorsalFin = extrudeSideProfile(fin, 0.022, 0.004, 6);
      dorsalFin.translate(0, baseY + 0.12, roofRearZ - 0.08);
      paintedRoofParts.push(dorsalFin);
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
  const isBlackedVisor = arch === 'hyper_koenigsegg' || arch === 'super_daytona' || arch === 'hyper_t50';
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
    arch === 'track_ford_gt' ||
    arch === 'hyper_ferrari' ||
    arch === 'hyper_revuelto' ||
    arch === 'hyper_wedge'
  ) {
    for (const side of [-1, 1]) {
      const bStart = new THREE.Vector3(side * (roofW * 0.88), roofY - 0.015, roofRearZ - 0.04);
      const bEnd = new THREE.Vector3(side * (halfW * 0.88), baseY + 0.03, rearBotZ + 0.16);
      paintedRoofParts.push(buildFlyingButtressGeo(bStart, bEnd, 0.048, 0.046));
    }
  } else if (isTarga) {
    // Carrera GT & 918 Spyder twin aerodynamic speedster nacelles behind headrests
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
      const isGhost = spec.carId === 'rolls_ghost';
      const pillarThick = isRolls ? (isGhost ? 0.036 : 0.044) : isMid ? 0.036 : isAurelia ? 0.034 : 0.030;
      paintedRoofParts.push(buildSweptCurveBeam(cPts, pillarThick, 1.0, isRolls ? 1.25 : isAurelia ? 1.35 : 1.20, 12, 8));

      // Formal Rolls-Royce saloon coachbuilt privacy C-pillar sail panel
      if (isRolls && isSaloon) {
        const sailFwd = isGhost ? 0.22 : 0.34;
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
    if (isMaybach) chromeFrameParts.push(bPillar);
    else trimFrameParts.push(bPillar);

    // Beltline trim strip along door window sill
    const sillPts = [
      new THREE.Vector3(side * (beltW * 0.93), baseY - 0.012, wsBotZ + 0.06),
      new THREE.Vector3(side * (beltW * 0.94), baseY - 0.008, (wsBotZ + rearBotZ) * 0.5),
      new THREE.Vector3(side * (beltW * 0.87), baseY + 0.004, rearBotZ - 0.06),
    ];
    const sillTrim = buildSweptCurveBeam(sillPts, isAurelia ? 0.010 : 0.012, 1.05, 1.0, 12, 6);
    if (isAurelia) {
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
    } else if (isRolls || isMaybach || arch === 'luxury_bentley') {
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
          arch === 'porsche_panamera' ||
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
  const isAurelia = arch === 'luxury_aurelia';
  const bodyParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const forgedCarbonParts: THREE.BufferGeometry[] = [];
  const brushedAlumParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const leftSigParts: THREE.BufferGeometry[] = [];
  const rightSigParts: THREE.BufferGeometry[] = [];

  const targetForgedCarbon = splitAccents && isAurelia ? forgedCarbonParts : trimParts;
  const targetBrushedAlum = splitAccents && isAurelia ? brushedAlumParts : chromeParts;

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
  const isLambo = isLamboWedge(arch);
  const isMcLaren = isMcLarenArch(arch);
  const isSuv = spec.style === 'suv';
  const isRolls = arch === 'luxury_rolls';
  const isRollsGhost = carId === 'rolls_ghost';
  const isMaybach = arch === 'luxury_maybach';
  const isMaybachS = carId === 'maybach_s680';
  const isMaybachGls = carId === 'maybach_gls600';
  const isBentley = arch === 'luxury_bentley';
  const isBentleyConti = carId === 'bentley_continental';
  const isLongGt = isLongHoodFrontMid(arch);

  // 3. Teardrop Aerodynamic Wing Mirrors on Swept Stalks
  const mirrorZ =
    arch === 'hyper_pagani'
      ? Math.max(frontZ + 0.58, spec.frontAxleZ * 0.78) // Pagani front-fender mounted stalk mirrors
      : isMid
        ? Math.min(-0.48, spec.frontAxleZ * 0.42)
        : isLongGt
          ? spec.frontAxleZ * 0.26
          : spec.style === 'sedan' || isSuv
            ? spec.frontAxleZ * 0.40
            : -0.56;
  const mirrorSt = sampleBodyStation(mirrorZ);
  const mirrorX = mirrorSt.halfW * 0.94 + (arch === 'hyper_pagani' ? 0.11 : 0.092);
  const mirrorY =
    arch === 'hyper_pagani'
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
  const handleY = isSuv ? 0.94 : isMid ? 0.65 : isAurelia ? 0.785 : isRolls ? 0.85 : 0.78;
  const handleZ = isAurelia ? 0.34 : isLongGt ? 0.16 : isMid ? -0.05 : -0.04;
  const handleSt = sampleBodyStation(handleZ);
  for (const side of [-1, 1]) {
    if (isAurelia) {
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

    // Front fender aerodynamic wheel-arch extractor louvers on supercars & hypercars
    if (spec.style === 'supercar' || arch === 'track_amg_gt' || arch === 'luxury_aston') {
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

    // Rolls-Royce & Maybach chrome lower sill strip + Aston/AMG side fender strake
    if (isRolls || isMaybach) {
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
    } else if (arch === 'luxury_aston' || arch === 'track_amg_gt') {
      const strakeZ = spec.frontAxleZ + 0.56;
      const strakeSt = sampleBodyStation(strakeZ);
      const strake = new THREE.BoxGeometry(0.022, 0.018, 0.34);
      strake.translate(side * (strakeSt.halfW * 0.97), strakeSt.beltY - 0.14, strakeZ);
      chromeParts.push(strake);
    }
  }

  // 5. Sculpted Rocker Skirts, Bugatti C-Line, Corvette Boomerang & Mid/Rear-Engine Intakes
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

    if (arch === 'hyper_bugatti') {
      // Bugatti Tourbillon sweeping chrome/carbon C-line framing side cockpit
      const cPts = [
        new THREE.Vector3(side * (midSt.halfW * 0.88), spec.heightM - 0.05, -0.10),
        new THREE.Vector3(side * (midSt.halfW * 0.96), spec.heightM - 0.16, 0.48),
        new THREE.Vector3(
          side * (midSt.halfW * 0.98),
          (spec.heightM + spec.groundClearanceM) * 0.5,
          0.62
        ),
        new THREE.Vector3(side * (midSt.halfW * 0.94), spec.groundClearanceM + 0.16, 0.36),
        new THREE.Vector3(side * (midSt.halfW * 0.90), spec.groundClearanceM + 0.08, -0.35),
      ];
      chromeParts.push(buildSweptCurveBeam(cPts, 0.018, 1.1, 1.0, 18, 8));
    } else if (arch === 'super_corvette') {
      // Corvette C8 Z06 sculpted side boomerang intake blade
      const boom = new THREE.Shape();
      boom.moveTo(-0.22, -0.14);
      boom.lineTo(0.14, 0.16);
      boom.lineTo(0.20, 0.10);
      boom.lineTo(-0.08, -0.18);
      boom.closePath();
      const blade = extrudeSideProfile(boom, 0.045, 0.005, 6);
      blade.translate(side * (midSt.halfW * 0.96), 0.54, 0.42);
      trimParts.push(blade);
    } else if (arch === 'porsche_gt') {
      // 911 GT3 RS: clean smooth doors + rear-quarter fender air intake ducts ahead of rear wheels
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
    } else if (arch === 'super_lfa') {
      // Lexus LFA iconic upper rear-fender C-pillar intake scoops
      const cIntakeZ = spec.rearAxleZ - 0.44;
      const cSt = sampleBodyStation(cIntakeZ);
      const cIntake = new THREE.BoxGeometry(0.052, 0.085, 0.24);
      cIntake.rotateY(side * -0.12);
      cIntake.translate(side * (cSt.halfW * 0.89), cSt.beltY + 0.03, cIntakeZ);
      trimParts.push(cIntake);
    } else if (arch === 'super_huracan_sto') {
      // Huracán STO signature rear-fender Cofango intake scoops ahead of rear haunches
      const qZ = spec.rearAxleZ - 0.52;
      const qSt = sampleBodyStation(qZ);
      const qIntake = new THREE.BoxGeometry(0.056, 0.14, 0.26);
      qIntake.rotateY(side * -0.08);
      qIntake.translate(side * (qSt.halfW * 0.93), 0.64, qZ);
      trimParts.push(qIntake);
    } else if (isMcLaren) {
      // Deep sculpted dihedral door air channel + upper rear quarter intake on 750S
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

      if (arch === 'super_750s') {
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

  // 6. Curved Front Aero Splitter, Canards & Brand-Signature Grilles
  const frontLipSt = sampleBodyStation(frontZ + 0.08);
  const splitterHalfW = frontLipSt.halfW * (isAurelia ? 0.92 : isMid || isLongGt ? 0.95 : 0.89);
  if (!isSuv && !isRolls) {
    const splitter = buildCurvedSplitterGeo(
      splitterHalfW,
      isAurelia ? 0.24 : 0.21,
      0.026,
      isAurelia ? 0.064 : isMid ? 0.072 : 0.054
    );
    splitter.translate(0, spec.groundClearanceM + 0.004, frontZ + (isAurelia ? 0.058 : 0.050));
    targetForgedCarbon.push(splitter);
  }

  if (isMid || arch === 'track_amg_gt' || arch === 'track_gt' || arch === 'porsche_gt' || isAurelia) {
    for (const side of [-1, 1]) {
      const fin = buildAeroEndplateGeo(isAurelia ? 0.068 : 0.072, 0.19, 0.016);
      fin.translate(
        side * (splitterHalfW * 0.97),
        spec.groundClearanceM + 0.032,
        frontZ + (isAurelia ? 0.145 : 0.135)
      );
      targetForgedCarbon.push(fin);
    }
  }

  // Hood vents & NACA nostrils on track supercars & hypercars
  if (
    arch === 'porsche_gt' ||
    arch === 'hyper_ferrari' ||
    arch === 'hyper_pagani' ||
    isLambo ||
    arch === 'hyper_p1' ||
    arch === 'track_amg_gt' ||
    arch === 'luxury_aston'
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

      // GT3 RS front fender arch top louvers above front wheels
      if (arch === 'porsche_gt') {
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
  const isPorsche = isPorscheNose(arch);
  const sampleUpperFrontSurface = (zOffset: number, uFrac: number) => {
    const zSample = frontZ + zOffset;
    const st = sampleBodyStation(zSample);
    const stBack = sampleBodyStation(zSample + 0.08);
    const evalSurf = (s: BodyStation) => {
      const seamU = isPorsche ? 0.68 : 0.72;
      const seamY =
        s.beltY + (isPorsche ? 0.022 + s.fenderCrestY * 0.55 : 0.012 + s.fenderCrestY * 0.25);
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
    const slopeRad = Math.max(0.08, Math.min(0.85, Math.atan2(p1.y - p0.y, Math.max(0.02, p1.z - p0.z))));
    return {
      xAbs: st.halfW * uFrac,
      y: p0.y,
      z: p0.z,
      slopeRad,
    };
  };

  const grilleY = isRolls
    ? (isSuv ? 0.55 : 0.52)
    : isSuv
      ? 0.52
      : isMaybach
        ? 0.43
        : isBentley
          ? (spec.style === 'sedan' ? 0.42 : 0.36)
          : isAurelia
            ? spec.groundClearanceM + 0.215
            : arch === 'hyper_bugatti'
              ? 0.31
              : isMid
                ? 0.235
                : arch === 'luxury_bmw'
                  ? 0.39
                  : 0.34;

  if (arch === 'hyper_bugatti') {
    // Bugatti Tourbillon iconic proud horseshoe grille + swept wing air curtains + central hood spine
    const {frame, backing} = buildArchedGrilleFrame(0.42, 0.26, 'horseshoe', 0.068);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.45);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.45);
    frame.translate(0, grilleY, frontZ - 0.016);
    backing.translate(0, grilleY, frontZ - 0.016);
    chromeParts.push(frame);
    trimParts.push(backing);

    // Subtle dark horseshoe mesh bars + EB nose crest at upper arch
    for (const dy of [-0.055, 0, 0.055]) {
      const meshBar = new THREE.BoxGeometry(0.28, 0.010, 0.044);
      meshBar.translate(0, grilleY + dy, frontZ - 0.028);
      trimParts.push(meshBar);
    }
    const ebCrest = new THREE.CylinderGeometry(0.026, 0.026, 0.018, 14);
    ebCrest.rotateX(Math.PI / 2);
    ebCrest.scale(1.4, 0.85, 1.0);
    ebCrest.translate(0, grilleY + 0.112, frontZ - 0.044);
    chromeParts.push(ebCrest);

    // Signature Tourbillon central hood ridge flowing from top of horseshoe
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
  } else if (isRolls || isMaybach) {
    const gw = isRolls ? 0.68 : 0.72;
    const gh = isRolls ? (isSuv ? 0.44 : 0.42) : (isSuv ? 0.30 : 0.28);
    const {frame, backing} = buildArchedGrilleFrame(gw, gh, 'pantheon', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.5);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.5);
    frame.translate(0, grilleY, frontZ - 0.015);
    backing.translate(0, grilleY, frontZ - 0.015);
    chromeParts.push(frame);
    trimParts.push(backing);

    const slatCount = isMaybach ? 15 : 13;
    for (let s = 0; s < slatCount; s++) {
      const sx = -gw * 0.42 + (s / (slatCount - 1)) * (gw * 0.84);
      const slat = new THREE.CylinderGeometry(0.0075, 0.0075, gh * 0.86, 6);
      slat.translate(sx, grilleY, frontZ - 0.034);
      chromeParts.push(slat);
    }

    const lowerDam = new THREE.BoxGeometry(frontLipSt.halfW * 1.38, 0.072, 0.056);
    curveFrontGeometry(lowerDam, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerDam.translate(0, fNose.sillY + 0.052, frontZ - 0.006);
    trimParts.push(lowerDam);

    const lowerBar = new THREE.BoxGeometry(frontLipSt.halfW * (isMaybach ? 1.44 : 1.24), 0.016, 0.052);
    curveFrontGeometry(lowerBar, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerBar.translate(0, fNose.sillY + (isMaybach ? 0.068 : 0.028), frontZ - 0.020);
    chromeParts.push(lowerBar);

    if (isMaybach) {
      const headerStrip = new THREE.BoxGeometry(gw * 0.86, 0.024, 0.044);
      headerStrip.translate(0, grilleY + gh * 0.46, frontZ - 0.024);
      chromeParts.push(headerStrip);

      if (isMaybachGls) {
        // GLS 600 perforated chrome lower SUV skid guard valance
        const skidBar = new THREE.BoxGeometry(frontLipSt.halfW * 1.48, 0.048, 0.046);
        curveFrontGeometry(skidBar, fNose.halfW, fNose.cornerPullZ * 0.65);
        skidBar.translate(0, fNose.sillY + 0.024, frontZ - 0.014);
        chromeParts.push(skidBar);
      }

      const starStem = new THREE.CylinderGeometry(0.005, 0.007, 0.020, 8);
      starStem.translate(0, fNose.crownY + 0.012, frontZ + 0.036);
      chromeParts.push(starStem);

      const starRing = new THREE.TorusGeometry(0.023, 0.0038, 6, 18);
      starRing.translate(0, fNose.crownY + 0.038, frontZ + 0.036);
      chromeParts.push(starRing);
    }

    if (isRolls) {
      if (isRollsGhost) {
        // Ghost illuminated Pantheon upper grille glow bar
        const illumStrip = new THREE.BoxGeometry(gw * 0.78, 0.010, 0.028);
        illumStrip.translate(0, grilleY + gh * 0.38, frontZ - 0.036);
        headParts.push(illumStrip);
      }

      const plinth = new THREE.CylinderGeometry(0.026, 0.032, 0.022, 12);
      plinth.translate(0, fNose.crownY + 0.012, frontZ + 0.012);
      chromeParts.push(plinth);

      const mascot = new THREE.Shape();
      mascot.moveTo(-0.010, 0);
      mascot.lineTo(0.010, 0);
      mascot.lineTo(0.044, 0.060);
      mascot.lineTo(0.018, 0.068);
      mascot.lineTo(0, 0.048);
      mascot.lineTo(-0.016, 0.078);
      mascot.lineTo(-0.030, 0.052);
      mascot.closePath();
      const spirit = extrudeSideProfile(mascot, 0.018, 0.002, 6);
      spirit.translate(0, fNose.crownY + 0.022, frontZ + 0.012);
      chromeParts.push(spirit);
    }
  } else if (isBentley) {
    const gh = isSuv ? 0.28 : 0.23;
    const {frame, backing} = buildArchedGrilleFrame(0.66, gh, 'bentley', 0.062);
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

    const emblemBase = new THREE.CylinderGeometry(0.022, 0.016, 0.012, 12);
    emblemBase.rotateX(Math.PI / 2 - 0.52);
    emblemBase.translate(0, fNose.crownY + 0.006, frontZ + 0.064);
    chromeParts.push(emblemBase);

    const wingEmblem = new THREE.BoxGeometry(0.076, 0.014, 0.012);
    wingEmblem.translate(0, fNose.crownY + 0.014, frontZ + 0.062);
    chromeParts.push(wingEmblem);
  } else if (arch === 'luxury_aurelia') {
    // Wide sculpted forged-carbon GT front grille sitting proudly ahead of the recessed frontCap
    const gw = frontLipSt.halfW * 1.18;
    const gh = 0.195;
    const {frame, backing} = buildArchedGrilleFrame(gw, gh, 'aston', 0.074);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.62);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.62);
    frame.translate(0, grilleY, frontZ - 0.018);
    backing.translate(0, grilleY, frontZ - 0.018);
    targetForgedCarbon.push(frame);
    trimParts.push(backing);

    // Subtle dark recessed louver mesh + forged-carbon lower cross vane inside the mouth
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

    // Sculpted flanking brake-cooling cheek air curtains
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
  } else if (arch === 'luxury_aston') {
    const gw = frontLipSt.halfW * 1.18;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.21, 'aston', 0.064);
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
  } else if (arch === 'luxury_roma') {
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
  } else if (arch === 'luxury_bmw') {
    // Twin side-by-side forward-facing BMW kidney grilles with vertical M double-slats + tri M apron
    for (const side of [-1, 1]) {
      const kx = side * 0.185;
      const ky = grilleY + 0.012;
      const kz = frontZ - 0.016;
      const {frame, backing} = buildArchedGrilleFrame(0.30, 0.195, 'kidney', 0.060);
      if (side < 0) {
        frame.rotateY(Math.PI);
        backing.rotateY(Math.PI);
        backing.translate(0, 0, 0.060 * 0.24);
      }
      frame.translate(kx, ky, kz);
      backing.translate(kx, ky, kz);
      trimParts.push(frame, backing);

      for (const sx of [-0.075, -0.025, 0.025, 0.075]) {
        const slat = new THREE.BoxGeometry(0.012, 0.148, 0.042);
        slat.translate(kx + sx, ky, kz - 0.020);
        trimParts.push(slat);
      }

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
  } else if (arch === 'luxury_lexus') {
    const gw = frontLipSt.halfW * 1.02;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.27, 'spindle', 0.062);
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
  } else if (arch === 'track_amg_gt') {
    const gw = frontLipSt.halfW * 1.18;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.21, 'panamericana', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.60);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.60);
    frame.translate(0, grilleY - 0.01, frontZ - 0.014);
    backing.translate(0, grilleY - 0.01, frontZ - 0.014);
    trimParts.push(frame, backing);

    for (let s = -6; s <= 6; s++) {
      const sx = s * 0.062;
      const slat = new THREE.CylinderGeometry(0.007, 0.007, 0.165, 6);
      const u = Math.min(1, Math.abs(sx) / Math.max(0.25, fNose.halfW));
      slat.translate(sx, grilleY - 0.01, frontZ - 0.030 + u * u * fNose.cornerPullZ * 0.60);
      chromeParts.push(slat);
    }
  } else if (arch === 'hyper_pagani') {
    const gw = frontLipSt.halfW * 1.16;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.145, 'panamericana', 0.062);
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
  } else if (arch === 'super_mc20') {
    const gw = frontLipSt.halfW * 1.12;
    const {frame, backing} = buildArchedGrilleFrame(gw, 0.145, 'aston', 0.062);
    curveFrontGeometry(frame, fNose.halfW, fNose.cornerPullZ * 0.60);
    curveFrontGeometry(backing, fNose.halfW, fNose.cornerPullZ * 0.60);
    frame.translate(0, grilleY, frontZ - 0.014);
    backing.translate(0, grilleY, frontZ - 0.014);
    trimParts.push(frame, backing);

    const tridentSpine = new THREE.BoxGeometry(0.022, 0.105, 0.050);
    tridentSpine.translate(0, grilleY, frontZ - 0.030);
    chromeParts.push(tridentSpine);
  } else if (arch === 'super_lfa') {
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
  } else if (arch === 'super_daytona') {
    const lowerMouth = new THREE.BoxGeometry(frontLipSt.halfW * 1.36, 0.125, 0.066);
    curveFrontGeometry(lowerMouth, fNose.halfW, fNose.cornerPullZ * 0.65);
    lowerMouth.translate(0, grilleY - 0.005, frontZ - 0.016);
    trimParts.push(lowerMouth);

    const blade = new THREE.BoxGeometry(frontLipSt.halfW * 1.42, 0.014, 0.056);
    curveFrontGeometry(blade, fNose.halfW, fNose.cornerPullZ * 0.65);
    blade.translate(0, grilleY - 0.005, frontZ + 0.008);
    bodyParts.push(blade);
  } else if (isPorscheNose(arch)) {
    // Low-slung 3-duct Porsche front apron (center radiator + flanking brake cooling ducts)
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

      if (arch === 'porsche_panamera') {
        const drlStrip = new THREE.BoxGeometry(frontLipSt.halfW * 0.32, 0.011, 0.050);
        drlStrip.rotateY(side * -0.26);
        drlStrip.translate(ix, ductY + 0.016, iz - 0.014);
        headParts.push(drlStrip);
      }
    }
  } else if (isLambo || arch === 'super_corvette') {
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

    if (arch === 'hyper_ferrari' || arch === 'hyper_valkyrie' || isMcLaren) {
      const nosePylon = new THREE.BoxGeometry(0.09, 0.125, 0.060);
      nosePylon.translate(0, grilleY + 0.01, frontZ + 0.006);
      bodyParts.push(nosePylon);
    }
    if (isSuv || arch === 'sedan_sport') {
      const {frame, backing} = buildArchedGrilleFrame(frontLipSt.halfW * 0.96, 0.19, 'bentley', 0.060);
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
    if (isPorscheNose(arch)) {
      const s = sampleUpperFrontSurface(0.24, 0.66);
      const podPose = {
        x: side * s.xAbs,
        y: s.y - 0.002,
        z: s.z,
        rx: -(Math.PI / 2 - Math.min(0.84, s.slopeRad + 0.34)),
        ry: side * -0.14,
      };

      const bezel = new THREE.CylinderGeometry(0.088, 0.096, 0.044, 20);
      bezel.scale(0.92, 1.0, 1.24);
      addPodPart(bezel, trimParts, 0, 0, 0, podPose);

      const chromeBowl = new THREE.TorusGeometry(0.072, 0.009, 8, 20);
      chromeBowl.rotateX(Math.PI / 2);
      chromeBowl.scale(0.92, 1.0, 1.22);
      addPodPart(chromeBowl, chromeParts, 0, 0.023, 0, podPose);

      const mainLens = new THREE.CylinderGeometry(0.033, 0.033, 0.026, 14);
      addPodPart(mainLens, headParts, 0, 0.024, 0, podPose);

      for (const [dx, dz] of [[-0.033, -0.035], [0.033, -0.035], [-0.033, 0.035], [0.033, 0.035]]) {
        const dot = new THREE.CylinderGeometry(0.010, 0.010, 0.024, 8);
        addPodPart(dot, headParts, dx, 0.026, dz, podPose);
      }
    } else if (isRolls) {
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
    } else if (isBentley) {
      const pose = surfPose(side, 0.11, 0.59, 0.24, -0.014, 0.03, 0.68);
      if (isBentleyConti) {
        // 2025 Continental GT Speed 4th-gen: single large oval cut-crystal headlamp bisected by an LED brow blade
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
    } else if (arch === 'hyper_bugatti') {
      // Bugatti Tourbillon slim quad-LED horizontal bar headlamp perched cleanly above wing intakes
      const pose = surfPose(side, 0.13, 0.66, 0.25, 0.006, 0.05, 0.85);
      const housing = new THREE.BoxGeometry(0.25, 0.044, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.072, -0.024, 0.024, 0.072]) {
        const microLed = new THREE.BoxGeometry(0.032, 0.014, 0.036);
        addPodPart(microLed, headParts, lx, 0.004, -0.022, pose);
      }
      const drlBar = new THREE.BoxGeometry(0.22, 0.009, 0.034);
      addPodPart(drlBar, headParts, 0, -0.013, -0.024, pose);
    } else if (isLambo) {
      // Lamborghini Y-shaped DRL seated on sloped angular wedge prow (Revuelto flanking DRLs / Huracan Y-slit)
      const pose = surfPose(side, 0.14, 0.64, 0.26, 0.008, 0.05, 0.88);
      const pod = new THREE.BoxGeometry(0.24, 0.074, 0.060);
      addPodPart(pod, trimParts, 0, 0, 0.004, pose);

      const yLed = buildYLightSignature(arch === 'super_huracan_sto' ? 0.135 : 0.150, 0.034);
      if (side < 0) yLed.rotateY(Math.PI);
      addPodPart(yLed, headParts, 0, 0, -0.024, pose);
    } else if (isMcLaren) {
      // McLaren eye-socket crescent boomerang LED blade sculpted into front fender slope
      const pose = surfPose(side, 0.15, 0.64, 0.27, 0.010, 0.06, 0.92);
      const socket = new THREE.BoxGeometry(0.25, 0.095, 0.066);
      addPodPart(socket, trimParts, 0, -0.002, 0.004, pose);

      const blade = buildBoomerangLightGeo(0.21, 0.094, 0.020, 0.036);
      if (side < 0) blade.rotateY(Math.PI);
      addPodPart(blade, headParts, 0, 0.002, -0.024, pose);
    } else if (arch === 'hyper_pagani') {
      // Pagani Utopia twin round headlights seated flush in smoked carbon pod on fender ramp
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
    } else if (arch === 'luxury_bmw') {
      // Swept BMW M8 twin-L Laserlight housing flanking the kidney grilles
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
    } else if (arch === 'luxury_roma') {
      // Ferrari Roma clean horizontal LED light blade slicing through swept dark housing
      const pose = surfPose(side, 0.09, 0.66, 0.25, -0.008, 0.05, 0.65);
      const housing = new THREE.BoxGeometry(0.28, 0.058, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      const midBlade = new THREE.BoxGeometry(0.27, 0.014, 0.038);
      addPodPart(midBlade, headParts, 0, 0, -0.022, pose);

      const proj = new THREE.CylinderGeometry(0.015, 0.015, 0.034, 12);
      proj.rotateX(Math.PI / 2);
      addPodPart(proj, headParts, -side * 0.05, 0.012, -0.020, pose);
    } else if (arch === 'super_daytona') {
      // Ferrari Daytona SP3 slotted retracting eyelid + crisp horizontal LED blade on sloped fender
      const pose = surfPose(side, 0.16, 0.64, 0.24, 0.010, 0.04, 0.90);
      const eyelid = new THREE.BoxGeometry(0.27, 0.046, 0.060);
      addPodPart(eyelid, trimParts, 0, 0.012, 0.004, pose);

      const ledStrip = new THREE.BoxGeometry(0.26, 0.016, 0.044);
      addPodPart(ledStrip, headParts, 0, -0.012, -0.022, pose);
    } else if (arch === 'luxury_lexus') {
      // Lexus LC 500 triple-LED stacked housing + iconic L-checkmark DRL
      const pose = surfPose(side, 0.09, 0.66, 0.24, -0.006, 0.05, 0.72);
      const housing = new THREE.BoxGeometry(0.24, 0.072, 0.060);
      addPodPart(housing, trimParts, 0, 0, 0.004, pose);

      for (const lx of [-0.048, 0, 0.048]) {
        const triLed = new THREE.BoxGeometry(0.024, 0.018, 0.034);
        addPodPart(triLed, headParts, lx, 0.010, -0.022, pose);
      }
      const checkDrl = new THREE.BoxGeometry(0.22, 0.012, 0.034);
      addPodPart(checkDrl, headParts, 0, -0.020, -0.024, pose);
    } else if (isAurelia) {
      // Aurelia V12 GT swept razor-sharp LED DRL blades + twin micro-projectors flush on front fender corner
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
  const diffW = rearLipSt.halfW * (isAurelia ? 1.72 : 1.68);
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-diffW * 0.5, -0.14);
  diffuserShape.lineTo(diffW * 0.5, -0.14);
  diffuserShape.lineTo(diffW * 0.46, 0.12);
  diffuserShape.lineTo(-diffW * 0.46, 0.12);
  diffuserShape.closePath();
  const diffuser = extrudePlanProfile(diffuserShape, isAurelia ? 0.145 : 0.13, 0.008, 8);
  diffuser.translate(0, spec.groundClearanceM + 0.068, rearZ - 0.075);
  targetForgedCarbon.push(diffuser);

  const finCount = isMid || isAurelia ? 6 : 4;
  for (let fi = 0; fi < finCount; fi++) {
    const fx = -diffW * 0.36 + (fi / (finCount - 1)) * (diffW * 0.72);
    const fin = buildAeroEndplateGeo(isAurelia ? 0.135 : 0.125, 0.24, 0.018);
    fin.translate(fx, spec.groundClearanceM + 0.064, rearZ - 0.055);
    targetForgedCarbon.push(fin);
  }

  // Rear engine deck louvers (Lamborghini Revuelto / Daytona SP3 strakes / Carrera GT mesh)
  if (arch === 'super_daytona') {
    for (let li = 0; li < 4; li++) {
      const strake = new THREE.BoxGeometry(rearLipSt.halfW * 1.66, 0.014, 0.048);
      strake.translate(0, 0.54 + li * 0.056, rearZ - 0.032);
      bodyParts.push(strake);
    }
  } else if (isLambo || arch === 'hyper_ferrari' || arch === 'porsche_cgt') {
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

  if (arch === 'hyper_pagani') {
    // Pagani Utopia iconic 4-pipe central circular titanium bezel & pipes
    const bezel = new THREE.TorusGeometry(0.145, 0.016, 8, 24);
    bezel.translate(0, pipeY + 0.25, rearZ - 0.02);
    chromeParts.push(bezel);
    for (const [ex, ey] of [[-0.062, 0.062], [0.062, 0.062], [-0.062, -0.052], [0.062, -0.052]]) {
      addExhaust(ex, pipeY + 0.25 + ey, 0.038);
    }
  } else if (arch === 'hyper_t50') {
    // Gordon Murray T.50 central 400mm ground-effect fan + 8 radial turbine blades
    const fanRing = new THREE.TorusGeometry(0.185, 0.020, 10, 28);
    fanRing.translate(0, pipeY + 0.23, rearZ - 0.015);
    chromeParts.push(fanRing);

    const fanCore = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 24);
    fanCore.rotateX(Math.PI / 2);
    fanCore.translate(0, pipeY + 0.23, rearZ - 0.025);
    trimParts.push(fanCore);

    const fanHub = new THREE.CylinderGeometry(0.055, 0.062, 0.14, 16);
    fanHub.rotateX(Math.PI / 2);
    fanHub.translate(0, pipeY + 0.23, rearZ - 0.012);
    chromeParts.push(fanHub);

    for (let bi = 0; bi < 8; bi++) {
      const blade = new THREE.BoxGeometry(0.024, 0.12, 0.035);
      blade.rotateY(0.45);
      blade.translate(0, 0.10, 0);
      blade.rotateZ((bi / 8) * Math.PI * 2);
      blade.translate(0, pipeY + 0.23, rearZ - 0.005);
      chromeParts.push(blade);
    }
  } else if (arch === 'super_lfa') {
    // Lexus LFA iconic central triangular triple exhaust (▲)
    addExhaust(0, pipeY + 0.16, 0.040);
    addExhaust(-0.055, pipeY + 0.08, 0.040);
    addExhaust(0.055, pipeY + 0.08, 0.040);
  } else if (arch === 'hyper_918') {
    // Porsche 918 Spyder signature twin top-exit vertical exhausts behind headrests
    for (const side of [-1, 1]) {
      const topPipe = new THREE.CylinderGeometry(0.048, 0.052, 0.12, 16);
      topPipe.rotateX(-0.18);
      topPipe.translate(side * 0.22, spec.heightM - 0.08, 0.56);
      chromeParts.push(topPipe);

      const topBore = new THREE.CylinderGeometry(0.036, 0.036, 0.13, 14);
      topBore.rotateX(-0.18);
      topBore.translate(side * 0.22, spec.heightM - 0.08, 0.56);
      trimParts.push(topBore);
    }
  } else if (arch === 'hyper_revuelto' || arch === 'hyper_wedge') {
    // Revuelto signature dark hexagonal rear grille aperture + high central twin hexagonal exhausts
    const hexHousing = new THREE.CylinderGeometry(0.16, 0.17, 0.056, 6);
    hexHousing.rotateX(Math.PI / 2);
    hexHousing.scale(2.15, 0.72, 1.0);
    hexHousing.translate(0, pipeY + 0.27, rearZ - 0.030);
    trimParts.push(hexHousing);

    addExhaust(-0.12, pipeY + 0.27, 0.056, 1.32, 6);
    addExhaust(0.12, pipeY + 0.27, 0.056, 1.32, 6);
  } else if (arch === 'super_huracan_sto' || arch === 'hyper_venom') {
    addExhaust(-0.095, pipeY + 0.23, 0.044);
    addExhaust(0.095, pipeY + 0.23, 0.044);
    if (arch === 'hyper_venom') {
      addExhaust(-0.19, pipeY + 0.23, 0.038);
      addExhaust(0.19, pipeY + 0.23, 0.038);
    }
  } else if (arch === 'hyper_p1' || arch === 'super_750s' || arch === 'hyper_mclaren') {
    // McLaren P1 / 750S high-exit central large oval exhaust
    addExhaust(0, pipeY + 0.24, arch === 'hyper_p1' ? 0.056 : 0.050, 1.68);
  } else if (arch === 'track_ford_gt' || arch === 'super_daytona') {
    addExhaust(-0.09, pipeY + 0.24, 0.046);
    addExhaust(0.09, pipeY + 0.24, 0.046);
  } else if (arch === 'super_corvette' || arch === 'porsche_gt') {
    const offsets = arch === 'porsche_gt' ? [-0.07, 0.07] : [-0.15, -0.05, 0.05, 0.15];
    for (const ex of offsets) addExhaust(ex, pipeY, 0.042);
  } else if (isBentley) {
    addExhaust(-0.56, pipeY, 0.044, 1.55);
    addExhaust(0.56, pipeY, 0.044, 1.55);
  } else {
    const exhaustOffsets = spec.quadExhaust
      ? arch === 'porsche_panamera'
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
    : Math.min(tailTipSt.beltY - 0.04, isMid ? 0.65 : isRolls || isMaybach ? 0.76 : 0.72);
  const tlX = rearLipSt.halfW * 0.65;
  for (const side of [-1, 1]) {
    if (arch === 'hyper_ferrari' || arch === 'hyper_pagani' || arch === 'track_ford_gt' || arch === 'luxury_roma') {
      const countOffsets = arch === 'track_ford_gt' ? [0] : [-0.068, 0.068];
      const rad = arch === 'track_ford_gt' ? 0.058 : 0.038;
      for (const dx of countOffsets) {
        const ring = new THREE.TorusGeometry(rad, 0.011, 8, 18);
        ring.rotateY(side * 0.20);
        ring.translate(side * (tlX + dx * 0.84), tlY, rearZ - 0.016);
        tailParts.push(ring);
      }
    } else if (arch === 'hyper_revuelto' || arch === 'hyper_wedge' || arch === 'super_huracan_sto') {
      const yTail = buildYLightSignature(0.145, 0.034);
      if (side < 0) yTail.rotateY(Math.PI);
      yTail.rotateY(side * 0.20);
      yTail.translate(side * tlX, tlY, rearZ - 0.02);
      tailParts.push(yTail);
    } else if (arch === 'hyper_p1') {
      // McLaren P1 flowing wavy LED perimeter ribbon following rear fascia curves
      const ribbon = buildCurvedLightBarGeo(0.20, 0.013, 0.038);
      ribbon.rotateZ(side * -0.22);
      ribbon.rotateY(side * 0.26);
      ribbon.translate(side * (rearLipSt.halfW * 0.66), tlY - 0.02, rearZ - 0.028);
      tailParts.push(ribbon);
    } else if (arch === 'super_750s' || arch === 'hyper_mclaren') {
      // Slim McLaren 750S rear LED blades framing sculpted rear mesh vent screen
      const meshVent = new THREE.BoxGeometry(rearLipSt.halfW * 0.42, 0.088, 0.050);
      meshVent.rotateY(side * 0.20);
      meshVent.translate(side * tlX, tlY - 0.01, rearZ - 0.032);
      trimParts.push(meshVent);

      const slimBlade = new THREE.BoxGeometry(0.28, 0.016, 0.040);
      slimBlade.rotateY(side * 0.20);
      slimBlade.translate(side * tlX, tlY + 0.028, rearZ - 0.022);
      tailParts.push(slimBlade);
    } else if (isBentley) {
      const jewelOval = new THREE.TorusGeometry(0.052, 0.011, 8, 20);
      jewelOval.scale(1.65, 0.75, 1.0);
      jewelOval.rotateY(side * 0.18);
      jewelOval.translate(side * tlX, tlY, rearZ - 0.018);
      tailParts.push(jewelOval);
    } else if (isRolls || isMaybach) {
      if (isRolls) {
        const bezel = new THREE.BoxGeometry(0.112, 0.188, 0.044);
        bezel.rotateY(side * 0.12);
        bezel.translate(side * (rearLipSt.halfW * 0.76), tlY, rearZ - 0.028);
        chromeParts.push(bezel);

        const tower = new THREE.BoxGeometry(0.088, 0.165, 0.046);
        tower.rotateY(side * 0.12);
        tower.translate(side * (rearLipSt.halfW * 0.76), tlY, rearZ - 0.020);
        tailParts.push(tower);
      } else if (isMaybachS) {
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

      if (arch === 'super_lfa') {
        const lfaMesh = new THREE.BoxGeometry(0.28, 0.095, 0.056);
        lfaMesh.rotateY(side * 0.22);
        lfaMesh.translate(side * tlX, tlY - 0.065, rearZ - 0.042);
        trimParts.push(lfaMesh);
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
  if (isMaybachS) {
    const trunkChromeBar = buildCurvedLightBarGeo(rearLipSt.halfW * 0.56, 0.014, 0.040);
    trunkChromeBar.translate(0, tlY + 0.030, rearZ - 0.036);
    chromeParts.push(trunkChromeBar);
  }
  if (
    arch === 'porsche_gt' ||
    arch === 'porsche_panamera' ||
    arch === 'hyper_918' ||
    arch === 'hyper_bugatti' ||
    arch === 'super_daytona' ||
    arch === 'super_huracan_sto' ||
    arch === 'luxury_aston' ||
    arch === 'luxury_aurelia' ||
    (isSuv && !isRolls && !isBentley && !isMaybach)
  ) {
    // Smoked recessed dark channel behind continuous curved OLED lightbar
    const lightBarChannel = buildCurvedLightBarGeo(rearLipSt.halfW * 0.76, isAurelia ? 0.032 : 0.048, 0.056);
    if (isAurelia) {
      lightBarChannel.rotateY(Math.PI);
      lightBarChannel.translate(0, tlY + 0.012, rearZ + 0.014);
    } else {
      lightBarChannel.translate(0, tlY + 0.012, rearZ - 0.058);
    }
    trimParts.push(lightBarChannel);

    const lightBar = buildCurvedLightBarGeo(rearLipSt.halfW * 0.72, isAurelia ? 0.014 : 0.022, 0.042);
    if (isAurelia) {
      lightBar.rotateY(Math.PI);
      lightBar.translate(0, tlY + 0.012, rearZ + 0.020);
    } else {
      lightBar.translate(0, tlY + 0.012, rearZ - 0.044);
    }
    tailParts.push(lightBar);
  }

  // 11. Authentic Cambered Rear Wings, Swan-Neck Pylons, Subtle Active Aero, or Contoured Ducktail
  const wingDeckSt = sampleBodyStation(rearZ - 0.22);
  if (isAurelia && wingStyle === 'active_curved') {
    // Subtle sleek deployed active-aero rear deck blade hovering cleanly above the tail deck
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
      arch === 'porsche_gt'
        ? Math.max(wingDeckSt.crownY + 0.28, spec.heightM - 0.08)
        : arch === 'track_amg_gt'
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
    // Koenigsegg Jesko Absolut dual vertical speed-record tail fins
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
    const frontSigSurf = sampleUpperFrontSurface(isRolls ? 0.04 : isMid ? 0.12 : 0.08, 0.80);
    const frontSig = new THREE.BoxGeometry(0.088, 0.016, 0.044);
    frontSig.rotateX(isRolls ? 0.05 : frontSigSurf.slopeRad * 0.55);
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
  wheelStyle: WheelStyle = 'forged_y_spoke'
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
} {
  return buildWheelArchetypeWithStyle(radius, width, wheelStyle);
}
