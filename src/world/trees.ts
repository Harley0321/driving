import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BackgroundId, WeatherId} from '../types';

export type TreeSpecies =
  | 'pine'
  | 'broadleaf'
  | 'palm'
  | 'desert'
  | 'snow_pine'
  | 'winter_bare'
  | 'saguaro';

export interface TreeArchetype {
  species: TreeSpecies;
  variant: number;
  barkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  barkLodGeo: THREE.BufferGeometry;
  foliageLodGeo: THREE.BufferGeometry;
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
 * Selects realistic roadside tree species per biome, placement index, and weather.
 * Snow biomes strictly yield frosted winter trees/bare trunks (zero green foliage).
 * Desert biomes strictly yield saguaro cacti and dry desert scrub (zero green forest trees).
 */
export function getTreeSpeciesForBiome(
  backgroundId: BackgroundId,
  index: number,
  side: number,
  weatherId: WeatherId = 'clear'
): TreeSpecies {
  const hash = Math.abs((index * 37 + (side > 0 ? 11 : 5)) % 20);
  if (backgroundId === 'snow_peaks' || weatherId === 'snow') {
    return hash < 15 ? 'snow_pine' : 'winter_bare';
  }
  switch (backgroundId) {
    case 'desert_canyon':
      return hash < 11 ? 'saguaro' : 'desert';
    case 'coastal_pacific':
      return hash < 15 ? 'palm' : 'broadleaf';
    case 'mountain_pass':
      return hash < 17 ? 'pine' : 'broadleaf';
    case 'misty_valley':
      return hash < 14 ? 'pine' : 'broadleaf';
    case 'alpine_day':
      return hash < 12 ? 'pine' : 'broadleaf';
    case 'golden_sunset':
      return hash < 12 ? 'broadleaf' : 'pine';
    case 'night_city':
      return hash < 18 ? 'broadleaf' : 'palm';
    default:
      return hash < 13 ? 'pine' : 'broadleaf';
  }
}

/**
 * Atmospheric color multiplier for foliage cards across biomes and weather.
 */
export function getFoliageSeasonTint(
  backgroundId: BackgroundId,
  weatherId: WeatherId
): number {
  if (weatherId === 'snow' || backgroundId === 'snow_peaks') {
    return backgroundId === 'night_city' ? 0xb8cce0 : 0xf4f9ff;
  }
  switch (backgroundId) {
    case 'golden_sunset':
      return 0xf0c992;
    case 'night_city':
      return 0x7e94ab;
    case 'mountain_pass':
    case 'misty_valley':
      return 0xb6c9c1;
    case 'desert_canyon':
      return 0xead8b5;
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
export function computeTreeWindSwayInto(
  out: {rotX: number; rotZ: number},
  timeSec: number,
  phase: number,
  weatherId: WeatherId
): {rotX: number; rotZ: number} {
  const amp =
    weatherId === 'rain' ? 0.022 : weatherId === 'snow' ? 0.015 : 0.009;
  const speed = weatherId === 'rain' ? 2.4 : 1.45;
  out.rotZ = Math.sin(timeSec * speed + phase) * amp;
  out.rotX = Math.cos(timeSec * speed * 0.78 + phase * 1.3) * amp * 0.65;
  return out;
}

export function computeTreeWindSway(
  timeSec: number,
  phase: number,
  weatherId: WeatherId
): {rotX: number; rotZ: number} {
  return computeTreeWindSwayInto({rotX: 0, rotZ: 0}, timeSec, phase, weatherId);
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
  // 3-plane botanical rosette with gentle concave bow so silhouette never collapses edge-on
  for (const crossRot of [0, Math.PI * 0.34, Math.PI * 0.68]) {
    const card = new THREE.PlaneGeometry(width, height, 2, 2);
    const pos = card.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const bendZ = -Math.abs(x) * 0.22 + (y / Math.max(0.1, height)) * 0.1;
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

function addVolumetricCrownCore(
  parts: THREE.BufferGeometry[],
  center: THREE.Vector3,
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  aoDark: THREE.Color,
  aoBright: THREE.Color,
  seed: number
): void {
  const rand = mulberry32(seed);
  const sphere = new THREE.IcosahedronGeometry(1, 1);
  const pos = sphere.getAttribute('position') as THREE.BufferAttribute;
  const uv = sphere.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const jitter = 0.86 + rand() * 0.24;
    pos.setXYZ(i, vx * radiusX * jitter, vy * radiusY * jitter, vz * radiusZ * jitter);
    // Keep UVs inside the opaque center of the 512x512 foliage texture so core stays solid & leafy
    if (uv) {
      uv.setXY(i, 0.35 + (vx * 0.5 + 0.5) * 0.3, 0.35 + (vy * 0.5 + 0.5) * 0.3);
    }
  }
  sphere.computeVertexNormals();
  sphere.translate(center.x, center.y, center.z);
  parts.push(
    preparePart(
      sphere,
      aoDark,
      aoBright,
      center.y - radiusY,
      center.y + radiusY
    )
  );
}

function addLodCrossCard(
  parts: THREE.BufferGeometry[],
  centerY: number,
  width: number,
  height: number,
  aoDark: THREE.Color,
  aoBright: THREE.Color,
  offsetX = 0,
  offsetZ = 0,
  rotations = [0, Math.PI * 0.5]
): void {
  for (const angle of rotations) {
    const card = new THREE.PlaneGeometry(width, height, 1, 1);
    card.rotateY(angle);
    card.translate(offsetX, centerY, offsetZ);
    parts.push(
      preparePart(
        card,
        aoDark,
        aoBright,
        centerY - height * 0.5,
        centerY + height * 0.5
      )
    );
  }
}

function buildSingleTrunkLod(
  height: number,
  rBottom: number,
  rTop: number,
  topX: number,
  topZ: number,
  barkDark: THREE.Color,
  barkLight: THREE.Color
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  addSegment(
    parts,
    new THREE.Vector3(0, -0.15, 0),
    new THREE.Vector3(topX, height, topZ),
    rBottom,
    rTop,
    5,
    barkDark,
    barkLight
  );
  return mergeSafe(parts);
}

export function buildPineArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(1400 + variant * 97);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x8a7768);
  const barkLight = new THREE.Color(0xd2c2b2);
  const needleInner = new THREE.Color(0x637d65);
  const needleOuter = new THREE.Color(0xf2faec);

  const totalH = variant === 0 ? 7.8 : 6.9;
  const leanX = variant === 0 ? 0.14 : -0.18;
  const leanZ = variant === 0 ? -0.08 : 0.11;

  // Flared root buttresses + curved tapered main trunk
  const rootFlange = new THREE.CylinderGeometry(0.25, 0.46, 0.72, 8, 1);
  rootFlange.translate(0, 0.2, 0);
  barkParts.push(preparePart(rootFlange, barkDark, barkLight, -0.15, 0.56));

  const trunkSegs = 6;
  let prev = new THREE.Vector3(0, -0.15, 0);
  for (let s = 1; s <= trunkSegs; s++) {
    const t = s / trunkSegs;
    const next = new THREE.Vector3(
      leanX * t * t + (rand() - 0.5) * 0.04,
      -0.15 + t * totalH,
      leanZ * t * t + (rand() - 0.5) * 0.04
    );
    const rB = 0.26 * (1 - (s - 1) / trunkSegs) + 0.045;
    const rT = 0.26 * (1 - t) + 0.035;
    addSegment(barkParts, prev, next, rB, rT, 7, barkDark, barkLight);
    prev = next;
  }

  // Subtle shaded inner evergreen needle core cones for natural forest density
  for (let c = 0; c < 3; c++) {
    const frac = c / 2;
    const cy = 2.6 + frac * (totalH - 3.6);
    const spineX = leanX * Math.pow(cy / totalH, 2);
    const spineZ = leanZ * Math.pow(cy / totalH, 2);
    const rad = (1 - frac * 0.56) * 0.92;
    addVolumetricCrownCore(
      foliageParts,
      new THREE.Vector3(spineX, cy, spineZ),
      rad,
      0.95 - frac * 0.2,
      rad,
      needleInner,
      needleInner.clone().lerp(needleOuter, 0.45),
      1500 + variant * 31 + c * 17
    );
  }

  // Whorls of woody pine branches + angled radiating evergreen bough fans
  const tiers = 9;
  for (let tier = 0; tier < tiers; tier++) {
    const frac = tier / (tiers - 1);
    const y = 1.55 + frac * (totalH - 1.95);
    const spineX = leanX * Math.pow(y / totalH, 2);
    const spineZ = leanZ * Math.pow(y / totalH, 2);
    const tierRadius = (1 - frac * 0.8) * 2.1;
    const boughsInTier = tier < 4 ? 5 : tier < 7 ? 4 : 3;

    for (let b = 0; b < boughsInTier; b++) {
      const yaw =
        (b / boughsInTier) * Math.PI * 2 + tier * 0.72 + (rand() - 0.5) * 0.3;
      const dx = Math.cos(yaw);
      const dz = Math.sin(yaw);
      const branchLen = tierRadius * (0.86 + rand() * 0.26);
      const droop = -0.38 + frac * 0.56;

      const bStart = new THREE.Vector3(spineX, y, spineZ);
      const bEnd = new THREE.Vector3(
        spineX + dx * branchLen * 0.86,
        y + droop * 0.58,
        spineZ + dz * branchLen * 0.86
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

      const boughMid = new THREE.Vector3().lerpVectors(bStart, bEnd, 0.58);
      const boughW = 1.52 * (1 - frac * 0.52) + 0.36;
      const boughH = 1.3 * (1 - frac * 0.44) + 0.34;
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

      if (tier < 6) {
        addCrossFoliageCluster(
          foliageParts,
          bEnd,
          boughW * 0.76,
          boughH * 0.76,
          -0.25 + frac * 0.3,
          yaw + 0.38,
          needleInner.clone().lerp(needleOuter, 0.28),
          needleOuter
        );
      }
    }
  }

  // Crown spire tip
  addCrossFoliageCluster(
    foliageParts,
    new THREE.Vector3(leanX, totalH - 0.1, leanZ),
    0.85,
    1.38,
    0.05,
    rand() * Math.PI,
    needleInner,
    needleOuter
  );

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(
    lodFoliageParts,
    totalH * 0.48,
    3.1,
    totalH * 0.58,
    needleInner,
    needleOuter,
    leanX * 0.35,
    leanZ * 0.35
  );
  addLodCrossCard(
    lodFoliageParts,
    totalH * 0.78,
    1.85,
    totalH * 0.36,
    needleInner,
    needleOuter,
    leanX * 0.8,
    leanZ * 0.8
  );

  return {
    species: 'pine',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(
      totalH * 0.88,
      0.26,
      0.06,
      leanX * 0.85,
      leanZ * 0.85,
      barkDark,
      barkLight
    ),
    foliageLodGeo: mergeSafe(lodFoliageParts),
  };
}

export function buildBroadleafArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(2500 + variant * 131);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x887a6e);
  const barkLight = new THREE.Color(0xd1c5b6);
  const leafDark = new THREE.Color(0x66805c);
  const leafBright = new THREE.Color(0xf8fdef);

  // Flared root collar + organic curved 2-segment lower trunk
  const collar = new THREE.CylinderGeometry(0.28, 0.49, 0.72, 8, 1);
  collar.translate(0, 0.18, 0);
  barkParts.push(preparePart(collar, barkDark, barkLight, -0.15, 0.55));

  const midTrunk = new THREE.Vector3(
    variant === 0 ? -0.05 : 0.06,
    1.15,
    variant === 0 ? 0.04 : -0.05
  );
  addSegment(
    barkParts,
    new THREE.Vector3(0, -0.15, 0),
    midTrunk,
    0.3,
    0.24,
    8,
    barkDark,
    barkLight
  );

  const forkPos = new THREE.Vector3(
    variant === 0 ? 0.08 : -0.1,
    2.32,
    variant === 0 ? -0.06 : 0.08
  );
  addSegment(barkParts, midTrunk, forkPos, 0.24, 0.19, 8, barkDark, barkLight);

  // Central shaded canopy core so deciduous crown reads lush and solid from all angles
  addVolumetricCrownCore(
    foliageParts,
    new THREE.Vector3(forkPos.x, forkPos.y + 1.85, forkPos.z),
    1.42,
    1.28,
    1.38,
    leafDark,
    leafDark.clone().lerp(leafBright, 0.55),
    2700 + variant * 43
  );

  // 5 asymmetric spreading primary limbs -> secondary twigs -> curved leaf cluster rosettes
  const limbCount = 5;
  for (let l = 0; l < limbCount; l++) {
    const yaw = (l / limbCount) * Math.PI * 2 + variant * 0.55 + (rand() - 0.5) * 0.28;
    const spread = 1.2 + rand() * 0.55;
    const limbHeight = 1.25 + rand() * 0.72;
    const limbEnd = new THREE.Vector3(
      forkPos.x + Math.cos(yaw) * spread,
      forkPos.y + limbHeight,
      forkPos.z + Math.sin(yaw) * spread
    );
    addSegment(barkParts, forkPos, limbEnd, 0.13, 0.065, 6, barkDark, barkLight);

    addVolumetricCrownCore(
      foliageParts,
      limbEnd,
      0.78,
      0.66,
      0.78,
      leafDark,
      leafDark.clone().lerp(leafBright, 0.68),
      2800 + variant * 71 + l * 19
    );

    for (const subOffset of [-0.55, 0.52]) {
      const subYaw = yaw + subOffset;
      const subEnd = new THREE.Vector3(
        limbEnd.x + Math.cos(subYaw) * (0.9 + rand() * 0.45),
        limbEnd.y + 0.65 + rand() * 0.55,
        limbEnd.z + Math.sin(subYaw) * (0.9 + rand() * 0.45)
      );
      addSegment(barkParts, limbEnd, subEnd, 0.06, 0.025, 5, barkDark, barkLight);

      addCrossFoliageCluster(
        foliageParts,
        subEnd,
        2.2 + rand() * 0.45,
        1.9 + rand() * 0.4,
        (rand() - 0.5) * 0.55,
        subYaw,
        leafDark,
        leafBright
      );
    }

    addCrossFoliageCluster(
      foliageParts,
      limbEnd,
      2.3,
      2.0,
      (rand() - 0.5) * 0.4,
      yaw + 0.4,
      leafDark,
      leafBright
    );
  }

  // Central upper crown limb + dense top leaf dome
  const crownTop = new THREE.Vector3(
    forkPos.x + (rand() - 0.5) * 0.24,
    forkPos.y + 2.65,
    forkPos.z + (rand() - 0.5) * 0.24
  );
  addSegment(barkParts, forkPos, crownTop, 0.11, 0.04, 6, barkDark, barkLight);
  addCrossFoliageCluster(
    foliageParts,
    crownTop,
    2.48,
    2.15,
    0.15,
    rand() * Math.PI,
    leafDark.clone().lerp(leafBright, 0.35),
    leafBright
  );

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(
    lodFoliageParts,
    forkPos.y + 1.55,
    4.6,
    3.85,
    leafDark,
    leafBright,
    forkPos.x,
    forkPos.z,
    [0, Math.PI / 3, (Math.PI * 2) / 3]
  );

  return {
    species: 'broadleaf',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(
      forkPos.y + 0.65,
      0.32,
      0.16,
      forkPos.x,
      forkPos.z,
      barkDark,
      barkLight
    ),
    foliageLodGeo: mergeSafe(lodFoliageParts),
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
  const segsLen = 8;
  const geo = new THREE.PlaneGeometry(width, length, 2, segsLen);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length));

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

