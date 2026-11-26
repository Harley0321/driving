import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BackgroundId, WeatherId} from '../types';

export type TreeSpecies = 'pine' | 'broadleaf' | 'palm' | 'desert';

export interface TreeArchetype {
  species: TreeSpecies;
  variant: number;
  barkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Selects realistic roadside tree species per biome & placement index.
 */
export function getTreeSpeciesForBiome(
  backgroundId: BackgroundId,
  index: number,
  side: number
): TreeSpecies {
  const hash = Math.abs((index * 37 + (side > 0 ? 11 : 5)) % 20);
  switch (backgroundId) {
    case 'coastal_pacific':
      return hash < 14 ? 'palm' : 'pine';
    case 'alpine_day':
      return hash < 16 ? 'pine' : 'broadleaf';
    case 'misty_valley':
      return hash < 13 ? 'pine' : 'broadleaf';
    case 'golden_sunset':
      return hash < 12 ? 'broadleaf' : 'pine';
    case 'night_city':
      return hash < 17 ? 'broadleaf' : 'pine';
    case 'desert_canyon':
      return 'desert';
  }
}

/**
 * Atmospheric color multiplier for foliage cards across biomes and weather.
 */
export function getFoliageSeasonTint(
  backgroundId: BackgroundId,
  weatherId: WeatherId
): number {
  if (weatherId === 'snow') {
    return backgroundId === 'night_city' ? 0x99b3cc : 0xe4f0fa;
  }
  switch (backgroundId) {
    case 'golden_sunset':
      return 0xf0c992;
    case 'night_city':
      return 0x7e94ab;
    case 'misty_valley':
      return 0xb6c9c1;
    case 'desert_canyon':
      return 0xd6cea8;
    case 'coastal_pacific':
      return weatherId === 'fog' || weatherId === 'rain' ? 0xb5cac6 : 0xf4fff6;
    case 'alpine_day':
    default:
      return weatherId === 'fog' || weatherId === 'rain' ? 0xb4c7be : 0xf7fff7;
  }
}

/**
 * Gentle organic wind sway pitch/roll (radians) for roadside trees.
 */
export function computeTreeWindSway(
  timeSec: number,
  phase: number,
  weatherId: WeatherId
): {rotX: number; rotZ: number} {
  const amp =
    weatherId === 'rain' ? 0.022 : weatherId === 'snow' ? 0.015 : 0.009;
  const speed = weatherId === 'rain' ? 2.4 : 1.45;
  return {
    rotZ: Math.sin(timeSec * speed + phase) * amp,
    rotX: Math.cos(timeSec * speed * 0.78 + phase * 1.3) * amp * 0.65,
  };
}

/**
 * Normalizes any geometry to non-indexed with position, normal, uv, and vertex color
 * gradient (ambient occlusion from bottom/inner to top/outer) before merging.
 */
function preparePart(
  src: THREE.BufferGeometry,
  colorBottom: THREE.Color,
  colorTop: THREE.Color,
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  src.dispose();
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  if (!geo.getAttribute('uv')) {
    const uvs = new Float32Array(pos.count * 2);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.001, maxY - minY);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - minY) / span));
    tmp.copy(colorBottom).lerp(colorTop, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function mergeSafe(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function addSegment(
  parts: THREE.BufferGeometry[],
  start: THREE.Vector3,
  end: THREE.Vector3,
  rBottom: number,
  rTop: number,
  radialSegs: number,
  colBottom: THREE.Color,
  colTop: THREE.Color
): void {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 0.01) return;
  const cyl = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegs, 1);
  cyl.translate(0, len * 0.5, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  cyl.applyQuaternion(quat);
  cyl.translate(start.x, start.y, start.z);
  const minY = Math.min(start.y, end.y);
  const maxY = Math.max(start.y, end.y);
  parts.push(preparePart(cyl, colBottom, colTop, minY, maxY));
}

function addCrossFoliageCluster(
  parts: THREE.BufferGeometry[],
  center: THREE.Vector3,
  width: number,
  height: number,
  tiltPitch: number,
  yaw: number,
  aoDark: THREE.Color,
  aoBright: THREE.Color
): void {
  for (const crossRot of [0, Math.PI * 0.42]) {
    const card = new THREE.PlaneGeometry(width, height, 2, 2);
    // Slight natural V-fold curvature across the card so it catches directional light from all sides
    const pos = card.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const bendZ = -Math.abs(x) * 0.18 + (y / Math.max(0.1, height)) * 0.08;
      pos.setZ(i, bendZ);
    }
    card.computeVertexNormals();
    card.rotateX(tiltPitch);
    card.rotateY(yaw + crossRot);
    card.translate(center.x, center.y, center.z);
    parts.push(
      preparePart(
        card,
        aoDark,
        aoBright,
        center.y - height * 0.5,
        center.y + height * 0.5
      )
    );
  }
}

