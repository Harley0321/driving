import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLapTimerViewModel,
  formatLapDelta,
  formatLapTime,
} from './lapTimer';
import type {RaceTelemetrySnapshot} from '../types';

function makeSnapshot(
  overrides: Partial<RaceTelemetrySnapshot> = {}
): RaceTelemetrySnapshot {
  return {
    trackId: 'spa',
    trackName: 'Spa-Francorchamps',
    opponentClass: 'mixed',
    position: 4,
    totalRacers: 9,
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
    winnerName: null,
    winnerCarName: null,
    winnerIsPlayer: false,
    standings: [],
    nextCornerName: 'Eau Rouge',
    nextCornerAdvisory: 'Flat-out uphill left-right',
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

test('formatLapDelta identifies personal best and positive slower deltas', () => {
  assert.deepEqual(formatLapDelta(null, null), {text: '', isBest: false});
  assert.deepEqual(formatLapDelta(32.4, 32.4), {text: 'PB', isBest: true});
  assert.deepEqual(formatLapDelta(34.18, 32.4), {text: '+1.8s', isBest: false});
});

test('buildLapTimerViewModel hides outside circuit sessions and reflects countdown, live, and finished states', () => {
  const hidden = buildLapTimerViewModel(null);
  assert.equal(hidden.visible, false);
  assert.equal(hidden.previousFormatted, '--:--.-');
  assert.equal(hidden.bestFormatted, '--:--.-');

  const grid = buildLapTimerViewModel(
    makeSnapshot({countdownActive: true, lapTimeSec: 0})
  );
  assert.equal(grid.visible, true);
  assert.equal(grid.statusTone, 'ready');
  assert.equal(grid.statusLabel, 'GRID');
  assert.equal(grid.currentFormatted, '0:00.0');
  assert.equal(grid.previousFormatted, '--:--.-');
  assert.equal(grid.bestFormatted, '--:--.-');

  const lap2Live = buildLapTimerViewModel(
    makeSnapshot({
      lap: 2,
      lapTimeSec: 18.7,
      previousLapTimeSec: 44.2,
      bestLapTimeSec: 44.2,
    })
  );
  assert.equal(lap2Live.statusTone, 'live');
  assert.equal(lap2Live.lapLabel, '2 / 3');
  assert.equal(lap2Live.currentFormatted, '0:18.7');
  assert.equal(lap2Live.previousFormatted, '0:44.2');
  assert.equal(lap2Live.bestFormatted, '0:44.2');
  assert.equal(lap2Live.deltaText, 'PB');
  assert.equal(lap2Live.isPreviousBest, true);

  const lap3SlowerPrev = buildLapTimerViewModel(
    makeSnapshot({
      lap: 3,
      lapTimeSec: 12.1,
      previousLapTimeSec: 46.5,
      bestLapTimeSec: 44.2,
    })
  );
  assert.equal(lap3SlowerPrev.previousFormatted, '0:46.5');
  assert.equal(lap3SlowerPrev.bestFormatted, '0:44.2');
  assert.equal(lap3SlowerPrev.deltaText, '+2.3s');
  assert.equal(lap3SlowerPrev.isPreviousBest, false);

  const finished = buildLapTimerViewModel(
    makeSnapshot({
      lap: 3,
      lapTimeSec: 0,
      previousLapTimeSec: 41.8,
      bestLapTimeSec: 41.8,
      raceFinished: true,
    })
  );
  assert.equal(finished.statusTone, 'finished');
  assert.equal(finished.statusLabel, 'CHECKERED');
  assert.equal(finished.lapLabel, '3 / 3');
  assert.equal(finished.previousFormatted, '0:41.8');
  assert.equal(finished.bestFormatted, '0:41.8');
});