  const barkDark = new THREE.Color(0x917f6d);
  const barkLight = new THREE.Color(0xdccbb6);
  const frondDark = new THREE.Color(0x6e8558);
  const frondBright = new THREE.Color(0xf4fce6);

  const height = variant === 0 ? 7.2 : 6.3;
  const curveX = variant === 0 ? 0.85 : -0.76;
  const curveZ = variant === 0 ? -0.36 : 0.44;

  const baseFlare = new THREE.CylinderGeometry(0.24, 0.39, 0.72, 8, 1);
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

  // Fibrous crown shaft collar & coconut cluster beneath palm fronds
  const crownCap = new THREE.CylinderGeometry(0.18, 0.25, 0.42, 8, 1);
  crownCap.translate(crownOrigin.x, crownOrigin.y - 0.12, crownOrigin.z);
  barkParts.push(
    preparePart(crownCap, barkDark, barkLight, crownOrigin.y - 0.35, crownOrigin.y + 0.12)
  );

  // Lower drooping whorl (8 fronds)
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2 + variant * 0.4 + (rand() - 0.5) * 0.18;
    const frond = createArchedPalmFrond(
      2.7 + rand() * 0.35,
      1.22,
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
      2.3 + rand() * 0.25,
      1.08,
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
      1.5,
      0.74,
      -0.75,
      i * Math.PI + 0.5,
      frondDark.clone().lerp(frondBright, 0.5),
      frondBright
    );
    frond.translate(crownOrigin.x, crownOrigin.y + 0.14, crownOrigin.z);
    foliageParts.push(frond);
  }

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(
    lodFoliageParts,
    crownOrigin.y + 0.15,
    4.6,
    2.1,
    frondDark,
    frondBright,
    crownOrigin.x,
    crownOrigin.z,
    [0, Math.PI / 3, (Math.PI * 2) / 3]
  );

  return {
    species: 'palm',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(
      crownOrigin.y,
      0.24,
      0.13,
      crownOrigin.x,
      crownOrigin.z,
      barkDark,
      barkLight
    ),
    foliageLodGeo: mergeSafe(lodFoliageParts),
  };
}

