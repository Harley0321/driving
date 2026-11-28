import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {
  SHIFTER_SLOTS,
  getCarInteriorSpec,
  stepShifterGatePosition,
} from './cockpitSpecs';

test('all 30 vehicles resolve valid interior specs with category-faithful trim and controls', () => {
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
    assert.equal(typeof spec.hasPassengerDisplay, 'boolean');
    assert.equal(typeof spec.hasStarlightRoof, 'boolean');
    assert.equal(typeof spec.hasTrackPullStraps, 'boolean');
  }
});

test('signature automotive interiors match real-world vehicle cues', () => {
  const pagani = getCarInteriorSpec(CAR_PRESETS.pagani);
  assert.equal(pagani.trimKind, 'titanium');
  assert.equal(pagani.shifterStyle, 'gated_billet');
  assert.equal(pagani.clusterTheme, 'pagani');
  assert.equal(pagani.knobShape, 'sphere');
  assert.equal(pagani.ventStyle, 'turbine');
  assert.equal(pagani.seatPattern, 'quilted_diamond');
  assert.equal(pagani.hasPassengerDisplay, false);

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
  assert.equal(lambo.knobShape, 'pistol');
  assert.equal(lambo.seatPattern, 'ribbed_sport');

  const gt3rs = getCarInteriorSpec(CAR_PRESETS.gt3rs);
  assert.equal(gt3rs.clusterTheme, 'porsche');
  assert.equal(gt3rs.hasTrackPullStraps, true);
  assert.equal(gt3rs.hasPassengerDisplay, false);

  const rolls = getCarInteriorSpec(CAR_PRESETS.rolls_phantom);
  assert.equal(rolls.trimKind, 'walnut');
  assert.equal(rolls.wheelStyle, 'luxury_classic');
  assert.equal(rolls.shifterStyle, 'luxury_crest');
  assert.equal(rolls.consoleStyle, 'grand_tunnel');
  assert.equal(rolls.knobShape, 'crystal');
  assert.equal(rolls.ventStyle, 'classic_organ');
  assert.equal(rolls.clusterTheme, 'luxury');
  assert.equal(rolls.seatPattern, 'quilted_diamond');
  assert.equal(rolls.hasStarlightRoof, true);
  assert.equal(rolls.hasPassengerDisplay, false);

  const ferrari = getCarInteriorSpec(CAR_PRESETS.ferrari);
  assert.equal(ferrari.clusterTheme, 'ferrari');
  assert.equal(ferrari.dialFaceHex, '#eab308');
  assert.equal(ferrari.hasWheelShiftLeds, true);
  assert.equal(ferrari.shifterStyle, 'gated_billet');
  assert.equal(ferrari.seatPattern, 'quilted_diamond');

  const roma = getCarInteriorSpec(CAR_PRESETS.ferrari_roma);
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
