import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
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

test('every one of the 34 cars has a unique FrontDesignProfile (grille, headlights, hood, intakes, splitter, face)', () => {
  assert.equal(CAR_ORDER.length, 34);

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

  assert.equal(headlightStyles.size, 34);
  assert.equal(grilleStyles.size, 34);
  assert.equal(signatures.size, 34);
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

test('all 34 showroom cars produce distinct sculpted front-end 3D geometry and respect spatial bounds', () => {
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

  assert.equal(frontMeshSignatures.size, 34);
});
