import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BrandEmblemKind} from '../types';
import {
  RIM_SIZE_SPECS,
  type RimSizeId,
  type TireTypeId,
} from '../sim/carCustomization';

export type WheelStyle =
  | 'prism_5'
  | 'helix_10'
  | 'aero_blade'
  | 'mesh_14'
  | 'monolith_disc'
  | 'forged_6'
  | 'drift_dish_5'
  | 'rally_multi_12'
  | 'sport'
  | 'luxury'
  | 'race'
  | 'offroad'
  | 'classic'
  | 'jdm'
  | 'deep_dish'
  | 'mesh'
  | 'multi_spoke'
  | 'five_spoke';

export type WingStyle =
  | 'none'
  | 'ducktail'
  | 'swan_neck'
  | 'dual_tier'
  | 'active_curved'
  | 'twin_fins'
  | 'gt_drift'
  | 'hatch_roof';

/**
 * Normalizes geometries to non-indexed with valid normals & UVs and merges them safely.
 */
export function mergeCarParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BufferGeometry();
  }
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    p.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position')?.count ?? 0;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged ?? new THREE.BufferGeometry();
}

/**
 * Extrudes a 2D polygon/bezier Shape in the Z-Y plane along X, centered at x=0.
 * Shape X maps to world Z (after rotateY(-PI/2) or +PI/2); here we map shape(x, y) -> (z=x, y=y).
 */
