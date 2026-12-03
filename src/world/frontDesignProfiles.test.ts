import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getCarAcousticSpec} from '../sim/engineAcoustics';
import {getShowroomSpecForCar, computeCarDesignSignature} from './ShowroomCarStage';
import {
  CAR_FRONT_PROFILES,
  TRAFFIC_FRONT_PROFILES,
  getFrontDesignSignature,
  resolveFrontDesignProfile,
} from './frontDesignProfiles';
import {
  TRAFFIC_CAR_FLEET,
  buildShowroomCarGeometries,
  buildTrafficCarGeometries,
} from './trafficCars';

function measureFrontRegionSignature(
  spec: ReturnType<typeof getShowroomSpecForCar>
): string {
  const detailed = buildShowroomCarGeometries(spec);
  const {bodyGeo, trimGeo, chromeGeo, headlightGeo} = detailed.geoSet;
  const cutZ = spec.frontAxleZ;

  const summarizeGeo = (geo: THREE.BufferGeometry | null) => {
    if (!geo) return '0';
    const pos = geo.getAttribute('position');
    let count = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z <= cutZ) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    if (count === 0) return '0';
    return [
      count,
      minX.toFixed(3),
      maxX.toFixed(3),
      minY.toFixed(3),
      maxY.toFixed(3),
      minZ.toFixed(3),
      maxZ.toFixed(3),
    ].join(',');
  };

  const sig = [
    summarizeGeo(bodyGeo),
    summarizeGeo(trimGeo),
    summarizeGeo(chromeGeo),
    summarizeGeo(headlightGeo),
    summarizeGeo(detailed.forgedCarbonGeo),
    summarizeGeo(detailed.brushedAluminumGeo),
  ].join('|');

  Object.values(detailed.geoSet).forEach((g) => g.dispose());
  detailed.forgedCarbonGeo?.dispose();
  detailed.brushedAluminumGeo?.dispose();

  return sig;
}

test('every one of the 44 cars has a unique FrontDesignProfile (grille, headlights, hood, intakes, splitter, face)', () => {
  assert.equal(CAR_ORDER.length, 44);

  const profileIds = new Set<string>();
  const headlightStyles = new Set<string>();
  const grilleStyles = new Set<string>();
  const signatures = new Set<string>();
  const designSigs = new Set<string>();

  for (const carId of CAR_ORDER) {
    const profile = CAR_FRONT_PROFILES[carId];
    assert.ok(profile, `Missing FrontDesignProfile for ${carId}`);

    assert.equal(
      profileIds.has(profile.id),
      false,
      `Duplicate front profile id: ${profile.id}`
    );
    profileIds.add(profile.id);

    assert.equal(
      headlightStyles.has(profile.headlight.style),
      false,
      `Duplicate headlight style ${profile.headlight.style} on ${carId}`
    );
    headlightStyles.add(profile.headlight.style);

    assert.equal(
      grilleStyles.has(profile.grille.style),
      false,
      `Duplicate grille style ${profile.grille.style} on ${carId}`
    );
    grilleStyles.add(profile.grille.style);

    const sig = getFrontDesignSignature(profile);
    assert.equal(signatures.has(sig), false, `Duplicate front signature for ${carId}`);
    signatures.add(sig);

    const car = CAR_PRESETS[carId];
    const spec = getShowroomSpecForCar(car);
    assert.equal(resolveFrontDesignProfile(spec).id, profile.id);
    const designSig = computeCarDesignSignature(car, spec);
    assert.equal(designSigs.has(designSig), false, `Duplicate design signature for ${carId}`);
    designSigs.add(designSig);
  }

  assert.equal(headlightStyles.size, 44);
  assert.equal(grilleStyles.size, 44);
  assert.equal(signatures.size, 44);
});

