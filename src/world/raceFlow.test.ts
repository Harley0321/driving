import test from 'node:test';
import {CAR_ORDER} from '../constants';
import assert from 'node:assert/strict';
import {
  applyRaceOpponentLongitudinalCorrection,
  buildRaceTelemetrySnapshot,
  computeRaceStartGantryDistanceM,
  createRaceState,
  selectRaceRoster,
  stepRaceFlow,
} from './raceFlow';
import {RACE_TRACK_ORDER, evaluateRaceTrackCurvature} from './raceTracks';
import {RACE_MODE_ORDER} from './raceModes';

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

  // Advance smoothly in realistic frame steps past lap 1 finish (simLengthM = 1440 for Copperline Circuit)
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

test('Last Car Standing and Elimination eliminate trailing drivers until 1 survivor wins', () => {
  // Last Car Standing: 5 AI opponents + player = 6 cars
  const lcs = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'last_car_standing',
    difficulty: 'pro',
  });
  assert.equal(lcs.opponents.length, 5);
  assert.equal(lcs.gates.length, 5);
  lcs.raceStarted = true;
  lcs.countdownSec = 0;

  // Player leads past every KO gate while all AI opponents trail behind
  const L = lcs.loopLengthM;
  for (let i = 0; i < lcs.gates.length; i++) {
    const targetDist = lcs.gates[i].distanceM + 5;
    for (const ai of lcs.opponents) {
      if (!ai.eliminated) {
        ai.totalProgressM = targetDist - 2 - ai.id * 15;
        ai.s = ai.totalProgressM % L;
      }
    }
    stepRaceFlow(lcs, {s: targetDist, lateral: 0, speedMs: 75}, 0.1);
  }
  assert.equal(lcs.raceFinished, true);
  assert.equal(lcs.winnerIsPlayer, true);
  assert.equal(lcs.opponents.filter((o) => o.eliminated).length, 5);

  // Elimination: 4 AI + player, lap-by-lap KO
  const elim = createRaceState('monza', 'mixed', 'veltari_rubino', undefined, undefined, {
    modeId: 'elimination',
    difficulty: 'rookie',
  });
  assert.equal(elim.opponents.length, 4);
  assert.equal(elim.totalLaps, 4);
  elim.raceStarted = true;
  elim.countdownSec = 0;

  // Player falls behind all opponents across Lap 1 -> player gets eliminated
  for (const ai of elim.opponents) {
    ai.totalProgressM = elim.loopLengthM + 20;
    ai.s = 20;
  }
  stepRaceFlow(elim, {s: 120, lateral: 0, speedMs: 15}, 0.1);
  assert.equal(elim.raceFinished, true);
  assert.equal(elim.raceFailed, true);
  assert.equal(elim.winnerIsPlayer, false);
});

test('Speed Trap ranks drivers by speed through final radar trap', () => {
  const race = createRaceState('monza', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'speed_trap',
    difficulty: 'rookie',
  });
  assert.equal(race.gates.length, 4);
  race.raceStarted = true;
  race.countdownSec = 0;

  // Give AI traps slightly lower final speed
  for (const ai of race.opponents) {
    ai.finalTrapSpeedKmh = 210;
    ai.peakTrapSpeedKmh = 210;
  }

  let s = 0;
  for (let i = 0; i < race.gates.length; i++) {
    s = race.gates[i].distanceM + 2;
    stepRaceFlow(race, {s, lateral: 0, speedMs: 88}, 0.1); // 316.8 km/h
  }

  assert.equal(race.raceFinished, true);
  assert.equal(race.winnerIsPlayer, true);
  assert.ok((race.finalTrapSpeedKmh ?? 0) > 300);
  const snap = buildRaceTelemetrySnapshot(race, s);
  assert.equal(snap.standings[0].isPlayer, true);
  assert.ok((snap.standings[0].finalTrapSpeedKmh ?? 0) > 300);
});

