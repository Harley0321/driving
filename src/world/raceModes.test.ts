import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RACE_DIFFICULTIES,
  RACE_DIFFICULTY_SPECS,
  RACE_MODE_ORDER,
  RACE_MODE_SPECS,
  RACE_PROGRESSION_STORAGE_KEY,
  buildTournamentTrackSequence,
  createDefaultRaceProgression,
  getBestLapKey,
  getBestModeTrackKey,
  getRaceModeSpec,
  loadRaceProgression,
  recordRaceOutcome,
} from './raceModes';
import {buildRaceTelemetrySnapshot, createRaceState} from './raceFlow';

test('all 12 required competition modes are registered with valid specs and rewards', () => {
  assert.equal(RACE_MODE_ORDER.length, 12);
  const expectedIds = [
    'last_car_standing',
    'speed_trap',
    'checkpoint_rush',
    'showdown_1v1',
    'drift_king',
    'pursuit_escape',
    'time_attack',
    'circuit',
    'sprint',
    'drag',
    'elimination',
    'tournament',
  ];
  assert.deepEqual(RACE_MODE_ORDER, expectedIds);

  for (const id of RACE_MODE_ORDER) {
    const spec = RACE_MODE_SPECS[id];
    assert.ok(spec);
    assert.equal(spec.id, id);
    assert.equal(spec.iconId, id);
    assert.ok(spec.name.length > 0);
    assert.ok(spec.shortDesc.length >= 10 && spec.shortDesc.length <= 60);
    assert.ok(spec.rules.length > 15);
    assert.ok(spec.winRewardCredits > spec.baseRewardCredits);
    assert.ok(spec.defaultLaps >= 1);
  }

  for (const diff of RACE_DIFFICULTIES) {
    assert.ok(RACE_DIFFICULTY_SPECS[diff].rewardMultiplier >= 1.0);
  }
  assert.ok(
    RACE_DIFFICULTY_SPECS.legend.aiSpeedScale > RACE_DIFFICULTY_SPECS.pro.aiSpeedScale &&
      RACE_DIFFICULTY_SPECS.pro.aiSpeedScale > RACE_DIFFICULTY_SPECS.rookie.aiSpeedScale
  );
});

test('tournament track sequence returns 3 distinct tracks starting from selected track', () => {
  const seq = buildTournamentTrackSequence('monza');
  assert.equal(seq.length, 3);
  assert.equal(seq[0], 'monza');
  assert.equal(new Set(seq).size, 3);
});

test('recordRaceOutcome awards credits, trophies, track+car best lap, drift record, and trap record', () => {
  const prog = createDefaultRaceProgression();

  // 1. Time Attack PB
  const ta = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'time_attack',
    difficulty: 'pro',
  });
  ta.raceStarted = true;
  ta.raceFinished = true;
  ta.winnerIsPlayer = true;
  ta.winnerName = 'You';
  ta.bestLapTimeSec = 24.56;
  ta.playerFinishTimeSec = 50.12;
  const taSnap = buildRaceTelemetrySnapshot(ta, 100);
  const taReward = recordRaceOutcome(prog, taSnap, 'veltari_solen');

  assert.equal(taReward.winRecorded, true);
  assert.equal(taReward.trophyEarned, true);
  assert.equal(taReward.isNewBestTime, true);
  assert.ok(taReward.creditsEarned > RACE_MODE_SPECS.time_attack.winRewardCredits);
  assert.equal(prog.bestLapByTrackCar[getBestLapKey('spa', 'veltari_solen')], 24.56);
  assert.equal(prog.winsByMode.time_attack, 1);
  assert.equal(prog.trophies, 1);

  // 2. Drift King best score
  const dk = createRaceState('suzuka', 'JDM', 'asagiri_hayate_drift', undefined, undefined, {
    modeId: 'drift_king',
    difficulty: 'legend',
  });
  dk.raceStarted = true;
  dk.raceFinished = true;
  dk.winnerIsPlayer = true;
  dk.driftScore = 18450;
  const dkSnap = buildRaceTelemetrySnapshot(dk, 200);
  const dkReward = recordRaceOutcome(prog, dkSnap, 'asagiri_hayate_drift');
  assert.equal(dkReward.isNewBestDrift, true);
  assert.equal(prog.bestDriftScoreByTrack.suzuka, 18450);
  assert.equal(prog.bestDriftScoreOverall, 18450);

  // 3. Speed Trap radar record & failed Pursuit Escape attempt
  const st = createRaceState('monza', 'Hypercar', 'veltari_rubino', undefined, undefined, {
    modeId: 'speed_trap',
    difficulty: 'pro',
  });
  st.raceStarted = true;
  st.raceFinished = true;
  st.winnerIsPlayer = true;
  st.finalTrapSpeedKmh = 342;
  st.peakTrapSpeedKmh = 342;
  st.playerFinishTimeSec = 19.8;
  const stSnap = buildRaceTelemetrySnapshot(st, 300);
  const stReward = recordRaceOutcome(prog, stSnap, 'veltari_rubino');
  assert.equal(stReward.isNewBestSpeed, true);
  assert.equal(prog.bestSpeedTrapKmh, 342);
  assert.equal(prog.bestTimeByModeTrack[getBestModeTrackKey('speed_trap', 'monza')], 19.8);

  const pe = createRaceState('interlagos', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'pursuit_escape',
    difficulty: 'rookie',
  });
  pe.raceStarted = true;
  pe.raceFinished = true;
  pe.raceFailed = true;
  pe.winnerIsPlayer = false;
  pe.failReason = 'Intercepted & pinned by Pursuit units!';
  const peSnap = buildRaceTelemetrySnapshot(pe, 50);
  const winsBeforeFail = prog.winsTotal;
  const peReward = recordRaceOutcome(prog, peSnap, 'veltari_solen');
  assert.equal(peReward.winRecorded, false);
  assert.equal(peReward.trophyEarned, false);
  assert.ok(peReward.creditsEarned > 0);
  assert.equal(prog.winsTotal, winsBeforeFail);
  assert.ok(getRaceModeSpec('tournament').isSeries);
});

