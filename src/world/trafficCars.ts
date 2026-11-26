import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type TrafficBodyStyle = 'sedan' | 'suv' | 'supercar' | 'coupe';

export type CarVisualArchetype =
  | 'hyper_pagani'
  | 'hyper_koenigsegg'
  | 'hyper_bugatti'
  | 'hyper_wedge'
  | 'hyper_valkyrie'
  | 'hyper_t50'
  | 'hyper_ferrari'
  | 'hyper_mclaren'
  | 'porsche_gt'
  | 'track_gt'
  | 'luxury_rolls'
  | 'luxury_maybach'
  | 'luxury_bentley'
  | 'luxury_bmw'
  | 'luxury_lexus'
  | 'luxury_aston'
  | 'sedan_sport'
  | 'suv_luxury';

export interface TrafficCarSpec {
  id: string;
  style: TrafficBodyStyle;
  archetype?: CarVisualArchetype;
  name: string;
  paintHex: number;
  caliperHex: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelRadiusM: number;
  wheelWidthM: number;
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
    groundClearanceM: 0.12,
    hasWing: true,
    quadExhaust: true,
  },
  {
    id: 'gt_coupe_sapphire',
    style: 'coupe',
    archetype: 'luxury_bmw',
    name: 'Grand Touring Coupe',
    paintHex: 0x1d4ed8,
    caliperHex: 0xe2e8f0,
    lengthM: 4.62,
    widthM: 1.9,
    heightM: 1.32,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.25,
    frontAxleZ: -1.38,
    rearAxleZ: 1.38,
    groundClearanceM: 0.14,
    hasWing: false,
    quadExhaust: true,
  },
  {
    id: 'suv_pearl',
    style: 'suv',
    archetype: 'suv_luxury',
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
    archetype: 'hyper_wedge',
    name: 'Track Aero Coupe',
    paintHex: 0xd97706,
    caliperHex: 0x0f172a,
    lengthM: 4.52,
    widthM: 1.97,
    heightM: 1.15,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.34,
    groundClearanceM: 0.12,
    hasWing: true,
    quadExhaust: true,
  },
  {
    id: 'coupe_graphite',
    style: 'coupe',
    archetype: 'luxury_aston',
    name: 'Stealth Fastback GT',
    paintHex: 0x334155,
    caliperHex: 0xef4444,
    lengthM: 4.62,
    widthM: 1.9,
    heightM: 1.33,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.25,
    frontAxleZ: -1.38,
    rearAxleZ: 1.38,
    groundClearanceM: 0.14,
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

function mergeNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    p.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged;
}

