import * as THREE from 'three';
import {
  buildAeroEndplateGeo,
  buildCurvedLightBarGeo,
  buildSwanNeckPylonGeo,
  buildTriBarClawGeo,
  buildWingAirfoilGeo,
  extrudePlanProfile,
  extrudeSideProfile,
} from './carSculpting';
import type {WingStyle} from './carSculpting';
import type {RearDesignProfile, RearTrimFinish} from './rearDesignProfiles';
import type {BodyStationSample} from './frontSculpting';

export interface RearAssemblyContext {
  rearZ: number;
  rearAxleZ: number;
  groundClearanceM: number;
  heightM: number;
  widthM: number;
  isLuxury: boolean;
  isSuv: boolean;
  isMid: boolean;
  isHatch: boolean;
  isCoupe: boolean;
  wingStyle: WingStyle;
  rearLipSt: BodyStationSample;
  tailTipSt: BodyStationSample;
  wingDeckSt: BodyStationSample;
  tlY: number;
  bodyParts: THREE.BufferGeometry[];
  trimParts: THREE.BufferGeometry[];
  chromeParts: THREE.BufferGeometry[];
  targetForgedCarbon: THREE.BufferGeometry[];
  targetBrushedAlum: THREE.BufferGeometry[];
  tailParts: THREE.BufferGeometry[];
  sampleBodyStation: (targetZ: number) => BodyStationSample;
}

