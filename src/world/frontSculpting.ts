import * as THREE from 'three';
import {
  buildAeroEndplateGeo,
  buildCurvedLightBarGeo,
  buildCurvedSplitterGeo,
  buildOrbitalArcLightGeo,
  buildTriBarClawGeo,
  extrudeFrontProfile,
  extrudePlanProfile,
  extrudeSideProfile,
} from './carSculpting';
import type {
  FrontDesignCategory,
  FrontDesignProfile,
  FrontTrimFinish,
  GrilleShapeStyle,
} from './frontDesignProfiles';

export interface BodyStationSample {
  z: number;
  halfW: number;
  sillY: number;
  beltY: number;
  crownY: number;
  fenderCrestY: number;
  cornerPullZ: number;
  noseUnderRake: number;
  noseUpperRake: number;
}

export interface UpperFrontSurfaceSample {
  xAbs: number;
  y: number;
  z: number;
  slopeRad: number;
}

export interface FrontAssemblyContext {
  frontZ: number;
  frontAxleZ: number;
  groundClearanceM: number;
  heightM: number;
  widthM: number;
  powerHp?: number;
  category?: FrontDesignCategory;
  isSuv: boolean;
  isMid: boolean;
  isLongGt: boolean;
  isMargrave: boolean;
  isEisenhart: boolean;
  fNose: BodyStationSample;
  frontLipSt: BodyStationSample;
  grilleY: number;
  bodyParts: THREE.BufferGeometry[];
  trimParts: THREE.BufferGeometry[];
  chromeParts: THREE.BufferGeometry[];
  targetForgedCarbon: THREE.BufferGeometry[];
  targetBrushedAlum: THREE.BufferGeometry[];
  headParts: THREE.BufferGeometry[];
  sampleBodyStation: (targetZ: number) => BodyStationSample;
  sampleUpperFrontSurface: (zOffset: number, uFrac: number) => UpperFrontSurfaceSample;
  curveFrontGeometry: (
    geo: THREE.BufferGeometry,
    refHalfW: number,
    pullBackZ?: number
  ) => THREE.BufferGeometry;
  frontCornerZ: (xAbs: number, scale?: number) => number;
}

function getFrontPowerFactor(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): number {
  const fallbackHp =
    profile.performanceTier === 'hyper'
      ? 950
      : profile.performanceTier === 'track'
        ? 600
        : profile.performanceTier === 'sport'
          ? 420
          : 280;
  const hp = ctx.powerHp ?? profile.powerHp ?? fallbackHp;
  return Math.max(0, Math.min(1, (hp - 200) / 1300));
}

function routePartByFinish(
  ctx: FrontAssemblyContext,
  finish: FrontTrimFinish,
  geo: THREE.BufferGeometry
): void {
  const effectiveFinish: FrontTrimFinish =
    ctx.category === 'Luxury' && finish === 'chrome' ? 'brushed_alum' : finish;
  switch (effectiveFinish) {
    case 'carbon':
      ctx.targetForgedCarbon.push(geo);
      break;
    case 'brushed_alum':
      ctx.targetBrushedAlum.push(geo);
      break;
    case 'chrome':
      ctx.chromeParts.push(geo);
      break;
    case 'body':
      ctx.bodyParts.push(geo);
      break;
    case 'dark_chrome':
    default:
      ctx.trimParts.push(geo);
      break;
  }
}

function makeSubdividedBox(
  w: number,
  h: number,
  d: number,
  segsX = 12,
  segsY = 4
): THREE.BoxGeometry {
  return new THREE.BoxGeometry(w, h, d, segsX, segsY, 1);
}

function rakeFrontVertically(
  geo: THREE.BufferGeometry,
  pivotY: number,
  upperBackSlope = 0.26,
  lowerBackSlope = 0.34
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const dy = pos.getY(i) - pivotY;
    const zShift = dy >= 0 ? dy * upperBackSlope : -dy * lowerBackSlope;
    pos.setZ(i, pos.getZ(i) + zShift);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function subdividePolygonPts(
  normPts: Array<[number, number]>,
  maxEdgeSpan = 0.28
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < normPts.length; i++) {
    const a = normPts[i];
    const b = normPts[(i + 1) % normPts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / maxEdgeSpan));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([a[0] + dx * t, a[1] + dy * t]);
    }
  }
  return out;
}

/**
 * Builds an arbitrary custom polygon grille frame + recessed dark backing from normalized [-1..1] XY vertices.
 */
function buildPolygonGrilleFrame(
  width: number,
  height: number,
  normPts: Array<[number, number]>,
  depthZ = 0.056,
  borderRatio = 0.068
): {frame: THREE.BufferGeometry; backing: THREE.BufferGeometry} {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const border = Math.min(0.024, Math.min(width, height) * borderRatio);
  const innerX = Math.max(0.56, (hw - border) / hw);
  const innerY = Math.max(0.56, (hh - border) / hh);
  const densePts = subdividePolygonPts(normPts, 0.24);

  const trace = (path: THREE.Path, sx: number, sy: number, reverse: boolean) => {
    const pts = densePts.map(([px, py]) => [px * hw * sx, py * hh * sy] as [number, number]);
    if (reverse) pts.reverse();
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
    path.closePath();
  };

  const outer = new THREE.Shape();
  trace(outer, 1.0, 1.0, false);
  const hole = new THREE.Path();
  trace(hole, innerX, innerY, true);
  outer.holes.push(hole);

  const backingShape = new THREE.Shape();
  trace(backingShape, innerX * 1.02, innerY * 1.02, false);

  const frame = extrudeFrontProfile(outer, depthZ, 0.004, 10);
  // Keep opaque cavity backing recessed behind internal grille bars and intercooler core
  // while still sitting ahead of the inner bumper wall.
  const backingDepth = Math.max(0.016, depthZ * 0.34);
  const backing = extrudeFrontProfile(backingShape, backingDepth, 0.002, 8);
  backing.translate(0, 0, depthZ * 0.24);
  return {frame, backing};
}

function getPolygonForGrilleStyle(style: GrilleShapeStyle): Array<[number, number]> {
  switch (style) {
    case 'horizon_forged_blade':
    case 'cambria_horizon_vane':
    case 'lario_body_slat':
      return [
        [-0.84, -0.90],
        [0.84, -0.90],
        [1.0, 0.0],
        [0.84, 0.90],
        [-0.84, 0.90],
        [-1.0, 0.0],
      ];
    case 'vortex_arch_kite':
    case 'pinched_vortex_gt':
      return [
        [-0.86, -0.70],
        [0.0, -1.0],
        [0.86, -0.70],
        [1.0, 0.10],
        [0.62, 0.94],
        [-0.62, 0.94],
        [-1.0, 0.10],
      ];
    case 'monolith_waterfall':
    case 'illuminated_piano_grille':
      return [
        [-0.90, -1.0],
        [0.90, -1.0],
        [0.96, 0.45],
        [0.68, 1.0],
        [-0.68, 1.0],
        [-0.96, 0.45],
      ];
    case 'bastion_armor_portico':
    case 'colossus_rib_shield':
      return [
        [-0.82, -1.0],
        [0.82, -1.0],
        [1.0, -0.25],
        [0.92, 0.80],
        [0.62, 1.0],
        [-0.62, 1.0],
        [-0.92, 0.80],
        [-1.0, -0.25],
      ];
    case 'stepped_cathedral_frame':
    case 'touring_hex_slat':
      return [
        [-0.78, -0.96],
        [0.78, -0.96],
        [1.0, 0.18],
        [0.72, 0.96],
        [-0.72, 0.96],
        [-1.0, 0.18],
      ];
    case 'belgravia_crown_mesh':
    case 'savile_crosshatch_crest':
    case 'atelier_crown_arch':
      return [
        [-0.76, -0.94],
        [0.76, -0.94],
        [0.98, -0.18],
        [0.86, 0.72],
        [0.42, 0.98],
        [-0.42, 0.98],
        [-0.86, 0.72],
        [-0.98, -0.18],
      ];
    case 'henley_gt_oval':
    case 'lm_endurance_mouth':
      return [
        [-0.62, -0.96],
        [0.62, -0.96],
        [0.98, -0.45],
        [0.98, 0.45],
        [0.62, 0.96],
        [-0.62, 0.96],
        [-0.98, 0.45],
        [-0.98, -0.45],
      ];
    case 'greif_twin_octa':
      return [
        [-0.78, -0.90],
        [0.78, -0.90],
        [1.0, 0.12],
        [0.68, 0.92],
        [0.0, 0.65],
        [-0.68, 0.92],
        [-1.0, 0.12],
      ];
    case 'akira_hex_turbine':
    case 'chevron_wing_bridge':
      return [
        [-0.74, -1.0],
        [0.74, -1.0],
        [1.0, -0.22],
        [0.72, 0.18],
        [0.90, 0.88],
        [0.0, 1.0],
        [-0.90, 0.88],
        [-0.72, 0.18],
        [-1.0, -0.22],
      ];
    case 'scalloped_jet_mouth':
    case 'gt_cup_trapezoid':
      return [
        [-1.0, -0.92],
        [1.0, -0.92],
        [0.80, 0.88],
        [-0.80, 0.88],
      ];
    case 'serrated_apex_jaw':
    case 'delta_spear_jaw':
      return [
        [-0.96, -0.92],
        [-0.24, -0.78],
        [0.0, 0.25],
        [0.24, -0.78],
        [0.96, -0.92],
        [0.82, 0.86],
        [-0.82, 0.86],
      ];
    case 'wave_gullwing_grille':
    case 'gt_wide_crescent':
      return [
        [-0.96, -0.78],
        [0.0, -1.0],
        [0.96, -0.78],
        [0.88, 0.82],
        [0.0, 0.56],
        [-0.88, 0.82],
      ];
    case 'brenner_shield_visor':
    case 'concealed_shutter_visor':
    case 'aero_crossover_slot':
      return [
        [-0.86, -0.84],
        [0.86, -0.84],
        [1.0, 0.22],
        [0.64, 0.92],
        [-0.64, 0.92],
        [-1.0, 0.22],
      ];
    case 'hakone_slat_visor':
      return [
        [-0.98, -0.68],
        [0.98, -0.68],
        [0.90, 0.72],
        [-0.90, 0.72],
      ];
    case 'suisei_oval_intercooler':
      return [
        [-0.78, -0.86],
        [0.78, -0.86],
        [1.0, -0.24],
        [0.96, 0.42],
        [0.64, 0.88],
        [-0.64, 0.88],
        [-0.96, 0.42],
        [-1.0, -0.24],
      ];
    case 'kaze_smile_intake':
      return [
        [-0.86, -0.96],
        [0.0, -0.80],
        [0.86, -0.96],
        [1.0, 0.16],
        [0.74, 0.78],
        [0.0, 0.46],
        [-0.74, 0.78],
        [-1.0, 0.16],
      ];
    case 'hayate_drift_mouth':
      return [
        [-0.96, -0.98],
        [0.96, -0.98],
        [1.0, 0.08],
        [0.76, 0.92],
        [-0.76, 0.92],
        [-1.0, 0.08],
      ];
    case 'raiju_split_intercooler':
      return [
        [-0.94, -0.94],
        [0.94, -0.94],
        [0.88, 0.74],
        [-0.88, 0.74],
      ];
    case 'arashi_rally_hex':
      return [
        [-0.74, -0.84],
        [0.74, -0.84],
        [1.0, 0.0],
        [0.78, 0.88],
        [-0.78, 0.88],
        [-1.0, 0.0],
      ];
    case 'rekka_trapezoid_dam':
      return [
        [-1.0, -0.96],
        [1.0, -0.96],
        [0.74, 0.92],
        [-0.74, 0.92],
      ];
    case 'hibiki_mesh_brow':
      return [
        [-0.96, -0.62],
        [0.96, -0.62],
        [0.84, 0.78],
        [0.0, 0.94],
        [-0.84, 0.78],
      ];
    case 'kurokaze_box_dam':
      return [
        [-0.98, -0.96],
        [0.98, -0.96],
        [0.92, 0.88],
        [-0.92, 0.88],
      ];
    case 'sora_wide_blade':
      return [
        [-1.0, -0.76],
        [1.0, -0.76],
        [0.82, 0.74],
        [0.0, 0.34],
        [-0.82, 0.74],
      ];
    case 'twin_intake_race':
    case 'estate_twin_bar':
    case 'triple_cell_turbine':
    case 'wide_louvre_dam':
    case 'blade_slot_nose':
    case 'arrow_split_nostril':
    case 'split_prism_catamaran':
    case 'twin_fang_tunnel':
    case 'venturi_hammer_slot':
    case 'sculpted_twin_keel':
    default:
      return [
        [-0.92, -0.86],
        [0.92, -0.86],
        [1.0, 0.16],
        [0.68, 0.90],
        [-0.68, 0.90],
        [-1.0, 0.16],
      ];
  }
}

/**
 * 1. Builds each car's unique Front Grille & Internal Lattice/Louver Pattern.
 */
