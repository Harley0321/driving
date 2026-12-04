import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BackgroundId} from '../types';
import {mulberry32} from './trees';

export type BuildingArchetypeId =
  | 'glass_tower'
  | 'brick_midrise'
  | 'limestone_deco'
  | 'modern_residential'
  | 'retail_plaza';

export type BuildingFacadeKind =
  | 'curtain_wall'
  | 'warm_brick'
  | 'limestone'
  | 'charcoal_modern';

export interface BuildingArchetypeBundle {
  id: BuildingArchetypeId;
  facadeKind: BuildingFacadeKind;
  facadeGeo: THREE.BufferGeometry;
  storefrontGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
  roofGeo: THREE.BufferGeometry;
  widthX: number;
  depthZ: number;
  heightY: number;
  partCount: number;
}

export interface SkylineLightingConfig {
  litNight: boolean;
  emissiveIntensity: number;
}

export const BUILDING_ARCHETYPE_ORDER: BuildingArchetypeId[] = [
  'glass_tower',
  'brick_midrise',
  'limestone_deco',
  'modern_residential',
  'retail_plaza',
];

export type SkylineLayerId = 'near' | 'middle' | 'outer' | 'distant';

export interface DistantSkylineTowerPlacement {
  layer: SkylineLayerId;
  layerIndex: 0 | 1 | 2 | 3;
  angleRad: number;
  distanceM: number;
  heightM: number;
  widthM: number;
  depthM: number;
  geometryVariant: 0 | 1 | 2 | 3;
  warmWindows: boolean;
}

const DISTANT_SKYLINE_LAYER_SPECS: ReadonlyArray<{
  id: SkylineLayerId;
  count: number;
  phase: number;
  minDistanceM: number;
  maxDistanceM: number;
  minHeightM: number;
  maxHeightM: number;
  minWidthM: number;
  maxWidthM: number;
}> = [
  {
    id: 'near',
    count: 42,
    phase: 0,
    minDistanceM: 148,
    maxDistanceM: 181,
    minHeightM: 18,
    maxHeightM: 66,
    minWidthM: 7.5,
    maxWidthM: 14.5,
  },
  {
    id: 'middle',
    count: 54,
    phase: 0.43,
    minDistanceM: 210,
    maxDistanceM: 272,
    minHeightM: 22,
    maxHeightM: 78,
    minWidthM: 7.0,
    maxWidthM: 16.0,
  },
  {
    id: 'outer',
    count: 66,
    phase: 0.17,
    minDistanceM: 292,
    maxDistanceM: 374,
    minHeightM: 19,
    maxHeightM: 70,
    minWidthM: 6.0,
    maxWidthM: 15.0,
  },
  {
    id: 'distant',
    count: 78,
    phase: 0.59,
    minDistanceM: 390,
    maxDistanceM: 482,
    minHeightM: 15,
    maxHeightM: 52,
    minWidthM: 6.0,
    maxWidthM: 13.5,
  },
];

/**
 * Builds a deterministic, four-depth urban skyline. The road-facing corridor stays
 * open; additional depth bands increase the city's perceived scale without adding
 * draw calls because RoadWorld batches these placements into the same eight pools.
 */
export function createDistantSkylineLayout(seed = 8801): DistantSkylineTowerPlacement[] {
  const rand = mulberry32(seed);
  const placements: DistantSkylineTowerPlacement[] = [];

  for (let layerIndex = 0; layerIndex < DISTANT_SKYLINE_LAYER_SPECS.length; layerIndex++) {
    const spec = DISTANT_SKYLINE_LAYER_SPECS[layerIndex];
    for (let i = 0; i < spec.count; i++) {
      const angleRad = ((i + spec.phase) / spec.count) * Math.PI * 2;
      // Preserve a clear opening on the forward and rear road axes.
      if (Math.abs(Math.cos(angleRad)) > 0.96) continue;

      const widthM = spec.minWidthM + rand() * (spec.maxWidthM - spec.minWidthM);
      placements.push({
        layer: spec.id,
        layerIndex: layerIndex as 0 | 1 | 2 | 3,
        angleRad,
        distanceM: spec.minDistanceM + rand() * (spec.maxDistanceM - spec.minDistanceM),
        heightM: spec.minHeightM + rand() * (spec.maxHeightM - spec.minHeightM),
        widthM,
        depthM: widthM * (0.62 + rand() * 0.42),
        geometryVariant: Math.floor(rand() * 4) as 0 | 1 | 2 | 3,
        warmWindows: rand() > 0.72,
      });
    }
  }

  return placements;
}