test('Checkpoint Rush grants bonus seconds and fails when timer expires', () => {
  const rushWin = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'checkpoint_rush',
    difficulty: 'pro',
  });
  rushWin.raceStarted = true;
  rushWin.countdownSec = 0;
  const startTime = rushWin.timeRemainingSec!;
  assert.equal(rushWin.gates.length, 6);

  // Clear first checkpoint -> time increases by bonus (> startTime - 0.1)
  const cp1 = rushWin.gates[0].distanceM + 2;
  stepRaceFlow(rushWin, {s: cp1, lateral: 0, speedMs: 70}, 0.1);
  assert.equal(rushWin.checkpointsCleared, 1);
  assert.ok(rushWin.timeRemainingSec! > startTime);

  // Clear remaining gates cleanly -> victory
  for (let g = 1; g < rushWin.gates.length; g++) {
    stepRaceFlow(rushWin, {s: rushWin.gates[g].distanceM + 2, lateral: 0, speedMs: 75}, 0.1);
  }
  assert.equal(rushWin.raceFinished, true);
  assert.equal(rushWin.raceFailed, false);
  assert.equal(rushWin.winnerIsPlayer, true);

  // Time out fail test
  const rushFail = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'checkpoint_rush',
    difficulty: 'pro',
  });
  rushFail.raceStarted = true;
  rushFail.timeRemainingSec = 0.05;
  stepRaceFlow(rushFail, {s: 5, lateral: 0, speedMs: 5}, 0.1);
  assert.equal(rushFail.raceFinished, true);
  assert.equal(rushFail.raceFailed, true);
});

test('Drift King scores physics drift angle, speed, and combo multiplier', () => {
  const race = createRaceState('suzuka', 'JDM', 'asagiri_hayate_drift', undefined, undefined, {
    modeId: 'drift_king',
    difficulty: 'rookie',
  });
  race.raceStarted = true;
  race.countdownSec = 0;
  // Slow AI drift accumulation for deterministic win assertion
  for (const ai of race.opponents) ai.driftRateBias = 0.05;

  // Slide cleanly at 80 km/h with 28 deg sideslip angle
  for (let i = 0; i < 40; i++) {
    stepRaceFlow(
      race,
      {s: i * 4, lateral: 0, speedMs: 22.5, driftAngleDeg: 28, isDrifting: true},
      0.1
    );
  }
  assert.equal(race.driftActive, true);
  assert.ok(race.driftLivePoints > 1000);
  assert.ok(race.driftCombo > 1);

  // Straighten out to bank points, then expire timer
  for (let i = 0; i < 8; i++) {
    stepRaceFlow(race, {s: 160 + i * 2, lateral: 0, speedMs: 22, driftAngleDeg: 0, isDrifting: false}, 0.1);
  }
  assert.ok(race.driftScore > 1000);
  race.timeRemainingSec = 0.05;
  stepRaceFlow(race, {s: 180, lateral: 0, speedMs: 20}, 0.1);
  assert.equal(race.raceFinished, true);
  assert.equal(race.winnerIsPlayer, true);
});

test('Pursuit Escape succeeds on timer survival and fails when pinned by pursuers', () => {
  const evade = createRaceState('interlagos', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'pursuit_escape',
    difficulty: 'pro',
  });
  assert.ok(evade.opponents.every((ai) => ai.role === 'pursuer'));
  evade.raceStarted = true;
  evade.timeRemainingSec = 0.05;
  // Player far ahead of pursuers
  stepRaceFlow(evade, {s: 500, lateral: 0, speedMs: 70}, 0.1);
  assert.equal(evade.raceFinished, true);
  assert.equal(evade.raceFailed, false);
  assert.equal(evade.winnerIsPlayer, true);

  const busted = createRaceState('interlagos', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'pursuit_escape',
    difficulty: 'legend',
  });
  busted.raceStarted = true;
  // Pin player at near-zero speed right next to pursuers
  for (const ai of busted.opponents) {
    ai.totalProgressM = 10;
    ai.s = 10;
    ai.laneX = 0;
  }
  for (let i = 0; i < 30 && !busted.raceFinished; i++) {
    stepRaceFlow(busted, {s: 10, lateral: 0, speedMs: 0}, 0.1);
  }
  assert.equal(busted.raceFinished, true);
  assert.equal(busted.raceFailed, true);
  assert.equal(busted.winnerIsPlayer, false);
});