export function buildFrontGrilleAssembly(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): void {
  const {frontZ, fNose, frontLipSt, grilleY} = ctx;
  const g = profile.grille;
  const powerFactor = getFrontPowerFactor(ctx, profile);
  const isHighTier = profile.performanceTier === 'track' || profile.performanceTier === 'hyper';
  const powertrainWidthBoost =
    profile.powertrain === 'turbo'
      ? 1.04 + powerFactor * 0.14
      : profile.powertrain === 'v8'
        ? 1.02 + powerFactor * 0.08
        : profile.powertrain === 'v6'
          ? 1.0 + powerFactor * 0.10
          : profile.powertrain === 'petrol'
            ? 0.96 + powerFactor * 0.14
            : 1.0;
  const baseGrilleRefW = ctx.isSuv || ctx.isMargrave ? frontLipSt.halfW : fNose.halfW * 1.12;
  const gw = Math.min(baseGrilleRefW * 1.24, baseGrilleRefW * g.widthRatio * powertrainWidthBoost);
  const powerHeightBoost =
    profile.powertrain === 'turbo'
      ? 1.04 + powerFactor * 0.14
      : profile.powertrain === 'petrol'
        ? 0.95 + powerFactor * 0.16
        : 1.0 + powerFactor * 0.08;
  const maxAvailH = Math.max(0.11, fNose.beltY - 0.044 - (fNose.sillY + 0.024));
  const rawGh = g.heightM * powerHeightBoost;
  const gh = Math.min(
    maxAvailH * 0.86,
    ctx.isSuv || ctx.isMargrave
      ? Math.min(0.34, rawGh)
      : ctx.isLongGt
        ? Math.min(0.24, rawGh)
        : Math.min(0.23, rawGh)
  );
  const maxGy = fNose.beltY - 0.044 - gh * 0.5;
  const gy = Math.min(maxGy, Math.max(fNose.sillY + gh * 0.5 + 0.024, grilleY + g.yOffsetM));
  const pullScale = fNose.cornerPullZ * 0.94;
  const rakeUpper = ctx.isSuv || ctx.isMargrave ? 0.10 : ctx.isLongGt ? 0.18 : 0.24;
  const rakeLower = ctx.isSuv || ctx.isMargrave ? 0.12 : 0.34;

  // Helper: Recessed multi-fin brushed-aluminum front-mount intercooler core + cast end-tanks + turbo couplers
  const addIntercoolerCore = (
    icW: number,
    icH: number,
    icY: number,
    icZ: number,
    bendPull: number,
    centerX = 0,
    yaw = 0
  ) => {
    const clampedH = Math.max(0.056, Math.min(ctx.isSuv || ctx.isMargrave ? 0.155 : 0.145, icH));
    const clampedW = Math.max(0.18, Math.min(fNose.halfW * 0.96, icW));
    const core = makeSubdividedBox(clampedW, clampedH, 0.014, 12, 4);
    if (yaw === 0) {
      ctx.curveFrontGeometry(core, fNose.halfW, bendPull);
    } else {
      core.rotateY(yaw);
    }
    core.translate(centerX, icY, icZ);
    rakeFrontVertically(core, icY, rakeUpper, rakeLower);
    ctx.targetBrushedAlum.push(core);

    // Horizontal brushed-aluminum cooling fin rows proud of core face so specular light catches each tube row
    const finCount =
      profile.powertrain === 'turbo'
        ? Math.min(7, 4 + Math.round(powerFactor * 3))
        : isHighTier
          ? 5
          : 4;
    for (let fi = 0; fi < finCount; fi++) {
      const frac = finCount > 1 ? fi / (finCount - 1) - 0.5 : 0;
      const fin = makeSubdividedBox(clampedW * 0.92, 0.006, 0.012, 12, 1);
      if (yaw === 0) {
        ctx.curveFrontGeometry(fin, fNose.halfW, bendPull);
      } else {
        fin.rotateY(yaw);
      }
      fin.translate(centerX, icY + frac * (clampedH * 0.72), icZ - 0.007);
      rakeFrontVertically(fin, icY, rakeUpper, rakeLower);
      ctx.targetBrushedAlum.push(fin);
    }

    // Cast aluminum/dark-anodized end-tanks & silicone turbo charge-pipe couplers
    for (const side of [-1, 1]) {
      const tankX = centerX + side * (clampedW * 0.48);
      const tankZ =
        yaw === 0
          ? ctx.frontCornerZ(Math.abs(tankX), 0.92) - 0.002
          : icZ + Math.sin(Math.abs(yaw)) * (clampedW * 0.40) + 0.004;
      const tank = new THREE.BoxGeometry(0.022, clampedH * 1.0, 0.018);
      tank.rotateY(yaw + side * -0.26);
      tank.translate(tankX, icY, tankZ);
      rakeFrontVertically(tank, icY, rakeUpper, rakeLower);
      ctx.trimParts.push(tank);

      const coupler = new THREE.CylinderGeometry(0.010, 0.012, 0.028, 10);
      coupler.rotateZ(Math.PI * 0.5);
      coupler.rotateY(yaw + side * -0.30);
      coupler.translate(tankX + side * 0.012, icY - clampedH * 0.15, tankZ + 0.006);
      rakeFrontVertically(coupler, icY, rakeUpper, rakeLower);
      ctx.trimParts.push(coupler);
    }
  };

  // Helper: Recessed matte-dark radiator matrix for non-intercooled NA petrol / V6 / V8 / NA hybrid cars
  const addRadiatorMatrix = (
    radW: number,
    radH: number,
    radY: number,
    radZ: number,
    bendPull: number,
    centerX = 0,
    yaw = 0
  ) => {
    const clampedH = Math.max(0.052, Math.min(0.15, radH));
    const clampedW = Math.max(0.16, Math.min(fNose.halfW * 0.92, radW));
    const core = makeSubdividedBox(clampedW, clampedH, 0.012, 12, 4);
    if (yaw === 0) {
      ctx.curveFrontGeometry(core, fNose.halfW, bendPull);
    } else {
      core.rotateY(yaw);
    }
    core.translate(centerX, radY, radZ);
    rakeFrontVertically(core, radY, rakeUpper, rakeLower);
    ctx.trimParts.push(core);

    const ribCount =
      profile.powertrain === 'v8'
        ? 5
        : profile.powertrain === 'v6'
          ? 4
          : Math.max(3, 3 + Math.round(powerFactor * 2));
    for (let ri = 0; ri < ribCount; ri++) {
      const frac = ribCount > 1 ? ri / (ribCount - 1) - 0.5 : 0;
      const rib = makeSubdividedBox(clampedW * 0.90, 0.005, 0.009, 12, 1);
      if (yaw === 0) {
        ctx.curveFrontGeometry(rib, fNose.halfW, bendPull);
      } else {
        rib.rotateY(yaw);
      }
      rib.translate(centerX, radY + frac * (clampedH * 0.70), radZ - 0.005);
      rakeFrontVertically(rib, radY, rakeUpper, rakeLower);
      ctx.trimParts.push(rib);
    }
    if ((profile.powertrain === 'v8' || profile.powertrain === 'v6') && yaw === 0) {
      const bankSpine = new THREE.BoxGeometry(0.012, clampedH * 0.86, 0.010);
      bankSpine.translate(centerX, radY, radZ - 0.004);
      rakeFrontVertically(bankSpine, radY, rakeUpper, rakeLower);
      ctx.trimParts.push(bankSpine);
    }
  };

  // Helper: Dedicated lower hybrid inverter & battery thermal cooling dam
  const addHybridInverterDam = (damW: number, damY: number) => {
    const clampedDamW = Math.min(fNose.halfW * 0.90, damW * (0.94 + powerFactor * 0.10));
    const slotHousing = makeSubdividedBox(clampedDamW, 0.028, 0.030, 12, 2);
    ctx.curveFrontGeometry(slotHousing, fNose.halfW, pullScale);
    slotHousing.translate(0, damY, frontZ + 0.006);
    rakeFrontVertically(slotHousing, gy, rakeUpper, rakeLower);
    ctx.trimParts.push(slotHousing);

    for (const dy of [-0.006, 0.006]) {
      const vane = makeSubdividedBox(clampedDamW * 0.86, 0.006, 0.026, 12, 1);
      ctx.curveFrontGeometry(vane, fNose.halfW, pullScale);
      vane.translate(0, damY + dy, frontZ - 0.002);
      rakeFrontVertically(vane, gy, rakeUpper, rakeLower);
      ctx.targetBrushedAlum.push(vane);
    }
  };

  // Dedicated smooth closed EV nose + aero sensor visor + compact lower battery/inverter cooling dam
  if (profile.isClosedEvNose || profile.powertrain === 'electric') {
    const shieldW = fNose.halfW * 1.12;
    const upperShield = makeSubdividedBox(shieldW, 0.145, 0.020, 14, 4);
    ctx.curveFrontGeometry(upperShield, fNose.halfW, pullScale);
    upperShield.translate(0, gy + 0.036, frontZ + 0.022);
    rakeFrontVertically(upperShield, gy, rakeUpper, rakeLower);
    ctx.bodyParts.push(upperShield);

    // Secondary sculpted smooth lower painted apron panel so nose reads cleanly sealed
    const midShield = makeSubdividedBox(shieldW * 0.86, 0.076, 0.018, 12, 3);
    ctx.curveFrontGeometry(midShield, fNose.halfW, pullScale);
    midShield.translate(0, gy - 0.036, frontZ + 0.020);
    rakeFrontVertically(midShield, gy, rakeUpper, rakeLower);
    ctx.bodyParts.push(midShield);

    const visorGlass = makeSubdividedBox(shieldW * 0.80, 0.016, 0.030, 12, 2);
    ctx.curveFrontGeometry(visorGlass, fNose.halfW, pullScale);
    visorGlass.translate(0, gy + 0.076, frontZ - 0.004);
    rakeFrontVertically(visorGlass, gy, rakeUpper, rakeLower);
    ctx.trimParts.push(visorGlass);

    const aeroVisor = makeSubdividedBox(shieldW * 0.82, 0.009, 0.032, 12, 2);
    ctx.curveFrontGeometry(aeroVisor, fNose.halfW, pullScale);
    aeroVisor.translate(0, gy + 0.076, frontZ - 0.008);
    rakeFrontVertically(aeroVisor, gy, rakeUpper, rakeLower);
    routePartByFinish(ctx, g.finish === 'body' ? 'brushed_alum' : g.finish, aeroVisor);

    const evDamW = fNose.halfW * Math.min(0.76, Math.max(0.52, g.widthRatio * 0.72));
    const evDamH = Math.min(0.088, Math.max(0.054, g.heightM));
    const evDamY = fNose.sillY + 0.068;
    const {frame, backing} = buildPolygonGrilleFrame(
      evDamW,
      evDamH,
      getPolygonForGrilleStyle(g.style),
      0.032,
      0.085
    );
    ctx.curveFrontGeometry(frame, fNose.halfW, pullScale);
    ctx.curveFrontGeometry(backing, fNose.halfW, pullScale);
    frame.translate(0, evDamY, frontZ + 0.002);
    backing.translate(0, evDamY, frontZ + 0.002);
    rakeFrontVertically(frame, evDamY, rakeUpper, rakeLower);
    rakeFrontVertically(backing, evDamY, rakeUpper, rakeLower);
    ctx.trimParts.push(frame, backing);

    const louver = makeSubdividedBox(evDamW * 0.80, 0.010, 0.028, 10, 1);
    ctx.curveFrontGeometry(louver, fNose.halfW, pullScale);
    louver.translate(0, evDamY, frontZ - 0.006);
    rakeFrontVertically(louver, evDamY, rakeUpper, rakeLower);
    ctx.targetBrushedAlum.push(louver);
    return;
  }

  // Dual-nostril split-tunnel grilles (catamaran / delta wedge / venturi / twin keel / twin-octa)
  if (
    g.style === 'split_prism_catamaran' ||
    g.style === 'twin_fang_tunnel' ||
    g.style === 'delta_spear_jaw' ||
    g.style === 'venturi_hammer_slot' ||
    g.style === 'sculpted_twin_keel' ||
    g.style === 'arrow_split_nostril' ||
    g.style === 'greif_twin_octa'
  ) {
    const nostrilW = g.style === 'greif_twin_octa' ? gw * 0.42 : gw * 0.41;
    const sepX = g.style === 'greif_twin_octa' ? gw * 0.245 : gw * 0.25;
    const pts = getPolygonForGrilleStyle(g.style);
    for (const side of [-1, 1]) {
      const {frame, backing} = buildPolygonGrilleFrame(nostrilW, gh, pts, Math.min(0.036, g.depthM), 0.085);
      const nostrilYaw = side * (g.style === 'greif_twin_octa' ? -0.13 : -0.30);
      frame.rotateY(nostrilYaw);
      backing.rotateY(nostrilYaw);
      const nx = side * sepX;
      const nz =
        g.style === 'greif_twin_octa'
          ? frontZ - 0.024
          : frontZ + fNose.cornerPullZ * 0.08 - 0.022;
      frame.translate(nx, gy, nz);
      backing.translate(nx, gy, nz);
      rakeFrontVertically(frame, gy, rakeUpper, rakeLower);
      rakeFrontVertically(backing, gy, rakeUpper, rakeLower);
      routePartByFinish(ctx, g.finish === 'body' ? 'carbon' : g.finish, frame);
      ctx.trimParts.push(backing);
      if (profile.hasIntercooler) {
        addIntercoolerCore(nostrilW * 0.78, gh * 0.68, gy, nz - 0.008, 0, nx, nostrilYaw);
      } else {
        addRadiatorMatrix(nostrilW * 0.78, gh * 0.68, gy, nz - 0.004, 0, nx, nostrilYaw);
      }

      // Internal directional grille vanes inside each nostril
      if (g.style === 'greif_twin_octa') {
        const slats = 4;
        for (let vi = 0; vi < slats; vi++) {
          const sx = nx + (vi / (slats - 1) - 0.5) * nostrilW * 0.58;
          const slat = new THREE.BoxGeometry(0.011, gh * 0.72, 0.020);
          slat.rotateY(nostrilYaw);
          slat.translate(sx, gy, nz - 0.018);
          ctx.targetBrushedAlum.push(slat);
        }
      } else {
        const vaneCount = Math.max(1, g.accentBars);
        for (let vi = 0; vi < vaneCount; vi++) {
          const frac = vaneCount === 1 ? 0.5 : vi / (vaneCount - 1);
          const vy = gy - gh * 0.24 + frac * gh * 0.48;
          const vane = new THREE.BoxGeometry(nostrilW * 0.78, 0.010, 0.020);
          vane.rotateY(nostrilYaw);
          vane.translate(nx, vy, nz - 0.018);
          routePartByFinish(
            ctx,
            g.finish === 'chrome' && ctx.category !== 'Luxury' ? 'chrome' : 'carbon',
            vane
          );
        }
      }
    }

    // Center keel pylon / upper brow slit depending on nose architecture
    if (g.style === 'venturi_hammer_slot' || g.style === 'sculpted_twin_keel') {
      const upperSlot = makeSubdividedBox(gw * 0.68, 0.018, 0.042, 10);
      ctx.curveFrontGeometry(upperSlot, fNose.halfW, pullScale);
      upperSlot.translate(0, gy + gh * 0.68, frontZ - 0.008);
      ctx.trimParts.push(upperSlot);
    }
    const keelWidth = g.style === 'delta_spear_jaw' ? 0.068 : 0.052;
    const keelPylon = new THREE.BoxGeometry(keelWidth, gh * 1.12, 0.036);
    // Keep painted keel >= frontZ + 0.006 so bodyGeo min.z invariant stays untouched
    keelPylon.translate(0, gy + 0.008, frontZ + 0.024);
    ctx.bodyParts.push(keelPylon);

    const keelRib = new THREE.BoxGeometry(0.024, gh * 0.96, 0.040);
    keelRib.translate(0, gy, frontZ - 0.014);
    routePartByFinish(
      ctx,
      g.style === 'greif_twin_octa'
        ? 'brushed_alum'
        : g.style === 'split_prism_catamaran'
          ? 'carbon'
          : 'carbon',
      keelRib
    );
    if (profile.hasHybridCoolingDam || profile.powertrain === 'hybrid') {
      const hybridDamY = Math.max(fNose.sillY + 0.068, gy - gh * 0.64);
      addHybridInverterDam(gw * 0.82, hybridDamY);
    }
    return;
  }

  // Concealed aerodynamic visor grilles (Veltari Astrale & Tauern Brenner)
  if (g.style === 'concealed_shutter_visor' || g.style === 'brenner_shield_visor') {
    const {frame: upperFrame, backing: upperBacking} = buildPolygonGrilleFrame(
      gw * 0.86,
      gh * 0.44,
      getPolygonForGrilleStyle(g.style),
      0.040,
      0.095
    );
    ctx.curveFrontGeometry(upperFrame, fNose.halfW, pullScale);
    ctx.curveFrontGeometry(upperBacking, fNose.halfW, pullScale);
    upperFrame.translate(0, gy + 0.058, frontZ - 0.008);
    upperBacking.translate(0, gy + 0.058, frontZ - 0.008);
    routePartByFinish(ctx, g.finish === 'body' ? 'dark_chrome' : g.finish, upperFrame);
    ctx.trimParts.push(upperBacking);

    for (const dy of [-0.014, 0.014]) {
      const shutterVane = makeSubdividedBox(gw * 0.72, 0.009, 0.020, 10);
      ctx.curveFrontGeometry(shutterVane, fNose.halfW, pullScale);
      shutterVane.translate(0, gy + 0.058 + dy, frontZ - 0.018);
      routePartByFinish(ctx, g.finish === 'body' ? 'brushed_alum' : g.finish, shutterVane);
    }

    const {frame, backing} = buildPolygonGrilleFrame(
      gw * 0.94,
      gh * 0.62,
      getPolygonForGrilleStyle(g.style),
      Math.min(0.044, g.depthM),
      0.075
    );
    ctx.curveFrontGeometry(frame, fNose.halfW, pullScale);
    ctx.curveFrontGeometry(backing, fNose.halfW, pullScale);
    frame.translate(0, gy - 0.028, frontZ - 0.008);
    backing.translate(0, gy - 0.028, frontZ - 0.008);
    routePartByFinish(ctx, 'carbon', frame);
    ctx.trimParts.push(backing);
    if (profile.hasIntercooler) {
      addIntercoolerCore(gw * 0.74, gh * 0.46, gy - 0.028, frontZ - 0.016, pullScale * 0.92);
    } else {
      addRadiatorMatrix(gw * 0.74, gh * 0.44, gy - 0.028, frontZ - 0.012, pullScale * 0.92);
    }
    if (g.style === 'brenner_shield_visor') {
      const brennerBar = makeSubdividedBox(gw * 0.82, 0.008, 0.020, 12, 1);
      ctx.curveFrontGeometry(brennerBar, fNose.halfW, pullScale);
      brennerBar.translate(0, gy + 0.078, frontZ - 0.022);
      ctx.headParts.push(brennerBar);
    }
    if (profile.hasHybridCoolingDam || profile.powertrain === 'hybrid') {
      const hybridDamY = Math.max(fNose.sillY + 0.052, gy - gh * 0.64);
      addHybridInverterDam(gw * 0.84, hybridDamY);
    }
    return;
  }

  // Triple-chambered turbine grille (Morven Cairn)
  if (g.style === 'triple_cell_turbine') {
    const {frame, backing} = buildPolygonGrilleFrame(
      gw * 0.46,
      gh,
      getPolygonForGrilleStyle(g.style),
      Math.min(0.044, g.depthM),
      0.075
    );
    ctx.curveFrontGeometry(frame, fNose.halfW, pullScale);
    ctx.curveFrontGeometry(backing, fNose.halfW, pullScale);
    frame.translate(0, gy, frontZ - 0.008);
    backing.translate(0, gy, frontZ - 0.008);
    ctx.targetForgedCarbon.push(frame);
    ctx.trimParts.push(backing);

    for (const side of [-1, 1]) {
      const cell = buildPolygonGrilleFrame(
        gw * 0.26,
        gh * 0.84,
        getPolygonForGrilleStyle('akira_hex_turbine'),
        Math.min(0.044, g.depthM),
        0.09
      );
      const cx = side * (gw * 0.35);
      const cz = ctx.frontCornerZ(Math.abs(cx), 0.90) - 0.008;
      cell.frame.rotateY(side * -0.26);
      cell.backing.rotateY(side * -0.26);
      cell.frame.translate(cx, gy - 0.006, cz);
      cell.backing.translate(cx, gy - 0.006, cz);
      ctx.targetForgedCarbon.push(cell.frame);
      ctx.trimParts.push(cell.backing);
    }
    if (profile.hasIntercooler) {
      addIntercoolerCore(gw * 0.40, gh * 0.66, gy - 0.004, frontZ - 0.016, pullScale * 0.90);
    }
    if (profile.hasHybridCoolingDam || profile.powertrain === 'hybrid') {
      const hybridDamY = Math.max(fNose.sillY + 0.068, gy - gh * 0.58);
      addHybridInverterDam(gw * 0.82, hybridDamY);
    }
    return;
  }

  // Seamless body-colored horizontal aero slat grille + calm horizon LED bar (Veltari Lario)
  if (g.style === 'lario_body_slat') {
    const baseDark = makeSubdividedBox(gw * 0.94, gh, 0.026, 12);
    ctx.curveFrontGeometry(baseDark, fNose.halfW, pullScale);
    baseDark.translate(0, gy, frontZ - 0.006);
    ctx.trimParts.push(baseDark);

    if (profile.hasIntercooler) {
      addIntercoolerCore(gw * 0.72, gh * 0.56, gy - 0.010, frontZ - 0.015, pullScale * 0.92);
    }

    for (const dy of [-0.042, 0, 0.042]) {
      const slat = makeSubdividedBox(gw * 0.90, 0.012, 0.020, 12);
      ctx.curveFrontGeometry(slat, fNose.halfW, pullScale);
      slat.translate(0, gy + dy, frontZ - 0.022);
      ctx.targetBrushedAlum.push(slat);
    }
    const larioLightBar = makeSubdividedBox(gw * 0.88, 0.008, 0.018, 12, 1);
    ctx.curveFrontGeometry(larioLightBar, fNose.halfW, pullScale);
    larioLightBar.translate(0, gy + gh * 0.44, frontZ - 0.023);
    ctx.headParts.push(larioLightBar);
    return;
  }

  // Standard sculpted polygon bezel + dark recessed cavity + tailored internal pattern
  const polyPts = getPolygonForGrilleStyle(g.style);
  const {frame, backing} = buildPolygonGrilleFrame(gw, gh, polyPts, Math.min(0.036, g.depthM), 0.068);
  ctx.curveFrontGeometry(frame, fNose.halfW, pullScale);
  ctx.curveFrontGeometry(backing, fNose.halfW, pullScale);
  frame.translate(0, gy, frontZ - 0.010);
  backing.translate(0, gy, frontZ - 0.006);
  rakeFrontVertically(frame, gy, rakeUpper, rakeLower);
  rakeFrontVertically(backing, gy, rakeUpper, rakeLower);

  if (g.finish === 'body') {
    ctx.trimParts.push(frame, backing);
  } else {
    routePartByFinish(ctx, g.finish, frame);
    ctx.trimParts.push(backing);
  }

  // Illuminated subtle horizon halo / light-bar accent on refined Luxury grilles (chrome-free)
  if (
    g.style === 'illuminated_piano_grille' ||
    g.style === 'cambria_horizon_vane' ||
    g.style === 'akira_hex_turbine'
  ) {
    const haloBar = makeSubdividedBox(gw * 0.80, 0.008, 0.022, 12, 1);
    ctx.curveFrontGeometry(haloBar, fNose.halfW, pullScale);
    haloBar.translate(0, gy + gh * 0.40, frontZ - 0.022);
    rakeFrontVertically(haloBar, gy, rakeUpper, rakeLower);
    ctx.headParts.push(haloBar);
  }

  // Internal Grille Pattern Geometry positioned cleanly forward of backing & intercooler core
  const barTarget: FrontTrimFinish =
    g.finish === 'carbon'
      ? 'carbon'
      : g.finish === 'brushed_alum'
        ? 'brushed_alum'
        : g.finish === 'chrome' && ctx.category !== 'Luxury'
          ? 'chrome'
          : 'dark_chrome';
  const slatDepth = profile.hasIntercooler ? 0.014 : 0.016;
  const slatCenterZ = frontZ - 0.014;

  if (g.pattern === 'vertical_slats') {
    const count = Math.max(5, g.accentBars);
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) - 0.5 : 0;
      const sx = u * gw * 0.74;
      const sz = ctx.frontCornerZ(Math.abs(sx), 0.94) - 0.015;
      const slat = new THREE.BoxGeometry(0.011, gh * 0.80, slatDepth);
      slat.translate(sx, gy, sz);
      rakeFrontVertically(slat, gy, rakeUpper, rakeLower);
      routePartByFinish(ctx, barTarget, slat);
    }
    const centerBar = makeSubdividedBox(gw * 0.78, 0.013, slatDepth, 12, 1);
    ctx.curveFrontGeometry(centerBar, fNose.halfW, pullScale);
    centerBar.translate(0, gy - gh * 0.06, slatCenterZ + 0.002);
    rakeFrontVertically(centerBar, gy, rakeUpper, rakeLower);
    ctx.trimParts.push(centerBar);
  } else if (g.pattern === 'horizontal_louvers') {
    const count = Math.max(2, g.accentBars);
    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const ly = gy - gh * 0.28 + frac * (gh * 0.56);
      const bar = makeSubdividedBox(gw * 0.82, 0.010, slatDepth, 12, 1);
      ctx.curveFrontGeometry(bar, fNose.halfW, pullScale);
      bar.translate(0, ly, slatCenterZ);
      rakeFrontVertically(bar, gy, rakeUpper, rakeLower);
      routePartByFinish(ctx, barTarget, bar);
    }
    if (g.style === 'stepped_cathedral_frame' || g.style === 'vortex_arch_kite') {
      const centerSpine = new THREE.BoxGeometry(0.016, gh * 0.74, slatDepth);
      centerSpine.translate(0, gy, slatCenterZ);
      rakeFrontVertically(centerSpine, gy, rakeUpper, rakeLower);
      routePartByFinish(
        ctx,
        ctx.category === 'Luxury' ? 'brushed_alum' : ctx.category === 'Hypercar' ? 'carbon' : barTarget,
        centerSpine
      );
    }
  } else if (g.pattern === 'diamond_lattice') {
    const pairs = Math.max(3, g.accentBars);
    for (let i = -pairs; i <= pairs; i++) {
      const ox = (i / (pairs + 1)) * gw * 0.40;
      const oz = ctx.frontCornerZ(Math.abs(ox), 0.94) - 0.018;
      for (const tilt of [-0.55, 0.55]) {
        const rib = new THREE.BoxGeometry(0.007, gh * 0.72, slatDepth);
        rib.rotateZ(tilt);
        rib.translate(ox, gy, oz);
        rakeFrontVertically(rib, gy, rakeUpper, rakeLower);
        routePartByFinish(ctx, barTarget, rib);
      }
    }
    const midBridge = makeSubdividedBox(gw * 0.84, 0.012, slatDepth + 0.003, 12, 1);
    ctx.curveFrontGeometry(midBridge, fNose.halfW, pullScale);
    midBridge.translate(0, gy, slatCenterZ - 0.002);
    rakeFrontVertically(midBridge, gy, rakeUpper, rakeLower);
    routePartByFinish(
      ctx,
      ctx.category === 'Luxury' ? 'brushed_alum' : ctx.category === 'Hypercar' ? 'carbon' : barTarget,
      midBridge
    );
  } else if (g.pattern === 'aero_teeth') {
    const count = Math.max(4, g.accentBars);
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) - 0.5 : 0;
      const tx = u * gw * 0.76;
      const tz = ctx.frontCornerZ(Math.abs(tx), 0.94) - 0.018;
      const tooth = new THREE.BoxGeometry(0.014, gh * 0.76, slatDepth);
      tooth.rotateZ(u * 0.18);
      tooth.translate(tx, gy, tz);
      rakeFrontVertically(tooth, gy, rakeUpper, rakeLower);
      routePartByFinish(ctx, 'carbon', tooth);
    }
  } else if (g.pattern === 'split_wing_blade') {
    for (const dy of [-gh * 0.22, gh * 0.22]) {
      const meshBar = makeSubdividedBox(gw * 0.84, 0.009, slatDepth, 12, 1);
      ctx.curveFrontGeometry(meshBar, fNose.halfW, pullScale);
      meshBar.translate(0, gy + dy, slatCenterZ + 0.002);
      rakeFrontVertically(meshBar, gy, rakeUpper, rakeLower);
      ctx.trimParts.push(meshBar);
    }
    const wingBlade = makeSubdividedBox(gw * 0.88, 0.014, slatDepth + 0.004, 12, 1);
    ctx.curveFrontGeometry(wingBlade, fNose.halfW, pullScale);
    wingBlade.translate(0, gy, slatCenterZ - 0.002);
    rakeFrontVertically(wingBlade, gy, rakeUpper, rakeLower);
    routePartByFinish(ctx, g.finish === 'body' ? 'dark_chrome' : g.finish, wingBlade);
  } else if (g.pattern === 'twin_bridge') {
    for (const dy of [-gh * 0.18, gh * 0.18]) {
      const bar = makeSubdividedBox(gw * 0.86, 0.013, slatDepth + 0.003, 12, 1);
      ctx.curveFrontGeometry(bar, fNose.halfW, pullScale);
      bar.translate(0, gy + dy, slatCenterZ - 0.001);
      rakeFrontVertically(bar, gy, rakeUpper, rakeLower);
      routePartByFinish(ctx, barTarget, bar);
    }
    const centerJoiner = new THREE.BoxGeometry(0.022, gh * 0.78, slatDepth + 0.003);
    centerJoiner.translate(0, gy, slatCenterZ - 0.002);
    rakeFrontVertically(centerJoiner, gy, rakeUpper, rakeLower);
    routePartByFinish(
      ctx,
      ctx.category === 'Luxury' ? 'brushed_alum' : ctx.category === 'Hypercar' ? 'carbon' : barTarget,
      centerJoiner
    );
  } else if (g.pattern === 'open_venturi' && profile.hasIntercooler) {
    // Open-mouth turbo venturi leaves the brushed-aluminum FMIC fins unobstructed across the center
    const browBar = makeSubdividedBox(gw * 0.86, 0.010, 0.018, 12, 1);
    ctx.curveFrontGeometry(browBar, fNose.halfW, pullScale);
    browBar.translate(0, gy + gh * 0.32, slatCenterZ);
    rakeFrontVertically(browBar, gy, rakeUpper, rakeLower);
    routePartByFinish(ctx, 'carbon', browBar);
    // Flanking outer honeycomb wings on JDM turbo cars without touching center |x| < 0.14 FMIC core
    if (ctx.category === 'JDM') {
      for (const side of [-1, 1]) {
        for (const frac of [0.33, 0.41]) {
          const hx = side * gw * frac;
          const hz = ctx.frontCornerZ(Math.abs(hx), 0.94) - 0.016;
          for (const tilt of [-0.62, 0.62]) {
            const hexRib = new THREE.BoxGeometry(0.006, gh * 0.66, 0.011);
            hexRib.rotateZ(tilt);
            hexRib.translate(hx, gy, hz);
            rakeFrontVertically(hexRib, gy, rakeUpper, rakeLower);
            ctx.targetForgedCarbon.push(hexRib);
          }
        }
      }
    }
  } else {
    // 'honeycomb_bar' / NA 'open_venturi' — lightweight crisscross honeycomb mesh + sleek bar
    const bar = makeSubdividedBox(gw * 0.84, 0.011, slatDepth, 12, 1);
    ctx.curveFrontGeometry(bar, fNose.halfW, pullScale);
    bar.translate(0, gy + (ctx.category === 'JDM' ? gh * 0.16 : 0), slatCenterZ);
    rakeFrontVertically(bar, gy, rakeUpper, rakeLower);
    routePartByFinish(ctx, g.finish === 'brushed_alum' ? 'brushed_alum' : 'carbon', bar);

    if (g.pattern === 'honeycomb_bar') {
      const hexCols = ctx.category === 'JDM' ? 5 : 4;
      const meshTarget = ctx.category === 'JDM' ? 'carbon' : barTarget;
      for (let hi = -hexCols; hi <= hexCols; hi++) {
        const hx = (hi / (hexCols + 0.6)) * gw * 0.41;
        const hz = ctx.frontCornerZ(Math.abs(hx), 0.94) - 0.016;
        for (const tilt of [-0.64, 0.64]) {
          const rib = new THREE.BoxGeometry(0.0055, gh * 0.66, 0.010);
          rib.rotateZ(tilt);
          rib.translate(hx, gy, hz);
          rakeFrontVertically(rib, gy, rakeUpper, rakeLower);
          routePartByFinish(ctx, meshTarget, rib);
        }
      }
    }
  }

  // Optional upper hood-lip breather slot & exposed front-mount intercooler core / NA radiator matrix
  if (g.style === 'blade_slot_nose' || g.style === 'gt_cup_trapezoid' || g.style === 'rekka_trapezoid_dam' || g.style === 'hibiki_mesh_brow') {
    const slotW = Math.min(fNose.halfW * 0.82, g.style === 'blade_slot_nose' ? 0.38 : g.style === 'rekka_trapezoid_dam' ? 0.44 : 0.34);
    const slot = makeSubdividedBox(slotW, 0.018, 0.032, 10, 1);
    ctx.curveFrontGeometry(slot, fNose.halfW, pullScale);
    slot.translate(0, fNose.beltY - 0.020, frontZ + fNose.noseUpperRake * 0.44 - 0.006);
    ctx.trimParts.push(slot);
  }
  if (profile.hasIntercooler) {
    const icY =
      ctx.isSuv || ctx.isMargrave
        ? Math.max(fNose.sillY + 0.084, gy - gh * 0.32)
        : gy - gh * 0.04;
    const icH =
      ctx.isSuv || ctx.isMargrave
        ? 0.094 + powerFactor * 0.024
        : profile.powertrain === 'turbo'
          ? gh * (0.68 + powerFactor * 0.08)
          : gh * 0.60;
    const icW = gw * (profile.powertrain === 'turbo' ? 0.78 + powerFactor * 0.06 : 0.72);
    addIntercoolerCore(icW, icH, icY, frontZ - 0.018, pullScale * 0.94);
  } else {
    const radY = ctx.isSuv || ctx.isMargrave ? Math.max(fNose.sillY + 0.084, gy - gh * 0.20) : gy;
    addRadiatorMatrix(gw * (0.70 + powerFactor * 0.08), gh * (0.54 + powerFactor * 0.08), radY, frontZ - 0.012, pullScale * 0.94);
  }
  if (profile.hasHybridCoolingDam || profile.powertrain === 'hybrid') {
    const hybridDamY = Math.max(fNose.sillY + 0.056, gy - gh * 0.58);
    addHybridInverterDam(gw * 0.82, hybridDamY);
  }
  if (profile.powertrain === 'diesel') {
    const dieselDamY = fNose.sillY + 0.092;
    const guardBar = makeSubdividedBox(Math.min(fNose.halfW * 0.96, gw * 0.88), 0.018, 0.038, 12, 1);
    ctx.curveFrontGeometry(guardBar, fNose.halfW, pullScale);
    guardBar.translate(0, dieselDamY, frontZ - 0.014);
    ctx.targetBrushedAlum.push(guardBar);
  }
  if (g.style === 'raiju_split_intercooler') {
    const upperSlit = makeSubdividedBox(gw * 0.68, 0.022, 0.034, 10, 1);
    ctx.curveFrontGeometry(upperSlit, fNose.halfW, pullScale);
    upperSlit.translate(0, gy + gh * 0.60, frontZ - 0.006);
    ctx.trimParts.push(upperSlit);
  }
  if (g.style === 'arashi_rally_hex') {
    const rallyBridge = makeSubdividedBox(gw * 0.86, 0.016, 0.036, 12, 1);
    ctx.curveFrontGeometry(rallyBridge, fNose.halfW, pullScale);
    rallyBridge.translate(0, gy, frontZ - 0.018);
    rakeFrontVertically(rallyBridge, gy, rakeUpper, rakeLower);
    ctx.targetForgedCarbon.push(rallyBridge);
  }
}