test('all 8 traffic fleet vehicles resolve distinct front design profiles', () => {
  const sigs = new Set<string>();
  for (const spec of TRAFFIC_CAR_FLEET) {
    assert.ok(
      TRAFFIC_FRONT_PROFILES[spec.id],
      `Missing TRAFFIC_FRONT_PROFILES entry for ${spec.id}`
    );
    const resolved = resolveFrontDesignProfile(spec);
    const sig = getFrontDesignSignature(resolved);
    assert.equal(sigs.has(sig), false, `Duplicate traffic front design on ${spec.id}`);
    sigs.add(sig);

    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.bodyGeo.computeBoundingBox();
    geoSet.headlightGeo.computeBoundingBox();
    assert.ok(
      (geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= -spec.lengthM * 0.5 + 0.004,
      `${spec.id} painted bodyGeo must stay recessed behind frontZ`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.z ?? 0) < spec.frontAxleZ,
      `${spec.id} headlights must sit in front of front axle`
    );
    Object.values(geoSet).forEach((g) => g.dispose());
  }
});

test('all 44 showroom cars produce distinct sculpted front-end 3D geometry and respect spatial bounds', () => {
  const frontMeshSignatures = new Set<string>();

  for (const carId of CAR_ORDER) {
    const car = CAR_PRESETS[carId];
    const spec = getShowroomSpecForCar(car);
    const geoSet = buildTrafficCarGeometries(spec);
    geoSet.bodyGeo.computeBoundingBox();
    geoSet.headlightGeo.computeBoundingBox();
    geoSet.trimGeo.computeBoundingBox();
    geoSet.chromeGeo.computeBoundingBox();

    const frontZ = -spec.lengthM * 0.5;
    assert.ok(
      (geoSet.bodyGeo.boundingBox?.min.z ?? -99) >= frontZ + 0.004,
      `${carId} painted frontCap/bodyGeo must not poke ahead of frontZ`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.z ?? 0) < spec.frontAxleZ,
      `${carId} headlights must sit ahead of frontAxleZ`
    );
    assert.ok(
      (geoSet.headlightGeo.boundingBox?.min.y ?? 0) > spec.groundClearanceM + 0.10,
      `${carId} headlights must sit above ground splitter clearance`
    );
    const frontNoseMinZ = Math.min(
      geoSet.trimGeo.boundingBox?.min.z ?? 0,
      geoSet.chromeGeo.boundingBox?.min.z ?? 0
    );
    assert.ok(
      frontNoseMinZ < frontZ - 0.005,
      `${carId} front grille/splitter must protrude ahead of painted body`
    );

    Object.values(geoSet).forEach((g) => g.dispose());

    const meshSig = measureFrontRegionSignature(spec);
    assert.equal(
      frontMeshSignatures.has(meshSig),
      false,
      `${carId} front 3D mesh signature collided with another car`
    );
    frontMeshSignatures.add(meshSig);
  }

  assert.equal(frontMeshSignatures.size, 44);
});