test('Time Attack runs solo and Sprint / Drag finish at single-stage target with Drag launch & shift metrics', () => {
  const ta = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'time_attack',
  });
  assert.equal(ta.opponents.length, 0);

  const sprint = createRaceState('bathurst', 'Supercar', 'veltari_rubino', undefined, undefined, {
    modeId: 'sprint',
  });
  sprint.raceStarted = true;
  sprint.countdownSec = 0;
  const dist = sprint.totalRaceDistM;
  for (let frac = 0.1; frac <= 1.05; frac += 0.1) {
    stepRaceFlow(sprint, {s: dist * frac, lateral: 0, speedMs: 85}, 0.1);
  }
  assert.equal(sprint.raceFinished, true);
  assert.equal(sprint.winnerIsPlayer, true);

  const drag = createRaceState('monza', 'Hypercar', 'veltari_solen', undefined, undefined, {
    modeId: 'drag',
    difficulty: 'pro',
  });
  assert.equal(drag.opponents.length, 1);
  assert.equal(drag.totalRaceDistM, 600);
  drag.raceStarted = true;
  drag.countdownSec = 0;
  stepRaceFlow(drag, {s: 5, lateral: -2.4, speedMs: 25, gear: 1, lastShiftQuality: 'none'}, 0.1);
  assert.ok(drag.dragReactionSec !== null && drag.dragReactionSec <= 0.25);
  assert.equal(drag.dragLaunchGrade, 'PERFECT LAUNCH');
  stepRaceFlow(drag, {s: 120, lateral: -2.4, speedMs: 55, gear: 2, lastShiftQuality: 'perfect'}, 0.1);
  assert.equal(drag.dragShiftBonusCount, 1);
  for (let s = 200; s <= 610; s += 80) {
    stepRaceFlow(drag, {s, lateral: -2.4, speedMs: 92, gear: 4}, 0.1);
  }
  assert.equal(drag.raceFinished, true);
  assert.equal(drag.winnerIsPlayer, true);
});

test('1v1 Showdown and Tournament Mode track multi-round advancement and championship victory', () => {
  const sdR1 = createRaceState('suzuka', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'showdown_1v1',
    seriesRound: 1,
    seriesTotalRounds: 3,
  });
  assert.equal(sdR1.opponents.length, 1);
  sdR1.raceStarted = true;
  for (let k = 1; k <= 5; k++) {
    stepRaceFlow(sdR1, {s: sdR1.loopLengthM * (k * 0.21), lateral: 0, speedMs: 90}, 2.0);
  }
  assert.equal(sdR1.raceFinished, true);
  assert.equal(sdR1.winnerIsPlayer, true);
  assert.equal(sdR1.seriesCanAdvance, true);
  assert.equal(sdR1.seriesChampion, false);

  const sdFinal = createRaceState('suzuka', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'showdown_1v1',
    seriesRound: 3,
    seriesTotalRounds: 3,
  });
  sdFinal.raceStarted = true;
  for (let k = 1; k <= 5; k++) {
    stepRaceFlow(sdFinal, {s: sdFinal.loopLengthM * (k * 0.21), lateral: 0, speedMs: 95}, 2.0);
  }
  assert.equal(sdFinal.raceFinished, true);
  assert.equal(sdFinal.seriesCanAdvance, false);
  assert.equal(sdFinal.seriesChampion, true);

  const tourFail = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'tournament',
    seriesRound: 1,
    seriesTotalRounds: 3,
    seriesPoints: 0,
  });
  tourFail.raceStarted = true;
  // Let all 5 AIs cross finish first so player finishes P6 (fails Top 3 cutoff)
  for (const ai of tourFail.opponents) {
    ai.totalProgressM = tourFail.totalRaceDistM + 10;
    ai.finishTimeSec = 0.2 + ai.id * 0.05;
  }
  const tDist = tourFail.totalRaceDistM;
  for (let k = 1; k <= 12; k++) {
    stepRaceFlow(tourFail, {s: tDist * (k / 11), lateral: 0, speedMs: 40}, 0.1);
  }
  assert.equal(tourFail.raceFinished, true);
  assert.equal(tourFail.seriesCanAdvance, false);
  assert.equal(tourFail.raceFailed, true);
});

