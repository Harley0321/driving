import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRaceTelemetrySnapshot,
  createRaceState,
  selectRaceRoster,
  stepRaceFlow,
} from './raceFlow';

test('selectRaceRoster respects mixed and class-specific filters across Hypercar, Supercar, Luxury', () => {
  const mixed = selectRaceRoster('mixed', 'pagani', 9);
  assert.equal(mixed.length, 9);
  const categories = new Set(mixed.map((c) => c.category));
  assert.ok(categories.has('Hypercar'));
  assert.ok(categories.has('Supercar'));
  assert.ok(categories.has('Luxury'));
  assert.ok(mixed.every((c) => c.id !== 'pagani'));

  const hypers = selectRaceRoster('Hypercar', 'koenigsegg', 6);
  assert.ok(hypers.every((c) => c.category === 'Hypercar' && c.id !== 'koenigsegg'));

  const supers = selectRaceRoster('Supercar', 'ferrari', 6);
  assert.ok(supers.every((c) => c.category === 'Supercar' && c.id !== 'ferrari'));

  const lux = selectRaceRoster('Luxury', 'rolls_ghost', 6);
  assert.ok(lux.every((c) => c.category === 'Luxury' && c.id !== 'rolls_ghost'));
});

test('5-light start countdown transitions to green and launches AI grid', () => {
  const race = createRaceState('spa', 'mixed', 'pagani', 6);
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
  const race = createRaceState('laguna_seca', 'Luxury', 'pagani', 4);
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

  // Complete Lap 2 more slowly: previousLapTimeSec updates, bestLapTimeSec remains lap1Time
  while (s < 2 * L - 5) {
    s = Math.min(2 * L - 5, s + 12);
    stepRaceFlow(race, {s, lateral: 0, speedMs: 45}, 0.1);
  }
  stepRaceFlow(race, {s: 2 * L + 8, lateral: 0, speedMs: 45}, 0.1);
  assert.equal(race.playerLap, 3);
  assert.ok((race.previousLapTimeSec ?? 0) > lap1Time);
  assert.equal(race.bestLapTimeSec, lap1Time);

  // Complete final Lap 3 faster (~5.2s, > 4s guard and faster than Lap 1):
  while (s < 3 * L - 5) {
    s = Math.min(3 * L - 5, s + 28);
    stepRaceFlow(race, {s, lateral: 0, speedMs: 95}, 0.1);
  }
  stepRaceFlow(race, {s: 3 * L + 8, lateral: 0, speedMs: 95}, 0.1);
  assert.equal(race.raceFinished, true);
  const lap3Time = race.previousLapTimeSec!;
  assert.ok(lap3Time < lap1Time);
  assert.equal(race.bestLapTimeSec, lap3Time);

  // Coasting past finish must preserve final previous and best lap times
  stepRaceFlow(race, {s: 4 * L + 12, lateral: 0, speedMs: 40}, 0.1);
  assert.equal(race.previousLapTimeSec, lap3Time);
  assert.equal(race.bestLapTimeSec, lap3Time);
});