/** Number of skyline depth bands retained at each graphics tier. */
export function getSkylineLayerLimit(tier: 'low' | 'medium' | 'high' | 'ultra'): number {
  switch (tier) {
    case 'low':
      return 1;
    case 'medium':
      return 2;
    case 'high':
      return 3;
    case 'ultra':
      return 4;
  }
}

export function getBuildingArchetypeForPlot(
  plotIndex: number,
  side: number
): BuildingArchetypeId {
  const idx = Math.abs(plotIndex * 7 + (side > 0 ? 2 : 0)) % BUILDING_ARCHETYPE_ORDER.length;
  return BUILDING_ARCHETYPE_ORDER[idx];
}

export function computeSkylineLighting(
  nightFactor: number,
  backgroundId: BackgroundId
): SkylineLightingConfig {
  if (nightFactor > 0.35) {
    return {litNight: true, emissiveIntensity: 0.88};
  }
  if (backgroundId === 'golden_sunset') {
    return {litNight: true, emissiveIntensity: 0.28};
  }
  return {litNight: false, emissiveIntensity: 0.0};
}

function makeScaledBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  uvScaleX = 0.12,
  uvScaleY = 0.1
): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d);
  const uv = box.getAttribute('uv') as THREE.BufferAttribute;
  const norm = box.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const nz = Math.abs(norm.getZ(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, uv.getX(i) * w * 0.15, uv.getY(i) * d * 0.15);
    } else if (nx > 0.5) {
      uv.setXY(i, uv.getX(i) * d * uvScaleX, uv.getY(i) * h * uvScaleY);
    } else if (nz > 0.5) {
      uv.setXY(i, uv.getX(i) * w * uvScaleX, uv.getY(i) * h * uvScaleY);
    }
  }
  const nonIdx = box.toNonIndexed();
  box.dispose();
  nonIdx.translate(x, y, z);
  return nonIdx;
}

function makeSimpleBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number
): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d);
  const nonIdx = box.toNonIndexed();
  box.dispose();
  nonIdx.translate(x, y, z);
  return nonIdx;
}