export function buildDesertArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(4900 + variant * 89);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x6e5b49);
  const barkLight = new THREE.Color(0xc4b099);
  const scrubDark = new THREE.Color(0x8e7c58);
  const scrubBright = new THREE.Color(0xdac79c);

  const fork = new THREE.Vector3(variant === 0 ? 0.16 : -0.14, 1.18, 0.08);
  addSegment(
    barkParts,
    new THREE.Vector3(0, -0.15, 0),
    fork,
    0.22,
    0.13,
    6,
    barkDark,
    barkLight
  );

  for (let b = 0; b < 4; b++) {
    const yaw = (b / 4) * Math.PI * 2 + variant * 0.8 + (rand() - 0.5) * 0.4;
    const elbow = new THREE.Vector3(
      fork.x + Math.cos(yaw) * (0.58 + rand() * 0.25),
      fork.y + 0.72 + rand() * 0.35,
      fork.z + Math.sin(yaw) * (0.58 + rand() * 0.25)
    );
    addSegment(barkParts, fork, elbow, 0.1, 0.055, 5, barkDark, barkLight);

    const tip = new THREE.Vector3(
      elbow.x + Math.cos(yaw + 0.45) * 0.44,
      elbow.y + 0.76 + rand() * 0.45,
      elbow.z + Math.sin(yaw + 0.45) * 0.44
    );
    addSegment(barkParts, elbow, tip, 0.05, 0.025, 5, barkDark, barkLight);

    addVolumetricCrownCore(
      foliageParts,
      tip,
      0.52,
      0.38,
      0.52,
      scrubDark,
      scrubBright,
      5000 + variant * 41 + b * 17
    );
    addCrossFoliageCluster(
      foliageParts,
      tip,
      1.45 + rand() * 0.3,
      1.1 + rand() * 0.25,
      (rand() - 0.5) * 0.45,
      yaw,
      scrubDark,
      scrubBright
    );
    addCrossFoliageCluster(
      foliageParts,
      elbow,
      1.18,
      0.92,
      0.2,
      yaw + 0.7,
      scrubDark,
      scrubBright
    );
  }

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(
    lodFoliageParts,
    2.25,
    3.1,
    1.85,
    scrubDark,
    scrubBright,
    fork.x,
    fork.z,
    [0, Math.PI * 0.5]
  );

  return {
    species: 'desert',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(1.9, 0.22, 0.08, fork.x, fork.z, barkDark, barkLight),
    foliageLodGeo: mergeSafe(lodFoliageParts),
  };
}

