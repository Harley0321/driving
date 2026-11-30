import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type WheelStyle =
  | 'forged_y_spoke'
  | 'forged_concave'
  | 'aero_turbine'
  | 'luxury_multispoke'
  | 'luxury_monoblock';

export type WingStyle =
  | 'none'
  | 'ducktail'
  | 'swan_neck'
  | 'dual_tier'
  | 'active_curved'
  | 'twin_fins';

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
  thicknessY = 0.032,
  protrusion = 0.09
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, depthZ);
  shape.lineTo(-halfW * 0.96, 0.02);
  shape.quadraticCurveTo(-halfW * 0.52, -protrusion, 0, -protrusion * 1.15);
  shape.quadraticCurveTo(halfW * 0.52, -protrusion, halfW * 0.96, 0.02);
  shape.lineTo(halfW, depthZ);
  shape.closePath();
  return extrudePlanProfile(shape, thicknessY, 0.004, 14);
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
 * Builds an arched hollow flying buttress (Ford GT / LaFerrari style) spanning from roof to rear haunch.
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
 * Builds a Y-shaped LED DRL / taillight blade (Lamborghini Revuelto / Huracán STO signature).
 */
export function buildYLightSignature(scale = 0.14, depthZ = 0.032): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = scale;
  const h = scale * 0.72;
  const t = scale * 0.13;
  // Horizontal inner stem -> splits into upper and lower outer forks
  s.moveTo(-w * 0.55, -t * 0.5);
  s.lineTo(0.0, -t * 0.5);
  s.lineTo(w * 0.48, -h * 0.55);
  s.lineTo(w * 0.58, -h * 0.42);
  s.lineTo(w * 0.16, 0);
  s.lineTo(w * 0.58, h * 0.42);
  s.lineTo(w * 0.48, h * 0.55);
  s.lineTo(0.0, t * 0.5);
  s.lineTo(-w * 0.55, t * 0.5);
  s.closePath();
  return extrudeFrontProfile(s, depthZ, 0.003, 6);
}

/**
 * Builds a swept boomerang / C-blade LED DRL (McLaren / Aston / Lexus signature).
 */
export function buildBoomerangLightGeo(
  widthX = 0.18,
  heightY = 0.11,
  thickness = 0.022,
  depthZ = 0.036
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-widthX * 0.5, -heightY * 0.35);
  s.quadraticCurveTo(widthX * 0.15, -heightY * 0.45, widthX * 0.46, heightY * 0.45);
  s.lineTo(widthX * 0.32, heightY * 0.52);
  s.quadraticCurveTo(widthX * 0.05, -heightY * 0.22, -widthX * 0.46, -heightY * 0.16);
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
 * Builds an arched sculpted grille bezel (Rolls-Royce Pantheon, Bugatti Horseshoe, Aston Winged, Bentley Oval).
 */