function routeRearByFinish(
  ctx: RearAssemblyContext,
  finish: RearTrimFinish,
  geo: THREE.BufferGeometry
): void {
  switch (finish) {
    case 'carbon':
      ctx.targetForgedCarbon.push(geo);
      break;
    case 'brushed_alum':
      ctx.targetBrushedAlum.push(geo);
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

/**
 * 1. Rear Diffuser, Honeycomb Tuner Apron, Luxury Smooth Valance, & Deck Louvers.
 */
export function buildRearDiffuserAndBumper(
  ctx: RearAssemblyContext,
  profile: RearDesignProfile
): void {
  const {rearZ, groundClearanceM, rearLipSt} = ctx;
  const d = profile.diffuser;
  const diffW = rearLipSt.halfW * d.widthRatio;
  const baseTrayY = groundClearanceM + d.heightM * 0.48;

  if (profile.category === 'Luxury') {
    // Calm, smooth sculpted rear valance (no aggressive track fins or honeycomb mesh)
    const valanceShape = new THREE.Shape();
    valanceShape.moveTo(-diffW * 0.5, -0.09);
    valanceShape.lineTo(diffW * 0.5, -0.09);
    valanceShape.lineTo(diffW * 0.47, 0.09);
    valanceShape.lineTo(-diffW * 0.47, 0.09);
    valanceShape.closePath();
    const valance = extrudePlanProfile(valanceShape, d.heightM, 0.006, 8);
    valance.translate(0, groundClearanceM + d.heightM * 0.50, rearZ - 0.078);
    ctx.trimParts.push(valance);

    // Subtle satin brushed-alloy or dark anodized horizon trim accent bar along upper valance edge
    const accentW = diffW * (d.style === 'luxury_clean_enclosed_apron' ? 0.84 : 0.78);
    const valanceLine = buildCurvedLightBarGeo(accentW * 0.5, 0.011, 0.032);
    valanceLine.rotateY(Math.PI);
    valanceLine.translate(0, groundClearanceM + d.heightM + 0.008, rearZ - 0.012);
    routeRearByFinish(ctx, d.finish === 'carbon' ? 'carbon' : 'brushed_alum', valanceLine);

    if (d.style === 'luxury_satin_diffuser_trim') {
      for (const side of [-1, 1]) {
        const strake = new THREE.BoxGeometry(0.014, d.heightM * 0.65, 0.14);
        strake.translate(side * (diffW * 0.18), groundClearanceM + d.heightM * 0.36, rearZ - 0.062);
        ctx.targetBrushedAlum.push(strake);
      }
    }
    return;
  }

  // Hypercar, Supercar, or JDM sculpted lower diffuser tray
  const trayDepth = profile.category === 'Hypercar' ? 0.14 : 0.115;
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-diffW * 0.5, -trayDepth);
  diffuserShape.lineTo(diffW * 0.5, -trayDepth);
  diffuserShape.lineTo(diffW * 0.46, trayDepth * 0.92);
  diffuserShape.lineTo(-diffW * 0.46, trayDepth * 0.92);
  diffuserShape.closePath();
  const diffuser = extrudePlanProfile(diffuserShape, d.heightM, 0.007, 8);
  diffuser.translate(0, baseTrayY, rearZ - 0.072);
  routeRearByFinish(ctx, d.finish, diffuser);

  // JDM recessed honeycomb mesh diffuser infill + tuner corner spats
  if (d.hasHoneycombMesh) {
    const meshW = diffW * 0.74;
    const meshH = d.heightM * 0.68;
    const meshY = groundClearanceM + d.heightM * 0.56;
    const backing = new THREE.BoxGeometry(meshW, meshH, 0.022);
    backing.translate(0, meshY, rearZ - 0.030);
    ctx.trimParts.push(backing);

    const cols = 4;
    for (let c = 0; c < cols; c++) {
      const cx = -meshW * 0.36 + (c / (cols - 1)) * (meshW * 0.72);
      for (const tilt of [-0.46, 0.46]) {
        const rib = new THREE.BoxGeometry(0.011, meshH * 1.05, 0.018);
        rib.rotateZ(tilt);
        rib.translate(cx, meshY, rearZ - 0.017);
        routeRearByFinish(ctx, d.finish === 'carbon' ? 'carbon' : 'dark_chrome', rib);
      }
    }

    // Rear bumper tuner corner spats / aero aprons
    if (d.style === 'jdm_honeycomb_spats_diffuser' || d.style === 'jdm_honeycomb_rally_apron') {
      for (const side of [-1, 1]) {
        const spat = new THREE.BoxGeometry(0.14, 0.024, 0.12);
        spat.rotateY(side * 0.22);
        spat.translate(side * (rearLipSt.halfW * 0.84), groundClearanceM + 0.044, rearZ - 0.074);
        routeRearByFinish(ctx, d.finish, spat);
      }
    }
  }

  // Vertical Venturi / Diffuser Strake Fins
  const finCount = Math.max(2, d.finCount);
  const finSpanRatio = profile.category === 'Hypercar' ? 0.76 : 0.66;
  const finHeight = profile.category === 'Hypercar' ? d.heightM * 0.92 : d.heightM * 0.78;
  const finLen = profile.category === 'Hypercar' ? 0.27 : 0.21;
  for (let fi = 0; fi < finCount; fi++) {
    const fx = -diffW * (finSpanRatio * 0.5) + (fi / (finCount - 1)) * (diffW * finSpanRatio);
    const fin = buildAeroEndplateGeo(finHeight, finLen, profile.category === 'Hypercar' ? 0.020 : 0.016);
    fin.translate(fx, groundClearanceM + finHeight * 0.52, rearZ - 0.048);
    routeRearByFinish(ctx, d.finish, fin);
  }

  // Hypercar extreme rear aerodynamics: carbon corner aero exit blades & central F1/rain brake prism
  if (profile.category === 'Hypercar') {
    for (const side of [-1, 1]) {
      const rearSpat = buildAeroEndplateGeo(0.11, 0.20, 0.018);
      rearSpat.rotateY(side * 0.14);
      rearSpat.translate(side * (rearLipSt.halfW * 0.92), groundClearanceM + 0.088, rearZ - 0.064);
      ctx.targetForgedCarbon.push(rearSpat);

      // Rear wheel-well vertical carbon air-curtain strake beside corner edge
      const exitSlot = new THREE.BoxGeometry(0.036, 0.18, 0.044);
      exitSlot.rotateY(side * 0.18);
      exitSlot.translate(side * (rearLipSt.halfW * 0.87), ctx.tlY - 0.08, rearZ - 0.046);
      ctx.targetForgedCarbon.push(exitSlot);
    }

    if (d.hasCenterRainLight) {
      const housing = new THREE.BoxGeometry(0.056, 0.064, 0.046);
      housing.translate(0, groundClearanceM + 0.095, rearZ - 0.028);
      ctx.targetForgedCarbon.push(housing);

      const prism = new THREE.BoxGeometry(0.032, 0.040, 0.036);
      prism.translate(0, groundClearanceM + 0.095, rearZ - 0.018);
      ctx.tailParts.push(prism);
    }
  }

  // Supercar sculpted curved outer diffuser winglets & deck cooling vents
  if (profile.category === 'Supercar') {
    for (const side of [-1, 1]) {
      const winglet = new THREE.BoxGeometry(0.13, 0.018, 0.14);
      winglet.rotateZ(side * 0.14);
      winglet.translate(side * (diffW * 0.45), groundClearanceM + 0.054, rearZ - 0.056);
      routeRearByFinish(ctx, d.finish, winglet);
    }
  }

  // Rear engine-bay / deck heat extractors (Hypercars + mid-rear Supercars)
  if (d.hasDeckLouvers) {
    if (profile.id === 'rear_veltari_rubino') {
      const centerSpine = new THREE.BoxGeometry(0.036, 0.22, 0.042);
      centerSpine.translate(0, 0.62, rearZ - 0.028);
      ctx.targetForgedCarbon.push(centerSpine);
      for (const side of [-1, 1]) {
        for (let li = 0; li < 2; li++) {
          const louver = new THREE.BoxGeometry(rearLipSt.halfW * 0.54, 0.014, 0.042);
          louver.rotateZ(side * 0.14);
          louver.translate(side * (rearLipSt.halfW * 0.42), 0.58 + li * 0.072, rearZ - 0.030);
          ctx.trimParts.push(louver);
        }
      }
    } else {
      const louverSt = ctx.sampleBodyStation(rearZ - 0.64);
      const count = profile.category === 'Hypercar' ? 4 : 3;
      for (let li = 0; li < count; li++) {
        const lz = rearZ - 0.84 + li * 0.14;
        const louver = new THREE.BoxGeometry(louverSt.halfW * 0.84, 0.015, 0.068);
        louver.rotateX(-0.18);
        louver.translate(0, louverSt.crownY + 0.01, lz);
        if (profile.category === 'Hypercar') {
          ctx.targetForgedCarbon.push(louver);
        } else {
          ctx.trimParts.push(louver);
        }
      }
    }
  }
}

/**
 * 2. Rear Exhaust Outlets (Hypercar huge central/quad, Supercar quad, JDM single/quad, Luxury dual/hidden).
 */
export function buildRearExhaustAssembly(
  ctx: RearAssemblyContext,
  profile: RearDesignProfile
): void {
  const {rearZ, groundClearanceM, rearLipSt, isLuxury} = ctx;
  const ex = profile.exhaust;
  const baseY = groundClearanceM + 0.088 + ex.yLiftM;

  const addPipe = (
    x: number,
    y: number,
    r = ex.tipRadiusM,
    scaleX = 1.0,
    sides = 14,
    yaw = 0,
    pitch = 0,
    zOffset = -0.008
  ) => {
    const outer = new THREE.CylinderGeometry(r, r, 0.135, sides);
    outer.rotateX(Math.PI / 2 + pitch);
    outer.rotateY(yaw);
    outer.scale(scaleX, 1.0, 1.0);
    outer.translate(x, y, rearZ + zOffset);
    if (isLuxury) {
      ctx.targetBrushedAlum.push(outer);
    } else {
      routeRearByFinish(ctx, ex.tipFinish, outer);
    }

    const bore = new THREE.CylinderGeometry(r * 0.76, r * 0.76, 0.145, Math.min(12, sides));
    bore.rotateX(Math.PI / 2 + pitch);
    bore.rotateY(yaw);
    bore.scale(scaleX, 1.0, 1.0);
    bore.translate(x, y, rearZ + zOffset + 0.006);
    ctx.trimParts.push(bore);
  };

  if (ex.isHidden) {
    // Hidden Luxury under-valance turndowns recessed well forward of rear bumper face
    for (const side of [-1, 1]) {
      const hiddenPipe = new THREE.CylinderGeometry(0.030, 0.030, 0.10, 8);
      hiddenPipe.rotateX(Math.PI / 2 - 0.25);
      hiddenPipe.translate(side * (rearLipSt.halfW * 0.50), groundClearanceM + 0.045, rearZ - 0.115);
      ctx.trimParts.push(hiddenPipe);
    }
    return;
  }

  switch (ex.style) {
    // --- HYPERCARS ---
    case 'hyper_central_quad_cluster': {
      const bezel = new THREE.TorusGeometry(0.148, 0.016, 8, 20);
      bezel.translate(0, baseY, rearZ - 0.022);
      ctx.targetForgedCarbon.push(bezel);
      for (const [px, py] of [
        [-0.064, 0.056],
        [0.064, 0.056],
        [-0.064, -0.052],
        [0.064, -0.052],
      ]) {
        addPipe(px, baseY + py, ex.tipRadiusM, 1.0, 12);
      }
      break;
    }
    case 'hyper_central_hex_cannons': {
      const shroud = new THREE.BoxGeometry(0.38, 0.135, 0.062);
      shroud.translate(0, baseY, rearZ - 0.028);
      ctx.targetForgedCarbon.push(shroud);
      addPipe(-0.090, baseY, ex.tipRadiusM, 1.24, 6);
      addPipe(0.090, baseY, ex.tipRadiusM, 1.24, 6);
      break;
    }
    case 'hyper_central_megaphone': {
      const shroud = new THREE.BoxGeometry(0.34, 0.138, 0.064);
      shroud.translate(0, baseY, rearZ - 0.028);
      ctx.targetForgedCarbon.push(shroud);
      addPipe(0, baseY, ex.tipRadiusM, 1.85, 16);
      break;
    }
    case 'hyper_highmount_quad_pods': {
      const centerFin = new THREE.BoxGeometry(0.032, 0.15, 0.095);
      centerFin.translate(0, baseY, rearZ - 0.030);
      ctx.targetForgedCarbon.push(centerFin);
      for (const side of [-1, 1]) {
        const pod = new THREE.BoxGeometry(0.24, 0.092, 0.068);
        pod.translate(side * 0.20, baseY, rearZ - 0.026);
        ctx.targetForgedCarbon.push(pod);
        addPipe(side * 0.14, baseY, ex.tipRadiusM, 1.05, 12);
        addPipe(side * 0.255, baseY, ex.tipRadiusM * 0.94, 1.05, 12);
      }
      break;
    }
    case 'hyper_wide_quad_titanium': {
      for (const side of [-1, 1]) {
        const pod = new THREE.BoxGeometry(0.26, 0.092, 0.066);
        pod.translate(side * (rearLipSt.halfW * 0.56), baseY, rearZ - 0.024);
        ctx.targetForgedCarbon.push(pod);
        addPipe(side * (rearLipSt.halfW * 0.49), baseY, ex.tipRadiusM, 1.06, 12);
        addPipe(side * (rearLipSt.halfW * 0.63), baseY, ex.tipRadiusM, 1.06, 12);
      }
      break;
    }

    // --- SUPERCARS (Quad exhausts) ---
    case 'super_center_quad_cluster': {
      for (const px of [-0.156, -0.052, 0.052, 0.156]) {
        addPipe(px, baseY, ex.tipRadiusM, 1.0, 12);
      }
      break;
    }
    case 'super_trapezoid_quad_pods': {
      for (const side of [-1, 1]) {
        const pod = new THREE.BoxGeometry(0.21, 0.082, 0.066);
        pod.translate(side * (rearLipSt.halfW * 0.48), baseY, rearZ - 0.022);
        ctx.targetForgedCarbon.push(pod);
        addPipe(side * (rearLipSt.halfW * 0.43), baseY, ex.tipRadiusM, 1.08, 6);
        addPipe(side * (rearLipSt.halfW * 0.53), baseY, ex.tipRadiusM, 1.08, 6);
      }
      break;
    }
    case 'super_staggered_quad_tips': {
      for (const side of [-1, 1]) {
        addPipe(side * (rearLipSt.halfW * 0.46), baseY + 0.012, ex.tipRadiusM, 1.0, 12);
        addPipe(side * (rearLipSt.halfW * 0.58), baseY - 0.010, ex.tipRadiusM, 1.0, 12);
      }
      break;
    }
    case 'super_outboard_quad_round': {
      for (const px of [
        -rearLipSt.halfW * 0.60,
        -rearLipSt.halfW * 0.48,
        rearLipSt.halfW * 0.48,
        rearLipSt.halfW * 0.60,
      ]) {
        addPipe(px, baseY, ex.tipRadiusM, 1.0, 12);
      }
      break;
    }

    // --- JDM (Large single cannon or quad tuner tips) ---
    case 'jdm_single_ti_cannon': {
      const cx = ex.isCentral ? 0 : rearLipSt.halfW * 0.52;
      addPipe(cx, baseY, ex.tipRadiusM, 1.0, 14);
      break;
    }
    case 'jdm_angled_single_cannon': {
      const cx = rearLipSt.halfW * 0.52;
      addPipe(cx, baseY + 0.008, ex.tipRadiusM, 1.0, 14, 0.16, 0.08, -0.004);
      break;
    }
    case 'jdm_quad_burnt_cannons':
    case 'jdm_quad_tuner_tips': {
      for (const px of [
        -rearLipSt.halfW * 0.62,
        -rearLipSt.halfW * 0.49,
        rearLipSt.halfW * 0.49,
        rearLipSt.halfW * 0.62,
      ]) {
        addPipe(px, baseY, ex.tipRadiusM, 1.0, 12);
      }
      break;
    }

    // --- LUXURY (Dual satin integrated outlets, zero chrome, zero quad) ---
    case 'luxury_dual_trapezoid_integrated': {
      for (const side of [-1, 1]) {
        const px = side * (rearLipSt.halfW * 0.58);
        addPipe(px, baseY, ex.tipRadiusM, 1.65, 4, 0, 0, -0.014);
      }
      break;
    }
    case 'luxury_dual_satin_ovals':
    default: {
      for (const side of [-1, 1]) {
        const px = side * (rearLipSt.halfW * 0.56);
        addPipe(px, baseY, ex.tipRadiusM, 1.50, 12, 0, 0, -0.012);
      }
      break;
    }
  }
}

/**
 * 3. Per-Car Bespoke Multi-Element LED Taillights (44 unique tail designs).
 */
export function buildRearTaillightAssembly(
  ctx: RearAssemblyContext,
  profile: RearDesignProfile
): void {
  const {rearZ, rearLipSt, tlY, isSuv, isHatch, isLuxury} = ctx;
  const tl = profile.taillight;
  const tlX = rearLipSt.halfW * 0.65;
  const podW = Math.min(0.35, rearLipSt.halfW * tl.widthRatio);

  if (profile.category === 'Luxury') {
    // Every Luxury vehicle features a refined, slim full-width horizontal LED light bar
    const barHalfW = rearLipSt.halfW * tl.widthRatio;
    const barH = tl.lightBarThicknessM;
    const channel = buildCurvedLightBarGeo(barHalfW + 0.024, barH + 0.016, 0.048);
    channel.rotateY(Math.PI);
    channel.translate(0, tlY + tl.yOffsetM, rearZ + 0.016);
    ctx.trimParts.push(channel);

    const mainBar = buildCurvedLightBarGeo(barHalfW, barH, 0.042);
    mainBar.rotateY(Math.PI);
    mainBar.translate(0, tlY + tl.yOffsetM, rearZ + 0.022);
    ctx.tailParts.push(mainBar);

    // Subtle per-car Luxury light-bar signature accents (chrome-free)
    for (const side of [-1, 1]) {
      const endX = side * (barHalfW * 0.86);
      switch (tl.style) {
        case 'lumiere_floating_horizon_bar': {
          const fin = new THREE.BoxGeometry(0.11, 0.014, 0.028);
          fin.rotateY(side * 0.20);
          fin.translate(endX, tlY + tl.yOffsetM - 0.014, rearZ - 0.018);
          ctx.targetBrushedAlum.push(fin);
          break;
        }
        case 'palladian_monolith_silk_bar': {
          const satinLine = new THREE.BoxGeometry(0.24, 0.008, 0.026);
          satinLine.rotateY(side * 0.16);
          satinLine.translate(endX, tlY + tl.yOffsetM - 0.014, rearZ - 0.018);
          ctx.targetBrushedAlum.push(satinLine);
          break;
        }
        case 'nocturne_smoked_stealth_bar': {
          const tick = new THREE.BoxGeometry(0.054, 0.009, 0.028);
          tick.rotateY(side * 0.18);
          tick.translate(endX, tlY + tl.yOffsetM + 0.016, rearZ - 0.018);
          ctx.tailParts.push(tick);
          break;
        }
        case 'bastion_fortress_pillar_bar': {
          const vert = new THREE.BoxGeometry(0.018, 0.068, 0.032);
          vert.rotateY(side * 0.14);
          vert.translate(side * (rearLipSt.halfW * 0.78), tlY + tl.yOffsetM, rearZ - 0.018);
          ctx.tailParts.push(vert);
          break;
        }
        case 'archon_arch_jewel_bar': {
          if (side === 1) {
            const brow = buildCurvedLightBarGeo(barHalfW * 0.86, 0.007, 0.038);
            brow.rotateY(Math.PI);
            brow.translate(0, tlY + tl.yOffsetM + 0.014, rearZ + 0.020);
            ctx.targetBrushedAlum.push(brow);
          }
          break;
        }
        case 'colossus_suv_horizon_bar': {
          const lowerThread = new THREE.BoxGeometry(0.22, 0.009, 0.028);
          lowerThread.rotateY(side * 0.14);
          lowerThread.translate(endX, tlY + tl.yOffsetM - 0.016, rearZ - 0.018);
          ctx.tailParts.push(lowerThread);
          break;
        }
        case 'belgravia_coach_oval_bar': {
          const oval = new THREE.TorusGeometry(0.032, 0.008, 6, 14);
          oval.scale(1.6, 0.65, 1.0);
          oval.rotateY(side * 0.18);
          oval.translate(endX, tlY + tl.yOffsetM, rearZ - 0.016);
          ctx.tailParts.push(oval);
          break;
        }
        case 'savile_estate_stepped_bar': {
          for (const step of [0, 1]) {
            const cube = new THREE.BoxGeometry(0.044, 0.012, 0.028);
            cube.rotateY(side * 0.16);
            cube.translate(endX - side * step * 0.056, tlY + tl.yOffsetM - 0.016, rearZ - 0.018);
            ctx.tailParts.push(cube);
          }
          break;
        }
        case 'henley_coupe_twin_thread': {
          const thread = new THREE.BoxGeometry(0.26, 0.007, 0.028);
          thread.rotateY(side * 0.18);
          thread.translate(endX, tlY + tl.yOffsetM - 0.013, rearZ - 0.018);
          ctx.tailParts.push(thread);
          break;
        }
        case 'cambria_feather_wing_bar': {
          for (let ti = 0; ti < 3; ti++) {
            const feather = new THREE.BoxGeometry(0.012, 0.020, 0.028);
            feather.rotateZ(side * 0.25);
            feather.translate(endX - side * ti * 0.032, tlY + tl.yOffsetM - 0.015, rearZ - 0.018);
            ctx.tailParts.push(feather);
          }
          break;
        }
        case 'lario_flush_silk_ribbon': {
          const satinTrim = new THREE.BoxGeometry(0.16, 0.007, 0.026);
          satinTrim.rotateY(side * 0.18);
          satinTrim.translate(endX, tlY + tl.yOffsetM + 0.013, rearZ - 0.018);
          ctx.targetBrushedAlum.push(satinTrim);
          break;
        }
        case 'brenner_saloon_crystal_bar': {
          if (side === 1) {
            const notch = new THREE.BoxGeometry(0.048, 0.016, 0.032);
            notch.translate(0, tlY + tl.yOffsetM, rearZ - 0.016);
            ctx.trimParts.push(notch);
          }
          const jewel = new THREE.BoxGeometry(0.14, 0.009, 0.028);
          jewel.rotateY(side * 0.18);
          jewel.translate(endX, tlY + tl.yOffsetM - 0.015, rearZ - 0.018);
          ctx.tailParts.push(jewel);
          break;
        }
        case 'greif_fastback_razor_bar': {
          const bracket = new THREE.BoxGeometry(0.020, 0.038, 0.030);
          bracket.rotateY(side * 0.18);
          bracket.translate(side * (barHalfW * 0.96), tlY + tl.yOffsetM, rearZ - 0.018);
          ctx.targetBrushedAlum.push(bracket);
          break;
        }
        case 'akira_zen_horizon_bar':
        default: {
          const line = new THREE.BoxGeometry(0.18, 0.006, 0.026);
          line.rotateY(side * 0.18);
          line.translate(endX, tlY + tl.yOffsetM + 0.013, rearZ - 0.018);
          ctx.tailParts.push(line);
          break;
        }
      }
    }

    // Subtle Luxury trunk bezel/accent strip below rear window on flagship saloons
    if (isSuv || profile.stance.style === 'luxury_poised_saloon') {
      const rearSatinLine = buildCurvedLightBarGeo(rearLipSt.halfW * 0.56, 0.009, 0.036);
      rearSatinLine.rotateY(Math.PI);
      rearSatinLine.translate(0, tlY + tl.yOffsetM + 0.022, rearZ + 0.010);
      ctx.targetBrushedAlum.push(rearSatinLine);
    }
    return;
  }

  // Hypercar, Supercar & JDM per-car tail assemblies
  for (const side of [-1, 1]) {
    const yaw = side * 0.20;
    const baseTailY = tlY + tl.yOffsetM;

    switch (tl.style) {
      // --- HYPERCARS (Sharp razor LED taillights in exposed carbon surrounds) ---
      case 'solen_stacked_prism_slots': {
        const pod = new THREE.BoxGeometry(0.24, 0.056, 0.050);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.032);
        ctx.targetForgedCarbon.push(pod);
        for (const dy of [-0.013, 0.013]) {
          const slit = new THREE.BoxGeometry(0.20, 0.009, 0.036);
          slit.rotateY(yaw);
          slit.translate(side * tlX, baseTailY + dy, rearZ - 0.016);
          ctx.tailParts.push(slit);
        }
        break;
      }
      case 'skagen_triple_blade_fins': {
        const pod = new THREE.BoxGeometry(0.24, 0.064, 0.048);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.032);
        ctx.targetForgedCarbon.push(pod);
        for (let b = -1; b <= 1; b++) {
          const blade = new THREE.BoxGeometry(0.18 - Math.abs(b) * 0.025, 0.008, 0.036);
          blade.rotateY(yaw);
          blade.translate(side * (tlX - b * 0.012), baseTailY + b * 0.017, rearZ - 0.016);
          ctx.tailParts.push(blade);
        }
        break;
      }
      case 'couronne_floating_horizon_blades': {
        const vent = new THREE.BoxGeometry(0.30, 0.068, 0.052);
        vent.rotateY(yaw);
        vent.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(vent);
        const upper = new THREE.BoxGeometry(0.28, 0.011, 0.036);
        upper.rotateY(yaw);
        upper.translate(side * tlX, baseTailY + 0.014, rearZ - 0.016);
        ctx.tailParts.push(upper);
        const lower = new THREE.BoxGeometry(0.20, 0.009, 0.036);
        lower.rotateY(yaw);
        lower.translate(side * (tlX + 0.03), baseTailY - 0.012, rearZ - 0.016);
        ctx.tailParts.push(lower);
        break;
      }
      case 'breva_chevron_claw_tails': {
        const surround = new THREE.BoxGeometry(0.24, 0.072, 0.048);
        surround.rotateY(yaw);
        surround.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(surround);
        const claw = buildTriBarClawGeo(0.145, 0.034);
        if (side < 0) claw.rotateY(Math.PI);
        claw.rotateY(yaw);
        claw.translate(side * tlX, baseTailY, rearZ - 0.018);
        ctx.tailParts.push(claw);
        break;
      }
      case 'stratum_curved_laser_ribbon': {
        const channel = new THREE.BoxGeometry(0.28, 0.042, 0.046);
        channel.rotateZ(side * -0.18);
        channel.rotateY(side * 0.24);
        channel.translate(side * (rearLipSt.halfW * 0.66), baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(channel);
        const ribbon = buildCurvedLightBarGeo(0.20, 0.012, 0.036);
        ribbon.rotateZ(side * -0.20);
        ribbon.rotateY(side * 0.26);
        ribbon.translate(side * (rearLipSt.halfW * 0.66), baseTailY, rearZ - 0.024);
        ctx.tailParts.push(ribbon);
        break;
      }
      case 'kalmar_crosshair_hex_slit': {
        const hexPod = new THREE.BoxGeometry(0.26, 0.056, 0.050);
        hexPod.rotateY(yaw);
        hexPod.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(hexPod);
        const horiz = new THREE.BoxGeometry(0.22, 0.010, 0.038);
        horiz.rotateY(yaw);
        horiz.translate(side * tlX, baseTailY, rearZ - 0.016);
        ctx.tailParts.push(horiz);
        const vert = new THREE.BoxGeometry(0.012, 0.044, 0.038);
        vert.rotateY(yaw);
        vert.translate(side * (tlX + 0.06), baseTailY, rearZ - 0.016);
        ctx.tailParts.push(vert);
        break;
      }
      case 'astrale_orbital_ring_blade': {
        const pod = new THREE.BoxGeometry(0.26, 0.058, 0.048);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.032);
        ctx.targetForgedCarbon.push(pod);
        const loop = new THREE.TorusGeometry(0.034, 0.007, 6, 14);
        loop.scale(2.1, 0.52, 1.0);
        loop.rotateY(yaw);
        loop.translate(side * tlX, baseTailY, rearZ - 0.016);
        ctx.tailParts.push(loop);
        break;
      }
      case 'cairn_twin_turret_blades': {
        const pod = new THREE.BoxGeometry(0.24, 0.072, 0.050);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(pod);
        for (const dx of [-0.045, 0.045]) {
          const fang = new THREE.BoxGeometry(0.016, 0.048, 0.038);
          fang.rotateZ(side * 0.26);
          fang.rotateY(yaw);
          fang.translate(side * tlX + dx, baseTailY, rearZ - 0.016);
          ctx.tailParts.push(fang);
        }
        break;
      }
      case 'grat9_swept_aero_visor': {
        const pod = new THREE.BoxGeometry(0.28, 0.052, 0.050);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.032);
        ctx.targetForgedCarbon.push(pod);
        const spear = new THREE.BoxGeometry(0.25, 0.012, 0.038);
        spear.rotateZ(side * 0.08);
        spear.rotateY(yaw);
        spear.translate(side * tlX, baseTailY + 0.008, rearZ - 0.016);
        ctx.tailParts.push(spear);
        break;
      }
      case 'mojave_tri_spear_pods': {
        const pod = new THREE.BoxGeometry(0.26, 0.068, 0.052);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.targetForgedCarbon.push(pod);
        for (let si = -1; si <= 1; si++) {
          const spear = new THREE.BoxGeometry(0.056, 0.013, 0.038);
          spear.rotateZ(side * 0.28);
          spear.rotateY(yaw);
          spear.translate(side * tlX + si * 0.066, baseTailY, rearZ - 0.016);
          ctx.tailParts.push(spear);
        }
        break;
      }

      // --- SUPERCARS (Sleek curved performance LED taillights) ---
      case 'rubino_curved_cowl_bar': {
        const meshPocket = new THREE.BoxGeometry(0.26, 0.060, 0.052);
        meshPocket.rotateY(yaw);
        meshPocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(meshPocket);
        const blade = new THREE.BoxGeometry(0.24, 0.014, 0.038);
        blade.rotateY(yaw);
        blade.translate(side * tlX, baseTailY + 0.012, rearZ - 0.016);
        ctx.tailParts.push(blade);
        break;
      }
      case 'severn_mesh_floating_blade': {
        const vent = new THREE.BoxGeometry(rearLipSt.halfW * 0.42, 0.084, 0.050);
        vent.rotateY(yaw);
        vent.translate(side * tlX, baseTailY - 0.012, rearZ - 0.034);
        ctx.trimParts.push(vent);
        const blade = new THREE.BoxGeometry(0.26, 0.015, 0.040);
        blade.rotateY(yaw);
        blade.translate(side * tlX, baseTailY + 0.024, rearZ - 0.018);
        ctx.tailParts.push(blade);
        break;
      }
      case 'karst_sculpted_quad_slots': {
        const pocket = new THREE.BoxGeometry(0.28, 0.056, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        for (let q = 0; q < 4; q++) {
          const tick = new THREE.BoxGeometry(0.044, 0.013, 0.036);
          tick.rotateY(yaw);
          tick.translate(side * tlX + (q - 1.5) * 0.058, baseTailY + 0.008, rearZ - 0.016);
          ctx.tailParts.push(tick);
        }
        break;
      }
      case 'kamm_kammback_halo_arc': {
        const pocket = new THREE.BoxGeometry(0.26, 0.070, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        const arc = new THREE.TorusGeometry(0.036, 0.008, 6, 14);
        arc.scale(1.65, 0.72, 1.0);
        arc.rotateY(yaw);
        arc.translate(side * tlX, baseTailY, rearZ - 0.016);
        ctx.tailParts.push(arc);
        break;
      }
      case 'raijin_swept_katana_curve': {
        const meshVent = new THREE.BoxGeometry(0.28, 0.088, 0.054);
        meshVent.rotateY(yaw);
        meshVent.translate(side * tlX, baseTailY - 0.048, rearZ - 0.038);
        ctx.trimParts.push(meshVent);
        for (const dy of [-0.010, 0.014]) {
          const bar = new THREE.BoxGeometry(0.26, 0.012, 0.038);
          bar.rotateZ(side * 0.08);
          bar.rotateY(yaw);
          bar.translate(side * tlX, baseTailY + dy, rearZ - 0.018);
          ctx.tailParts.push(bar);
        }
        break;
      }
      case 'saetta_twin_crescent_claws': {
        const pocket = new THREE.BoxGeometry(0.26, 0.068, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        for (const dx of [-0.052, 0.052]) {
          const crescent = new THREE.BoxGeometry(0.082, 0.014, 0.036);
          crescent.rotateZ(side * 0.34);
          crescent.rotateY(yaw);
          crescent.translate(side * tlX + dx, baseTailY, rearZ - 0.016);
          ctx.tailParts.push(crescent);
        }
        break;
      }
      case 'redrock_endurance_ribbon': {
        const pocket = new THREE.BoxGeometry(0.28, 0.058, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        const strip = new THREE.BoxGeometry(0.25, 0.013, 0.038);
        strip.rotateY(yaw);
        strip.translate(side * tlX, baseTailY, rearZ - 0.016);
        ctx.tailParts.push(strip);
        const hook = new THREE.BoxGeometry(0.016, 0.042, 0.038);
        hook.rotateY(yaw);
        hook.translate(side * (tlX + 0.11), baseTailY + 0.012, rearZ - 0.016);
        ctx.tailParts.push(hook);
        break;
      }
      case 'riptide_wave_blade_twin': {
        const pocket = new THREE.BoxGeometry(0.27, 0.064, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        const wave = buildCurvedLightBarGeo(0.13, 0.012, 0.026);
        wave.rotateY(yaw);
        wave.translate(side * tlX, baseTailY + 0.010, rearZ - 0.016);
        ctx.tailParts.push(wave);
        const under = new THREE.BoxGeometry(0.18, 0.010, 0.036);
        under.rotateY(yaw);
        under.translate(side * tlX, baseTailY - 0.014, rearZ - 0.016);
        ctx.tailParts.push(under);
        break;
      }
      case 'sturm_hex_jewel_cluster': {
        const pod = new THREE.BoxGeometry(0.24, 0.070, 0.054);
        pod.rotateY(yaw);
        pod.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pod);
        for (const dx of [-0.056, 0.056]) {
          const hex = new THREE.TorusGeometry(0.028, 0.008, 6, 6);
          hex.rotateY(yaw);
          hex.translate(side * tlX + dx, baseTailY, rearZ - 0.014);
          ctx.tailParts.push(hex);
        }
        break;
      }
      case 'svelto_teardrop_sleek_bar': {
        const pocket = new THREE.BoxGeometry(0.28, 0.056, 0.052);
        pocket.rotateY(yaw);
        pocket.translate(side * tlX, baseTailY, rearZ - 0.034);
        ctx.trimParts.push(pocket);
        const blade = new THREE.BoxGeometry(0.25, 0.015, 0.038);
        blade.rotateZ(side * -0.06);
        blade.rotateY(yaw);
        blade.translate(side * tlX, baseTailY + 0.006, rearZ - 0.016);
        ctx.tailParts.push(blade);
        break;
      }

      // --- JDM (Angular smoked LED taillights) ---
      case 'hakone_retro_slat_bars': {
        const smoked = new THREE.BoxGeometry(podW, 0.088, 0.060);
        smoked.rotateY(yaw);
        smoked.translate(side * tlX, baseTailY, rearZ - 0.042);
        ctx.trimParts.push(smoked);
        for (const dy of [-0.018, 0.018]) {
          const bar = new THREE.BoxGeometry(podW * 0.84, 0.015, 0.038);
          bar.rotateY(yaw);
          bar.translate(side * tlX, baseTailY + dy, rearZ - 0.016);
          ctx.tailParts.push(bar);
        }
        break;
      }
      case 'suisei_quad_round_halos': {
        const cassette = new THREE.BoxGeometry(podW, 0.098, 0.056);
        cassette.rotateY(yaw);
        cassette.translate(side * tlX, baseTailY, rearZ - 0.038);
        ctx.trimParts.push(cassette);
        for (const [dx, rad] of [
          [-side * 0.068, 0.036],
          [side * 0.068, 0.030],
        ] as Array<[number, number]>) {
          const ring = new THREE.TorusGeometry(rad, 0.009, 6, 16);
          ring.rotateY(yaw);
          ring.translate(side * tlX + dx, baseTailY, rearZ - 0.012);
          ctx.tailParts.push(ring);
        }
        break;
      }
      case 'kaze_triple_rotary_bar': {
        const cassette = new THREE.BoxGeometry(podW, 0.082, 0.056);
        cassette.rotateY(yaw);
        cassette.translate(side * tlX, baseTailY, rearZ - 0.038);
        ctx.trimParts.push(cassette);
        for (let seg = -1; seg <= 1; seg++) {
          const block = new THREE.BoxGeometry(podW * 0.25, 0.032, 0.038);
          block.rotateY(yaw);
          block.translate(side * tlX + seg * (podW * 0.29), baseTailY, rearZ - 0.014);
          ctx.tailParts.push(block);
        }
        break;
      }
      case 'hayate_drift_c_claws': {
        const bucket = new THREE.BoxGeometry(podW, 0.088, 0.060);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY, rearZ - 0.042);
        ctx.trimParts.push(bucket);
        for (const dy of [-0.022, 0.022]) {
          const bar = new THREE.BoxGeometry(podW * 0.84, 0.014, 0.038);
          bar.rotateY(yaw);
          bar.translate(side * tlX, baseTailY + dy, rearZ - 0.016);
          ctx.tailParts.push(bar);
        }
        const leg = new THREE.BoxGeometry(0.018, 0.058, 0.038);
        leg.rotateY(yaw);
        leg.translate(side * (tlX + podW * 0.38), baseTailY, rearZ - 0.020);
        ctx.tailParts.push(leg);
        break;
      }
      case 'raiju_awd_twin_rings': {
        const cassette = new THREE.BoxGeometry(0.32, 0.102, 0.054);
        cassette.rotateY(side * 0.18);
        cassette.translate(side * (rearLipSt.halfW * 0.66), baseTailY, rearZ - 0.036);
        ctx.trimParts.push(cassette);
        for (const dx of [-0.074, 0.074]) {
          const ring = new THREE.TorusGeometry(0.035, 0.010, 6, 16);
          ring.rotateY(side * 0.18);
          ring.translate(side * (rearLipSt.halfW * 0.66 + dx), baseTailY, rearZ - 0.012);
          ctx.tailParts.push(ring);
        }
        break;
      }
      case 'arashi_box_rally_brackets': {
        const bucket = new THREE.BoxGeometry(podW, 0.092, 0.060);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY, rearZ - 0.042);
        ctx.trimParts.push(bucket);
        const cTop = new THREE.BoxGeometry(podW * 0.84, 0.016, 0.038);
        cTop.rotateY(yaw);
        cTop.translate(side * tlX, baseTailY + 0.024, rearZ - 0.016);
        ctx.tailParts.push(cTop);
        const cBot = new THREE.BoxGeometry(podW * 0.84, 0.016, 0.038);
        cBot.rotateY(yaw);
        cBot.translate(side * tlX, baseTailY - 0.024, rearZ - 0.016);
        ctx.tailParts.push(cBot);
        const cOuter = new THREE.BoxGeometry(0.020, 0.064, 0.040);
        cOuter.rotateY(yaw);
        cOuter.translate(side * (tlX + podW * 0.38), baseTailY, rearZ - 0.022);
        ctx.tailParts.push(cOuter);
        break;
      }
      case 'rekka_tarmac_stepped_bars': {
        const bucket = new THREE.BoxGeometry(podW, 0.090, 0.060);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY, rearZ - 0.042);
        ctx.trimParts.push(bucket);
        for (let step = 0; step < 3; step++) {
          const blk = new THREE.BoxGeometry(podW * 0.26, 0.024, 0.038);
          blk.rotateY(yaw);
          blk.translate(side * tlX + (step - 1) * (podW * 0.28), baseTailY + (step - 1) * 0.009, rearZ - 0.016);
          ctx.tailParts.push(blk);
        }
        break;
      }
      case 'hibiki_hatch_l_blades': {
        const bucket = new THREE.BoxGeometry(podW, 0.092, 0.060);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY + (isHatch ? 0.01 : 0), rearZ - 0.042);
        ctx.trimParts.push(bucket);
        const top = new THREE.BoxGeometry(podW * 0.86, 0.018, 0.038);
        top.rotateY(yaw);
        top.translate(side * tlX, baseTailY + 0.026, rearZ - 0.016);
        ctx.tailParts.push(top);
        const vert = new THREE.BoxGeometry(0.020, 0.062, 0.038);
        vert.rotateY(yaw);
        vert.translate(side * (tlX + podW * 0.38), baseTailY, rearZ - 0.020);
        ctx.tailParts.push(vert);
        break;
      }
      case 'kurokaze_slash_hatch_pods': {
        const bucket = new THREE.BoxGeometry(podW, 0.094, 0.060);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY + (isHatch ? 0.01 : 0), rearZ - 0.042);
        ctx.trimParts.push(bucket);
        for (let sl = -1; sl <= 1; sl++) {
          const slash = new THREE.BoxGeometry(0.020, 0.056, 0.038);
          slash.rotateZ(side * 0.34);
          slash.rotateY(yaw);
          slash.translate(side * tlX + sl * 0.068, baseTailY, rearZ - 0.016);
          ctx.tailParts.push(slash);
        }
        break;
      }
      case 'sora_mid_twin_bezel_bars':
      default: {
        const bucket = new THREE.BoxGeometry(podW, 0.086, 0.058);
        bucket.rotateY(yaw);
        bucket.translate(side * tlX, baseTailY, rearZ - 0.040);
        ctx.trimParts.push(bucket);
        for (const dy of [-0.015, 0.015]) {
          const bar = new THREE.BoxGeometry(podW * 0.84, 0.014, 0.038);
          bar.rotateY(yaw);
          bar.translate(side * tlX, baseTailY + dy, rearZ - 0.016);
          ctx.tailParts.push(bar);
        }
        break;
      }
    }
  }

  // Optional crisp connecting bridge bar on select Hypercar/Supercar/JDM models (not thick SUV strips)
  if (
    profile.id === 'rear_tauern_grat9' ||
    profile.id === 'rear_veltari_rubino' ||
    profile.id === 'rear_valcaro_saetta' ||
    profile.id === 'rear_shiden_kaze_r2' ||
    profile.id === 'rear_tatsumi_sora_m'
  ) {
    const bridgeW = rearLipSt.halfW * 0.62;
    const chan = buildCurvedLightBarGeo(bridgeW + 0.02, 0.032, 0.048);
    chan.translate(0, tlY + tl.yOffsetM + 0.008, rearZ - 0.050);
    ctx.trimParts.push(chan);
    const bridge = buildCurvedLightBarGeo(bridgeW, 0.013, 0.038);
    bridge.translate(0, tlY + tl.yOffsetM + 0.008, rearZ - 0.038);
    ctx.tailParts.push(bridge);
  }
}

