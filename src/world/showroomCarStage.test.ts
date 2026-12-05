import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getCarPaintFinishSpec, SHOWROOM_BACKGROUNDS} from '../sim/carCustomization';
import {
  ShowroomCarStage,
  computeShowroomLightingProfile,
  getShowroomSpecForCar,
} from './ShowroomCarStage';
import {
  buildShowroomCarGeometries,
  buildTrafficCarGeometries,
  buildWheelArchetype,
  computeWheelMountHalfTrack,
  getAxleWheelDimensions,
} from './trafficCars';
import {buildUnderbodyMechanicalParts} from './carSculpting';
import {
  applyCarSurfaceWeatheringShader,
  createCarPaintOrangePeelNormalMap,
  createCarWeatherUniforms,
  resolveCarWeatherSurfaceState,
  updateCarWeatherUniforms,
} from './materials';
import * as THREE from 'three';

test('all 44 showroom vehicles map to valid, 1:1 real-world 3D exterior specs and geometries', () => {
  assert.equal(CAR_ORDER.length, 44);
  const stylesSeen = new Set<string>();
  let wingedCount = 0;

  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const spec = getShowroomSpecForCar(car);
    stylesSeen.add(spec.style);
    if (spec.hasWing) wingedCount++;

    assert.equal(spec.paintHex, car.paintHex);
    assert.equal(spec.lengthM, car.lengthM, `${car.id} lengthM must be 1:1 with CarPreset`);
    assert.equal(spec.widthM, car.widthM, `${car.id} widthM must be 1:1 with CarPreset`);
    assert.equal(spec.heightM, car.heightM, `${car.id} heightM must be 1:1 with CarPreset`);
    assert.ok(spec.lengthM >= 4.30 && spec.lengthM <= 5.85);
    assert.ok(spec.widthM >= 1.84 && spec.widthM <= 2.1);
    assert.ok(
      Math.abs(spec.rearAxleZ - spec.frontAxleZ - car.wheelbaseM) < 1e-3,
      `${car.id} axle separation must equal real wheelbase (${car.wheelbaseM}m)`
    );

    for (const axle of ['front', 'rear'] as const) {
      const wDim = getAxleWheelDimensions(spec, axle);
      const halfTrack = computeWheelMountHalfTrack(spec, axle);
      assert.ok(
        halfTrack + wDim.widthM * 0.45 <= spec.widthM * 0.5 + 0.025,
        `${car.id} ${axle} wheel outer edge must sit flush inside arch lip`
      );
    }

    const profile = computeShowroomLightingProfile(car, spec);
    assert.ok(profile.spotAngleRad >= 0.6 && profile.spotAngleRad <= 0.85);
    assert.ok(profile.spotIntensity >= 8 && profile.spotIntensity <= 9);
    assert.ok(profile.beamOpacity >= 0.11 && profile.beamOpacity <= 0.13);
    assert.ok(profile.shadowScaleX > spec.widthM);
    assert.ok(profile.shadowScaleZ > spec.lengthM);

    const geoSet = buildTrafficCarGeometries(spec);
    const frontDim = getAxleWheelDimensions(spec, 'front');
    const wheelGeos = buildWheelArchetype(frontDim.radiusM, frontDim.widthM, spec.wheelStyle);
    geoSet.bodyGeo.computeBoundingBox();
    geoSet.glassGeo.computeBoundingBox();
    geoSet.headlightGeo.computeBoundingBox();
    geoSet.trimGeo.computeBoundingBox();
    geoSet.chromeGeo.computeBoundingBox();
    const bodyWidth =
      (geoSet.bodyGeo.boundingBox?.max.x ?? 0) - (geoSet.bodyGeo.boundingBox?.min.x ?? 0);
    const glassWidth =
      (geoSet.glassGeo.boundingBox?.max.x ?? 0) - (geoSet.glassGeo.boundingBox?.min.x ?? 0);
    assert.ok(bodyWidth > glassWidth, `${car.id} lower body must flare wider than cabin glass`);
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.z ?? 0) < -spec.lengthM * 0.35,
      `${car.id} headlights must sit on the front nose`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.max.y ?? 99) <= (geoSet.bodyGeo.boundingBox?.max.y ?? 0) + 0.01,
      `${car.id} headlights must not sit above the roof`
    );
    const frontNoseMinZ = Math.min(
      geoSet.trimGeo.boundingBox?.min.z ?? 0,
      geoSet.chromeGeo.boundingBox?.min.z ?? 0
    );
    assert.ok(
      frontNoseMinZ < -spec.lengthM * 0.5 - 0.005,
      `${car.id} front grille/splitter trim must protrude ahead of painted frontCap (-lengthM/2)`
    );
    if (car.id === 'eisenhart_greif') {
      const trimPos = geoSet.trimGeo.getAttribute('position');
      let hasLeftFront = false;
      let hasRightFront = false;
      for (let i = 0; i < trimPos.count; i++) {
        if (trimPos.getZ(i) < -spec.lengthM * 0.5 - 0.01 && trimPos.getY(i) > 0.25) {
          if (trimPos.getX(i) < -0.1) hasLeftFront = true;
          if (trimPos.getX(i) > 0.1) hasRightFront = true;
        }
      }
      assert.ok(hasLeftFront && hasRightFront, 'eisenhart_greif must have symmetrical twin-octa grille frame on front nose');
    }
    assert.ok(geoSet.bodyGeo.getAttribute('position').count > 20);
    assert.ok(geoSet.glassGeo.getAttribute('position').count > 12);
    assert.ok(geoSet.headlightGeo.getAttribute('position').count > 12);
    assert.ok(geoSet.taillightGeo.getAttribute('position').count > 12);
    assert.ok(wheelGeos.tireGeo.getAttribute('position').count > 20);
    const tirePos = wheelGeos.tireGeo.getAttribute('position');
    const sidewallRibX = frontDim.widthM * 0.5 * 0.84;
    let moldedRibVertexCount = 0;
    for (let i = 0; i < tirePos.count; i++) {
      if (Math.abs(Math.abs(tirePos.getX(i)) - sidewallRibX) <= 0.004) {
        moldedRibVertexCount++;
      }
    }
    assert.ok(
      moldedRibVertexCount >= 200,
      `${car.id} tire must include merged molded sidewall bead/rim-guard ribs`
    );
    assert.ok(wheelGeos.rimGeo.getAttribute('position').count > 20);
    assert.ok(wheelGeos.brakeGeo.getAttribute('position').count > 12);
    assert.ok(wheelGeos.caliperGeo.getAttribute('position').count > 12);

    for (const [key, geo] of Object.entries(geoSet)) {
      const pos = geo.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        assert.ok(
          Number.isFinite(pos.getX(i)) &&
            Number.isFinite(pos.getY(i)) &&
            Number.isFinite(pos.getZ(i)),
          `${car.id}.${key} vertex ${i} must be finite`
        );
      }
    }

    geoSet.bodyGeo.dispose();
    geoSet.glassGeo.dispose();
    geoSet.trimGeo.dispose();
    geoSet.chromeGeo.dispose();
    geoSet.headlightGeo.dispose();
    geoSet.taillightGeo.dispose();
    geoSet.leftSignalGeo.dispose();
    geoSet.rightSignalGeo.dispose();
    wheelGeos.tireGeo.dispose();
    wheelGeos.rimGeo.dispose();
    wheelGeos.brakeGeo.dispose();
    wheelGeos.caliperGeo.dispose();
  }

  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_bastion).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_bastion).archetype, 'luxury_margrave');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_bastion).darkChrome, true);
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.eisenhart_colossus).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.eisenhart_colossus).archetype, 'luxury_eisenhart');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_savile).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_savile).archetype, 'luxury_belgravia');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.tauern_brenner).archetype, 'tauern_brenner');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.tauern_brenner).style, 'sedan');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.veltari_rubino).archetype, 'super_rubino');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.valcaro_breva).archetype, 'hyper_breva');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.valcaro_saetta).archetype, 'super_saetta');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.morven_cairn).archetype, 'hyper_cairn');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.morven_severn).archetype, 'super_severn');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.caldera_redrock).archetype, 'track_redrock');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.eisenhart_sturm).archetype, 'track_sturm');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.margrave_nocturne).darkChrome, true);
  const lumiereSpec = getShowroomSpecForCar(CAR_PRESETS.bellerive_lumiere);
  assert.equal(lumiereSpec.archetype, 'luxury_lumiere');
  assert.equal(lumiereSpec.wheelStyle, 'helix_10');
  assert.equal(lumiereSpec.wingStyle, 'active_curved');
  const lumiereShowroom = buildShowroomCarGeometries(lumiereSpec);
  assert.ok(lumiereShowroom.forgedCarbonGeo && lumiereShowroom.forgedCarbonGeo.getAttribute('position').count > 20);
  assert.ok(lumiereShowroom.brushedAluminumGeo && lumiereShowroom.brushedAluminumGeo.getAttribute('position').count > 20);
  lumiereShowroom.geoSet.bodyGeo.computeBoundingBox();
  lumiereShowroom.forgedCarbonGeo?.computeBoundingBox();
  const lumiereFrontZ = -lumiereSpec.lengthM * 0.5;
  assert.ok(
    (lumiereShowroom.geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= lumiereFrontZ + 0.004,
    'bellerive_lumiere painted frontCap must remain recessed behind frontZ so its forged-carbon grille stays visible'
  );
  const fcPos = lumiereShowroom.forgedCarbonGeo!.getAttribute('position');
  const lumiereTrimPos = lumiereShowroom.geoSet.trimGeo.getAttribute('position');
  let hasLumiereFrontGrille = false;
  let maxLumiereGrilleY = 0;
  for (let i = 0; i < fcPos.count; i++) {
    if (
      fcPos.getZ(i) < lumiereFrontZ - 0.005 &&
      fcPos.getY(i) > lumiereSpec.groundClearanceM + 0.06 &&
      Math.abs(fcPos.getX(i)) < 0.45
    ) {
      hasLumiereFrontGrille = true;
      maxLumiereGrilleY = Math.max(maxLumiereGrilleY, fcPos.getY(i));
    }
  }
  let hasLumiereDarkBacking = false;
  for (let i = 0; i < lumiereTrimPos.count; i++) {
    if (
      lumiereTrimPos.getZ(i) < lumiereFrontZ - 0.005 &&
      lumiereTrimPos.getY(i) > lumiereSpec.groundClearanceM + 0.24 &&
      Math.abs(lumiereTrimPos.getX(i)) < 0.45
    ) {
      hasLumiereDarkBacking = true;
      break;
    }
  }
  assert.ok(hasLumiereFrontGrille, 'bellerive_lumiere forgedCarbonGeo must include unoccluded front grille blades ahead of frontCap');
  assert.ok(maxLumiereGrilleY > lumiereSpec.groundClearanceM + 0.28, 'bellerive_lumiere front grille must sit cleanly in the upper nose');
  assert.ok(hasLumiereDarkBacking, 'bellerive_lumiere trimGeo must expose a dark recessed grille mouth backing');
  Object.values(lumiereShowroom.geoSet).forEach((g) => g.dispose());
  lumiereShowroom.forgedCarbonGeo?.dispose();
  lumiereShowroom.brushedAluminumGeo?.dispose();

  for (const id of [
    'bellerive_couronne',
    'tauern_karst6',
    'eisenhart_greif',
    'margrave_palladian',
    'morven_cambria',
    'kurogane_raijin',
  ] as const) {
    const spec = getShowroomSpecForCar(CAR_PRESETS[id]);
    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.bodyGeo.computeBoundingBox();
    geoSet.headlightGeo.computeBoundingBox();
    const noseZ = -spec.lengthM * 0.5;
    assert.ok(
      (geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= noseZ + 0.004,
      `${id} painted bodyGeo must not protrude ahead of front nose plane`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.z ?? 0) < spec.frontAxleZ,
      `${id} headlights must sit forward of front axle`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.y ?? 0) > spec.groundClearanceM + 0.10,
      `${id} headlights must sit cleanly above ground splitter clearance`
    );
    Object.values(geoSet).forEach((g) => g.dispose());
  }

  for (const id of ['morven_severn', 'veltari_rubino', 'valcaro_breva'] as const) {
    const spec = getShowroomSpecForCar(CAR_PRESETS[id]);
    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.headlightGeo.computeBoundingBox();
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.z ?? 0) < spec.frontAxleZ,
      `${id} headlights must sit forward of front axle`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.y ?? 0) > spec.groundClearanceM + 0.10,
      `${id} headlights must sit cleanly above ground splitter clearance`
    );
    Object.values(geoSet).forEach((g) => g.dispose());
  }

  for (const id of CAR_ORDER) {
    const spec = getShowroomSpecForCar(CAR_PRESETS[id]);
    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.bodyGeo.computeBoundingBox();
    const noseZ = -spec.lengthM * 0.5;
    assert.ok(
      (geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= noseZ + 0.004,
      `${id} painted bodyGeo must not protrude ahead of front nose plane`
    );
    const bodyPos = geoSet.bodyGeo.getAttribute('position');
    let frontNoseTopY = 0;
    for (let i = 0; i < bodyPos.count; i++) {
      if (bodyPos.getZ(i) <= noseZ + 0.09) {
        frontNoseTopY = Math.max(frontNoseTopY, bodyPos.getY(i));
      }
    }
    const frontWheelTopY = (spec.frontWheelRadiusM ?? spec.wheelRadiusM) * 2;
    const minNoseToWheelRatio = spec.style === 'supercar' ? 0.87 : 0.90;
    assert.ok(
      frontNoseTopY >= frontWheelTopY * minNoseToWheelRatio,
      `${id} front nose crown (${frontNoseTopY.toFixed(3)}m) must not droop steeply below wheel height (${frontWheelTopY.toFixed(3)}m)`
    );
    Object.values(geoSet).forEach((g) => g.dispose());
  }

  assert.equal(stylesSeen.has('supercar'), true);
  assert.equal(stylesSeen.has('coupe'), true);
  assert.equal(stylesSeen.has('sedan'), true);
  assert.equal(stylesSeen.has('suv'), true);
  assert.equal(stylesSeen.has('hatchback'), true);
  assert.ok(wingedCount >= 12);

  assert.equal(getShowroomSpecForCar(CAR_PRESETS.asagiri_hayate_drift).wingStyle, 'gt_drift');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.asagiri_hayate_drift).wheelStyle, 'drift_dish_5');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.shiden_hibiki_cs).style, 'hatchback');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.shiden_hibiki_cs).wingStyle, 'hatch_roof');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.hoshino_kurokaze_4w).wheelStyle, 'rally_multi_12');
});

