import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRaceTelemetrySnapshot,
  createRaceState,
  selectRaceRoster,
  stepRaceFlow,
} from './raceFlow';

test('selectRaceRoster respects mixed and class-specific filters across Hypercar, Supercar, JDM, Luxury', () => {
  const mixed = selectRaceRoster('mixed', 'veltari_solen', 12);
  assert.equal(mixed.length, 12);
  const categories = new Set(mixed.map((c) => c.category));
  assert.ok(categories.has('Hypercar'));
  assert.ok(categories.has('Supercar'));
  assert.ok(categories.has('JDM'));
  assert.ok(categories.has('Luxury'));
  assert.ok(mixed.every((c) => c.id !== 'veltari_solen'));

  const hypers = selectRaceRoster('Hypercar', 'nordmark_skagen', 6);
  assert.ok(hypers.every((c) => c.category === 'Hypercar' && c.id !== 'nordmark_skagen'));

  const supers = selectRaceRoster('Supercar', 'veltari_rubino', 6);
  assert.ok(supers.every((c) => c.category === 'Supercar' && c.id !== 'veltari_rubino'));

  const jdm = selectRaceRoster('JDM', 'shiden_kaze_r2', 6);
  assert.ok(jdm.every((c) => c.category === 'JDM' && c.id !== 'shiden_kaze_r2'));

  const lux = selectRaceRoster('Luxury', 'margrave_belgravia', 6);
  assert.ok(lux.every((c) => c.category === 'Luxury' && c.id !== 'margrave_belgravia'));
});

test('5-light start countdown transitions to green and launches AI grid', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 6);
  assert.equal(race.raceStarted, false);
  assert.equal(race.opponents.length, 6);
  assert.equal(race.playerPosition, 7);

  // Step through countdown while player is stationary
  for (let i = 0; i < 40; i++) {
    stepRaceFlow(race, {s: 0, lateral: 0, speedMs: 0}, 0.1);
  }
  assert.equal(race.raceStarted, true);
  assert.equal(race.lightsLit, 0);

  // AI racers should accelerate cleanly once green lights out
  for (let i = 0; i < 20; i++) {
    stepRaceFlow(race, {s: 0, lateral: 0, speedMs: 0}, 0.1);
  }
  assert.ok(race.opponents.every((ai) => ai.currentSpeedMs > 10));
});