function resolveArchetype(spec: TrafficCarSpec): CarVisualArchetype {
  if (spec.archetype) return spec.archetype;
  if (spec.style === 'suv') return 'suv_luxury';
  if (spec.style === 'sedan') return 'sedan_sport';
  if (spec.style === 'coupe') return 'luxury_aston';
  return 'hyper_ferrari';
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
  noseDrop: number;
  tuckWaist: number;
  wheelInset: number;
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
 * Builds a continuous, multi-station 3D lofted lower body shell with:
 * - Verified outward triangle winding & creased panel separation (crisp character lines, smooth fenders)
 * - Plan-view front & rear bumper curvature (x=0 hits exact +-lengthM/2, corners sweep smoothly)
 * - Flared front & rear wheel-arch haunches + sculpted door waist
 * - Semicircular wheel-arch cutouts + dark inner wheel-well liners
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
  const archR = spec.wheelRadiusM + 0.068;
  const wheelCY = spec.wheelRadiusM - 0.015;
  const isMidEngine = spec.style === 'supercar';
  const isSuv = spec.style === 'suv';
  const isSaloon = spec.style === 'sedan';
  const isRolls = arch === 'luxury_rolls' || arch === 'luxury_maybach';

  const rawZ = [
    frontZ,
    frontZ + 0.08,
    frontZ + 0.18,
    spec.frontAxleZ - archR * 1.08,
    spec.frontAxleZ - archR * 0.72,
    spec.frontAxleZ - archR * 0.34,
    spec.frontAxleZ,
    spec.frontAxleZ + archR * 0.34,
    spec.frontAxleZ + archR * 0.72,
    spec.frontAxleZ + archR * 1.08,
    -0.55,
    -0.1,
    0.35,
    spec.rearAxleZ - archR * 1.08,
    spec.rearAxleZ - archR * 0.72,
    spec.rearAxleZ - archR * 0.34,
    spec.rearAxleZ,
    spec.rearAxleZ + archR * 0.34,
    spec.rearAxleZ + archR * 0.72,
    spec.rearAxleZ + archR * 1.08,
    rearZ - 0.22,
    rearZ - 0.08,
    rearZ,
  ];
  const zList = [...new Set(rawZ)].sort((a, b) => a - b);

  const beltBase = isSuv ? 1.01 : isSaloon ? 0.90 : isMidEngine ? 0.77 : 0.86;
  const noseH = isRolls ? 0.72 : isSuv ? 0.72 : isMidEngine ? 0.42 : 0.54;
  const tailH = isSuv ? 1.0 : isMidEngine ? 0.80 : 0.85;

  const stations: BodyStation[] = zList.map((z) => {
    const t = (z - frontZ) / spec.lengthM; // 0 = front tip, 1 = rear tip

    const frontRound = smoothstep(0.0, 0.16, t);
    const rearRound = smoothstep(1.0, 0.86, t);
    const noseFactor = isRolls
      ? 0.91 + 0.09 * frontRound
      : isSuv || isSaloon
        ? 0.84 + 0.16 * frontRound
        : 0.79 + 0.21 * frontRound;
    const tailFactor = isRolls ? 0.90 + 0.10 * rearRound : 0.82 + 0.18 * rearRound;

    const dFront = Math.abs(z - spec.frontAxleZ);
    const dRear = Math.abs(z - spec.rearAxleZ);
    const frontFlare = Math.exp(-(dFront * dFront) / 0.30) * (isMidEngine ? 0.034 : 0.022);
    const rearFlare = Math.exp(-(dRear * dRear) / 0.28) * (isMidEngine ? 0.056 : 0.028);
    const midWaist =
      Math.exp(-Math.pow((z - 0.05) / 0.85, 2)) * (isMidEngine ? -0.048 : -0.018);

    const wScale = Math.min(noseFactor, tailFactor) + frontFlare + rearFlare + midWaist;
    const stationHalfW = halfW * Math.max(0.77, Math.min(1.035, wScale));

    let sillY = spec.groundClearanceM;
    let wheelInset = 0;
    if (dFront < archR) {
      const archY = wheelCY + Math.sqrt(Math.max(0, archR * archR - dFront * dFront));
      sillY = Math.max(sillY, archY);
      wheelInset = 0.13 * (1 - dFront / archR);
    } else if (dRear < archR) {
      const archY = wheelCY + Math.sqrt(Math.max(0, archR * archR - dRear * dRear));
      sillY = Math.max(sillY, archY);
      wheelInset = 0.14 * (1 - dRear / archR);
    }
    if (t < 0.06) sillY += (0.06 - t) * 0.85;
    if (t > 0.92) sillY += (t - 0.92) * 1.25;

    let beltY = beltBase;
    if (z < spec.frontAxleZ + 0.42) {
      const hoodT = smoothstep(frontZ, spec.frontAxleZ + 0.42, z);
      beltY = noseH + (beltBase - noseH) * Math.pow(hoodT, isMidEngine ? 0.72 : 0.65);
      if (arch === 'porsche_gt' || isMidEngine) {
        beltY += Math.exp(-(dFront * dFront) / 0.34) * 0.024;
      }
    } else if (z > spec.rearAxleZ - 0.25) {
      const rearT = smoothstep(spec.rearAxleZ - 0.25, rearZ, z);
      beltY = beltBase + (tailH - beltBase) * rearT;
      if (isMidEngine) {
        beltY += Math.exp(-(dRear * dRear) / 0.26) * 0.032;
      }
    }

    let crownY = beltY + (isMidEngine ? 0.018 : 0.032);
    if (z < -0.55 && (arch === 'porsche_gt' || arch === 'hyper_ferrari' || arch === 'hyper_valkyrie')) {
      crownY = beltY - 0.014;
    } else if (t > 0.94) {
      beltY -= (t - 0.94) * 1.2;
      crownY -= (t - 0.94) * 1.1;
    }

    // Corner pull-back at front & pull-forward at rear so x=0 sits at exact frontZ/rearZ
    const cornerCurveZ =
      t < 0.09
        ? (1 - t / 0.09) * (isRolls ? 0.028 : 0.08)
        : t > 0.91
          ? -((t - 0.91) / 0.09) * (isRolls ? 0.022 : 0.06)
          : 0;

    return {
      z,
      halfW: stationHalfW,
      sillY,
      beltY,
      crownY,
      noseDrop: cornerCurveZ,
      tuckWaist: midWaist,
      wheelInset,
    };
  });

  const stationsPts: Array<Array<[number, number, number]>> = stations.map((st) => {
    const underY = Math.min(st.sillY, spec.groundClearanceM + 0.03);
    const hSpan = Math.max(0.14, st.beltY - st.sillY);
    const midLowY = st.sillY + hSpan * 0.30;
    const midHighY = st.sillY + hSpan * 0.72;
    const w = st.halfW;
    const wLow = Math.max(0.45, w * 0.88 - st.wheelInset);
    const wMid = Math.max(0.50, w * 0.99 - st.wheelInset * 0.45);
    const wPeak = Math.max(0.52, w * 1.0 - st.wheelInset * 0.12);
    const cornerZ = st.z + st.noseDrop;
    const midZ = st.z + st.noseDrop * 0.45;

    return [
      [0, underY, st.z], // 0: bottom center
      [wLow, st.sillY, cornerZ], // 1: right lower sill
      [wMid, midLowY, cornerZ], // 2: right lower flare
      [wPeak, midHighY, cornerZ], // 3: right fender/door peak
      [w * 0.94, st.beltY - 0.022, cornerZ], // 4: right shoulder crease
      [w * 0.78, st.beltY + 0.008, midZ], // 5: right hood/deck seam
      [0, st.crownY, st.z], // 6: top center crown
      [-w * 0.78, st.beltY + 0.008, midZ], // 7: left hood/deck seam
      [-w * 0.94, st.beltY - 0.022, cornerZ], // 8: left shoulder crease
      [-wPeak, midHighY, cornerZ], // 9: left fender/door peak
      [-wMid, midLowY, cornerZ], // 10: left lower flare
      [-wLow, st.sillY, cornerZ], // 11: left lower sill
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
    [0, (fSt.sillY + fSt.beltY) * 0.5, fSt.z],
    true
  );
  const rearCap = buildEndCap(
    stationsPts[stationsPts.length - 1],
    [0, (rSt.sillY + rSt.beltY) * 0.5, rSt.z],
    false
  );

  const bodyShell = mergeNonIndexed([
    underPanel,
    rightFlank,
    upperDeck,
    leftFlank,
    frontCap,
    rearCap,
  ]);

  // Dark inner wheel-well liners behind all 4 wheel arches
  const wheelWells: THREE.BufferGeometry[] = [];
  const wellDepth = spec.wheelWidthM + 0.12;
  for (const side of [-1, 1]) {
    for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
      const well = new THREE.CylinderGeometry(
        archR - 0.018,
        archR - 0.018,
        wellDepth,
        18,
        1,
        false,
        0,
        Math.PI
      );
      well.rotateZ(Math.PI / 2);
      well.rotateX(Math.PI / 2);
      well.translate(
        side * (halfW - wellDepth * 0.52),
        wheelCY,
        axleZ
      );
      wheelWells.push(well);
    }
  }

  return {bodyShell, wheelWells, stations};
}

/**
 * Builds an authentic multi-part sculpted cabin greenhouse:
 * - Tinted glass shell (curved windshield, side windows, rear fastback/backglass)
 * - Painted A-pillars, C-pillars/flying buttresses, and sculpted roof panel
 * - Gloss-black B-pillars and window belt trim
 */
function buildGreenhouseAssembly(
  spec: TrafficCarSpec,
  arch: CarVisualArchetype
): {
  glassParts: THREE.BufferGeometry[];
  paintedRoofParts: THREE.BufferGeometry[];
  trimFrameParts: THREE.BufferGeometry[];
} {
  const glassParts: THREE.BufferGeometry[] = [];
  const paintedRoofParts: THREE.BufferGeometry[] = [];
  const trimFrameParts: THREE.BufferGeometry[] = [];

  const halfW = spec.widthM * 0.5;
  const isMid = spec.style === 'supercar';
  const isSuv = spec.style === 'suv';
  const isCoupe = spec.style === 'coupe';

  // Cabin longitudinal anchors (-Z front, +Z rear)
  const wsBotZ = isMid ? -0.78 : isSuv ? -0.92 : -0.74;
  const wsTopZ = isMid ? -0.14 : isSuv ? -0.44 : -0.18;
  const roofRearZ = isMid ? 0.52 : isSuv ? 1.48 : isCoupe ? 0.66 : 0.92;
  const rearBotZ = isMid ? 1.32 : isSuv ? spec.lengthM * 0.5 - 0.16 : 1.56;

  const baseY = isSuv ? 1.00 : isMid ? 0.77 : 0.86;
  const roofY = spec.heightM;

  // Beltline width is narrower than fenders so shoulders read clearly
  const beltW = halfW * (isMid ? 0.80 : 0.85);
  // Roof width tapers inward (tumblehome)
  const roofW = halfW * (isMid ? 0.60 : isSuv ? 0.71 : 0.66);

  // 1. Sculpted tinted glass greenhouse (4-station lofted cabin shell with crisp crease panels & outward winding)
  const gStations = [
    {z: wsBotZ, y: baseY - 0.01, w: beltW * 0.91, crown: 0.012},
    {z: wsTopZ, y: roofY - 0.018, w: roofW * 0.96, crown: 0.024},
    {z: roofRearZ, y: roofY - 0.022, w: roofW * 0.92, crown: 0.018},
    {z: rearBotZ, y: baseY + (isMid ? 0.02 : 0.01), w: beltW * (isMid ? 0.78 : 0.88), crown: 0.012},
  ];

  const gStationPts: Array<Array<[number, number, number]>> = gStations.map((s, i) => {
    const zCurve = i === 0 ? -0.045 : i === 3 ? 0.035 : 0;
    return [
      [s.w, baseY - 0.035, s.z], // 0: right base
      [s.w * 0.96, s.y - 0.012, s.z], // 1: right upper shoulder
      [0, s.y + s.crown, s.z + zCurve], // 2: top center
      [-s.w * 0.96, s.y - 0.012, s.z], // 3: left upper shoulder
      [-s.w, baseY - 0.035, s.z], // 4: left base
      [0, baseY - 0.055, s.z], // 5: bottom center
    ];
  });

  const gRightSide = buildPanelStrip(gStationPts, [0, 1]);
  const gTopRoofGlass = buildPanelStrip(gStationPts, [1, 2, 3]);
  const gLeftSide = buildPanelStrip(gStationPts, [3, 4]);
  const gBottomFloor = buildPanelStrip(gStationPts, [4, 5, 0]);
  const gFrontCap = buildEndCap(
    gStationPts[0],
    [0, (baseY + roofY) * 0.48, wsBotZ - 0.04],
    true
  );
  const gRearCap = buildEndCap(
    gStationPts[gStationPts.length - 1],
    [0, (baseY + roofY) * 0.48, rearBotZ + 0.03],
    false
  );
  glassParts.push(
    mergeNonIndexed([gRightSide, gTopRoofGlass, gLeftSide, gBottomFloor, gFrontCap, gRearCap])
  );

  // 2. Painted Roof Cap (sits cleanly over the glass top, leaving glass windshield & rear window exposed)
  const roofLen = roofRearZ - wsTopZ;
  const roofCenterZ = (wsTopZ + roofRearZ) * 0.5;
  const roofPanel = new THREE.BoxGeometry(roofW * 1.82, 0.036, roofLen + 0.06);
  roofPanel.translate(0, roofY + 0.004, roofCenterZ);
  paintedRoofParts.push(roofPanel);

  // Subtle panoramic / carbon roof center contrast strip on hypercars
  if (isMid || arch === 'porsche_gt' || arch === 'track_gt') {
    const roofTrim = new THREE.BoxGeometry(roofW * 1.15, 0.016, roofLen * 0.85);
    roofTrim.translate(0, roofY + 0.018, roofCenterZ);
    trimFrameParts.push(roofTrim);
  }

  // 3. Painted A-Pillars (swept from hood corners to roof header)
  const wsVec = new THREE.Vector3(
    roofW * 0.92 - beltW * 0.90,
    roofY - 0.005 - (baseY - 0.01),
    wsTopZ - wsBotZ
  );
  const wsLen = wsVec.length();
  const wsMidZ = (wsBotZ + wsTopZ) * 0.5;
  const wsMidY = (baseY + roofY) * 0.5 - 0.01;
  for (const side of [-1, 1]) {
    const pillar = new THREE.BoxGeometry(0.055, wsLen, 0.068);
    // Align along windshield vector
    const dir = new THREE.Vector3(
      side * (roofW * 0.92 - beltW * 0.90),
      roofY - baseY,
      wsTopZ - wsBotZ
    ).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    pillar.applyQuaternion(quat);
    pillar.translate(side * ((beltW * 0.90 + roofW * 0.92) * 0.5 + 0.008), wsMidY, wsMidZ);
    paintedRoofParts.push(pillar);
  }

  // 4. Painted C-Pillars / Flying Buttresses (connect roof rear to rear fenders)
  const cMidZ = (roofRearZ + rearBotZ) * 0.5;
  const cMidY = (baseY + roofY) * 0.5 - 0.01;
  const cDirLen = new THREE.Vector3(
    beltW * 0.88 - roofW * 0.88,
    roofY - baseY,
    rearBotZ - roofRearZ
  ).length();
  for (const side of [-1, 1]) {
    const cPillar = new THREE.BoxGeometry(isMid ? 0.095 : 0.075, cDirLen, isMid ? 0.11 : 0.09);
    const dir = new THREE.Vector3(
      side * (roofW * 0.88 - beltW * 0.88),
      roofY - baseY,
      roofRearZ - rearBotZ
    ).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cPillar.applyQuaternion(quat);
    cPillar.translate(side * ((beltW * 0.88 + roofW * 0.88) * 0.5 + 0.006), cMidY, cMidZ);
    paintedRoofParts.push(cPillar);
  }

  // 5. Gloss-black B-Pillar & D-Pillar (SUV) + Window Beltline Seals
  const bZ = (wsTopZ + roofRearZ) * 0.45;
  const bH = roofY - baseY;
  for (const side of [-1, 1]) {
    const bPillar = new THREE.BoxGeometry(0.035, bH, 0.075);
    bPillar.rotateZ(side * 0.24);
    bPillar.translate(side * ((beltW + roofW) * 0.5), baseY + bH * 0.48, bZ);
    trimFrameParts.push(bPillar);

    // Beltline window trim strip
    const beltLen = rearBotZ - wsBotZ - 0.18;
    const beltStrip = new THREE.BoxGeometry(0.025, 0.022, beltLen);
    beltStrip.translate(side * (beltW * 0.95), baseY - 0.01, (wsBotZ + rearBotZ) * 0.5);
    trimFrameParts.push(beltStrip);
  }

  // 6. Dark cabin interior core (seats, headrests & dash silhouette so windows don't look hollow)
  const cabCoreH = Math.max(0.16, (roofY - baseY) * 0.62);
  const cabCore = new THREE.BoxGeometry(beltW * 1.38, cabCoreH, (roofRearZ - wsTopZ) * 0.88);
  cabCore.translate(0, baseY + cabCoreH * 0.45, (wsTopZ + roofRearZ) * 0.52);
  trimFrameParts.push(cabCore);

  for (const side of [-1, 1]) {
    const headrest = new THREE.BoxGeometry(0.18, Math.max(0.14, (roofY - baseY) * 0.55), 0.10);
    headrest.rotateX(-0.14);
    headrest.translate(side * (beltW * 0.36), baseY + cabCoreH * 0.72, wsTopZ + 0.32);
    trimFrameParts.push(headrest);
  }

  return {glassParts, paintedRoofParts, trimFrameParts};
}

/**
 * Builds sculpted automotive exterior geometries (lofted body, tucked cabin greenhouse,
 * brand-signature grilles, multi-element LED lighting, mirrors, wings, and hollow exhausts).
 */
export function buildTrafficCarGeometries(
  spec: TrafficCarSpec
): TrafficBodyGeometrySet {
  const arch = resolveArchetype(spec);
  const bodyParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const leftSigParts: THREE.BufferGeometry[] = [];
  const rightSigParts: THREE.BufferGeometry[] = [];

  // 1. Lofted sculpted lower body + inner wheel-well liners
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

  // 2. Sculpted cabin greenhouse (tinted glass + painted roof/pillars + black window trim)
  const {glassParts, paintedRoofParts, trimFrameParts} = buildGreenhouseAssembly(spec, arch);
  bodyParts.push(...paintedRoofParts);
  trimParts.push(...trimFrameParts);

  const halfW = spec.widthM * 0.5;
  const frontZ = -spec.lengthM * 0.5;
  const rearZ = spec.lengthM * 0.5;
  const isMid = spec.style === 'supercar';
  const isSuv = spec.style === 'suv';
  const isRolls = arch === 'luxury_rolls' || arch === 'luxury_maybach';

  // 3. Sculpted Aerodynamic Wing Mirrors (stalk + tapered painted housing + mirror lens)
  const mirrorZ = isMid ? -0.48 : -0.58;
  const mirrorSt = sampleBodyStation(mirrorZ);
  const mirrorX = mirrorSt.halfW * 0.94 + 0.095;
  const mirrorY = isSuv ? 1.05 : isMid ? 0.80 : 0.91;
  for (const side of [-1, 1]) {
    const stalk = new THREE.BoxGeometry(0.08, 0.025, 0.045);
    stalk.rotateZ(side * 0.25);
    stalk.translate(side * (mirrorX - 0.048), mirrorY - 0.015, mirrorZ);
    trimParts.push(stalk);

    const cap = new THREE.BoxGeometry(0.145, 0.072, 0.11);
    cap.rotateY(side * -0.18);
    cap.translate(side * mirrorX, mirrorY + 0.01, mirrorZ);
    bodyParts.push(cap);

    const glassMirror = new THREE.BoxGeometry(0.12, 0.055, 0.012);
    glassMirror.rotateY(side * -0.18);
    glassMirror.translate(side * mirrorX, mirrorY + 0.01, mirrorZ + 0.052);
    chromeParts.push(glassMirror);
  }

  // 4. Flush Metallic Door Handles
  const handleY = isSuv ? 0.93 : isMid ? 0.68 : 0.78;
  const handleSt = sampleBodyStation(-0.02);
  for (const side of [-1, 1]) {
    const hFront = new THREE.BoxGeometry(0.018, 0.022, 0.14);
    hFront.translate(side * (handleSt.halfW * 0.97), handleY, -0.02);
    chromeParts.push(hFront);
    if (spec.style === 'sedan' || spec.style === 'suv') {
      const rHandleSt = sampleBodyStation(0.68);
      const hRear = new THREE.BoxGeometry(0.018, 0.022, 0.14);
      hRear.translate(side * (rHandleSt.halfW * 0.97), handleY, 0.68);
      chromeParts.push(hRear);
    }
  }

  // 5. Side Rocker Skirts & Mid-Engine Side Air Intakes
  const midSt = sampleBodyStation(0.15);
  for (const side of [-1, 1]) {
    const skirtLen = spec.rearAxleZ - spec.frontAxleZ - spec.wheelRadiusM * 2.15;
    const skirt = new THREE.BoxGeometry(0.065, 0.065, Math.max(0.8, skirtLen));
    skirt.translate(side * (midSt.halfW * 0.91), spec.groundClearanceM + 0.025, 0);
    trimParts.push(skirt);

    if (isMid) {
      const intakeSt = sampleBodyStation(0.45);
      const intakeScoop = new THREE.BoxGeometry(0.07, 0.24, 0.42);
      intakeScoop.rotateY(side * -0.06);
      intakeScoop.translate(side * (intakeSt.halfW * 0.94), 0.53, 0.45);
      trimParts.push(intakeScoop);
    }
  }

  // 6. Front Splitter, Aero Canards & Signature Front Grille (aligned cleanly to tapered bumper!)
  const frontLipSt = sampleBodyStation(frontZ + 0.08);
  const splitterW = frontLipSt.halfW * (isMid ? 1.90 : 1.78);
  const splitter = new THREE.BoxGeometry(splitterW, 0.038, 0.22);
  splitter.translate(0, spec.groundClearanceM + 0.012, frontZ + 0.11);
  trimParts.push(splitter);

  if (isMid || arch === 'track_gt' || arch === 'porsche_gt') {
    for (const side of [-1, 1]) {
      const fin = new THREE.BoxGeometry(0.024, 0.085, 0.20);
      fin.translate(side * (splitterW * 0.5), spec.groundClearanceM + 0.042, frontZ + 0.12);
      trimParts.push(fin);
    }
  }

  const grilleY = isRolls ? 0.48 : isSuv ? 0.56 : isMid ? 0.28 : 0.41;
  if (arch === 'hyper_bugatti') {
    const horseshoeRing = new THREE.TorusGeometry(0.19, 0.024, 10, 20, Math.PI * 1.45);
    horseshoeRing.rotateZ(-Math.PI * 0.225);
    horseshoeRing.translate(0, grilleY + 0.03, frontZ + 0.005);
    chromeParts.push(horseshoeRing);

    const meshCore = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16);
    meshCore.rotateX(Math.PI / 2);
    meshCore.translate(0, grilleY + 0.03, frontZ + 0.022);
    trimParts.push(meshCore);
  } else if (arch === 'luxury_rolls' || arch === 'luxury_maybach') {
    const gFrame = new THREE.BoxGeometry(0.68, 0.36, 0.055);
    gFrame.translate(0, grilleY + 0.02, frontZ + 0.015);
    chromeParts.push(gFrame);

    const gBacking = new THREE.BoxGeometry(0.60, 0.31, 0.065);
    gBacking.translate(0, grilleY + 0.02, frontZ + 0.018);
    trimParts.push(gBacking);

    for (let s = -4; s <= 4; s++) {
      const slat = new THREE.BoxGeometry(0.016, 0.31, 0.072);
      slat.translate(s * 0.064, grilleY + 0.02, frontZ + 0.012);
      chromeParts.push(slat);
    }

    if (arch === 'luxury_rolls') {
      const ornament = new THREE.ConeGeometry(0.022, 0.068, 8);
      ornament.translate(0, grilleY + 0.24, frontZ + 0.055);
      chromeParts.push(ornament);
    }
  } else if (arch === 'luxury_bmw') {
    for (const side of [-1, 1]) {
      const kidneyFrame = new THREE.BoxGeometry(0.29, 0.20, 0.05);
      kidneyFrame.translate(side * 0.18, grilleY + 0.01, frontZ + 0.02);
      chromeParts.push(kidneyFrame);

      const kidneyCore = new THREE.BoxGeometry(0.24, 0.16, 0.06);
      kidneyCore.translate(side * 0.18, grilleY + 0.01, frontZ + 0.016);
      trimParts.push(kidneyCore);
    }
  } else if (arch === 'luxury_bentley' || arch === 'luxury_aston' || arch === 'sedan_sport') {
    const gw = arch === 'luxury_aston' ? frontLipSt.halfW * 1.12 : frontLipSt.halfW * 0.96;
    const gh = arch === 'luxury_bentley' ? 0.24 : 0.19;
    const surround = new THREE.BoxGeometry(gw + 0.04, gh + 0.03, 0.05);
    surround.translate(0, grilleY, frontZ + 0.022);
    chromeParts.push(surround);

    const mesh = new THREE.BoxGeometry(gw, gh, 0.065);
    mesh.translate(0, grilleY, frontZ + 0.018);
    trimParts.push(mesh);
  } else {
    const lowerMouth = new THREE.BoxGeometry(frontLipSt.halfW * 1.24, 0.16, 0.08);
    lowerMouth.translate(0, grilleY, frontZ + 0.035);
    trimParts.push(lowerMouth);

    if (isSuv || arch === 'luxury_lexus') {
      const bar = new THREE.BoxGeometry(frontLipSt.halfW * 1.05, 0.024, 0.085);
      bar.translate(0, grilleY + 0.03, frontZ + 0.025);
      chromeParts.push(bar);
    }
  }

  // 7. Multi-Element Recessed Headlights (snapped flush to exact curved front bumper face!)
  const fNose = stations[0];
  const hlY = isRolls ? 0.58 : isSuv ? 0.68 : isMid ? 0.44 : 0.54;
  const hlX = fNose.halfW * 0.65;
  // Exact Z of the front bumper skin at lateral position hlX:
  const hlZ = fNose.z + fNose.noseDrop * (hlX / fNose.halfW) + 0.02;

  for (const side of [-1, 1]) {
    if (arch === 'porsche_gt') {
      const fenderSt = sampleBodyStation(frontZ + 0.24);
      const bezel = new THREE.CylinderGeometry(0.105, 0.115, 0.065, 16);
      bezel.rotateX(Math.PI / 2 - 0.42);
      bezel.rotateZ(side * -0.14);
      bezel.translate(side * (fenderSt.halfW * 0.66), hlY + 0.05, frontZ + 0.22);
      trimParts.push(bezel);

      const lensRing = new THREE.TorusGeometry(0.080, 0.014, 8, 18);
      lensRing.rotateX(-0.42);
      lensRing.rotateY(side * -0.18);
      lensRing.translate(side * (fenderSt.halfW * 0.66), hlY + 0.055, frontZ + 0.195);
      headParts.push(lensRing);

      for (const [dx, dy] of [[-0.026, 0.026], [0.026, 0.026], [-0.026, -0.026], [0.026, -0.026]]) {
        const dot = new THREE.BoxGeometry(0.022, 0.022, 0.04);
        dot.translate(side * (fenderSt.halfW * 0.66) + dx, hlY + 0.055 + dy, frontZ + 0.195);
        headParts.push(dot);
      }
    } else if (arch === 'luxury_bentley') {
      const bucket = new THREE.BoxGeometry(0.31, 0.13, 0.075);
      bucket.rotateY(side * -0.18);
      bucket.translate(side * hlX, hlY + 0.01, hlZ + 0.01);
      trimParts.push(bucket);

      for (const offset of [-0.065, 0.075]) {
        const r = offset < 0 ? 0.052 : 0.034;
        const lamp = new THREE.CylinderGeometry(r, r, 0.05, 16);
        lamp.rotateX(Math.PI / 2);
        lamp.rotateY(side * -0.18);
        lamp.translate(side * (hlX + offset * 0.8), hlY + 0.01, hlZ - 0.022);
        headParts.push(lamp);
      }
    } else {
      const housingW = Math.min(0.30, fNose.halfW * 0.36);
      const yaw = isRolls ? side * -0.06 : side * -0.22;
      const housing = new THREE.BoxGeometry(housingW, 0.095, 0.075);
      housing.rotateY(yaw);
      housing.translate(side * hlX, hlY, hlZ + 0.008);
      trimParts.push(housing);

      for (const px of [-0.055, 0.045]) {
        const proj = new THREE.CylinderGeometry(0.024, 0.024, 0.048, 12);
        proj.rotateX(Math.PI / 2);
        proj.rotateY(yaw);
        proj.translate(side * (hlX + px * 0.82), hlY + 0.01, hlZ - 0.022);
        headParts.push(proj);
      }

      const drl = new THREE.BoxGeometry(housingW * 0.92, 0.022, 0.048);
      drl.rotateY(yaw);
      drl.rotateZ(side * (arch === 'hyper_wedge' ? 0.22 : 0.05));
      drl.translate(side * hlX, hlY - 0.032, hlZ - 0.024);
      headParts.push(drl);
    }
  }

  // 8. Rear Diffuser with Vertical Aero Fins & Sculpted Rear Fascia
  const rearLipSt = sampleBodyStation(rearZ - 0.06);
  const diffW = rearLipSt.halfW * 1.66;
  const diffuser = new THREE.BoxGeometry(diffW, 0.15, 0.20);
  diffuser.translate(0, spec.groundClearanceM + 0.07, rearZ - 0.08);
  trimParts.push(diffuser);

  const finCount = isMid ? 6 : 4;
  for (let fi = 0; fi < finCount; fi++) {
    const fx = -diffW * 0.38 + (fi / (finCount - 1)) * (diffW * 0.76);
    const fin = new THREE.BoxGeometry(0.022, 0.14, 0.22);
    fin.translate(fx, spec.groundClearanceM + 0.062, rearZ - 0.06);
    trimParts.push(fin);
  }

  // 9. Metallic Exhaust Tips with Dark Inner Bores (Archetype-Accurate)
  const pipeY = spec.groundClearanceM + 0.085;
  const addExhaust = (x: number, y: number, r = 0.046) => {
    const outer = new THREE.CylinderGeometry(r, r, 0.15, 14);
    outer.rotateX(Math.PI / 2);
    outer.translate(x, y, rearZ - 0.005);
    chromeParts.push(outer);

    const bore = new THREE.CylinderGeometry(r * 0.74, r * 0.74, 0.16, 12);
    bore.rotateX(Math.PI / 2);
    bore.translate(x, y, rearZ);
    trimParts.push(bore);
  };

  if (arch === 'hyper_pagani') {
    // Iconic Pagani central 4-pipe cluster
    for (const [ex, ey] of [[-0.07, 0.07], [0.07, 0.07], [-0.07, -0.04], [0.07, -0.04]]) {
      addExhaust(ex, pipeY + 0.26 + ey, 0.042);
    }
  } else if (arch === 'hyper_t50') {
    // Iconic GMA T.50 central ground-effect fan duct
    const fanRing = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 24);
    fanRing.rotateX(Math.PI / 2);
    fanRing.translate(0, pipeY + 0.22, rearZ - 0.02);
    chromeParts.push(fanRing);

    const fanCore = new THREE.CylinderGeometry(0.16, 0.16, 0.15, 20);
    fanCore.rotateX(Math.PI / 2);
    fanCore.translate(0, pipeY + 0.22, rearZ - 0.01);
    trimParts.push(fanCore);
  } else {
    const exhaustOffsets = spec.quadExhaust ? [-0.58, -0.45, 0.45, 0.58] : [-0.52, 0.52];
    for (const ex of exhaustOffsets) {
      addExhaust(ex, pipeY, 0.044);
    }
  }

  // 10. Multi-Element Wrap-Around LED Taillights + Dark Rear Grille/Mesh (aligned to tapered rear fascia)
  const tlY = isSuv ? 0.85 : isMid ? 0.65 : 0.72;
  const tlX = rearLipSt.halfW * 0.66;
  for (const side of [-1, 1]) {
    const tailBucket = new THREE.BoxGeometry(Math.min(0.35, rearLipSt.halfW * 0.42), 0.082, 0.07);
    tailBucket.rotateY(side * 0.22);
    tailBucket.translate(side * tlX, tlY, rearZ - 0.05);
    trimParts.push(tailBucket);

    if (arch === 'hyper_ferrari' || arch === 'hyper_pagani') {
      for (const dx of [-0.068, 0.068]) {
        const ring = new THREE.TorusGeometry(0.040, 0.012, 8, 16);
        ring.rotateY(side * 0.22);
        ring.translate(side * (tlX + dx * 0.82), tlY, rearZ - 0.018);
        tailParts.push(ring);
      }
    } else {
      const tailBlade = new THREE.BoxGeometry(Math.min(0.32, rearLipSt.halfW * 0.38), 0.034, 0.045);
      tailBlade.rotateY(side * 0.22);
      tailBlade.translate(side * tlX, tlY + 0.012, rearZ - 0.02);
      tailParts.push(tailBlade);

      const tailSub = new THREE.BoxGeometry(Math.min(0.22, rearLipSt.halfW * 0.26), 0.018, 0.042);
      tailSub.rotateY(side * 0.22);
      tailSub.translate(side * (tlX + 0.015), tlY - 0.022, rearZ - 0.02);
      tailParts.push(tailSub);
    }
  }
  if (arch === 'porsche_gt' || arch === 'hyper_bugatti' || arch === 'hyper_wedge' || isSuv) {
    const lightBar = new THREE.BoxGeometry(rearLipSt.halfW * 1.32, 0.022, 0.04);
    lightBar.translate(0, tlY + 0.012, rearZ - 0.022);
    tailParts.push(lightBar);
  }

  // 11. Rear GT Wing (Swan-neck airfoil + sculpted curved endplates) or Ducktail Lip
  if (spec.hasWing) {
    const wingY = isMid ? 0.99 : 1.07;
    const wingZ = rearZ - 0.22;
    const wingSpan = rearLipSt.halfW * 1.94;
    const mainPlane = new THREE.BoxGeometry(wingSpan, 0.032, 0.25);
    mainPlane.rotateX(-0.11);
    mainPlane.translate(0, wingY, wingZ);
    trimParts.push(mainPlane);

    for (const side of [-1, 1]) {
      const endplate = new THREE.BoxGeometry(0.022, 0.13, 0.30);
      endplate.translate(side * (wingSpan * 0.5), wingY - 0.01, wingZ);
      bodyParts.push(endplate);

      const pylon = new THREE.BoxGeometry(0.034, 0.22, 0.14);
      pylon.rotateX(0.18);
      pylon.translate(side * 0.36, wingY - 0.11, wingZ - 0.02);
      trimParts.push(pylon);
    }
  } else if (spec.style === 'coupe' || spec.style === 'supercar') {
    const lip = new THREE.BoxGeometry(rearLipSt.halfW * 1.42, 0.035, 0.09);
    lip.rotateX(-0.28);
    lip.translate(0, (isMid ? 0.81 : 0.86) + 0.015, rearZ - 0.10);
    bodyParts.push(lip);
  }

  // 12. Amber Turn Indicators (Left = -X, Right = +X)
  for (const side of [-1, 1]) {
    const frontSig = new THREE.BoxGeometry(0.095, 0.024, 0.05);
    frontSig.rotateY(side * -0.24);
    frontSig.translate(side * (fNose.halfW * 0.82), hlY - 0.035, hlZ + 0.01);

    const rearSig = new THREE.BoxGeometry(0.105, 0.026, 0.05);
    rearSig.rotateY(side * 0.24);
    rearSig.translate(side * (rearLipSt.halfW * 0.82), tlY - 0.035, rearZ - 0.06);

    if (side < 0) leftSigParts.push(frontSig, rearSig);
    else rightSigParts.push(frontSig, rearSig);
  }

  return {
    bodyGeo: mergeNonIndexed(bodyParts),
    glassGeo: mergeNonIndexed(glassParts),
    trimGeo: mergeNonIndexed(trimParts),
    chromeGeo: mergeNonIndexed(chromeParts),
    headlightGeo: mergeNonIndexed(headParts),
    taillightGeo: mergeNonIndexed(tailParts),
    leftSignalGeo: mergeNonIndexed(leftSigParts),
    rightSignalGeo: mergeNonIndexed(rightSigParts),
  };
}