test('all 7 powertrain classes are represented with accurate EV, turbo/intercooler, hybrid, diesel, and NA cooling geometry', () => {
  const seenPowertrains = new Set<string>();
  for (const carId of CAR_ORDER) {
    const profile = CAR_FRONT_PROFILES[carId];
    seenPowertrains.add(profile.powertrain);
    assert.ok(
      profile.face.noseHeightOffsetM >= 0,
      `${carId} noseHeightOffsetM (${profile.face.noseHeightOffsetM}) must not droop negative`
    );
    const acoustic = getCarAcousticSpec(carId);
    assert.equal(
      Boolean(profile.hasIntercooler),
      acoustic.isTurbocharged,
      `${carId} hasIntercooler (${profile.hasIntercooler}) must match acoustic.isTurbocharged (${acoustic.isTurbocharged})`
    );
  }
  for (const spec of TRAFFIC_CAR_FLEET) {
    seenPowertrains.add(resolveFrontDesignProfile(spec).powertrain);
  }

  for (const expected of ['petrol', 'diesel', 'turbo', 'v6', 'v8', 'hybrid', 'electric']) {
    assert.equal(seenPowertrains.has(expected), true, `Missing powertrain coverage: ${expected}`);
  }

  // EV closed nose checks
  const evProfile = TRAFFIC_FRONT_PROFILES.suv_pearl;
  assert.equal(evProfile.powertrain, 'electric');
  assert.equal(evProfile.isClosedEvNose, true);
  assert.equal(evProfile.hasIntercooler, false);
  assert.ok(evProfile.grille.heightM <= 0.10, 'EV lower cooling slot must stay compact');

  const evSpec = TRAFFIC_CAR_FLEET.find((s) => s.id === 'suv_pearl')!;
  const evGeo = buildTrafficCarGeometries(evSpec);
  evGeo.bodyGeo.computeBoundingBox();
  const evFrontZ = -evSpec.lengthM * 0.5;
  assert.ok(
    (evGeo.bodyGeo.boundingBox?.min.z ?? -99) >= evFrontZ + 0.004,
    'EV painted upper nose shield must stay at or behind frontZ + 0.004'
  );
  // Check EV hood crown area has no hood vent trim pieces sitting above beltY between frontZ and frontAxleZ
  const evTrimPos = evGeo.trimGeo.getAttribute('position');
  let evHoodVentVertices = 0;
  for (let i = 0; i < evTrimPos.count; i++) {
    const x = evTrimPos.getX(i);
    const y = evTrimPos.getY(i);
    const z = evTrimPos.getZ(i);
    if (Math.abs(x) < 0.45 && y > evSpec.groundClearanceM + 0.68 && z > evFrontZ + 0.12 && z < evSpec.frontAxleZ + 0.08) {
      evHoodVentVertices++;
    }
  }
  assert.equal(evHoodVentVertices, 0, 'EV must not build combustion hood extractor vents');
  Object.values(evGeo).forEach((g) => g.dispose());

  // Diesel check
  const dieselProfile = TRAFFIC_FRONT_PROFILES.luxury_suv_obsidian;
  assert.equal(dieselProfile.powertrain, 'diesel');
  assert.equal(dieselProfile.hasIntercooler, true);

  // Hybrid checks including NA flat-plane V8 hybrid tauern_grat9
  for (const hybridId of ['bellerive_couronne', 'margrave_belgravia', 'tauern_brenner', 'tauern_grat9'] as const) {
    assert.equal(CAR_FRONT_PROFILES[hybridId].powertrain, 'hybrid');
    assert.equal(CAR_FRONT_PROFILES[hybridId].hasHybridCoolingDam, true);
  }
  assert.equal(CAR_FRONT_PROFILES.tauern_grat9.hasIntercooler, false);

  // High-power turbo vs NA tourer aperture comparison
  const turboDrift = CAR_FRONT_PROFILES.asagiri_hayate_drift;
  const naTourer = CAR_FRONT_PROFILES.asagiri_hakone_lt;
  assert.equal(turboDrift.powertrain, 'turbo');
  assert.equal(turboDrift.hasIntercooler, true);
  assert.equal(naTourer.powertrain, 'petrol');
  assert.equal(naTourer.hasIntercooler, false);
  assert.ok(
    turboDrift.grille.widthRatio > naTourer.grille.widthRatio &&
      turboDrift.grille.heightM > naTourer.grille.heightM,
    'High-power turbo car must have wider and taller cooling grille than NA touring coupe'
  );

  // Verify intercooled turbo showroom cars expose non-occluded brushed-aluminum FMIC fins ahead of cavity backing
  for (const turboId of ['asagiri_hayate_drift', 'caldera_mojave', 'caldera_redrock', 'veltari_solen'] as const) {
    const turboSpec = getShowroomSpecForCar(CAR_PRESETS[turboId]);
    const turboGeo = buildShowroomCarGeometries(turboSpec);
    const frontZ = -turboSpec.lengthM * 0.5;
    assert.ok(
      turboGeo.brushedAluminumGeo && turboGeo.brushedAluminumGeo.getAttribute('position').count > 0,
      `${turboId} must build brushed-aluminum intercooler core geometry`
    );

    const alumPos = turboGeo.brushedAluminumGeo.getAttribute('position');
    let frontFmicVertices = 0;
    let minFmicZ = Infinity;
    for (let i = 0; i < alumPos.count; i++) {
      const y = alumPos.getY(i);
      const z = alumPos.getZ(i);
      if (y > turboSpec.groundClearanceM + 0.08 && z < frontZ - 0.018) {
        frontFmicVertices++;
        if (z < minFmicZ) minFmicZ = z;
      }
    }
    assert.ok(
      frontFmicVertices > 0,
      `${turboId} must expose brushed-aluminum FMIC core/fin vertices ahead of frontZ - 0.018`
    );

    // Ensure no opaque trim backing wall occludes the FMIC center fin face on open-mouth turbo designs
    if (turboId === 'asagiri_hayate_drift') {
      const trimPos = turboGeo.geoSet.trimGeo.getAttribute('position');
      const coreCenterMinY = turboSpec.groundClearanceM + 0.15;
      const coreCenterMaxY = turboSpec.groundClearanceM + 0.30;
      let occludingCenterVertices = 0;
      for (let i = 0; i < trimPos.count; i++) {
        const x = trimPos.getX(i);
        const y = trimPos.getY(i);
        const z = trimPos.getZ(i);
        if (
          Math.abs(x) < 0.14 &&
          y >= coreCenterMinY &&
          y <= coreCenterMaxY &&
          z < minFmicZ + 0.003
        ) {
          occludingCenterVertices++;
        }
      }
      assert.equal(
        occludingCenterVertices,
        0,
        `${turboId} open-mouth FMIC center must not be occluded by dark backing wall`
      );
    }

    Object.values(turboGeo.geoSet).forEach((g) => g.dispose());
    turboGeo.forgedCarbonGeo?.dispose();
    turboGeo.brushedAluminumGeo?.dispose();
  }
});

