import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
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

test('all 34 showroom vehicles map to valid, 1:1 real-world 3D exterior specs and geometries', () => {
  assert.equal(CAR_ORDER.length, 34);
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
    assert.ok(profile.spotIntensity >= 20 && profile.spotIntensity <= 35);
    assert.ok(profile.beamOpacity >= 0.25 && profile.beamOpacity <= 0.5);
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
    if (car.id === 'bmw_m8') {
      const trimPos = geoSet.trimGeo.getAttribute('position');
      let hasLeftFront = false;
      let hasRightFront = false;
      for (let i = 0; i < trimPos.count; i++) {
        if (trimPos.getZ(i) < -spec.lengthM * 0.5 - 0.01 && trimPos.getY(i) > 0.25) {
          if (trimPos.getX(i) < -0.1) hasLeftFront = true;
          if (trimPos.getX(i) > 0.1) hasRightFront = true;
        }
      }
      assert.ok(hasLeftFront && hasRightFront, 'bmw_m8 must have both left and right kidney grilles on front nose');
    }
    assert.ok(geoSet.bodyGeo.getAttribute('position').count > 20);
    assert.ok(geoSet.glassGeo.getAttribute('position').count > 12);
    assert.ok(geoSet.headlightGeo.getAttribute('position').count > 12);
    assert.ok(geoSet.taillightGeo.getAttribute('position').count > 12);
    assert.ok(wheelGeos.tireGeo.getAttribute('position').count > 20);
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

  assert.equal(getShowroomSpecForCar(CAR_PRESETS.rolls_cullinan).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.rolls_cullinan).archetype, 'luxury_rolls');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.rolls_cullinan).darkChrome, true);
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.maybach_gls600).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.maybach_gls600).archetype, 'luxury_maybach');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.bentley_bentayga).style, 'suv');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.bentley_bentayga).archetype, 'luxury_bentley');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.porsche_panamera).archetype, 'porsche_panamera');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.porsche_panamera).style, 'sedan');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.ferrari).archetype, 'super_daytona');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.lamborghini).archetype, 'hyper_revuelto');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.huracan_sto).archetype, 'super_huracan_sto');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.p1).archetype, 'hyper_p1');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.mclaren).archetype, 'super_750s');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.ford_gt).archetype, 'track_ford_gt');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.amg_gt_black).archetype, 'track_amg_gt');
  assert.equal(getShowroomSpecForCar(CAR_PRESETS.rolls_ghost).darkChrome, true);
  const aureliaSpec = getShowroomSpecForCar(CAR_PRESETS.aurelia_gt);
  assert.equal(aureliaSpec.archetype, 'luxury_aurelia');
  assert.equal(aureliaSpec.wheelStyle, 'forged_concave');
  assert.equal(aureliaSpec.wingStyle, 'active_curved');
  const aureliaShowroom = buildShowroomCarGeometries(aureliaSpec);
  assert.ok(aureliaShowroom.forgedCarbonGeo && aureliaShowroom.forgedCarbonGeo.getAttribute('position').count > 20);
  assert.ok(aureliaShowroom.brushedAluminumGeo && aureliaShowroom.brushedAluminumGeo.getAttribute('position').count > 20);
  aureliaShowroom.geoSet.bodyGeo.computeBoundingBox();
  aureliaShowroom.forgedCarbonGeo?.computeBoundingBox();
  const aureliaFrontZ = -aureliaSpec.lengthM * 0.5;
  assert.ok(
    (aureliaShowroom.geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= aureliaFrontZ + 0.004,
    'aurelia_gt painted frontCap must remain recessed behind frontZ so its forged-carbon grille stays visible'
  );
  const fcPos = aureliaShowroom.forgedCarbonGeo!.getAttribute('position');
  const aureliaTrimPos = aureliaShowroom.geoSet.trimGeo.getAttribute('position');
  let hasAureliaFrontGrille = false;
  let maxAureliaGrilleY = 0;
  for (let i = 0; i < fcPos.count; i++) {
    if (
      fcPos.getZ(i) < aureliaFrontZ - 0.005 &&
      fcPos.getY(i) > aureliaSpec.groundClearanceM + 0.06 &&
      Math.abs(fcPos.getX(i)) < 0.45
    ) {
      hasAureliaFrontGrille = true;
      maxAureliaGrilleY = Math.max(maxAureliaGrilleY, fcPos.getY(i));
    }
  }
  let hasAureliaDarkBacking = false;
  for (let i = 0; i < aureliaTrimPos.count; i++) {
    if (
      aureliaTrimPos.getZ(i) < aureliaFrontZ - 0.005 &&
      aureliaTrimPos.getY(i) > aureliaSpec.groundClearanceM + 0.24 &&
      Math.abs(aureliaTrimPos.getX(i)) < 0.45
    ) {
      hasAureliaDarkBacking = true;
      break;
    }
  }
  assert.ok(hasAureliaFrontGrille, 'aurelia_gt forgedCarbonGeo must include unoccluded front grille blades ahead of frontCap');
  assert.ok(maxAureliaGrilleY > aureliaSpec.groundClearanceM + 0.28, 'aurelia_gt front grille must sit cleanly in the upper nose');
  assert.ok(hasAureliaDarkBacking, 'aurelia_gt trimGeo must expose a dark recessed grille mouth backing');
  Object.values(aureliaShowroom.geoSet).forEach((g) => g.dispose());
  aureliaShowroom.forgedCarbonGeo?.dispose();
  aureliaShowroom.brushedAluminumGeo?.dispose();

  for (const id of ['bugatti', 'gt3rs', 'bmw_m8', 'rolls_phantom', 'aston_db12', 'lexus_lc500'] as const) {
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

  for (const id of ['mclaren', 'ferrari', 'lamborghini'] as const) {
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

  assert.equal(stylesSeen.has('supercar'), true);
  assert.equal(stylesSeen.has('coupe'), true);
  assert.equal(stylesSeen.has('sedan'), true);
  assert.equal(stylesSeen.has('suv'), true);
  assert.ok(wingedCount >= 5);
});

test('ShowroomCarStage builds overhead volumetric spotlight, soft floor shadows, and updates cleanly', () => {
  const stage = new ShowroomCarStage(false);
  stage.applyCar(CAR_PRESETS.aurelia_gt);
  stage.update(0.016);
  stage.applyCar(CAR_PRESETS.pagani);
  stage.update(0.016);
  stage.rotateBy(0.25);
  stage.applyCar(CAR_PRESETS.maybach_s680);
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