/**
 * Builds shared spinning wheel geometry:
 * - Profiled radial rubber tire with curved tread shoulder & sidewall bulge (LatheGeometry)
 * - Open-backed concave Y-spoke / split-5-spoke metallic alloy rim
 * - Separate brushed-steel brake rotor + fixed curved brake caliper
 */
export function buildWheelArchetype(
  radius: number,
  width: number
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
} {
  const rimR = radius * 0.70;
  const hw = width * 0.5;

  // 1. Profiled Rubber Tire via LatheGeometry (lathe axis Y -> rotated to X axle)
  const tireProfile = [
    new THREE.Vector2(rimR * 0.96, -hw * 0.86),
    new THREE.Vector2(rimR + (radius - rimR) * 0.45, -hw * 1.03),
    new THREE.Vector2(radius * 0.985, -hw * 0.94),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(radius * 0.985, hw * 0.94),
    new THREE.Vector2(rimR + (radius - rimR) * 0.45, hw * 1.03),
    new THREE.Vector2(rimR * 0.96, hw * 0.86),
    new THREE.Vector2(rimR * 0.93, hw * 0.80),
    new THREE.Vector2(rimR * 0.93, -hw * 0.80),
    new THREE.Vector2(rimR * 0.96, -hw * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 32);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();

  // 2. Concave Twin-5-Spoke (10-spoke) Alloy Wheel (hollow open barrel so rotor shows through)
  const rimParts: THREE.BufferGeometry[] = [];
  // Outer machined barrel ring (open tube)
  const barrelLip = new THREE.CylinderGeometry(rimR, rimR, width * 0.82, 28, 1, true);
  barrelLip.rotateZ(Math.PI / 2);
  rimParts.push(barrelLip);

  const innerLip = new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, width * 0.82, 28, 1, true);
  innerLip.rotateZ(Math.PI / 2);
  rimParts.push(innerLip);

  // Outer flange ring
  const outerFlange = new THREE.TorusGeometry(rimR * 0.97, 0.011, 8, 28);
  outerFlange.rotateY(Math.PI / 2);
  outerFlange.translate(width * 0.41, 0, 0);
  rimParts.push(outerFlange);

  const innerFlange = outerFlange.clone();
  innerFlange.translate(-width * 0.82, 0, 0);
  rimParts.push(innerFlange);

  // Center hub & lug cap
  const hub = new THREE.CylinderGeometry(radius * 0.17, radius * 0.19, width * 0.36, 16);
  hub.rotateZ(Math.PI / 2);
  hub.translate(width * 0.18, 0, 0);
  rimParts.push(hub);

  const centerNut = new THREE.CylinderGeometry(radius * 0.08, radius * 0.10, width * 0.42, 12);
  centerNut.rotateZ(Math.PI / 2);
  centerNut.translate(width * 0.21, 0, 0);
  rimParts.push(centerNut);

  // 5 Split-Y spokes (10 angled tapered spokes per wheel, replicated on both X faces slightly recessed)
  const spokeLen = rimR * 0.82;
  for (let s = 0; s < 5; s++) {
    const baseAngle = (s / 5) * Math.PI * 2;
    for (const pair of [-0.15, 0.15]) {
      const a = baseAngle + pair;
      const spoke = new THREE.BoxGeometry(0.024, spokeLen, radius * 0.068);
      spoke.translate(0, spokeLen * 0.5 + radius * 0.12, 0);
      spoke.rotateZ(pair < 0 ? 0.06 : -0.06); // slight concave dish
      spoke.rotateX(a);
      spoke.translate(width * 0.31, 0, 0);
      rimParts.push(spoke);
    }
  }
  // Mirror spoke face via right-handed rotateY(Math.PI) so normals stay outward on both faces
  const rightSpokeCount = rimParts.length;
  for (let idx = 6; idx < rightSpokeCount; idx++) {
    const mirrored = rimParts[idx].clone();
    mirrored.rotateY(Math.PI);
    rimParts.push(mirrored);
  }
  const mirroredHub = hub.clone();
  mirroredHub.rotateY(Math.PI);
  rimParts.push(mirroredHub);
  const mirroredNut = centerNut.clone();
  mirroredNut.rotateY(Math.PI);
  rimParts.push(mirroredNut);

  // 3. Cross-Drilled Steel Brake Disc (centered inside barrel)
  const rotor = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.14, 24);
  rotor.rotateZ(Math.PI / 2);

  // 4. Curved Fixed Brake Caliper (distinct from steel rotor)
  const caliper = new THREE.BoxGeometry(width * 0.28, radius * 0.30, radius * 0.17);
  caliper.rotateX(0.55);
  caliper.translate(0, radius * 0.38, -radius * 0.22);

  return {
    tireGeo,
    rimGeo: mergeNonIndexed(rimParts),
    brakeGeo: rotor,
    caliperGeo: caliper,
  };
}
