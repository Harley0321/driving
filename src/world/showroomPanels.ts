import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {TrafficBodyGeometrySet, TrafficCarSpec} from './trafficCars';

export interface ShowroomOpenPanelsState {
  doors: boolean;
  hood: boolean;
  trunk: boolean;
}

export type ShowroomPanelKey = keyof ShowroomOpenPanelsState;

export interface ShowroomPanelAnimState {
  doors: number;
  hood: number;
  trunk: number;
}

export interface ShowroomArticulatedPanels {
  staticBodyGeo: THREE.BufferGeometry;
  staticGlassGeo: THREE.BufferGeometry;
  leftDoorBodyGeo: THREE.BufferGeometry | null;
  leftDoorGlassGeo: THREE.BufferGeometry | null;
  leftDoorPivot: [number, number, number];
  rightDoorBodyGeo: THREE.BufferGeometry | null;
  rightDoorGlassGeo: THREE.BufferGeometry | null;
  rightDoorPivot: [number, number, number];
  hoodBodyGeo: THREE.BufferGeometry | null;
  hoodPivot: [number, number, number];
  trunkBodyGeo: THREE.BufferGeometry | null;
  trunkGlassGeo: THREE.BufferGeometry | null;
  trunkPivot: [number, number, number];
  interiorDarkGeo: THREE.BufferGeometry;
  bayMetalGeo: THREE.BufferGeometry;
  bayAccentGeo: THREE.BufferGeometry;
  dispose: () => void;
}

type PanelBucketName = 'static' | 'leftDoor' | 'rightDoor' | 'hood' | 'trunk';

interface BucketArrays {
  positions: number[];
  normals: number[];
  uvs: number[];
}

function createBucketArrays(): BucketArrays {
  return {positions: [], normals: [], uvs: []};
}

function appendTriangle(
  bucket: BucketArrays,
  pos: THREE.BufferAttribute,
  norm: THREE.BufferAttribute | undefined,
  uv: THREE.BufferAttribute | undefined,
  i0: number,
  i1: number,
  i2: number
): void {
  const x0 = pos.getX(i0);
  const y0 = pos.getY(i0);
  const z0 = pos.getZ(i0);
  const x1 = pos.getX(i1);
  const y1 = pos.getY(i1);
  const z1 = pos.getZ(i1);
  const x2 = pos.getX(i2);
  const y2 = pos.getY(i2);
  const z2 = pos.getZ(i2);

  bucket.positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);

  if (norm) {
    bucket.normals.push(
      norm.getX(i0),
      norm.getY(i0),
      norm.getZ(i0),
      norm.getX(i1),
      norm.getY(i1),
      norm.getZ(i1),
      norm.getX(i2),
      norm.getY(i2),
      norm.getZ(i2)
    );
  } else {
    const ux = x1 - x0;
    const uy = y1 - y0;
    const uz = z1 - z0;
    const vx = x2 - x0;
    const vy = y2 - y0;
    const vz = z2 - z0;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    bucket.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }

  if (uv) {
    bucket.uvs.push(
      uv.getX(i0),
      uv.getY(i0),
      uv.getX(i1),
      uv.getY(i1),
      uv.getX(i2),
      uv.getY(i2)
    );
  } else {
    bucket.uvs.push(0, 0, 1, 0, 0, 1);
  }
}

function finalizeBucketGeometry(
  bucket: BucketArrays,
  allowEmpty = false
): THREE.BufferGeometry | null {
  if (bucket.positions.length === 0) {
    if (!allowEmpty) return null;
    const empty = new THREE.BufferGeometry();
    empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
    return empty;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(bucket.positions, 3)
  );
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function splitGeometryByBounds(
  source: THREE.BufferGeometry,
  classify: (cx: number, cy: number, cz: number) => PanelBucketName
): Record<PanelBucketName, BucketArrays> {
  const buckets: Record<PanelBucketName, BucketArrays> = {
    static: createBucketArrays(),
    leftDoor: createBucketArrays(),
    rightDoor: createBucketArrays(),
    hood: createBucketArrays(),
    trunk: createBucketArrays(),
  };
  const pos = source.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos || pos.count === 0) return buckets;
  const norm = source.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = source.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const idx = source.getIndex();

  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
    const cy = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
    const cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
    const bucket = classify(cx, cy, cz);
    appendTriangle(buckets[bucket], pos, norm, uv, i0, i1, i2);
  }
  return buckets;
}

