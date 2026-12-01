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

test('all 33 vehicles resolve valid interior specs with category-faithful trim and controls', () => {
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
  const canto = getCarInteriorSpec(CAR_PRESETS.veltari_canto);
  assert.equal(canto.trimKind, 'titanium');
  assert.equal(canto.shifterStyle, 'gated_billet');
  assert.equal(canto.clusterTheme, 'horology');
  assert.equal(canto.dashArchitecture, 'horology_bridge');
  assert.equal(canto.knobShape, 'sphere');
  assert.equal(canto.ventStyle, 'turbine');
  assert.equal(canto.seatPattern, 'quilted_diamond');
  assert.equal(canto.hasPassengerDisplay, false);

  const souverain = getCarInteriorSpec(CAR_PRESETS.bellerive_souverain);
  assert.equal(souverain.clusterTheme, 'tourbillon');
  assert.equal(souverain.trimKind, 'titanium');
  assert.equal(souverain.dashArchitecture, 'horology_bridge');
  assert.equal(souverain.hasCenterSpineY, false);

  const saker = getCarInteriorSpec(CAR_PRESETS.halden_saker);
  assert.equal(saker.shifterStyle, 'gated_billet');
  assert.equal(saker.consoleStyle, 'raised_magnesium');
  assert.equal(saker.knobShape, 'teardrop');
  assert.equal(saker.knobHex, 0xc28e5c);
  assert.equal(saker.seatPattern, 'ribbed_sport');
  assert.equal(saker.hasPassengerDisplay, false);

  const etna = getCarInteriorSpec(CAR_PRESETS.zondria_etna);
  assert.equal(etna.trimKind, 'forged_carbon');
  assert.equal(etna.ventStyle, 'hex_jet');
  assert.equal(etna.hasStarterCover, true);
  assert.equal(etna.hasPassengerDisplay, true);
  assert.equal(etna.hasCenterSpineY, true);
  assert.equal(etna.dashArchitecture, 'winged_monolith');
  assert.equal(etna.knobShape, 'pistol');
  assert.equal(etna.seatPattern, 'ribbed_sport');

  const corsa6 = getCarInteriorSpec(CAR_PRESETS.halden_corsa6);
  assert.equal(corsa6.clusterTheme, 'five_ring');
  assert.equal(corsa6.hasTrackPullStraps, true);
  assert.equal(corsa6.hasRollCage, true);
  assert.equal(corsa6.hasPassengerDisplay, false);

  const sovereign = getCarInteriorSpec(CAR_PRESETS.aureon_sovereign);
  assert.equal(sovereign.trimKind, 'walnut');
  assert.equal(sovereign.wheelStyle, 'luxury_classic');
  assert.equal(sovereign.shifterStyle, 'luxury_crest');
  assert.equal(sovereign.consoleStyle, 'grand_tunnel');
  assert.equal(sovereign.dashArchitecture, 'royal_gallery');
  assert.equal(sovereign.hasArtShowcase, true);
  assert.equal(sovereign.knobShape, 'crystal');
  assert.equal(sovereign.ventStyle, 'classic_organ');
  assert.equal(sovereign.clusterTheme, 'luxury');
  assert.equal(sovereign.seatPattern, 'quilted_diamond');
  assert.equal(sovereign.hasAmbientCanopy, true);
  assert.equal(sovereign.hasPassengerDisplay, false);

  const ardente = getCarInteriorSpec(CAR_PRESETS.veltari_ardente);
  assert.equal(ardente.clusterTheme, 'vermilion');
  assert.equal(ardente.dashArchitecture, 'dual_cowl');
  assert.equal(ardente.dialFaceHex, '#eab308');
  assert.equal(ardente.hasWheelShiftLeds, true);
  assert.equal(ardente.shifterStyle, 'gated_billet');
  assert.equal(ardente.seatPattern, 'quilted_diamond');

  const bellagio = getCarInteriorSpec(CAR_PRESETS.veltari_bellagio);
  assert.equal(bellagio.dashArchitecture, 'dual_cowl');
  assert.equal(bellagio.hasPassengerDisplay, true);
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

test('all 34 vehicles enforce distinct Hypercar, Supercar, and Luxury cabin design philosophies', () => {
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
    } else if (car.category === 'Supercar') {
      assert.equal(spec.cabinPhilosophy, 'supercar');
      assert.equal(spec.strippedDeadening, false);
      assert.equal(spec.horologyDetailLevel, 'chronograph');
      assert.equal(spec.hasDriverSightlineWing, true);
      assert.ok(spec.driverCantedYawRad <= -0.4);
      assert.equal(spec.hasRearLounge, false);
    } else {
      assert.equal(spec.cabinPhilosophy, 'luxury');
      assert.equal(spec.strippedDeadening, false);
      assert.equal(spec.horologyDetailLevel, 'executive');
      assert.equal(spec.hasRearLounge, true);
      assert.ok(spec.rearPrivacyTintOpacity >= 0.30);
      assert.ok(spec.acousticIsolationDb >= 28);
    }
  }

  assert.deepEqual(counts, {hypercar: 10, supercar: 10, luxury: 14});

  const canto = getCarInteriorSpec(CAR_PRESETS.veltari_canto);
  const corsa6 = getCarInteriorSpec(CAR_PRESETS.halden_corsa6);
  const sovereign = getCarInteriorSpec(CAR_PRESETS.aureon_sovereign);
  const bastion = getCarInteriorSpec(CAR_PRESETS.aureon_bastion);
  const colossus = getCarInteriorSpec(CAR_PRESETS.eisenhart_colossus);
  const citadel = getCarInteriorSpec(CAR_PRESETS.aureon_citadel);

  assert.equal(bastion.hasAmbientCanopy, true);
  assert.equal(bastion.hasArtShowcase, true);
  assert.equal(bastion.hasRearLounge, true);
  assert.equal(bastion.acousticIsolationDb, 41);
  assert.equal(colossus.hasAmbientCanopy, true);
  assert.equal(colossus.hasPassengerDisplay, true);
  assert.equal(colossus.acousticIsolationDb, 39);
  assert.equal(citadel.hasRearLounge, true);
  assert.equal(citadel.acousticIsolationDb, 36);

  // Supercars angle center controls strongest toward driver line of sight
  assert.ok(Math.abs(corsa6.driverCantedYawRad) > Math.abs(canto.driverCantedYawRad));
  assert.ok(Math.abs(corsa6.driverCantedYawRad) > Math.abs(sovereign.driverCantedYawRad));

  // Luxury flagships provide markedly stronger outside-world acoustic isolation
  assert.ok(sovereign.acousticIsolationDb > corsa6.acousticIsolationDb);
  assert.ok(corsa6.acousticIsolationDb > canto.acousticIsolationDb);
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