export function extrudeSideProfile(
  shape: THREE.Shape,
  widthX: number,
  bevel = 0.004,
  curveSegments = 12
): THREE.BufferGeometry {
  const depth = Math.max(0.004, widthX - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0.0005,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  // Center extrusion depth around local Z = 0, then rotateY(+PI/2) so local X -> world +Z?
  // Wait: rotateY(-PI/2): local (x, y, z) -> (-z, y, x). So shape X becomes world +Z!
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D Shape in the X-Z plan-view plane along Y (height), centered at y=0.
 * Shape (x, y) maps to world (x, z = -y) unless flipped; here we map shape(x, y) -> world (x, 0, y).
 */
export function extrudePlanProfile(
  shape: THREE.Shape,
  heightY: number,
  bevel = 0.004,
  curveSegments = 14
): THREE.BufferGeometry {
  const depth = Math.max(0.003, heightY - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0.0005,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  geo.translate(0, 0, -depth * 0.5);
  // rotateX(PI/2): (x, y, z) -> (x, -z, y), so shape Y becomes world +Z!
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D Shape facing the front/rear (X-Y plane) along Z, centered at z=0.
 */
export function extrudeFrontProfile(
  shape: THREE.Shape,
  depthZ: number,
  bevel = 0.004,
  curveSegments = 14
): THREE.BufferGeometry {
  const depth = Math.max(0.003, depthZ - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0.0005,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth swept elliptical-section beam along a 3D Catmull-Rom curve.
 * Eliminates boxy pillar ends that protrude from curved glasshouses.
 */
export function buildSweptCurveBeam(
  points: THREE.Vector3[],
  radius: number,
  flattenX = 1.0,
  flattenZ = 1.0,
  tubularSegments = 14,
  radialSegments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  if (flattenX !== 1.0 || flattenZ !== 1.0) {
    // Subtle cross-section shaping around tube centerline by scaling radial offsets via midpoint
    const pos = geo.getAttribute('position');
    const center = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const ringIdx = Math.floor(i / (radialSegments + 1));
      const t = Math.min(1, ringIdx / tubularSegments);
      curve.getPointAt(t, center);
      const dx = (pos.getX(i) - center.x) * flattenX;
      const dy = pos.getY(i) - center.y;
      const dz = (pos.getZ(i) - center.z) * flattenZ;
      pos.setXYZ(i, center.x + dx, center.y + dy, center.z + dz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds an authentic cambered NACA-style motorsport wing blade spanning X,
 * with realistic curved planform sweep and upturned wingtips if desired.
 */
export function buildWingAirfoilGeo(
  spanX: number,
  chordZ: number,
  thicknessY = 0.032,
  sweepZ = 0.045,
  dihedralY = 0.015
): THREE.BufferGeometry {
  // Build multi-station lofted cambered wing blade across X from -spanX/2 to +spanX/2
  const slices = 16;
  const ringPts = 12;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let si = 0; si <= slices; si++) {
    const u = si / slices; // 0..1 across span
    const xNorm = u * 2 - 1; // -1..1
    const x = xNorm * spanX * 0.5;
    const localChord = chordZ * (1 - 0.14 * xNorm * xNorm);
    const localSweep = sweepZ * xNorm * xNorm;
    const localLift = dihedralY * Math.sin(xNorm * xNorm * Math.PI * 0.5);

    for (let ri = 0; ri < ringPts; ri++) {
      const theta = (ri / ringPts) * Math.PI * 2;
      // NACA-like chord distribution: rounded leading edge (-Z), sharp trailing edge (+Z)
      const cFrac = 0.5 - 0.5 * Math.cos(theta); // 0 leading -> 1 trailing
      const z = (cFrac - 0.45) * localChord + localSweep;
      const halfThick =
        thicknessY *
        0.5 *
        (2.96 * Math.sqrt(Math.max(0.001, cFrac)) -
          1.26 * cFrac -
          3.51 * cFrac * cFrac +
          2.84 * cFrac * cFrac * cFrac -
          1.015 * Math.pow(cFrac, 4));
      const camber = 0.014 * Math.sin(cFrac * Math.PI);
      const ySign = Math.sin(theta) >= 0 ? 1 : -1;
      const y = localLift + camber + ySign * Math.max(0.003, Math.abs(halfThick));
      pos.push(x, y, z);
      uvs.push(u, ri / ringPts);
    }
  }

  for (let si = 0; si < slices; si++) {
    const r0 = si * ringPts;
    const r1 = (si + 1) * ringPts;
    for (let ri = 0; ri < ringPts; ri++) {
      const next = (ri + 1) % ringPts;
      const a = r0 + ri;
      const b = r0 + next;
      const c = r1 + next;
      const d = r1 + ri;
      idx.push(a, d, b);
      idx.push(b, d, c);
    }
  }

  // End caps at left & right wingtips
  const addTipCap = (stationIdx: number, isRight: boolean) => {
    const base = stationIdx * ringPts;
    const x = pos[base * 3];
    let cy = 0;
    let cz = 0;
    for (let ri = 0; ri < ringPts; ri++) {
      cy += pos[(base + ri) * 3 + 1];
      cz += pos[(base + ri) * 3 + 2];
    }
    cy /= ringPts;
    cz /= ringPts;
    const centerIdx = pos.length / 3;
    pos.push(x, cy, cz);
    uvs.push(0.5, 0.5);
    for (let ri = 0; ri < ringPts; ri++) {
      const a = base + ri;
      const b = base + ((ri + 1) % ringPts);
      if (isRight) {
        idx.push(centerIdx, a, b);
      } else {
        idx.push(centerIdx, b, a);
      }
    }
  };
  addTipCap(0, false);
  addTipCap(slices, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek teardrop aerodynamic wing mirror housing via LatheGeometry.
 */
export function buildTeardropMirrorCap(lengthZ = 0.14, widthX = 0.145, heightY = 0.068): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = blunt leading dome (-Z), 1 = tapered aft edge (+Z)
    const r = Math.sin(Math.pow(t, 0.62) * Math.PI) * 0.5;
    const yLathe = (t - 0.42) * lengthZ;
    pts.push(new THREE.Vector2(Math.max(0.002, r), yLathe));
  }
  const geo = new THREE.LatheGeometry(pts, 14);
  // Rotate so Lathe Y aligns with world +Z (leading -Z, trailing +Z)
  geo.rotateX(Math.PI / 2);
  geo.scale(widthX, heightY, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved front aero splitter planform wrapping the front bumper curvature.
 */
export function buildCurvedSplitterGeo(
  halfW: number,
  depthZ: number,
  thicknessY = 0.028,
  protrusion = 0.09
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW * 1.02, depthZ);
  shape.lineTo(-halfW * 0.90, 0.135);
  shape.quadraticCurveTo(-halfW * 0.36, -protrusion * 0.78, 0, -protrusion * 1.62);
  shape.quadraticCurveTo(halfW * 0.36, -protrusion * 0.78, halfW * 0.90, 0.135);
  shape.lineTo(halfW * 1.02, depthZ);
  shape.closePath();
  return extrudePlanProfile(shape, thicknessY, 0.0025, 20);
}

/**
 * Builds a sculpted sculpted aero dive-plane canard or rear wing endplate.
 */
export function buildAeroEndplateGeo(heightY = 0.15, lengthZ = 0.30, thickX = 0.018): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-lengthZ * 0.52, -heightY * 0.42);
  s.lineTo(lengthZ * 0.46, -heightY * 0.54);
  s.lineTo(lengthZ * 0.52, heightY * 0.38);
  s.lineTo(lengthZ * 0.08, heightY * 0.52);
  s.lineTo(-lengthZ * 0.46, heightY * 0.28);
  s.closePath();
  return extrudeSideProfile(s, thickX, 0.003, 8);
}

/**
 * Builds a curved swan-neck GT wing pylon supporting the top surface of an airfoil.
 */
export function buildSwanNeckPylonGeo(heightY = 0.24, lengthZ = 0.18, thickX = 0.024): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0);
  s.lineTo(0.05, 0);
  s.quadraticCurveTo(0.09, heightY * 0.6, 0.06, heightY * 1.02);
  s.quadraticCurveTo(0.02, heightY * 1.16, -0.055, heightY * 1.06);
  s.lineTo(-0.045, heightY * 0.94);
  s.quadraticCurveTo(0.01, heightY * 0.98, 0.01, heightY * 0.78);
  s.quadraticCurveTo(0.01, heightY * 0.4, -0.04, 0);
  s.closePath();
  return extrudeSideProfile(s, thickX, 0.003, 10);
}

/**
 * Builds an arched hollow flying buttress spanning from roof to rear haunch.
 */
export function buildFlyingButtressGeo(
  start: THREE.Vector3,
  end: THREE.Vector3,
  arcLift = 0.055,
  thick = 0.042
): THREE.BufferGeometry {
  const mid = start.clone().lerp(end, 0.5);
  mid.y += arcLift;
  mid.x *= 1.06;
  return buildSweptCurveBeam([start, mid, end], thick, 1.35, 0.72, 12, 8);
}

/**
 * Builds an original swept twin-slash angular lightning blade LED signature (fictional racing DRL / tail blade).
 */
export function buildTriBarClawGeo(scale = 0.14, depthZ = 0.032): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = scale;
  const h = scale * 0.78;
  // Angular stepped twin-slash lightning chevron with tapered inner wing
  s.moveTo(-w * 0.60, -h * 0.10);
  s.lineTo(-w * 0.14, -h * 0.10);
  s.lineTo(w * 0.22, -h * 0.54);
  s.lineTo(w * 0.56, -h * 0.38);
  s.lineTo(w * 0.18, 0);
  s.lineTo(w * 0.56, h * 0.38);
  s.lineTo(w * 0.22, h * 0.54);
  s.lineTo(-w * 0.14, h * 0.10);
  s.lineTo(-w * 0.60, h * 0.10);
  s.closePath();
  return extrudeFrontProfile(s, depthZ, 0.003, 6);
}

/**
 * Builds an original orbital dual-arc LED blade for bespoke headlights and tail accents.
 */
export function buildOrbitalArcLightGeo(
  widthX = 0.18,
  heightY = 0.11,
  thickness = 0.022,
  depthZ = 0.036
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const t = Math.max(0.014, thickness * 0.75);
  s.moveTo(-widthX * 0.52, heightY * 0.12);
  s.quadraticCurveTo(-widthX * 0.06, heightY * 0.56, widthX * 0.5, heightY * 0.16);
  s.lineTo(widthX * 0.42, -heightY * 0.38);
  s.lineTo(widthX * 0.22, -heightY * 0.38);
  s.lineTo(widthX * 0.28, heightY * 0.04);
  s.quadraticCurveTo(-widthX * 0.08, heightY * 0.34 - t, -widthX * 0.44, -heightY * 0.04);
  s.closePath();
  return extrudeFrontProfile(s, depthZ, 0.002, 10);
}

/**
 * Builds a curved full-width rear LED ribbon following bumper curvature.
 */
export function buildCurvedLightBarGeo(
  halfW: number,
  heightY = 0.022,
  curveBackZ = 0.055
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-halfW, curveBackZ);
  s.quadraticCurveTo(0, -curveBackZ * 0.65, halfW, curveBackZ);
  s.lineTo(halfW, curveBackZ + 0.028);
  s.quadraticCurveTo(0, -curveBackZ * 0.65 + 0.028, -halfW, curveBackZ + 0.028);
  s.closePath();
  return extrudePlanProfile(s, heightY, 0.002, 16);
}

/**
 * Builds an original sculptural front grille bezel for our fictional automakers.
 */
export function buildArchedGrilleFrame(
  width: number,
  height: number,
  archStyle:
    | 'monolith_slat'
    | 'vortex_arch'
    | 'prism_bridge'
    | 'horizon_blade'
    | 'twin_octa'
    | 'hex_turbine'
    | 'twin_intake',
  depthZ = 0.05
): {frame: THREE.BufferGeometry; backing: THREE.BufferGeometry} {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const outer = new THREE.Shape();
  const hole = new THREE.Path();
  const border = Math.min(0.024, width * 0.065);

  const trace = (
    p: THREE.Path,
    xScale: number,
    yScale: number,
    cw: boolean
  ) => {
    const w = hw * xScale;
    const h = hh * yScale;
    if (archStyle === 'monolith_slat') {
      // Architectural stepped chamfered trapezoid for bespoke coachbuilt saloons
      const pts: [number, number][] = [
        [-w * 0.92, -h],
        [w * 0.92, -h],
        [w, h * 0.45],
        [w * 0.64, h],
        [-w * 0.64, h],
        [-w, h * 0.45],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'vortex_arch') {
      // Wide faceted kite-diamond intake surround (distinct angular Bellerive motif)
      const pts: [number, number][] = [
        [-w * 0.88, -h * 0.72],
        [0, -h * 1.0],
        [w * 0.88, -h * 0.72],
        [w, h * 0.08],
        [w * 0.62, h * 0.92],
        [-w * 0.62, h * 0.92],
        [-w, h * 0.08],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'prism_bridge') {
      // Wide low-slung trapezoidal intake with chamfered upper bridge
      const pts: [number, number][] = [
        [-w * 0.94, -h * 0.82],
        [w * 0.94, -h * 0.82],
        [w, h * 0.15],
        [w * 0.56, h * 0.92],
        [-w * 0.56, h * 0.92],
        [-w, h * 0.15],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'hex_turbine') {
      // Sculpted octo-hex turbine grille frame
      const pts: [number, number][] = [
        [-w * 0.74, -h],
        [w * 0.74, -h],
        [w, -h * 0.25],
        [w * 0.84, h * 0.85],
        [0, h],
        [-w * 0.84, h * 0.85],
        [-w, -h * 0.25],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'twin_octa') {
      // Forward-raked angular twin-intake octagonal bridge frame
      const pts: [number, number][] = [
        [-w * 0.78, -h * 0.9],
        [w * 0.78, -h * 0.9],
        [w, h * 0.12],
        [w * 0.68, h * 0.92],
        [0, h * 0.65],
        [-w * 0.68, h * 0.92],
        [-w, h * 0.12],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else {
      // 'horizon_blade' / 'twin_intake': wide sleek performance grille surround
      const pts: [number, number][] = [
        [-w * 0.84, -h * 0.9],
        [w * 0.84, -h * 0.9],
        [w, 0],
        [w * 0.84, h * 0.9],
        [-w * 0.84, h * 0.9],
        [-w, 0],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    }
  };

  trace(outer, 1.0, 1.0, false);
  const innerX = Math.max(0.55, (hw - border) / hw);
  const innerY = Math.max(0.55, (hh - border) / hh);
  trace(hole, innerX, innerY, true);
  outer.holes.push(hole);

  const backingShape = new THREE.Shape();
  trace(backingShape, innerX * 1.02, innerY * 1.02, false);

  const frame = extrudeFrontProfile(outer, depthZ, 0.004, 12);
  const backing = extrudeFrontProfile(backingShape, depthZ * 0.82, 0.002, 10);
  backing.translate(0, 0, depthZ * 0.12);
  return {frame, backing};
}

/**
 * Builds sculpted interior cabin elements (twin bolstered sport seats, steering wheel + spokes + paddles,
 * hooded instrument cowl, infotainment screen, console shifter, door cards, rearview mirror)
 * so looking through glazed glass reveals a detailed automotive cockpit.
 */
export function buildCabinInteriorParts(
  beltW: number,
  baseY: number,
  roofY: number,
  wsTopZ: number,
  roofRearZ: number,
  isMid: boolean,
  philosophy?: 'hypercar' | 'supercar' | 'luxury'
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const seatH = Math.max(0.24, (roofY - baseY) * 0.82);
  const cabinSpanZ = Math.max(0.45, roofRearZ - wsTopZ);

  // Sculpted seat side silhouette (cushion + reclined backrest + integrated headrest)
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.22, 0);
  seatShape.lineTo(0.14, 0);
  seatShape.lineTo(0.20, seatH * 0.72);
  seatShape.quadraticCurveTo(0.20, seatH * 0.98, 0.12, seatH);
  seatShape.lineTo(0.05, seatH);
  seatShape.lineTo(0.06, seatH * 0.24);
  seatShape.lineTo(-0.20, seatH * 0.20);
  seatShape.closePath();

  const seatCenterZ = wsTopZ + cabinSpanZ * (isMid ? 0.45 : 0.36);
  const driverX = -beltW * 0.36;
  for (const side of [-1, 1]) {
    const sx = side * (beltW * 0.36);
    const seat = extrudeSideProfile(seatShape, 0.33, 0.010, 6);
    seat.translate(sx, baseY - 0.06, seatCenterZ);
    parts.push(seat);

    // Upper shoulder/headrest wings & lateral torso bolsters
    const bolsterGeo = new THREE.BoxGeometry(0.042, seatH * 0.36, 0.095);
    bolsterGeo.rotateX(-0.18);
    for (const bs of [-1, 1]) {
      const b = bolsterGeo.clone();
      b.translate(sx + bs * 0.145, baseY + seatH * 0.36, seatCenterZ + 0.085);
      parts.push(b);
    }

    const headrestPad = new THREE.BoxGeometry(0.17, 0.085, 0.055);
    headrestPad.rotateX(-0.12);
    headrestPad.translate(sx, baseY + seatH * 0.82, seatCenterZ + 0.105);
    parts.push(headrestPad);

    // Interior sculpted door armrests
    const doorCard = new THREE.BoxGeometry(0.055, 0.085, cabinSpanZ * 0.62);
    doorCard.translate(side * (beltW * 0.83), baseY - 0.05, seatCenterZ - 0.06);
    parts.push(doorCard);
  }

  // Dashboard binnacle, hooded gauge visor & center console spine
  const dash = new THREE.CylinderGeometry(0.11, 0.13, beltW * 1.32, 12);
  dash.rotateZ(Math.PI / 2);
  dash.scale(1, 0.75, 1.35);
  dash.translate(0, baseY + 0.01, wsTopZ - 0.12);
  parts.push(dash);

  const binnacleHood = new THREE.CylinderGeometry(0.125, 0.135, 0.24, 10, 1, false, 0, Math.PI);
  binnacleHood.rotateZ(Math.PI / 2);
  binnacleHood.rotateY(Math.PI / 2);
  binnacleHood.scale(1.15, 0.52, 0.85);
  binnacleHood.translate(driverX, baseY + 0.055, wsTopZ - 0.09);
  parts.push(binnacleHood);

  // Floating angled center infotainment display
  const infoScreen = new THREE.BoxGeometry(0.19, 0.095, 0.014);
  infoScreen.rotateX(-0.14);
  infoScreen.rotateY(-0.12);
  infoScreen.translate(0.01, baseY + 0.072, wsTopZ - 0.035);
  parts.push(infoScreen);

  const consoleSpine = new THREE.BoxGeometry(0.14, 0.14, cabinSpanZ * 0.72);
  consoleSpine.translate(0, baseY - 0.02, (wsTopZ + roofRearZ) * 0.48);
  parts.push(consoleSpine);

  // Center manual shifter boot & machined shift knob
  const shiftBoot = new THREE.CylinderGeometry(0.018, 0.034, 0.068, 8);
  shiftBoot.translate(0, baseY + 0.072, wsTopZ + cabinSpanZ * 0.14);
  parts.push(shiftBoot);
  const shiftKnob = new THREE.SphereGeometry(0.022, 8, 6);
  shiftKnob.translate(0, baseY + 0.112, wsTopZ + cabinSpanZ * 0.14);
  parts.push(shiftKnob);

  // Interior top-windshield rearview mirror & ADAS sensor pod
  const rearViewMirror = new THREE.BoxGeometry(0.12, 0.032, 0.028);
  rearViewMirror.translate(0, roofY - 0.072, wsTopZ - 0.045);
  parts.push(rearViewMirror);

  // Driver steering wheel (left-hand drive: -X) with 3 spokes, column shroud & paddle shifters
  const wheelY = baseY + 0.08;
  const wheelZ = wsTopZ + 0.02;
  const wheelRim = new THREE.TorusGeometry(0.132, 0.015, 8, 20);
  wheelRim.rotateX(0.32);
  wheelRim.translate(driverX, wheelY, wheelZ);
  parts.push(wheelRim);

  const wheelHub = new THREE.CylinderGeometry(0.036, 0.040, 0.042, 10);
  wheelHub.rotateX(Math.PI / 2 + 0.32);
  wheelHub.translate(driverX, wheelY, wheelZ);
  parts.push(wheelHub);

  const steeringColumn = new THREE.CylinderGeometry(0.025, 0.030, 0.14, 8);
  steeringColumn.rotateX(Math.PI / 2 + 0.28);
  steeringColumn.translate(driverX, wheelY - 0.015, wheelZ - 0.075);
  parts.push(steeringColumn);

  const horizSpoke = new THREE.BoxGeometry(0.24, 0.020, 0.014);
  horizSpoke.rotateX(0.32);
  horizSpoke.translate(driverX, wheelY, wheelZ);
  parts.push(horizSpoke);

  const bottomSpoke = new THREE.BoxGeometry(0.024, 0.115, 0.014);
  bottomSpoke.rotateX(0.32);
  bottomSpoke.translate(driverX, wheelY - 0.062, wheelZ + 0.018);
  parts.push(bottomSpoke);

  if (philosophy !== 'luxury') {
    for (const side of [-1, 1]) {
      const paddle = new THREE.BoxGeometry(0.026, 0.078, 0.008);
      paddle.rotateX(0.32);
      paddle.rotateZ(side * -0.14);
      paddle.translate(driverX + side * 0.085, wheelY + 0.01, wheelZ - 0.022);
      parts.push(paddle);
    }
  }

  // Philosophy-specific greenhouse interior cues
  if (philosophy === 'hypercar') {
    // Exposed structural rear bulkhead X-brace & horology monocoque bridge
    const braceSpanX = beltW * 0.38;
    const braceBottomY = baseY - 0.02;
    const braceTopY = baseY + seatH * 0.84;
    const braceZ = seatCenterZ + Math.min(0.28, (roofRearZ - seatCenterZ) * 0.56);
    for (const side of [-1, 1]) {
      const strut = buildSweptCurveBeam(
        [
          new THREE.Vector3(side * braceSpanX, braceBottomY, braceZ),
          new THREE.Vector3(-side * braceSpanX, braceTopY, braceZ + 0.04),
        ],
        0.016,
        1.0,
        1.0,
        4,
        6
      );
      parts.push(strut);
    }
    const bridge = new THREE.CylinderGeometry(0.042, 0.048, 0.055, 12);
    bridge.rotateX(Math.PI / 2 - 0.2);
    bridge.translate(0, baseY + 0.085, wsTopZ - 0.03);
    parts.push(bridge);
  } else if (philosophy === 'supercar') {
    // Driver-canted line-of-sight telemetry stack & wrap cowl
    const cantedStack = new THREE.BoxGeometry(0.16, 0.14, 0.04);
    cantedStack.rotateY(-0.42);
    cantedStack.translate(-0.04, baseY + 0.055, wsTopZ - 0.04);
    parts.push(cantedStack);
  } else if (philosophy === 'luxury') {
    // Rear executive lounge twin seats + center rear armrest divider console
    const rearSeatZ = seatCenterZ + (roofRearZ - seatCenterZ) * 0.56;
    for (const side of [-1, 1]) {
      const rearSeat = extrudeSideProfile(seatShape, 0.35, 0.010, 6);
      rearSeat.scale(0.95, 0.92, 0.9);
      rearSeat.translate(side * (beltW * 0.34), baseY - 0.05, rearSeatZ);
      parts.push(rearSeat);
    }
    const rearDivider = new THREE.BoxGeometry(0.22, 0.16, (roofRearZ - seatCenterZ) * 0.62);
    rearDivider.translate(0, baseY + 0.01, rearSeatZ - 0.04);
    parts.push(rearDivider);
  }

  return parts;
}

/**
 * Builds detailed underbody aero floorpan, front/rear forged lower wishbone A-arms,
 * metallic drive half-shafts, rear differential, and stainless steel exhaust routing.
 * Strictly recessed inside wheel-to-wheel chassis bounds so exterior nose/width never protrude.
 */
export function buildUnderbodyMechanicalParts(params: {
  halfW: number;
  frontAxleZ: number;
  rearAxleZ: number;
  rearZ: number;
  groundClearanceM: number;
  quadExhaust?: boolean;
  isMidEngine?: boolean;
  isSuv?: boolean;
}): {
  trimParts: THREE.BufferGeometry[];
  chromeParts: THREE.BufferGeometry[];
} {
  const {
    halfW,
    frontAxleZ,
    rearAxleZ,
    rearZ,
    groundClearanceM,
    quadExhaust = false,
    isMidEngine = false,
    isSuv = false,
  } = params;
  const trimParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];

  const wheelbase = Math.max(1.6, rearAxleZ - frontAxleZ);
  const trayLen = wheelbase * 0.86;
  const trayCenterZ = (frontAxleZ + rearAxleZ) * 0.5;
  const floorY = groundClearanceM + 0.022;

  // 1. Composite aerodynamic undertray floorpan + center spine tunnel + longitudinal strakes
  const undertray = new THREE.BoxGeometry(halfW * 1.18, 0.020, trayLen);
  undertray.translate(0, floorY, trayCenterZ);
  trimParts.push(undertray);

  const centerTunnel = new THREE.BoxGeometry(0.22, 0.048, trayLen * 0.90);
  centerTunnel.translate(0, floorY + 0.028, trayCenterZ);
  trimParts.push(centerTunnel);

  for (const side of [-1, 1]) {
    const strake = new THREE.BoxGeometry(0.018, 0.022, trayLen * 0.74);
    strake.translate(side * (halfW * 0.44), floorY - 0.008, trayCenterZ);
    trimParts.push(strake);
  }

  // 2. Front & rear lower forged suspension wishbone A-arms + metallic drive half-shafts + rear diff
  const suspY = groundClearanceM + (isSuv ? 0.088 : 0.056);
  const armSpanX = Math.max(0.28, halfW * 0.66);
  for (const axleZ of [frontAxleZ, rearAxleZ]) {
    for (const side of [-1, 1]) {
      const fwdArm = buildSweptCurveBeam(
        [
          new THREE.Vector3(side * 0.14, suspY + 0.012, axleZ - 0.11),
          new THREE.Vector3(side * armSpanX, suspY - 0.008, axleZ),
        ],
        0.016,
        1.0,
        1.0,
        2,
        6
      );
      const aftArm = buildSweptCurveBeam(
        [
          new THREE.Vector3(side * 0.14, suspY + 0.012, axleZ + 0.11),
          new THREE.Vector3(side * armSpanX, suspY - 0.008, axleZ),
        ],
        0.016,
        1.0,
        1.0,
        2,
        6
      );
      trimParts.push(fwdArm, aftArm);
    }

    // Metallic half-shaft / tie-rod axle beam tucked safely inside wheel hubs
    const halfShaft = new THREE.CylinderGeometry(0.018, 0.018, armSpanX * 1.92, 8);
    halfShaft.rotateZ(Math.PI / 2);
    halfShaft.translate(0, suspY + 0.018, axleZ);
    chromeParts.push(halfShaft);
  }

  const diffCase = new THREE.CylinderGeometry(0.068, 0.072, 0.15, 8);
  diffCase.rotateX(Math.PI / 2);
  diffCase.translate(0, suspY + 0.022, rearAxleZ);
  trimParts.push(diffCase);

  // 3. Brushed stainless steel exhaust routing (mid-pipe + Y-split + twin muffler canisters)
  const pipeStartZ = isMidEngine ? trayCenterZ + wheelbase * 0.14 : frontAxleZ + 0.34;
  const pipeEndZ = Math.min(rearZ - 0.16, rearAxleZ + 0.24);
  const pipeLen = Math.max(0.32, pipeEndZ - pipeStartZ);
  const exhaustY = floorY + 0.024;

  const mainMidPipe = new THREE.CylinderGeometry(0.024, 0.024, pipeLen, 8);
  mainMidPipe.rotateX(Math.PI / 2);
  mainMidPipe.translate(0, exhaustY, (pipeStartZ + pipeEndZ) * 0.5);
  chromeParts.push(mainMidPipe);

  const mufflerX = quadExhaust ? 0.34 : 0.28;
  const mufflerZ = Math.min(rearZ - 0.20, rearAxleZ + 0.16);
  for (const side of [-1, 1]) {
    const can = new THREE.CylinderGeometry(0.044, 0.044, 0.24, 10);
    can.rotateX(Math.PI / 2);
    can.translate(side * mufflerX, exhaustY + 0.012, mufflerZ);
    chromeParts.push(can);

    const branchPipe = buildSweptCurveBeam(
      [
        new THREE.Vector3(0, exhaustY, pipeEndZ - 0.20),
        new THREE.Vector3(side * mufflerX, exhaustY + 0.012, mufflerZ - 0.06),
      ],
      0.018,
      1.0,
      1.0,
      2,
      6
    );
    chromeParts.push(branchPipe);
  }

  return {trimParts, chromeParts};
}

export interface WheelBuildOptions {
  tireType?: TireTypeId;
  rimSize?: RimSizeId;
}

/**
 * Builds sculpted automotive wheels with real category-specific spoke profiles,
 * tire compounds & tread geometry, rim sizing, vented cross-drilled brake rotors,
 * and curved multi-piston calipers.
 */
export function buildWheelArchetypeWithStyle(
  radius: number,
  width: number,
  wheelStyle: WheelStyle = 'prism_5',
  options?: WheelBuildOptions
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
} {
  const tireType: TireTypeId = options?.tireType ?? 'street';
  const rimSizeSpec = options?.rimSize ? RIM_SIZE_SPECS[options.rimSize] : null;
  const effectiveRadius = rimSizeSpec ? radius * rimSizeSpec.outerRadiusScale : radius;

  const isConcaveRim =
    wheelStyle === 'helix_10' ||
    wheelStyle === 'jdm' ||
    wheelStyle === 'deep_dish' ||
    wheelStyle === 'sport';
  const isForgedSports =
    wheelStyle === 'prism_5' ||
    wheelStyle === 'aero_blade' ||
    wheelStyle === 'race' ||
    wheelStyle === 'five_spoke';

  const baseRatio = isConcaveRim ? 0.755 : isForgedSports ? 0.735 : 0.715;
  const rimR = effectiveRadius * (rimSizeSpec ? rimSizeSpec.rimRadiusRatio : baseRatio);
  const hw = width * 0.5;
  const rotorScale = rimSizeSpec ? rimSizeSpec.rotorRatioScale : 1.0;

  // 1. Profiled Rubber Tire tailored by TireTypeId
  const sidewallMidR = rimR + (effectiveRadius - rimR) * 0.48;
  const grooveR = effectiveRadius * (tireType === 'offroad' ? 0.978 : 0.990);
  let tireProfile: THREE.Vector2[];

  if (tireType === 'race') {
    // Semi-slick wide flat contact crown + rigid vertical sidewall
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.88),
      new THREE.Vector2(rimR * 1.015, -hw * 0.96),
      new THREE.Vector2(sidewallMidR, -hw * 1.005),
      new THREE.Vector2(effectiveRadius * 0.992, -hw * 0.95),
      new THREE.Vector2(effectiveRadius, -hw * 0.84),
      new THREE.Vector2(effectiveRadius, hw * 0.84),
      new THREE.Vector2(effectiveRadius * 0.992, hw * 0.95),
      new THREE.Vector2(sidewallMidR, hw * 1.005),
      new THREE.Vector2(rimR * 1.015, hw * 0.96),
      new THREE.Vector2(rimR * 0.96, hw * 0.88),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.88),
    ];
  } else if (tireType === 'drift') {
    // Stretched trapezoid sidewall tapering from rim flange to narrower tread patch
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.90),
      new THREE.Vector2(rimR * 1.022, -hw * 1.01),
      new THREE.Vector2(sidewallMidR, -hw * 0.965),
      new THREE.Vector2(effectiveRadius * 0.99, -hw * 0.85),
      new THREE.Vector2(effectiveRadius, -hw * 0.68),
      new THREE.Vector2(effectiveRadius, -hw * 0.08),
      new THREE.Vector2(grooveR, -hw * 0.05),
      new THREE.Vector2(grooveR, hw * 0.05),
      new THREE.Vector2(effectiveRadius, hw * 0.08),
      new THREE.Vector2(effectiveRadius, hw * 0.68),
      new THREE.Vector2(effectiveRadius * 0.99, hw * 0.85),
      new THREE.Vector2(sidewallMidR, hw * 0.965),
      new THREE.Vector2(rimR * 1.022, hw * 1.01),
      new THREE.Vector2(rimR * 0.96, hw * 0.90),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.90),
    ];
  } else if (tireType === 'sport') {
    // 3 asymmetric rain grooves + sharp square sport shoulder
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
      new THREE.Vector2(rimR * 1.018, -hw * 0.97),
      new THREE.Vector2(sidewallMidR, -hw * 1.032),
      new THREE.Vector2(effectiveRadius * 0.990, -hw * 0.94),
      new THREE.Vector2(effectiveRadius, -hw * 0.76),
      new THREE.Vector2(effectiveRadius, -hw * 0.42),
      new THREE.Vector2(grooveR, -hw * 0.39),
      new THREE.Vector2(grooveR, -hw * 0.32),
      new THREE.Vector2(effectiveRadius, -hw * 0.29),
      new THREE.Vector2(effectiveRadius, -hw * 0.04),
      new THREE.Vector2(grooveR, -hw * 0.02),
      new THREE.Vector2(grooveR, hw * 0.02),
      new THREE.Vector2(effectiveRadius, hw * 0.04),
      new THREE.Vector2(effectiveRadius, hw * 0.29),
      new THREE.Vector2(grooveR, hw * 0.32),
      new THREE.Vector2(grooveR, hw * 0.39),
      new THREE.Vector2(effectiveRadius, hw * 0.42),
      new THREE.Vector2(effectiveRadius, hw * 0.76),
      new THREE.Vector2(effectiveRadius * 0.990, hw * 0.94),
      new THREE.Vector2(sidewallMidR, hw * 1.032),
      new THREE.Vector2(rimR * 1.018, hw * 0.97),
      new THREE.Vector2(rimR * 0.96, hw * 0.87),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
    ];
  } else if (tireType === 'all_season') {
    // 4-channel all-season siped touring tread + rounded block shoulder
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
      new THREE.Vector2(rimR * 1.018, -hw * 0.97),
      new THREE.Vector2(sidewallMidR, -hw * 1.04),
      new THREE.Vector2(effectiveRadius * 0.984, -hw * 0.91),
      new THREE.Vector2(effectiveRadius, -hw * 0.70),
      new THREE.Vector2(effectiveRadius, -hw * 0.48),
      new THREE.Vector2(grooveR, -hw * 0.45),
      new THREE.Vector2(grooveR, -hw * 0.39),
      new THREE.Vector2(effectiveRadius, -hw * 0.36),
      new THREE.Vector2(effectiveRadius, -hw * 0.17),
      new THREE.Vector2(grooveR, -hw * 0.14),
      new THREE.Vector2(grooveR, -hw * 0.08),
      new THREE.Vector2(effectiveRadius, -hw * 0.05),
      new THREE.Vector2(effectiveRadius, hw * 0.05),
      new THREE.Vector2(grooveR, hw * 0.08),
      new THREE.Vector2(grooveR, hw * 0.14),
      new THREE.Vector2(effectiveRadius, hw * 0.17),
      new THREE.Vector2(effectiveRadius, hw * 0.36),
      new THREE.Vector2(grooveR, hw * 0.39),
      new THREE.Vector2(grooveR, hw * 0.45),
      new THREE.Vector2(effectiveRadius, hw * 0.48),
      new THREE.Vector2(effectiveRadius, hw * 0.70),
      new THREE.Vector2(effectiveRadius * 0.984, hw * 0.91),
      new THREE.Vector2(sidewallMidR, hw * 1.04),
      new THREE.Vector2(rimR * 1.018, hw * 0.97),
      new THREE.Vector2(rimR * 0.96, hw * 0.87),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
    ];
  } else if (tireType === 'offroad') {
    // Recessed carcass base ready to receive raised 3D trail lugs & biting shoulder blocks
    const carcassR = effectiveRadius * 0.974;
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.88),
      new THREE.Vector2(rimR * 1.02, -hw * 0.98),
      new THREE.Vector2(sidewallMidR, -hw * 1.05),
      new THREE.Vector2(carcassR * 0.985, -hw * 0.92),
      new THREE.Vector2(carcassR, -hw * 0.74),
      new THREE.Vector2(carcassR, hw * 0.74),
      new THREE.Vector2(carcassR * 0.985, hw * 0.92),
      new THREE.Vector2(sidewallMidR, hw * 1.05),
      new THREE.Vector2(rimR * 1.02, hw * 0.98),
      new THREE.Vector2(rimR * 0.96, hw * 0.88),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.88),
    ];
  } else {
    // 'street': balanced dual circumferential rain channels
    tireProfile = [
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
      new THREE.Vector2(rimR * 1.018, -hw * 0.965),
      new THREE.Vector2(sidewallMidR, -hw * 1.032),
      new THREE.Vector2(effectiveRadius * 0.986, -hw * 0.93),
      new THREE.Vector2(effectiveRadius, -hw * 0.72),
      new THREE.Vector2(effectiveRadius, -hw * 0.34),
      new THREE.Vector2(grooveR, -hw * 0.31),
      new THREE.Vector2(grooveR, -hw * 0.25),
      new THREE.Vector2(effectiveRadius, -hw * 0.22),
      new THREE.Vector2(effectiveRadius, hw * 0.22),
      new THREE.Vector2(grooveR, hw * 0.25),
      new THREE.Vector2(grooveR, hw * 0.31),
      new THREE.Vector2(effectiveRadius, hw * 0.34),
      new THREE.Vector2(effectiveRadius, hw * 0.72),
      new THREE.Vector2(effectiveRadius * 0.986, hw * 0.93),
      new THREE.Vector2(sidewallMidR, hw * 1.032),
      new THREE.Vector2(rimR * 1.018, hw * 0.965),
      new THREE.Vector2(rimR * 0.96, hw * 0.87),
      new THREE.Vector2(rimR * 0.92, hw * 0.78),
      new THREE.Vector2(rimR * 0.92, -hw * 0.78),
      new THREE.Vector2(rimR * 0.96, -hw * 0.87),
    ];
  }

  let tireGeo: THREE.BufferGeometry = new THREE.LatheGeometry(tireProfile, 36);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();

  if (tireType === 'offroad') {
    const tireParts: THREE.BufferGeometry[] = [tireGeo];
    const lugCount = 18;
    const lugThickness = Math.max(0.012, effectiveRadius * 0.042);
    const lugDepth = Math.max(0.024, (effectiveRadius * Math.PI * 2) / (lugCount * 2.25));
    const centerLugW = width * 0.26;
    const shoulderLugW = width * 0.28;
    const radialCenter = effectiveRadius * 0.988;
    for (let li = 0; li < lugCount; li++) {
      const a = (li / lugCount) * Math.PI * 2;
      const stagger = li % 2 === 0 ? 0.14 : -0.14;
      // Outer & inner aggressive shoulder blocks
      for (const sideX of [-1, 1]) {
        const sLug = new THREE.BoxGeometry(shoulderLugW, lugThickness, lugDepth);
        sLug.rotateY(sideX * 0.24);
        sLug.translate(sideX * hw * 0.62, radialCenter, 0);
        sLug.rotateX(a + (sideX < 0 ? 0.12 : 0));
        tireParts.push(sLug);
      }
      // Staggered center traction block
      const cLug = new THREE.BoxGeometry(centerLugW, lugThickness * 0.95, lugDepth * 0.9);
      cLug.rotateY(stagger);
      cLug.translate(0, radialCenter, 0);
      cLug.rotateX(a + Math.PI / lugCount);
      tireParts.push(cLug);
    }
    tireGeo = mergeCarParts(tireParts);
    tireGeo.computeVertexNormals();
  }

  // 1b. Molded sidewall bead + rim-protector ribs.
  // These shallow circumferential details catch studio highlights without changing
  // tire dimensions or adding per-frame draw calls (they are merged into tireGeo).
  const sidewallDetails: THREE.BufferGeometry[] = [tireGeo];
  for (const side of [-1, 1]) {
    const sidewallX = side * hw * 0.84;

    const shoulderRib = new THREE.TorusGeometry(
      sidewallMidR * 1.035,
      Math.max(0.0028, effectiveRadius * 0.008),
      6,
      48
    );
    shoulderRib.rotateY(Math.PI / 2);
    shoulderRib.translate(sidewallX, 0, 0);
    sidewallDetails.push(shoulderRib);

    const beadGuard = new THREE.TorusGeometry(
      rimR * 1.045,
      Math.max(0.0022, effectiveRadius * 0.0055),
      5,
      48
    );
    beadGuard.rotateY(Math.PI / 2);
    beadGuard.translate(sidewallX, 0, 0);
    sidewallDetails.push(beadGuard);
  }
  tireGeo = mergeCarParts(sidewallDetails);
  tireGeo.computeVertexNormals();

  // 2. Concave / Stepped Sculpted Alloy Rim
  const rimParts: THREE.BufferGeometry[] = [];
  const barrelWidth = width * 0.82;
  const barrelLip = new THREE.CylinderGeometry(rimR, rimR, barrelWidth, 32, 1, true);
  barrelLip.rotateZ(Math.PI / 2);
  rimParts.push(barrelLip);

  const innerLip = new THREE.CylinderGeometry(rimR * 0.945, rimR * 0.945, barrelWidth, 32, 1, true);
  innerLip.rotateZ(Math.PI / 2);
  rimParts.push(innerLip);

  const outerFlange = new THREE.TorusGeometry(rimR * 0.975, 0.011, 8, 32);
  outerFlange.rotateY(Math.PI / 2);
  outerFlange.translate(width * 0.41, 0, 0);
  rimParts.push(outerFlange);

  const isDeepDish =
    wheelStyle === 'deep_dish' || wheelStyle === 'drift_dish_5' || wheelStyle === 'classic';
  const outerStepLip = new THREE.TorusGeometry(
    rimR * (isDeepDish ? 0.922 : 0.935),
    isDeepDish ? 0.011 : 0.007,
    6,
    32
  );
  outerStepLip.rotateY(Math.PI / 2);
  outerStepLip.translate(width * (isDeepDish ? 0.31 : 0.37), 0, 0);
  rimParts.push(outerStepLip);

  const innerFlange = outerFlange.clone();
  innerFlange.translate(-width * 0.82, 0, 0);
  rimParts.push(innerFlange);

  // Builds a tapered sculpted spoke arm from hub to barrel lip with style-accurate concavity
  const buildSingleSpokeFace = (): THREE.BufferGeometry[] => {
    const faceParts: THREE.BufferGeometry[] = [];
    const isConcave =
      wheelStyle === 'helix_10' ||
      wheelStyle === 'forged_6' ||
      wheelStyle === 'drift_dish_5' ||
      wheelStyle === 'sport' ||
      wheelStyle === 'jdm' ||
      wheelStyle === 'deep_dish';

    const hub = new THREE.CylinderGeometry(
      rimR * (isConcave ? 0.20 : 0.22),
      rimR * (isConcave ? 0.23 : 0.25),
      width * (isConcave ? 0.18 : 0.24),
      18
    );
    hub.rotateZ(Math.PI / 2);
    hub.translate(width * (isConcave ? 0.15 : 0.24), 0, 0);
    faceParts.push(hub);

    const centerLockHex =
      wheelStyle === 'prism_5' ||
      wheelStyle === 'helix_10' ||
      wheelStyle === 'aero_blade' ||
      wheelStyle === 'sport' ||
      wheelStyle === 'race' ||
      wheelStyle === 'classic';
    const centerLock = new THREE.CylinderGeometry(
      rimR * 0.118,
      rimR * 0.145,
      width * (isConcave ? 0.21 : 0.28),
      centerLockHex ? 6 : 16
    );
    centerLock.rotateZ(Math.PI / 2);
    centerLock.translate(width * (isConcave ? 0.17 : 0.27), 0, 0);
    faceParts.push(centerLock);

    const hubBevelRing = new THREE.TorusGeometry(rimR * 0.155, 0.0055, 6, 18);
    hubBevelRing.rotateY(Math.PI / 2);
    hubBevelRing.translate(width * (isConcave ? 0.24 : 0.34), 0, 0);
    faceParts.push(hubBevelRing);

    // Subtle TPMS valve stem near inner barrel edge
    const valve = new THREE.CylinderGeometry(0.0045, 0.0055, 0.024, 6);
    valve.rotateX(Math.PI * 0.25);
    valve.translate(width * 0.34, rimR * 0.90, 0.012);
    faceParts.push(valve);

    const showLugs =
      wheelStyle === 'mesh_14' ||
      wheelStyle === 'monolith_disc' ||
      wheelStyle === 'forged_6' ||
      wheelStyle === 'drift_dish_5' ||
      wheelStyle === 'rally_multi_12' ||
      wheelStyle === 'offroad' ||
      wheelStyle === 'jdm' ||
      wheelStyle === 'deep_dish' ||
      wheelStyle === 'mesh' ||
      wheelStyle === 'multi_spoke' ||
      wheelStyle === 'five_spoke';

    if (showLugs) {
      const lugCount = wheelStyle === 'offroad' ? 6 : 5;
      const boltRingR = rimR * 0.175;
      for (let li = 0; li < lugCount; li++) {
        const la = (li / lugCount) * Math.PI * 2;
        const lug = new THREE.CylinderGeometry(0.009, 0.009, 0.022, 6);
        lug.rotateZ(Math.PI / 2);
        lug.translate(
          width * (wheelStyle === 'monolith_disc' ? 0.365 : isConcave ? 0.24 : 0.32),
          Math.sin(la) * boltRingR,
          Math.cos(la) * boltRingR
        );
        faceParts.push(lug);
      }
    }

    const rInner = rimR * 0.185;
    const rOuter = rimR * (isConcave ? 0.968 : 0.955);

    if (wheelStyle === 'helix_10' || wheelStyle === 'sport') {
      // Sculpted Y-5 asymmetrical bilayer twin-arm forged sport wheel (10 peripheral arms)
      const s = new THREE.Shape();
      const splitY = rInner + (rOuter - rInner) * 0.22;
      s.moveTo(-0.011, rInner);
      s.lineTo(0.014, rInner);
      s.lineTo(0.024, splitY);
      s.lineTo(rimR * 0.142, rOuter);
      s.lineTo(rimR * 0.084, rOuter);
      s.lineTo(0.008, splitY + 0.018);
      s.lineTo(-rimR * 0.072, rOuter);
      s.lineTo(-rimR * 0.120, rOuter);
      s.lineTo(-0.015, splitY);
      s.closePath();

      for (let i = 0; i < 5; i++) {
        const ySpoke = extrudeSideProfile(s, 0.016, 0.0025, 6);
        ySpoke.rotateZ(-0.27);
        ySpoke.rotateX((i / 5) * Math.PI * 2);
        ySpoke.translate(width * 0.155, 0, 0);
        faceParts.push(ySpoke);
      }
      const dishRing = new THREE.TorusGeometry(rimR * 0.20, 0.0075, 6, 24);
      dishRing.rotateY(Math.PI / 2);
      dishRing.translate(width * 0.17, 0, 0);
      faceParts.push(dishRing);
    } else if (wheelStyle === 'prism_5') {
      // Original 5 faceted twin-ribbed prism racing spokes with inner tension collar
      const s = new THREE.Shape();
      const splitY = rInner + (rOuter - rInner) * 0.24;
      s.moveTo(-0.014, rInner);
      s.lineTo(0.014, rInner);
      s.lineTo(0.018, splitY);
      s.lineTo(rimR * 0.138, rOuter);
      s.lineTo(rimR * 0.082, rOuter);
      s.lineTo(0.0, splitY + 0.022);
      s.lineTo(-rimR * 0.082, rOuter);
      s.lineTo(-rimR * 0.138, rOuter);
      s.lineTo(-0.018, splitY);
      s.closePath();

      for (let i = 0; i < 5; i++) {
        const prismSpoke = extrudeSideProfile(s, 0.018, 0.0025, 6);
        prismSpoke.rotateZ(-0.15);
        prismSpoke.rotateX((i / 5) * Math.PI * 2);
        prismSpoke.translate(width * 0.255, 0, 0);
        faceParts.push(prismSpoke);
      }
      const tensionRing = new THREE.TorusGeometry(rimR * 0.22, 0.006, 6, 20);
      tensionRing.rotateY(Math.PI / 2);
      tensionRing.translate(width * 0.26, 0, 0);
      faceParts.push(tensionRing);
    } else if (wheelStyle === 'five_spoke') {
      // Bold sculptural chamfered 5-arm star forging with wide brake clearance windows
      const star = new THREE.Shape();
      star.moveTo(-0.024, rInner);
      star.lineTo(0.024, rInner);
      star.lineTo(0.030, (rInner + rOuter) * 0.55);
      star.lineTo(0.020, rOuter);
      star.lineTo(-0.020, rOuter);
      star.lineTo(-0.030, (rInner + rOuter) * 0.55);
      star.closePath();

      for (let i = 0; i < 5; i++) {
        const sp = extrudeSideProfile(star, 0.024, 0.0035, 6);
        sp.rotateZ(-0.18);
        sp.rotateX((i / 5) * Math.PI * 2);
        sp.translate(width * 0.24, 0, 0);
        faceParts.push(sp);
      }
      const starRing = new THREE.TorusGeometry(rimR * 0.24, 0.007, 6, 24);
      starRing.rotateY(Math.PI / 2);
      starRing.translate(width * 0.25, 0, 0);
      faceParts.push(starRing);
    } else if (wheelStyle === 'race') {
      // Ultralight 7-spoke center-lock track wheel with outer billet aero ring & hub pockets
      const aeroTrackRing = new THREE.TorusGeometry(rimR * 0.89, 0.010, 8, 32);
      aeroTrackRing.rotateY(Math.PI / 2);
      aeroTrackRing.translate(width * 0.345, 0, 0);
      faceParts.push(aeroTrackRing);

      const spoke = new THREE.Shape();
      spoke.moveTo(-0.011, rInner);
      spoke.lineTo(0.011, rInner);
      spoke.lineTo(0.015, rOuter);
      spoke.lineTo(-0.015, rOuter);
      spoke.closePath();

      for (let i = 0; i < 7; i++) {
        const sp = extrudeSideProfile(spoke, 0.017, 0.0025, 6);
        sp.rotateZ(-0.18);
        sp.rotateX((i / 7) * Math.PI * 2);
        sp.translate(width * 0.23, 0, 0);
        faceParts.push(sp);
      }
      const lockCollar = new THREE.CylinderGeometry(rimR * 0.22, rimR * 0.26, width * 0.08, 12);
      lockCollar.rotateZ(Math.PI / 2);
      lockCollar.translate(width * 0.29, 0, 0);
      faceParts.push(lockCollar);
    } else if (wheelStyle === 'aero_blade' || wheelStyle === 'luxury') {
      // 9 / 10 swept directional machined turbine blades + sculpted aero shroud ring
      const bladeCount = wheelStyle === 'luxury' ? 10 : 9;
      const aeroRing = new THREE.TorusGeometry(rimR * 0.84, 0.011, 8, 28);
      aeroRing.rotateY(Math.PI / 2);
      aeroRing.translate(width * 0.36, 0, 0);
      faceParts.push(aeroRing);

      if (wheelStyle === 'luxury') {
        const innerCap = new THREE.CylinderGeometry(rimR * 0.31, rimR * 0.34, width * 0.09, 24);
        innerCap.rotateZ(Math.PI / 2);
        innerCap.translate(width * 0.33, 0, 0);
        faceParts.push(innerCap);
      }

      const blade = new THREE.Shape();
      blade.moveTo(-0.010, rInner);
      blade.lineTo(0.012, rInner);
      blade.quadraticCurveTo(0.044, (rInner + rOuter) * 0.5, 0.022, rOuter);
      blade.lineTo(-0.004, rOuter);
      blade.quadraticCurveTo(0.016, (rInner + rOuter) * 0.5, -0.010, rInner);
      blade.closePath();

      for (let i = 0; i < bladeCount; i++) {
        const b = extrudeSideProfile(blade, 0.016, 0.002, 8);
        b.rotateZ(-0.13);
        b.rotateX((i / bladeCount) * Math.PI * 2);
        b.translate(width * 0.25, 0, 0);
        faceParts.push(b);
      }
    } else if (wheelStyle === 'offroad') {
      // Heavy-duty 6-pillar rugged off-road wheel + outer beadlock ring & 14 perimeter bolts
      const beadlockCollar = new THREE.TorusGeometry(rimR * 0.905, 0.016, 8, 32);
      beadlockCollar.rotateY(Math.PI / 2);
      beadlockCollar.translate(width * 0.36, 0, 0);
      faceParts.push(beadlockCollar);

      const beadBoltCount = 14;
      for (let bi = 0; bi < beadBoltCount; bi++) {
        const ba = (bi / beadBoltCount) * Math.PI * 2;
        const bHead = new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6);
        bHead.rotateZ(Math.PI / 2);
        bHead.translate(
          width * 0.375,
          Math.sin(ba) * rimR * 0.905,
          Math.cos(ba) * rimR * 0.905
        );
        faceParts.push(bHead);
      }

      const pillar = new THREE.Shape();
      pillar.moveTo(-0.022, rInner);
      pillar.lineTo(0.022, rInner);
      pillar.lineTo(0.028, rimR * 0.87);
      pillar.lineTo(-0.028, rimR * 0.87);
      pillar.closePath();

      for (let i = 0; i < 6; i++) {
        const p = extrudeSideProfile(pillar, 0.026, 0.003, 6);
        p.rotateZ(-0.14);
        p.rotateX((i / 6) * Math.PI * 2);
        p.translate(width * 0.22, 0, 0);
        faceParts.push(p);
      }
    } else if (wheelStyle === 'classic') {
      // Stepped-lip vintage cross-lattice wheel with 10 V-spoke pairs, perimeter bolts, & knock-off spinner
      const innerStepRing = new THREE.TorusGeometry(rimR * 0.86, 0.010, 8, 32);
      innerStepRing.rotateY(Math.PI / 2);
      innerStepRing.translate(width * 0.26, 0, 0);
      faceParts.push(innerStepRing);

      const spinnerArm = new THREE.BoxGeometry(width * 0.08, rimR * 0.36, 0.022);
      spinnerArm.translate(width * 0.35, 0, 0);
      faceParts.push(spinnerArm);

      const crossSpoke = new THREE.Shape();
      crossSpoke.moveTo(-0.006, rInner);
      crossSpoke.lineTo(0.006, rInner);
      crossSpoke.lineTo(0.026, rimR * 0.86);
      crossSpoke.lineTo(0.015, rimR * 0.86);
      crossSpoke.closePath();

      for (let i = 0; i < 10; i++) {
        const baseA = (i / 10) * Math.PI * 2;
        const sA = extrudeSideProfile(crossSpoke, 0.012, 0.0018, 4);
        sA.rotateZ(-0.07);
        sA.rotateX(baseA);
        sA.translate(width * 0.22, 0, 0);
        faceParts.push(sA);

        const sB = extrudeSideProfile(crossSpoke, 0.012, 0.0018, 4);
        sB.scale(1, 1, -1);
        sB.rotateZ(-0.07);
        sB.rotateX(baseA + Math.PI / 10);
        sB.translate(width * 0.22, 0, 0);
        faceParts.push(sB);
      }
    } else if (wheelStyle === 'mesh' || wheelStyle === 'mesh_14') {
      if (wheelStyle === 'mesh') {
        // 8 interlaced Y-pairs forming a dense 16-spoke cross-mesh web
        const yMesh = new THREE.Shape();
        const splitY = rInner + (rOuter - rInner) * 0.26;
        yMesh.moveTo(-0.008, rInner);
        yMesh.lineTo(0.008, rInner);
        yMesh.lineTo(0.013, splitY);
        yMesh.lineTo(rimR * 0.095, rOuter);
        yMesh.lineTo(rimR * 0.056, rOuter);
        yMesh.lineTo(0.0, splitY + 0.016);
        yMesh.lineTo(-rimR * 0.056, rOuter);
        yMesh.lineTo(-rimR * 0.095, rOuter);
        yMesh.lineTo(-0.013, splitY);
        yMesh.closePath();

        for (let i = 0; i < 8; i++) {
          const sp = extrudeSideProfile(yMesh, 0.014, 0.002, 5);
          sp.rotateZ(-0.11);
          sp.rotateX((i / 8) * Math.PI * 2);
          sp.translate(width * 0.265, 0, 0);
          faceParts.push(sp);
        }
      } else {
        // 'mesh_14': 14 slender machined interlocking radial grand-touring spokes
        const spoke = new THREE.Shape();
        spoke.moveTo(-0.0085, rInner);
        spoke.lineTo(0.0085, rInner);
        spoke.lineTo(0.0058, rOuter);
        spoke.lineTo(-0.0058, rOuter);
        spoke.closePath();

        for (let i = 0; i < 14; i++) {
          const sp = extrudeSideProfile(spoke, 0.015, 0.002, 4);
          sp.rotateZ(-0.09);
          sp.rotateX((i / 14) * Math.PI * 2);
          sp.translate(width * 0.29, 0, 0);
          faceParts.push(sp);
        }
      }
    } else if (wheelStyle === 'forged_6' || wheelStyle === 'jdm') {
      // Crisp 6-spoke forged JDM monoblock concave wheel
      const spoke = new THREE.Shape();
      spoke.moveTo(-0.016, rInner);
      spoke.lineTo(0.016, rInner);
      spoke.lineTo(0.023, rOuter);
      spoke.lineTo(-0.023, rOuter);
      spoke.closePath();

      for (let i = 0; i < 6; i++) {
        const sp = extrudeSideProfile(spoke, 0.020, 0.003, 6);
        sp.rotateZ(wheelStyle === 'jdm' ? -0.27 : -0.24);
        sp.rotateX((i / 6) * Math.PI * 2);
        sp.translate(width * (wheelStyle === 'jdm' ? 0.165 : 0.18), 0, 0);
        faceParts.push(sp);
      }
    } else if (wheelStyle === 'drift_dish_5' || wheelStyle === 'deep_dish') {
      // Deep-stepped lip 5-spoke drift/dish wheel with chamfered star arms & 3-piece rim rivets
      const stepLip = new THREE.TorusGeometry(rimR * 0.905, 0.015, 8, 28);
      stepLip.rotateY(Math.PI / 2);
      stepLip.translate(width * 0.37, 0, 0);
      faceParts.push(stepLip);

      if (wheelStyle === 'deep_dish') {
        const innerStep = new THREE.TorusGeometry(rimR * 0.835, 0.011, 8, 28);
        innerStep.rotateY(Math.PI / 2);
        innerStep.translate(width * 0.25, 0, 0);
        faceParts.push(innerStep);

        for (let ri = 0; ri < 20; ri++) {
          const ra = (ri / 20) * Math.PI * 2;
          const rivet = new THREE.CylinderGeometry(0.0048, 0.0048, 0.014, 6);
          rivet.rotateZ(Math.PI / 2);
          rivet.translate(
            width * 0.26,
            Math.sin(ra) * rimR * 0.835,
            Math.cos(ra) * rimR * 0.835
          );
          faceParts.push(rivet);
        }
      }

      const arm = new THREE.Shape();
      arm.moveTo(-0.020, rInner);
      arm.lineTo(0.020, rInner);
      arm.lineTo(0.032, rimR * (wheelStyle === 'deep_dish' ? 0.84 : 0.88));
      arm.lineTo(-0.032, rimR * (wheelStyle === 'deep_dish' ? 0.84 : 0.88));
      arm.closePath();

      for (let i = 0; i < 5; i++) {
        const sp = extrudeSideProfile(arm, 0.022, 0.003, 6);
        sp.rotateZ(-0.29);
        sp.rotateX((i / 5) * Math.PI * 2);
        sp.translate(width * (wheelStyle === 'deep_dish' ? 0.125 : 0.145), 0, 0);
        faceParts.push(sp);
      }
    } else if (wheelStyle === 'rally_multi_12' || wheelStyle === 'multi_spoke') {
      // Multi-spoke competition wheel (12 or 14 fins + outer tension collar)
      const count = wheelStyle === 'multi_spoke' ? 15 : 12;
      const rallyRing = new THREE.TorusGeometry(rimR * 0.92, 0.009, 8, 28);
      rallyRing.rotateY(Math.PI / 2);
      rallyRing.translate(width * 0.32, 0, 0);
      faceParts.push(rallyRing);

      const spoke = new THREE.Shape();
      spoke.moveTo(-0.009, rInner);
      spoke.lineTo(0.009, rInner);
      spoke.lineTo(0.011, rOuter);
      spoke.lineTo(-0.011, rOuter);
      spoke.closePath();

      for (let i = 0; i < count; i++) {
        const sp = extrudeSideProfile(spoke, 0.015, 0.002, 4);
        sp.rotateZ(-0.10);
        sp.rotateX((i / count) * Math.PI * 2);
        sp.translate(width * 0.28, 0, 0);
        faceParts.push(sp);
      }
    } else {
      // 'monolith_disc': Coachbuilt sculpted aero-disc + radial perimeter cooling flutes
      const dishProfile = [
        new THREE.Vector2(0.001, 0.02),
        new THREE.Vector2(rimR * 0.30, 0.024),
        new THREE.Vector2(rimR * 0.72, 0.012),
        new THREE.Vector2(rimR * 0.74, -0.012),
        new THREE.Vector2(0.001, -0.008),
      ];
      const dish = new THREE.LatheGeometry(dishProfile, 28);
      dish.rotateZ(-Math.PI / 2);
      dish.translate(width * 0.35, 0, 0);
      faceParts.push(dish);

      const flute = new THREE.Shape();
      flute.moveTo(-0.012, rimR * 0.70);
      flute.lineTo(0.012, rimR * 0.70);
      flute.lineTo(0.018, rOuter);
      flute.lineTo(-0.018, rOuter);
      flute.closePath();
      for (let i = 0; i < 12; i++) {
        const fl = extrudeSideProfile(flute, 0.016, 0.002, 4);
        fl.rotateZ(-0.08);
        fl.rotateX((i / 12) * Math.PI * 2);
        fl.translate(width * 0.34, 0, 0);
        faceParts.push(fl);
      }
    }
    return faceParts;
  };

  const rightFace = buildSingleSpokeFace();
  rimParts.push(...rightFace);
  // Mirror to -X side via right-handed 180° Y rotation so normals stay outward on both faces
  for (const part of rightFace) {
    const m = part.clone();
    m.rotateY(Math.PI);
    rimParts.push(m);
  }

  // 3. Vented Performance Brake Rotor (safely tucked inside rim barrel regardless of rim size)
  const maxInnerClearance = rimR * 0.87;
  const rotorOuterR = Math.min(maxInnerClearance * 0.94, effectiveRadius * 0.59 * rotorScale);
  const rotorInnerR = rotorOuterR * 0.41;
  // Keep only the vented outer barrel wall; the two faces below provide the
  // annular friction surfaces and leave the center/drill ports physically open.
  const rotorDisc = new THREE.CylinderGeometry(
    rotorOuterR,
    rotorOuterR,
    width * 0.10,
    28,
    1,
    true
  );
  rotorDisc.rotateZ(Math.PI / 2);

  // Planar annular rotor faces with real through-holes plus radial UVs for the
  // machined cross-drilled / J-hook surface texture.
  const makeRotorFace = (xOffset: number, flipY: boolean): THREE.BufferGeometry => {
    const faceShape = new THREE.Shape();
    faceShape.absarc(0, 0, rotorOuterR * 0.992, 0, Math.PI * 2, false);

    const centerCutout = new THREE.Path();
    centerCutout.absarc(0, 0, rotorInnerR, 0, Math.PI * 2, true);
    faceShape.holes.push(centerCutout);

    const drillCount = 16;
    const drillTrackR = rotorOuterR * 0.72;
    const drillRadius = Math.max(0.0022, rotorOuterR * 0.022);
    for (let i = 0; i < drillCount; i++) {
      const angle = (i / drillCount) * Math.PI * 2;
      const drill = new THREE.Path();
      drill.absarc(
        Math.cos(angle) * drillTrackR,
        Math.sin(angle) * drillTrackR,
        drillRadius,
        0,
        Math.PI * 2,
        true
      );
      faceShape.holes.push(drill);
    }

    const ring = new THREE.ShapeGeometry(faceShape, 36);
    const pos = ring.getAttribute('position');
    const uv = ring.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      uv.setXY(i, 0.5 + (px / rotorOuterR) * 0.49, 0.5 + (py / rotorOuterR) * 0.49);
    }
    uv.needsUpdate = true;
    ring.rotateY(flipY ? -Math.PI / 2 : Math.PI / 2);
    ring.translate(xOffset, 0, 0);
    return ring;
  };
  const rotorFacePos = makeRotorFace(width * 0.052, false);
  const rotorFaceNeg = makeRotorFace(-width * 0.052, true);

  const hatR = rotorOuterR * 0.44;
  const rotorHat = new THREE.CylinderGeometry(hatR, hatR * 1.08, width * 0.20, 20);
  rotorHat.rotateZ(Math.PI / 2);
  const rotorParts: THREE.BufferGeometry[] = [rotorDisc, rotorFacePos, rotorFaceNeg, rotorHat];
  const bobbinRingR = hatR * 0.98;
  for (let bi = 0; bi < 8; bi++) {
    const ba = (bi / 8) * Math.PI * 2;
    const bobbin = new THREE.CylinderGeometry(0.0055, 0.0055, width * 0.13, 6);
    bobbin.rotateZ(Math.PI / 2);
    bobbin.translate(0, Math.sin(ba) * bobbinRingR, Math.cos(ba) * bobbinRingR);
    rotorParts.push(bobbin);
  }
  const brakeGeo = mergeCarParts(rotorParts);

  // 4. Curved Multi-Piston Fixed Brake Caliper (arc wrapping rotor rim + bridge ribs + piston bosses)
  const calRIn = rotorOuterR * 0.71;
  const calROut = Math.min(maxInnerClearance * 0.98, rotorOuterR * 1.04);
  const calStart = Math.PI * 0.62;
  const calEnd = Math.PI * 0.96;
  const calShape = new THREE.Shape();
  const arcSteps = 10;
  for (let i = 0; i <= arcSteps; i++) {
    const a = calStart + (i / arcSteps) * (calEnd - calStart);
    const x = Math.cos(a) * calROut;
    const y = Math.sin(a) * calROut;
    if (i === 0) calShape.moveTo(x, y);
    else calShape.lineTo(x, y);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const a = calStart + (i / arcSteps) * (calEnd - calStart);
    calShape.lineTo(Math.cos(a) * calRIn, Math.sin(a) * calRIn);
  }
  calShape.closePath();
  const caliperMain = extrudeSideProfile(calShape, width * 0.26, 0.008, 8);
  const caliperBridge = new THREE.BoxGeometry(width * 0.28, rotorOuterR * 0.085, rotorOuterR * 0.15);
  caliperBridge.rotateX(Math.PI * 0.78);
  const midCalA = (calStart + calEnd) * 0.5;
  caliperBridge.translate(
    0,
    Math.sin(midCalA) * (calROut * 0.92),
    Math.cos(midCalA) * (calROut * 0.92)
  );
  const calParts: THREE.BufferGeometry[] = [caliperMain, caliperBridge];
  for (const frac of [0.22, 0.50, 0.78]) {
    const pa = calStart + frac * (calEnd - calStart);
    const pistonBoss = new THREE.CylinderGeometry(
      rotorOuterR * 0.072,
      rotorOuterR * 0.076,
      width * 0.295,
      8
    );
    pistonBoss.rotateZ(Math.PI / 2);
    pistonBoss.translate(
      0,
      Math.sin(pa) * (calRIn + (calROut - calRIn) * 0.52),
      Math.cos(pa) * (calRIn + (calROut - calRIn) * 0.52)
    );
    calParts.push(pistonBoss);
  }
  const caliperGeo = mergeCarParts(calParts);
  caliperGeo.computeVertexNormals();

  return {
    tireGeo,
    rimGeo: mergeCarParts(rimParts),
    brakeGeo,
    caliperGeo,
  };
}