/**
 * Snow-laden alpine conifer with frosty ice-blue/white boughs and zero green leaves.
 */
export function buildSnowPineArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(5500 + variant * 97);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x63554b);
  const barkLight = new THREE.Color(0xc4ccd4);
  const frostInner = new THREE.Color(0x8899ad);
  const frostOuter = new THREE.Color(0xf8fbff);

  const totalH = variant === 0 ? 7.6 : 6.5;
  const leanX = variant === 0 ? 0.1 : -0.14;
  const leanZ = variant === 0 ? -0.06 : 0.09;

  const rootFlange = new THREE.CylinderGeometry(0.24, 0.45, 0.72, 8, 1);
  rootFlange.translate(0, 0.2, 0);
  barkParts.push(preparePart(rootFlange, barkDark, barkLight, -0.15, 0.56));

  const trunkSegs = 6;
  let prev = new THREE.Vector3(0, -0.15, 0);
  for (let s = 1; s <= trunkSegs; s++) {
    const t = s / trunkSegs;
    const next = new THREE.Vector3(
      leanX * t * t + (rand() - 0.5) * 0.03,
      -0.15 + t * totalH,
      leanZ * t * t + (rand() - 0.5) * 0.03
    );
    const rB = 0.25 * (1 - (s - 1) / trunkSegs) + 0.04;
    const rT = 0.25 * (1 - t) + 0.03;
    addSegment(barkParts, prev, next, rB, rT, 7, barkDark, barkLight);
    prev = next;
  }

  for (let c = 0; c < 3; c++) {
    const frac = c / 2;
    const cy = 2.4 + frac * (totalH - 3.3);
    const spineX = leanX * Math.pow(cy / totalH, 2);
    const spineZ = leanZ * Math.pow(cy / totalH, 2);
    const rad = (1 - frac * 0.56) * 0.88;
    addVolumetricCrownCore(
      foliageParts,
      new THREE.Vector3(spineX, cy, spineZ),
      rad,
      0.9 - frac * 0.18,
      rad,
      frostInner,
      frostInner.clone().lerp(frostOuter, 0.68),
      5600 + variant * 31 + c * 17
    );
  }

  const tiers = 9;
  for (let tier = 0; tier < tiers; tier++) {
    const frac = tier / (tiers - 1);
    const y = 1.45 + frac * (totalH - 1.85);
    const spineX = leanX * Math.pow(y / totalH, 2);
    const spineZ = leanZ * Math.pow(y / totalH, 2);
    const tierRadius = (1 - frac * 0.82) * 2.0;
    const boughsInTier = tier < 4 ? 5 : tier < 7 ? 4 : 3;

    for (let b = 0; b < boughsInTier; b++) {
      const yaw = (b / boughsInTier) * Math.PI * 2 + tier * 0.72 + (rand() - 0.5) * 0.28;
      const dx = Math.cos(yaw);
      const dz = Math.sin(yaw);
      const branchLen = tierRadius * (0.85 + rand() * 0.25);
      const droop = -0.44 + frac * 0.52;

      const bStart = new THREE.Vector3(spineX, y, spineZ);
      const bEnd = new THREE.Vector3(
        spineX + dx * branchLen * 0.86,
        y + droop * 0.58,
        spineZ + dz * branchLen * 0.86
      );
      addSegment(
        barkParts,
        bStart,
        bEnd,
        0.052 * (1 - frac * 0.5),
        0.018,
        5,
        barkDark,
        barkLight
      );

      const boughMid = new THREE.Vector3().lerpVectors(bStart, bEnd, 0.58);
      const boughW = 1.48 * (1 - frac * 0.52) + 0.34;
      const boughH = 1.24 * (1 - frac * 0.44) + 0.32;
      addCrossFoliageCluster(
        foliageParts,
        boughMid,
        boughW,
        boughH,
        -0.58 + frac * 0.34,
        yaw,
        frostInner,
        frostOuter
      );
    }
  }

  addCrossFoliageCluster(
    foliageParts,
    new THREE.Vector3(leanX, totalH - 0.08, leanZ),
    0.8,
    1.28,
    0.04,
    rand() * Math.PI,
    frostInner,
    frostOuter
  );

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(
    lodFoliageParts,
    totalH * 0.48,
    3.0,
    totalH * 0.56,
    frostInner,
    frostOuter,
    leanX * 0.35,
    leanZ * 0.35
  );

  return {
    species: 'snow_pine',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(
      totalH * 0.88,
      0.25,
      0.06,
      leanX * 0.85,
      leanZ * 0.85,
      barkDark,
      barkLight
    ),
    foliageLodGeo: mergeSafe(lodFoliageParts),
  };
}

