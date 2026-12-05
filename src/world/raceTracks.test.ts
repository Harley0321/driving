import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RACE_TRACK_ORDER,
  RACE_TRACK_PRESETS,
  evaluateRaceTrackCurvature,
  sampleRaceTrackCurvature,
  rebaseRaceCurveFrame,
  evaluateRaceTrackElevation,
  evaluateRaceTrackOutline,
  formatRaceTrackStats,
  getRaceTrackSectorInfo,
  getTotalCircuitLengthKm,
} from './raceTracks';

test('defines all 10 original race circuits with unique names, clean branding, and valid specs', () => {
  assert.equal(RACE_TRACK_ORDER.length, 10);
  const expectedNames = [
    'Pinecrest Ring',
    'Stonecrest Circuit',
    'Sunridge Speedway',
    'Helix Loop',
    'Crestline Loop',
    'Harborline Circuit',
    'Copperline Circuit',
    'Jetstream Circuit',
    'Crosswind Circuit',
    'Pulse Circuit',
  ];
  const forbiddenTerms = [
    'spa-francorchamps',
    'nürburgring',
    'le mans',
    'suzuka',
    'bathurst',
    'interlagos',
    'laguna seca',
    'monza',
    'silverstone',
    'cota',
    'weathertech',
    'dunlop',
    'fia',
    'eau rouge',
    'corkscrew',
  ];
  const names = new Set<string>();

  for (const id of RACE_TRACK_ORDER) {
    const preset = RACE_TRACK_PRESETS[id];
    assert.ok(preset, `Missing preset for ${id}`);
    assert.ok(preset.name.length > 3);
    assert.ok(!names.has(preset.name), `Duplicate track name: ${preset.name}`);
    names.add(preset.name);
    assert.ok(preset.realLengthKm > 3 && preset.realLengthKm < 25);
    assert.ok(preset.simLengthM >= 1400 && preset.simLengthM <= 2500);
    assert.ok(preset.cornerCount >= 10);
    assert.ok(preset.defaultLaps >= 2);

    const hay = `${preset.name} ${preset.shortName} ${preset.country} ${preset.famousCorners} ${preset.summary}`.toLowerCase();
    for (const term of forbiddenTerms) {
      assert.equal(hay.includes(term), false, `${id} should not contain "${term}"`);
    }
  }

  for (const expectedName of expectedNames) {
    assert.ok(names.has(expectedName), `Missing expected circuit name: ${expectedName}`);
  }
});

test('all 10 track outlines are closed-loop, finite, and stay within the SVG viewbox', () => {
  for (const id of RACE_TRACK_ORDER) {
    const pStart = evaluateRaceTrackOutline(0, id);
    const pWrap = evaluateRaceTrackOutline(1, id);
    assert.ok(Math.abs(pStart.x - pWrap.x) < 1e-6, `${id} x did not wrap cleanly`);
    assert.ok(Math.abs(pStart.y - pWrap.y) < 1e-6, `${id} y did not wrap cleanly`);

    for (let i = 0; i < 100; i++) {
      const pt = evaluateRaceTrackOutline(i / 100, id);
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
      assert.ok(pt.x >= 20 && pt.x <= 240, `${id} x out of margin: ${pt.x}`);
      assert.ok(pt.y >= 10 && pt.y <= 114, `${id} y out of margin: ${pt.y}`);
      assert.ok(Math.hypot(pt.dx, pt.dy) > 1, `${id} degenerate tangent at ${i}%`);
    }
  }
});

test('rebases a sampled race curve frame into a moving player-local origin', () => {
  const origin = {x: 12.5, z: -8.25, yaw: 0.72};
  const expectedLocal = {x: 4.2, z: -27.5, yaw: -0.18};
  const cosYaw = Math.cos(origin.yaw);
  const sinYaw = Math.sin(origin.yaw);
  const target = {
    x: origin.x + expectedLocal.x * cosYaw + expectedLocal.z * sinYaw,
    z: origin.z - expectedLocal.x * sinYaw + expectedLocal.z * cosYaw,
    yaw: origin.yaw + expectedLocal.yaw,
  };
  const out = {x: 0, z: 0, yaw: 0};
  const result = rebaseRaceCurveFrame(target, origin, out);

  assert.equal(result, out);
  assert.ok(Math.abs(result.x - expectedLocal.x) < 1e-6);
  assert.ok(Math.abs(result.z - expectedLocal.z) < 1e-6);
  assert.ok(Math.abs(result.yaw - expectedLocal.yaw) < 1e-6);
});

test('elevation and curvature are periodic at loop boundary and corner sector info resolves', () => {
  for (const id of RACE_TRACK_ORDER) {
    const len = RACE_TRACK_PRESETS[id].simLengthM;
    const elev0 = evaluateRaceTrackElevation(0, id);
    const elevEnd = evaluateRaceTrackElevation(len, id);
    assert.ok(Math.abs(elev0 - elevEnd) < 1e-6, `${id} elevation seam mismatch`);

    const curv0 = evaluateRaceTrackCurvature(0, id);
    const curvEnd = evaluateRaceTrackCurvature(len, id);
    assert.ok(Math.abs(curv0 - curvEnd) < 1e-6, `${id} curvature seam mismatch`);

    let maxAbsCurv = 0;
    for (let s = 0; s < len; s += 20) {
      const c = evaluateRaceTrackCurvature(s, id);
      assert.ok(Number.isFinite(c));
      maxAbsCurv = Math.max(maxAbsCurv, Math.abs(c));
    }
    assert.ok(maxAbsCurv > 0.008, `${id} should have meaningful corner curvature`);

    const sector = getRaceTrackSectorInfo(len * 0.1, id);
    assert.ok(sector.cornerName.length > 0);
    assert.ok(sector.advisory.length > 0);
  }
});