export function buildArchedGrilleFrame(
  width: number,
  height: number,
  archStyle: 'pantheon' | 'horseshoe' | 'aston' | 'bentley' | 'kidney' | 'spindle' | 'panamericana',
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
    if (archStyle === 'pantheon') {
      const pts: [number, number][] = [
        [-w, -h],
        [w, -h],
        [w * 0.96, h * 0.72],
        [0, h * 1.06],
        [-w * 0.96, h * 0.72],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'horseshoe') {
      // Bugatti horseshoe arch (narrower rounded top, flared base)
      const segs = 16;
      const pts: [number, number][] = [];
      for (let i = 0; i <= segs; i++) {
        const a = -Math.PI * 0.15 + (i / segs) * Math.PI * 1.3;
        pts.push([Math.cos(a) * w * (a < Math.PI * 0.5 ? 0.95 : 0.95), Math.sin(a) * h]);
      }
      pts.push([-w * 0.72, -h], [w * 0.72, -h]);
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'aston') {
      // Iconic Aston wide winged top arch
      const pts: [number, number][] = [
        [-w * 0.88, -h * 0.88],
        [w * 0.88, -h * 0.88],
        [w, h * 0.18],
        [w * 0.58, h * 0.95],
        [0, h * 0.72],
        [-w * 0.58, h * 0.95],
        [-w, h * 0.18],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'spindle') {
      // Lexus hourglass spindle
      const pts: [number, number][] = [
        [-w * 0.96, -h],
        [w * 0.96, -h],
        [w * 0.62, h * 0.12],
        [w * 0.84, h],
        [-w * 0.84, h],
        [-w * 0.62, h * 0.12],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else if (archStyle === 'kidney') {
      // Single BMW kidney shape (chamfered hexagon)
      const pts: [number, number][] = [
        [-w * 0.82, -h * 0.88],
        [w * 0.82, -h * 0.94],
        [w, h * 0.25],
        [w * 0.72, h * 0.94],
        [-w * 0.76, h * 0.86],
        [-w * 0.98, -h * 0.1],
      ];
      if (cw) pts.reverse();
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
    } else {
      // Bentley sculpted matrix oval / Panamericana wide mouth
      const pts: [number, number][] = [
        [-w * 0.82, -h * 0.92],
        [w * 0.82, -h * 0.92],
        [w, 0],
        [w * 0.82, h * 0.92],
        [-w * 0.82, h * 0.92],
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
 * Builds sculpted interior cabin elements (twin bolstered sport seats, steering wheel, dashboard cowl)
 * so looking through tinted glass reveals an authentic cockpit silhouette.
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

  const seatCenterZ = wsTopZ + (roofRearZ - wsTopZ) * (isMid ? 0.45 : 0.36);
  for (const side of [-1, 1]) {
    const seat = extrudeSideProfile(seatShape, 0.34, 0.012, 8);
    seat.translate(side * (beltW * 0.36), baseY - 0.06, seatCenterZ);
    parts.push(seat);
  }

  // Dashboard binnacle & center console spine
  const dash = new THREE.CylinderGeometry(0.11, 0.13, beltW * 1.32, 12);
  dash.rotateZ(Math.PI / 2);
  dash.scale(1, 0.75, 1.35);
  dash.translate(0, baseY + 0.01, wsTopZ - 0.12);
  parts.push(dash);

  const consoleSpine = new THREE.BoxGeometry(0.14, 0.14, (roofRearZ - wsTopZ) * 0.72);
  consoleSpine.translate(0, baseY - 0.02, (wsTopZ + roofRearZ) * 0.48);
  parts.push(consoleSpine);

  // Driver steering wheel (left-hand drive: -X)
  const wheelRim = new THREE.TorusGeometry(0.135, 0.016, 8, 20);
  wheelRim.rotateX(0.32);
  wheelRim.translate(-beltW * 0.36, baseY + 0.08, wsTopZ + 0.02);
  parts.push(wheelRim);

  const wheelHub = new THREE.CylinderGeometry(0.038, 0.042, 0.045, 10);
  wheelHub.rotateX(Math.PI / 2 + 0.32);
  wheelHub.translate(-beltW * 0.36, baseY + 0.08, wsTopZ + 0.02);
  parts.push(wheelHub);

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
      const rearSeat = extrudeSideProfile(seatShape, 0.36, 0.012, 8);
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
 * Builds sculpted automotive wheels with real category-specific spoke profiles,
 * vented cross-drilled brake rotors, and curved multi-piston calipers.
 */
export function buildWheelArchetypeWithStyle(
  radius: number,
  width: number,
  wheelStyle: WheelStyle = 'forged_y_spoke'
): {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  brakeGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
} {
  const isConcaveRim = wheelStyle === 'forged_concave';
  const isForgedSports =
    wheelStyle === 'forged_y_spoke' || wheelStyle === 'aero_turbine';
  const rimR = radius * (isConcaveRim ? 0.755 : isForgedSports ? 0.735 : 0.715);
  const hw = width * 0.5;

  // 1. Profiled Performance Rubber Tire (rim protector lip + sculpted shoulder)
  const tireProfile = [
    new THREE.Vector2(rimR * 0.96, -hw * 0.87),
    new THREE.Vector2(rimR * 1.015, -hw * 0.96),
    new THREE.Vector2(rimR + (radius - rimR) * 0.48, -hw * 1.03),
    new THREE.Vector2(radius * 0.986, -hw * 0.93),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(radius * 0.986, hw * 0.93),
    new THREE.Vector2(rimR + (radius - rimR) * 0.48, hw * 1.03),
    new THREE.Vector2(rimR * 1.015, hw * 0.96),
    new THREE.Vector2(rimR * 0.96, hw * 0.87),
    new THREE.Vector2(rimR * 0.92, hw * 0.78),
    new THREE.Vector2(rimR * 0.92, -hw * 0.78),
    new THREE.Vector2(rimR * 0.96, -hw * 0.87),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 36);
  tireGeo.rotateZ(Math.PI / 2);
  tireGeo.computeVertexNormals();

  // 2. Concave Sculpted Alloy Rim
  const rimParts: THREE.BufferGeometry[] = [];
  const barrelLip = new THREE.CylinderGeometry(rimR, rimR, width * 0.82, 32, 1, true);
  barrelLip.rotateZ(Math.PI / 2);
  rimParts.push(barrelLip);

  const innerLip = new THREE.CylinderGeometry(rimR * 0.945, rimR * 0.945, width * 0.82, 32, 1, true);
  innerLip.rotateZ(Math.PI / 2);
  rimParts.push(innerLip);

  const outerFlange = new THREE.TorusGeometry(rimR * 0.975, 0.011, 8, 32);
  outerFlange.rotateY(Math.PI / 2);
  outerFlange.translate(width * 0.41, 0, 0);
  rimParts.push(outerFlange);

  const outerStepLip = new THREE.TorusGeometry(rimR * 0.935, 0.007, 6, 32);
  outerStepLip.rotateY(Math.PI / 2);
  outerStepLip.translate(width * 0.37, 0, 0);
  rimParts.push(outerStepLip);

  const innerFlange = outerFlange.clone();
  innerFlange.translate(-width * 0.82, 0, 0);
  rimParts.push(innerFlange);

  // Builds a tapered sculpted spoke arm from hub to barrel lip with concave dish angle
  const buildSingleSpokeFace = (): THREE.BufferGeometry[] => {
    const faceParts: THREE.BufferGeometry[] = [];
    const isConcave = wheelStyle === 'forged_concave';
    const hub = new THREE.CylinderGeometry(
      radius * (isConcave ? 0.145 : 0.16),
      radius * (isConcave ? 0.168 : 0.185),
      width * (isConcave ? 0.18 : 0.24),
      18
    );
    hub.rotateZ(Math.PI / 2);
    hub.translate(width * (isConcave ? 0.15 : 0.24), 0, 0);
    faceParts.push(hub);

    const centerLock = new THREE.CylinderGeometry(
      radius * 0.085,
      radius * 0.105,
      width * (isConcave ? 0.21 : 0.28),
      wheelStyle === 'forged_y_spoke' || wheelStyle === 'forged_concave' || wheelStyle === 'aero_turbine'
        ? 6
        : 16
    );
    centerLock.rotateZ(Math.PI / 2);
    centerLock.translate(width * (isConcave ? 0.17 : 0.27), 0, 0);
    faceParts.push(centerLock);

    // Subtle TPMS valve stem near inner barrel edge
    const valve = new THREE.CylinderGeometry(0.0045, 0.0055, 0.024, 6);
    valve.rotateX(Math.PI * 0.25);
    valve.translate(width * 0.34, rimR * 0.90, 0.012);
    faceParts.push(valve);

    if (wheelStyle === 'luxury_multispoke' || wheelStyle === 'luxury_monoblock') {
      const boltRingR = radius * 0.125;
      for (let li = 0; li < 5; li++) {
        const la = (li / 5) * Math.PI * 2;
        const lug = new THREE.CylinderGeometry(0.009, 0.009, 0.022, 6);
        lug.rotateZ(Math.PI / 2);
        lug.translate(
          width * (wheelStyle === 'luxury_monoblock' ? 0.365 : 0.32),
          Math.sin(la) * boltRingR,
          Math.cos(la) * boltRingR
        );
        faceParts.push(lug);
      }
    }

    const rInner = radius * 0.135;
    const rOuter = rimR * (isConcave ? 0.968 : 0.955);

    if (wheelStyle === 'forged_concave') {
      // Deep-concave billet forged 5-twin-Y-spoke wheel: spokes rake strongly outward from recessed center hub
      const s = new THREE.Shape();
      const splitY = rInner + (rOuter - rInner) * 0.18;
      s.moveTo(-0.011, rInner);
      s.lineTo(0.011, rInner);
      s.lineTo(0.015, splitY);
      s.lineTo(radius * 0.095, rOuter);
      s.lineTo(radius * 0.058, rOuter);
      s.lineTo(0.0, splitY + 0.022);
      s.lineTo(-radius * 0.058, rOuter);
      s.lineTo(-radius * 0.095, rOuter);
      s.lineTo(-0.015, splitY);
      s.closePath();

      for (let i = 0; i < 5; i++) {
        const ySpoke = extrudeSideProfile(s, 0.016, 0.0025, 6);
        ySpoke.rotateZ(-0.27); // pronounced deep concave dish
        ySpoke.rotateX((i / 5) * Math.PI * 2);
        ySpoke.translate(width * 0.155, 0, 0);
        faceParts.push(ySpoke);
      }
      // Subtle recessed billet lug pocket ring
      const dishRing = new THREE.TorusGeometry(radius * 0.145, 0.008, 6, 24);
      dishRing.rotateY(Math.PI / 2);
      dishRing.translate(width * 0.17, 0, 0);
      faceParts.push(dishRing);
    } else if (wheelStyle === 'forged_y_spoke') {
      // 5 crisp thin split Y-spokes with genuine tapered ExtrudeGeometry arms
      const s = new THREE.Shape();
      const splitY = rInner + (rOuter - rInner) * 0.26;
      s.moveTo(-0.012, rInner);
      s.lineTo(0.012, rInner);
      s.lineTo(0.016, splitY);
      s.lineTo(radius * 0.11, rOuter);
      s.lineTo(radius * 0.068, rOuter);
      s.lineTo(0.0, splitY + 0.018);
      s.lineTo(-radius * 0.068, rOuter);
      s.lineTo(-radius * 0.11, rOuter);
      s.lineTo(-0.016, splitY);
      s.closePath();

      for (let i = 0; i < 5; i++) {
        const ySpoke = extrudeSideProfile(s, 0.018, 0.0025, 6);
        ySpoke.rotateZ(-0.14); // concave dish outward toward rim lip
        ySpoke.rotateX((i / 5) * Math.PI * 2);
        ySpoke.translate(width * 0.255, 0, 0);
        faceParts.push(ySpoke);
      }
    } else if (wheelStyle === 'aero_turbine') {
      // 10 swept directional turbine blades + outer aero ring
      const aeroRing = new THREE.TorusGeometry(rimR * 0.84, 0.011, 8, 28);
      aeroRing.rotateY(Math.PI / 2);
      aeroRing.translate(width * 0.36, 0, 0);
      faceParts.push(aeroRing);

      const blade = new THREE.Shape();
      blade.moveTo(-0.010, rInner);
      blade.lineTo(0.012, rInner);
      blade.quadraticCurveTo(0.044, (rInner + rOuter) * 0.5, 0.022, rOuter);
      blade.lineTo(-0.004, rOuter);
      blade.quadraticCurveTo(0.016, (rInner + rOuter) * 0.5, -0.010, rInner);
      blade.closePath();

      for (let i = 0; i < 10; i++) {
        const b = extrudeSideProfile(blade, 0.016, 0.002, 8);
        b.rotateZ(-0.13);
        b.rotateX((i / 10) * Math.PI * 2);
        b.translate(width * 0.25, 0, 0);
        faceParts.push(b);
      }
    } else if (wheelStyle === 'luxury_multispoke') {
      // 15 slender machined radial spokes (Bentley / Aston / Rolls / Maybach style)
      const spoke = new THREE.Shape();
      spoke.moveTo(-0.0085, rInner);
      spoke.lineTo(0.0085, rInner);
      spoke.lineTo(0.0058, rOuter);
      spoke.lineTo(-0.0058, rOuter);
      spoke.closePath();

      for (let i = 0; i < 15; i++) {
        const sp = extrudeSideProfile(spoke, 0.015, 0.002, 4);
        sp.rotateZ(-0.09);
        sp.rotateX((i / 15) * Math.PI * 2);
        sp.translate(width * 0.29, 0, 0);
        faceParts.push(sp);
      }
    } else {
      // 'luxury_monoblock': Rolls-Royce / Maybach iconic forged solid dish + radial perimeter cooling flutes
      const dishProfile = [
        new THREE.Vector2(0.001, 0.02),
        new THREE.Vector2(radius * 0.22, 0.024),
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

  // 3. Vented Performance Brake Rotor (steel disc + concentric UV faces + rotor hat + cooling bobbins)
  const rotorOuterR = radius * 0.59;
  const rotorInnerR = radius * 0.24;
  const rotorDisc = new THREE.CylinderGeometry(rotorOuterR, rotorOuterR, width * 0.10, 28);
  rotorDisc.rotateZ(Math.PI / 2);

  // Planar annular rotor discs with concentric UVs for cross-drilled & slotted texture
  const makeRotorFace = (xOffset: number, flipY: boolean): THREE.BufferGeometry => {
    const ring = new THREE.RingGeometry(rotorInnerR, rotorOuterR * 0.992, 28, 1);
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

  const rotorHat = new THREE.CylinderGeometry(radius * 0.26, radius * 0.28, width * 0.20, 20);
  rotorHat.rotateZ(Math.PI / 2);
  const rotorParts: THREE.BufferGeometry[] = [rotorDisc, rotorFacePos, rotorFaceNeg, rotorHat];
  const bobbinRingR = radius * 0.255;
  for (let bi = 0; bi < 8; bi++) {
    const ba = (bi / 8) * Math.PI * 2;
    const bobbin = new THREE.CylinderGeometry(0.0055, 0.0055, width * 0.13, 6);
    bobbin.rotateZ(Math.PI / 2);
    bobbin.translate(0, Math.sin(ba) * bobbinRingR, Math.cos(ba) * bobbinRingR);
    rotorParts.push(bobbin);
  }
  const brakeGeo = mergeCarParts(rotorParts);

  // 4. Curved Multi-Piston Fixed Brake Caliper (arc wrapping rotor rim + bridge ribs)
  const calRIn = radius * 0.42;
  const calROut = radius * 0.61;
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
  const caliperBridge = new THREE.BoxGeometry(width * 0.28, radius * 0.05, radius * 0.09);
  caliperBridge.rotateX(Math.PI * 0.78);
  const midCalA = (calStart + calEnd) * 0.5;
  caliperBridge.translate(
    0,
    Math.sin(midCalA) * (calROut * 0.92),
    Math.cos(midCalA) * (calROut * 0.92)
  );
  const caliperGeo = mergeCarParts([caliperMain, caliperBridge]);
  caliperGeo.computeVertexNormals();

  return {
    tireGeo,
    rimGeo: mergeCarParts(rimParts),
    brakeGeo,
    caliperGeo,
  };
}