export function buildPineArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(1400 + variant * 97);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x6e5c4f);
  const barkLight = new THREE.Color(0xc2b0a0);
  const needleInner = new THREE.Color(0x526956);
  const needleOuter = new THREE.Color(0xe6f5e3);

  const totalH = variant === 0 ? 7.3 : 6.5;
  const leanX = (variant === 0 ? 0.14 : -0.18);
  const leanZ = (variant === 0 ? -0.08 : 0.11);

  // Flared root buttresses + curved tapered main trunk
  const rootFlange = new THREE.CylinderGeometry(0.24, 0.42, 0.65, 7, 1);
  rootFlange.translate(0, 0.18, 0);
  barkParts.push(preparePart(rootFlange, barkDark, barkLight, -0.15, 0.5));

  const trunkSegs = 5;
  let prev = new THREE.Vector3(0, -0.15, 0);
  for (let s = 1; s <= trunkSegs; s++) {
    const t = s / trunkSegs;
    const next = new THREE.Vector3(
      leanX * t * t + (rand() - 0.5) * 0.04,
      -0.15 + t * totalH,
      leanZ * t * t + (rand() - 0.5) * 0.04
    );
    const rB = 0.25 * (1 - (s - 1) / trunkSegs) + 0.045;
    const rT = 0.25 * (1 - t) + 0.035;
    addSegment(barkParts, prev, next, rB, rT, 7, barkDark, barkLight);
    prev = next;
  }

  // Whorls of woody pine branches + angled radiating evergreen bough cards
  const tiers = 7;
  for (let tier = 0; tier < tiers; tier++) {
    const frac = tier / (tiers - 1);
    const y = 1.65 + frac * (totalH - 2.1);
    const spineX = leanX * Math.pow(y / totalH, 2);
    const spineZ = leanZ * Math.pow(y / totalH, 2);
    const tierRadius = (1 - frac * 0.78) * 1.95;
    const boughsInTier = tier < 3 ? 5 : tier < 5 ? 4 : 3;

    for (let b = 0; b < boughsInTier; b++) {
      const yaw =
        (b / boughsInTier) * Math.PI * 2 + tier * 0.72 + (rand() - 0.5) * 0.3;
      const dx = Math.cos(yaw);
      const dz = Math.sin(yaw);
      const branchLen = tierRadius * (0.85 + rand() * 0.28);
      const droop = -0.35 + frac * 0.55;

      const bStart = new THREE.Vector3(spineX, y, spineZ);
      const bEnd = new THREE.Vector3(
        spineX + dx * branchLen * 0.85,
        y + droop * 0.6,
        spineZ + dz * branchLen * 0.85
      );
      addSegment(
        barkParts,
        bStart,
        bEnd,
        0.055 * (1 - frac * 0.5),
        0.02,
        5,
        barkDark,
        barkLight
      );

      // Primary bough fan angled along branch
      const boughMid = new THREE.Vector3().lerpVectors(bStart, bEnd, 0.62);
      const boughW = 1.45 * (1 - frac * 0.48) + 0.35;
      const boughH = 1.25 * (1 - frac * 0.42) + 0.35;
      addCrossFoliageCluster(
        foliageParts,
        boughMid,
        boughW,
        boughH,
        -0.55 + frac * 0.35,
        yaw,
        needleInner,
        needleOuter
      );

      // Outer sunlit needle tip fan
      if (tier < 5) {
        addCrossFoliageCluster(
          foliageParts,
          bEnd,
          boughW * 0.78,
          boughH * 0.78,
          -0.25 + frac * 0.3,
          yaw + 0.35,
          needleInner.clone().lerp(needleOuter, 0.25),
          needleOuter
        );
      }
    }
  }

  // Crown spire tip
  addCrossFoliageCluster(
    foliageParts,
    new THREE.Vector3(leanX, totalH - 0.15, leanZ),
    0.85,
    1.35,
    0.05,
    rand() * Math.PI,
    needleInner,
    needleOuter
  );

  return {
    species: 'pine',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
  };
}