function normalizeAndMerge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
    return g;
  }
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (g !== p) p.dispose();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    const fallback = new THREE.BufferGeometry();
    fallback.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    fallback.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    fallback.setAttribute('uv', new THREE.Float32BufferAttribute([], 2));
    return fallback;
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function addBox(
  target: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): void {
  const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d));
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  target.push(g);
}

/**
 * Builds recessed cabin interior and engine/cargo bay hardware tucked well inside
 * each vehicle's outer envelope so zero meshes bleed through when panels are closed.
 */
export function buildShowroomInteriorAndBays(spec: TrafficCarSpec): {
  interiorDarkGeo: THREE.BufferGeometry;
  bayMetalGeo: THREE.BufferGeometry;
  bayAccentGeo: THREE.BufferGeometry;
} {
  const darkParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  const halfW = spec.widthM * 0.5;
  const halfL = spec.lengthM * 0.5;
  const frontZ = -halfL;
  const rearZ = halfL;
  const gc = spec.groundClearanceM;
  const frontR = spec.frontWheelRadiusM ?? spec.wheelRadiusM;
  const rearR = spec.rearWheelRadiusM ?? spec.wheelRadiusM;
  const floorY = gc + 0.14;
  const cabinCenterZ = (spec.frontAxleZ + spec.rearAxleZ) * 0.5 + (spec.cabinShiftZ ?? 0) * 0.25;
  const cabinHalfW = Math.max(0.46, halfW * 0.60);
  const cabinSpanZ = Math.max(0.76, (spec.rearAxleZ - spec.frontAxleZ) * 0.44);
  const seatTopY = Math.min(spec.heightM * 0.68, floorY + (spec.style === 'suv' ? 0.64 : 0.48));
  const seatBackH = Math.max(0.24, seatTopY - (floorY + 0.14));

  // Recessed cabin tub & center tunnel
  addBox(darkParts, cabinHalfW * 2, 0.05, cabinSpanZ, 0, floorY, cabinCenterZ);
  addBox(darkParts, 0.20, 0.16, cabinSpanZ * 0.92, 0, floorY + 0.09, cabinCenterZ);

  // Sculpted dual sport bucket seats (safely inset from doors and roof)
  for (const side of [-1, 1]) {
    const sx = side * Math.min(0.35, cabinHalfW * 0.56);
    addBox(darkParts, 0.34, 0.08, 0.42, sx, floorY + 0.09, cabinCenterZ + 0.04);
    addBox(
      darkParts,
      0.32,
      seatBackH,
      0.09,
      sx,
      floorY + 0.14 + seatBackH * 0.48,
      cabinCenterZ + 0.22,
      -0.22,
      0,
      0
    );
    addBox(
      accentParts,
      0.16,
      seatBackH * 0.66,
      0.03,
      sx,
      floorY + 0.18 + seatBackH * 0.45,
      cabinCenterZ + 0.18,
      -0.22,
      0,
      0
    );
  }

  // Sculpted dashboard cowl & steering wheel on driver left side
  const dashZ = cabinCenterZ - cabinSpanZ * 0.42;
  const dashY = Math.min(spec.heightM * 0.56, floorY + 0.34);
  addBox(darkParts, cabinHalfW * 1.82, 0.14, 0.22, 0, dashY, dashZ);
  addBox(metalParts, 0.26, 0.05, 0.04, -Math.min(0.35, cabinHalfW * 0.56), dashY + 0.06, dashZ + 0.06);
  const wheelRing = new THREE.TorusGeometry(0.125, 0.016, 8, 20);
  wheelRing.rotateX(0.32);
  wheelRing.translate(-Math.min(0.35, cabinHalfW * 0.56), dashY + 0.03, dashZ + 0.16);
  darkParts.push(wheelRing);

  // Engine bay vs Frunk / Cargo bay
  const isMidEngine = spec.style === 'supercar';
  const frontBayZ = Math.min(spec.frontAxleZ + 0.05, frontZ + 0.85);
  const frontBayFloorY = Math.max(gc + 0.18, frontR * 0.72);
  const rearBayZ = Math.max(spec.rearAxleZ - 0.04, rearZ - 0.85);
  const rearBayFloorY = Math.max(gc + 0.20, rearR * 0.74);
  const bayWidth = Math.max(0.58, halfW * 0.74);

  const buildEngineHardware = (centerZ: number, baseY: number) => {
    // Dark engine bay surround tub
    addBox(darkParts, bayWidth, 0.06, 0.62, 0, baseY, centerZ);
    // Cast alloy engine block & dual cam / plenum covers
    addBox(metalParts, 0.46, 0.16, 0.44, 0, baseY + 0.09, centerZ);
    for (const side of [-1, 1]) {
      addBox(accentParts, 0.14, 0.06, 0.38, side * 0.15, baseY + 0.19, centerZ, 0, 0, side * -0.14);
      // Carbon/billet airbox & intake runner stacks
      addBox(darkParts, 0.08, 0.04, 0.32, side * 0.27, baseY + 0.14, centerZ);
    }
    // Strut tower X-brace
    addBox(metalParts, bayWidth * 0.88, 0.025, 0.035, 0, baseY + 0.22, centerZ - 0.14, 0, 0.26, 0);
    addBox(metalParts, bayWidth * 0.88, 0.025, 0.035, 0, baseY + 0.22, centerZ + 0.14, 0, -0.26, 0);
  };

  const buildCargoTub = (centerZ: number, baseY: number) => {
    addBox(darkParts, bayWidth, 0.05, 0.56, 0, baseY, centerZ);
    addBox(darkParts, 0.04, 0.14, 0.54, -bayWidth * 0.48, baseY + 0.07, centerZ);
    addBox(darkParts, 0.04, 0.14, 0.54, bayWidth * 0.48, baseY + 0.07, centerZ);
    addBox(accentParts, bayWidth * 0.72, 0.015, 0.03, 0, baseY + 0.035, centerZ + 0.24);
  };

  if (isMidEngine) {
    buildCargoTub(frontBayZ, frontBayFloorY);
    buildEngineHardware(rearBayZ, rearBayFloorY);
  } else {
    buildEngineHardware(frontBayZ, frontBayFloorY);
    buildCargoTub(rearBayZ, rearBayFloorY);
  }

  return {
    interiorDarkGeo: normalizeAndMerge(darkParts),
    bayMetalGeo: normalizeAndMerge(metalParts),
    bayAccentGeo: normalizeAndMerge(accentParts),
  };
}

