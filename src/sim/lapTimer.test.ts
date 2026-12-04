import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLapTimerViewModel,
  formatLapDelta,
  formatLapTime,
  formatSignedLapDelta,
} from './lapTimer';
import type {RaceTelemetrySnapshot} from '../types';

function makeSnapshot(
  overrides: Partial<RaceTelemetrySnapshot> = {}
): RaceTelemetrySnapshot {
  return {
    modeId: 'circuit',
    modeName: 'Circuit Race',
    difficulty: 'pro',
    trackId: 'spa',
    trackName: 'Pinecrest Ring',
    opponentClass: 'mixed',
    position: 4,
    totalRacers: 9,
    activeRacers: 9,
    lap: 1,
    totalLaps: 3,
    lapTimeSec: 0,
    previousLapTimeSec: null,
    bestLapTimeSec: null,
    totalRaceTimeSec: 0,
    lapTimesSec: [],
    countdownSec: 0,
    lightsLit: 0,
    countdownActive: false,
    goBannerTimerSec: 0,
    raceFinished: false,
    raceFailed: false,
    failReason: null,
    winnerName: null,
    winnerCarName: null,
    winnerIsPlayer: false,
    standings: [],
    nextCornerName: 'Pinecrest Climb & Crest',
    nextCornerAdvisory: 'Flat-out uphill left-right',
    timeRemainingSec: null,
    checkpointsCleared: 0,
    totalCheckpoints: 0,
    nextCheckpointDistM: null,
    recentCallout: null,
    latestTrapSpeedKmh: null,
    finalTrapSpeedKmh: null,
    peakTrapSpeedKmh: null,
    leaderTrapSpeedKmh: null,
    driftScore: 0,
    driftLivePoints: 0,
    driftCombo: 1,
    driftActive: false,
    leaderDriftScore: 0,
    pursuitCapturePct: 0,
    nearestPursuerDistM: null,
    pursuerCount: 0,
    dragReactionSec: null,
    dragLaunchGrade: null,
    dragShiftBonusCount: 0,
    dragStripLengthM: 600,
    seriesRound: 1,
    seriesTotalRounds: 1,
    seriesPoints: 0,
    seriesCanAdvance: false,
    seriesAdvanced: false,
    seriesChampion: false,
    seriesAdvancementRule: null,
    rewardCredits: 160,
    trophyEarned: false,
    isNewRecord: false,
    ...overrides,
  };
}

test('formatLapTime formats seconds, minute rollovers, and missing values cleanly', () => {
  assert.equal(formatLapTime(null), '--:--.-');
  assert.equal(formatLapTime(undefined), '--:--.-');
  assert.equal(formatLapTime(Number.NaN), '--:--.-');
  assert.equal(formatLapTime(0), '0:00.0');
  assert.equal(formatLapTime(9.24), '0:09.2');
  assert.equal(formatLapTime(59.96), '1:00.0');
  assert.equal(formatLapTime(65.34), '1:05.3');
  assert.equal(formatLapTime(125.9), '2:05.9');
});

test('formatSignedLapDelta and formatLapDelta use + (green) for faster and - (orange) for slower', () => {
  assert.deepEqual(formatLapDelta(null, null), {
    text: '',
    isBest: false,
    tone: 'none',
  });
  assert.deepEqual(formatLapDelta(32.4, 32.4), {
    text: '+0.0s',
    isBest: true,
    tone: 'positive',
  });
  assert.deepEqual(formatLapDelta(31.1, 32.4), {
    text: '+1.3s',
    isBest: true,
    tone: 'positive',
  });
  assert.deepEqual(formatLapDelta(34.18, 32.4), {
    text: '-1.8s',
    isBest: false,
    tone: 'negative',
  });

  assert.deepEqual(formatSignedLapDelta(1.24), {
    text: '+1.2s',
    isBest: true,
    tone: 'positive',
  });
  assert.deepEqual(formatSignedLapDelta(-0.04), {
    text: '+0.0s',
    isBest: true,
    tone: 'positive',
  });
  assert.deepEqual(formatSignedLapDelta(-2.34), {
    text: '-2.3s',
    isBest: false,
    tone: 'negative',
  });
});

