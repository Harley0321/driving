import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {
  SHIFTER_PIVOT_TO_GATE_M,
  SHIFTER_SLOTS,
  computeShifterPivotPose,
  createInitialShifterMechanicalState,
  getCarInteriorSpec,
  stepShifterGatePosition,
  stepShifterMechanicalState,
} from './cockpitSpecs';

test('all 34 vehicles resolve valid interior specs with category-faithful trim and controls', () => {
  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const spec = getCarInteriorSpec(car);
    assert.ok(spec.cabinLabel.length > 3, `${id} should have a cabin label`);
    assert.ok(
      Number.isFinite(spec.upholsteryHex) &&
        Number.isFinite(spec.secondaryLeatherHex) &&
        Number.isFinite(spec.metalHex),
      `${id} should have valid hex material colors`
    );
    assert.match(spec.dialFaceHex, /^#[0-9a-fA-F]{6}$/);
    assert.match(spec.dialAccentHex, /^#[0-9a-fA-F]{6}$/);
    assert.ok(
      ['sculpted_bridge', 'raised_magnesium', 'grand_tunnel'].includes(
        spec.consoleStyle
      ),
      `${id} should have valid consoleStyle`
    );
    assert.ok(
      ['sphere', 'teardrop', 'pistol', 'crystal'].includes(spec.knobShape),
      `${id} should have valid knobShape`
    );
    assert.ok(
      ['turbine', 'hex_jet', 'classic_organ'].includes(spec.ventStyle),
      `${id} should have valid ventStyle`
    );
    assert.ok(
      ['quilted_diamond', 'ribbed_sport'].includes(spec.seatPattern),
      `${id} should have valid seatPattern`
    );
    assert.ok(
      ['carbon', 'forged_carbon', 'titanium', 'walnut', 'aluminum'].includes(
        spec.trimKind
      ),
      `${id} should have valid trimKind`
    );
    assert.ok(
      ['horology_bridge', 'dual_cowl', 'winged_monolith', 'royal_gallery'].includes(
        spec.dashArchitecture
      ),
      `${id} should have valid dashArchitecture`
    );
    assert.ok(
      Number.isFinite(spec.luxuryPipingHex) &&
        Number.isFinite(spec.ambientSecondaryHex),
      `${id} should have valid piping and secondary ambient hex colors`
    );
    assert.equal(typeof spec.hasPassengerDisplay, 'boolean');
    assert.equal(typeof spec.hasAmbientCanopy, 'boolean');
    assert.equal(typeof spec.hasTrackPullStraps, 'boolean');
    assert.equal(typeof spec.hasArtShowcase, 'boolean');
    assert.equal(typeof spec.hasCenterSpineY, 'boolean');
    assert.equal(typeof spec.hasRollCage, 'boolean');
  }
});

test('signature automotive interiors match original marque cues', () => {
  const solen = getCarInteriorSpec(CAR_PRESETS.veltari_solen);
  assert.equal(solen.trimKind, 'titanium');
  assert.equal(solen.shifterStyle, 'gated_billet');
  assert.equal(solen.clusterTheme, 'horology');
  assert.equal(solen.dashArchitecture, 'horology_bridge');
  assert.equal(solen.knobShape, 'sphere');
  assert.equal(solen.ventStyle, 'turbine');
  assert.equal(solen.seatPattern, 'quilted_diamond');
  assert.equal(solen.hasPassengerDisplay, false);

  const couronne = getCarInteriorSpec(CAR_PRESETS.bellerive_couronne);
  assert.equal(couronne.clusterTheme, 'tourbillon');
  assert.equal(couronne.trimKind, 'titanium');
  assert.equal(couronne.dashArchitecture, 'horology_bridge');
  assert.equal(couronne.hasCenterSpineY, false);

  const kamm = getCarInteriorSpec(CAR_PRESETS.tauern_kamm);
  assert.equal(kamm.shifterStyle, 'gated_billet');
  assert.equal(kamm.consoleStyle, 'raised_magnesium');
  assert.equal(kamm.knobShape, 'teardrop');
  assert.equal(kamm.knobHex, 0xc28e5c);
  assert.equal(kamm.seatPattern, 'ribbed_sport');
  assert.equal(kamm.hasPassengerDisplay, false);

  const breva = getCarInteriorSpec(CAR_PRESETS.valcaro_breva);
  assert.equal(breva.trimKind, 'forged_carbon');
  assert.equal(breva.ventStyle, 'hex_jet');
  assert.equal(breva.hasStarterCover, true);
  assert.equal(breva.hasPassengerDisplay, true);
  assert.equal(breva.hasCenterSpineY, true);
  assert.equal(breva.dashArchitecture, 'winged_monolith');
  assert.equal(breva.knobShape, 'pistol');
  assert.equal(breva.seatPattern, 'ribbed_sport');

  const karst6 = getCarInteriorSpec(CAR_PRESETS.tauern_karst6);
  assert.equal(karst6.clusterTheme, 'five_ring');
  assert.equal(karst6.hasTrackPullStraps, true);
  assert.equal(karst6.hasRollCage, true);
  assert.equal(karst6.hasPassengerDisplay, false);

  const palladian = getCarInteriorSpec(CAR_PRESETS.margrave_palladian);
  assert.equal(palladian.trimKind, 'walnut');
  assert.equal(palladian.wheelStyle, 'luxury_classic');
  assert.equal(palladian.shifterStyle, 'luxury_crest');
  assert.equal(palladian.consoleStyle, 'grand_tunnel');
  assert.equal(palladian.dashArchitecture, 'royal_gallery');
  assert.equal(palladian.hasArtShowcase, true);
  assert.equal(palladian.knobShape, 'crystal');
  assert.equal(palladian.ventStyle, 'classic_organ');
  assert.equal(palladian.clusterTheme, 'luxury');
  assert.equal(palladian.seatPattern, 'quilted_diamond');
  assert.equal(palladian.hasAmbientCanopy, true);
  assert.equal(palladian.hasPassengerDisplay, false);

  const rubino = getCarInteriorSpec(CAR_PRESETS.veltari_rubino);
  assert.equal(rubino.clusterTheme, 'vermilion');
  assert.equal(rubino.dashArchitecture, 'dual_cowl');
  assert.equal(rubino.dialFaceHex, '#eab308');
  assert.equal(rubino.hasWheelShiftLeds, true);
  assert.equal(rubino.shifterStyle, 'gated_billet');
  assert.equal(rubino.seatPattern, 'quilted_diamond');

  const lario = getCarInteriorSpec(CAR_PRESETS.veltari_lario);
  assert.equal(lario.dashArchitecture, 'dual_cowl');
  assert.equal(lario.hasPassengerDisplay, true);
});

test('two-phase H-gate shifter kinematics pulls through neutral before crossing gates', () => {
  // Starting engaged in 2nd gear (bottom-left), shifting to 3rd (top-center)
  const start = {...SHIFTER_SLOTS[2]};
  const step1 = stepShifterGatePosition(start, 3, 0.04);
  // First step must pull Z toward neutral crossbar while preserving X column
  assert.equal(step1.x, start.x);
  assert.ok(
    Math.abs(step1.z) < Math.abs(start.z),
    'Should pull out of 2nd gear toward neutral before crossing gates'
  );

  // Advance multiple steps to reach 3rd gear slot
  let cur = step1;
  for (let i = 0; i < 40; i++) {
    cur = stepShifterGatePosition(cur, 3, 0.03);
  }
  assert.ok(Math.abs(cur.x - SHIFTER_SLOTS[3].x) < 0.002);
  assert.ok(Math.abs(cur.z - SHIFTER_SLOTS[3].z) < 0.002);
});

test('all 8 gear states map to distinct H-gate coordinates with no 6th/Reverse overlap', () => {
  const seen = new Set<string>();
  const gears = [-1, 0, 1, 2, 3, 4, 5, 6] as const;
  for (const g of gears) {
    const slot = SHIFTER_SLOTS[g];
    const key = `${slot.x.toFixed(4)},${slot.z.toFixed(4)}`;
    assert.ok(!seen.has(key), `Duplicate gate coordinate for gear ${g}: ${key}`);
    seen.add(key);
  }
  // 6th and Reverse must sit in distinct columns
  assert.notEqual(SHIFTER_SLOTS[6].x, SHIFTER_SLOTS[-1].x);
});

test('computeShifterPivotPose projects shaft dead-center through every gate slot and lifts reverse collar', () => {
  for (const g of [-1, 0, 1, 2, 3, 4, 5, 6] as const) {
    const slot = SHIFTER_SLOTS[g];
    const pose = computeShifterPivotPose(slot, g === -1 ? 1 : 0);
    // Small-angle exact ball-joint projection at height hGate:
    // x = -hGate * tan(rotZ), z = hGate * tan(rotX)
    const projX = -SHIFTER_PIVOT_TO_GATE_M * Math.tan(pose.rotZ);
    const projZ = SHIFTER_PIVOT_TO_GATE_M * Math.tan(pose.rotX);
    assert.ok(Math.abs(projX - slot.x) < 1e-6, `slot ${g} X mismatch`);
    assert.ok(Math.abs(projZ - slot.z) < 1e-6, `slot ${g} Z mismatch`);
    if (g === -1) {
      assert.ok(pose.collarYOffset > 0.01);
    } else {
      assert.equal(pose.collarYOffset, 0);
    }
  }
});

test('stepShifterMechanicalState triggers reverse lockout collar and visible grind-bounce recoil', () => {
  let state = createInitialShifterMechanicalState();
  // Shift into Reverse (-1) lifts lockout collar smoothly
  for (let i = 0; i < 20; i++) {
    state = stepShifterMechanicalState(state, -1, -1, false, 0.02);
  }
  assert.ok(state.collarLift > 0.9);

  // Trigger a grind when trying to force 2nd without clutch while in 1st
  state = createInitialShifterMechanicalState();
  for (let i = 0; i < 20; i++) {
    state = stepShifterMechanicalState(state, 1, 1, false, 0.02);
  }
  state = stepShifterMechanicalState(state, 1, 2, true, 0.016);
  state = stepShifterMechanicalState(state, 1, 2, false, 0.06);
  assert.ok(state.grindTimerSec > 0);
  assert.ok(Math.abs(state.grindOffsetZ) > 0.001, 'Grind should visibly bounce toward blocked gate');

  for (let i = 0; i < 25; i++) {
    state = stepShifterMechanicalState(state, 1, 1, false, 0.02);
  }
  assert.equal(state.grindTimerSec, 0);
  assert.equal(state.grindOffsetZ, 0);
});

import {buildCabinInteriorParts} from './carSculpting';

test('all 44 vehicles enforce distinct Hypercar, Supercar/JDM, and Luxury cabin design philosophies', () => {
  const counts = {hypercar: 0, supercar: 0, luxury: 0};

  for (const id of CAR_ORDER) {
    const car = CAR_PRESETS[id];
    const spec = getCarInteriorSpec(car);
    counts[spec.cabinPhilosophy]++;

    if (car.category === 'Hypercar') {
      assert.equal(spec.cabinPhilosophy, 'hypercar');
      assert.equal(spec.strippedDeadening, true);
      assert.equal(spec.horologyDetailLevel, 'tourbillon');
      assert.equal(spec.hasRearLounge, false);
      assert.ok(spec.acousticIsolationDb <= 15);
    } else if (car.category === 'Supercar' || car.category === 'JDM') {
      assert.equal(spec.cabinPhilosophy, 'supercar');
      assert.equal(spec.strippedDeadening, false);
      assert.equal(spec.horologyDetailLevel, 'chronograph');
      assert.equal(spec.hasDriverSightlineWing, true);
      assert.ok(spec.driverCantedYawRad <= -0.4);
      assert.equal(spec.hasRearLounge, false);
      if (car.category === 'JDM') {
        assert.equal(spec.wheelStyle, 'sport_round');
      }
    } else {
      assert.equal(spec.cabinPhilosophy, 'luxury');
      assert.equal(spec.strippedDeadening, false);
      assert.equal(spec.horologyDetailLevel, 'executive');
      assert.equal(spec.hasRearLounge, true);
      assert.ok(spec.rearPrivacyTintOpacity >= 0.30);
      assert.ok(spec.acousticIsolationDb >= 28);
    }
  }

  assert.deepEqual(counts, {hypercar: 10, supercar: 20, luxury: 14});

  const hayate = getCarInteriorSpec(CAR_PRESETS.asagiri_hayate_drift);
  assert.equal(hayate.hasRollCage, true);
  assert.equal(hayate.hasTrackPullStraps, true);
  assert.equal(hayate.knobShape, 'pistol');
  const sora = getCarInteriorSpec(CAR_PRESETS.tatsumi_sora_m);
  assert.equal(sora.shifterStyle, 'gated_billet');

  const solen = getCarInteriorSpec(CAR_PRESETS.veltari_solen);
  const karst6 = getCarInteriorSpec(CAR_PRESETS.tauern_karst6);
  const palladian = getCarInteriorSpec(CAR_PRESETS.margrave_palladian);
  const bastion = getCarInteriorSpec(CAR_PRESETS.margrave_bastion);
  const colossus = getCarInteriorSpec(CAR_PRESETS.eisenhart_colossus);
  const savile = getCarInteriorSpec(CAR_PRESETS.margrave_savile);

  assert.equal(bastion.hasAmbientCanopy, true);
  assert.equal(bastion.hasArtShowcase, true);
  assert.equal(bastion.hasRearLounge, true);
  assert.equal(bastion.acousticIsolationDb, 41);
  assert.equal(colossus.hasAmbientCanopy, true);
  assert.equal(colossus.hasPassengerDisplay, true);
  assert.equal(colossus.acousticIsolationDb, 39);
  assert.equal(savile.hasRearLounge, true);
  assert.equal(savile.acousticIsolationDb, 36);

  // Supercars angle center controls strongest toward driver line of sight
  assert.ok(Math.abs(karst6.driverCantedYawRad) > Math.abs(solen.driverCantedYawRad));
  assert.ok(Math.abs(karst6.driverCantedYawRad) > Math.abs(palladian.driverCantedYawRad));

  // Luxury flagships provide markedly stronger outside-world acoustic isolation
  assert.ok(palladian.acousticIsolationDb > karst6.acousticIsolationDb);
  assert.ok(karst6.acousticIsolationDb > solen.acousticIsolationDb);
});

test('exterior cabin silhouette builder produces distinct geometry sets per philosophy', () => {
  const baseParts = buildCabinInteriorParts(0.75, 0.72, 1.12, -0.25, 0.45, true);
  const hyperParts = buildCabinInteriorParts(0.75, 0.72, 1.12, -0.25, 0.45, true, 'hypercar');
  const superParts = buildCabinInteriorParts(0.75, 0.72, 1.12, -0.25, 0.45, true, 'supercar');
  const luxuryParts = buildCabinInteriorParts(0.75, 0.85, 1.38, -0.15, 0.85, false, 'luxury');

  assert.ok(hyperParts.length > baseParts.length);
  assert.ok(superParts.length > baseParts.length);
  assert.ok(luxuryParts.length > baseParts.length);

  for (const geo of [...hyperParts, ...superParts, ...luxuryParts]) {
    assert.ok(geo.attributes.position.count > 0);
    geo.dispose();
  }
  for (const geo of baseParts) geo.dispose();
});