test('sharper noses taper cleanly toward a chiseled prow apex without violating body frontZ bounds', () => {
  const measureNoseSharpness = (carId: (typeof CAR_ORDER)[number]) => {
    const spec = getShowroomSpecForCar(CAR_PRESETS[carId]);
    const geoSet = buildTrafficCarGeometries(spec);
    const pos = geoSet.bodyGeo.getAttribute('position');
    const frontZ = -spec.lengthM * 0.5;
    let tipMaxX = 0;
    let axleMaxX = 0;
    let minZ = Infinity;
    let outerShoulderMinZ = Infinity;

    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i));
      const z = pos.getZ(i);
      if (z < minZ) {
        minZ = z;
      }
      if (x > spec.widthM * 0.30 && z < outerShoulderMinZ) {
        outerShoulderMinZ = z;
      }
      if (z <= frontZ + 0.24) {
        if (x > tipMaxX) tipMaxX = x;
      }
      if (Math.abs(z - spec.frontAxleZ) <= 0.14) {
        if (x > axleMaxX) axleMaxX = x;
      }
    }

    Object.values(geoSet).forEach((g) => g.dispose());
    return {
      frontZ,
      minZ,
      cornerSweepBack: outerShoulderMinZ - minZ,
      tipToAxleRatio: tipMaxX / Math.max(axleMaxX, 0.01),
    };
  };

  const mojave = measureNoseSharpness('caldera_mojave');
  const drift = measureNoseSharpness('asagiri_hayate_drift');
  const suisei = measureNoseSharpness('tatsumi_suisei_r');
  const redrock = measureNoseSharpness('caldera_redrock');
  const bastion = measureNoseSharpness('margrave_bastion');

  for (const m of [mojave, drift, suisei, redrock, bastion]) {
    assert.ok(m.minZ >= m.frontZ + 0.004, 'Sharp nose apex must stay >= frontZ + 0.004');
    assert.ok(m.cornerSweepBack > 0.02, 'Outer nose corners must sweep back behind sharp center prow');
  }

  for (const sporty of [mojave, drift, suisei, redrock]) {
    assert.ok(
      sporty.cornerSweepBack > 0.07,
      `Sporty car sweep (${sporty.cornerSweepBack.toFixed(3)}m) must exceed 0.07m`
    );
  }

  assert.ok(
    mojave.tipToAxleRatio < 0.85 && mojave.tipToAxleRatio > 0.25,
    `caldera_mojave nose must taper sharply near prow (got ratio ${mojave.tipToAxleRatio.toFixed(3)})`
  );
  assert.ok(
    redrock.tipToAxleRatio < 0.80 && redrock.tipToAxleRatio > 0.25,
    `caldera_redrock nose must taper sharply near prow (got ratio ${redrock.tipToAxleRatio.toFixed(3)})`
  );
  assert.ok(
    drift.tipToAxleRatio < 0.88 && drift.tipToAxleRatio > 0.25,
    `asagiri_hayate_drift nose must taper sharply near prow (got ratio ${drift.tipToAxleRatio.toFixed(3)})`
  );
  assert.ok(
    suisei.tipToAxleRatio < bastion.tipToAxleRatio,
    `tatsumi_suisei_r (${suisei.tipToAxleRatio.toFixed(3)}) must taper sharper than SUV margrave_bastion (${bastion.tipToAxleRatio.toFixed(3)})`
  );
  assert.ok(
    mojave.cornerSweepBack > bastion.cornerSweepBack,
    `caldera_mojave sweep (${mojave.cornerSweepBack.toFixed(3)}m) must be sharper than SUV margrave_bastion (${bastion.cornerSweepBack.toFixed(3)}m)`
  );
});