test('performance brake rotor drill ports remain open through both friction faces', () => {
  const radius = 0.34;
  const width = 0.30;
  const wheel = buildWheelArchetype(radius, width, 'prism_5');
  const pos = wheel.brakeGeo.getAttribute('position');
  const rimRadius = radius * 0.735;
  const rotorOuterRadius = Math.min(rimRadius * 0.87 * 0.94, radius * 0.59);
  const drillTrackRadius = rotorOuterRadius * 0.72;
  const drillRadius = Math.max(0.0022, rotorOuterRadius * 0.022);
  const faceOffset = width * 0.052;

  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const centerY = Math.sin(angle) * drillTrackRadius;
      const centerZ = (side > 0 ? -1 : 1) * Math.cos(angle) * drillTrackRadius;
      let hasSolidVertexInsidePort = false;

      for (let vertex = 0; vertex < pos.count; vertex++) {
        if (Math.abs(pos.getX(vertex) - side * faceOffset) > 0.0005) continue;
        const dy = pos.getY(vertex) - centerY;
        const dz = pos.getZ(vertex) - centerZ;
        if (Math.hypot(dy, dz) < drillRadius * 0.75) {
          hasSolidVertexInsidePort = true;
          break;
        }
      }

      assert.equal(
        hasSolidVertexInsidePort,
        false,
        `Rotor face ${side} drill port ${i} must be a real opening, not a painted dot`
      );
    }
  }

  wheel.tireGeo.dispose();
  wheel.rimGeo.dispose();
  wheel.brakeGeo.dispose();
  wheel.caliperGeo.dispose();
});

