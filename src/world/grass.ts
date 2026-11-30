import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BackgroundId, WeatherId} from '../types';
import {mulberry32} from './trees';

export interface GrassPlacement {
  side: -1 | 1;
  lateralDist: number;
  relS: number;
  scaleX: number;
  scaleY: number;
  yaw: number;
  pitch: number;
  shade: number;
  phase: number;
}

export interface GrassBiomePalette {
  visible: boolean;
  bladeTint: number;
  flowerTint: number;
  densityScale: number;
}

/**
 * Natural cross-section ground offset (meters relative to road crown y = 0)
 * outside the road edge. Gives a realistic slight drainage swale & gentle
 * undulating roadside berm instead of a razor-flat plane.
 */
export function evaluateVergeGroundOffset(
  absLateral: number,
  roadHalfWidth: number,
  isUrban: boolean,
  isCoastalRightOcean: boolean
): number {
  const edge = roadHalfWidth + 1.45;
  if (absLateral <= edge) {
    return isUrban ? 0.11 : -0.02;
  }
  const d = absLateral - edge;
  if (isCoastalRightOcean) {
    // Gentle drop-off down to the ocean shoreline
    return Math.max(-0.58, -0.02 - d * 0.085);
  }
  if (isUrban) {
    // Raised sidewalk curb height (0.14m) flattening slightly outside buildings
    return d < 5.2 ? 0.14 : 0.06;
  }
  // Subtle roadside drainage dip (0..2.2m past shoulder) rising into gentle rolling meadow berm
  const swale = -0.14 * Math.exp(-Math.pow((d - 1.1) / 1.1, 2));
  const berm = Math.min(1.65, Math.max(0, d - 2.2) * 0.045);
  return -0.02 + swale + berm;
}

export function getGrassPalette(
  backgroundId: BackgroundId,
  weatherId: WeatherId,
  isUrbanSidewalkMode: boolean
): GrassBiomePalette {
  if (
    isUrbanSidewalkMode ||
    weatherId === 'snow' ||
    backgroundId === 'snow_peaks' ||
    backgroundId === 'desert_canyon'
  ) {
    return {
      visible: false,
      bladeTint: backgroundId === 'desert_canyon' ? 0xc8a878 : 0xdbe6ef,
      flowerTint: 0xdbe6ef,
      densityScale: 0,
    };
  }
  switch (backgroundId) {
    case 'mountain_pass':
      return {
        visible: true,
        bladeTint: weatherId === 'rain' || weatherId === 'fog' ? 0x5c6e46 : 0x6f824e,
        flowerTint: 0xe2e8f0,
        densityScale: 0.42,
      };
    case 'coastal_pacific':
      return {
        visible: true,
        bladeTint: weatherId === 'rain' || weatherId === 'fog' ? 0x76915c : 0x92ae64,
        flowerTint: 0xfef3c7,
        densityScale: 0.78,
      };
    case 'golden_sunset':
      return {
        visible: true,
        bladeTint: 0xa79c4d,
        flowerTint: 0xfde68a,
        densityScale: 1.0,
      };
    case 'misty_valley':
      return {
        visible: true,
        bladeTint: 0x64854f,
        flowerTint: 0xe2e8f0,
        densityScale: 0.62,
      };
    case 'night_city':
      return {
        visible: true,
        bladeTint: 0x45604c,
        flowerTint: 0x94a3b8,
        densityScale: 0.75,
      };
    case 'alpine_day':
    default:
      return {
        visible: true,
        bladeTint: weatherId === 'rain' || weatherId === 'fog' ? 0x6c9650 : 0x8dbd5a,
        flowerTint: 0xfef9c3,
        densityScale: 1.0,
      };
  }
}

/**
 * Builds a single 12-blade curved 3D grass clump with turf-matched root-to-bright-tip AO
 * vertex colors. Pivot sits at (0, 0, 0) on the ground surface.
 */
