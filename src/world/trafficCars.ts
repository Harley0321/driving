import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type TrafficBodyStyle = 'sedan' | 'suv' | 'supercar' | 'coupe';

export interface TrafficCarSpec {
  id: string;
  style: TrafficBodyStyle;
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
    name: 'Executive Sport Sedan',
    paintHex: 0xcbd5e1,
    caliperHex: 0xdc2626,
    lengthM: 4.68,
    widthM: 1.84,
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
    name: 'Performance Luxury SUV',
    paintHex: 0x1e293b,
    caliperHex: 0xf59e0b,
    lengthM: 4.82,
    widthM: 1.94,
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
    name: 'Mid-Engine Supercar',
    paintHex: 0xdc2626,
    caliperHex: 0xfbbf24,
    lengthM: 4.52,
    widthM: 1.96,
    heightM: 1.16,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.32,
    groundClearanceM: 0.12,
    hasWing: true,
    quadExhaust: true,
  },
  {
    id: 'gt_coupe_sapphire',
    style: 'coupe',
    name: 'Grand Touring Coupe',
    paintHex: 0x1d4ed8,
    caliperHex: 0xe2e8f0,
    lengthM: 4.58,
    widthM: 1.88,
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
    name: 'Touring Crossover SUV',
    paintHex: 0xe2e8f0,
    caliperHex: 0x0284c7,
    lengthM: 4.74,
    widthM: 1.9,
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
    name: 'British Touring Saloon',
    paintHex: 0x065f46,
    caliperHex: 0xd97706,
    lengthM: 4.7,
    widthM: 1.84,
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
    name: 'Track Aero Coupe',
    paintHex: 0xd97706,
    caliperHex: 0x0f172a,
    lengthM: 4.5,
    widthM: 1.95,
    heightM: 1.15,
    wheelRadiusM: 0.34,
    wheelWidthM: 0.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.32,
    groundClearanceM: 0.12,
    hasWing: true,
    quadExhaust: true,
  },
  {
    id: 'coupe_graphite',
    style: 'coupe',
    name: 'Stealth Fastback GT',
    paintHex: 0x334155,
    caliperHex: 0xef4444,
    lengthM: 4.6,
    widthM: 1.88,
    heightM: 1.34,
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

/**
 * Computes realistic traffic vehicle light emission & asphalt light-pool visibility
 * based on biome darkness and weather conditions.
 */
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
      Math.max(0, (nightFactor * 0.85 + (isDusk ? 0.32 : 0) + (weatherId === 'fog' ? 0.25 : 0))).toFixed(2)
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

function extrudeProfile(
  shape: THREE.Shape,
  width: number,
  bevel: number
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.08, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Center extrusion around Z=0, then rotateY(+PI/2) so shape +X (front) -> -Z
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBodySilhouetteShape(spec: TrafficCarSpec): THREE.Shape {
  const halfL = spec.lengthM * 0.5;
  const rearX = -halfL;
  const frontX = halfL;
  // In 2D shape: +X = front (maps to -Z), -X = rear (maps to +Z)
  const frontAxleX = -spec.frontAxleZ;
  const rearAxleX = -spec.rearAxleZ;
  const archR = spec.wheelRadiusM + 0.085;
  const sillY = spec.groundClearanceM;

  const s = new THREE.Shape();
  s.moveTo(rearX + 0.06, sillY + 0.06);
  s.lineTo(rearAxleX - archR, sillY);
  s.absarc(rearAxleX, spec.wheelRadiusM - 0.02, archR, Math.PI, 0, true);
  s.lineTo(frontAxleX - archR, sillY);
  s.absarc(frontAxleX, spec.wheelRadiusM - 0.02, archR, Math.PI, 0, true);
  s.lineTo(frontX - 0.08, sillY - 0.02);

  if (spec.style === 'supercar') {
    s.quadraticCurveTo(frontX + 0.04, sillY + 0.24, frontX - 0.14, 0.56);
    s.quadraticCurveTo(frontX - 0.75, 0.72, 0.55, 0.78);
    s.lineTo(0.05, spec.heightM);
    s.quadraticCurveTo(-0.55, spec.heightM + 0.02, -1.35, 0.82);
    s.lineTo(rearX + 0.08, 0.78);
    s.lineTo(rearX, 0.52);
  } else if (spec.style === 'suv') {
    s.lineTo(frontX, 0.74);
    s.quadraticCurveTo(frontX - 0.12, 0.94, frontX - 0.92, 1.0);
    s.lineTo(0.45, spec.heightM);
    s.lineTo(-1.52, spec.heightM - 0.04);
    s.lineTo(rearX + 0.12, 1.02);
    s.lineTo(rearX + 0.02, 0.65);
  } else if (spec.style === 'coupe') {
    s.lineTo(frontX, 0.64);
    s.quadraticCurveTo(frontX - 0.22, 0.82, 0.65, 0.88);
    s.lineTo(0.02, spec.heightM);
    s.quadraticCurveTo(-0.68, spec.heightM - 0.02, -1.62, 0.88);
    s.lineTo(rearX + 0.06, 0.82);
    s.lineTo(rearX, 0.5);
  } else {
    // sedan
    s.lineTo(frontX, 0.66);
    s.quadraticCurveTo(frontX - 0.2, 0.84, 0.74, 0.89);
    s.lineTo(0.18, spec.heightM);
    s.lineTo(-0.92, spec.heightM - 0.02);
    s.lineTo(-1.58, 0.92);
    s.lineTo(rearX + 0.08, 0.86);
    s.lineTo(rearX, 0.52);
  }

  s.closePath();
  return s;
}

function createGlassGreenhouseShape(spec: TrafficCarSpec): THREE.Shape {
  const s = new THREE.Shape();
  if (spec.style === 'supercar') {
    s.moveTo(-1.24, 0.8);
    s.lineTo(-0.55, spec.heightM - 0.04);
    s.lineTo(0.05, spec.heightM - 0.04);
    s.lineTo(0.56, 0.79);
  } else if (spec.style === 'suv') {
    s.moveTo(-1.68, 1.01);
    s.lineTo(-1.46, spec.heightM - 0.09);
    s.lineTo(0.42, spec.heightM - 0.06);
    s.lineTo(0.95, 1.01);
  } else if (spec.style === 'coupe') {
    s.moveTo(-1.5, 0.88);
    s.lineTo(-0.68, spec.heightM - 0.06);
    s.lineTo(0.02, spec.heightM - 0.05);
    s.lineTo(0.64, 0.88);
  } else {
    s.moveTo(-1.48, 0.91);
    s.lineTo(-0.88, spec.heightM - 0.06);
    s.lineTo(0.16, spec.heightM - 0.05);
    s.lineTo(0.73, 0.9);
  }
  s.closePath();
  return s;
}

/**
 * Builds sculpted realistic vehicle geometry sets (body, tinted glasshouse, dark aero trim,
 * chrome details, and LED light clusters) for a given TrafficCarSpec.
 */
export function buildTrafficCarGeometries(
  spec: TrafficCarSpec
): TrafficBodyGeometrySet {
  const bodyParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const leftSigParts: THREE.BufferGeometry[] = [];
  const rightSigParts: THREE.BufferGeometry[] = [];

  // 1. Main sculpted body shell with beveled fenders & wheel arch cutouts
  const bodyGeo = extrudeProfile(createBodySilhouetteShape(spec), spec.widthM, 0.055);
  bodyParts.push(bodyGeo);

  // Side wing mirrors (sculpted capsules/boxes protruding slightly past doors)
  const mirrorX = spec.widthM * 0.5 + 0.07;
  const mirrorY = spec.style === 'suv' ? 1.06 : spec.style === 'supercar' ? 0.78 : 0.92;
  const mirrorZ = spec.style === 'supercar' ? -0.45 : -0.58;
  for (const side of [-1, 1]) {
    const mGeo = new THREE.BoxGeometry(0.15, 0.085, 0.14);
    mGeo.translate(side * mirrorX, mirrorY, mirrorZ);
    bodyParts.push(mGeo);
  }

  // Rear supercar GT wing or subtle lip spoiler
  if (spec.hasWing) {
    const wingY = 0.97;
    const wingZ = spec.lengthM * 0.5 - 0.24;
    const blade = new THREE.BoxGeometry(spec.widthM - 0.16, 0.04, 0.26);
    blade.rotateX(-0.08);
    blade.translate(0, wingY, wingZ);
    trimParts.push(blade);
    for (const sx of [-0.46, 0.46]) {
      const pylon = new THREE.BoxGeometry(0.05, 0.2, 0.16);
      pylon.translate(sx, wingY - 0.11, wingZ);
      trimParts.push(pylon);
    }
  }

  // 2. Tinted greenhouse glass (slightly wider than body at window beltline, inset from pillars)
  const glassGeo = extrudeProfile(
    createGlassGreenhouseShape(spec),
    spec.widthM - 0.08,
    0.015
  );

  // 3. Dark underbody tub / inner wheel-well liners / front splitter / grille / rear diffuser
  const underbody = new THREE.BoxGeometry(
    spec.widthM - 0.22,
    0.26,
    spec.lengthM - 0.36
  );
  underbody.translate(0, spec.groundClearanceM + 0.14, 0);
  trimParts.push(underbody);

  const frontZ = -spec.lengthM * 0.5;
  const rearZ = spec.lengthM * 0.5;

  // Front splitter & air intake grille
  const splitter = new THREE.BoxGeometry(spec.widthM - 0.06, 0.06, 0.26);
  splitter.translate(0, spec.groundClearanceM + 0.01, frontZ + 0.1);
  trimParts.push(splitter);

  const grille = new THREE.BoxGeometry(spec.widthM * 0.48, 0.2, 0.07);
  grille.translate(
    0,
    spec.style === 'suv' ? 0.56 : spec.style === 'supercar' ? 0.36 : 0.44,
    frontZ + 0.04
  );
  trimParts.push(grille);

  // Rear diffuser
  const diffuser = new THREE.BoxGeometry(spec.widthM - 0.16, 0.16, 0.18);
  diffuser.translate(0, spec.groundClearanceM + 0.08, rearZ - 0.07);
  trimParts.push(diffuser);

  // Rocker side skirts
  for (const side of [-1, 1]) {
    const skirt = new THREE.BoxGeometry(0.08, 0.08, spec.rearAxleZ - spec.frontAxleZ - 0.75);
    skirt.translate(side * (spec.widthM * 0.5 - 0.02), spec.groundClearanceM + 0.02, 0);
    trimParts.push(skirt);
  }

  // 4. Chrome/titanium exhaust tips & grille trim bar
  const exhaustOffsets = spec.quadExhaust
    ? [-0.58, -0.45, 0.45, 0.58]
    : [-0.52, 0.52];
  for (const ex of exhaustOffsets) {
    const pipe = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(ex, spec.groundClearanceM + 0.08, rearZ - 0.01);
    chromeParts.push(pipe);
  }

  // 5. Realistic LED Headlights (slanted DRL + inner projector clusters)
  const hlY = spec.style === 'suv' ? 0.68 : spec.style === 'supercar' ? 0.48 : 0.55;
  for (const side of [-1, 1]) {
    const mainLamp = new THREE.BoxGeometry(0.32, 0.09, 0.08);
    mainLamp.rotateY(side * -0.18);
    mainLamp.translate(side * (spec.widthM * 0.35), hlY, frontZ + 0.08);
    headParts.push(mainLamp);

    const drlBar = new THREE.BoxGeometry(0.36, 0.028, 0.07);
    drlBar.rotateY(side * -0.18);
    drlBar.translate(side * (spec.widthM * 0.35), hlY - 0.055, frontZ + 0.075);
    headParts.push(drlBar);
  }

  // 6. Realistic Wrap-around LED Taillights + center light bar
  const tlY = spec.style === 'suv' ? 0.84 : spec.style === 'supercar' ? 0.64 : 0.72;
  for (const side of [-1, 1]) {
    const tailCluster = new THREE.BoxGeometry(0.36, 0.08, 0.08);
    tailCluster.rotateY(side * 0.15);
    tailCluster.translate(side * (spec.widthM * 0.34), tlY, rearZ - 0.05);
    tailParts.push(tailCluster);
  }
  const centerBrakeBar = new THREE.BoxGeometry(spec.widthM * 0.55, 0.026, 0.05);
  centerBrakeBar.translate(0, tlY, rearZ - 0.03);
  tailParts.push(centerBrakeBar);

  // 7. Front & Rear Amber Turn Indicator / Hazard Clusters (Left = -X, Right = +X)
  for (const side of [-1, 1]) {
    const frontSig = new THREE.BoxGeometry(0.11, 0.036, 0.07);
    frontSig.rotateY(side * -0.22);
    frontSig.translate(side * (spec.widthM * 0.44), hlY - 0.03, frontZ + 0.12);

    const rearSig = new THREE.BoxGeometry(0.12, 0.042, 0.07);
    rearSig.rotateY(side * 0.2);
    rearSig.translate(side * (spec.widthM * 0.43), tlY - 0.04, rearZ - 0.07);

    if (side < 0) leftSigParts.push(frontSig, rearSig);
    else rightSigParts.push(frontSig, rearSig);
  }

  return {
    bodyGeo: mergeNonIndexed(bodyParts),
    glassGeo,
    trimGeo: mergeNonIndexed(trimParts),
    chromeGeo: mergeNonIndexed(chromeParts),
    headlightGeo: mergeNonIndexed(headParts),
    taillightGeo: mergeNonIndexed(tailParts),
    leftSignalGeo: mergeNonIndexed(leftSigParts),
    rightSignalGeo: mergeNonIndexed(rightSigParts),
  };
}

/**
 * Builds shared spinning wheel geometry (rubber tire + multi-spoke metallic alloy rim)
 * and non-spinning brake rotor/caliper geometry.
 */
export function buildWheelArchetype(
  radius: number,
  width: number
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
} {
  // Rubber tire with beveled outer sidewall ring
  const outerTire = new THREE.CylinderGeometry(radius, radius, width, 20, 1);
  outerTire.rotateZ(Math.PI / 2);

  // Metallic alloy rim (inner barrel + 5 star spokes + center hub)
  const rimParts: THREE.BufferGeometry[] = [];
  const rimR = radius * 0.68;
  const barrel = new THREE.CylinderGeometry(rimR, rimR, width * 0.84, 16, 1);
  barrel.rotateZ(Math.PI / 2);
  rimParts.push(barrel);

  const hub = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 0.98, 12);
  hub.rotateZ(Math.PI / 2);
  rimParts.push(hub);

  for (let s = 0; s < 5; s++) {
    const angle = (s / 5) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(width * 0.92, rimR * 1.85, radius * 0.09);
    spoke.rotateX(angle);
    rimParts.push(spoke);
  }

  // Brake disc + caliper (remains stationary while wheel spins)
  const rotor = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.25, 16);
  rotor.rotateZ(Math.PI / 2);

  return {
    tireGeo: outerTire,
    rimGeo: mergeNonIndexed(rimParts),
    brakeGeo: rotor,
  };
}