test('ShowroomCarStage builds overhead volumetric spotlight, soft floor shadows, and updates cleanly', () => {
  const stage = new ShowroomCarStage(false);
  stage.applyCar(CAR_PRESETS.bellerive_lumiere);
  stage.update(0.016);
  stage.applyCar(CAR_PRESETS.veltari_solen);
  stage.update(0.016);
  stage.rotateBy(0.25);
  stage.applyCar(CAR_PRESETS.eisenhart_archon);
  stage.update(0.032);

  let spotCount = 0;
  let additiveCount = 0;
  let shadowPlaneCount = 0;
  stage.traverse((obj) => {
    if ('isSpotLight' in obj && (obj as {isSpotLight?: boolean}).isSpotLight) {
      spotCount++;
    }
    if ('isMesh' in obj && (obj as {isMesh?: boolean}).isMesh) {
      const mat = (obj as {material?: {blending?: number; depthWrite?: boolean; transparent?: boolean}}).material;
      if (mat && mat.transparent && mat.depthWrite === false) {
        if (mat.blending === 2) {
          // THREE.AdditiveBlending === 2
          additiveCount++;
        } else {
          shadowPlaneCount++;
        }
      }
    }
  });

  assert.equal(spotCount, 1);
  assert.ok(additiveCount >= 2, 'Expected volumetric cone and floor light pool additive meshes');
  assert.ok(shadowPlaneCount >= 2, 'Expected plinth and car soft floor contact shadow meshes');

  stage.dispose();
});

