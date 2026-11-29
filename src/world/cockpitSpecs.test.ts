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
    assert.equal(typeof spec.hasStarlightRoof, 'boolean');
    assert.equal(typeof spec.hasTrackPullStraps, 'boolean');
    assert.equal(typeof spec.hasGalleryGlass, 'boolean');
    assert.equal(typeof spec.hasCenterSpineY, 'boolean');
    assert.equal(typeof spec.hasRollCage, 'boolean');
  }
});

test('signature automotive interiors match real-world vehicle cues', () => {
  const pagani = getCarInteriorSpec(CAR_PRESETS.pagani);
  assert.equal(pagani.trimKind, 'titanium');
  assert.equal(pagani.shifterStyle, 'gated_billet');
  assert.equal(pagani.clusterTheme, 'pagani');
  assert.equal(pagani.dashArchitecture, 'horology_bridge');
  assert.equal(pagani.knobShape, 'sphere');
  assert.equal(pagani.ventStyle, 'turbine');
  assert.equal(pagani.seatPattern, 'quilted_diamond');
  assert.equal(pagani.hasPassengerDisplay, false);

  const bugatti = getCarInteriorSpec(CAR_PRESETS.bugatti);
  assert.equal(bugatti.clusterTheme, 'bugatti');
  assert.equal(bugatti.trimKind, 'titanium');
  assert.equal(bugatti.dashArchitecture, 'horology_bridge');
  assert.equal(bugatti.hasCenterSpineY, false);

  const carreraGt = getCarInteriorSpec(CAR_PRESETS.carreragt);
  assert.equal(carreraGt.shifterStyle, 'gated_billet');
  assert.equal(carreraGt.consoleStyle, 'raised_magnesium');
  assert.equal(carreraGt.knobShape, 'teardrop');
  assert.equal(carreraGt.knobHex, 0xc28e5c);
  assert.equal(carreraGt.seatPattern, 'ribbed_sport');
  assert.equal(carreraGt.hasPassengerDisplay, false);

  const lambo = getCarInteriorSpec(CAR_PRESETS.lamborghini);
  assert.equal(lambo.trimKind, 'forged_carbon');
  assert.equal(lambo.ventStyle, 'hex_jet');
  assert.equal(lambo.hasStarterCover, true);
  assert.equal(lambo.hasPassengerDisplay, true);
  assert.equal(lambo.hasCenterSpineY, true);
  assert.equal(lambo.dashArchitecture, 'winged_monolith');
  assert.equal(lambo.knobShape, 'pistol');
  assert.equal(lambo.seatPattern, 'ribbed_sport');

  const gt3rs = getCarInteriorSpec(CAR_PRESETS.gt3rs);
  assert.equal(gt3rs.clusterTheme, 'porsche');
  assert.equal(gt3rs.hasTrackPullStraps, true);
  assert.equal(gt3rs.hasRollCage, true);
  assert.equal(gt3rs.hasPassengerDisplay, false);

  const rolls = getCarInteriorSpec(CAR_PRESETS.rolls_phantom);
  assert.equal(rolls.trimKind, 'walnut');
  assert.equal(rolls.wheelStyle, 'luxury_classic');
  assert.equal(rolls.shifterStyle, 'luxury_crest');
  assert.equal(rolls.consoleStyle, 'grand_tunnel');
  assert.equal(rolls.dashArchitecture, 'royal_gallery');
  assert.equal(rolls.hasGalleryGlass, true);
  assert.equal(rolls.knobShape, 'crystal');
  assert.equal(rolls.ventStyle, 'classic_organ');
  assert.equal(rolls.clusterTheme, 'luxury');
  assert.equal(rolls.seatPattern, 'quilted_diamond');
  assert.equal(rolls.hasStarlightRoof, true);
  assert.equal(rolls.hasPassengerDisplay, false);

  const ferrari = getCarInteriorSpec(CAR_PRESETS.ferrari);
  assert.equal(ferrari.clusterTheme, 'ferrari');
  assert.equal(ferrari.dashArchitecture, 'dual_cowl');
  assert.equal(ferrari.dialFaceHex, '#eab308');
  assert.equal(ferrari.hasWheelShiftLeds, true);
  assert.equal(ferrari.shifterStyle, 'gated_billet');
  assert.equal(ferrari.seatPattern, 'quilted_diamond');

  const roma = getCarInteriorSpec(CAR_PRESETS.ferrari_roma);
  assert.equal(roma.dashArchitecture, 'dual_cowl');
  assert.equal(roma.hasPassengerDisplay, true);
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

test('all 33 vehicles enforce distinct Hypercar, Supercar, and Luxury cabin design philosophies', () => {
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

  assert.deepEqual(counts, {hypercar: 10, supercar: 10, luxury: 13});

  const pagani = getCarInteriorSpec(CAR_PRESETS.pagani);
  const gt3rs = getCarInteriorSpec(CAR_PRESETS.gt3rs);
  const phantom = getCarInteriorSpec(CAR_PRESETS.rolls_phantom);
  const cullinan = getCarInteriorSpec(CAR_PRESETS.rolls_cullinan);
  const gls600 = getCarInteriorSpec(CAR_PRESETS.maybach_gls600);
  const bentayga = getCarInteriorSpec(CAR_PRESETS.bentley_bentayga);

  assert.equal(cullinan.hasStarlightRoof, true);
  assert.equal(cullinan.hasGalleryGlass, true);
  assert.equal(cullinan.hasRearLounge, true);
  assert.equal(cullinan.acousticIsolationDb, 41);
  assert.equal(gls600.hasStarlightRoof, true);
  assert.equal(gls600.hasPassengerDisplay, true);
  assert.equal(gls600.acousticIsolationDb, 39);
  assert.equal(bentayga.hasRearLounge, true);
  assert.equal(bentayga.acousticIsolationDb, 36);

  // Supercars angle center controls strongest toward driver line of sight
  assert.ok(Math.abs(gt3rs.driverCantedYawRad) > Math.abs(pagani.driverCantedYawRad));
  assert.ok(Math.abs(gt3rs.driverCantedYawRad) > Math.abs(phantom.driverCantedYawRad));

  // Luxury flagships provide markedly stronger outside-world acoustic isolation
  assert.ok(phantom.acousticIsolationDb > gt3rs.acousticIsolationDb);
  assert.ok(gt3rs.acousticIsolationDb > pagani.acousticIsolationDb);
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