export function buildBroadleafArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(2500 + variant * 131);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x695e54);
  const barkLight = new THREE.Color(0xbdb1a4);
  const leafDark = new THREE.Color(0x52664f);
  const leafBright = new THREE.Color(0xf2faea);

  // Flared root collar + lower trunk
  const collar = new THREE.CylinderGeometry(0.28, 0.46, 0.65, 8, 1);
  collar.translate(0, 0.16, 0);
  barkParts.push(preparePart(collar, barkDark, barkLight, -0.15, 0.5));

  const forkPos = new THREE.Vector3(
    variant === 0 ? 0.08 : -0.1,
    2.25,
    variant === 0 ? -0.05 : 0.08
  );
  addSegment(
    barkParts,
    new THREE.Vector3(0, -0.15, 0),
    forkPos,
    0.29,
    0.19,
    8,
    barkDark,
    barkLight
  );

  // 4 asymmetric spreading primary limbs -> secondary twigs -> intersecting leaf cluster fans
  const limbCount = 4;
  for (let l = 0; l < limbCount; l++) {
    const yaw = (l / limbCount) * Math.PI * 2 + variant * 0.55 + (rand() - 0.5) * 0.3;
    const spread = 1.15 + rand() * 0.55;
    const limbHeight = 1.35 + rand() * 0.65;
    const limbEnd = new THREE.Vector3(
      forkPos.x + Math.cos(yaw) * spread,
      forkPos.y + limbHeight,
      forkPos.z + Math.sin(yaw) * spread
    );
    addSegment(barkParts, forkPos, limbEnd, 0.13, 0.065, 6, barkDark, barkLight);

    // 2 sub-branches per primary limb
    for (const subOffset of [-0.55, 0.52]) {
      const subYaw = yaw + subOffset;
      const subEnd = new THREE.Vector3(
        limbEnd.x + Math.cos(subYaw) * (0.85 + rand() * 0.45),
        limbEnd.y + 0.7 + rand() * 0.55,
        limbEnd.z + Math.sin(subYaw) * (0.85 + rand() * 0.45)
      );
      addSegment(barkParts, limbEnd, subEnd, 0.06, 0.025, 5, barkDark, barkLight);

      addCrossFoliageCluster(
        foliageParts,
        subEnd,
        2.15 + rand() * 0.45,
        1.85 + rand() * 0.4,
        (rand() - 0.5) * 0.55,
        subYaw,
        leafDark,
        leafBright
      );
    }

    // Mid-limb leaf cluster
    addCrossFoliageCluster(
      foliageParts,
      limbEnd,
      2.25,
      1.95,
      (rand() - 0.5) * 0.4,
      yaw + 0.4,
      leafDark,
      leafBright
    );
  }

  // Central upper crown limb + dense top leaf dome
  const crownTop = new THREE.Vector3(
    forkPos.x + (rand() - 0.5) * 0.25,
    forkPos.y + 2.55,
    forkPos.z + (rand() - 0.5) * 0.25
  );
  addSegment(barkParts, forkPos, crownTop, 0.11, 0.04, 6, barkDark, barkLight);
  addCrossFoliageCluster(
    foliageParts,
    crownTop,
    2.4,
    2.1,
    0.15,
    rand() * Math.PI,
    leafDark.clone().lerp(leafBright, 0.35),
    leafBright
  );

  return {
    species: 'broadleaf',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
  };
}

function createArchedPalmFrond(
  length: number,
  width: number,
  pitchAngle: number,
  yawAngle: number,
  aoDark: THREE.Color,
  aoBright: THREE.Color
): THREE.BufferGeometry {
  const segsLen = 7;
  const geo = new THREE.PlaneGeometry(width, length, 2, segsLen);
  // Shift plane so base is at y=0 and tip extends along +Y before bending
  geo.translate(0, length * 0.5, 0);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length));

    // Parabolic arch extending outward along +Z and drooping at tip, plus V-fold across X
    const forwardZ = Math.sin(t * Math.PI * 0.62) * length * 0.88;
    const archY =
      Math.sin(t * Math.PI * 0.65) * length * 0.46 - Math.pow(t, 2.2) * length * 0.52;
    const vFold = -Math.abs(x) * 0.28;
    pos.setXYZ(i, x, archY + vFold, forwardZ);
  }
  geo.computeVertexNormals();
  geo.rotateX(pitchAngle);
  geo.rotateY(yawAngle);
  return preparePart(geo, aoDark, aoBright, -length * 0.35, length * 0.45);
}