/**
 * 4. Category-Disjoint Rear Wings, Ducktail Spoilers & Subtle Integrated Luxury Deck Lips.
 */
export function buildRearWingAndAeroAssembly(
  ctx: RearAssemblyContext,
  profile: RearDesignProfile
): void {
  const {rearZ, rearLipSt, wingDeckSt, wingStyle, heightM, widthM} = ctx;
  const w = profile.wing;
  const span = rearLipSt.halfW * w.spanRatio;

  if (w.architecture === 'luxury_clean_boot_crease') {
    // Calm integrated body-flush trunk crease on poised Luxury saloons & SUVs
    const crease = buildCurvedLightBarGeo(rearLipSt.halfW * 0.54, 0.012, 0.040);
    crease.rotateY(Math.PI);
    crease.translate(0, wingDeckSt.crownY + 0.006, rearZ - 0.095);
    ctx.bodyParts.push(crease);
    return;
  }

  if (w.architecture === 'luxury_flush_integrated_lip') {
    // Subtle integrated body-color coupe ducktail boot lip
    const lip = buildCurvedLightBarGeo(rearLipSt.halfW * 0.64, 0.024, 0.048);
    lip.rotateX(-0.20);
    lip.translate(0, wingDeckSt.crownY + 0.010, rearZ - 0.115);
    ctx.bodyParts.push(lip);
    return;
  }

  if (w.architecture === 'luxury_lumiere_active_lip') {
    const deckSt = ctx.sampleBodyStation(rearZ - 0.20);
    const activeWingY = deckSt.crownY + 0.040;
    const activeWingZ = rearZ - 0.19;
    const activeSpan = rearLipSt.halfW * 1.50;
    const activePlane = buildWingAirfoilGeo(activeSpan, 0.155, 0.018, 0.048, -0.008);
    activePlane.rotateX(-0.06);
    activePlane.translate(0, activeWingY, activeWingZ);
    ctx.targetForgedCarbon.push(activePlane);

    for (const side of [-1, 1]) {
      const actuator = new THREE.BoxGeometry(0.022, 0.048, 0.056);
      actuator.rotateX(0.18);
      actuator.translate(side * 0.34, activeWingY - 0.024, activeWingZ);
      ctx.trimParts.push(actuator);
    }
    return;
  }

  if (w.architecture === 'jdm_hatch_roof_spoiler' || wingStyle === 'hatch_roof') {
    const roofTailY = heightM + 0.018;
    const roofTailZ = rearZ - 0.44;
    const hatchSpan = widthM * 0.72;
    const mainSpoiler = buildWingAirfoilGeo(hatchSpan, 0.22, 0.024, 0.025, 0.012);
    mainSpoiler.rotateX(-0.14);
    mainSpoiler.translate(0, roofTailY, roofTailZ);
    routeRearByFinish(ctx, w.finish, mainSpoiler);

    const gurneyLip = buildWingAirfoilGeo(hatchSpan * 0.96, 0.11, 0.018, 0.015, 0.015);
    gurneyLip.rotateX(-0.22);
    gurneyLip.translate(0, roofTailY + 0.032, roofTailZ + 0.09);
    ctx.bodyParts.push(gurneyLip);

    for (const side of [-1, 1]) {
      const fin = buildAeroEndplateGeo(0.11, 0.24, 0.016);
      fin.translate(side * (hatchSpan * 0.5), roofTailY + 0.005, roofTailZ + 0.02);
      ctx.bodyParts.push(fin);
    }

    // Subtle mid-hatch JDM ducktail kick strip
    const midLip = buildCurvedLightBarGeo(rearLipSt.halfW * 0.62, 0.022, 0.044);
    midLip.rotateX(-0.18);
    midLip.translate(0, wingDeckSt.crownY + 0.012, rearZ - 0.13);
    ctx.trimParts.push(midLip);
    return;
  }

  if (w.architecture === 'hyper_twin_fin_airbrake') {
    // Nordmark Skagen twin vertical speed-record aero fins + active center split airbrake flap
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.34, 0);
    finShape.lineTo(0.24, 0);
    finShape.lineTo(0.28, 0.26);
    finShape.lineTo(0.06, 0.28);
    finShape.closePath();
    for (const side of [-1, 1]) {
      const fin = extrudeSideProfile(finShape, 0.024, 0.004, 6);
      fin.rotateZ(side * -0.08);
      fin.translate(side * 0.44, wingDeckSt.crownY + 0.01, rearZ - 0.26);
      ctx.bodyParts.push(fin);
    }
    const flap = buildWingAirfoilGeo(0.84, 0.22, 0.024, 0.036, 0.0);
    flap.rotateX(-0.16);
    flap.translate(0, wingDeckSt.crownY + 0.09, rearZ - 0.22);
    ctx.targetForgedCarbon.push(flap);
    return;
  }

  if (
    w.architecture === 'super_sculpted_ducktail' ||
    w.architecture === 'jdm_tuner_ducktail'
  ) {
    const isJdm = w.architecture === 'jdm_tuner_ducktail';
    const lipH = isJdm ? 0.038 : 0.030;
    const lip = buildCurvedLightBarGeo(rearLipSt.halfW * (isJdm ? 0.78 : 0.74), lipH, 0.056);
    lip.rotateX(isJdm ? -0.34 : -0.26);
    lip.translate(0, wingDeckSt.crownY + (isJdm ? 0.018 : 0.014), rearZ - 0.115);
    ctx.bodyParts.push(lip);

    if (isJdm) {
      // Clean tuner Gurney carbon trailing lip edge
      const gurney = buildCurvedLightBarGeo(rearLipSt.halfW * 0.74, 0.012, 0.050);
      gurney.rotateX(-0.38);
      gurney.translate(0, wingDeckSt.crownY + 0.034, rearZ - 0.105);
      ctx.targetForgedCarbon.push(gurney);
    }
    return;
  }

  // Winged architectures: Hypercar large active/endurance/dual-plane, Supercar compact wing, JDM GT drift/rally wing
  const isHyper = profile.category === 'Hypercar';
  const isSuper = profile.category === 'Supercar';
  const isDriftWithLip = w.architecture === 'jdm_gt_drift_with_ducktail';
  const isRallyWithLip = w.architecture === 'jdm_rally_wing_with_lip';

  if (isDriftWithLip || isRallyWithLip) {
    const deckLip = buildCurvedLightBarGeo(rearLipSt.halfW * 0.74, 0.028, 0.052);
    deckLip.rotateX(-0.28);
    deckLip.translate(0, wingDeckSt.crownY + 0.012, rearZ - 0.115);
    ctx.bodyParts.push(deckLip);
  }

  const wingY = isHyper
    ? Math.max(wingDeckSt.crownY + w.heightOffsetM, ctx.isMid ? 1.02 : 1.08)
    : isSuper
      ? Math.max(wingDeckSt.crownY + w.heightOffsetM, 0.96)
      : Math.max(wingDeckSt.crownY + w.heightOffsetM, 1.05);
  const wingZ = rearZ - 0.22;
  const isActive =
    w.architecture === 'hyper_active_twin_actuator' ||
    w.architecture === 'super_compact_active_wing';
  const isDual =
    w.architecture === 'hyper_dual_plane_track' ||
    w.architecture === 'jdm_rally_wing_with_lip' ||
    wingStyle === 'dual_tier';

  const mainPlane = buildWingAirfoilGeo(
    span,
    w.chordM,
    isHyper ? 0.032 : isSuper ? 0.024 : 0.028,
    isActive ? 0.068 : 0.042,
    isActive ? -0.022 : 0.015
  );
  mainPlane.rotateX(isDriftWithLip ? -0.15 : isActive ? -0.11 : -0.13);
  mainPlane.translate(0, wingY, wingZ);
  routeRearByFinish(ctx, isHyper ? 'carbon' : w.finish, mainPlane);

  if (isDual) {
    const upperPlane = buildWingAirfoilGeo(span * 0.94, w.chordM * 0.56, 0.022, 0.035, 0.018);
    upperPlane.rotateX(-0.16);
    upperPlane.translate(0, wingY + 0.082, wingZ + 0.04);
    routeRearByFinish(ctx, isHyper ? 'carbon' : w.finish, upperPlane);
  }

  const pylonHeight = Math.max(0.12, wingY - wingDeckSt.crownY + 0.035);
  for (const side of [-1, 1]) {
    if (!isActive || isHyper) {
      const endplateH = isDual ? 0.20 : isDriftWithLip ? 0.21 : isSuper ? 0.11 : 0.16;
      const endplateLen = isDriftWithLip ? 0.34 : isSuper ? 0.22 : 0.32;
      const endplate = buildAeroEndplateGeo(endplateH, endplateLen, 0.018);
      endplate.translate(side * (span * 0.5), wingY - 0.01, wingZ + 0.03);
      if (isHyper) {
        ctx.targetForgedCarbon.push(endplate);
      } else {
        ctx.bodyParts.push(endplate);
      }
    }

    if (isActive) {
      const actuator = new THREE.BoxGeometry(0.026, pylonHeight, 0.072);
      actuator.rotateX(0.18);
      actuator.translate(side * 0.34, wingY - pylonHeight * 0.5 + 0.01, wingZ - 0.01);
      ctx.targetForgedCarbon.push(actuator);
    } else {
      const pylon = buildSwanNeckPylonGeo(pylonHeight, 0.18, 0.024);
      pylon.translate(side * 0.34, wingY - pylonHeight + 0.02, wingZ - 0.02);
      if (isHyper) {
        ctx.targetForgedCarbon.push(pylon);
      } else {
        ctx.trimParts.push(pylon);
      }
    }
  }
}