/**
 * Leafless winter birch/oak branches with delicate frost tips (zero green foliage).
 */
export function buildWinterBareArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(6100 + variant * 113);
  const barkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const barkDark = new THREE.Color(0x524c48);
  const barkLight = new THREE.Color(0xc9d2dc);
  const frostDark = new THREE.Color(0xa6b8cc);
  const frostLight = new THREE.Color(0xf4f8fc);

  const collar = new THREE.CylinderGeometry(0.24, 0.42, 0.65, 8, 1);
  collar.translate(0, 0.16, 0);
  barkParts.push(preparePart(collar, barkDark, barkLight, -0.15, 0.5));

  const fork = new THREE.Vector3(variant === 0 ? 0.08 : -0.1, 2.2, 0.04);
  addSegment(barkParts, new THREE.Vector3(0, -0.15, 0), fork, 0.25, 0.15, 7, barkDark, barkLight);

  const limbs = 5;
  for (let l = 0; l < limbs; l++) {
    const yaw = (l / limbs) * Math.PI * 2 + variant * 0.6;
    const limbEnd = new THREE.Vector3(
      fork.x + Math.cos(yaw) * (1.25 + rand() * 0.45),
      fork.y + 1.35 + rand() * 0.65,
      fork.z + Math.sin(yaw) * (1.25 + rand() * 0.45)
    );
    addSegment(barkParts, fork, limbEnd, 0.11, 0.045, 5, barkDark, barkLight);

    for (const subOff of [-0.5, 0.5]) {
      const sy = yaw + subOff;
      const tip = new THREE.Vector3(
        limbEnd.x + Math.cos(sy) * (0.85 + rand() * 0.35),
        limbEnd.y + 0.72 + rand() * 0.48,
        limbEnd.z + Math.sin(sy) * (0.85 + rand() * 0.35)
      );
      addSegment(barkParts, limbEnd, tip, 0.042, 0.014, 4, barkDark, barkLight);
      addCrossFoliageCluster(
        foliageParts,
        tip,
        0.9,
        0.72,
        (rand() - 0.5) * 0.4,
        sy,
        frostDark,
        frostLight
      );
    }
  }

  const lodFoliageParts: THREE.BufferGeometry[] = [];
  addLodCrossCard(lodFoliageParts, fork.y + 1.4, 2.6, 2.1, frostDark, frostLight, fork.x, fork.z);

  return {
    species: 'winter_bare',
    variant,
    barkGeo: mergeSafe(barkParts),
    foliageGeo: mergeSafe(foliageParts),
    barkLodGeo: buildSingleTrunkLod(fork.y + 0.8, 0.25, 0.12, fork.x, fork.z, barkDark, barkLight),
    foliageLodGeo: mergeSafe(lodFoliageParts),
  };
}