test('ShowroomCarStage enforces bounded LRU geometry cache when browsing many cars', () => {
  const stage = new ShowroomCarStage(false);
  const internal = stage as unknown as {
    cachedGeos: Map<string, unknown>;
  };

  const sampleIds = CAR_ORDER.slice(0, 10);
  for (const id of sampleIds) {
    stage.applyCar(CAR_PRESETS[id]);
  }

  assert.ok(
    internal.cachedGeos.size <= 4,
    `Expected bounded LRU geometry cache <= 4 entries, got ${internal.cachedGeos.size}`
  );
  // First 6 cars should have been evicted while the most recent 4 remain cached
  for (const evictedId of sampleIds.slice(0, 6)) {
    assert.equal(internal.cachedGeos.has(evictedId), false, `${evictedId} should be evicted`);
  }
  for (const keptId of sampleIds.slice(6)) {
    assert.equal(internal.cachedGeos.has(keptId), true, `${keptId} should remain cached`);
  }

  stage.dispose();
  assert.equal(internal.cachedGeos.size, 0);
});

test('cars include recessed mechanical underbody assemblies and wing-mirror side turn indicators', () => {
  for (const id of ['veltari_solen', 'bellerive_lumiere', 'margrave_palladian', 'tatsumi_suisei_r'] as const) {
    const spec = getShowroomSpecForCar(CAR_PRESETS[id]);
    const under = buildUnderbodyMechanicalParts({
      halfW: spec.widthM * 0.5,
      frontAxleZ: spec.frontAxleZ,
      rearAxleZ: spec.rearAxleZ,
      rearZ: spec.lengthM * 0.5,
      groundClearanceM: spec.groundClearanceM,
      quadExhaust: spec.quadExhaust,
      isMidEngine: spec.style === 'supercar',
      isSuv: spec.style === 'suv',
    });
    assert.ok(under.trimParts.length >= 10, `${id} must build undertray, A-arms, and diff`);
    assert.ok(under.chromeParts.length >= 5, `${id} must build half-shafts and stainless exhaust routing`);
    for (const g of [...under.trimParts, ...under.chromeParts]) {
      g.computeBoundingBox();
      assert.ok((g.boundingBox?.min.y ?? -1) >= spec.groundClearanceM, `${id} underbody must respect ground clearance`);
      assert.ok((g.boundingBox?.min.z ?? -99) >= spec.frontAxleZ - 0.16, `${id} underbody must stay behind nose`);
      assert.ok((g.boundingBox?.max.z ?? 99) < spec.lengthM * 0.5, `${id} underbody must stay tucked ahead of rear bumper`);
      g.dispose();
    }

    const geoSet = buildTrafficCarGeometries(spec);
    const leftPos = geoSet.leftSignalGeo.getAttribute('position');
    const rightPos = geoSet.rightSignalGeo.getAttribute('position');
    let hasLeftMirrorRepeater = false;
    let hasRightMirrorRepeater = false;
    for (let i = 0; i < leftPos.count; i++) {
      if (leftPos.getX(i) < -spec.widthM * 0.45 && Math.abs(leftPos.getZ(i)) < spec.lengthM * 0.35) {
        hasLeftMirrorRepeater = true;
        break;
      }
    }
    for (let i = 0; i < rightPos.count; i++) {
      if (rightPos.getX(i) > spec.widthM * 0.45 && Math.abs(rightPos.getZ(i)) < spec.lengthM * 0.35) {
        hasRightMirrorRepeater = true;
        break;
      }
    }
    assert.ok(hasLeftMirrorRepeater && hasRightMirrorRepeater, `${id} must include left and right wing-mirror repeater signals`);
    Object.values(geoSet).forEach((g) => g.dispose());
  }
});