/**
 * Splits a showroom car's painted body and cabin glass non-destructively into static shell
 * plus articulated left door, right door, front hood, and rear trunk/engine decklid.
 */
export function partitionShowroomArticulatedPanels(
  geoSet: TrafficBodyGeometrySet,
  spec: TrafficCarSpec
): ShowroomArticulatedPanels {
  const halfW = spec.widthM * 0.5;
  const halfL = spec.lengthM * 0.5;
  const frontZ = -halfL;
  const rearZ = halfL;
  const gc = spec.groundClearanceM;
  const frontR = spec.frontWheelRadiusM ?? spec.wheelRadiusM;
  const rearR = spec.rearWheelRadiusM ?? spec.wheelRadiusM;

  const doorFrontZ = spec.frontAxleZ + frontR * 0.78;
  const doorRearZ = Math.max(doorFrontZ + 0.42, spec.rearAxleZ - rearR * 0.78);
  const doorMinY = gc + 0.13;
  const doorMaxY = spec.heightM * 0.88;
  const doorMinAbsX = halfW * 0.56;

  const hoodFrontZ = frontZ + 0.14;
  const hoodRearZ = Math.min(doorFrontZ + 0.24, spec.frontAxleZ + 0.52);
  const hoodMinY = Math.max(gc + 0.28, frontR * 1.20);
  const hoodMaxY = spec.heightM * 0.78;

  const isHatchOrSuv = spec.style === 'suv' || spec.style === 'hatchback';
  const trunkFrontZ = Math.max(doorRearZ - 0.10, spec.rearAxleZ - 0.44);
  const trunkRearZ = rearZ - 0.12;
  const trunkMinY = Math.max(gc + 0.30, rearR * 1.24);
  const trunkMaxY = spec.heightM * (isHatchOrSuv ? 0.95 : 0.86);

  const classifyBody = (cx: number, cy: number, cz: number): PanelBucketName => {
    if (
      cx < -doorMinAbsX &&
      cy >= doorMinY &&
      cy <= doorMaxY &&
      cz >= doorFrontZ &&
      cz <= doorRearZ
    ) {
      return 'leftDoor';
    }
    if (
      cx > doorMinAbsX &&
      cy >= doorMinY &&
      cy <= doorMaxY &&
      cz >= doorFrontZ &&
      cz <= doorRearZ
    ) {
      return 'rightDoor';
    }
    if (
      Math.abs(cx) <= halfW * 0.64 &&
      cy >= hoodMinY &&
      cy <= hoodMaxY &&
      cz >= hoodFrontZ &&
      cz <= hoodRearZ
    ) {
      return 'hood';
    }
    if (
      Math.abs(cx) <= halfW * 0.62 &&
      cy >= trunkMinY &&
      cy <= trunkMaxY &&
      cz >= trunkFrontZ &&
      cz <= trunkRearZ
    ) {
      return 'trunk';
    }
    return 'static';
  };

  const classifyGlass = (cx: number, _cy: number, cz: number): PanelBucketName => {
    if (cx < -halfW * 0.48 && cz >= doorFrontZ && cz <= doorRearZ) {
      return 'leftDoor';
    }
    if (cx > halfW * 0.48 && cz >= doorFrontZ && cz <= doorRearZ) {
      return 'rightDoor';
    }
    if (isHatchOrSuv && Math.abs(cx) <= halfW * 0.58 && cz >= doorRearZ + 0.10) {
      return 'trunk';
    }
    return 'static';
  };

  const bodyBuckets = splitGeometryByBounds(geoSet.bodyGeo, classifyBody);
  const glassBuckets = splitGeometryByBounds(geoSet.glassGeo, classifyGlass);

  const staticBodyGeo = finalizeBucketGeometry(bodyBuckets.static, true)!;
  const staticGlassGeo = finalizeBucketGeometry(glassBuckets.static, true)!;
  const leftDoorBodyGeo = finalizeBucketGeometry(bodyBuckets.leftDoor);
  const leftDoorGlassGeo = finalizeBucketGeometry(glassBuckets.leftDoor);
  const rightDoorBodyGeo = finalizeBucketGeometry(bodyBuckets.rightDoor);
  const rightDoorGlassGeo = finalizeBucketGeometry(glassBuckets.rightDoor);
  const hoodBodyGeo = finalizeBucketGeometry(bodyBuckets.hood);
  const trunkBodyGeo = finalizeBucketGeometry(bodyBuckets.trunk);
  const trunkGlassGeo = finalizeBucketGeometry(glassBuckets.trunk);

  const leftDoorPivot: [number, number, number] = [
    -halfW * 0.88,
    gc + 0.42,
    doorFrontZ,
  ];
  const rightDoorPivot: [number, number, number] = [
    halfW * 0.88,
    gc + 0.42,
    doorFrontZ,
  ];
  const hoodPivot: [number, number, number] = [
    0,
    Math.min(spec.heightM * 0.68, hoodMinY + 0.22),
    hoodRearZ,
  ];
  const trunkPivot: [number, number, number] = [
    0,
    isHatchOrSuv
      ? Math.min(spec.heightM * 0.90, trunkMaxY - 0.06)
      : Math.min(spec.heightM * 0.72, trunkMinY + 0.20),
    isHatchOrSuv ? Math.min(trunkFrontZ + 0.12, rearZ - 0.48) : trunkFrontZ,
  ];

  const bays = buildShowroomInteriorAndBays(spec);

  return {
    staticBodyGeo,
    staticGlassGeo,
    leftDoorBodyGeo,
    leftDoorGlassGeo,
    leftDoorPivot,
    rightDoorBodyGeo,
    rightDoorGlassGeo,
    rightDoorPivot,
    hoodBodyGeo,
    hoodPivot,
    trunkBodyGeo,
    trunkGlassGeo,
    trunkPivot,
    interiorDarkGeo: bays.interiorDarkGeo,
    bayMetalGeo: bays.bayMetalGeo,
    bayAccentGeo: bays.bayAccentGeo,
    dispose: () => {
      staticBodyGeo.dispose();
      staticGlassGeo.dispose();
      leftDoorBodyGeo?.dispose();
      leftDoorGlassGeo?.dispose();
      rightDoorBodyGeo?.dispose();
      rightDoorGlassGeo?.dispose();
      hoodBodyGeo?.dispose();
      trunkBodyGeo?.dispose();
      trunkGlassGeo?.dispose();
      bays.interiorDarkGeo.dispose();
      bays.bayMetalGeo.dispose();
      bays.bayAccentGeo.dispose();
    },
  };
}

