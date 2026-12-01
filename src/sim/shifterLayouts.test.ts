import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER} from '../constants';
import type {Gear} from '../types';
import {
  SHIFTER_LAYOUT_FAMILIES,
  getCarShifterLayout,
  getLayoutSlot2D,
  getLayoutSlot3D,
  isValidGearForLayout,
  type ShifterLayoutFamilyId,
} from './shifterLayouts';

test('all 34 cars map to an authentic H-pattern layout with unique coordinates for R, N, and all forward gears', () => {
  assert.equal(CAR_ORDER.length, 34);
  const seenFamilies = new Set<string>();

  for (const carId of CAR_ORDER) {
    const layout = getCarShifterLayout(carId);
    seenFamilies.add(layout.id);

    assert.ok(
      layout.forwardGears === 5 ||
        layout.forwardGears === 6 ||
        layout.forwardGears === 7,
      `${carId} forwardGears=${layout.forwardGears}`
    );

    const expectedGears: Gear[] = [-1, 0];
    for (let g = 1; g <= layout.forwardGears; g++) {
      expectedGears.push(g as Gear);
    }

    const seenPositions = new Set<string>();
    for (const g of expectedGears) {
      assert.equal(
        isValidGearForLayout(g, layout),
        true,
        `${carId} missing gear ${g}`
      );
      const s2d = getLayoutSlot2D(layout, g);
      const s3d = getLayoutSlot3D(layout, g);
      const key = `${s2d.x.toFixed(3)},${s2d.y.toFixed(3)}`;
      assert.ok(!seenPositions.has(key), `${carId} duplicate slot at ${key}`);
      seenPositions.add(key);
      assert.ok(Math.abs(s2d.x) <= 0.85, `${carId} 2d x out of bounds`);
      assert.ok(Math.abs(s3d.x) <= 0.06, `${carId} 3d x out of bounds`);
    }

    // Invalid high gears (e.g. 6/7 on 5-speed, 7 on 6-speed) are rejected
    for (let g = layout.forwardGears + 1; g <= 7; g++) {
      assert.equal(
        isValidGearForLayout(g as Gear, layout),
        false,
        `${carId} should not support gear ${g}`
      );
    }
  }

  // All 6 distinct gearbox families are represented across the fleet
  for (const fam of Object.keys(SHIFTER_LAYOUT_FAMILIES) as ShifterLayoutFamilyId[]) {
    assert.ok(seenFamilies.has(fam), `unused layout family ${fam}`);
  }
});

test('Pagani Utopia uses authentic 7-speed dogleg with R top-left and 1st bottom-left', () => {
  const pagani = getCarShifterLayout('pagani');
  assert.equal(pagani.forwardGears, 7);
  assert.equal(pagani.doglegFirst, true);
  assert.equal(pagani.reversePlacement, 'top-left');
  assert.equal(pagani.columns[0].top, -1);
  assert.equal(pagani.columns[0].bottom, 1);
  assert.equal(pagani.columns[1].top, 2);
  assert.equal(pagani.columns[1].bottom, 3);
  assert.equal(pagani.columns[3].top, 6);
  assert.equal(pagani.columns[3].bottom, 7);
});

test('Carrera GT uses 6-speed with top-left Reverse lockout and Corvette Z06 uses 7-speed Tremec H-pattern', () => {
  const cgt = getCarShifterLayout('carreragt');
  assert.equal(cgt.forwardGears, 6);
  assert.equal(cgt.reversePlacement, 'top-left');
  assert.equal(cgt.columns[0].top, -1);
  assert.equal(cgt.columns[0].bottom, null);
  assert.equal(cgt.columns[1].top, 1);

  const z06 = getCarShifterLayout('corvette_z06');
  assert.equal(z06.forwardGears, 7);
  assert.equal(z06.reversePlacement, 'bottom-right');
  assert.equal(z06.columns[3].top, 7);
  assert.equal(z06.columns[3].bottom, -1);
});