export function buildGrassClumpGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(9102);
  const parts: THREE.BufferGeometry[] = [];
  const rootColor = new THREE.Color(0x557539);
  const tipColor = new THREE.Color(0xf6ffd1);
  const tmpColor = new THREE.Color();

  const bladeCount = 10;
  for (let b = 0; b < bladeCount; b++) {
    const yaw = (b / bladeCount) * Math.PI * 2 + (rand() - 0.5) * 0.48;
    const radialOffset = b === 0 ? 0.01 : 0.08 + rand() * 0.26;
    const height = 0.24 + rand() * 0.22;
    const width = 0.048 + rand() * 0.028;
    const bend = 0.09 + rand() * 0.16;

    // 2-segment tapered blade: 9 vertices, 3 triangles (non-indexed)
    const w0 = width * 0.55;
    const w1 = width * 0.36;
    const y1 = height * 0.52;
    const z1 = bend * 0.34;
    const y2 = height;
    const z2 = bend;

    const verts = [
      // Lower quad (2 tris)
      -w0, -0.04, 0,
       w0, -0.04, 0,
       w1, y1, z1,

      -w0, -0.04, 0,
       w1, y1, z1,
      -w1, y1, z1,

      // Upper tapered tip tri
      -w1, y1, z1,
       w1, y1, z1,
       0, y2, z2,
    ];

    const colT = [0, 0, 0.58, 0, 0.58, 0.58, 0.58, 0.58, 1.0];
    const bladeGeo = new THREE.BufferGeometry();
    const posArr = new Float32Array(verts);
    const colArr = new Float32Array(verts.length);

    for (let v = 0; v < 9; v++) {
      tmpColor.copy(rootColor).lerp(tipColor, colT[v]);
      colArr[v * 3] = tmpColor.r;
      colArr[v * 3 + 1] = tmpColor.g;
      colArr[v * 3 + 2] = tmpColor.b;
    }

    bladeGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    bladeGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    bladeGeo.rotateY(yaw);
    bladeGeo.translate(
      Math.cos(yaw) * radialOffset,
      0,
      Math.sin(yaw) * radialOffset
    );
    bladeGeo.computeVertexNormals();
    parts.push(bladeGeo);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Builds a small wildflower / tall meadow reed accent clump for rural roadside richness.
 */
export function buildWildflowerClumpGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(9441);
  const parts: THREE.BufferGeometry[] = [];
  const stemColor = new THREE.Color(0x5e8542);
  const bloomColor = new THREE.Color(0xfffbeb);
  const tmp = new THREE.Color();

  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * Math.PI * 2 + rand() * 0.5;
    const offset = 0.05 + rand() * 0.12;
    const h = 0.38 + rand() * 0.16;

    const stem = new THREE.PlaneGeometry(0.032, h, 1, 1);
    stem.translate(0, h * 0.5 - 0.02, 0);
    stem.rotateX(0.14);
    stem.rotateY(yaw);
    stem.translate(Math.cos(yaw) * offset, 0, Math.sin(yaw) * offset);
    const nonIdx = stem.index ? stem.toNonIndexed() : stem.clone();
    stem.dispose();
    const pos = nonIdx.getAttribute('position') as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      tmp.copy(stemColor).multiplyScalar(0.8 + (pos.getY(v) / h) * 0.35);
      cols[v * 3] = tmp.r;
      cols[v * 3 + 1] = tmp.g;
      cols[v * 3 + 2] = tmp.b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    nonIdx.deleteAttribute('uv');
    parts.push(nonIdx);

    // Small cross blossom cap at top of stem
    const cap = new THREE.OctahedronGeometry(0.048, 0);
    cap.scale(1.15, 0.55, 1.15);
    cap.translate(
      Math.cos(yaw) * offset + Math.sin(yaw) * 0.04,
      h,
      Math.sin(yaw) * offset + Math.cos(yaw) * 0.04
    );
    const capNon = cap.index ? cap.toNonIndexed() : cap.clone();
    cap.dispose();
    const cPos = capNon.getAttribute('position') as THREE.BufferAttribute;
    const cCols = new Float32Array(cPos.count * 3);
    for (let v = 0; v < cPos.count; v++) {
      cCols[v * 3] = bloomColor.r;
      cCols[v * 3 + 1] = bloomColor.g;
      cCols[v * 3 + 2] = bloomColor.b;
    }
    capNon.setAttribute('color', new THREE.BufferAttribute(cCols, 3));
    capNon.deleteAttribute('uv');
    parts.push(capNon);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Generates deterministic roadside grass clump placements covering a corridor loop
 * while staying strictly clear of asphalt & gravel shoulders.
 */
export function computeGrassPlacements(
  count: number,
  loopLengthM: number,
  shoulderMarginM = 1.65,
  maxDistFromShoulderM = 12
): GrassPlacement[] {
  const rand = mulberry32(4207);
  const placements: GrassPlacement[] = [];

  for (let i = 0; i < count; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    // Strong bias concentrates lush grass along the visible roadside verge & berm
    const u = rand();
    const lateralDist = shoulderMarginM + Math.pow(u, 1.8) * maxDistFromShoulderM;
    const relS = rand() * loopLengthM;
    const nearVerge = lateralDist < shoulderMarginM + 3.0;
    const scaleY = (nearVerge ? 0.78 : 0.92) + rand() * 0.72;
    const scaleX = (nearVerge ? 1.05 : 1.15) + rand() * 0.7;

    placements.push({
      side,
      lateralDist,
      relS,
      scaleX,
      scaleY,
      yaw: rand() * Math.PI * 2,
      pitch: (rand() - 0.5) * 0.14,
      shade: 0.84 + rand() * 0.28,
      phase: rand() * Math.PI * 2,
    });
  }

  return placements;
}