test('Circuit telemetry reports live drift points, track sectors, and active driver counts', () => {
  const circuit = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  circuit.raceStarted = true;
  circuit.countdownSec = 0;

  // Drift mid-race inside Sector 2
  const sector2S = Math.round(circuit.loopLengthM * 0.45);
  for (let k = 0; k < 5; k++) {
    stepRaceFlow(
      circuit,
      {s: sector2S + k * 6, lateral: 0, speedMs: 36, driftAngleDeg: 22, isDrifting: true},
      0.1
    );
  }
  const snap = buildRaceTelemetrySnapshot(circuit, sector2S + 24);
  assert.equal(snap.sector, 2);
  assert.equal(snap.totalSectors, 3);
  assert.equal(snap.activeRacers, 9);
  assert.equal(snap.totalRacers, 9);
  assert.equal(snap.driftActive, true);
  assert.ok(snap.driftLivePoints + snap.driftScore > 0);
});

test('AI opponents separate in close packs, stay on track bounds, and brake progressively for hairpins', () => {
  const race = createRaceState('suzuka', 'Hypercar', 'veltari_solen', 6, 1, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;

  // Place two AI cars almost on top of each other at high speed approaching a tight corner
  const targetS = 420;
  race.opponents[0].s = targetS;
  race.opponents[0].totalProgressM = targetS;
  race.opponents[0].laneX = 0.0;
  race.opponents[0].targetLaneX = 0.0;
  race.opponents[0].currentSpeedMs = 95;
  race.opponents[0].launchDelaySec = 0;

  race.opponents[1].s = targetS + 0.5;
  race.opponents[1].totalProgressM = targetS + 0.5;
  race.opponents[1].laneX = 0.2;
  race.opponents[1].targetLaneX = 0.2;
  race.opponents[1].currentSpeedMs = 95;
  race.opponents[1].launchDelaySec = 0;

  for (let step = 0; step < 30; step++) {
    stepRaceFlow(race, {s: 10 + step * 3, lateral: 0, speedMs: 30}, 0.05);
  }

  for (let i = 0; i < race.opponents.length; i++) {
    const a = race.opponents[i];
    assert.ok(
      a.laneX >= -4.81 && a.laneX <= 4.81,
      `AI laneX (${a.laneX}) must remain inside tarmac bounds`
    );
    for (let j = i + 1; j < race.opponents.length; j++) {
      const b = race.opponents[j];
      let ds = Math.abs(a.s - b.s);
      if (ds > race.loopLengthM * 0.5) ds = race.loopLengthM - ds;
      const dx = Math.abs(a.laneX - b.laneX);
      assert.ok(
        !(ds < 2.8 && dx < 1.5),
        `AI ${i} and AI ${j} must separate in packs (ds=${ds.toFixed(2)}, dx=${dx.toFixed(2)})`
      );
    }
  }
});

test('Progressive corner lookahead decelerates hypercars into sharp circuit corners', () => {
  const race = createRaceState('suzuka', 'Hypercar', 'veltari_solen', 2, 1, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;

  // Find a sharp corner on Suzuka and place AI 110m upstream at 90 m/s
  const L = race.loopLengthM;
  let sharpS = 0;
  let sharpCurv = 0;
  for (let s = 0; s < L; s += 10) {
    const c = Math.abs(evaluateRaceTrackCurvature(s, 'suzuka'));
    if (c > sharpCurv) {
      sharpCurv = c;
      sharpS = s;
    }
  }
  assert.ok(sharpCurv > 0.006, 'Expected a sharp corner on Suzuka');

  const startS = ((sharpS - 110) % L + L) % L;
  race.opponents[0].s = startS;
  race.opponents[0].totalProgressM = startS;
  race.opponents[0].currentSpeedMs = 90;
  race.opponents[0].launchDelaySec = 0;

  let observedBraking = false;
  for (let step = 0; step < 30; step++) {
    stepRaceFlow(race, {s: 0, lateral: 0, speedMs: 0}, 0.05);
    if (race.opponents[0].braking) observedBraking = true;
  }
  assert.ok(observedBraking, 'AI hypercar should brake cleanly when approaching sharp corner');
  assert.ok(
    race.opponents[0].currentSpeedMs < 72,
    `Expected AI to slow before apex, got ${race.opponents[0].currentSpeedMs.toFixed(1)} m/s`
  );
});

test('Race finish immediately freezes timers, progress, standings, and decelerates AI cars to zero', () => {
  const race = createRaceState('spa', 'Hypercar', 'veltari_solen', 6, 2, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;

  const L = race.loopLengthM;
  let s = 0;
  // Simulate 2 full laps cleanly in realistic frames
  while (!race.raceFinished && s < 2 * L + 25) {
    s += 14;
    stepRaceFlow(race, {s, lateral: 0, speedMs: 72}, 0.1);
  }
  assert.equal(race.raceFinished, true);

  const frozenProgressM = race.playerProgressM;
  const frozenElapsedSec = race.raceElapsedSec;
  const frozenLapTimeSec = race.lapTimeSec;
  const frozenLap = race.playerLap;
  const frozenStandings = race.standings.map((row) => ({...row}));
  assert.ok(frozenStandings.length === 7, 'Standings must finalize immediately at finish');

  // Ensure AI cars had positive speed at finish moment
  const activeSpeedsAtFinish = race.opponents.map((o) => o.currentSpeedMs);
  assert.ok(activeSpeedsAtFinish.some((spd) => spd > 5), 'AI cars should still be moving at finish line');

  // Step post-finish frames while simulating lingering inputs: timers & progress stay frozen, AI brakes to 0
  for (let frame = 0; frame < 80; frame++) {
    s += 15;
    stepRaceFlow(race, {s, lateral: 2.1, speedMs: 80}, 0.1);
  }

  assert.equal(race.playerProgressM, frozenProgressM);
  assert.equal(race.raceElapsedSec, frozenElapsedSec);
  assert.equal(race.lapTimeSec, frozenLapTimeSec);
  assert.equal(race.playerLap, frozenLap);
  assert.deepEqual(race.standings, frozenStandings);
  for (const ai of race.opponents) {
    assert.equal(ai.currentSpeedMs, 0, `AI ${ai.id} must decelerate cleanly to 0 m/s after finish`);
    assert.equal(ai.braking, false);
  }
});

test('Multi-track continuous circuit stress run stays finite, bounded, and finishes cleanly on every track', () => {
  for (const trackId of RACE_TRACK_ORDER) {
    const race = createRaceState(trackId, 'mixed', 'veltari_solen', 5, 2, {
      modeId: 'circuit',
      difficulty: 'pro',
    });
    race.raceStarted = true;
    race.countdownSec = 0;

    let s = 0;
    let steps = 0;
    while (!race.raceFinished && steps < 800) {
      s += 16;
      steps++;
      stepRaceFlow(race, {s, lateral: Math.sin(steps * 0.15) * 1.4, speedMs: 68}, 0.1);
      assert.ok(Number.isFinite(race.playerProgressM));
      assert.ok(Number.isFinite(race.raceElapsedSec));
      for (const ai of race.opponents) {
        assert.ok(Number.isFinite(ai.s) && Number.isFinite(ai.currentSpeedMs));
        assert.ok(ai.laneX >= -4.81 && ai.laneX <= 4.81);
      }
    }
    assert.equal(race.raceFinished, true, `Expected track ${trackId} to finish within 2-lap simulation`);
    assert.equal(race.standings.length, 6, `Expected full finalized standings on ${trackId}`);
  }
});

test('computeRaceStartGantryDistanceM positions the 5-light start gantry ahead of Pole Position on multi-car grids', () => {
  const circuitRace = createRaceState('spa', 'mixed', 'veltari_solen', undefined, 3, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  const circuitGantryS = computeRaceStartGantryDistanceM(
    circuitRace.modeId,
    circuitRace.opponents
  );
  const maxCircuitAiS = Math.max(...circuitRace.opponents.map((o) => o.totalProgressM));
  assert.ok(
    circuitGantryS >= maxCircuitAiS + 4,
    `Expected circuit start gantry (${circuitGantryS}m) ahead of pole AI (${maxCircuitAiS}m)`
  );

  const dragRace = createRaceState('monza', 'mixed', 'veltari_solen', undefined, 1, {
    modeId: 'drag',
    difficulty: 'pro',
  });
  assert.equal(computeRaceStartGantryDistanceM(dragRace.modeId, dragRace.opponents), 14);

  const soloRace = createRaceState('suzuka', 'mixed', 'veltari_solen', undefined, 3, {
    modeId: 'time_attack',
    difficulty: 'pro',
  });
  assert.equal(computeRaceStartGantryDistanceM(soloRace.modeId, soloRace.opponents), 18);
});

test('playerProgressM remains frozen at 0 during pre-start countdown when speed stays below jump-start threshold', () => {
  const race = createRaceState('monza', 'mixed', 'veltari_solen', 4, 2, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  let s = 0;
  for (let i = 0; i < 20; i++) {
    s += 0.08; // slight brake creep <= 2 m/s during countdown
    stepRaceFlow(race, {s, lateral: 0, speedMs: 0.8}, 0.1);
  }
  assert.equal(race.raceStarted, false);
  assert.equal(race.playerProgressM, 0);

  // Advance countdown cleanly to lights out
  while (!race.raceStarted) {
    stepRaceFlow(race, {s, lateral: 0, speedMs: 0}, 0.1);
  }
  s += 6;
  stepRaceFlow(race, {s, lateral: 0, speedMs: 60}, 0.1);
  assert.ok(Math.abs(race.playerProgressM - 6) < 0.05);
});

test('all 12 competition modes complete cleanly from countdown to finalized standings and valid telemetry', () => {
  for (const modeId of RACE_MODE_ORDER) {
    const race = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
      modeId,
      difficulty: 'pro',
    });
    const speedMs = modeId === 'pursuit_escape' ? 75 : 88;
    let s = 0;
    let steps = 0;
    while (!race.raceFinished && steps < 2500) {
      if (race.raceStarted) {
        s += speedMs * 0.1;
      }
      steps += 1;
      stepRaceFlow(
        race,
        {
          s,
          lateral: Math.sin(steps * 0.12) * 1.1,
          speedMs: race.raceStarted ? speedMs : 0,
          driftAngleDeg: modeId === 'drift_king' && race.raceStarted ? 22 : 0,
          isDrifting: modeId === 'drift_king' && race.raceStarted,
          gear: race.raceStarted ? 4 : 1,
          lastShiftQuality: steps % 25 === 0 ? 'perfect' : 'none',
        },
        0.1
      );
    }

    assert.equal(race.raceFinished, true, `Expected mode ${modeId} to reach raceFinished cleanly`);
    assert.ok(race.standings.length >= 1, `Expected standings for mode ${modeId}`);
    const snap = buildRaceTelemetrySnapshot(race, s);
    assert.equal(snap.modeId, modeId);
    assert.equal(snap.raceFinished, true);
    assert.ok(snap.position >= 1 && snap.position <= snap.totalRacers);
    assert.ok(Number.isFinite(snap.totalRaceTimeSec));
    if (modeId === 'drift_king') {
      assert.ok(snap.driftScore > 0, 'Expected positive driftScore in drift_king simulation');
    }
    if (modeId === 'speed_trap') {
      assert.ok((snap.finalTrapSpeedKmh ?? 0) > 200, 'Expected speed trap capture');
    }
    if (modeId === 'pursuit_escape') {
      assert.equal(snap.raceFailed, false);
      assert.equal(snap.winnerIsPlayer, true);
    }
  }
});

test('pursuit_escape AI separation preserves negative pursuer progress and 0-opponent elimination finishes cleanly', () => {
  const pursuit = createRaceState('spa', 'mixed', 'veltari_solen', 2, undefined, {
    modeId: 'pursuit_escape',
    difficulty: 'pro',
  });
  pursuit.raceStarted = true;
  pursuit.countdownSec = 0;
  pursuit.opponents[0].s = pursuit.loopLengthM - 20;
  pursuit.opponents[0].totalProgressM = -20;
  pursuit.opponents[0].laneX = 0;
  pursuit.opponents[0].launchDelaySec = 0;
  pursuit.opponents[1].s = pursuit.loopLengthM - 19;
  pursuit.opponents[1].totalProgressM = -19;
  pursuit.opponents[1].laneX = 0.2;
  pursuit.opponents[1].launchDelaySec = 0;

  stepRaceFlow(pursuit, {s: 25, lateral: 0, speedMs: 40}, 0.05);
  assert.ok(
    pursuit.opponents.some((ai) => ai.totalProgressM < 0),
    'Pursuit AI spawned behind start line must keep negative signed progress after separation'
  );

  const soloKo = createRaceState('spa', 'mixed', 'veltari_solen', 0, 1, {
    modeId: 'last_car_standing',
    difficulty: 'rookie',
  });
  soloKo.raceStarted = true;
  soloKo.countdownSec = 0;
  const targetDist = soloKo.gates[0].distanceM + 5;
  for (let s = 200; s < targetDist; s += 200) {
    stepRaceFlow(soloKo, {s, lateral: 0, speedMs: 65}, 0.1);
  }
  stepRaceFlow(soloKo, {s: targetDist, lateral: 0, speedMs: 65}, 0.1);
  assert.equal(soloKo.raceFinished, true);
  assert.equal(soloKo.winnerIsPlayer, true);
});





test('every race mode initializes safely on every available circuit', () => {
  for (const trackId of RACE_TRACK_ORDER) {
    for (const modeId of RACE_MODE_ORDER) {
      const race = createRaceState(
        trackId,
        'mixed',
        'veltari_solen',
        undefined,
        undefined,
        {modeId, difficulty: 'pro'}
      );

      assert.equal(race.trackId, trackId, `${modeId} lost selected track ${trackId}`);
      assert.equal(race.modeId, modeId, `${trackId} lost selected mode ${modeId}`);
      assert.ok(
        Number.isFinite(race.loopLengthM) && race.loopLengthM > 0,
        `${modeId} on ${trackId} has invalid loop length`
      );
      assert.ok(
        Number.isFinite(race.totalRaceDistM) && race.totalRaceDistM > 0,
        `${modeId} on ${trackId} has invalid race distance`
      );
      assert.ok(race.totalLaps >= 1, `${modeId} on ${trackId} has no valid lap count`);
      assert.ok(
        race.opponents.every(
          (opponent) =>
            Number.isFinite(opponent.s) &&
            Number.isFinite(opponent.totalProgressM) &&
            Number.isFinite(opponent.laneX) &&
            Number.isFinite(opponent.topSpeedMs) &&
            opponent.topSpeedMs > 0
        ),
        `${modeId} on ${trackId} produced invalid AI grid data`
      );
      assert.ok(
        race.gates.every(
          (gate) =>
            Number.isFinite(gate.distanceM) &&
            gate.distanceM >= 0 &&
            gate.distanceM <= race.totalRaceDistM
        ),
        `${modeId} on ${trackId} produced invalid race gates`
      );
    }
  }
});


test('race simulation ignores invalid and zero frame deltas without corrupting timers or positions', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 4, 3, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;
  const before = {
    progress: race.playerProgressM,
    elapsed: race.raceElapsedSec,
    lapTime: race.lapTimeSec,
    previousS: race.playerPrevWrappedS,
  };

  for (const dt of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 0]) {
    stepRaceFlow(race, {s: 25, lateral: 0, speedMs: 50}, dt);
  }

  assert.equal(race.playerProgressM, before.progress);
  assert.equal(race.raceElapsedSec, before.elapsed);
  assert.equal(race.lapTimeSec, before.lapTime);
  assert.equal(race.playerPrevWrappedS, before.previousS);
});

test('race simulation sanitizes invalid player samples before updating progress and AI', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 4, 3, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;
  stepRaceFlow(
    race,
    {
      s: Number.NaN,
      lateral: Number.POSITIVE_INFINITY,
      speedMs: Number.NaN,
      driftAngleDeg: Number.NaN,
      isDrifting: true,
      gear: Number.POSITIVE_INFINITY,
      lastShiftQuality: 'unknown' as 'none',
    },
    1 / 60
  );

  assert.equal(race.playerProgressM, 0);
  assert.ok(Number.isFinite(race.raceElapsedSec));
  assert.ok(Number.isFinite(race.lapTimeSec));
  assert.ok(race.opponents.every((ai) => Number.isFinite(ai.currentSpeedMs) && Number.isFinite(ai.laneX)));
});