test('sampled curvature stays accurate and continuous across all circuit lap seams', () => {
  for (const id of RACE_TRACK_ORDER) {
    const lengthM = RACE_TRACK_PRESETS[id].simLengthM;
    for (let s = -lengthM * 1.25; s < lengthM * 1.75; s += 0.73) {
      const expected = evaluateRaceTrackCurvature(s, id);
      const sampled = sampleRaceTrackCurvature(s, id);
      assert.ok(
        Math.abs(sampled - expected) < 0.00002,
        `${id} sampled curvature drift at ${s.toFixed(2)}m: ${sampled} vs ${expected}`
      );
    }

    for (const seamS of [-lengthM - 0.25, -0.01, 0, 0.01, lengthM - 0.01, lengthM, lengthM + 0.01]) {
      const direct = evaluateRaceTrackCurvature(seamS, id);
      const sampled = sampleRaceTrackCurvature(seamS, id);
      assert.ok(Math.abs(sampled - direct) < 0.00002, `${id} curvature seam mismatch at ${seamS}`);
    }
  }
  assert.equal(sampleRaceTrackCurvature(Number.NaN, 'spa'), 0);
});

test('computes and formats total circuit track length in kilometers for all tracks', () => {
  assert.ok(Math.abs(getTotalCircuitLengthKm(RACE_TRACK_PRESETS.spa) - 21.012) < 1e-6);
  assert.ok(
    Math.abs(getTotalCircuitLengthKm(RACE_TRACK_PRESETS.nurburgring) - 41.664) < 1e-6
  );

  const spaStats = formatRaceTrackStats(RACE_TRACK_PRESETS.spa);
  assert.equal(spaStats.totalLine, '21.01 km total · 3 laps');
  assert.equal(spaStats.detailLine, '7.00 km/lap · 19T · 102m↑');

  const ringStats = formatRaceTrackStats(RACE_TRACK_PRESETS.nurburgring);
  assert.equal(ringStats.totalLine, '41.66 km total · 2 laps');
  assert.equal(ringStats.detailLine, '20.83 km/lap · 73T · 300m↑');

  for (const id of RACE_TRACK_ORDER) {
    const preset = RACE_TRACK_PRESETS[id];
    const totalKm = getTotalCircuitLengthKm(preset);
    assert.equal(totalKm, preset.realLengthKm * preset.defaultLaps);
    const formatted = formatRaceTrackStats(preset);
    assert.ok(formatted.totalLine.includes(`${totalKm.toFixed(2)} km total`));
    assert.ok(formatted.detailLine.includes(`${preset.realLengthKm.toFixed(2)} km/lap`));
  }
});



test('race track queries fall back safely on malformed track identifiers and coordinates', () => {
  const invalidTrack = 'invalid-track' as unknown as (typeof RACE_TRACK_ORDER)[number];
  const fallback = evaluateRaceTrackOutline(0.25, 'spa');
  const invalidOutline = evaluateRaceTrackOutline(Number.NaN, invalidTrack);
  assert.deepEqual(invalidOutline, evaluateRaceTrackOutline(0, 'spa'));
  assert.ok([invalidOutline.x, invalidOutline.y, invalidOutline.dx, invalidOutline.dy].every(Number.isFinite));

  assert.equal(evaluateRaceTrackElevation(Number.NaN, 'spa'), 0);
  assert.equal(evaluateRaceTrackElevation(100, invalidTrack), evaluateRaceTrackElevation(100, 'spa'));
  assert.equal(evaluateRaceTrackCurvature(Number.POSITIVE_INFINITY, 'spa'), 0);
  assert.equal(evaluateRaceTrackCurvature(120, invalidTrack), evaluateRaceTrackCurvature(120, 'spa'));
  assert.equal(sampleRaceTrackCurvature(Number.NEGATIVE_INFINITY, 'spa'), 0);
  assert.equal(sampleRaceTrackCurvature(120, invalidTrack), sampleRaceTrackCurvature(120, 'spa'));
  assert.deepEqual(getRaceTrackSectorInfo(Number.NaN, 'spa'), {
    cornerName: 'Main Straight · Full Throttle',
    advisory: 'Clean Slipstream Sector',
    upcomingCurvature: 0.002,
  });
  assert.deepEqual(
    getRaceTrackSectorInfo(150, invalidTrack),
    getRaceTrackSectorInfo(150, 'spa')
  );
  assert.ok(Number.isFinite(fallback.x));
});

test('rebaseRaceCurveFrame wraps yaw to the shortest continuous angular difference', () => {
  const out = {x: 0, z: 0, yaw: 0};
  rebaseRaceCurveFrame(
    {x: 1, z: 2, yaw: -Math.PI + 0.02},
    {x: 0, z: 0, yaw: Math.PI - 0.02},
    out
  );
  assert.ok(Math.abs(out.yaw - 0.04) < 1e-6);

  rebaseRaceCurveFrame(
    {x: Number.NaN, z: Number.POSITIVE_INFINITY, yaw: Number.NaN},
    {x: Number.NaN, z: 0, yaw: Number.NaN},
    out
  );
  assert.deepEqual(out, {x: 0, z: 0, yaw: 0});
});