function mergeList(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return makeSimpleBox(0.01, 0.01, 0.01, 0, -5, 0);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function addParapetAndHvac(
  trimParts: THREE.BufferGeometry[],
  roofParts: THREE.BufferGeometry[],
  w: number,
  d: number,
  roofY: number,
  rand: () => number
): number {
  let parts = 0;
  // Flat ballast roof slab sitting atop the upper facade
  roofParts.push(makeScaledBox(w - 0.3, 0.14, d - 0.3, 0, roofY + 0.02, 0, 0.25, 0.25));
  parts++;

  // Perimeter coping parapet walls
  const pH = 0.42;
  const pT = 0.28;
  trimParts.push(makeSimpleBox(w, pH, pT, 0, roofY + pH * 0.5, d * 0.5 - pT * 0.5));
  trimParts.push(makeSimpleBox(w, pH, pT, 0, roofY + pH * 0.5, -d * 0.5 + pT * 0.5));
  trimParts.push(makeSimpleBox(pT, pH, d - pT * 2, -w * 0.5 + pT * 0.5, roofY + pH * 0.5, 0));
  trimParts.push(makeSimpleBox(pT, pH, d - pT * 2, w * 0.5 - pT * 0.5, roofY + pH * 0.5, 0));
  parts += 4;

  // Rooftop mechanical penthouse / HVAC chiller units
  const mechW = Math.min(3.2, w * 0.34);
  const mechD = Math.min(3.4, d * 0.32);
  const mechH = 1.0 + rand() * 0.7;
  roofParts.push(
    makeSimpleBox(
      mechW,
      mechH,
      mechD,
      (rand() - 0.5) * (w * 0.22),
      roofY + mechH * 0.5 + 0.05,
      (rand() - 0.5) * (d * 0.22)
    )
  );
  trimParts.push(
    makeSimpleBox(
      1.1,
      0.55,
      1.1,
      -w * 0.18,
      roofY + 0.35,
      d * 0.2
    )
  );
  parts += 2;
  return parts;
}

/**
 * Builds a realistic multi-part architectural building whose street-facing
 * front faces -X and base sits cleanly at y = 0.
 */
export function buildBuildingArchetype(
  id: BuildingArchetypeId,
  variant = 0
): BuildingArchetypeBundle {
  const rand = mulberry32(7100 + BUILDING_ARCHETYPE_ORDER.indexOf(id) * 197 + variant * 53);
  const facadeParts: THREE.BufferGeometry[] = [];
  const storefrontParts: THREE.BufferGeometry[] = [];
  const trimParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  let partCount = 0;

  // Ground plinth anchor slightly below 0 so buildings never float
  const plinthH = 0.25;

  if (id === 'glass_tower') {
    const w = 10.6;
    const d = 13.5;
    const baseH = 4.0;
    const midH = 14.5 + variant * 4.0;
    const crownH = 4.6 + variant * 1.4;

    // Ground lobby storefront podium + stone surround columns
    storefrontParts.push(makeScaledBox(w - 0.3, baseH, d - 0.3, 0, baseH * 0.5, 0, 0.16, 0.24));
    trimParts.push(makeSimpleBox(w + 0.1, plinthH, d + 0.1, 0, 0.04, 0));
    // Entrance canopy projecting toward -X road
    trimParts.push(makeSimpleBox(1.5, 0.24, d * 0.58, -w * 0.5 - 0.55, baseH - 0.5, 0));
    // Podium cornice ledge
    trimParts.push(makeSimpleBox(w + 0.45, 0.45, d + 0.45, 0, baseH + 0.1, 0));
    partCount += 4;

    // Main glass tower shaft
    facadeParts.push(
      makeScaledBox(w * 0.88, midH, d * 0.9, 0.4, baseH + midH * 0.5, 0, 0.09, 0.075)
    );
    // Vertical architectural aluminum fin pilasters along road-facing facade
    for (const zOff of [-d * 0.38, -d * 0.13, d * 0.13, d * 0.38]) {
      trimParts.push(
        makeSimpleBox(0.28, midH, 0.32, 0.4 - w * 0.44 - 0.04, baseH + midH * 0.5, zOff)
      );
      partCount++;
    }
    // Lower podium setback gravel terrace
    roofParts.push(
      makeSimpleBox(w * 0.92, 0.12, d * 0.94, 0, baseH + 0.34, 0)
    );
    partCount += 2;

    // Upper setback penthouse tower
    const topBaseY = baseH + midH;
    const cW = w * 0.68;
    const cD = d * 0.68;
    trimParts.push(makeSimpleBox(w * 0.92, 0.38, d * 0.94, 0.4, topBaseY + 0.15, 0));
    facadeParts.push(
      makeScaledBox(cW, crownH, cD, 0.65, topBaseY + crownH * 0.5, 0, 0.09, 0.08)
    );
    partCount += 2;

    const roofY = topBaseY + crownH;
    // Offset crown roof & parapet centered over crown
    roofParts.push(makeScaledBox(cW - 0.2, 0.14, cD - 0.2, 0.65, roofY + 0.02, 0, 0.25, 0.25));
    trimParts.push(makeSimpleBox(cW + 0.2, 0.48, cD + 0.2, 0.65, roofY + 0.18, 0));
    // Mechanical core & communications spire
    roofParts.push(makeSimpleBox(2.4, 1.4, 2.8, 0.65, roofY + 0.9, 0));
    const spire = new THREE.CylinderGeometry(0.05, 0.12, 3.8, 8);
    const spireNon = spire.toNonIndexed();
    spire.dispose();
    spireNon.translate(0.65, roofY + 2.8, 0);
    trimParts.push(spireNon);
    partCount += 4;

    return {
      id,
      facadeKind: 'curtain_wall',
      facadeGeo: mergeList(facadeParts),
      storefrontGeo: mergeList(storefrontParts),
      trimGeo: mergeList(trimParts),
      roofGeo: mergeList(roofParts),
      widthX: w,
      depthZ: d,
      heightY: roofY + 4.7,
      partCount,
    };
  }

  if (id === 'brick_midrise') {
    const w = 9.4;
    const d = 14.2;
    const baseH = 3.7;
    const upperH = 10.4 + variant * 3.2;

    // Ground-floor retail storefronts + stone piers + projecting shop canopy
    storefrontParts.push(makeScaledBox(w - 0.25, baseH, d - 0.25, 0, baseH * 0.5, 0, 0.15, 0.25));
    trimParts.push(makeSimpleBox(w + 0.15, plinthH, d + 0.15, 0, 0.04, 0));
    trimParts.push(makeSimpleBox(1.35, 0.2, d * 0.86, -w * 0.5 - 0.55, baseH - 0.38, 0));
    trimParts.push(makeSimpleBox(w + 0.45, 0.36, d + 0.45, 0, baseH + 0.12, 0));
    partCount += 4;

    // Warm brick residential / loft upper stories
    facadeParts.push(makeScaledBox(w, upperH, d, 0, baseH + upperH * 0.5, 0, 0.11, 0.095));
    partCount++;

    // Mid-height stone belt course + projecting top crown cornice
    trimParts.push(
      makeSimpleBox(w + 0.3, 0.24, d + 0.3, 0, baseH + upperH * 0.5, 0)
    );
    const roofY = baseH + upperH;
    trimParts.push(makeSimpleBox(w + 0.62, 0.46, d + 0.62, 0, roofY - 0.08, 0));
    partCount += 2;

    // Classic fire-escape / French balcony ledges along street side
    for (const fy of [baseH + 3.1, baseH + 6.4]) {
      if (fy < roofY - 1.5) {
        trimParts.push(makeSimpleBox(0.65, 0.16, d * 0.62, -w * 0.5 - 0.25, fy, 0));
        partCount++;
      }
    }

    partCount += addParapetAndHvac(trimParts, roofParts, w, d, roofY, rand);

    return {
      id,
      facadeKind: 'warm_brick',
      facadeGeo: mergeList(facadeParts),
      storefrontGeo: mergeList(storefrontParts),
      trimGeo: mergeList(trimParts),
      roofGeo: mergeList(roofParts),
      widthX: w,
      depthZ: d,
      heightY: roofY + 1.5,
      partCount,
    };
  }

  if (id === 'limestone_deco') {
    const w = 10.0;
    const d = 13.8;
    const baseH = 4.1;
    const tier1H = 11.2 + variant * 3.0;
    const tier2H = 3.6;

    // Limestone rusticated ground base + entrance columns
    storefrontParts.push(makeScaledBox(w - 0.2, baseH, d - 0.2, 0, baseH * 0.5, 0, 0.14, 0.24));
    trimParts.push(makeSimpleBox(w + 0.2, plinthH, d + 0.2, 0, 0.04, 0));
    trimParts.push(makeSimpleBox(w + 0.5, 0.42, d + 0.5, 0, baseH + 0.14, 0));
    for (const zCol of [-d * 0.32, -d * 0.11, d * 0.11, d * 0.32]) {
      trimParts.push(makeSimpleBox(0.55, baseH, 0.55, -w * 0.5 - 0.05, baseH * 0.5, zCol));
      partCount++;
    }
    partCount += 3;

    // Main limestone shaft
    facadeParts.push(
      makeScaledBox(w * 0.94, tier1H, d * 0.94, 0.15, baseH + tier1H * 0.5, 0, 0.1, 0.09)
    );
    const tier1Top = baseH + tier1H;
    trimParts.push(makeSimpleBox(w * 0.98, 0.38, d * 0.98, 0.15, tier1Top + 0.08, 0));
    roofParts.push(makeSimpleBox(w * 0.92, 0.12, d * 0.92, 0.15, tier1Top + 0.28, 0));
    partCount += 3;

    // Stepped Art Deco setback tier
    const sW = w * 0.72;
    const sD = d * 0.72;
    facadeParts.push(
      makeScaledBox(sW, tier2H, sD, 0.45, tier1Top + tier2H * 0.5, 0, 0.1, 0.09)
    );
    const roofY = tier1Top + tier2H;
    trimParts.push(makeSimpleBox(sW + 0.42, 0.42, sD + 0.42, 0.45, roofY - 0.06, 0));
    roofParts.push(makeScaledBox(sW - 0.2, 0.14, sD - 0.2, 0.45, roofY + 0.04, 0, 0.2, 0.2));
    roofParts.push(makeSimpleBox(2.8, 1.3, 3.2, 0.45, roofY + 0.72, 0));
    partCount += 4;

    return {
      id,
      facadeKind: 'limestone',
      facadeGeo: mergeList(facadeParts),
      storefrontGeo: mergeList(storefrontParts),
      trimGeo: mergeList(trimParts),
      roofGeo: mergeList(roofParts),
      widthX: w,
      depthZ: d,
      heightY: roofY + 1.4,
      partCount,
    };
  }

  if (id === 'modern_residential') {
    const w = 9.2;
    const d = 14.0;
    const baseH = 3.4;
    const upperH = 11.4 + variant * 2.8;

    // Recessed ground lobby + timber/metal entrance canopy
    storefrontParts.push(makeScaledBox(w - 0.4, baseH, d - 0.4, 0.15, baseH * 0.5, 0, 0.16, 0.26));
    trimParts.push(makeSimpleBox(w + 0.1, plinthH, d + 0.1, 0, 0.04, 0));
    trimParts.push(makeSimpleBox(1.4, 0.22, 4.4, -w * 0.5 - 0.45, baseH - 0.3, 0));
    partCount += 3;

    // Contemporary charcoal residential tower body
    facadeParts.push(makeScaledBox(w, upperH, d, 0, baseH + upperH * 0.5, 0, 0.11, 0.09));
    partCount++;

    // Cantilevered concrete balcony slabs + glass balcony balustrades along street-facing facade
    const floors = 4 + variant;
    const floorStep = upperH / floors;
    for (let f = 0; f < floors - 1; f++) {
      const by = baseH + (f + 0.65) * floorStep;
      for (const bz of [-d * 0.26, d * 0.26]) {
        trimParts.push(makeSimpleBox(1.15, 0.18, 4.2, -w * 0.5 - 0.45, by, bz));
        storefrontParts.push(makeSimpleBox(0.08, 0.72, 4.15, -w * 0.5 - 0.98, by + 0.42, bz));
        partCount += 2;
      }
    }

    const roofY = baseH + upperH;
    partCount += addParapetAndHvac(trimParts, roofParts, w, d, roofY, rand);

    return {
      id,
      facadeKind: 'charcoal_modern',
      facadeGeo: mergeList(facadeParts),
      storefrontGeo: mergeList(storefrontParts),
      trimGeo: mergeList(trimParts),
      roofGeo: mergeList(roofParts),
      widthX: w,
      depthZ: d,
      heightY: roofY + 1.5,
      partCount,
    };
  }

  // 'retail_plaza': Two-story low-rise neighborhood commercial block
  const w = 9.0;
  const d = 14.6;
  const baseH = 3.8;
  const upperH = 3.8 + variant * 2.4;

  storefrontParts.push(makeScaledBox(w - 0.2, baseH, d - 0.2, 0, baseH * 0.5, 0, 0.14, 0.24));
  trimParts.push(makeSimpleBox(w + 0.2, plinthH, d + 0.2, 0, 0.04, 0));
  // Wide commercial awning + sign fascia band along street front
  trimParts.push(makeSimpleBox(1.65, 0.24, d * 0.92, -w * 0.5 - 0.7, baseH - 0.25, 0));
  trimParts.push(makeSimpleBox(w + 0.4, 0.5, d + 0.4, 0, baseH + 0.15, 0));
  partCount += 4;

  facadeParts.push(makeScaledBox(w, upperH, d, 0, baseH + upperH * 0.5, 0, 0.11, 0.12));
  const roofY = baseH + upperH;
  trimParts.push(makeSimpleBox(w + 0.48, 0.36, d + 0.48, 0, roofY - 0.04, 0));
  partCount += 2;
  partCount += addParapetAndHvac(trimParts, roofParts, w, d, roofY, rand);

  return {
    id: 'retail_plaza',
    facadeKind: variant % 2 === 0 ? 'warm_brick' : 'limestone',
    facadeGeo: mergeList(facadeParts),
    storefrontGeo: mergeList(storefrontParts),
    trimGeo: mergeList(trimParts),
    roofGeo: mergeList(roofParts),
    widthX: w,
    depthZ: d,
    heightY: roofY + 1.4,
    partCount,
  };
}

/**
 * Builds varied multi-tier silhouette skyscraper geometries for the distant horizon skyline.
 */
export function buildSkylineTowerGeometry(variant: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const style = Math.abs(variant) % 4;
  // Unit-ish base width/depth (scaled when placed), height 1.0 normalized
  if (style === 0) {
    // Stepped setback corporate tower + crown spire
    parts.push(makeScaledBox(1.0, 0.65, 1.0, 0, 0.325, 0, 0.8, 1.2));
    parts.push(makeScaledBox(0.76, 0.28, 0.76, 0, 0.79, 0, 0.8, 1.2));
    parts.push(makeSimpleBox(0.08, 0.16, 0.08, 0, 0.98, 0));
  } else if (style === 1) {
    // Twin-wing architectural slab tower
    parts.push(makeScaledBox(1.05, 0.88, 0.72, 0, 0.44, 0, 0.9, 1.4));
    parts.push(makeScaledBox(0.62, 0.96, 0.96, 0, 0.48, 0, 0.8, 1.4));
  } else if (style === 2) {
    // Tapered podium skyscraper
    parts.push(makeScaledBox(1.1, 0.24, 1.1, 0, 0.12, 0, 1.0, 0.8));
    parts.push(makeScaledBox(0.84, 0.74, 0.84, 0, 0.61, 0, 0.85, 1.4));
  } else {
    // Broad mid-rise commercial block with mechanical crown
    parts.push(makeScaledBox(1.18, 0.78, 0.94, 0, 0.39, 0, 1.0, 1.1));
    parts.push(makeSimpleBox(0.55, 0.1, 0.5, 0, 0.83, 0));
  }
  return mergeList(parts);
}
