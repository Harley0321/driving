import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getShowroomSpecForCar} from './ShowroomCarStage';
import {buildTrafficCarGeometries} from './trafficCars';
import {
  applyShowroomPanelPose,
  buildShowroomInteriorAndBays,
  partitionShowroomArticulatedPanels,
} from './showroomPanels';

function assertFiniteGeometry(geo: THREE.BufferGeometry | null, label: string): void {
  if (!geo) return;
  const pos = geo.getAttribute('position');
  assert.ok(pos, `${label} must have position attribute`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(
      Number.isFinite(pos.getX(i)) &&
        Number.isFinite(pos.getY(i)) &&
        Number.isFinite(pos.getZ(i)),
      `${label} vertex ${i} must be finite`
    );
  }
}

test('partitionShowroomArticulatedPanels cleanly splits body and glass with zero non-finite vertices across all 44 cars', () => {
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const spec = getShowroomSpecForCar(car);
    const geoSet = buildTrafficCarGeometries(spec);
    const panels = partitionShowroomArticulatedPanels(geoSet, spec);

    assert.ok(
      panels.staticBodyGeo.getAttribute('position').count > 0,
      `${id} staticBodyGeo must have vertices`
    );
    assert.ok(
      panels.staticGlassGeo.getAttribute('position').count > 0,
      `${id} staticGlassGeo must have vertices`
    );
    assert.ok(panels.leftDoorBodyGeo, `${id} leftDoorBodyGeo must exist`);
    assert.ok(panels.rightDoorBodyGeo, `${id} rightDoorBodyGeo must exist`);
    assert.ok(panels.hoodBodyGeo, `${id} hoodBodyGeo must exist`);
    assert.ok(panels.trunkBodyGeo, `${id} trunkBodyGeo must exist`);

    assertFiniteGeometry(panels.staticBodyGeo, `${id}.staticBody`);
    assertFiniteGeometry(panels.staticGlassGeo, `${id}.staticGlass`);
    assertFiniteGeometry(panels.leftDoorBodyGeo, `${id}.leftDoorBody`);
    assertFiniteGeometry(panels.leftDoorGlassGeo, `${id}.leftDoorGlass`);
    assertFiniteGeometry(panels.rightDoorBodyGeo, `${id}.rightDoorBody`);
    assertFiniteGeometry(panels.rightDoorGlassGeo, `${id}.rightDoorGlass`);
    assertFiniteGeometry(panels.hoodBodyGeo, `${id}.hoodBody`);
    assertFiniteGeometry(panels.trunkBodyGeo, `${id}.trunkBody`);
    assertFiniteGeometry(panels.trunkGlassGeo, `${id}.trunkGlass`);
    assertFiniteGeometry(panels.interiorDarkGeo, `${id}.interiorDark`);
    assertFiniteGeometry(panels.bayMetalGeo, `${id}.bayMetal`);
    assertFiniteGeometry(panels.bayAccentGeo, `${id}.bayAccent`);

    if (spec.style === 'suv' || spec.style === 'hatchback') {
      assert.ok(
        panels.trunkGlassGeo && panels.trunkGlassGeo.getAttribute('position').count > 0,
        `${id} liftgate should carry rear glass`
      );
    }

    panels.dispose();
    Object.values(geoSet).forEach((g) => g.dispose());
  }
});

test('recessed cabin interior and engine/cargo bays stay strictly inside each car hull across all 44 cars', () => {
  for (const id of CAR_ORDER) {
    const spec = getShowroomSpecForCar(CAR_PRESETS[id]);
    const bays = buildShowroomInteriorAndBays(spec);
    const halfW = spec.widthM * 0.5;
    const halfL = spec.lengthM * 0.5;

    for (const [partName, geo] of Object.entries(bays) as Array<[string, THREE.BufferGeometry]>) {
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      assert.ok(
        box.min.x >= -halfW * 0.86 && box.max.x <= halfW * 0.86,
        `${id}.${partName} X (${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}) must stay inside body sides`
      );
      assert.ok(
        box.min.z >= -halfL + 0.14 && box.max.z <= halfL - 0.14,
        `${id}.${partName} Z (${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}) must stay inside bumpers`
      );
      assert.ok(
        box.min.y >= spec.groundClearanceM && box.max.y <= spec.heightM * 0.85,
        `${id}.${partName} Y (${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)}) must stay inside cabin/hood height`
      );
      geo.dispose();
    }
  }
});

test('applyShowroomPanelPose applies dihedral butterfly lift for supercars and outward swing for sedans/SUVs', () => {
  const superSpec = getShowroomSpecForCar(CAR_PRESETS.veltari_solen);
  const sedanSpec = getShowroomSpecForCar(CAR_PRESETS.margrave_nocturne);
  const suvSpec = getShowroomSpecForCar(CAR_PRESETS.margrave_bastion);

  const makeRig = () => ({
    leftDoorGroup: new THREE.Group(),
    rightDoorGroup: new THREE.Group(),
    hoodGroup: new THREE.Group(),
    trunkGroup: new THREE.Group(),
  });

  const superRig = makeRig();
  applyShowroomPanelPose(superRig, superSpec, {doors: 1, hood: 1, trunk: 1});
  assert.ok(superRig.leftDoorGroup.rotation.x < -0.2, 'supercar left door lifts upward');
  assert.ok(superRig.leftDoorGroup.rotation.y < -0.2, 'supercar left door swings outward');
  assert.ok(superRig.leftDoorGroup.rotation.z > 0.1, 'supercar left door rolls inward/upward');
  assert.ok(superRig.rightDoorGroup.rotation.y > 0.2, 'supercar right door swings outward');
  assert.ok(superRig.hoodGroup.rotation.x > 0.4, 'hood opens upward around rear hinge');
  assert.ok(superRig.trunkGroup.rotation.x < -0.4, 'trunk opens upward around front hinge');

  const sedanRig = makeRig();
  applyShowroomPanelPose(sedanRig, sedanSpec, {doors: 1, hood: 0, trunk: 1});
  assert.equal(sedanRig.leftDoorGroup.rotation.x, 0, 'sedan door swings purely on vertical hinge');
  assert.ok(sedanRig.leftDoorGroup.rotation.y < -0.6);
  assert.ok(sedanRig.rightDoorGroup.rotation.y > 0.6);
  assert.equal(sedanRig.hoodGroup.rotation.x, 0);

  const suvRig = makeRig();
  applyShowroomPanelPose(suvRig, suvSpec, {doors: 0, hood: 0, trunk: 1});
  assert.ok(
    suvRig.trunkGroup.rotation.x < sedanRig.trunkGroup.rotation.x,
    'SUV liftgate opens wider than sedan decklid'
  );
});