test('recordRaceOutcome advances Showdown 1v1 and Tournament rounds cleanly and resets after completion or failure', () => {
  const prog = createDefaultRaceProgression();

  // Showdown Round 1 win -> advances to Round 2
  const sd1 = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'showdown_1v1',
    seriesRound: 1,
    seriesTotalRounds: 3,
  });
  sd1.raceStarted = true;
  sd1.raceFinished = true;
  sd1.winnerIsPlayer = true;
  sd1.seriesCanAdvance = true;
  recordRaceOutcome(prog, buildRaceTelemetrySnapshot(sd1, 100), 'veltari_solen');
  assert.equal(prog.showdownRound, 2);

  // Showdown Round 2 loss -> resets bracket to Round 1
  const sd2Loss = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'showdown_1v1',
    seriesRound: 2,
    seriesTotalRounds: 3,
  });
  sd2Loss.raceStarted = true;
  sd2Loss.raceFinished = true;
  sd2Loss.winnerIsPlayer = false;
  sd2Loss.seriesCanAdvance = false;
  recordRaceOutcome(prog, buildRaceTelemetrySnapshot(sd2Loss, 100), 'veltari_solen');
  assert.equal(prog.showdownRound, 1);

  // Tournament Round 1 clear -> active Round 2 with accumulated points
  const tr1 = createRaceState('monza', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'tournament',
    seriesRound: 1,
    seriesTotalRounds: 3,
    seriesPoints: 10,
  });
  tr1.raceStarted = true;
  tr1.raceFinished = true;
  tr1.winnerIsPlayer = true;
  tr1.seriesCanAdvance = true;
  recordRaceOutcome(prog, buildRaceTelemetrySnapshot(tr1, 100), 'veltari_solen');
  assert.equal(prog.tournament.active, true);
  assert.equal(prog.tournament.round, 2);
  assert.equal(prog.tournament.points, 10);

  // Tournament Finale Champion -> awards trophy and clears active flag
  const tr3 = createRaceState('suzuka', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'tournament',
    seriesRound: 3,
    seriesTotalRounds: 3,
    seriesPoints: 30,
  });
  tr3.raceStarted = true;
  tr3.raceFinished = true;
  tr3.winnerIsPlayer = true;
  tr3.seriesChampion = true;
  const res = recordRaceOutcome(prog, buildRaceTelemetrySnapshot(tr3, 100), 'veltari_solen');
  assert.equal(res.championCrowned, true);
  assert.equal(res.trophyEarned, true);
  assert.equal(prog.tournament.active, false);
  assert.equal(prog.tournament.round, 1);
});

test('loadRaceProgression sanitizes corrupt array records and invalid tournament trackOrder', () => {
  const prevWindow = (globalThis as {window?: unknown}).window;
  const store = new Map<string, string>();
  (globalThis as {window: {localStorage: Pick<Storage, 'getItem' | 'setItem'>}}).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
    },
  };
  try {
    store.set(
      RACE_PROGRESSION_STORAGE_KEY,
      JSON.stringify({
        credits: 450,
        winsByMode: ['bad_array'],
        bestLapByTrackCar: {'spa::veltari_solen': 22.5, bad: 'NaN', neg: -5},
        bestDragTimeSec: -1,
        tournament: {
          active: true,
          round: 2,
          points: 15,
          trackOrder: ['invalid_track', 'spa', 'monza'],
        },
      })
    );
    const loaded = loadRaceProgression();
    assert.equal(loaded.credits, 450);
    assert.deepEqual(loaded.winsByMode, {});
    assert.deepEqual(loaded.bestLapByTrackCar, {'spa::veltari_solen': 22.5});
    assert.equal(loaded.bestDragTimeSec, null);
    assert.equal(loaded.tournament.round, 2);
    assert.deepEqual(loaded.tournament.trackOrder, buildTournamentTrackSequence('spa'));
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      (globalThis as {window?: unknown}).window = prevWindow;
    }
  }
});


test('loadRaceProgression treats non-boolean tournament flags as false and rejects duplicate track orders', () => {
  const prevWindow = (globalThis as {window?: unknown}).window;
  const store = new Map<string, string>();
  (globalThis as {window: {localStorage: Pick<Storage, 'getItem' | 'setItem'>}}).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
    },
  };
  try {
    store.set(
      RACE_PROGRESSION_STORAGE_KEY,
      JSON.stringify({
        tournament: {
          active: 'false',
          round: 2,
          points: 15,
          trackOrder: ['spa', 'spa', 'monza'],
        },
      })
    );

    const loaded = loadRaceProgression();
    assert.equal(loaded.tournament.active, false);
    assert.equal(loaded.tournament.round, 2);
    assert.deepEqual(loaded.tournament.trackOrder, buildTournamentTrackSequence('spa'));
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      (globalThis as {window?: unknown}).window = prevWindow;
    }
  }
});
