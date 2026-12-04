import type {RaceTelemetrySnapshot} from '../types';

export type LapDeltaTone = 'none' | 'positive' | 'negative';

export interface LapDeltaDisplay {
  text: string;
  isBest: boolean;
  tone: LapDeltaTone;
}

export interface LapTimerViewModel {
  visible: boolean;
  trackName: string;
  lapLabel: string;
  headerLabel: string;
  statusLabel: string;
  statusTone: 'ready' | 'live' | 'finished';
  currentFormatted: string;
  previousFormatted: string;
  bestFormatted: string;
  deltaText: string;
  deltaTone: LapDeltaTone;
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
 * Formats a signed delta in seconds (`best - current`), where positive values
 * indicate faster pace than personal best (green) and negative values indicate
 * slower pace (orange).
 */
export function formatSignedLapDelta(
  deltaSec: number | null | undefined
): LapDeltaDisplay {
  if (deltaSec === null || deltaSec === undefined || !Number.isFinite(deltaSec)) {
    return {text: '', isBest: false, tone: 'none'};
  }
  const diffTenths = Math.round(deltaSec * 10);
  if (diffTenths >= 0) {
    return {
      text: `+${(diffTenths / 10).toFixed(1)}s`,
      isBest: true,
      tone: 'positive',
    };
  }
  return {
    text: `-${(Math.abs(diffTenths) / 10).toFixed(1)}s`,
    isBest: false,
    tone: 'negative',
  };
}

/**
 * Computes a signed comparison badge between a lap duration and the player's
 * personal best (`best - compared`), returning `+X.Xs` (positive/faster/green)
 * or `-X.Xs` (negative/slower/orange).
 */
export function formatLapDelta(
  comparedLapSec: number | null | undefined,
  bestLapSec: number | null | undefined
): LapDeltaDisplay {
  if (
    comparedLapSec === null ||
    comparedLapSec === undefined ||
    !Number.isFinite(comparedLapSec) ||
    bestLapSec === null ||
    bestLapSec === undefined ||
    !Number.isFinite(bestLapSec)
  ) {
    return {text: '', isBest: false, tone: 'none'};
  }

  const comparedTenths = Math.max(0, Math.round(comparedLapSec * 10));
  const bestTenths = Math.max(0, Math.round(bestLapSec * 10));
  const diffTenths = bestTenths - comparedTenths;
  return formatSignedLapDelta(diffTenths / 10);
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
      headerLabel: '',
      statusLabel: 'READY',
      statusTone: 'ready',
      currentFormatted: '0:00.0',
      previousFormatted: '--:--.-',
      bestFormatted: '--:--.-',
      deltaText: '',
      deltaTone: 'none',
      isPreviousBest: false,
    };
  }

  let isPreviousBest = false;
  if (
    raceTelemetry.previousLapTimeSec !== null &&
    Number.isFinite(raceTelemetry.previousLapTimeSec) &&
    raceTelemetry.bestLapTimeSec !== null &&
    Number.isFinite(raceTelemetry.bestLapTimeSec)
  ) {
    isPreviousBest =
      Math.round(raceTelemetry.previousLapTimeSec * 10) <=
      Math.round(raceTelemetry.bestLapTimeSec * 10);
  }

  let delta: LapDeltaDisplay = {text: '', isBest: false, tone: 'none'};
  if (
    raceTelemetry.bestLapTimeSec !== null &&
    Number.isFinite(raceTelemetry.bestLapTimeSec)
  ) {
    if (!raceTelemetry.raceFinished) {
      if (
        raceTelemetry.liveDeltaSec !== undefined &&
        raceTelemetry.liveDeltaSec !== null
      ) {
        delta = formatSignedLapDelta(raceTelemetry.liveDeltaSec);
      } else if (raceTelemetry.previousLapTimeSec !== null) {
        delta = formatLapDelta(
          raceTelemetry.previousLapTimeSec,
          raceTelemetry.bestLapTimeSec
        );
      } else {
        delta = formatLapDelta(
          raceTelemetry.lapTimeSec,
          raceTelemetry.bestLapTimeSec
        );
      }
    } else if (raceTelemetry.lastLapDeltaSec !== undefined) {
      delta = formatSignedLapDelta(raceTelemetry.lastLapDeltaSec);
    } else {
      delta = formatLapDelta(
        raceTelemetry.previousLapTimeSec,
        raceTelemetry.bestLapTimeSec
      );
    }
  }

  const statusTone: LapTimerViewModel['statusTone'] = raceTelemetry.raceFinished
    ? 'finished'
    : raceTelemetry.countdownActive
      ? 'ready'
      : 'live';

  const completedCleanly = raceTelemetry.raceFinished && !raceTelemetry.raceFailed;
  const statusLabel = raceTelemetry.raceFinished
    ? raceTelemetry.raceFailed
      ? 'FAILED'
      : 'CHECKERED'
    : raceTelemetry.countdownActive
      ? 'GRID'
      : 'LIVE';

  const lapLabel = completedCleanly
    ? `${raceTelemetry.totalLaps} / ${raceTelemetry.totalLaps}`
    : `${raceTelemetry.lap} / ${raceTelemetry.totalLaps}`;

  let headerLabel: string;
  switch (raceTelemetry.modeId) {
    case 'drag':
      headerLabel = 'Drag Strip';
      break;
    case 'sprint':
      headerLabel = 'Point-to-Point';
      break;
    case 'checkpoint_rush':
      headerLabel = 'Checkpoints';
      break;
    case 'speed_trap':
      headerLabel = 'Speed Traps';
      break;
    case 'pursuit_escape':
      headerLabel = 'Pursuit';
      break;
    case 'drift_king':
      headerLabel = 'Drift Zone';
      break;
    default:
      headerLabel = `Lap ${lapLabel}`;
      break;
  }

  return {
    visible: true,
    trackName: raceTelemetry.trackName,
    lapLabel,
    headerLabel,
    statusLabel,
    statusTone,
    currentFormatted: formatLapTime(raceTelemetry.lapTimeSec),
    previousFormatted: formatLapTime(raceTelemetry.previousLapTimeSec),
    bestFormatted: formatLapTime(raceTelemetry.bestLapTimeSec),
    deltaText: delta.text,
    deltaTone: delta.tone,
    isPreviousBest,
  };
}