test('overtaking fast player improves live standing and completes laps cleanly', () => {
  const race = createRaceState('laguna_seca', 'Luxury', 'veltari_solen', 4);
  race.raceStarted = true;
  race.countdownSec = 0;
  race.lightsLit = 0;

  // Move player aggressively down the track past all grid opponents
  let s = 0;
  for (let step = 0; step < 30; step++) {
    s += 8;
    stepRaceFlow(race, {s, lateral: -3.2, speedMs: 75}, 0.1);
  }
  assert.equal(race.playerPosition, 1);

  // Advance smoothly in realistic frame steps past lap 1 finish (simLengthM = 1440 for Laguna Seca)
  const L = race.loopLengthM;
  while (s < L - 5) {
    s = Math.min(L - 5, s + 25);
    stepRaceFlow(race, {s, lateral: 0, speedMs: 75}, 0.1);
  }
  stepRaceFlow(race, {s: L + 8, lateral: 0, speedMs: 75}, 0.1);
  assert.equal(race.playerLap, 2);
  assert.ok(race.previousLapTimeSec !== null);
  assert.ok(race.bestLapTimeSec !== null);
  assert.equal(race.previousLapTimeSec, race.bestLapTimeSec);

  const lap1Time = race.bestLapTimeSec!;
  const snapLap2 = buildRaceTelemetrySnapshot(race, L + 8);
  assert.equal(snapLap2.trackId, 'laguna_seca');
  assert.equal(snapLap2.lap, 2);
  assert.equal(snapLap2.position, 1);
  assert.equal(snapLap2.totalRacers, 5);
  assert.equal(snapLap2.previousLapTimeSec, lap1Time);
  assert.equal(snapLap2.bestLapTimeSec, lap1Time);
  assert.equal(snapLap2.lastLapDeltaSec, null);

  // Complete Lap 2 more slowly: liveDeltaSec turns negative (slower) mid-lap,
  // previousLapTimeSec updates, bestLapTimeSec remains lap1Time
  while (s < 2 * L - 5) {
    s = Math.min(2 * L - 5, s + 12);
    stepRaceFlow(race, {s, lateral: 0, speedMs: 45}, 0.1);
  }
  assert.ok((race.liveDeltaSec ?? 0) < 0);
  stepRaceFlow(race, {s: 2 * L + 8, lateral: 0, speedMs: 45}, 0.1);
  assert.equal(race.playerLap, 3);
  assert.ok((race.previousLapTimeSec ?? 0) > lap1Time);
  assert.equal(race.bestLapTimeSec, lap1Time);
  assert.ok((race.lastLapDeltaSec ?? 0) < 0);

  // Complete final Lap 3 faster (~5.2s, > 4s guard and faster than Lap 1):
  while (s < 3 * L - 5) {
    s = Math.min(3 * L - 5, s + 28);
    stepRaceFlow(race, {s, lateral: 0, speedMs: 95}, 0.1);
  }
  assert.ok((race.liveDeltaSec ?? 0) > 0);
  stepRaceFlow(race, {s: 3 * L + 8, lateral: 0, speedMs: 95}, 0.1);
  assert.equal(race.raceFinished, true);
  const lap3Time = race.previousLapTimeSec!;
  assert.ok(lap3Time < lap1Time);
  assert.equal(race.bestLapTimeSec, lap3Time);
  assert.ok((race.lastLapDeltaSec ?? 0) > 0);
  assert.equal(race.liveDeltaSec, null);

  // Coasting past finish must preserve final previous and best lap times
  stepRaceFlow(race, {s: 4 * L + 12, lateral: 0, speedMs: 40}, 0.1);
  assert.equal(race.previousLapTimeSec, lap3Time);
  assert.equal(race.bestLapTimeSec, lap3Time);
  assert.equal(race.winnerIsPlayer, true);
  assert.equal(race.winnerName, 'You');
  assert.equal(race.standings.length, 5);
  assert.equal(race.standings[0].position, 1);
  assert.equal(race.standings[0].isPlayer, true);
  assert.equal(race.standings[0].gapSec, 0);
});

test('race finish recognizes an AI opponent as P1 winner when AI finishes first', () => {
  const race = createRaceState('spa', 'Hypercar', 'veltari_rubino', 4, 1);
  assert.equal(race.totalLaps, 1);
  race.raceStarted = true;
  race.countdownSec = 0;
  race.lightsLit = 0;

  // Give AI #0 a fast finish across 1 lap before the player reaches the checkered line
  const L = race.loopLengthM;
  for (let step = 0; step < 30; step++) {
    stepRaceFlow(race, {s: Math.min(L - 40, step * 5), lateral: 0, speedMs: 12}, 0.1);
    if (step === 10) {
      race.opponents[0].totalProgressM = L + 5;
      race.opponents[0].s = 5;
    }
  }

  // Player finishes after AI #0
  const playerStart = race.playerProgressM;
  for (let step = 1; step <= 10; step++) {
    const s = playerStart + ((L + 10 - playerStart) * step) / 10;
    stepRaceFlow(race, {s, lateral: 0, speedMs: 50}, 0.1);
  }

  assert.equal(race.raceFinished, true);
  const snap = buildRaceTelemetrySnapshot(race, L + 10);
  assert.equal(snap.winnerIsPlayer, false);
  assert.equal(snap.winnerName, race.opponents[0].racerName);
  assert.equal(snap.standings[0].position, 1);
  assert.equal(snap.standings[0].isPlayer, false);
  const playerRow = snap.standings.find((row) => row.isPlayer);
  assert.ok(playerRow && playerRow.position >= 2);
  assert.ok(playerRow.gapSec > 0);
});