/**
 * Multi-arm pleated desert Saguaro cactus silhouette.
 */
export function buildSaguaroArchetype(variant: number): TreeArchetype {
  const rand = mulberry32(6700 + variant * 73);
  const cactusParts: THREE.BufferGeometry[] = [];
  const capParts: THREE.BufferGeometry[] = [];

  const cactusDark = new THREE.Color(0x3f5e36);
  const cactusLight = new THREE.Color(0x7c985a);
  const tipTint = new THREE.Color(0x8aa364);

  const mainH = variant === 0 ? 4.6 : 3.9;
  const trunkR = 0.25;

  // Main column + rounded top dome
  const mainCol = new THREE.CylinderGeometry(trunkR * 0.88, trunkR, mainH, 10, 1);
  mainCol.translate(0, mainH * 0.5 - 0.18, 0);
  cactusParts.push(preparePart(mainCol, cactusDark, cactusLight, -0.18, mainH));

  const mainCap = new THREE.SphereGeometry(trunkR * 0.88, 10, 6);
  mainCap.translate(0, mainH - 0.18, 0);
  cactusParts.push(preparePart(mainCap, cactusLight, tipTint, mainH - 0.5, mainH + 0.2));

  const armCount = variant === 0 ? 3 : 2;
  for (let a = 0; a < armCount; a++) {
    const yaw = a * ((Math.PI * 2) / armCount) + variant * 0.9 + (rand() - 0.5) * 0.3;
    const dx = Math.cos(yaw);
    const dz = Math.sin(yaw);
    const attachY = 1.45 + a * 0.58;
    const outDist = 0.72 + rand() * 0.24;
    const armRise = 1.15 + rand() * 0.55;
    const rArm = 0.17;

    const p0 = new THREE.Vector3(dx * 0.1, attachY, dz * 0.1);
    const p1 = new THREE.Vector3(dx * outDist, attachY + 0.14, dz * outDist);
    const p2 = new THREE.Vector3(dx * (outDist + 0.06), attachY + armRise, dz * (outDist + 0.06));

    addSegment(cactusParts, p0, p1, rArm, rArm * 0.96, 8, cactusDark, cactusLight);
    addSegment(cactusParts, p1, p2, rArm * 0.96, rArm * 0.88, 8, cactusDark, cactusLight);

    const elbowCap = new THREE.SphereGeometry(rArm * 0.96, 8, 5);
    elbowCap.translate(p1.x, p1.y, p1.z);
    cactusParts.push(preparePart(elbowCap, cactusDark, cactusLight, p1.y - 0.2, p1.y + 0.2));

    const topCap = new THREE.SphereGeometry(rArm * 0.88, 8, 5);
    topCap.translate(p2.x, p2.y, p2.z);
    cactusParts.push(preparePart(topCap, cactusLight, tipTint, p2.y - 0.2, p2.y + 0.2));
  }

  // Tiny tiny bloom crown accent at cactus crest (kept minimal so saguaro reads cleanly)
  const crest = new THREE.CylinderGeometry(0.14, 0.2, 0.16, 6, 1);
  crest.translate(0, mainH - 0.02, 0);
  capParts.push(preparePart(crest, cactusLight, tipTint, mainH - 0.1, mainH + 0.1));

  const lodTrunk = buildSingleTrunkLod(mainH, trunkR, trunkR * 0.85, 0, 0, cactusDark, cactusLight);
  const lodCap = new THREE.CylinderGeometry(0.16, 0.22, 0.2, 6, 1);
  lodCap.translate(0, mainH * 0.9, 0);

  return {
    species: 'saguaro',
    variant,
    barkGeo: mergeSafe(cactusParts),
    foliageGeo: mergeSafe(capParts),
    barkLodGeo: lodTrunk,
    foliageLodGeo: preparePart(lodCap, cactusLight, tipTint, 0, mainH),
  };
}