test('showroom cockpit geometry is separated for dedicated PBR while race-car geometry stays combined', () => {
  const spec = getShowroomSpecForCar(CAR_PRESETS.veltari_solen);
  const showroom = buildShowroomCarGeometries(spec);
  const traffic = buildTrafficCarGeometries(spec);
  assert.ok(showroom.interiorGeo, 'showroom build should expose a separate cockpit/seat mesh');
  assert.ok(
    (showroom.interiorGeo.getAttribute('position')?.count ?? 0) > 100,
    'separated cockpit mesh should retain the detailed seats, dashboard and steering geometry'
  );
  assert.ok(
    (traffic.trimGeo.getAttribute('position')?.count ?? 0) >
      (showroom.geoSet.trimGeo.getAttribute('position')?.count ?? 0),
    'traffic/race geometry should keep its single combined trim mesh'
  );
  showroom.interiorGeo.dispose();
  Object.values(showroom.geoSet).forEach((geo) => geo.dispose());
  showroom.forgedCarbonGeo?.dispose();
  showroom.brushedAluminumGeo?.dispose();
  Object.values(traffic).forEach((geo) => geo.dispose());
});

test('showroom zoom promotes body, tire, rotor and cockpit materials to close-up detail then falls back by tier', () => {
  const stage = new ShowroomCarStage(false);
  stage.applyCar(CAR_PRESETS.veltari_solen);
  const internal = stage as unknown as {
    activeBodyMat: THREE.MeshPhysicalMaterial;
    activeInteriorMat: THREE.MeshPhysicalMaterial;
    activeTireMat: THREE.MeshStandardMaterial;
    activeRotorMat: THREE.MeshStandardMaterial;
    closeDetailTextures: {
      tire: THREE.CanvasTexture | null;
      rotor: THREE.CanvasTexture | null;
    } | null;
  };
  const textureWidth = (texture: THREE.Texture | null | undefined): number | undefined =>
    (texture?.image as {width?: number} | undefined)?.width;
  assert.ok(internal.activeInteriorMat instanceof THREE.MeshPhysicalMaterial);
  assert.equal(textureWidth(internal.activeInteriorMat.map), 256);
  assert.ok(internal.closeDetailTextures, 'high tier should prewarm close-up maps during car preparation');

  stage.setInspectionZoom(0.70);
  assert.equal(textureWidth(internal.activeInteriorMat.map), 512);
  assert.equal(
    textureWidth(internal.activeBodyMat.clearcoatNormalMap),
    512
  );
  if (internal.closeDetailTextures?.tire) {
    assert.equal(textureWidth(internal.activeTireMat.map), 512);
  }
  if (internal.closeDetailTextures?.rotor) {
    assert.equal(textureWidth(internal.activeRotorMat.map), 512);
  }

  stage.setGraphicsProfile('medium');
  assert.equal(textureWidth(internal.activeInteriorMat.map), 256);
  assert.equal(
    textureWidth(internal.activeBodyMat.clearcoatNormalMap),
    256
  );
  stage.setInspectionZoom(1.0);
  assert.equal(textureWidth(internal.activeInteriorMat.map), 256);
  stage.dispose();
});