/**
 * 2. Builds each car's unique Multi-Layer Optical Headlight & DRL Array.
 */
export function buildFrontHeadlightAssembly(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): void {
  const h = profile.headlight;
  const {trimParts, chromeParts, targetBrushedAlum, headParts} = ctx;
  const housingTarget =
    h.housingFinish === 'chrome' && ctx.category !== 'Luxury' ? chromeParts : trimParts;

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

  for (const side of [-1, 1]) {
    let pose: {x: number; y: number; z: number; rx: number; ry: number; rz: number};
    if (h.style === 'palladian_monolith_frame') {
      pose = {
        x: side * (ctx.fNose.halfW * h.uFrac),
        y: ctx.grilleY + h.yLiftM,
        z: ctx.frontCornerZ(ctx.fNose.halfW * h.uFrac, 0.72),
        rx: 0,
        ry: side * -h.yawAbs,
        rz: 0,
      };
    } else {
      const effectiveUFrac = ctx.isSuv || ctx.isMargrave ? h.uFrac : Math.min(h.uFrac, 0.66);
      const s = ctx.sampleUpperFrontSurface(h.zOffsetM, effectiveUFrac);
      const cornerSweepYaw = ctx.isSuv || ctx.isMargrave ? 0.06 : 0.28;
      pose = {
        x: side * s.xAbs,
        y: s.y + h.yLiftM,
        z: s.z + (ctx.isSuv || ctx.isMargrave ? 0.002 : 0.014),
        rx: s.slopeRad * h.pitchScale,
        ry: side * -(h.yawAbs + cornerSweepYaw),
        rz: side * h.rollAbs,
      };
    }

    const hw = h.widthM * (ctx.isSuv || ctx.isMargrave ? 1.0 : 0.78);
    const hh = h.heightM;

    switch (h.style) {
      case 'lumiere_razor_spear': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.066), housingTarget, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.98, 0.012, 0.042), headParts, 0, 0.015, -0.022, pose);
        addPodPart(
          new THREE.BoxGeometry(hw * 0.78, 0.009, 0.040),
          headParts,
          -side * 0.018,
          -0.014,
          -0.024,
          pose
        );
        for (const px of [-0.046, 0.046]) {
          const proj = new THREE.CylinderGeometry(0.012, 0.012, 0.040, 12);
          proj.rotateX(Math.PI / 2);
          addPodPart(proj, headParts, px, 0, -0.022, pose);
        }
        break;
      }

      case 'solen_twin_halo_rings': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.058), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.008, 0.036), headParts, 0, hh * 0.28, -0.022, pose);
        for (const lx of [-0.048, 0.048]) {
          addPodPart(new THREE.TorusGeometry(0.016, 0.0038, 6, 14), headParts, lx, -0.003, -0.022, pose);
          const bulb = new THREE.CylinderGeometry(0.011, 0.011, 0.032, 10);
          bulb.rotateX(Math.PI / 2);
          addPodPart(bulb, targetBrushedAlum, lx, -0.003, -0.020, pose);
        }
        break;
      }

      case 'skagen_triple_blade_tier': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (let b = -1; b <= 1; b++) {
          const bw = hw * (0.94 - Math.abs(b) * 0.12);
          addPodPart(
            new THREE.BoxGeometry(bw, 0.008, 0.038),
            headParts,
            side * (b * 0.012),
            b * 0.014,
            -0.024,
            pose
          );
        }
        break;
      }

      case 'couronne_quad_micro_matrix': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), housingTarget, 0, 0, 0.004, pose);
        for (const lx of [-0.072, -0.024, 0.024, 0.072]) {
          addPodPart(new THREE.BoxGeometry(0.032, 0.014, 0.036), headParts, lx, 0.004, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(0.22, 0.009, 0.034), headParts, 0, -0.013, -0.024, pose);
        break;
      }

      case 'breva_chevron_claw': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), housingTarget, 0, 0, 0.004, pose);
        const claw = buildTriBarClawGeo(0.15, 0.034);
        if (side < 0) claw.rotateY(Math.PI);
        addPodPart(claw, headParts, 0, 0, -0.024, pose);
        break;
      }

      case 'stratum_orbital_arc': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.066), housingTarget, 0, -0.002, 0.004, pose);
        const blade = buildOrbitalArcLightGeo(0.21, 0.094, 0.020, 0.036);
        if (side < 0) blade.rotateY(Math.PI);
        addPodPart(blade, headParts, 0, 0.002, -0.024, pose);
        break;
      }

      case 'kalmar_cross_x_prism': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (const tilt of [-0.52, 0.52]) {
          const bar = new THREE.BoxGeometry(hw * 0.72, 0.012, 0.036);
          bar.rotateZ(tilt);
          addPodPart(bar, headParts, 0, 0, -0.024, pose);
        }
        const core = new THREE.CylinderGeometry(0.015, 0.015, 0.036, 10);
        core.rotateX(Math.PI / 2);
        addPodPart(core, headParts, 0, 0, -0.022, pose);
        break;
      }

      case 'astrale_horizon_visor_bar': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.054), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.98, 0.011, 0.038), headParts, 0, 0.004, -0.024, pose);
        // Subtle lower twin corner micro-spots
        addPodPart(
          new THREE.BoxGeometry(hw * 0.34, 0.010, 0.036),
          headParts,
          side * hw * 0.25,
          -0.010,
          -0.024,
          pose
        );
        break;
      }

      case 'cairn_stacked_vertical_pods': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        for (const ly of [-0.013, 0.013]) {
          const hex = new THREE.CylinderGeometry(0.014, 0.014, 0.036, 6);
          hex.rotateX(Math.PI / 2);
          addPodPart(hex, headParts, -side * 0.014, ly, -0.022, pose);
        }
        addPodPart(
          new THREE.BoxGeometry(0.010, hh * 0.84, 0.034),
          headParts,
          side * (hw * 0.36),
          0,
          -0.024,
          pose
        );
        break;
      }

      case 'grat9_swept_drl_blade': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.054, 0.054]) {
          addPodPart(new THREE.BoxGeometry(0.054, 0.012, 0.036), headParts, lx, 0.006, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(0.22, 0.008, 0.036), headParts, 0, -0.012, -0.024, pose);
        break;
      }

      case 'mojave_split_brow_and_pod': {
        // Slim aggressive upper eyebrow DRL
        addPodPart(new THREE.BoxGeometry(hw, 0.026, 0.054), trimParts, 0, 0.012, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.94, 0.012, 0.036), headParts, 0, 0.012, -0.020, pose);
        // Separate recessed lower bumper quad-lens projector pod (tucked inside swept fender corner)
        const lowerPose = {
          x: side * (ctx.fNose.halfW * 0.58),
          y: ctx.grilleY + 0.038,
          z: ctx.frontCornerZ(ctx.fNose.halfW * 0.58, 0.94) + 0.012,
          rx: 0.14,
          ry: side * -0.46,
          rz: 0,
        };
        addPodPart(new THREE.BoxGeometry(0.084, 0.048, 0.040), trimParts, 0, 0, 0.004, lowerPose);
        for (const px of [-0.018, 0.018]) {
          addPodPart(new THREE.BoxGeometry(0.022, 0.020, 0.028), headParts, px, 0, -0.014, lowerPose);
        }
        break;
      }

      case 'rubino_sleek_eyelid_slit': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0.010, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.016, 0.044), headParts, 0, -0.012, -0.022, pose);
        break;
      }

      case 'severn_c_clamp_turbine': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        // Outer C-clamp vertical + horizontal arms
        addPodPart(new THREE.BoxGeometry(hw * 0.88, 0.011, 0.036), headParts, 0, hh * 0.34, -0.024, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.88, 0.011, 0.036), headParts, 0, -hh * 0.34, -0.024, pose);
        addPodPart(
          new THREE.BoxGeometry(0.013, hh * 0.78, 0.036),
          headParts,
          side * (hw * 0.40),
          0,
          -0.024,
          pose
        );
        for (const lx of [-0.045, 0.035]) {
          const lens = new THREE.CylinderGeometry(0.015, 0.015, 0.034, 12);
          lens.rotateX(Math.PI / 2);
          addPodPart(lens, headParts, lx, 0, -0.020, pose);
        }
        break;
      }

      case 'karst_recessed_round_cowl': {
        const cowl = new THREE.CylinderGeometry(0.060, 0.064, 0.052, 20);
        cowl.rotateX(Math.PI / 2);
        cowl.scale(1.24, 0.78, 1.0);
        addPodPart(cowl, trimParts, 0, 0, 0.008, pose);
        const bezel = new THREE.TorusGeometry(0.050, 0.0055, 8, 20);
        bezel.scale(1.22, 0.78, 1.0);
        addPodPart(bezel, targetBrushedAlum, 0, 0, -0.016, pose);
        const halo = new THREE.TorusGeometry(0.038, 0.0045, 8, 20);
        halo.scale(1.20, 0.76, 1.0);
        addPodPart(halo, headParts, 0, 0, -0.019, pose);
        const bulb = new THREE.CylinderGeometry(0.020, 0.020, 0.030, 14);
        bulb.rotateX(Math.PI / 2);
        addPodPart(bulb, headParts, 0, 0, -0.017, pose);
        for (let d = 0; d < 4; d++) {
          const a = ((d + 0.5) / 4) * Math.PI * 2;
          const dash = new THREE.BoxGeometry(0.016, 0.006, 0.024);
          dash.rotateZ(a + Math.PI / 2);
          addPodPart(
            dash,
            headParts,
            Math.cos(a) * 0.038,
            Math.sin(a) * 0.027,
            -0.021,
            pose
          );
        }
        break;
      }

      case 'kamm_teardrop_ridge': {
        const drop = new THREE.CylinderGeometry(0.044, 0.060, 0.056, 16);
        drop.rotateX(Math.PI / 2);
        drop.scale(1.12, 0.96, 1.0);
        addPodPart(drop, trimParts, 0, 0, 0.006, pose);
        const inner = new THREE.CylinderGeometry(0.028, 0.034, 0.038, 14);
        inner.rotateX(Math.PI / 2);
        inner.scale(1.10, 0.92, 1.0);
        addPodPart(inner, headParts, 0, 0, -0.018, pose);
        addPodPart(new THREE.TorusGeometry(0.020, 0.0045, 6, 12), targetBrushedAlum, 0, -0.008, -0.025, pose);
        break;
      }

      case 'raijin_boomerang_fang': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.90, 0.012, 0.038), headParts, 0, hh * 0.28, -0.022, pose);
        // Dropping vertical boomerang fang along outer edge
        const fang = new THREE.BoxGeometry(0.016, hh * 1.15, 0.038);
        fang.rotateZ(side * -0.18);
        addPodPart(fang, headParts, side * (hw * 0.40), -hh * 0.16, -0.024, pose);
        for (const lx of [-0.045, 0.025]) {
          addPodPart(new THREE.BoxGeometry(0.042, 0.020, 0.034), headParts, lx, -0.006, -0.022, pose);
        }
        break;
      }

      case 'saetta_stepped_lightning': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (let step = 0; step < 3; step++) {
          const sx = side * (-0.068 + step * 0.066);
          const sy = -0.016 + step * 0.016;
          addPodPart(new THREE.BoxGeometry(0.048, 0.014, 0.038), headParts, sx, sy, -0.023, pose);
        }
        addPodPart(new THREE.BoxGeometry(0.044, 0.024, 0.034), headParts, -side * 0.055, 0.012, -0.021, pose);
        break;
      }

      case 'redrock_endurance_quad_stack': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.044, 0.044]) {
          for (const ly of [-0.014, 0.014]) {
            addPodPart(new THREE.BoxGeometry(0.052, 0.016, 0.036), headParts, lx, ly, -0.022, pose);
          }
        }
        break;
      }

      case 'riptide_trident_spears': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (let t = -1; t <= 1; t++) {
          const spear = new THREE.BoxGeometry(hw * (0.94 - Math.abs(t) * 0.14), 0.009, 0.038);
          spear.rotateZ(side * t * 0.08);
          addPodPart(spear, headParts, 0, t * 0.016, -0.024, pose);
        }
        break;
      }

      case 'sturm_hex_triple_lens': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.072, 0, 0.072]) {
          const hexRing = new THREE.TorusGeometry(0.021, 0.0045, 6, 6);
          addPodPart(hexRing, headParts, lx, 0.006, -0.023, pose);
          const hex = new THREE.CylinderGeometry(0.014, 0.014, 0.034, 6);
          hex.rotateX(Math.PI / 2);
          addPodPart(hex, targetBrushedAlum, lx, 0.006, -0.020, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.90, 0.009, 0.034), headParts, 0, -0.020, -0.024, pose);
        break;
      }

      case 'svelto_slanted_twin_jewels': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.058), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.052, 0.042]) {
          const ring = new THREE.TorusGeometry(0.018, 0.0045, 6, 12);
          addPodPart(ring, targetBrushedAlum, lx, 0.004, -0.021, pose);
          const core = new THREE.CylinderGeometry(0.012, 0.012, 0.034, 10);
          core.rotateX(Math.PI / 2);
          addPodPart(core, headParts, lx, 0.004, -0.020, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.88, 0.009, 0.036), headParts, 0, -0.018, -0.023, pose);
        break;
      }

      case 'palladian_monolith_frame': {
        // Luxury slim horizontal monolith LED light bar + twin sunken micro-projectors
        const hwF = Math.min(0.28, ctx.fNose.halfW * 0.32);
        addPodPart(new THREE.BoxGeometry(hwF, hh, 0.056), trimParts, 0, 0, 0.008, pose);
        addPodPart(new THREE.BoxGeometry(hwF * 0.96, 0.010, 0.036), headParts, 0, hh * 0.28, -0.022, pose);
        addPodPart(new THREE.BoxGeometry(hwF * 0.88, 0.008, 0.036), headParts, 0, -hh * 0.28, -0.022, pose);
        for (const px of [-0.048, 0.048]) {
          const proj = new THREE.CylinderGeometry(0.012, 0.012, 0.034, 10);
          proj.rotateX(Math.PI / 2);
          addPodPart(proj, headParts, px, 0, -0.020, pose);
        }
        break;
      }

      case 'nocturne_split_twin_slit': {
        // Luxury slim horizontal dual-tier DRL + satin dark recessed micro-optics
        addPodPart(new THREE.BoxGeometry(hw, 0.020, 0.054), trimParts, 0, 0.020, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.009, 0.038), headParts, 0, 0.020, -0.022, pose);
        const lowerPose = {
          x: side * (ctx.fNose.halfW * 0.66),
          y: ctx.grilleY + 0.052,
          z: ctx.frontCornerZ(ctx.fNose.halfW * 0.66, 0.62) - 0.004,
          rx: 0.03,
          ry: side * -0.10,
          rz: 0,
        };
        addPodPart(new THREE.BoxGeometry(0.15, 0.034, 0.050), trimParts, 0, 0, 0.004, lowerPose);
        addPodPart(new THREE.BoxGeometry(0.135, 0.010, 0.036), headParts, 0, 0, -0.020, lowerPose);
        break;
      }

      case 'bastion_armor_quad_bracket': {
        // Luxury slim horizontal twin-ribbon LED signature beside fortress portico grille
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.020, 0.052), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.90, 0.009, 0.038), headParts, 0, 0, -0.022, pose);

        const fasciaPose = {
          x: side * (ctx.fNose.halfW * h.uFrac),
          y: ctx.grilleY + 0.092,
          z: ctx.frontCornerZ(ctx.fNose.halfW * h.uFrac, 0.65) - 0.008,
          rx: 0.02,
          ry: side * -h.yawAbs,
          rz: 0,
        };
        addPodPart(new THREE.BoxGeometry(hw, Math.min(0.044, hh), 0.058), trimParts, 0, 0, 0.006, fasciaPose);
        for (const dx of [-0.046, 0.046]) {
          addPodPart(new THREE.BoxGeometry(0.062, 0.012, 0.036), headParts, dx, 0.006, -0.022, fasciaPose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.92, 0.008, 0.036), headParts, 0, -0.012, -0.024, fasciaPose);
        break;
      }

      case 'archon_double_l_crystal': {
        // Slim horizontal twin-crystal LED bar with delicate lower blade
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.058), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.008, 0.036), headParts, 0, -0.012, -0.023, pose);
        for (const lx of [-0.050, 0.050]) {
          const proj = new THREE.CylinderGeometry(0.012, 0.012, 0.034, 10);
          proj.rotateX(Math.PI / 2);
          addPodPart(proj, headParts, lx, 0.005, -0.020, pose);
        }
        break;
      }

      case 'colossus_stacked_suv_cubes': {
        // Slim horizontal triple jewel beam + horizon hairline DRL
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.006, pose);
        for (const lx of [-0.068, 0, 0.068]) {
          addPodPart(new THREE.BoxGeometry(0.046, 0.014, 0.036), headParts, lx, 0.006, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.94, 0.008, 0.036), headParts, 0, -0.013, -0.024, pose);
        break;
      }

      case 'belgravia_twin_oval_halos': {
        // Refined slim horizontal brushed-alloy & LED twin-pill beam (zero chrome!)
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.006, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.94, 0.009, 0.036), headParts, 0, 0.011, -0.022, pose);
        for (const lx of [-side * 0.052, side * 0.054]) {
          addPodPart(new THREE.BoxGeometry(0.056, 0.014, 0.034), headParts, lx, -0.006, -0.021, pose);
          addPodPart(new THREE.BoxGeometry(0.064, 0.004, 0.032), targetBrushedAlum, lx, -0.015, -0.020, pose);
        }
        break;
      }

      case 'savile_stepped_halo_quad': {
        // Calm stepped horizontal slim LED ribbon with satin outer bezel
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.006, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.94, 0.010, 0.036), headParts, 0, 0.009, -0.022, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.62, 0.009, 0.036), headParts, side * 0.034, -0.009, -0.022, pose);
        const core = new THREE.CylinderGeometry(0.012, 0.012, 0.030, 10);
        core.rotateX(Math.PI / 2);
        addPodPart(core, targetBrushedAlum, -side * 0.044, -0.004, -0.018, pose);
        break;
      }

      case 'henley_single_crystal_ring': {
        // Slim calm horizontal GT bar with single centered satin jewel lens
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.006, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.010, 0.036), headParts, 0, 0, -0.022, pose);
        const core = new THREE.CylinderGeometry(0.014, 0.014, 0.032, 12);
        core.rotateX(Math.PI / 2);
        addPodPart(core, targetBrushedAlum, 0, 0, -0.019, pose);
        break;
      }

      case 'cambria_wing_orb_blade': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.010, 0.038), headParts, 0, 0.009, -0.022, pose);
        const orb = new THREE.CylinderGeometry(0.013, 0.013, 0.034, 12);
        orb.rotateX(Math.PI / 2);
        addPodPart(orb, headParts, -side * 0.034, -0.006, -0.020, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.72, 0.006, 0.032), targetBrushedAlum, 0, -0.012, -0.020, pose);
        break;
      }

      case 'lario_central_spear_eye': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.98, 0.011, 0.038), headParts, 0, 0, -0.022, pose);
        const proj = new THREE.CylinderGeometry(0.012, 0.012, 0.034, 10);
        proj.rotateX(Math.PI / 2);
        addPodPart(proj, headParts, -side * 0.05, 0.008, -0.020, pose);
        break;
      }

      case 'brenner_dual_edge_louver': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.009, 0.038), headParts, 0, 0.009, -0.022, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.92, 0.008, 0.038), headParts, 0, -0.009, -0.022, pose);
        // Subtle lower bumper horizon DRL accent strip
        const ix = side * (ctx.frontLipSt.halfW * 0.62);
        const iz = ctx.frontCornerZ(Math.abs(ix), 0.72) - 0.020;
        const drlStrip = new THREE.BoxGeometry(ctx.frontLipSt.halfW * 0.28, 0.009, 0.042);
        drlStrip.rotateY(side * -0.26);
        drlStrip.translate(ix, Math.max(ctx.fNose.sillY + 0.125, ctx.grilleY - 0.010), iz);
        headParts.push(drlStrip);
        break;
      }

      case 'greif_u_cradle_twin_pod': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.058), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.009, 0.036), headParts, 0, -0.011, -0.024, pose);
        for (const lx of [-0.064, 0.064]) {
          const proj = new THREE.CylinderGeometry(0.013, 0.013, 0.034, 10);
          proj.rotateX(Math.PI / 2);
          addPodPart(proj, headParts, lx, 0.005, -0.022, pose);
        }
        break;
      }

      case 'akira_triple_prism_brow': {
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.048, 0, 0.048]) {
          addPodPart(new THREE.BoxGeometry(0.026, 0.011, 0.034), headParts, lx, 0.007, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.96, 0.009, 0.034), headParts, 0, -0.011, -0.024, pose);
        break;
      }

      case 'hakone_semi_popup': {
        // Angular JDM retro-modern semi-recessed pop-up lamp cowl + sharp twin LED bar
        addPodPart(new THREE.BoxGeometry(hw, hh * 0.94, 0.070), housingTarget, 0, 0.008, 0.008, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.90, 0.016, 0.042), headParts, 0, 0.006, -0.022, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.78, 0.009, 0.036), targetBrushedAlum, 0, -0.016, -0.024, pose);
        break;
      }

      case 'suisei_quad_orb_pod': {
        // Angular blackout JDM quad-orb housing with satin gunmetal reflector bezels
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        for (const [lx, rad] of [
          [-side * 0.056, 0.020],
          [side * 0.052, 0.016],
        ] as Array<[number, number]>) {
          const bezel = new THREE.TorusGeometry(rad, 0.0045, 6, 12);
          addPodPart(bezel, targetBrushedAlum, lx, 0.002, -0.022, pose);
          const orb = new THREE.CylinderGeometry(rad * 0.76, rad * 0.76, 0.034, 12);
          orb.rotateX(Math.PI / 2);
          addPodPart(orb, headParts, lx, 0.002, -0.020, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.92, 0.008, 0.034), headParts, 0, -0.020, -0.024, pose);
        break;
      }

      case 'kaze_sleek_projector_bar': {
        // Low angular rotary coupe dual-projector visor with sweeping outer fender DRL
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.058), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.94, 0.011, 0.038), headParts, 0, -0.013, -0.022, pose);
        for (const lx of [-0.044, 0.044]) {
          const proj = new THREE.CylinderGeometry(0.013, 0.013, 0.036, 10);
          proj.rotateX(Math.PI / 2);
          addPodPart(proj, headParts, lx, 0.005, -0.020, pose);
        }
        break;
      }

      case 'hayate_triple_slant_led': {
        // Pro-drift aggressive 3-cell angled projector pods + sharp brow strip
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (let b = -1; b <= 1; b++) {
          const cell = new THREE.BoxGeometry(0.046, 0.016, 0.038);
          cell.rotateZ(side * 0.24);
          addPodPart(cell, headParts, b * 0.066, b * side * -0.007, -0.023, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.92, 0.009, 0.036), headParts, 0, hh * 0.32, -0.024, pose);
        break;
      }

      case 'raiju_twin_blade_quad': {
        // Angular AWD JDM coupe rectangular twin-projector pods + vertical outer LED rib
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        for (const lx of [-0.052, 0.048]) {
          addPodPart(new THREE.BoxGeometry(0.062, 0.020, 0.036), headParts, lx, 0.003, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(0.013, hh * 0.85, 0.036), headParts, side * (hw * 0.42), 0, -0.024, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.86, 0.009, 0.036), headParts, 0, -hh * 0.30, -0.024, pose);
        break;
      }

      case 'arashi_c_clamp_rally': {
        // Angular rally sedan C-shaped wrap DRL encircling crisp projector core
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.064), trimParts, 0, 0, 0.006, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.86, 0.011, 0.036), headParts, 0, hh * 0.32, -0.024, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.86, 0.011, 0.036), headParts, 0, -hh * 0.32, -0.024, pose);
        addPodPart(new THREE.BoxGeometry(0.013, hh * 0.78, 0.036), headParts, side * (hw * 0.40), 0, -0.024, pose);
        const core = new THREE.CylinderGeometry(0.018, 0.018, 0.034, 12);
        core.rotateX(Math.PI / 2);
        addPodPart(core, headParts, -side * 0.024, 0, -0.020, pose);
        break;
      }

      case 'rekka_shark_slit_brow': {
        // Forward-raked angry shark-slit brow housing + sunken quad micro beams
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        const brow = new THREE.BoxGeometry(hw * 0.96, 0.010, 0.040);
        brow.rotateZ(side * -0.12);
        addPodPart(brow, headParts, 0, hh * 0.24, -0.024, pose);
        for (const lx of [-0.056, 0.006, 0.062]) {
          addPodPart(new THREE.BoxGeometry(0.034, 0.016, 0.036), headParts, lx, -0.006, -0.021, pose);
        }
        break;
      }

      case 'hibiki_crystal_block': {
        // Hot-hatch crisp angular 4-jewel stepped block headlamp array
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.060), trimParts, 0, 0, 0.004, pose);
        for (let qi = 0; qi < 4; qi++) {
          const qx = (qi - 1.5) * 0.048;
          addPodPart(new THREE.BoxGeometry(0.034, 0.018, 0.036), headParts, qx, 0.004, -0.022, pose);
        }
        addPodPart(new THREE.BoxGeometry(hw * 0.90, 0.009, 0.036), headParts, 0, -0.020, -0.024, pose);
        break;
      }

      case 'kurokaze_tri_slash_eye': {
        // Rally-hatch triple oblique LED slash bars + projector center
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.062), trimParts, 0, 0, 0.004, pose);
        for (let si = -1; si <= 1; si++) {
          const slash = new THREE.BoxGeometry(0.013, hh * 0.70, 0.038);
          slash.rotateZ(side * 0.36);
          addPodPart(slash, headParts, si * 0.054, 0, -0.024, pose);
        }
        const lens = new THREE.CylinderGeometry(0.014, 0.014, 0.034, 10);
        lens.rotateX(Math.PI / 2);
        addPodPart(lens, targetBrushedAlum, -side * 0.06, 0, -0.020, pose);
        break;
      }

      case 'sora_flush_ribbon_lens':
      default: {
        // Sharp angular mid-engine horizon ribbon lens with recessed corner projector
        addPodPart(new THREE.BoxGeometry(hw, hh, 0.056), trimParts, 0, 0, 0.004, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.98, 0.010, 0.038), headParts, 0, 0.006, -0.023, pose);
        addPodPart(new THREE.BoxGeometry(hw * 0.52, 0.011, 0.036), headParts, side * (hw * 0.20), -0.011, -0.022, pose);
        break;
      }
    }
  }
}