export function buildPalmArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(3700 + variant * 113);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x7c6a58);
  const barkLight = new THREE.Color(0xd2bfa9);
  const frondDark = new THREE.Color(0x5b7049);
  const frondBright = new THREE.Color(0xeefae0);

  const height = variant === 0 ? 7.0 : 6.1;
  const curveX = variant === 0 ? 0.82 : -0.74;
  const curveZ = variant === 0 ? -0.35 : 0.42;

  const baseFlare = new THREE.CylinderGeometry(0.24, 0.37, 0.7, 8, 1);
  baseFlare.translate(0, 0.18, 0);
  barkParts.push(preparePart(baseFlare, barkDark, barkLight, -0.15, 0.55));

  const segs = 7;
  let prev = new THREE.Vector3(0, -0.15, 0);
  for (let s = 1; s <= segs; s++) {
    const t = s / segs;
    const swayCurve = Math.sin(t * Math.PI * 0.68);
    const next = new THREE.Vector3(
      curveX * swayCurve,
      -0.15 + t * height,
      curveZ * swayCurve
    );
    const rB = 0.23 * (1 - ((s - 1) / segs) * 0.42);
    const rT = 0.23 * (1 - t * 0.42);
    addSegment(barkParts, prev, next, rB, rT, 8, barkDark, barkLight);
    prev = next;
  }

  const crownOrigin = prev.clone();

  // Lower drooping whorl (7 fronds)
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + variant * 0.4 + (rand() - 0.5) * 0.18;
    const frond = createArchedPalmFrond(
      2.65 + rand() * 0.35,
      1.18,
      0.16 + rand() * 0.14,
      yaw,
      frondDark,
      frondBright
    );
    frond.translate(crownOrigin.x, crownOrigin.y, crownOrigin.z);
    foliageParts.push(frond);
  }

  // Upper sunlit whorl (6 higher fronds)
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * Math.PI * 2 + 0.45 + variant * 0.35;
    const frond = createArchedPalmFrond(
      2.25 + rand() * 0.25,
      1.05,
      -0.28 + rand() * 0.12,
      yaw,
      frondDark.clone().lerp(frondBright, 0.35),
      frondBright
    );
    frond.translate(crownOrigin.x, crownOrigin.y + 0.08, crownOrigin.z);
    foliageParts.push(frond);
  }

  // Two young central crown shoots
  for (let i = 0; i < 2; i++) {
    const frond = createArchedPalmFrond(
      1.45,
      0.72,
      -0.75,
      i * Math.PI + 0.5,
      frondDark.clone().lerp(frondBright, 0.5),
      frondBright
    );
    frond.translate(crownOrigin.x, crownOrigin.y + 0.14, crownOrigin.z);
    foliageParts.push(frond);
  }

  return {
    species: 'palm',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
  };
}

export function buildDesertArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(4900 + variant * 89);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x6e5b49);
  const barkLight = new THREE.Color(0xc4b099);
  const scrubDark = new THREE.Color(0x6d7452);
  const scrubBright = new THREE.Color(0xe6ebc8);

  const fork = new THREE.Vector3(variant === 0 ? 0.16 : -0.14, 1.15, 0.08);
  addSegment(
    barkParts,
    new THREE.Vector3(0, -0.15, 0),
    fork,
    0.2,
    0.13,
    6,
    barkDark,
    barkLight
  );

  for (let b = 0; b < 3; b++) {
    const yaw = (b / 3) * Math.PI * 2 + variant * 0.8 + (rand() - 0.5) * 0.4;
    const elbow = new THREE.Vector3(
      fork.x + Math.cos(yaw) * (0.55 + rand() * 0.25),
      fork.y + 0.75 + rand() * 0.35,
      fork.z + Math.sin(yaw) * (0.55 + rand() * 0.25)
    );
    addSegment(barkParts, fork, elbow, 0.1, 0.055, 5, barkDark, barkLight);

    const tip = new THREE.Vector3(
      elbow.x + Math.cos(yaw + 0.45) * 0.42,
      elbow.y + 0.78 + rand() * 0.45,
      elbow.z + Math.sin(yaw + 0.45) * 0.42
    );
    addSegment(barkParts, elbow, tip, 0.05, 0.025, 5, barkDark, barkLight);

    addCrossFoliageCluster(
      foliageParts,
      tip,
      1.45 + rand() * 0.3,
      1.15 + rand() * 0.25,
      (rand() - 0.5) * 0.45,
      yaw,
      scrubDark,
      scrubBright
    );
    addCrossFoliageCluster(
      foliageParts,
      elbow,
      1.2,
      0.95,
      0.2,
      yaw + 0.7,
      scrubDark,
      scrubBright
    );
  }

  return {
    species: 'desert',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
  };
}

export function buildAllTreeArchetypes(): Record<TreeSpecies, TreeArchetype[]> {
  return {
    pine: [buildPineArchetype(0), buildPineArchetype(1)],
    broadleaf: [buildBroadleafArchetype(0), buildBroadleafArchetype(1)],
    palm: [buildPalmArchetype(0), buildPalmArchetype(1)],
    desert: [buildDesertArchetype(0), buildDesertArchetype(1)],
  };
}