/**
 * Builds an extruded 3D metallic brand emblem badge centered around local origin (X/Y plane, depth along Z).
 * Used on exterior noses/decks and steering-wheel hubs for each of our 10 original fictional marques.
 */
export function buildBrandBadgeGeo(
  emblemKind: BrandEmblemKind,
  widthM = 0.055
): THREE.BufferGeometry {
  const s = widthM * 0.5;
  const depthZ = Math.max(0.003, widthM * 0.14);
  const parts: THREE.BufferGeometry[] = [];

  const pushShape = (shape: THREE.Shape, zScale = 1.0) => {
    parts.push(extrudeFrontProfile(shape, depthZ * zScale, Math.min(0.0016, widthM * 0.03), 10));
  };

  if (emblemKind === 'solen_crest') {
    const outer = new THREE.Shape();
    outer.moveTo(0, s * 0.96);
    outer.lineTo(s * 0.84, s * 0.36);
    outer.lineTo(s * 0.68, -s * 0.72);
    outer.lineTo(0, -s * 0.98);
    outer.lineTo(-s * 0.68, -s * 0.72);
    outer.lineTo(-s * 0.84, s * 0.36);
    outer.closePath();
    const hole = new THREE.Path();
    hole.moveTo(0, s * 0.66);
    hole.lineTo(-s * 0.56, s * 0.24);
    hole.lineTo(-s * 0.45, -s * 0.50);
    hole.lineTo(0, -s * 0.70);
    hole.lineTo(s * 0.45, -s * 0.50);
    hole.lineTo(s * 0.56, s * 0.24);
    hole.closePath();
    outer.holes.push(hole);
    pushShape(outer);
    const bar = new THREE.BoxGeometry(s * 0.22, s * 1.15, depthZ * 1.15);
    parts.push(bar);
  } else if (emblemKind === 'boreal_compass') {
    const ring = new THREE.TorusGeometry(s * 0.78, s * 0.13, 8, 20);
    parts.push(ring);
    const star = new THREE.Shape();
    star.moveTo(0, s * 0.62);
    star.lineTo(s * 0.18, s * 0.18);
    star.lineTo(s * 0.62, 0);
    star.lineTo(s * 0.18, -s * 0.18);
    star.lineTo(0, -s * 0.62);
    star.lineTo(-s * 0.18, -s * 0.18);
    star.lineTo(-s * 0.62, 0);
    star.lineTo(-s * 0.18, s * 0.18);
    star.closePath();
    pushShape(star, 1.1);
  } else if (emblemKind === 'arch_spire') {
    const arch = new THREE.TorusGeometry(s * 0.72, s * 0.14, 8, 18, Math.PI * 1.35);
    arch.rotateZ(-Math.PI * 0.175);
    parts.push(arch);
    const spire = new THREE.BoxGeometry(s * 0.2, s * 1.25, depthZ * 1.1);
    parts.push(spire);
  } else if (emblemKind === 'prism_bolt') {
    const hex = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      if (i === 0) hex.moveTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
      else hex.lineTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
    }
    hex.closePath();
    const inner = new THREE.Path();
    for (let i = 5; i >= 0; i--) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      if (i === 5) inner.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
      else inner.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
    }
    inner.closePath();
    hex.holes.push(inner);
    pushShape(hex);
    const bolt = new THREE.Shape();
    bolt.moveTo(s * 0.15, s * 0.56);
    bolt.lineTo(-s * 0.34, s * 0.04);
    bolt.lineTo(s * 0.06, s * 0.04);
    bolt.lineTo(-s * 0.15, -s * 0.56);
    bolt.lineTo(s * 0.34, -s * 0.04);
    bolt.lineTo(-s * 0.06, -s * 0.04);
    bolt.closePath();
    pushShape(bolt, 1.15);
  } else if (emblemKind === 'tauern_chevron') {
    const hexShield = new THREE.Shape();
    hexShield.moveTo(0, s * 0.96);
    hexShield.lineTo(s * 0.82, s * 0.48);
    hexShield.lineTo(s * 0.64, -s * 0.56);
    hexShield.lineTo(0, -s * 0.98);
    hexShield.lineTo(-s * 0.64, -s * 0.56);
    hexShield.lineTo(-s * 0.82, s * 0.48);
    hexShield.closePath();
    pushShape(hexShield, 0.88);
    const speedBarA = new THREE.BoxGeometry(s * 1.15, s * 0.15, depthZ * 1.25);
    speedBarA.rotateZ(0.38);
    speedBarA.translate(0, s * 0.14, 0);
    const speedBarB = new THREE.BoxGeometry(s * 1.15, s * 0.15, depthZ * 1.25);
    speedBarB.rotateZ(0.38);
    speedBarB.translate(0, -s * 0.22, 0);
    parts.push(speedBarA, speedBarB);
  } else if (emblemKind === 'morven_pinion') {
    const wing = new THREE.Shape();
    wing.moveTo(-s * 1.15, s * 0.44);
    wing.lineTo(-s * 0.26, s * 0.18);
    wing.lineTo(0, s * 0.62);
    wing.lineTo(s * 0.26, s * 0.18);
    wing.lineTo(s * 1.15, s * 0.44);
    wing.lineTo(s * 0.86, -s * 0.22);
    wing.lineTo(0, -s * 0.56);
    wing.lineTo(-s * 0.86, -s * 0.22);
    wing.closePath();
    pushShape(wing);
  } else if (emblemKind === 'monolith_crest') {
    const oct = new THREE.Shape();
    oct.moveTo(-s * 0.42, -s * 0.92);
    oct.lineTo(s * 0.42, -s * 0.92);
    oct.lineTo(s * 0.86, -s * 0.42);
    oct.lineTo(s * 0.86, s * 0.42);
    oct.lineTo(s * 0.42, s * 0.92);
    oct.lineTo(-s * 0.42, s * 0.92);
    oct.lineTo(-s * 0.86, s * 0.42);
    oct.lineTo(-s * 0.86, -s * 0.42);
    oct.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-s * 0.28, -s * 0.66);
    hole.lineTo(-s * 0.62, -s * 0.28);
    hole.lineTo(-s * 0.62, s * 0.28);
    hole.lineTo(-s * 0.28, s * 0.66);
    hole.lineTo(s * 0.28, s * 0.66);
    hole.lineTo(s * 0.62, s * 0.28);
    hole.lineTo(s * 0.62, -s * 0.28);
    hole.lineTo(s * 0.28, -s * 0.66);
    hole.closePath();
    oct.holes.push(hole);
    pushShape(oct);
    const prism = new THREE.Shape();
    prism.moveTo(0, s * 0.56);
    prism.lineTo(s * 0.44, 0);
    prism.lineTo(0, -s * 0.56);
    prism.lineTo(-s * 0.44, 0);
    prism.closePath();
    pushShape(prism, 1.15);
  } else if (emblemKind === 'winged_octa') {
    const ring = new THREE.TorusGeometry(s * 0.78, s * 0.12, 8, 20);
    parts.push(ring);
    for (const side of [-1, 1]) {
      const chev = new THREE.Shape();
      chev.moveTo(side * s * 0.48, s * 0.44);
      chev.lineTo(side * s * 0.08, 0);
      chev.lineTo(side * s * 0.48, -s * 0.44);
      chev.lineTo(side * s * 0.28, -s * 0.44);
      chev.lineTo(side * s * 0.02, 0);
      chev.lineTo(side * s * 0.28, s * 0.44);
      chev.closePath();
      pushShape(chev, 1.1);
    }
  } else if (emblemKind === 'kurogane_lattice') {
    const hex = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      if (i === 0) hex.moveTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
      else hex.lineTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
    }
    hex.closePath();
    const inner = new THREE.Path();
    for (let i = 5; i >= 0; i--) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      if (i === 5) inner.moveTo(Math.cos(a) * s * 0.64, Math.sin(a) * s * 0.64);
      else inner.lineTo(Math.cos(a) * s * 0.64, Math.sin(a) * s * 0.64);
    }
    inner.closePath();
    hex.holes.push(inner);
    pushShape(hex);
    const slash = new THREE.BoxGeometry(s * 1.45, s * 0.16, depthZ * 1.18);
    slash.rotateZ(0.62);
    const rivet = new THREE.CylinderGeometry(s * 0.18, s * 0.18, depthZ * 1.25, 10);
    rivet.rotateX(Math.PI / 2);
    parts.push(slash, rivet);
  } else if (emblemKind === 'asagiri_torii') {
    const ring = new THREE.TorusGeometry(s * 0.80, s * 0.11, 8, 22);
    const topBar = new THREE.BoxGeometry(s * 1.25, s * 0.15, depthZ * 1.15);
    topBar.translate(0, s * 0.34, 0);
    const midBar = new THREE.BoxGeometry(s * 0.96, s * 0.12, depthZ * 1.12);
    midBar.translate(0, s * 0.04, 0);
    const pL = new THREE.BoxGeometry(s * 0.14, s * 0.92, depthZ * 1.12);
    pL.translate(-s * 0.28, -s * 0.10, 0);
    const pR = new THREE.BoxGeometry(s * 0.14, s * 0.92, depthZ * 1.12);
    pR.translate(s * 0.28, -s * 0.10, 0);
    parts.push(ring, topBar, midBar, pL, pR);
  } else if (emblemKind === 'tatsumi_crest') {
    const shield = new THREE.Shape();
    shield.moveTo(0, s * 0.96);
    shield.lineTo(s * 0.86, s * 0.38);
    shield.lineTo(s * 0.56, -s * 0.86);
    shield.lineTo(-s * 0.56, -s * 0.86);
    shield.lineTo(-s * 0.86, s * 0.38);
    shield.closePath();
    pushShape(shield, 0.9);
    const diamond = new THREE.Shape();
    diamond.moveTo(0, s * 0.58);
    diamond.lineTo(s * 0.44, -s * 0.05);
    diamond.lineTo(0, -s * 0.48);
    diamond.lineTo(-s * 0.44, -s * 0.05);
    diamond.closePath();
    pushShape(diamond, 1.22);
  } else if (emblemKind === 'hoshino_star') {
    const oval = new THREE.TorusGeometry(s * 0.72, s * 0.12, 8, 20);
    oval.scale(1.18, 0.82, 1.0);
    parts.push(oval);
    const star = new THREE.Shape();
    star.moveTo(0, s * 0.56);
    star.lineTo(s * 0.16, s * 0.16);
    star.lineTo(s * 0.56, 0);
    star.lineTo(s * 0.16, -s * 0.16);
    star.lineTo(0, -s * 0.56);
    star.lineTo(-s * 0.16, -s * 0.16);
    star.lineTo(-s * 0.56, 0);
    star.lineTo(-s * 0.16, s * 0.16);
    star.closePath();
    pushShape(star, 1.2);
  } else if (emblemKind === 'shiden_bolt') {
    const tri = new THREE.Shape();
    tri.moveTo(0, s * 0.96);
    tri.lineTo(s * 0.92, -s * 0.68);
    tri.lineTo(-s * 0.92, -s * 0.68);
    tri.closePath();
    const inner = new THREE.Path();
    inner.moveTo(0, s * 0.58);
    inner.lineTo(-s * 0.56, -s * 0.46);
    inner.lineTo(s * 0.56, -s * 0.46);
    inner.closePath();
    tri.holes.push(inner);
    pushShape(tri);
    const spark = new THREE.Shape();
    spark.moveTo(s * 0.12, s * 0.44);
    spark.lineTo(-s * 0.26, -s * 0.04);
    spark.lineTo(s * 0.06, -s * 0.04);
    spark.lineTo(-s * 0.12, -s * 0.52);
    spark.lineTo(s * 0.26, -s * 0.02);
    spark.lineTo(-s * 0.06, -s * 0.02);
    spark.closePath();
    pushShape(spark, 1.22);
  } else {
    // 'caldera_delta'
    const delta = new THREE.Shape();
    delta.moveTo(0, s * 0.94);
    delta.lineTo(s * 0.88, -s * 0.74);
    delta.lineTo(0, -s * 0.34);
    delta.lineTo(-s * 0.88, -s * 0.74);
    delta.closePath();
    pushShape(delta);
  }

  return mergeCarParts(parts);
}