/**
 * 3. Builds Hood Vents, Power Domes, S-Ducts, NACA Ducts & Fender Louvers.
 */
export function buildHoodAndFenderSculpting(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): void {
  if (profile.powertrain === 'electric' || profile.isClosedEvNose) {
    return;
  }
  const hd = profile.hood;
  const powerFactor = getFrontPowerFactor(ctx, profile);
  const isTurboOrTrack =
    profile.powertrain === 'turbo' ||
    profile.performanceTier === 'track' ||
    profile.performanceTier === 'hyper';
  const ventScale = hd.ventWidthScale * (0.88 + powerFactor * 0.32) * (isTurboOrTrack ? 1.06 : 1.0);
  const ventZBase = ctx.isLongGt
    ? ctx.frontAxleZ * 0.68 + hd.ventOffsetZ
    : ctx.frontAxleZ - 0.10 + hd.ventOffsetZ;
  const ventSt = ctx.sampleBodyStation(ventZBase);

  if (hd.style === 'center_spine_ridge') {
    const spineSt = ctx.sampleBodyStation(ctx.frontZ + 0.42);
    const spine = new THREE.BoxGeometry(0.032, 0.018, 0.64);
    spine.rotateX(-0.16);
    spine.translate(0, spineSt.crownY + 0.006, ctx.frontZ + 0.48);
    ctx.bodyParts.push(spine);
  } else if (hd.style === 'coach_crest_crease') {
    const hoodZ = ctx.frontAxleZ * 0.68;
    const hoodSt = ctx.sampleBodyStation(hoodZ);
    for (const side of [-1, 1]) {
      const crease = new THREE.BoxGeometry(0.024, 0.013, 0.66);
      crease.rotateY(side * -0.08);
      crease.rotateX(-0.11);
      crease.translate(side * (hoodSt.halfW * 0.24), hoodSt.crownY + 0.005, hoodZ);
      ctx.bodyParts.push(crease);
    }
  } else if (hd.style === 'power_dome') {
    const domeZ = ctx.frontAxleZ * 0.56;
    const domeSt = ctx.sampleBodyStation(domeZ);
    const domeShape = new THREE.Shape();
    domeShape.moveTo(-0.22 * ventScale, -0.34);
    domeShape.lineTo(0.22 * ventScale, -0.34);
    domeShape.quadraticCurveTo(0.28 * ventScale, 0.12, 0.16 * ventScale, 0.36);
    domeShape.lineTo(-0.16 * ventScale, 0.36);
    domeShape.quadraticCurveTo(-0.28 * ventScale, 0.12, -0.22 * ventScale, -0.34);
    domeShape.closePath();
    const dome = extrudePlanProfile(domeShape, 0.028, 0.006, 8);
    dome.rotateX(0.10);
    dome.translate(0, domeSt.crownY + 0.004, domeZ);
    ctx.bodyParts.push(dome);
    if (profile.powertrain === 'turbo' || profile.powertrain === 'v8') {
      const scoopSlot = new THREE.BoxGeometry(0.24 * ventScale, 0.016, 0.058);
      scoopSlot.rotateX(0.12);
      scoopSlot.translate(0, domeSt.crownY + 0.020, domeZ - 0.24);
      ctx.trimParts.push(scoopSlot);
    }
  } else if (hd.style === 'boxer_top_scoop') {
    const scoopZ = ctx.frontAxleZ * 0.58 + hd.ventOffsetZ;
    const scoopSt = ctx.sampleBodyStation(scoopZ);
    const hoodScoop = new THREE.BoxGeometry(0.32 * ventScale, 0.028, 0.20);
    hoodScoop.rotateX(0.12);
    hoodScoop.translate(0, scoopSt.crownY + 0.010, scoopZ);
    ctx.bodyParts.push(hoodScoop);

    const scoopMouth = new THREE.BoxGeometry(0.28 * ventScale, 0.018, 0.044);
    scoopMouth.rotateX(0.12);
    scoopMouth.translate(0, scoopSt.crownY + 0.014, scoopZ - 0.09);
    ctx.trimParts.push(scoopMouth);

    const scoopVane = new THREE.BoxGeometry(0.016, 0.018, 0.040);
    scoopVane.rotateX(0.12);
    scoopVane.translate(0, scoopSt.crownY + 0.014, scoopZ - 0.092);
    ctx.targetForgedCarbon.push(scoopVane);
  } else if (hd.style === 'touge_offset_vents') {
    for (const side of [-1, 1]) {
      const zShift = side < 0 ? -0.05 : 0.04;
      const louver = new THREE.BoxGeometry(0.17 * ventScale, 0.016, 0.068);
      louver.rotateY(side * 0.16);
      louver.rotateX(0.14);
      louver.translate(side * (ventSt.halfW * 0.36), ventSt.crownY + 0.006, ventZBase + zShift);
      ctx.trimParts.push(louver);

      const slat = new THREE.BoxGeometry(0.15 * ventScale, 0.010, 0.016);
      slat.rotateY(side * 0.16);
      slat.rotateX(0.14);
      slat.translate(side * (ventSt.halfW * 0.36), ventSt.crownY + 0.012, ventZBase + zShift - 0.012);
      ctx.targetForgedCarbon.push(slat);
    }
  } else if (hd.style === 'twin_naca_ducts') {
    for (const side of [-1, 1]) {
      const naca = new THREE.Shape();
      naca.moveTo(0, -0.14);
      naca.lineTo(0.08 * ventScale, 0.12);
      naca.lineTo(-0.08 * ventScale, 0.12);
      naca.closePath();
      const duct = extrudePlanProfile(naca, 0.018, 0.003, 6);
      duct.rotateX(0.14);
      duct.translate(side * (ventSt.halfW * 0.30), ventSt.crownY + 0.005, ventZBase);
      ctx.trimParts.push(duct);
    }
  } else if (hd.style === 'deep_s_duct') {
    const sShape = new THREE.Shape();
    sShape.moveTo(-0.24 * ventScale, -0.14);
    sShape.lineTo(0.24 * ventScale, -0.14);
    sShape.lineTo(0.30 * ventScale, 0.15);
    sShape.lineTo(-0.30 * ventScale, 0.15);
    sShape.closePath();
    const duct = extrudePlanProfile(sShape, 0.024, 0.004, 8);
    duct.rotateX(0.16);
    duct.translate(0, ventSt.crownY + 0.004, ventZBase);
    ctx.targetForgedCarbon.push(duct);

    const splitterRib = new THREE.BoxGeometry(0.022, 0.024, 0.24);
    splitterRib.rotateX(0.16);
    splitterRib.translate(0, ventSt.crownY + 0.010, ventZBase);
    ctx.bodyParts.push(splitterRib);
  } else if (hd.style === 'twin_louver_extractors') {
    for (const side of [-1, 1]) {
      const vShape = new THREE.Shape();
      vShape.moveTo(-0.08 * ventScale, -0.14);
      vShape.lineTo(0.08 * ventScale, -0.14);
      vShape.lineTo(0.11 * ventScale, 0.14);
      vShape.lineTo(-0.07 * ventScale, 0.14);
      vShape.closePath();
      const vent = extrudePlanProfile(vShape, 0.018, 0.003, 6);
      vent.rotateX(0.14);
      vent.translate(side * (ventSt.halfW * 0.34), ventSt.crownY + 0.006, ventZBase);
      ctx.trimParts.push(vent);
      if (isTurboOrTrack) {
        const fin = new THREE.BoxGeometry(0.14 * ventScale, 0.012, 0.026);
        fin.rotateX(0.16);
        fin.translate(side * (ventSt.halfW * 0.34), ventSt.crownY + 0.012, ventZBase - 0.03);
        ctx.targetForgedCarbon.push(fin);
      }
    }
  } else if (hd.style === 'v_scallop_channel') {
    for (const side of [-1, 1]) {
      const rib = new THREE.BoxGeometry(0.026, 0.016, 0.56);
      rib.rotateY(side * -0.18);
      rib.rotateX(-0.14);
      rib.translate(side * 0.16, ventSt.crownY + 0.006, ventZBase + 0.06);
      ctx.bodyParts.push(rib);
    }
  } else if (hd.style === 'dual_muscle_bulges') {
    for (const side of [-1, 1]) {
      const bulge = new THREE.BoxGeometry(0.16 * ventScale, 0.020, 0.58);
      bulge.rotateX(-0.12);
      bulge.translate(side * (ventSt.halfW * 0.34), ventSt.crownY + 0.004, ventZBase + 0.08);
      ctx.bodyParts.push(bulge);
    }
  } else if (hd.style === 'triple_gill_slits') {
    for (const side of [-1, 1]) {
      for (let g = -1; g <= 1; g++) {
        const gill = new THREE.BoxGeometry(0.16 * ventScale, 0.015, 0.036);
        gill.rotateY(side * 0.22);
        gill.rotateX(0.12);
        gill.translate(side * (ventSt.halfW * 0.34), ventSt.crownY + 0.006, ventZBase + g * 0.07);
        ctx.trimParts.push(gill);
      }
    }
  } else if (hd.style === 'clamshell_nostrils') {
    const seamZ = ctx.frontZ + 0.28;
    const seamSt = ctx.sampleBodyStation(seamZ);
    for (const side of [-1, 1]) {
      const nostril = new THREE.BoxGeometry(0.14 * ventScale, 0.014, 0.054);
      nostril.rotateX(0.16);
      nostril.translate(side * 0.13, seamSt.crownY + 0.005, seamZ);
      ctx.trimParts.push(nostril);
    }
  } else if (hd.style === 'cowl_bridge_extractor') {
    const bridge = new THREE.BoxGeometry(0.56 * ventScale, 0.020, 0.16);
    bridge.rotateX(0.16);
    bridge.translate(0, ventSt.crownY + 0.008, ventZBase - 0.02);
    ctx.targetForgedCarbon.push(bridge);
  } else if (hd.style === 'luxury_silk_contour') {
    // Ultra-smooth contoured luxury bonnet crease (body-painted, zero harsh vents)
    const hoodZ = ctx.frontAxleZ * 0.66;
    const hoodSt = ctx.sampleBodyStation(hoodZ);
    const fold = new THREE.BoxGeometry(0.024, 0.008, 0.62);
    fold.rotateX(-0.10);
    fold.translate(0, hoodSt.crownY + 0.004, hoodZ);
    ctx.bodyParts.push(fold);
  } else if (hd.style === 'luxury_monolith_bonnet') {
    const hoodZ = ctx.frontAxleZ * 0.70;
    const hoodSt = ctx.sampleBodyStation(hoodZ);
    const plateau = new THREE.BoxGeometry(hoodSt.halfW * 0.62, 0.009, 0.58);
    plateau.rotateX(-0.08);
    plateau.translate(0, hoodSt.crownY + 0.004, hoodZ);
    ctx.bodyParts.push(plateau);
  } else if (hd.style === 'armored_plateau_ribs') {
    const hoodZ = ctx.frontAxleZ * 0.72;
    const hoodSt = ctx.sampleBodyStation(hoodZ);
    for (const side of [-1, 1]) {
      const rib = new THREE.BoxGeometry(0.055, 0.020, 0.62);
      rib.rotateX(-0.08);
      rib.translate(side * (hoodSt.halfW * 0.44), hoodSt.crownY + 0.004, hoodZ);
      ctx.bodyParts.push(rib);
    }
  }

  if (hd.hasFenderLouvers && profile.powertrain !== 'diesel') {
    const fArchSt = ctx.sampleBodyStation(ctx.frontAxleZ);
    const isHyperLouver = ctx.category === 'Hypercar';
    for (const side of [-1, 1]) {
      for (let li = -1; li <= 1; li++) {
        const slit = new THREE.BoxGeometry(isHyperLouver ? 0.14 : 0.12, 0.012, 0.036);
        slit.rotateX(0.12);
        slit.translate(
          side * (fArchSt.halfW * 0.74),
          fArchSt.beltY + 0.016,
          ctx.frontAxleZ + li * 0.065
        );
        if (isHyperLouver) {
          ctx.targetForgedCarbon.push(slit);
        } else {
          ctx.trimParts.push(slit);
        }
      }
    }
  }
}