export function buildAllTreeArchetypes(): Record<TreeSpecies, TreeArchetype[]> {
  return {
    pine: [buildPineArchetype(0), buildPineArchetype(1)],
    broadleaf: [buildBroadleafArchetype(0), buildBroadleafArchetype(1)],
    palm: [buildPalmArchetype(0), buildPalmArchetype(1)],
    desert: [buildDesertArchetype(0), buildDesertArchetype(1)],
    snow_pine: [buildSnowPineArchetype(0), buildSnowPineArchetype(1)],
    winter_bare: [buildWinterBareArchetype(0), buildWinterBareArchetype(1)],
    saguaro: [buildSaguaroArchetype(0), buildSaguaroArchetype(1)],
  };
}

export interface BushArchetype {
  variant: number;
  foliageGeo: THREE.BufferGeometry;
}

export function buildBushArchetypes(): BushArchetype[] {
  const archetypes: BushArchetype[] = [];
  for (let variant = 0; variant < 2; variant++) {
    const rand = mulberry32(6200 + variant * 107);
    const parts: THREE.BufferGeometry[] = [];
    const bushDark = new THREE.Color(0x607a52);
    const bushBright = new THREE.Color(0xf4fce8);

    const lobeCount = variant === 0 ? 4 : 5;
    for (let i = 0; i < lobeCount; i++) {
      const yaw = (i / lobeCount) * Math.PI * 2 + rand() * 0.4;
      const dist = i === 0 ? 0 : 0.35 + rand() * 0.25;
      const cx = Math.cos(yaw) * dist;
      const cz = Math.sin(yaw) * dist;
      const cy = i === 0 ? 0.48 : 0.34 + rand() * 0.14;
      const r = i === 0 ? 0.52 : 0.38 + rand() * 0.14;

      addVolumetricCrownCore(
        parts,
        new THREE.Vector3(cx, cy, cz),
        r,
        r * 0.78,
        r,
        bushDark,
        bushDark.clone().lerp(bushBright, 0.7),
        6300 + variant * 53 + i * 19
      );
      addCrossFoliageCluster(
        parts,
        new THREE.Vector3(cx, cy + 0.05, cz),
        r * 2.55,
        r * 2.1,
        (rand() - 0.5) * 0.4,
        yaw,
        bushDark,
        bushBright
      );
    }

    archetypes.push({
      variant,
      foliageGeo: mergeSafe(parts),
    });
  }
  return archetypes;
}