export interface ShowroomPanelGroupRig {
  leftDoorGroup: THREE.Group | null;
  rightDoorGroup: THREE.Group | null;
  hoodGroup: THREE.Group | null;
  trunkGroup: THREE.Group | null;
}

/**
 * Applies smooth articulated door (dihedral for supercars, wide swing for GT/sedan/SUV),
 * front hood, and rear trunk/liftgate rotations from normalized [0..1] anim progress.
 */
export function applyShowroomPanelPose(
  rig: ShowroomPanelGroupRig,
  spec: TrafficCarSpec,
  anim: ShowroomPanelAnimState
): void {
  const doorT = Math.max(0, Math.min(1, anim.doors));
  const hoodT = Math.max(0, Math.min(1, anim.hood));
  const trunkT = Math.max(0, Math.min(1, anim.trunk));
  const isDihedral = spec.style === 'supercar';
  const isHatchOrSuv = spec.style === 'suv' || spec.style === 'hatchback';

  if (rig.leftDoorGroup) {
    if (isDihedral) {
      rig.leftDoorGroup.rotation.set(-doorT * 0.44, -doorT * 0.46, doorT * 0.22);
    } else {
      rig.leftDoorGroup.rotation.set(0, -doorT * 0.88, 0);
    }
  }
  if (rig.rightDoorGroup) {
    if (isDihedral) {
      rig.rightDoorGroup.rotation.set(-doorT * 0.44, doorT * 0.46, -doorT * 0.22);
    } else {
      rig.rightDoorGroup.rotation.set(0, doorT * 0.88, 0);
    }
  }
  if (rig.hoodGroup) {
    rig.hoodGroup.rotation.set(hoodT * 0.62, 0, 0);
  }
  if (rig.trunkGroup) {
    rig.trunkGroup.rotation.set(-trunkT * (isHatchOrSuv ? 0.82 : 0.66), 0, 0);
  }
}