/**
 * 4. Builds Side Air Intakes, Bumper Sculpt Lines & Dive-Plane Canards.
 */
export function buildFrontBumperAndIntakes(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): void {
  const {frontZ, fNose, frontLipSt, grilleY} = ctx;
  const iCfg = profile.intake;
  const bCfg = profile.bumper;
  const powerFactor = getFrontPowerFactor(ctx, profile);
  const isEv = Boolean(profile.isClosedEvNose) || profile.powertrain === 'electric';
  const isHighTier = profile.performanceTier === 'track' || profile.performanceTier === 'hyper';
  const isHighCooling = profile.powertrain === 'turbo' || isHighTier;

  // Center/full-width bumper architectural accents
  const refBumperW = ctx.isSuv || ctx.isMargrave ? frontLipSt.halfW : fNose.halfW;
  if (bCfg.style === 'stepped_brow_lip') {
    const lip = makeSubdividedBox(refBumperW * 1.06, 0.014, 0.032, 12, 1);
    ctx.curveFrontGeometry(lip, fNose.halfW, fNose.cornerPullZ * 0.94);
    lip.translate(0, Math.min(fNose.beltY - 0.042, grilleY + 0.072), frontZ + 0.004);
    ctx.trimParts.push(lip);
  } else if (bCfg.style === 'horizontal_aero_whiskers') {
    for (const side of [-1, 1]) {
      const wx = side * (refBumperW * 0.54);
      const wz = ctx.frontCornerZ(Math.abs(wx), 0.94) + 0.004;
      const whisker = new THREE.BoxGeometry(0.16, 0.013, 0.036);
      whisker.rotateY(side * -0.46);
      whisker.translate(wx, grilleY + 0.008, wz);
      ctx.targetForgedCarbon.push(whisker);
    }
  } else if (bCfg.style === 'twin_cheek_pillars') {
    for (const side of [-1, 1]) {
      const px = side * (refBumperW * 0.42);
      const pz = ctx.frontCornerZ(Math.abs(px), 0.94) + 0.002;
      const pillar = new THREE.BoxGeometry(0.020, 0.116, 0.036);
      pillar.rotateY(side * -0.34);
      pillar.rotateZ(side * 0.14);
      pillar.translate(px, grilleY + 0.004, pz);
      rakeFrontVertically(pillar, grilleY, 0.24, 0.32);
      ctx.targetForgedCarbon.push(pillar);
    }
  } else if (bCfg.style === 'armored_skid_frame') {
    const bar = makeSubdividedBox(refBumperW * 1.18, 0.052, 0.040, 12, 2);
    ctx.curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.94);
    bar.translate(0, fNose.sillY + 0.044, frontZ - 0.004);
    ctx.targetBrushedAlum.push(bar);
  } else if (bCfg.style === 'super_gt_chin_bridge') {
    for (const side of [-1, 1]) {
      const bx = side * (refBumperW * 0.52);
      const bz = ctx.frontCornerZ(Math.abs(bx), 0.94) + 0.002;
      const wing = new THREE.BoxGeometry(0.17, 0.014, 0.038);
      wing.rotateY(side * -0.44);
      wing.translate(bx, fNose.sillY + 0.068, bz);
      ctx.targetForgedCarbon.push(wing);
    }
  } else if (bCfg.style === 'luxury_valance_bar') {
    const bar = makeSubdividedBox(refBumperW * 1.12, 0.013, 0.034, 12, 1);
    ctx.curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.94);
    bar.translate(0, fNose.sillY + 0.046, frontZ - 0.004);
    ctx.targetBrushedAlum.push(bar);
  } else if (bCfg.style === 'luxury_clean_apron') {
    const apron = makeSubdividedBox(refBumperW * 1.08, 0.022, 0.032, 12, 1);
    ctx.curveFrontGeometry(apron, fNose.halfW, fNose.cornerPullZ * 0.94);
    apron.translate(0, fNose.sillY + 0.042, frontZ + 0.022);
    ctx.bodyParts.push(apron);
  } else if (bCfg.style === 'jdm_drift_canard_lip') {
    for (const side of [-1, 1]) {
      const cx = side * (refBumperW * 0.72);
      const cz = ctx.frontCornerZ(Math.abs(cx), 0.94) + 0.010;
      const spat = new THREE.BoxGeometry(0.11, 0.022, 0.046);
      spat.rotateY(side * -0.52);
      spat.translate(cx, fNose.sillY + 0.056, cz);
      ctx.targetForgedCarbon.push(spat);
    }
  } else if (bCfg.style === 'jdm_touge_chin_bar') {
    for (const side of [-1, 1]) {
      const tx = side * (refBumperW * 0.62);
      const tz = ctx.frontCornerZ(Math.abs(tx), 0.94) + 0.008;
      const chin = new THREE.BoxGeometry(0.14, 0.016, 0.040);
      chin.rotateY(side * -0.46);
      chin.translate(tx, fNose.sillY + 0.060, tz);
      ctx.targetForgedCarbon.push(chin);
    }
  }

  // Side / Lower Air Intakes
  if (iCfg.style === 'stepped_radar_pods') {
    const damW = refBumperW * Math.min(1.08, Math.max(0.80, iCfg.widthRatio));
    const lowerDam = makeSubdividedBox(damW, iCfg.heightM, 0.040, 12, 2);
    ctx.curveFrontGeometry(lowerDam, fNose.halfW, fNose.cornerPullZ * 0.94);
    lowerDam.translate(0, fNose.sillY + iCfg.yOffsetM, frontZ + 0.004);
    ctx.trimParts.push(lowerDam);

    const bar = makeSubdividedBox(damW * 0.88, 0.014, 0.038, 12, 1);
    ctx.curveFrontGeometry(bar, fNose.halfW, fNose.cornerPullZ * 0.94);
    bar.translate(0, fNose.sillY + iCfg.yOffsetM, frontZ - 0.008);
    routePartByFinish(ctx, iCfg.finish === 'body' ? 'brushed_alum' : iCfg.finish, bar);
    return;
  }

  const sideYawBase = ctx.isSuv || ctx.isMargrave ? -0.32 : -0.48;
  const intakePosShiftY =
    profile.powertrain === 'turbo' || ctx.category === 'Hypercar'
      ? -0.010
      : ctx.category === 'Luxury'
        ? 0.006
        : 0;
  for (const side of [-1, 1]) {
    const ix = side * (refBumperW * (isEv ? 0.57 : profile.powertrain === 'turbo' ? 0.55 : 0.54));
    const iz = ctx.frontCornerZ(Math.abs(ix), 0.94) + 0.014;
    const iy =
      (ctx.isSuv
        ? fNose.sillY + 0.135
        : ctx.isMargrave
          ? fNose.sillY + 0.115
          : Math.min(fNose.beltY - 0.08, grilleY)) +
      iCfg.yOffsetM +
      intakePosShiftY;
    const widthBoost = isEv
      ? 0.72
      : ctx.category === 'Hypercar'
        ? 1.18 + powerFactor * 0.14
        : ctx.category === 'Supercar'
          ? 1.10 + powerFactor * 0.14
          : profile.powertrain === 'turbo'
            ? 1.06 + powerFactor * 0.16
            : isHighCooling
              ? 1.0 + powerFactor * 0.14
              : 0.90 + powerFactor * 0.10;
    const heightBoost = isEv
      ? 0.76
      : ctx.category === 'Hypercar'
        ? 1.12 + powerFactor * 0.12
        : ctx.category === 'Supercar'
          ? 1.06 + powerFactor * 0.12
          : profile.powertrain === 'turbo'
            ? 1.04 + powerFactor * 0.14
            : isHighCooling
              ? 1.0 + powerFactor * 0.12
              : 0.90 + powerFactor * 0.10;
    const maxIw =
      ctx.category === 'Hypercar'
        ? 0.285
        : ctx.category === 'Supercar'
          ? 0.255
          : ctx.isSuv || ctx.isMargrave
            ? 0.24
            : 0.215;
    const iw = Math.min(
      maxIw,
      refBumperW * iCfg.widthRatio * widthBoost * (ctx.isSuv || ctx.isMargrave ? 0.88 : 0.82)
    );
    const ih =
      iCfg.heightM *
      heightBoost *
      (ctx.isSuv || ctx.isMargrave
        ? 1.02
        : ctx.category === 'Hypercar'
          ? 1.04
          : ctx.category === 'Supercar'
            ? 0.96
            : 0.88);

    if (isEv) {
      // Smooth flush wheel-wake aero air-curtain slot on electric vehicles
      const slot = new THREE.BoxGeometry(0.020, ih, 0.034);
      slot.rotateY(side * sideYawBase);
      slot.translate(ix + side * 0.025, iy, iz);
      ctx.trimParts.push(slot);

      const curtainBlade = new THREE.BoxGeometry(0.008, ih * 0.85, 0.036);
      curtainBlade.rotateY(side * sideYawBase);
      curtainBlade.translate(ix + side * 0.025, iy, iz - 0.006);
      ctx.targetBrushedAlum.push(curtainBlade);
      continue;
    }

    if (iCfg.style === 'wing_curtains' || iCfg.style === 'twin_strake_pockets') {
      const pocket = new THREE.BoxGeometry(iw, ih, 0.042);
      pocket.rotateY(side * sideYawBase);
      pocket.translate(ix, iy, iz);
      rakeFrontVertically(pocket, iy, 0.24, 0.30);
      ctx.trimParts.push(pocket);

      const bladeCount = iCfg.style === 'twin_strake_pockets' ? 2 : 1;
      for (let b = 0; b < bladeCount; b++) {
        const dy = bladeCount === 2 ? (b === 0 ? -ih * 0.22 : ih * 0.22) : 0;
        const blade = new THREE.BoxGeometry(iw * 0.88, 0.012, 0.044);
        blade.rotateY(side * sideYawBase);
        blade.translate(ix, iy + dy, iz - 0.007);
        rakeFrontVertically(blade, iy, 0.24, 0.30);
        routePartByFinish(ctx, iCfg.finish === 'body' ? 'carbon' : iCfg.finish, blade);
      }
    } else if (iCfg.style === 'sculpted_gt_cheeks') {
      const pocket = new THREE.BoxGeometry(iw * 1.04, ih * 0.96, 0.042);
      pocket.rotateY(side * sideYawBase);
      pocket.translate(ix, iy, iz);
      rakeFrontVertically(pocket, iy, 0.24, 0.30);
      ctx.trimParts.push(pocket);

      const cheekVane = new THREE.BoxGeometry(iw * 0.84, 0.014, 0.046);
      cheekVane.rotateZ(side * -0.18);
      cheekVane.rotateY(side * sideYawBase);
      cheekVane.translate(ix, iy, iz - 0.008);
      rakeFrontVertically(cheekVane, iy, 0.24, 0.30);
      routePartByFinish(ctx, iCfg.finish === 'body' ? 'carbon' : iCfg.finish, cheekVane);
    } else if (iCfg.style === 'executive_chromed_curtains' || iCfg.style === 'luxury_satin_curtains') {
      const pocket = new THREE.BoxGeometry(iw * 0.68, ih * 0.92, 0.038);
      pocket.rotateY(side * sideYawBase);
      pocket.translate(ix + side * 0.014, iy, iz);
      rakeFrontVertically(pocket, iy, 0.20, 0.26);
      ctx.trimParts.push(pocket);

      const cBlade = new THREE.BoxGeometry(0.010, ih * 0.88, 0.040);
      cBlade.rotateY(side * sideYawBase);
      cBlade.translate(ix + side * 0.022, iy, iz - 0.007);
      rakeFrontVertically(cBlade, iy, 0.20, 0.26);
      routePartByFinish(ctx, 'brushed_alum', cBlade);
    } else if (iCfg.style === 'rally_fog_bezels') {
      const bezel = new THREE.BoxGeometry(iw * 0.96, ih * 0.94, 0.042);
      bezel.rotateY(side * sideYawBase);
      bezel.translate(ix, iy, iz);
      rakeFrontVertically(bezel, iy, 0.22, 0.28);
      ctx.trimParts.push(bezel);

      const fogPod = new THREE.CylinderGeometry(Math.min(0.024, ih * 0.26), Math.min(0.024, ih * 0.26), 0.036, 12);
      fogPod.rotateX(Math.PI / 2);
      fogPod.rotateY(side * sideYawBase);
      fogPod.translate(ix + side * (iw * 0.14), iy, iz - 0.008);
      rakeFrontVertically(fogPod, iy, 0.22, 0.28);
      ctx.headParts.push(fogPod);
    } else if (iCfg.style === 'drift_fmic_wing_ducts') {
      const pocket = new THREE.BoxGeometry(iw * 1.06, ih * 1.04, 0.044);
      pocket.rotateY(side * (sideYawBase + 0.03));
      pocket.translate(ix, iy - 0.008, iz);
      rakeFrontVertically(pocket, iy, 0.24, 0.30);
      ctx.trimParts.push(pocket);

      const wingStrake = new THREE.BoxGeometry(0.015, ih * 0.96, 0.046);
      wingStrake.rotateZ(side * 0.18);
      wingStrake.rotateY(side * (sideYawBase + 0.03));
      wingStrake.translate(ix - side * (iw * 0.22), iy - 0.008, iz - 0.008);
      rakeFrontVertically(wingStrake, iy, 0.24, 0.30);
      ctx.targetForgedCarbon.push(wingStrake);
    } else if (iCfg.style === 'vertical_air_blades' || iCfg.style === 'vertical_fang_dams') {
      const pocket = new THREE.BoxGeometry(iw * 0.86, ih, 0.042);
      pocket.rotateY(side * sideYawBase);
      pocket.translate(ix, iy, iz);
      rakeFrontVertically(pocket, iy, 0.24, 0.30);
      ctx.trimParts.push(pocket);

      const vertFin = new THREE.BoxGeometry(0.014, ih * 1.06, 0.044);
      vertFin.rotateZ(side * (iCfg.style === 'vertical_fang_dams' ? 0.22 : -0.06));
      vertFin.rotateY(side * sideYawBase);
      vertFin.translate(ix - side * (iw * 0.24), iy, iz - 0.007);
      rakeFrontVertically(vertFin, iy, 0.24, 0.30);
      routePartByFinish(ctx, iCfg.finish === 'body' ? 'carbon' : iCfg.finish, vertFin);
    } else if (iCfg.style === 'triangular_delta') {
      const tri = new THREE.Shape();
      tri.moveTo(-iw * 0.48, -ih * 0.44);
      tri.lineTo(iw * 0.48, -ih * 0.44);
      tri.lineTo(side * iw * 0.34, ih * 0.50);
      tri.closePath();
      const intakeGeo = extrudeFrontProfile(tri, 0.040, 0.003, 6);
      intakeGeo.rotateY(side * sideYawBase);
      intakeGeo.translate(ix, iy, iz);
      rakeFrontVertically(intakeGeo, iy, 0.24, 0.30);
      ctx.trimParts.push(intakeGeo);
    } else if (iCfg.style === 'open_venturi_tunnels') {
      const tunnel = new THREE.BoxGeometry(iw, ih, 0.044);
      tunnel.rotateY(side * (sideYawBase + 0.02));
      tunnel.translate(ix, iy - 0.010, iz);
      rakeFrontVertically(tunnel, iy, 0.24, 0.30);
      ctx.trimParts.push(tunnel);

      const guideVane = new THREE.BoxGeometry(0.013, ih * 0.90, 0.044);
      guideVane.rotateY(side * (sideYawBase + 0.02));
      guideVane.translate(ix, iy - 0.010, iz - 0.008);
      rakeFrontVertically(guideVane, iy, 0.24, 0.30);
      ctx.targetForgedCarbon.push(guideVane);
    } else if (iCfg.style === 'diagonal_turbo_scoops' || iCfg.style === 'swept_cheek_scoops') {
      const scoop = new THREE.BoxGeometry(iw, ih, 0.042);
      scoop.rotateZ(side * (iCfg.style === 'diagonal_turbo_scoops' ? 0.22 : -0.16));
      scoop.rotateY(side * sideYawBase);
      scoop.translate(ix, iy, iz);
      rakeFrontVertically(scoop, iy, 0.24, 0.30);
      ctx.trimParts.push(scoop);

      const trimLip = new THREE.BoxGeometry(iw * 0.86, 0.011, 0.040);
      trimLip.rotateZ(side * (iCfg.style === 'diagonal_turbo_scoops' ? 0.22 : -0.16));
      trimLip.rotateY(side * sideYawBase);
      trimLip.translate(ix, iy + ih * 0.30, iz - 0.007);
      rakeFrontVertically(trimLip, iy, 0.24, 0.30);
      routePartByFinish(ctx, iCfg.finish === 'body' ? 'carbon' : iCfg.finish, trimLip);
    } else if (iCfg.style === 'hex_fog_clusters') {
      const hex = new THREE.CylinderGeometry(ih * 0.48, ih * 0.48, 0.040, 6);
      hex.rotateX(Math.PI / 2);
      hex.scale(1.32, 0.86, 1.0);
      hex.rotateY(side * (sideYawBase + 0.02));
      hex.translate(ix, iy, iz);
      rakeFrontVertically(hex, iy, 0.22, 0.28);
      ctx.trimParts.push(hex);

      const fog = new THREE.CylinderGeometry(0.016, 0.016, 0.034, 12);
      fog.rotateX(Math.PI / 2);
      fog.rotateY(side * (sideYawBase + 0.02));
      fog.translate(ix, iy, iz - 0.008);
      rakeFrontVertically(fog, iy, 0.22, 0.28);
      ctx.headParts.push(fog);
    } else if (iCfg.style === 'louvered_brake_ducts') {
      const pocket = new THREE.BoxGeometry(iw, ih, 0.042);
      pocket.rotateY(side * sideYawBase);
      pocket.translate(ix, iy, iz);
      rakeFrontVertically(pocket, iy, 0.24, 0.30);
      ctx.trimParts.push(pocket);

      for (let l = -1; l <= 1; l++) {
        const louver = new THREE.BoxGeometry(0.010, ih * 0.82, 0.040);
        louver.rotateY(side * sideYawBase);
        louver.translate(ix + l * (iw * 0.24), iy, iz - 0.008);
        rakeFrontVertically(louver, iy, 0.24, 0.30);
        routePartByFinish(ctx, iCfg.finish === 'body' ? 'carbon' : iCfg.finish, louver);
      }
    } else {
      // 'flush_side_slots'
      const slot = new THREE.BoxGeometry(iw * 0.70, ih * 0.76, 0.036);
      slot.rotateY(side * sideYawBase);
      slot.translate(ix + side * 0.016, iy, iz);
      rakeFrontVertically(slot, iy, 0.24, 0.30);
      ctx.trimParts.push(slot);
    }

    // Hypercar horizontal forged-carbon intake splitter shelf inside side air tunnel
    if (ctx.category === 'Hypercar') {
      const shelf = new THREE.BoxGeometry(iw * 0.82, 0.010, 0.040);
      shelf.rotateY(side * sideYawBase);
      shelf.translate(ix, iy, iz - 0.008);
      rakeFrontVertically(shelf, iy, 0.24, 0.30);
      ctx.targetForgedCarbon.push(shelf);
    }

    if (profile.powertrain === 'hybrid' && iCfg.style !== 'louvered_brake_ducts') {
      const hybridCurtain = new THREE.BoxGeometry(iw * 0.66, 0.008, 0.036);
      hybridCurtain.rotateY(side * sideYawBase);
      hybridCurtain.translate(ix, iy - ih * 0.16, iz - 0.007);
      rakeFrontVertically(hybridCurtain, iy, 0.24, 0.30);
      ctx.targetBrushedAlum.push(hybridCurtain);
    }

    if (iCfg.hasCanards && profile.powertrain !== 'diesel') {
      const canardShape = new THREE.Shape();
      canardShape.moveTo(0, -0.020);
      canardShape.lineTo(0.088, -0.010);
      canardShape.lineTo(0.072, 0.030);
      canardShape.lineTo(0, 0.016);
      canardShape.closePath();
      const canard = extrudePlanProfile(canardShape, 0.011, 0.002, 6);
      if (side < 0) canard.rotateY(Math.PI);
      canard.rotateZ(side * 0.20);
      canard.translate(
        side * (refBumperW * 0.84),
        iy + ih * 0.62,
        ctx.frontCornerZ(refBumperW * 0.84, 0.94) + 0.044
      );
      ctx.targetForgedCarbon.push(canard);

      if (profile.performanceTier === 'hyper') {
        const upperFlick = new THREE.BoxGeometry(0.068, 0.009, 0.028);
        upperFlick.rotateZ(side * 0.24);
        upperFlick.translate(
          side * (refBumperW * 0.85),
          iy + ih * 0.95,
          ctx.frontCornerZ(refBumperW * 0.85, 0.94) + 0.054
        );
        ctx.targetForgedCarbon.push(upperFlick);
      }
    }
  }
}

