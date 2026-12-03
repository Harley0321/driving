import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getShowroomSpecForCar, computeCarDesignSignature} from './ShowroomCarStage';
import {
  CAR_REAR_PROFILES,
  TRAFFIC_REAR_PROFILES,
  getRearDesignSignature,
  resolveRearDesignProfile,
} from './rearDesignProfiles';
import {
  TRAFFIC_CAR_FLEET,
  buildShowroomCarGeometries,
  buildTrafficCarGeometries,
} from './trafficCars';

function measureRearRegionSignature(
  spec: ReturnType<typeof getShowroomSpecForCar>
): string {
  const detailed = buildShowroomCarGeometries(spec);
  const {bodyGeo, trimGeo, chromeGeo, taillightGeo} = detailed.geoSet;
  const cutZ = spec.rearAxleZ;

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
      if (z >= cutZ) {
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
    summarizeGeo(taillightGeo),
    summarizeGeo(detailed.forgedCarbonGeo),
    summarizeGeo(detailed.brushedAluminumGeo),
  ].join('|');

  Object.values(detailed.geoSet).forEach((g) => g.dispose());
  detailed.forgedCarbonGeo?.dispose();
  detailed.brushedAluminumGeo?.dispose();

  return sig;
}

test('every one of the 44 cars has a unique RearDesignProfile and distinct 3D rear mesh geometry', () => {
  assert.equal(CAR_ORDER.length, 44);

  const profileIds = new Set<string>();
  const taillightStyles = new Set<string>();
  const signatures = new Set<string>();
  const designSigs = new Set<string>();
  const rearMeshSigs = new Set<string>();

  for (const carId of CAR_ORDER) {
    const profile = CAR_REAR_PROFILES[carId];
    assert.ok(profile, `Missing RearDesignProfile for ${carId}`);

    assert.equal(
      profileIds.has(profile.id),
      false,
      `Duplicate rear profile id: ${profile.id}`
    );
    profileIds.add(profile.id);

    assert.equal(
      taillightStyles.has(profile.taillight.style),
      false,
      `Duplicate taillight style ${profile.taillight.style} on ${carId}`
    );
    taillightStyles.add(profile.taillight.style);

    const sig = getRearDesignSignature(profile);
    assert.equal(signatures.has(sig), false, `Duplicate rear signature for ${carId}`);
    signatures.add(sig);

    const car = CAR_PRESETS[carId];
    const spec = getShowroomSpecForCar(car);
    assert.equal(resolveRearDesignProfile(spec).id, profile.id);

    const designSig = computeCarDesignSignature(car, spec);
    assert.equal(designSigs.has(designSig), false, `Duplicate design signature for ${carId}`);
    designSigs.add(designSig);

    const meshSig = measureRearRegionSignature(spec);
    assert.equal(
      rearMeshSigs.has(meshSig),
      false,
      `Duplicate 3D rear-region geometry signature for ${carId}`
    );
    rearMeshSigs.add(meshSig);
  }

  assert.equal(taillightStyles.size, 44);
  assert.equal(signatures.size, 44);
  assert.equal(rearMeshSigs.size, 44);
});

test('all 8 traffic fleet vehicles resolve distinct rear design profiles and build clean 3D rear meshes', () => {
  const sigs = new Set<string>();
  for (const spec of TRAFFIC_CAR_FLEET) {
    assert.ok(
      TRAFFIC_REAR_PROFILES[spec.id],
      `Missing TRAFFIC_REAR_PROFILES entry for ${spec.id}`
    );
    const resolved = resolveRearDesignProfile(spec);
    const sig = getRearDesignSignature(resolved);
    assert.equal(sigs.has(sig), false, `Duplicate traffic rear design on ${spec.id}`);
    sigs.add(sig);

    const geoSet = buildTrafficCarGeometries(spec);
    assert.ok(geoSet.taillightGeo.getAttribute('position').count > 0);
    Object.values(geoSet).forEach((g) => g.dispose());
  }
});