test('showroom hero paint and glass keep thumbnail-matched environment reflections', () => {
  const car = CAR_PRESETS.veltari_solen;
  const stage = new ShowroomCarStage(false);
  const internal = stage as unknown as {
    activeBodyMat: THREE.Material | null;
  };

  stage.applyCar(car, undefined, {colorHex: 0x1d4ed8, finish: 'metallic'});
  assert.ok(internal.activeBodyMat instanceof THREE.MeshPhysicalMaterial);
  assert.equal(
    internal.activeBodyMat.envMapIntensity,
    getCarPaintFinishSpec('metallic').envMapIntensity,
    'hero-car paint should use the same configured reflection strength as its thumbnail'
  );

  stage.setPaintPreview(car, {colorHex: 0x1d4ed8, finish: 'matte'}, true);
  assert.ok(internal.activeBodyMat instanceof THREE.MeshPhysicalMaterial);
  assert.equal(
    internal.activeBodyMat.envMapIntensity,
    getCarPaintFinishSpec('matte').envMapIntensity,
    'live paint previews should not silently change reflection strength'
  );

  let glassReflectionStrength: number | null = null;
  stage.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const material = obj.material;
    if (
      material instanceof THREE.MeshPhysicalMaterial &&
      material.color.getHex() === 0x060b16
    ) {
      glassReflectionStrength = material.envMapIntensity;
    }
  });
  assert.equal(glassReflectionStrength, 2.05, 'showroom glazing should retain clear studio reflections');
  stage.dispose();
});