test('hypercar, supercar, luxury, and JDM categories use disjoint front design architectures and power-scaled cooling', () => {
  const categories = ['Hypercar', 'Supercar', 'Luxury', 'JDM'] as const;
  const setsByCategory = Object.fromEntries(
    categories.map((cat) => [
      cat,
      {
        noseShapes: new Set<string>(),
        hoodStyles: new Set<string>(),
        intakeStyles: new Set<string>(),
        bumperStyles: new Set<string>(),
        splitterStyles: new Set<string>(),
      },
    ])
  );

  for (const carId of CAR_ORDER) {
    const car = CAR_PRESETS[carId];
    const profile = CAR_FRONT_PROFILES[carId];
    const cat = car.category as (typeof categories)[number];
    assert.ok(setsByCategory[cat], `Unexpected car category ${car.category} on ${carId}`);
    assert.equal(profile.category, cat, `${carId} calibrated profile.category must match preset category`);
    assert.equal(profile.powerHp, car.powerHp, `${carId} profile.powerHp must match CAR_PRESETS powerHp`);

    setsByCategory[cat].noseShapes.add(profile.face.noseShape);
    setsByCategory[cat].hoodStyles.add(profile.hood.style);
    setsByCategory[cat].intakeStyles.add(profile.intake.style);
    setsByCategory[cat].bumperStyles.add(profile.bumper.style);
    setsByCategory[cat].splitterStyles.add(profile.splitter.style);

    if (cat === 'Luxury') {
      assert.equal(profile.intake.hasCanards, false, `Luxury car ${carId} must not have dive-plane canards`);
      assert.equal(profile.hood.hasFenderLouvers, false, `Luxury car ${carId} must not have track fender louvers`);
    }
  }

  for (let i = 0; i < categories.length; i++) {
    for (let j = i + 1; j < categories.length; j++) {
      const a = categories[i];
      const b = categories[j];
      for (const field of ['noseShapes', 'hoodStyles', 'intakeStyles', 'bumperStyles', 'splitterStyles'] as const) {
        for (const value of setsByCategory[a][field]) {
          assert.equal(
            setsByCategory[b][field].has(value),
            false,
            `Category overlap on ${field}: "${value}" appears in both ${a} and ${b}`
          );
        }
      }
    }
  }

  const karst6 = CAR_FRONT_PROFILES.tauern_karst6;
  const hibiki = CAR_FRONT_PROFILES.shiden_hibiki_cs;
  const hakone = CAR_FRONT_PROFILES.asagiri_hakone_lt;
  assert.ok(
    karst6.grille.widthRatio > hibiki.grille.widthRatio && karst6.grille.heightM > hibiki.grille.heightM,
    'High-power NA petrol tauern_karst6 (545 hp) must have larger grille than shiden_hibiki_cs (275 hp)'
  );
  assert.ok(
    karst6.grille.widthRatio > hakone.grille.widthRatio && karst6.grille.heightM > hakone.grille.heightM,
    'High-power NA petrol tauern_karst6 (545 hp) must have larger grille than asagiri_hakone_lt (215 hp)'
  );
});