test('rear architecture families are strictly disjoint across Hypercar, Supercar, JDM, and Luxury categories', () => {
  const categories = ['Hypercar', 'Supercar', 'JDM', 'Luxury'] as const;
  const setsByCategory = Object.fromEntries(
    categories.map((cat) => [
      cat,
      {
        stanceStyles: new Set<string>(),
        taillightStyles: new Set<string>(),
        diffuserStyles: new Set<string>(),
        exhaustStyles: new Set<string>(),
        wingArchitectures: new Set<string>(),
      },
    ])
  );

  for (const carId of CAR_ORDER) {
    const car = CAR_PRESETS[carId];
    const profile = CAR_REAR_PROFILES[carId];
    const cat = car.category as (typeof categories)[number];
    assert.ok(setsByCategory[cat], `Unexpected car category ${car.category} on ${carId}`);
    assert.equal(profile.category, cat, `${carId} rear profile.category must match preset category`);
    assert.equal(profile.powerHp, car.powerHp, `${carId} rear profile.powerHp must match preset`);

    setsByCategory[cat].stanceStyles.add(profile.stance.style);
    setsByCategory[cat].taillightStyles.add(profile.taillight.style);
    setsByCategory[cat].diffuserStyles.add(profile.diffuser.style);
    setsByCategory[cat].exhaustStyles.add(profile.exhaust.style);
    setsByCategory[cat].wingArchitectures.add(profile.wing.architecture);
  }

  for (let i = 0; i < categories.length; i++) {
    for (let j = i + 1; j < categories.length; j++) {
      const a = categories[i];
      const b = categories[j];
      for (const field of [
        'stanceStyles',
        'taillightStyles',
        'diffuserStyles',
        'exhaustStyles',
        'wingArchitectures',
      ] as const) {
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
});

test('category-specific rear aero, exhausts, chrome-free Luxury rears, and mobile budgets hold across all 44 cars', () => {
  for (const carId of CAR_ORDER) {
    const car = CAR_PRESETS[carId];
    const profile = CAR_REAR_PROFILES[carId];
    const spec = getShowroomSpecForCar(car);

    if (car.category === 'Hypercar') {
      assert.equal(profile.diffuser.finish, 'carbon', `${carId} hypercar diffuser must be carbon`);
      assert.ok(profile.diffuser.finCount >= 5, `${carId} hypercar must have aggressive Venturi fins`);
      assert.equal(profile.diffuser.hasCenterRainLight, true, `${carId} hypercar must include center F1/rain prism`);
      assert.ok(profile.exhaust.isCentral || profile.exhaust.isQuad, `${carId} hypercar must have huge central or quad exhausts`);
      assert.equal(spec.hasWing, true, `${carId} hypercar must mount active/track rear aero`);
      assert.notEqual(profile.wing.architecture, 'super_sculpted_ducktail');
      assert.notEqual(profile.wing.architecture, 'luxury_clean_boot_crease');
    } else if (car.category === 'Supercar') {
      assert.equal(profile.exhaust.isQuad, true, `${carId} supercar must feature quad exhausts`);
      assert.equal(spec.quadExhaust, true, `${carId} supercar spec.quadExhaust must be true`);
      assert.equal(profile.diffuser.hasHoneycombMesh, false, `${carId} supercar must use sculpted Venturi diffuser, not JDM honeycomb`);
      assert.ok(
        profile.taillight.heightM <= 0.044,
        `${carId} supercar taillights must stay sleek (${profile.taillight.heightM})`
      );
    } else if (car.category === 'JDM') {
      assert.equal(profile.diffuser.hasHoneycombMesh, true, `${carId} JDM must feature honeycomb diffuser`);
      assert.ok(
        profile.exhaust.isSingleLarge || profile.exhaust.isQuad,
        `${carId} JDM must have large single cannon or quad tuner exhausts`
      );
    } else if (car.category === 'Luxury') {
      assert.equal(profile.taillight.hasFullWidthLightBar, true, `${carId} luxury rear must feature a slim full-width LED light bar`);
      assert.ok(
        profile.taillight.lightBarThicknessM <= 0.016,
        `${carId} luxury light bar must stay slim (${profile.taillight.lightBarThicknessM})`
      );
      assert.equal(profile.exhaust.isQuad, false, `${carId} luxury rear must use dual or hidden exhausts only`);
      assert.equal(spec.quadExhaust, false, `${carId} luxury spec.quadExhaust must be false`);
      assert.notEqual(profile.diffuser.finish, 'chrome');
      assert.notEqual(profile.exhaust.tipFinish, 'chrome');
      assert.notEqual(profile.taillight.housingFinish, 'chrome');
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
      const rearZ = spec.lengthM * 0.5;
      let rearOrExteriorChrome = 0;
      for (let i = 0; i < chromePos.count; i++) {
        const y = chromePos.getY(i);
        const z = chromePos.getZ(i);
        if (z > rearZ - 0.08 || y > spec.groundClearanceM + 0.14) {
          rearOrExteriorChrome++;
        }
      }
      assert.equal(
        rearOrExteriorChrome,
        0,
        `${carId} luxury car must have zero rear/exterior chrome vertices (found ${rearOrExteriorChrome})`
      );
    }

    Object.values(detailed.geoSet).forEach((g) => g.dispose());
    detailed.forgedCarbonGeo?.dispose();
    detailed.brushedAluminumGeo?.dispose();
  }
});