test('reverse creep during the starting countdown does not trigger a false start', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 4, 1, {
    modeId: 'drag',
    difficulty: 'pro',
  });
  stepRaceFlow(race, {s: race.loopLengthM - 0.4, lateral: -2.4, speedMs: -4}, 1 / 60);

  assert.equal(race.raceStarted, false);
  assert.equal(race.raceFinished, false);
  assert.equal(race.playerProgressM, 0);
  assert.equal(race.dragJumpStart, false);
});

test('lap timing assigns the post-line fraction of a simulation step to the next lap', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 0, 2, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  const L = race.loopLengthM;
  race.raceStarted = true;
  race.countdownSec = 0;
  race.playerLap = 1;
  race.playerProgressM = L - 1;
  race.playerPrevWrappedS = L - 1;
  race.lapTimeSec = 50;
  race.raceElapsedSec = 60;

  stepRaceFlow(race, {s: 1, lateral: 0, speedMs: 80}, 0.1);

  assert.equal(race.playerLap, 2);
  assert.ok(Math.abs((race.previousLapTimeSec ?? 0) - 50.05) < 1e-5);
  assert.ok(Math.abs(race.lapTimeSec - 0.05) < 1e-5);
});

test('collision correction keeps wrapped AI position and signed race progress aligned across the finish seam', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', 1, 3, {
    modeId: 'circuit',
    difficulty: 'pro',
  });
  const ai = race.opponents[0];
  ai.s = 0.5;
  ai.totalProgressM = 0.5;

  applyRaceOpponentLongitudinalCorrection(ai, -1.25, race.loopLengthM);

  assert.ok(Math.abs(ai.s - (race.loopLengthM - 0.75)) < 1e-6);
  assert.ok(Math.abs(ai.totalProgressM + 0.75) < 1e-6);
});