test('category-specific front specs, chrome-free luxury exterior, and mobile vertex budgets hold across all 44 cars', () => {
  for (const carId of CAR_ORDER) {
    const car = CAR_PRESETS[carId];
    const profile = CAR_FRONT_PROFILES[carId];
    const spec = getShowroomSpecForCar(car);

    if (car.category === 'Hypercar') {
      assert.ok(profile.face.noseTaper <= 0.78, `${carId} hypercar noseTaper must stay ultra-pointed`);
      assert.ok(profile.headlight.heightM <= 0.048, `${carId} hypercar headlights must be thin LEDs`);
      assert.equal(profile.splitter.finish, 'carbon', `${carId} hypercar splitter must be carbon`);
      assert.equal(profile.intake.hasCanards, true, `${carId} hypercar must include dive-plane canards`);
      assert.equal(profile.hood.hasFenderLouvers, true, `${carId} hypercar must include fender vents`);
    } else if (car.category === 'Supercar') {
      assert.ok(
        profile.face.noseTaper >= 0.80 && profile.face.noseTaper <= 0.88,
        `${carId} supercar noseTaper must represent low wide nose`
      );
      assert.ok(profile.headlight.heightM <= 0.060, `${carId} supercar headlights must be sleek LEDs`);
      assert.notEqual(profile.grille.finish, 'chrome');
      assert.notEqual(profile.headlight.housingFinish, 'chrome');
    } else if (car.category === 'JDM') {
      assert.ok(
        profile.grille.pattern === 'honeycomb_bar' || profile.grille.pattern === 'open_venturi',
        `${carId} JDM grille must be honeycomb or open FMIC venturi`
      );
      assert.ok(profile.headlight.heightM <= 0.060, `${carId} JDM headlights must stay compact angular`);
      assert.equal(profile.intake.hasCanards, true, `${carId} JDM front must include canards`);
    } else if (car.category === 'Luxury') {
      assert.notEqual(profile.grille.finish, 'chrome', `${carId} luxury grille must be chrome-free`);
      assert.notEqual(profile.intake.finish, 'chrome', `${carId} luxury intake must be chrome-free`);
      assert.notEqual(profile.splitter.finish, 'chrome', `${carId} luxury splitter must be chrome-free`);
      assert.notEqual(
        profile.headlight.housingFinish,
        'chrome',
        `${carId} luxury headlight housing must be chrome-free`
      );
      assert.ok(
        profile.headlight.heightM <= 0.044,
        `${carId} luxury headlights must be slim horizontal LEDs (got ${profile.headlight.heightM})`
      );
    }

    const detailed = buildShowroomCarGeometries(spec);
    let totalVertices = 0;
    for (const geo of [
      ...Object.values(detailed.geoSet),
      detailed.forgedCarbonGeo,
      detailed.brushedAluminumGeo,
    ]) {
      if (geo) totalVertices += geo.getAttribute('position').count;
    }
    const totalTriangles = Math.round(totalVertices / 3);
    assert.ok(
      totalTriangles <= 16500,
      `${carId} total showroom triangle count (${totalTriangles}) exceeded mobile budget (16500)`
    );

    if (car.category === 'Luxury') {
      const chromePos = detailed.geoSet.chromeGeo.getAttribute('position');
      let frontOrExteriorChrome = 0;
      for (let i = 0; i < chromePos.count; i++) {
        const y = chromePos.getY(i);
        const z = chromePos.getZ(i);
        if (z < spec.frontAxleZ - 0.08 || y > spec.groundClearanceM + 0.14) {
          frontOrExteriorChrome++;
        }
      }
      assert.equal(
        frontOrExteriorChrome,
        0,
        `${carId} luxury car must have zero front/exterior chrome vertices (found ${frontOrExteriorChrome})`
      );
    }

    Object.values(detailed.geoSet).forEach((g) => g.dispose());
    detailed.forgedCarbonGeo?.dispose();
    detailed.brushedAluminumGeo?.dispose();
  }
});