test('car orange-peel normal map and procedural weathering/dirt/scratch shaders configure cleanly', () => {
  const normalTex = createCarPaintOrangePeelNormalMap(4);
  assert.equal(normalTex.image.width, 256);
  assert.equal(normalTex.image.height, 256);
  normalTex.dispose();

  const showroom = resolveCarWeatherSurfaceState('clear', 'coastal_highway', true);
  const rain = resolveCarWeatherSurfaceState('rain', 'coastal_highway', false);
  const snow = resolveCarWeatherSurfaceState('snow', 'alpine_snow', false);
  const desert = resolveCarWeatherSurfaceState('clear', 'desert_canyon', false);

  assert.ok(rain.wetness > 0.7 && rain.dirtLevel > showroom.dirtLevel);
  assert.ok(snow.snowFrost > 0.6 && snow.dirtLevel > showroom.dirtLevel);
  assert.ok(desert.dirtLevel > showroom.dirtLevel && desert.dustLevel > 0.5);
  assert.ok(showroom.dirtLevel < 0.1 && showroom.wetness === 0);

  const uniforms = createCarWeatherUniforms();
  updateCarWeatherUniforms(uniforms, rain);
  assert.equal(uniforms.uCarWetness.value, rain.wetness);
  assert.equal(uniforms.uCarDirtLevel.value, rain.dirtLevel);
  assert.equal(uniforms.uCarScratchLevel.value, rain.scratchLevel);

  const bodyMat = applyCarSurfaceWeatheringShader(
    new THREE.MeshPhysicalMaterial({color: 0xffffff, clearcoat: 1}),
    'body',
    uniforms
  );
  const trimMat = applyCarSurfaceWeatheringShader(
    new THREE.MeshStandardMaterial({color: 0x111827}),
    'trim',
    uniforms
  );
  assert.ok(bodyMat.customProgramCacheKey().endsWith('_ccCarWear_body'));
  assert.ok(trimMat.customProgramCacheKey().endsWith('_ccCarWear_trim'));
  bodyMat.dispose();
  trimMat.dispose();
});

