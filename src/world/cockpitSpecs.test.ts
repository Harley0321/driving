import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ORDER, CAR_PRESETS} from '../constants';
import {getCarInteriorSpec} from './cockpitSpecs';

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
  }
});

test('signature automotive interiors match real-world vehicle cues', () => {
  const pagani = getCarInteriorSpec(CAR_PRESETS.pagani);
  assert.equal(pagani.trimKind, 'titanium');
  assert.equal(pagani.shifterStyle, 'gated_billet');
  assert.equal(pagani.clusterTheme, 'pagani');

  const carreraGt = getCarInteriorSpec(CAR_PRESETS.carreragt);
  assert.equal(carreraGt.shifterStyle, 'gated_billet');
  assert.equal(carreraGt.knobHex, 0xc28e5c);

  const rolls = getCarInteriorSpec(CAR_PRESETS.rolls_phantom);
  assert.equal(rolls.trimKind, 'walnut');
  assert.equal(rolls.wheelStyle, 'luxury_classic');
  assert.equal(rolls.shifterStyle, 'luxury_crest');
  assert.equal(rolls.clusterTheme, 'luxury');

  const ferrari = getCarInteriorSpec(CAR_PRESETS.ferrari);
  assert.equal(ferrari.clusterTheme, 'ferrari');
  assert.equal(ferrari.dialFaceHex, '#eab308');
  assert.equal(ferrari.hasWheelShiftLeds, true);
});