test('buildLapTimerViewModel hides delta before PB, tracks live +/- deltas, and reports finished delta', () => {
  const hidden = buildLapTimerViewModel(null);
  assert.equal(hidden.visible, false);
  assert.equal(hidden.previousFormatted, '--:--.-');
  assert.equal(hidden.bestFormatted, '--:--.-');
  assert.equal(hidden.deltaText, '');
  assert.equal(hidden.deltaTone, 'none');

  const grid = buildLapTimerViewModel(
    makeSnapshot({countdownActive: true, lapTimeSec: 0})
  );
  assert.equal(grid.visible, true);
  assert.equal(grid.statusTone, 'ready');
  assert.equal(grid.statusLabel, 'GRID');
  assert.equal(grid.currentFormatted, '0:00.0');
  assert.equal(grid.previousFormatted, '--:--.-');
  assert.equal(grid.bestFormatted, '--:--.-');
  assert.equal(grid.deltaText, '');
  assert.equal(grid.deltaTone, 'none');

  const lap2LiveFaster = buildLapTimerViewModel(
    makeSnapshot({
      lap: 2,
      lapTimeSec: 18.7,
      previousLapTimeSec: 44.2,
      bestLapTimeSec: 44.2,
      liveDeltaSec: 1.44,
    })
  );
  assert.equal(lap2LiveFaster.statusTone, 'live');
  assert.equal(lap2LiveFaster.lapLabel, '2 / 3');
  assert.equal(lap2LiveFaster.currentFormatted, '0:18.7');
  assert.equal(lap2LiveFaster.previousFormatted, '0:44.2');
  assert.equal(lap2LiveFaster.bestFormatted, '0:44.2');
  assert.equal(lap2LiveFaster.deltaText, '+1.4s');
  assert.equal(lap2LiveFaster.deltaTone, 'positive');
  assert.equal(lap2LiveFaster.isPreviousBest, true);

  const lap3LiveSlower = buildLapTimerViewModel(
    makeSnapshot({
      lap: 3,
      lapTimeSec: 12.1,
      previousLapTimeSec: 46.5,
      bestLapTimeSec: 44.2,
      liveDeltaSec: -0.82,
    })
  );
  assert.equal(lap3LiveSlower.previousFormatted, '0:46.5');
  assert.equal(lap3LiveSlower.bestFormatted, '0:44.2');
  assert.equal(lap3LiveSlower.deltaText, '-0.8s');
  assert.equal(lap3LiveSlower.deltaTone, 'negative');
  assert.equal(lap3LiveSlower.isPreviousBest, false);

  const lap3FallbackNoLive = buildLapTimerViewModel(
    makeSnapshot({
      lap: 3,
      lapTimeSec: 12.1,
      previousLapTimeSec: 46.5,
      bestLapTimeSec: 44.2,
    })
  );
  assert.equal(lap3FallbackNoLive.deltaText, '-2.3s');
  assert.equal(lap3FallbackNoLive.deltaTone, 'negative');

  const finishedFaster = buildLapTimerViewModel(
    makeSnapshot({
      lap: 3,
      lapTimeSec: 0,
      previousLapTimeSec: 41.8,
      bestLapTimeSec: 41.8,
      lastLapDeltaSec: 2.4,
      raceFinished: true,
    })
  );
  assert.equal(finishedFaster.statusTone, 'finished');
  assert.equal(finishedFaster.statusLabel, 'CHECKERED');
  assert.equal(finishedFaster.lapLabel, '3 / 3');
  assert.equal(finishedFaster.previousFormatted, '0:41.8');
  assert.equal(finishedFaster.bestFormatted, '0:41.8');
  assert.equal(finishedFaster.deltaText, '+2.4s');
  assert.equal(finishedFaster.deltaTone, 'positive');

  const finishedSingleLap = buildLapTimerViewModel(
    makeSnapshot({
      lap: 1,
      totalLaps: 1,
      lapTimeSec: 0,
      previousLapTimeSec: 44.2,
      bestLapTimeSec: 44.2,
      lastLapDeltaSec: null,
      raceFinished: true,
    })
  );
  assert.equal(finishedSingleLap.deltaText, '');
  assert.equal(finishedSingleLap.deltaTone, 'none');
});

test('buildLapTimerViewModel emits mode-aware headerLabel for non-lap vs lap race modes', () => {
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'circuit', lap: 2, totalLaps: 3})).headerLabel,
    'Lap 2 / 3'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'drag', totalLaps: 1})).headerLabel,
    'Drag Strip'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'sprint', totalLaps: 1})).headerLabel,
    'Point-to-Point'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'checkpoint_rush', totalLaps: 1})).headerLabel,
    'Checkpoints'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'speed_trap', totalLaps: 1})).headerLabel,
    'Speed Traps'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'pursuit_escape', totalLaps: 1})).headerLabel,
    'Pursuit'
  );
  assert.equal(
    buildLapTimerViewModel(makeSnapshot({modeId: 'drift_king', totalLaps: 1})).headerLabel,
    'Drift Zone'
  );
});

test('buildLapTimerViewModel reports FAILED status and avoids crediting full laps on failed races', () => {
  const failed = buildLapTimerViewModel(
    makeSnapshot({
      modeId: 'elimination',
      lap: 2,
      totalLaps: 5,
      raceFinished: true,
      raceFailed: true,
      failReason: 'Eliminated in last place at Lap 2!',
    })
  );
  assert.equal(failed.statusTone, 'finished');
  assert.equal(failed.statusLabel, 'FAILED');
  assert.equal(failed.lapLabel, '2 / 5');
  assert.equal(failed.headerLabel, 'Lap 2 / 5');
});