test('ShowroomCarStage applies all 16 showroom garage backgrounds cleanly with matched scene atmosphere', () => {
  const stage = new ShowroomCarStage(false);
  stage.applyCar(CAR_PRESETS.veltari_solen);

  const sceneBgs = new Set<number>();
  for (const bgId of SHOWROOM_BACKGROUNDS) {
    stage.setShowroomBackground({id: bgId, customHex: 0x0ea5e9});
    stage.update(0.032);
    const atm = stage.getActiveSceneAtmosphere();
    assert.equal(atm.selection.id, bgId);
    sceneBgs.add(atm.spec.sceneBgHex);
  }
  assert.ok(sceneBgs.size >= 14, 'Expected distinct scene background atmospheres across presets');

  stage.dispose();
});

test('ShowroomCarStage toggles panels without geometry rebuilds, scales graphics tiers, and releases caches when hidden', () => {
  const stage = new ShowroomCarStage(false);
  stage.applyCar(CAR_PRESETS.veltari_solen);

  assert.equal(stage.togglePanel('doors'), true);
  assert.equal(stage.togglePanel('hood'), true);
  assert.deepEqual(stage.getOpenPanelsState(), {doors: true, hood: true, trunk: false});

  // Live paint update must preserve open panel state and update smoothly without rebuilding car
  stage.setPaintPreview(CAR_PRESETS.veltari_solen, {colorHex: 0xef4444, finish: 'satin'});
  stage.update(0.35);
  assert.deepEqual(stage.getOpenPanelsState(), {doors: true, hood: true, trunk: false});

  // Low graphics tier disables spotlight shadows & volumetric beams cleanly
  stage.setGraphicsProfile('low');
  const internal = stage as unknown as {
    studioKeyLight: {castShadow: boolean};
    volumetricConeMesh: {visible: boolean};
    floorPoolMesh: {visible: boolean};
    cachedGeos: Map<string, unknown>;
  };
  assert.equal(internal.studioKeyLight.castShadow, false);
  assert.equal(internal.volumetricConeMesh.visible, false);
  assert.equal(internal.floorPoolMesh.visible, false);

  stage.setGraphicsProfile('high');
  assert.equal(internal.studioKeyLight.castShadow, true);
  assert.equal(internal.volumetricConeMesh.visible, true);

  // Hiding showroom and releasing transient caches frees geometry RAM cleanly
  stage.applyCar(CAR_PRESETS.bellerive_lumiere);
  assert.ok(internal.cachedGeos.size >= 2);
  stage.visible = false;
  stage.releaseTransientCaches();
  assert.equal(internal.cachedGeos.size, 0);

  stage.closeAllPanels();
  assert.deepEqual(stage.getOpenPanelsState(), {doors: false, hood: false, trunk: false});
  stage.dispose();
});