/**
 * 5. Builds each car's Front Splitter / Lower Valance / Skid Plate.
 */
export function buildFrontSplitterAssembly(
  ctx: FrontAssemblyContext,
  profile: FrontDesignProfile
): void {
  const {frontZ, fNose, frontLipSt, groundClearanceM} = ctx;
  const s = profile.splitter;
  const powerFactor = getFrontPowerFactor(ctx, profile);
  const splitterRefW = ctx.isSuv || ctx.isMargrave ? frontLipSt.halfW : fNose.halfW;
  const sHalfW = splitterRefW * Math.min(1.06, Math.max(0.86, s.widthRatio));

  if (s.style === 'suv_aluminum_skid') {
    const skid = buildCurvedSplitterGeo(sHalfW * 0.84, s.depthM, 0.032, s.protrusionM);
    skid.translate(0, groundClearanceM + 0.010, frontZ + 0.048);
    ctx.targetBrushedAlum.push(skid);

    const bashPlate = makeSubdividedBox(sHalfW * 0.94, 0.044, 0.038, 12, 2);
    ctx.curveFrontGeometry(bashPlate, fNose.halfW, fNose.cornerPullZ * 0.94);
    bashPlate.translate(0, groundClearanceM + 0.032, frontZ);
    ctx.targetBrushedAlum.push(bashPlate);
    return;
  }

  if (s.style === 'chrome_lower_beam' || s.style === 'luxury_satin_blade') {
    const baseUnder = buildCurvedSplitterGeo(sHalfW * 0.94, s.depthM, 0.016, s.protrusionM);
    baseUnder.translate(0, groundClearanceM + 0.006, frontZ + 0.056);
    ctx.trimParts.push(baseUnder);

    const beam = makeSubdividedBox(sHalfW * 1.14, 0.013, 0.034, 12, 1);
    ctx.curveFrontGeometry(beam, fNose.halfW, fNose.cornerPullZ * 0.94);
    beam.translate(0, fNose.sillY + 0.025, frontZ - 0.008);
    if (ctx.category === 'Luxury' || s.style === 'luxury_satin_blade') {
      ctx.targetBrushedAlum.push(beam);
    } else {
      ctx.chromeParts.push(beam);
    }
    return;
  }

  if (s.style === 'luxury_valance_trim') {
    const baseValance = buildCurvedSplitterGeo(sHalfW * 0.96, s.depthM, 0.020, s.protrusionM * 0.92);
    baseValance.translate(0, groundClearanceM + 0.006, frontZ + 0.058);
    routePartByFinish(ctx, s.finish === 'body' ? 'dark_chrome' : s.finish, baseValance);

    const trimStrip = makeSubdividedBox(sHalfW * 1.08, 0.010, 0.028, 12, 1);
    ctx.curveFrontGeometry(trimStrip, fNose.halfW, fNose.cornerPullZ * 0.94);
    trimStrip.translate(0, fNose.sillY + 0.024, frontZ - 0.006);
    ctx.targetBrushedAlum.push(trimStrip);
    return;
  }

  const isHighTier = profile.performanceTier === 'track' || profile.performanceTier === 'hyper';
  const lipFinish: FrontTrimFinish = s.finish === 'body' ? 'dark_chrome' : s.finish;
  const scaledProtrusion = s.protrusionM * (1.04 + powerFactor * 0.18);
  const baseLip = buildCurvedSplitterGeo(sHalfW, s.depthM, 0.024, scaledProtrusion);
  baseLip.translate(0, groundClearanceM + 0.005, frontZ + 0.060);
  routePartByFinish(ctx, lipFinish, baseLip);

  if (s.style === 'forged_endplate_wing' || s.style === 'catamaran_canoe_wing') {
    const endH = s.style === 'catamaran_canoe_wing' ? 0.088 : 0.070;
    for (const side of [-1, 1]) {
      const fin = buildAeroEndplateGeo(endH, 0.19, 0.016);
      fin.translate(side * (sHalfW * 0.97), groundClearanceM + 0.034, frontZ + 0.138);
      ctx.targetForgedCarbon.push(fin);
    }
  } else if (s.style === 'super_gt_winglet_blade') {
    for (const side of [-1, 1]) {
      const winglet = buildAeroEndplateGeo(0.056, 0.15, 0.014);
      winglet.translate(side * (sHalfW * 0.95), groundClearanceM + 0.028, frontZ + 0.128);
      ctx.targetForgedCarbon.push(winglet);
    }
  } else if (s.style === 'jdm_lip_winglets') {
    for (const side of [-1, 1]) {
      const spat = new THREE.BoxGeometry(0.022, 0.034, 0.14);
      spat.translate(side * (sHalfW * 0.94), groundClearanceM + 0.020, frontZ + 0.085);
      ctx.targetForgedCarbon.push(spat);
    }
  } else if (s.style === 'twin_keel_fang_lip') {
    for (const side of [-1, 1]) {
      const fang = new THREE.BoxGeometry(0.026, 0.038, 0.095);
      fang.translate(side * (sHalfW * 0.34), groundClearanceM + 0.024, frontZ - 0.016);
      ctx.targetForgedCarbon.push(fang);
    }
  } else if (s.style === 'triple_strake_diffuser') {
    for (const sx of [-sHalfW * 0.42, 0, sHalfW * 0.42]) {
      const strake = new THREE.BoxGeometry(0.016, 0.042, 0.11);
      strake.translate(sx, groundClearanceM + 0.022, frontZ - 0.012);
      ctx.targetForgedCarbon.push(strake);
    }
  } else if (s.style === 'arrow_v_plow') {
    const vPlow = new THREE.Shape();
    vPlow.moveTo(-sHalfW * 0.56, 0.04);
    vPlow.lineTo(0, -scaledProtrusion * 1.32);
    vPlow.lineTo(sHalfW * 0.56, 0.04);
    vPlow.lineTo(sHalfW * 0.36, 0.08);
    vPlow.lineTo(0, -scaledProtrusion * 0.86);
    vPlow.lineTo(-sHalfW * 0.36, 0.08);
    vPlow.closePath();
    const plowGeo = extrudePlanProfile(vPlow, 0.022, 0.003, 6);
    plowGeo.translate(0, groundClearanceM + 0.008, frontZ + 0.012);
    ctx.targetForgedCarbon.push(plowGeo);
  } else if (s.style === 'stepped_gt_blade') {
    const upperBlade = buildCurvedLightBarGeo(sHalfW * 0.86, 0.016, 0.058);
    upperBlade.translate(0, groundClearanceM + 0.028, frontZ + 0.012);
    ctx.targetForgedCarbon.push(upperBlade);
  }

  // Track & hyper splitter support struts bridging splitter plane to lower bumper lip
  if (
    isHighTier &&
    profile.powertrain !== 'electric' &&
    profile.powertrain !== 'diesel' &&
    s.style !== 'minimal_aero_lip'
  ) {
    for (const side of [-1, 1]) {
      const strut = new THREE.BoxGeometry(0.010, 0.036, 0.012);
      strut.rotateX(0.28);
      strut.translate(side * (sHalfW * 0.28), groundClearanceM + 0.026, frontZ - 0.018);
      ctx.targetBrushedAlum.push(strut);
    }
  }
}