test('Checkpoint Rush processes every crossed checkpoint in one fixed simulation step', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'checkpoint_rush',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;
  [1, 2, 3, 4, 12, 18].forEach((distanceM, index) => {
    race.gates[index].distanceM = distanceM;
  });

  stepRaceFlow(race, {s: 10, lateral: 0, speedMs: 100}, 0.1);

  assert.equal(race.checkpointsCleared, 4);
  assert.equal(race.nextGateIndex, 4);
  assert.equal(race.gates.slice(0, 4).every((gate) => gate.cleared), true);
  assert.equal(race.gates.slice(4).some((gate) => gate.cleared), false);
  assert.equal(race.raceFinished, false);
});

test('Speed Trap records all traps crossed in one step and finalizes on the last gate', () => {
  const race = createRaceState('spa', 'mixed', 'veltari_solen', undefined, undefined, {
    modeId: 'speed_trap',
    difficulty: 'pro',
  });
  race.raceStarted = true;
  race.countdownSec = 0;

  [2, 4, 6, 20].forEach((distanceM, index) => {
    race.gates[index].distanceM = distanceM;
  });

  stepRaceFlow(race, {s: 10, lateral: 0, speedMs: 90}, 0.1);
  assert.equal(race.checkpointsCleared, 3);
  assert.equal(race.nextGateIndex, 3);
  assert.equal(race.gates.slice(0, 3).every((gate) => gate.cleared), true);

  stepRaceFlow(race, {s: 20.5, lateral: 0, speedMs: 92}, 0.1);
  assert.equal(race.checkpointsCleared, 4);
  assert.equal(race.raceFinished, true);
  assert.equal(race.gates.every((gate) => gate.cleared), true);
  assert.equal(race.finalTrapSpeedKmh, 331.2);
});

test('createRaceState falls back to valid circuit configuration and bounds invalid grid sizes', () => {
  const invalid = createRaceState(
    'missing-track' as never,
    'missing-class' as never,
    'missing-car' as never,
    Number.NaN,
    Number.NaN,
    {modeId: 'missing-mode' as never, difficulty: 'missing-difficulty' as never}
  );
  assert.equal(invalid.trackId, RACE_TRACK_ORDER[0]);
  assert.equal(invalid.modeId, 'circuit');
  assert.equal(invalid.difficulty, 'pro');
  assert.equal(invalid.playerCarId, CAR_ORDER[0]);
  assert.equal(invalid.opponentClass, 'mixed');
  assert.equal(invalid.opponents.length, 7, 'the circuit grid has seven opponents plus the player');
  assert.ok(invalid.opponents.every((opponent) => Number.isFinite(opponent.topSpeedMs)));

  const hugeRoster = selectRaceRoster('mixed', 'veltari_solen', Number.POSITIVE_INFINITY);
  assert.equal(hugeRoster.length, 8, 'non-finite roster counts should use the default grid');
  assert.equal(selectRaceRoster('mixed', 'veltari_solen', 10000).length, 16);
});
