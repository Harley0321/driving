import test from 'node:test';
import assert from 'node:assert/strict';
import {RACE_TRACK_ORDER, RACE_TRACK_PRESETS} from './raceTracks';
import {DRAG_STRIP_LOOP_M} from './raceFlow';
import {
  clampCurvedLateralOffset,
  computeContinuousWingY,
  computeSlopeAlignedSideRotX,
  wrapCorridorRel,
} from './raceGeometry';

test('wrapCorridorRel stays strictly continuous across Start/Finish lap crossings on all tracks', () => {
  const trackLoops = [
    ...RACE_TRACK_ORDER.map((id) => RACE_TRACK_PRESETS[id].simLengthM),
    DRAG_STRIP_LOOP_M,
  ];
  const corridors = [
    {len: 480, behind: 80, base: 12},
    {len: 160, behind: 28, base: 74.5},
    {len: 80, behind: 16, base: 31.2},
  ];

  for (const loopLen of trackLoops) {
    for (const c of corridors) {
      const before = wrapCorridorRel(c.base, loopLen - 0.05, c.len, c.behind);
      const after = wrapCorridorRel(c.base, loopLen + 0.05, c.len, c.behind);
      let stepDelta = after - before;
      // Only a corridor wrap jump of +/-c.len when an object exits behind -> ahead is valid;
      // mid-view objects ahead of the car must change by exactly -0.10m!
      if (Math.abs(stepDelta) > c.len * 0.5) {
        stepDelta = stepDelta > 0 ? stepDelta - c.len : stepDelta + c.len;
      }
      assert.ok(
        Math.abs(stepDelta - -0.1) < 1e-6,
        `Expected continuous -0.10m shift across loopLen=${loopLen} corridor=${c.len}, got ${stepDelta}`
      );
    }
  }
});

test('clampCurvedLateralOffset prevents inner-corner inversion on tight hairpins', () => {
  const hairpinRight = 0.017; // R = 58.82m (tight circuit hairpin curvature magnitude)
  const insideRight = clampCurvedLateralOffset(153.75, 1, hairpinRight);
  assert.ok(insideRight < 1 / hairpinRight, 'Inside terrain wing must remain inside curvature radius');
  assert.ok(insideRight > 40);

  // Outside of the right-hand corner must NOT be clamped
  const outsideLeft = clampCurvedLateralOffset(153.75, -1, hairpinRight);
  assert.equal(outsideLeft, 153.75);

  // Left-hand hairpin clamps left side only
  const hairpinLeft = -0.016;
  assert.ok(clampCurvedLateralOffset(153.75, -1, hairpinLeft) < 1 / Math.abs(hairpinLeft));
  assert.equal(clampCurvedLateralOffset(153.75, 1, hairpinLeft), 153.75);
});

test('computeSlopeAlignedSideRotX opposes sign on opposite road sides for 180-deg Y-flipped meshes', () => {
  const grade = 0.14;
  assert.equal(computeSlopeAlignedSideRotX(grade, 1), grade);
  assert.equal(computeSlopeAlignedSideRotX(grade, -1), -grade);
  assert.equal(computeSlopeAlignedSideRotX(0, -1), -0);
});

test('computeContinuousWingY stitches cleanly to berm outer edge height', () => {
  const edgeY = 2.4;
  const innerY = computeContinuousWingY(23.75, 23.75, 130, edgeY, 'mountain_cliff', 0.25);
  assert.equal(innerY, edgeY);
  const outerY = computeContinuousWingY(153.75, 23.75, 130, edgeY, 'mountain_cliff', 0.25);
  assert.ok(Number.isFinite(outerY));
});


test('race geometry placement helpers remain finite when frame data is malformed', () => {
  assert.ok(Number.isFinite(wrapCorridorRel(Number.NaN, 100, 0, Number.NaN)));
  assert.ok(Number.isFinite(wrapCorridorRel(20, Number.POSITIVE_INFINITY, 480, 80)));
  assert.equal(clampCurvedLateralOffset(Number.NaN, 1, 0.02), 0);
  assert.ok(Number.isFinite(clampCurvedLateralOffset(150, -1, Number.NaN)));
  assert.equal(computeSlopeAlignedSideRotX(Number.NaN, 1), 0);
  assert.ok(
    Number.isFinite(
      computeContinuousWingY(
        Number.NaN,
        23.75,
        Number.POSITIVE_INFINITY,
        Number.NaN,
        'mountain_cliff',
        Number.NaN
      )
    )
  );
});
