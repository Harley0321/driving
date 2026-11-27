import type {RaceTelemetrySnapshot} from '../types';

export interface LapDeltaDisplay {
  text: string;
  isBest: boolean;
}

export interface LapTimerViewModel {
  visible: boolean;
  trackName: string;
  lapLabel: string;
  statusLabel: string;
  statusTone: 'ready' | 'live' | 'finished';
  currentFormatted: string;
  previousFormatted: string;
  bestFormatted: string;
  deltaText: string;
  isPreviousBest: boolean;
}

/**
 * Formats a lap duration in seconds as `m:ss.d` (e.g. `1:05.3`), rounding to
 * the nearest tenth of a second before decomposing minutes/seconds so `59.96`
 * rolls cleanly to `1:00.0`. Null/non-finite inputs render as `--:--.-`.
 */
export function formatLapTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '--:--.-';
  }
  const totalTenths = Math.max(0, Math.round(seconds * 10));
  const mins = Math.floor(totalTenths / 600);
  const remTenths = totalTenths % 600;
  const secs = Math.floor(remTenths / 10);
  const tenths = remTenths % 10;
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/**
 * Computes a compact comparison badge between the previous completed lap and
 * the session's best lap.
 */
export function formatLapDelta(
  previousLapSec: number | null | undefined,
  bestLapSec: number | null | undefined
): LapDeltaDisplay {
  if (
    previousLapSec === null ||
    previousLapSec === undefined ||
    !Number.isFinite(previousLapSec) ||
    bestLapSec === null ||
    bestLapSec === undefined ||
    !Number.isFinite(bestLapSec)
  ) {
    return {text: '', isBest: false};
  }

  const prevTenths = Math.max(0, Math.round(previousLapSec * 10));
  const bestTenths = Math.max(0, Math.round(bestLapSec * 10));
  const diffTenths = prevTenths - bestTenths;
  if (diffTenths <= 0) {
    return {text: 'PB', isBest: true};
  }
  return {
    text: `+${(diffTenths / 10).toFixed(1)}s`,
    isBest: false,
  };
}

/**
 * Projects live race telemetry onto the persistent HUD lap timer display.
 */
export function buildLapTimerViewModel(
  raceTelemetry: RaceTelemetrySnapshot | null | undefined
): LapTimerViewModel {
  if (!raceTelemetry) {
    return {
      visible: false,
      trackName: '',
      lapLabel: '',
      statusLabel: 'READY',
      statusTone: 'ready',
      currentFormatted: '0:00.0',
      previousFormatted: '--:--.-',
      bestFormatted: '--:--.-',
      deltaText: '',
      isPreviousBest: false,
    };
  }

  const delta = formatLapDelta(
    raceTelemetry.previousLapTimeSec,
    raceTelemetry.bestLapTimeSec
  );

  const statusTone: LapTimerViewModel['statusTone'] = raceTelemetry.raceFinished
    ? 'finished'
    : raceTelemetry.countdownActive
      ? 'ready'
      : 'live';

  const statusLabel = raceTelemetry.raceFinished
    ? 'CHECKERED'
    : raceTelemetry.countdownActive
      ? 'GRID'
      : 'LIVE';

  const lapLabel = raceTelemetry.raceFinished
    ? `${raceTelemetry.totalLaps} / ${raceTelemetry.totalLaps}`
    : `${raceTelemetry.lap} / ${raceTelemetry.totalLaps}`;

  return {
    visible: true,
    trackName: raceTelemetry.trackName,
    lapLabel,
    statusLabel,
    statusTone,
    currentFormatted: formatLapTime(raceTelemetry.lapTimeSec),
    previousFormatted: formatLapTime(raceTelemetry.previousLapTimeSec),
    bestFormatted: formatLapTime(raceTelemetry.bestLapTimeSec),
    deltaText: delta.text,
    isPreviousBest: delta.isBest,
  };
}
