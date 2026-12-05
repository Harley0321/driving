import {CAR_ORDER, CAR_PRESETS} from '../constants';
import type {
  CarId,
  CarPreset,
  RaceDifficulty,
  RaceModeId,
  RaceOpponentClass,
  RaceStandingEntry,
  RaceTelemetrySnapshot,
  RaceTrackId,
} from '../types';
import {
  DEFAULT_RACE_DIFFICULTY,
  DEFAULT_RACE_MODE_ID,
  RACE_DIFFICULTIES,
  RACE_MODE_ORDER,
  RACE_DIFFICULTY_SPECS,
  getRaceModeSpec,
  getTimeAttackGoldTargetSec,
} from './raceModes';
import {
  DEFAULT_RACE_TRACK_ID,
  RACE_TRACK_ORDER,
  RACE_TRACK_PRESETS,
  sampleRaceTrackCurvature,
  getRaceTrackSectorInfo,
} from './raceTracks';
import {wrapLoopS, wrappedForwardDistance} from './trafficFlow';

export const RACE_ROAD_HALF_WIDTH_M = 6.2;
export const RACE_LANES_X = [-3.6, 0, 3.6] as const;
export const DEFAULT_RACE_GRID_COUNT = 8;
export const DRAG_STRIP_DISTANCE_M = 600;
export const DRAG_STRIP_LOOP_M = 900;
const LAP_SPLIT_BUCKETS = 100;
const RACE_AI_CURVE_PROBE_DISTANCES = [20, 48, 86, 134, 190] as const;

function createEmptyLapSplits(): number[] {
  const splits = new Array<number>(LAP_SPLIT_BUCKETS + 1).fill(Number.NaN);
  splits[0] = 0;
  return splits;
}

function recordLapSplitProgress(
  splits: number[],
  lapFraction: number,
  lapTimeSec: number
): void {
  const clamped = Math.min(1, Math.max(0, lapFraction));
  const targetIdx = Math.min(
    LAP_SPLIT_BUCKETS,
    Math.max(0, Math.floor(clamped * LAP_SPLIT_BUCKETS))
  );
  if (targetIdx === 0 || !Number.isNaN(splits[targetIdx])) return;

  let prevIdx = targetIdx - 1;
  while (prevIdx > 0 && Number.isNaN(splits[prevIdx])) {
    prevIdx -= 1;
  }
  const prevVal = Number.isNaN(splits[prevIdx]) ? 0 : splits[prevIdx];
  const span = targetIdx - prevIdx;
  for (let i = prevIdx + 1; i <= targetIdx; i++) {
    const t = (i - prevIdx) / span;
    splits[i] = prevVal + (lapTimeSec - prevVal) * t;
  }
}

function finalizeLapSplits(splits: number[], totalLapTimeSec: number): number[] {
  const result = [...splits];
  recordLapSplitProgress(result, 1, totalLapTimeSec);
  result[LAP_SPLIT_BUCKETS] = totalLapTimeSec;
  for (let i = 1; i <= LAP_SPLIT_BUCKETS; i++) {
    if (Number.isNaN(result[i])) {
      result[i] = result[i - 1];
    }
  }
  return result;
}

function interpolateLapSplits(splits: number[], lapFraction: number): number {
  const clamped = Math.min(1, Math.max(0, lapFraction));
  const scaled = clamped * LAP_SPLIT_BUCKETS;
  const lowIdx = Math.min(LAP_SPLIT_BUCKETS, Math.floor(scaled));
  const highIdx = Math.min(LAP_SPLIT_BUCKETS, lowIdx + 1);
  const t = scaled - lowIdx;
  const lowVal = Number.isNaN(splits[lowIdx]) ? 0 : splits[lowIdx];
  const highVal = Number.isNaN(splits[highIdx]) ? lowVal : splits[highIdx];
  return lowVal + (highVal - lowVal) * t;
}

const AI_DRIVER_NAMES = [
  'M. Rossi',
  'L. Moreau',
  'K. Takahashi',
  'S. Vance',
  'E. Lindqvist',
  'C. Oliveira',
  'J. Albon',
  'A. Berg',
  'T. Leclerc',
  'N. Sato',
] as const;

const PURSUER_UNIT_NAMES = [
  'Interceptor-01',
  'Interceptor-02',
  'Enforcer-03',
  'Enforcer-04',
  'Vanguard-05',
] as const;

export interface RaceGateMarker {
  index: number;
  distanceM: number;
  wrappedS: number;
  kind: 'checkpoint' | 'speed_trap' | 'drift' | 'finish' | 'knockout';
  cleared: boolean;
}

export interface RaceOpponentAgent {
  id: number;
  racerName: string;
  car: CarPreset;
  role: 'racer' | 'pursuer';
  /** Wrapped lap distance along loop [0 .. loopLengthM) */
  s: number;
  /** Monotonic total progress distance from race start (m), used for live standings */
  totalProgressM: number;
  laneX: number;
  targetLaneX: number;
  currentSpeedMs: number;
  topSpeedMs: number;
  accelMps2: number;
  cornerSkill: number;
  braking: boolean;
  overtakeCooldownSec: number;
  tacticalTimerSec?: number;
  cachedAiGapAheadM?: number;
  cachedAiLeadSpeedMs?: number;
  /** Small launch stagger after green light */
  launchDelaySec: number;
  /** Elapsed race time when this opponent crossed the finish line */
  finishTimeSec: number | null;
  eliminated: boolean;
  eliminatedOrder: number;
  driftScore: number;
  driftRateBias: number;
  trapSpeedsKmh: number[];
  finalTrapSpeedKmh: number | null;
  peakTrapSpeedKmh: number;
}

export interface RaceModeOptions {
  modeId?: RaceModeId;
  difficulty?: RaceDifficulty;
  seriesRound?: number;
  seriesTotalRounds?: number;
  seriesPoints?: number;
}

export interface RaceState {
  modeId: RaceModeId;
  difficulty: RaceDifficulty;
  trackId: RaceTrackId;
  opponentClass: RaceOpponentClass;
  playerCarId: CarId;
  playerCarName: string;
  playerCarCategory: CarPreset['category'];
  loopLengthM: number;
  totalRaceDistM: number;
  totalLaps: number;
  countdownSec: number;
  lightsLit: number;
  goBannerTimerSec: number;
  raceStarted: boolean;
  raceFinished: boolean;
  raceFailed: boolean;
  failReason: string | null;
  raceElapsedSec: number;
  playerPrevWrappedS: number;
  playerProgressM: number;
  playerLap: number;
  lapTimeSec: number;
  previousLapTimeSec: number | null;
  bestLapTimeSec: number | null;
  currentLapSplits: number[];
  bestLapSplits: number[] | null;
  liveDeltaSec: number | null;
  lastLapDeltaSec: number | null;
  lapTimesSec: number[];
  playerFinishTimeSec: number | null;
  playerPosition: number;
  standings: RaceStandingEntry[];
  winnerName: string | null;
  winnerCarName: string | null;
  winnerIsPlayer: boolean;
  opponents: RaceOpponentAgent[];
  // Mode extensions
  timeRemainingSec: number | null;
  gates: RaceGateMarker[];
  checkpointsCleared: number;
  nextGateIndex: number;
  eliminationCount: number;
  nextEliminationIdx: number;
  latestTrapSpeedKmh: number | null;
  finalTrapSpeedKmh: number | null;
  peakTrapSpeedKmh: number;
  driftScore: number;
  driftLivePoints: number;
  driftCombo: number;
  driftComboClock: number;
  driftPauseClock: number;
  driftActive: boolean;
  pursuitCapturePct: number;
  nearestPursuerDistM: number | null;
  dragReactionSec: number | null;
  dragMovedAfterGreen: boolean;
  dragJumpStart: boolean;
  dragLaunchGrade: string | null;
  dragShiftBonusCount: number;
  lastObservedShiftQuality: 'none' | 'perfect' | 'good' | 'rough' | 'grind';
  seriesRound: number;
  seriesTotalRounds: number;
  seriesPoints: number;
  seriesCanAdvance: boolean;
  seriesAdvanced: boolean;
  seriesChampion: boolean;
  calloutText: string | null;
  calloutTimerSec: number;
}

export interface RacePlayerInput {
  s: number;
  lateral: number;
  speedMs: number;
  driftAngleDeg?: number;
  isDrifting?: boolean;
  lastShiftQuality?: 'none' | 'perfect' | 'good' | 'rough' | 'grind';
  gear?: number;
}

/**
 * Selects a balanced grid roster of Hypercars, Supercars, JDM Legends, and Luxury cars
 * matching the chosen opponent class filter.
 */
export function selectRaceRoster(
  opponentClass: RaceOpponentClass,
  playerCarId: CarId,
  count = DEFAULT_RACE_GRID_COUNT
): CarPreset[] {
  const safeCount = Number.isFinite(count)
    ? Math.max(0, Math.min(16, Math.floor(count)))
    : DEFAULT_RACE_GRID_COUNT;
  if (safeCount === 0) return [];
  const safePlayerCarId = CAR_ORDER.includes(playerCarId) ? playerCarId : CAR_ORDER[0];
  const safeClass: RaceOpponentClass =
    opponentClass === 'Hypercar' ||
    opponentClass === 'Supercar' ||
    opponentClass === 'JDM' ||
    opponentClass === 'Luxury'
      ? opponentClass
      : 'mixed';
  const hypercars = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Hypercar' && c.id !== safePlayerCarId
  );
  const supercars = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Supercar' && c.id !== safePlayerCarId
  );
  const jdm = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'JDM' && c.id !== safePlayerCarId
  );
  const luxury = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Luxury' && c.id !== safePlayerCarId
  );

  const roster: CarPreset[] = [];
  if (safeClass === 'Hypercar') {
    for (let i = 0; i < safeCount; i++) {
      roster.push(hypercars[i % hypercars.length]);
    }
    return roster;
  }
  if (safeClass === 'Supercar') {
    for (let i = 0; i < safeCount; i++) {
      roster.push(supercars[i % supercars.length]);
    }
    return roster;
  }
  if (safeClass === 'JDM') {
    for (let i = 0; i < safeCount; i++) {
      roster.push(jdm[i % jdm.length]);
    }
    return roster;
  }
  if (safeClass === 'Luxury') {
    for (let i = 0; i < safeCount; i++) {
      roster.push(luxury[i % luxury.length]);
    }
    return roster;
  }

  let h = 0;
  let s = 0;
  let j = 0;
  let l = 0;
  for (let i = 0; i < safeCount; i++) {
    const mod = i % 4;
    if (mod === 0) {
      roster.push(hypercars[h % hypercars.length]);
      h++;
    } else if (mod === 1) {
      roster.push(supercars[s % supercars.length]);
      s++;
    } else if (mod === 2) {
      roster.push(jdm[j % jdm.length]);
      j++;
    } else {
      roster.push(luxury[l % luxury.length]);
      l++;
    }
  }
  return roster;
}

function buildGatesForMode(
  modeId: RaceModeId,
  loopLengthM: number,
  totalRaceDistM: number,
  opponentCount: number
): RaceGateMarker[] {
  const gates: RaceGateMarker[] = [];
  if (modeId === 'checkpoint_rush') {
    const count = 6;
    for (let i = 1; i <= count; i++) {
      const dist = Math.round((totalRaceDistM * i) / count);
      gates.push({
        index: i - 1,
        distanceM: dist,
        wrappedS: wrapLoopS(dist, loopLengthM),
        kind: i === count ? 'finish' : 'checkpoint',
        cleared: false,
      });
    }
  } else if (modeId === 'speed_trap') {
    const fractions = [0.24, 0.5, 0.76, 1.0];
    fractions.forEach((f, idx) => {
      const dist = Math.round(totalRaceDistM * f);
      gates.push({
        index: idx,
        distanceM: dist,
        wrappedS: wrapLoopS(dist, loopLengthM),
        kind: 'speed_trap',
        cleared: false,
      });
    });
  } else if (modeId === 'last_car_standing') {
    const sectors = Math.max(1, opponentCount);
    for (let i = 1; i <= sectors; i++) {
      const dist = Math.round((totalRaceDistM * i) / sectors);
      gates.push({
        index: i - 1,
        distanceM: dist,
        wrappedS: wrapLoopS(dist, loopLengthM),
        kind: i === sectors ? 'finish' : 'knockout',
        cleared: false,
      });
    }
  } else if (modeId === 'drift_king') {
    const fracs = [0.22, 0.52, 0.82];
    fracs.forEach((f, idx) => {
      const dist = Math.round(loopLengthM * f);
      gates.push({
        index: idx,
        distanceM: dist,
        wrappedS: wrapLoopS(dist, loopLengthM),
        kind: 'drift',
        cleared: false,
      });
    });
  } else if (modeId === 'sprint' || modeId === 'drag') {
    gates.push({
      index: 0,
      distanceM: totalRaceDistM,
      wrappedS: wrapLoopS(totalRaceDistM, loopLengthM),
      kind: 'finish',
      cleared: false,
    });
  }
  return gates;
}

/**
 * Creates a fresh race grid state supporting all 12 competition modes while staying
 * backward-compatible with standard Circuit Race defaults.
 */
export function createRaceState(
  trackId: RaceTrackId,
  opponentClass: RaceOpponentClass,
  playerCarId: CarId,
  count?: number,
  totalLapsOverride?: number,
  modeOptions: RaceModeOptions = {}
): RaceState {
  const options =
    modeOptions && typeof modeOptions === 'object' ? modeOptions : {};
  const requestedMode = options.modeId ?? DEFAULT_RACE_MODE_ID;
  const modeId: RaceModeId = RACE_MODE_ORDER.includes(requestedMode)
    ? requestedMode
    : DEFAULT_RACE_MODE_ID;
  const requestedDifficulty = options.difficulty ?? DEFAULT_RACE_DIFFICULTY;
  const difficulty: RaceDifficulty = RACE_DIFFICULTIES.includes(requestedDifficulty)
    ? requestedDifficulty
    : DEFAULT_RACE_DIFFICULTY;
  const safeTrackId = RACE_TRACK_ORDER.includes(trackId) ? trackId : DEFAULT_RACE_TRACK_ID;
  const safePlayerCarId = CAR_ORDER.includes(playerCarId) ? playerCarId : CAR_ORDER[0];
  const safeOpponentClass: RaceOpponentClass =
    opponentClass === 'Hypercar' ||
    opponentClass === 'Supercar' ||
    opponentClass === 'JDM' ||
    opponentClass === 'Luxury'
      ? opponentClass
      : 'mixed';
  const modeSpec = getRaceModeSpec(modeId);
  const diffSpec = RACE_DIFFICULTY_SPECS[difficulty];
  const track = RACE_TRACK_PRESETS[safeTrackId];
  const playerCar = CAR_PRESETS[safePlayerCarId];

  const isDrag = modeId === 'drag';
  const loopLengthM = isDrag ? DRAG_STRIP_LOOP_M : track.simLengthM;
  const requestedCount =
    count === undefined
      ? modeId === 'circuit'
        ? DEFAULT_RACE_GRID_COUNT
        : modeSpec.gridOpponents
      : Number.isFinite(count)
        ? Math.floor(count)
        : modeSpec.gridOpponents;
  const opponentCount = Math.max(0, Math.min(16, requestedCount));

  let totalLaps =
    totalLapsOverride && Number.isFinite(totalLapsOverride) && totalLapsOverride >= 1
      ? Math.min(10, Math.round(totalLapsOverride))
      : modeId === 'circuit'
        ? track.defaultLaps
        : modeSpec.defaultLaps;

  if (modeId === 'elimination') {
    totalLaps = Math.max(1, opponentCount);
  } else if (modeId === 'sprint' || modeId === 'drag' || modeId === 'checkpoint_rush' || modeId === 'speed_trap' || modeId === 'showdown_1v1') {
    totalLaps = 1;
  }

  let totalRaceDistM = loopLengthM * totalLaps;
  if (isDrag) {
    totalRaceDistM = DRAG_STRIP_DISTANCE_M;
  } else if (modeId === 'last_car_standing') {
    totalRaceDistM = Math.round(loopLengthM * 1.25);
    totalLaps = 2;
  }

  const seriesRound = Number.isFinite(options.seriesRound)
    ? Math.max(1, Math.min(99, Math.floor(options.seriesRound!)))
    : 1;
  const requestedSeriesRounds = options.seriesTotalRounds ?? modeSpec.totalRounds ?? 1;
  const seriesTotalRounds = Number.isFinite(requestedSeriesRounds)
    ? Math.max(1, Math.min(99, Math.floor(requestedSeriesRounds)))
    : 1;
  const seriesPoints = Number.isFinite(options.seriesPoints)
    ? Math.max(0, options.seriesPoints!)
    : 0;

  // For 1v1 Showdown / Drag, match opponent class cleanly around player's category if mixed
  const roster = selectRaceRoster(safeOpponentClass, safePlayerCarId, opponentCount);
  const seriesRoundBoost =
    modeId === 'showdown_1v1' || modeId === 'tournament'
      ? 1 + (seriesRound - 1) * 0.055
      : 1;

  const opponents: RaceOpponentAgent[] = roster.map((car, index) => {
    let gridS = 10 + Math.floor(index / 2) * 11 + (index % 2 === 1 ? 4.5 : 0);
    let laneX = index % 2 === 0 ? -2.7 : 2.7;

    if (isDrag) {
      gridS = 0;
      laneX = 2.4;
    } else if (modeId === 'showdown_1v1') {
      gridS = 4;
      laneX = 2.6;
    } else if (modeId === 'pursuit_escape') {
      const pursuitOffsets = [-22, 22, -38, 44, -54];
      const offset = pursuitOffsets[index % pursuitOffsets.length];
      gridS = offset;
      laneX = index % 2 === 0 ? -2.8 : 2.8;
    }

    const classFactor =
      car.category === 'Hypercar'
        ? 0.92
        : car.category === 'Supercar'
          ? 0.84
          : car.category === 'JDM'
            ? 0.86
            : 0.75;
    const skillOffset = ((index * 17) % 10) * 0.012;
    const baseTopMs = (car.topSpeedKmh / 3.6) * classFactor * (0.9 + skillOffset);
    const playerBaseTopMs = (playerCar.topSpeedKmh / 3.6) * 0.9;

    // Match drag/1v1 rival reasonably to player's car pace scaled by difficulty
    const targetPaceMs =
      isDrag || modeId === 'showdown_1v1'
        ? (baseTopMs * 0.45 + playerBaseTopMs * 0.55) * diffSpec.aiSpeedScale * seriesRoundBoost
        : baseTopMs * diffSpec.aiSpeedScale * seriesRoundBoost;

    const topSpeedMs = Math.min(106, Math.max(44, targetPaceMs));
    const baseAccel =
      car.category === 'Hypercar'
        ? 11.2 + (index % 3) * 0.8
        : car.category === 'Supercar'
          ? 9.4 + (index % 3) * 0.6
          : car.category === 'JDM'
            ? 9.1 + (index % 3) * 0.55
            : 7.4 + (index % 3) * 0.5;
    const accelMps2 =
      (isDrag ? Math.max(baseAccel, playerCar.powerHp / 42) : baseAccel) *
      diffSpec.aiAccelScale *
      seriesRoundBoost;

    const cornerSkill =
      (car.category === 'Hypercar'
        ? 1.15
        : car.category === 'Supercar'
          ? 1.05
          : car.category === 'JDM'
            ? 1.07
            : 0.92) * diffSpec.aiSkillScale;

    return {
      id: index,
      racerName:
        modeId === 'pursuit_escape'
          ? PURSUER_UNIT_NAMES[index % PURSUER_UNIT_NAMES.length]
          : AI_DRIVER_NAMES[index % AI_DRIVER_NAMES.length],
      car,
      role: modeId === 'pursuit_escape' ? 'pursuer' : 'racer',
      s: wrapLoopS(gridS, loopLengthM),
      totalProgressM: gridS,
      laneX,
      targetLaneX: laneX,
      currentSpeedMs: 0,
      topSpeedMs,
      accelMps2,
      cornerSkill,
      braking: false,
      overtakeCooldownSec: 0,
      tacticalTimerSec: (index % 4) * 0.025,
      cachedAiGapAheadM: Infinity,
      cachedAiLeadSpeedMs: topSpeedMs,
      launchDelaySec: isDrag
        ? 0.14 + (difficulty === 'rookie' ? 0.14 : difficulty === 'pro' ? 0.06 : 0)
        : 0.08 + (index % 4) * 0.07,
      finishTimeSec: null,
      eliminated: false,
      eliminatedOrder: 0,
      driftScore: 0,
      driftRateBias: (0.85 + ((index * 13) % 7) * 0.05) * diffSpec.aiSpeedScale,
      trapSpeedsKmh: [],
      finalTrapSpeedKmh: null,
      peakTrapSpeedKmh: 0,
    };
  });

  const timeRemainingSec = modeSpec.hasTimer
    ? modeId === 'checkpoint_rush'
      ? Math.round(modeSpec.defaultTimerSec * diffSpec.timerBonusFactor)
      : modeSpec.defaultTimerSec
    : null;

  const gates = buildGatesForMode(modeId, loopLengthM, totalRaceDistM, opponentCount);

  return {
    modeId,
    difficulty,
    trackId: safeTrackId,
    opponentClass: safeOpponentClass,
    playerCarId: safePlayerCarId,
    playerCarName: playerCar.shortName,
    playerCarCategory: playerCar.category,
    loopLengthM,
    totalRaceDistM,
    totalLaps,
    countdownSec: 3.2,
    lightsLit: 1,
    goBannerTimerSec: 0,
    raceStarted: false,
    raceFinished: false,
    raceFailed: false,
    failReason: null,
    raceElapsedSec: 0,
    playerPrevWrappedS: 0,
    playerProgressM: 0,
    playerLap: 1,
    lapTimeSec: 0,
    previousLapTimeSec: null,
    bestLapTimeSec: null,
    currentLapSplits: createEmptyLapSplits(),
    bestLapSplits: null,
    liveDeltaSec: null,
    lastLapDeltaSec: null,
    lapTimesSec: [],
    playerFinishTimeSec: null,
    playerPosition: opponents.length + 1,
    standings: [],
    winnerName: null,
    winnerCarName: null,
    winnerIsPlayer: false,
    opponents,
    timeRemainingSec,
    gates,
    checkpointsCleared: 0,
    nextGateIndex: 0,
    eliminationCount: 0,
    nextEliminationIdx: 0,
    latestTrapSpeedKmh: null,
    finalTrapSpeedKmh: null,
    peakTrapSpeedKmh: 0,
    driftScore: 0,
    driftLivePoints: 0,
    driftCombo: 1,
    driftComboClock: 0,
    driftPauseClock: 0,
    driftActive: false,
    pursuitCapturePct: 0,
    nearestPursuerDistM: modeId === 'pursuit_escape' ? 22 : null,
    dragReactionSec: null,
    dragMovedAfterGreen: false,
    dragJumpStart: false,
    dragLaunchGrade: null,
    dragShiftBonusCount: 0,
    lastObservedShiftQuality: 'none',
    seriesRound,
    seriesTotalRounds,
    seriesPoints,
    seriesCanAdvance: false,
    seriesAdvanced: false,
    seriesChampion: false,
    calloutText: null,
    calloutTimerSec: 0,
  };
}

function setCallout(race: RaceState, text: string, durationSec = 2.6): void {
  race.calloutText = text;
  race.calloutTimerSec = durationSec;
}

/**
 * Computes the longitudinal track distance (meters) for the 5-light overhead start gantry
 * so the entire starting grid pack sits behind the gantry lights before lights out.
 */
export function computeRaceStartGantryDistanceM(
  modeId: RaceModeId,
  opponents: ReadonlyArray<Pick<RaceOpponentAgent, 'totalProgressM'>>
): number {
  if (modeId === 'drag') return 14;
  let maxAheadGridM = 0;
  for (let i = 0; i < opponents.length; i++) {
    const progress = opponents[i].totalProgressM;
    if (Number.isFinite(progress) && progress > maxAheadGridM) {
      maxAheadGridM = progress;
    }
  }
  return maxAheadGridM > 11.5 ? maxAheadGridM + 6.5 : 18;
}

/**
 * Applies a longitudinal collision correction to both the wrapped track
 * coordinate and signed race progress. Keeping them in lockstep prevents
 * standings and AI world placement from disagreeing when a car is pushed
 * backward across the Start/Finish seam.
 */
export function applyRaceOpponentLongitudinalCorrection(
  opponent: RaceOpponentAgent,
  correctionM: number,
  loopLengthM: number
): void {
  if (!Number.isFinite(correctionM) || !Number.isFinite(loopLengthM) || loopLengthM <= 0) {
    return;
  }
  const currentS = Number.isFinite(opponent.s) ? opponent.s : 0;
  const currentProgress = Number.isFinite(opponent.totalProgressM)
    ? opponent.totalProgressM
    : 0;
  opponent.s = wrapLoopS(currentS + correctionM, loopLengthM);
  opponent.totalProgressM = currentProgress + correctionM;
}

/** Returns race elapsed time at a crossed distance, compensating for within-step overshoot. */
function getRaceTimeAtProgressCrossing(
  race: RaceState,
  crossingDistanceM: number,
  progressDeltaM: number,
  dt: number
): number {
  const distanceAfterCrossing = Math.max(0, race.playerProgressM - crossingDistanceM);
  const timeAfterCrossing =
    progressDeltaM > 0.01 && Number.isFinite(progressDeltaM)
      ? Math.min(dt, (distanceAfterCrossing / progressDeltaM) * dt)
      : 0;
  return Math.max(0.1, race.raceElapsedSec - timeAfterCrossing);
}

function computeSeriesOutcome(race: RaceState): void {
  if (race.modeId === 'showdown_1v1') {
    const wonRound = !race.raceFailed && race.winnerIsPlayer;
    if (wonRound && race.seriesRound < race.seriesTotalRounds) {
      race.seriesCanAdvance = true;
      race.seriesChampion = false;
    } else if (wonRound && race.seriesRound >= race.seriesTotalRounds) {
      race.seriesCanAdvance = false;
      race.seriesChampion = true;
    } else {
      race.seriesCanAdvance = false;
      race.seriesChampion = false;
    }
  } else if (race.modeId === 'tournament') {
    const ptsTable = [10, 8, 6, 4, 2, 1];
    const roundPts = !race.raceFailed ? (ptsTable[race.playerPosition - 1] ?? 1) : 0;
    race.seriesPoints += roundPts;
    const minPos = race.seriesRound === 1 ? 3 : 2;
    const qualified = !race.raceFailed && race.playerPosition <= minPos;
    if (race.seriesRound < race.seriesTotalRounds) {
      race.seriesCanAdvance = qualified;
      race.seriesChampion = false;
      if (!qualified) {
        race.raceFailed = true;
        race.failReason = `Finished P${race.playerPosition} — needed Top ${minPos} to advance.`;
      }
    } else {
      // Finale: Champion if P1 in Finale or top cumulative tournament points
      race.seriesCanAdvance = false;
      race.seriesChampion = !race.raceFailed && race.playerPosition <= 2;
      if (race.playerPosition === 1) {
        race.seriesChampion = true;
      }
    }
  }
}

function finalizeStandings(race: RaceState): void {
  const totalDistM = race.totalRaceDistM;
  const playerFinishSec =
    race.playerFinishTimeSec ?? Math.max(0.1, race.raceElapsedSec);

  interface RawStanding {
    racerName: string;
    carId: CarId;
    carName: string;
    category: CarPreset['category'];
    isPlayer: boolean;
    finished: boolean;
    finishTimeSec: number;
    totalProgressM: number;
    eliminated: boolean;
    eliminatedOrder: number;
    driftScore: number;
    finalTrapSpeedKmh: number;
    peakTrapSpeedKmh: number;
  }

  // Ensure every AI has a final trap speed evaluated on finish in speed_trap mode
  if (race.modeId === 'speed_trap') {
    for (const ai of race.opponents) {
      if (ai.finalTrapSpeedKmh === null) {
        const estKmh = Math.round(
          Math.max(ai.peakTrapSpeedKmh, ai.topSpeedMs * 3.6 * 0.92) * 10
        ) / 10;
        ai.finalTrapSpeedKmh = estKmh;
        ai.peakTrapSpeedKmh = Math.max(ai.peakTrapSpeedKmh, estKmh);
      }
    }
  }

  const playerFinalTrap =
    race.finalTrapSpeedKmh ?? (race.peakTrapSpeedKmh > 0 ? race.peakTrapSpeedKmh : 0);

  const raw: RawStanding[] = [
    {
      racerName: 'You',
      carId: race.playerCarId,
      carName: race.playerCarName,
      category: race.playerCarCategory,
      isPlayer: true,
      finished: !race.raceFailed && race.playerFinishTimeSec !== null,
      finishTimeSec: playerFinishSec,
      totalProgressM: race.playerProgressM,
      eliminated: race.raceFailed && (race.modeId === 'last_car_standing' || race.modeId === 'elimination'),
      eliminatedOrder:
        race.raceFailed && (race.modeId === 'last_car_standing' || race.modeId === 'elimination')
          ? race.eliminationCount
          : 999,
      driftScore: Math.round(race.driftScore),
      finalTrapSpeedKmh: playerFinalTrap,
      peakTrapSpeedKmh: Math.round(race.peakTrapSpeedKmh * 10) / 10,
    },
    ...race.opponents.map((ai) => {
      const aiFinished = ai.finishTimeSec !== null;
      const remainingM = Math.max(0, totalDistM - ai.totalProgressM);
      const projectedSec = aiFinished
        ? ai.finishTimeSec!
        : playerFinishSec + remainingM / Math.max(24, ai.currentSpeedMs, ai.topSpeedMs * 0.72);
      return {
        racerName: ai.racerName,
        carId: ai.car.id,
        carName: ai.car.shortName,
        category: ai.car.category,
        isPlayer: false,
        finished: aiFinished,
        finishTimeSec: projectedSec,
        totalProgressM: ai.totalProgressM,
        eliminated: ai.eliminated,
        eliminatedOrder: ai.eliminated ? ai.eliminatedOrder : 999,
        driftScore: Math.round(ai.driftScore),
        finalTrapSpeedKmh: ai.finalTrapSpeedKmh ?? ai.peakTrapSpeedKmh,
        peakTrapSpeedKmh: Math.round(ai.peakTrapSpeedKmh * 10) / 10,
      };
    }),
  ];

  if (race.modeId === 'drift_king') {
    raw.sort((a, b) => b.driftScore - a.driftScore);
  } else if (race.modeId === 'speed_trap') {
    raw.sort((a, b) => {
      const trapDiff = b.finalTrapSpeedKmh - a.finalTrapSpeedKmh;
      if (Math.abs(trapDiff) > 0.05) return trapDiff;
      return b.peakTrapSpeedKmh - a.peakTrapSpeedKmh;
    });
  } else if (race.modeId === 'pursuit_escape') {
    // Player P1 if escaped, else ranked behind top interceptor
    raw.sort((a, b) => {
      if (a.isPlayer !== b.isPlayer) {
        if (!race.raceFailed) return a.isPlayer ? -1 : 1;
        return a.isPlayer ? 1 : -1;
      }
      return b.totalProgressM - a.totalProgressM;
    });
  } else if (race.modeId === 'last_car_standing' || race.modeId === 'elimination') {
    raw.sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.eliminated && b.eliminated) return b.eliminatedOrder - a.eliminatedOrder;
      return b.totalProgressM - a.totalProgressM;
    });
  } else {
    raw.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeSec - b.finishTimeSec;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgressM - a.totalProgressM;
    });
  }

  const leaderTimeSec = raw[0]?.finishTimeSec ?? playerFinishSec;
  race.standings = raw.map((entry, idx) => ({
    position: idx + 1,
    racerName: entry.racerName,
    carId: entry.carId,
    carName: entry.carName,
    category: entry.category,
    isPlayer: entry.isPlayer,
    finishTimeSec: Math.round(entry.finishTimeSec * 100) / 100,
    gapSec: idx === 0 ? 0 : Math.round(Math.max(0.01, entry.finishTimeSec - leaderTimeSec) * 100) / 100,
    totalProgressM: Math.round(entry.totalProgressM),
    eliminated: entry.eliminated,
    eliminatedOrder: entry.eliminated ? entry.eliminatedOrder : undefined,
    driftScore: race.modeId === 'drift_king' ? entry.driftScore : undefined,
    finalTrapSpeedKmh: race.modeId === 'speed_trap' ? entry.finalTrapSpeedKmh : undefined,
    peakTrapSpeedKmh: race.modeId === 'speed_trap' ? entry.peakTrapSpeedKmh : undefined,
  }));

  const winner = race.standings[0];
  if (winner) {
    race.winnerName = winner.racerName;
    race.winnerCarName = winner.carName;
    race.winnerIsPlayer = !race.raceFailed && winner.isPlayer;
  }
  const playerStanding = race.standings.find((s) => s.isPlayer);
  if (playerStanding) {
    race.playerPosition = playerStanding.position;
  }

  computeSeriesOutcome(race);
}

function updateLivePosition(race: RaceState): void {
  if (race.modeId === 'drift_king') {
    let ahead = 0;
    const playerTotal = race.driftScore + race.driftLivePoints;
    for (const ai of race.opponents) {
      if (ai.driftScore > playerTotal) ahead += 1;
    }
    race.playerPosition = ahead + 1;
    return;
  }
  if (race.modeId === 'speed_trap') {
    const playerTrap = race.finalTrapSpeedKmh ?? race.peakTrapSpeedKmh;
    let ahead = 0;
    for (const ai of race.opponents) {
      const aiTrap = ai.finalTrapSpeedKmh ?? ai.peakTrapSpeedKmh;
      if (aiTrap > playerTrap) ahead += 1;
    }
    race.playerPosition = ahead + 1;
    return;
  }
  if (race.modeId === 'pursuit_escape') {
    race.playerPosition = race.raceFailed ? race.opponents.length + 1 : 1;
    return;
  }
  let aheadCount = 0;
  for (const ai of race.opponents) {
    if (ai.eliminated) continue;
    if (ai.totalProgressM > race.playerProgressM) {
      aheadCount += 1;
    }
  }
  race.playerPosition = aheadCount + 1;
}

function triggerLastPlaceElimination(race: RaceState, gateLabel: string): void {
  let activeCount = 0;
  let lowestIsPlayer = true;
  let lowestProgress = race.playerProgressM;
  let lowestAi: RaceOpponentAgent | null = null;

  for (let i = 0; i < race.opponents.length; i++) {
    const ai = race.opponents[i];
    if (ai.eliminated) continue;
    activeCount += 1;
    if (ai.totalProgressM < lowestProgress) {
      lowestProgress = ai.totalProgressM;
      lowestIsPlayer = false;
      lowestAi = ai;
    }
  }
  if (activeCount === 0) {
    race.playerFinishTimeSec = Math.max(0.1, race.raceElapsedSec);
    race.raceFinished = true;
    race.winnerIsPlayer = true;
    race.winnerName = 'You';
    setCallout(race, `CLEARED · ${gateLabel}`, 3.0);
    return;
  }

  race.eliminationCount += 1;
  if (lowestIsPlayer) {
    race.raceFailed = true;
    race.failReason = `Eliminated in last place at ${gateLabel}!`;
    race.raceFinished = true;
    race.winnerIsPlayer = false;
    setCallout(race, `ELIMINATED · ${gateLabel}`, 4.0);
    return;
  }

  let remainingAfter = activeCount;
  if (lowestAi) {
    lowestAi.eliminated = true;
    lowestAi.eliminatedOrder = race.eliminationCount;
    lowestAi.currentSpeedMs = 0;
    remainingAfter -= 1;
    setCallout(race, `${lowestAi.racerName} ELIMINATED (${gateLabel})`, 2.8);
  }

  if (remainingAfter === 0) {
    race.playerFinishTimeSec = Math.max(0.1, race.raceElapsedSec);
    race.raceFinished = true;
    race.winnerIsPlayer = true;
    setCallout(race, 'LAST CAR STANDING · VICTORY!', 4.0);
  }
}

/**
 * Advances race countdown lights, all 12 competition modes, AI racers & pursuers,
 * lap/checkpoint crossings, drift scoring, speed traps, drag timing, and standings.
 */
export function stepRaceFlow(
  race: RaceState,
  player: RacePlayerInput,
  dt: number
): void {
  const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
  if (safeDt <= 0) return;

  const L = Number.isFinite(race.loopLengthM) && race.loopLengthM > 1
    ? race.loopLengthM
    : RACE_TRACK_PRESETS[DEFAULT_RACE_TRACK_ID].simLengthM;
  const totalRaceDistM =
    Number.isFinite(race.totalRaceDistM) && race.totalRaceDistM > 0
      ? race.totalRaceDistM
      : L * Math.max(1, race.totalLaps || 1);
  const previousProgressM = Number.isFinite(race.playerProgressM) ? race.playerProgressM : 0;
  const playerS = Number.isFinite(player.s)
    ? player.s
    : Number.isFinite(race.playerPrevWrappedS)
      ? race.playerPrevWrappedS
      : 0;
  const playerSpeedMs = Number.isFinite(player.speedMs)
    ? Math.max(-150, Math.min(150, player.speedMs))
    : 0;
  const playerLateral = Number.isFinite(player.lateral)
    ? Math.max(-RACE_ROAD_HALF_WIDTH_M * 2, Math.min(RACE_ROAD_HALF_WIDTH_M * 2, player.lateral))
    : 0;
  const playerDriftAngleDeg = Number.isFinite(player.driftAngleDeg)
    ? Math.max(-180, Math.min(180, player.driftAngleDeg!))
    : 0;
  const playerIsDrifting = player.isDrifting === true;
  const playerShiftQuality =
    player.lastShiftQuality === 'perfect' ||
    player.lastShiftQuality === 'good' ||
    player.lastShiftQuality === 'rough' ||
    player.lastShiftQuality === 'grind'
      ? player.lastShiftQuality
      : 'none';
  const playerGear = Number.isFinite(player.gear)
    ? Math.max(-1, Math.min(7, Math.floor(player.gear!)))
    : 0;
  const wasRaceStartedAtStepStart = race.raceStarted;
  const lapTimeAtStepStart = Number.isFinite(race.lapTimeSec) ? race.lapTimeSec : 0;
  const isStraight = race.modeId === 'drag';
  const wasAlreadyFinished = race.raceFinished;

  if (race.calloutTimerSec > 0) {
    race.calloutTimerSec = Math.max(0, race.calloutTimerSec - safeDt);
    if (race.calloutTimerSec <= 0) {
      race.calloutText = null;
    }
  }

  // 1. Race 5-light start countdown (freeze timers immediately on race finish)
  if (!wasAlreadyFinished) {
    if (!race.raceStarted) {
      race.countdownSec = Math.max(0, race.countdownSec - safeDt);
      const elapsed = 3.2 - race.countdownSec;
      race.lightsLit = Math.min(5, Math.max(1, Math.floor(elapsed / 0.56) + 1));
      if (race.countdownSec <= 0) {
        race.raceStarted = true;
        race.lightsLit = 0;
        race.goBannerTimerSec = 2.0;
      }
    } else {
      race.goBannerTimerSec = Math.max(0, race.goBannerTimerSec - safeDt);
      race.raceElapsedSec += safeDt;
      race.lapTimeSec += safeDt;
      if (race.timeRemainingSec !== null) {
        race.timeRemainingSec = Math.max(0, race.timeRemainingSec - safeDt);
      }
    }
  } else {
    race.goBannerTimerSec = 0;
  }

  // 2. Track player monotonic progress & lap crossings (frozen once race is finished)
  const prevS = Number.isFinite(race.playerPrevWrappedS)
    ? wrapLoopS(race.playerPrevWrappedS, L)
    : currS;
  const currS = wrapLoopS(playerS, L);
  let deltaS = currS - prevS;
  if (deltaS < -L * 0.5) deltaS += L;
  if (deltaS > L * 0.5) deltaS -= L;

  // Early jump-start detection
  if (!wasAlreadyFinished && !race.raceStarted && playerSpeedMs > 2.0 && deltaS > 0.01) {
    race.raceStarted = true;
    race.lightsLit = 0;
    race.goBannerTimerSec = 1.6;
    if (race.modeId === 'drag') {
      race.dragJumpStart = true;
      race.dragReactionSec = 0;
      race.dragLaunchGrade = 'JUMP START';
      setCallout(race, 'FALSE START! Wait for lights out!', 2.6);
    }
  }

  race.playerPrevWrappedS = currS;
  if (!wasAlreadyFinished && race.raceStarted) {
    race.playerProgressM += deltaS;
  }

  // Drag Reaction Time & Launch + Shift Bonus tracking
  if (race.modeId === 'drag' && race.raceStarted && !race.raceFinished) {
    if (!race.dragMovedAfterGreen && !race.dragJumpStart && (playerSpeedMs > 1.8 || race.playerProgressM > 0.35)) {
      race.dragMovedAfterGreen = true;
      const rt = Math.round(race.raceElapsedSec * 1000) / 1000;
      race.dragReactionSec = rt;
      if (rt <= 0.25) {
        race.dragLaunchGrade = 'PERFECT LAUNCH';
        setCallout(race, `PERFECT LAUNCH · ${rt.toFixed(2)}s RT`, 2.4);
      } else if (rt <= 0.48) {
        race.dragLaunchGrade = 'GOOD LAUNCH';
        setCallout(race, `GOOD LAUNCH · ${rt.toFixed(2)}s RT`, 2.0);
      } else {
        race.dragLaunchGrade = 'SLOW LAUNCH';
      }
    }
    const shiftQ = playerShiftQuality;
    if (shiftQ !== race.lastObservedShiftQuality) {
      race.lastObservedShiftQuality = shiftQ;
      if ((shiftQ === 'perfect' || shiftQ === 'good') && playerGear >= 2) {
        race.dragShiftBonusCount += 1;
        setCallout(race, shiftQ === 'perfect' ? 'PERFECT SHIFT BOOST!' : 'CLEAN SHIFT!', 1.4);
      }
    }
  }

  // Live drift scoring from real physics drift angle + speed across all active race modes
  if (race.raceStarted && !race.raceFinished) {
    const absAngle = Math.abs(playerDriftAngleDeg);
    const speedKmh = Math.abs(playerSpeedMs) * 3.6;
    const activelyDrifting =
      speedKmh >= 24 && (playerIsDrifting || absAngle >= 6.5);

    if (activelyDrifting) {
      race.driftActive = true;
      race.driftPauseClock = 0;
      race.driftComboClock += safeDt;
      race.driftCombo = Math.min(5, 1 + Math.floor(race.driftComboClock / 2.2) * 0.5);
      const angleFactor = Math.min(55, Math.max(6.5, absAngle));
      const speedFactor = Math.min(3.2, speedKmh / 48);
      const ptsPerSec = angleFactor * speedFactor * 16 * race.driftCombo;
      race.driftLivePoints += ptsPerSec * safeDt;
    } else {
      race.driftActive = false;
      race.driftPauseClock += safeDt;
      if (race.driftPauseClock >= 0.65 && race.driftLivePoints > 0) {
        race.driftScore += Math.round(race.driftLivePoints);
        race.driftLivePoints = 0;
        race.driftComboClock = 0;
        race.driftCombo = 1;
      }
    }
  }

  // Gate checks (Checkpoint Rush, Speed Trap, Last Car Standing, Drift Zones, Sprint, Drag)
  if (!race.raceFinished && race.raceStarted && race.gates.length > 0) {
    const playerSpeedKmh = Math.round(Math.abs(playerSpeedMs) * 3.6 * 10) / 10;

    if (race.modeId === 'checkpoint_rush') {
      while (true) {
        const nextGate = race.gates[race.nextGateIndex];
        if (!nextGate || nextGate.cleared || race.playerProgressM < nextGate.distanceM) break;

        nextGate.cleared = true;
        race.checkpointsCleared += 1;
        race.nextGateIndex += 1;
        if (nextGate.kind === 'finish' || race.checkpointsCleared >= race.gates.length) {
          race.playerFinishTimeSec = getRaceTimeAtProgressCrossing(
            race,
            nextGate.distanceM,
            Math.max(0, deltaS),
            safeDt
          );
          race.raceFinished = true;
          race.winnerIsPlayer = true;
          setCallout(race, 'ROUTE COMPLETE · VICTORY!', 3.2);
          break;
        }

        if (race.timeRemainingSec !== null) {
          const bonus = Math.round(7.5 * RACE_DIFFICULTY_SPECS[race.difficulty].timerBonusFactor * 10) / 10;
          race.timeRemainingSec += bonus;
        }
        setCallout(race, `CP ${race.checkpointsCleared}/${race.gates.length} · +${(7.5 * RACE_DIFFICULTY_SPECS[race.difficulty].timerBonusFactor).toFixed(1)}s`, 2.2);
      }
    } else if (race.modeId === 'speed_trap') {
      while (true) {
        const nextGate = race.gates[race.nextGateIndex];
        if (!nextGate || nextGate.cleared || race.playerProgressM < nextGate.distanceM) break;

        nextGate.cleared = true;
        race.checkpointsCleared += 1;
        race.nextGateIndex += 1;
        race.latestTrapSpeedKmh = playerSpeedKmh;
        race.peakTrapSpeedKmh = Math.max(race.peakTrapSpeedKmh, playerSpeedKmh);
        if (race.nextGateIndex >= race.gates.length) {
          race.finalTrapSpeedKmh = playerSpeedKmh;
          race.playerFinishTimeSec = getRaceTimeAtProgressCrossing(
            race,
            nextGate.distanceM,
            Math.max(0, deltaS),
            safeDt
          );
          race.raceFinished = true;
          setCallout(race, `FINAL TRAP ${Math.round(playerSpeedKmh)} km/h!`, 3.2);
          break;
        }
        setCallout(race, `TRAP ${race.checkpointsCleared}: ${Math.round(playerSpeedKmh)} km/h`, 2.2);
      }
    }    } else if (race.modeId === 'sprint' || race.modeId === 'drag') {
      if (race.playerProgressM >= totalRaceDistM) {
        const overshoot = Math.max(0, race.playerProgressM - totalRaceDistM);
        const backSec = deltaS > 0.01 ? (overshoot / deltaS) * safeDt : 0;
        race.playerFinishTimeSec = getRaceTimeAtProgressCrossing(
          race,
          totalRaceDistM,
          Math.max(0, deltaS),
          safeDt
        );
        race.raceFinished = true;
        race.gates[0].cleared = true;
        race.checkpointsCleared = 1;
      }
    }
  }

  // Lap-based splits & completions (Circuit, Time Attack, 1v1 Showdown, Tournament, Elimination)
  const usesLaps =
    race.modeId === 'circuit' ||
    race.modeId === 'time_attack' ||
    race.modeId === 'showdown_1v1' ||
    race.modeId === 'tournament' ||
    race.modeId === 'elimination' ||
    race.modeId === 'drift_king';

  if (usesLaps) {
    const newLap = Math.max(1, Math.floor(race.playerProgressM / L) + 1);
    const crossedLap =
      !race.raceFinished &&
      race.raceStarted &&
      newLap > race.playerLap &&
      race.playerProgressM > L * 0.85;
    const stepProgressM = Math.max(0, deltaS);
    const nextLapBoundaryM = race.playerLap * L;
    const distanceToBoundaryM = Math.max(0, nextLapBoundaryM - previousProgressM);
    const timeToBoundarySec =
      crossedLap && stepProgressM > 0.01 && wasRaceStartedAtStepStart
        ? Math.min(safeDt, (distanceToBoundaryM / stepProgressM) * safeDt)
        : 0;
    const timeAfterBoundarySec = crossedLap
      ? Math.max(0, safeDt - timeToBoundarySec)
      : 0;
    const completedLapTimeSec = crossedLap && wasRaceStartedAtStepStart
      ? lapTimeAtStepStart + timeToBoundarySec
      : race.lapTimeSec;

    if (!race.raceFinished && race.raceStarted) {
      const lapBaseM = (race.playerLap - 1) * L;
      const lapFraction = crossedLap
        ? 1
        : Math.max(0, Math.min(1, (race.playerProgressM - lapBaseM) / L));
      recordLapSplitProgress(
        race.currentLapSplits,
        lapFraction,
        crossedLap ? completedLapTimeSec : race.lapTimeSec
      );
    }

    if (crossedLap) {
      if (completedLapTimeSec > 4) {
        const priorBest = race.bestLapTimeSec;
        race.previousLapTimeSec = completedLapTimeSec;
        race.lapTimesSec.push(Math.round(completedLapTimeSec * 100) / 100);
        race.lastLapDeltaSec =
          priorBest !== null ? priorBest - completedLapTimeSec : null;
        if (priorBest === null || completedLapTimeSec < priorBest) {
          race.bestLapTimeSec = completedLapTimeSec;
          race.bestLapSplits = finalizeLapSplits(
            race.currentLapSplits,
            completedLapTimeSec
          );
        }
      }

      race.currentLapSplits = createEmptyLapSplits();
      race.playerLap = newLap;
      race.lapTimeSec = timeAfterBoundarySec;

      if (
        race.modeId !== 'drift_king' &&
        race.modeId !== 'elimination' &&
        race.playerLap > race.totalLaps
      ) {
        race.playerFinishTimeSec = getRaceTimeAtProgressCrossing(
          race,
          totalRaceDistM,
          stepProgressM,
          safeDt
        );
        race.raceFinished = true;
        race.lapTimeSec = 0;
        if (race.modeId === 'time_attack') {
          const goldSec = getTimeAttackGoldTargetSec(race.trackId, race.difficulty);
          const pb = race.bestLapTimeSec ?? race.playerFinishTimeSec;
          race.winnerIsPlayer = true;
          setCallout(
            race,
            pb <= goldSec
              ? `GOLD TARGET BEATEN! ${pb.toFixed(2)}s`
              : `SESSION COMPLETE · PB ${pb.toFixed(2)}s`,
            3.5
          );
        }
      }
    }

    if (!race.raceFinished && race.raceStarted && race.bestLapSplits !== null) {
      const lapBaseM = (race.playerLap - 1) * L;
      const lapFraction = Math.max(0, Math.min(1, (race.playerProgressM - lapBaseM) / L));
      const expectedPbSec = interpolateLapSplits(race.bestLapSplits, lapFraction);
      race.liveDeltaSec = expectedPbSec - race.lapTimeSec;
    } else {
      race.liveDeltaSec = null;
    }
  }
  // Finalize standings immediately on finish before braking AI vehicles down to rest
  if (race.raceFinished && race.standings.length === 0) {
    race.driftActive = false;
    finalizeStandings(race);
  }

  // 3. Step AI rivals & pursuers
  let minPursuerDist = Infinity;
  let closePursuersCount = 0;
  const diffSpec = RACE_DIFFICULTY_SPECS[race.difficulty];

  for (let i = 0; i < race.opponents.length; i++) {
    const ai = race.opponents[i];
    if (ai.eliminated) {
      ai.currentSpeedMs = 0;
      ai.braking = false;
      continue;
    }

    if (race.raceFinished) {
      // Decelerate active AI cars smoothly to a complete safe stop after race end without mutating progress/standings
      ai.currentSpeedMs = Math.max(0, ai.currentSpeedMs - 15.5 * safeDt);
      if (ai.currentSpeedMs < 0.25) {
        ai.currentSpeedMs = 0;
      }
      ai.braking = ai.currentSpeedMs > 0.35;
      if (ai.currentSpeedMs > 0) {
        ai.s = wrapLoopS(ai.s + ai.currentSpeedMs * safeDt, L);
      }
      continue;
    }

    ai.overtakeCooldownSec = Math.max(0, ai.overtakeCooldownSec - safeDt);

    if (!race.raceStarted) {
      ai.currentSpeedMs = 0;
      ai.braking = true;
      continue;
    }

    if (ai.launchDelaySec > 0) {
      ai.launchDelaySec = Math.max(0, ai.launchDelaySec - safeDt);
      ai.currentSpeedMs = 0;
      ai.braking = false;
      continue;
    }

    // Progressive multi-distance corner braking lookahead (0 curvature on drag strip)
    const latGrip = 16.5 * ai.cornerSkill;
    const aiBraking = (ai.role === 'pursuer' ? 22.0 : 17.4) * (0.9 + 0.14 * ai.cornerSkill);
    let cornerLimitMs = ai.topSpeedMs;
    let maxCurv = 0;
    if (!isStraight) {
      const cImmediate = Math.abs(sampleRaceTrackCurvature(ai.s + 6, race.trackId));
      if (cImmediate > 0.0022) {
        const vImmediate = Math.max(15, Math.sqrt(latGrip / cImmediate));
        cornerLimitMs = Math.min(cornerLimitMs, vImmediate);
        maxCurv = Math.max(maxCurv, cImmediate);
      }
      const probeDists = RACE_AI_CURVE_PROBE_DISTANCES;
      for (let pi = 0; pi < probeDists.length; pi++) {
        const d = probeDists[pi];
        const c = Math.abs(sampleRaceTrackCurvature(ai.s + d, race.trackId));
        if (c > 0.0022) {
          const vCorner = Math.max(15, Math.sqrt(latGrip / c));
          const maxSafeApproach = Math.sqrt(vCorner * vCorner + 2 * aiBraking * d);
          if (maxSafeApproach < cornerLimitMs) {
            cornerLimitMs = maxSafeApproach;
          }
          if (d <= 55 && c > maxCurv) {
            maxCurv = c;
          }
        }
      }
    }

    let targetSpeedMs = Math.min(ai.topSpeedMs, Math.max(15, cornerLimitMs));

    if (ai.role === 'pursuer') {
      // Pursuers dynamically close gap to player's longitudinal & lateral position
      const relSigned = race.playerProgressM - ai.totalProgressM; // + means player is ahead
      const absRel = Math.abs(relSigned);
      if (absRel < minPursuerDist) minPursuerDist = absRel;

      const rawPlayerSpd = Math.abs(playerSpeedMs);
      const latDist = Math.abs(ai.laneX - playerLateral);
      const isCloseBox = absRel < 6.5 && latDist < 3.0;
      const chaseFloor = isCloseBox ? rawPlayerSpd : Math.max(12, rawPlayerSpd);
      if (relSigned > 5) {
        // Behind player: surge ahead to intercept
        const surge = Math.min(28, diffSpec.pursuerSpeedBoostMs + relSigned * 0.35);
        targetSpeedMs = Math.min(ai.topSpeedMs * 1.16, Math.min(cornerLimitMs * 1.1, chaseFloor + surge));
      } else if (relSigned < -6) {
        // Ahead of player: slow down / box in front of player's lane
        const brakeDelta = Math.min(26, Math.abs(relSigned) * 0.45);
        targetSpeedMs = Math.max(isCloseBox ? 0 : 8, chaseFloor - brakeDelta);
      } else if (isCloseBox && rawPlayerSpd < 10) {
        // Boxed in next to slow/stopped player: hold speed to keep player pinned
        targetSpeedMs = Math.max(0, rawPlayerSpd * 0.9);
      } else {
        // Side-by-side or tailing close: match & squeeze
        targetSpeedMs = Math.max(10, chaseFloor + 1.5);
      }

      // Steer pursuers to flank & box player
      const flankOffset = i % 2 === 0 ? 0 : i % 4 === 1 ? -1.8 : 1.8;
      ai.targetLaneX = Math.max(-4.5, Math.min(4.5, playerLateral + flankOffset * 0.8));

      if (absRel < 5.6 && latDist < 2.25) {
        closePursuersCount += 1;
      }
    } else if (!isStraight) {
      // Standard racing overtaking & lane safety (AI-to-AI scans throttled to ~10 Hz staggered)
      ai.tacticalTimerSec = (ai.tacticalTimerSec ?? 0) - safeDt;
      const runAiScan = ai.tacticalTimerSec <= 0;
      if (runAiScan) {
        ai.tacticalTimerSec = 0.1;
        let aiGapAhead = Infinity;
        let aiLeadSpeedMs = targetSpeedMs;

        for (let j = 0; j < race.opponents.length; j++) {
          if (i === j) continue;
          const other = race.opponents[j];
          if (other.eliminated) continue;
          if (Math.abs(other.laneX - ai.laneX) > 2.2) continue;
          const gap = wrappedForwardDistance(ai.s, other.s, 1, L);
          if (gap > 0.5 && gap < 34 && gap < aiGapAhead) {
            aiGapAhead = gap;
            aiLeadSpeedMs = other.currentSpeedMs;
          }
        }
        ai.cachedAiGapAheadM = aiGapAhead;
        ai.cachedAiLeadSpeedMs = aiLeadSpeedMs;
      }

      let minGapAhead = ai.cachedAiGapAheadM ?? Infinity;
      let leadSpeedMs = ai.cachedAiLeadSpeedMs ?? targetSpeedMs;

      // Always check player proximity immediately in O(1)
      if (Math.abs(playerLateral - ai.laneX) < 2.3) {
        const playerGap = wrappedForwardDistance(ai.s, currS, 1, L);
        if (playerGap > 0.5 && playerGap < 34 && playerGap < minGapAhead) {
          minGapAhead = playerGap;
          leadSpeedMs = Math.max(0, playerSpeedMs);
        }
      }

      if (minGapAhead < 22 && ai.overtakeCooldownSec <= 0 && (runAiScan || minGapAhead < 18)) {
        for (let li = 0; li < RACE_LANES_X.length; li++) {
          const candidate = RACE_LANES_X[li];
          if (Math.abs(candidate - ai.laneX) <= 1.5) continue;
          let clear = true;
          for (let j = 0; j < race.opponents.length; j++) {
            if (i === j) continue;
            const other = race.opponents[j];
            if (other.eliminated) continue;
            if (Math.abs(other.laneX - candidate) < 2.2) {
              const dAhead = wrappedForwardDistance(ai.s, other.s, 1, L);
              const dBehind = wrappedForwardDistance(other.s, ai.s, 1, L);
              if (dAhead < 18 || dBehind < 12) {
                clear = false;
                break;
              }
            }
          }
          if (clear && Math.abs(playerLateral - candidate) < 2.2) {
            const pAhead = wrappedForwardDistance(ai.s, currS, 1, L);
            const pBehind = wrappedForwardDistance(currS, ai.s, 1, L);
            if (pAhead < 14 || pBehind < 10) clear = false;
          }
          if (clear) {
            ai.targetLaneX = candidate;
            ai.overtakeCooldownSec = 3.2;
            ai.cachedAiGapAheadM = Infinity;
            break;
          }
        }
      } else if (minGapAhead >= 22 && ai.overtakeCooldownSec <= 0) {
        // Steer cleanly toward the inside corner apex when track ahead is open
        const apexCurv = sampleRaceTrackCurvature(ai.s + 36, race.trackId);
        if (Math.abs(apexCurv) > 0.0032) {
          const apexOffset = Math.min(3.6, Math.max(1.2, Math.abs(apexCurv) * 240));
          const candidateApexX = Math.sign(apexCurv) * apexOffset;
          let apexClear = true;
          for (let j = 0; j < race.opponents.length; j++) {
            if (i === j) continue;
            const other = race.opponents[j];
            if (other.eliminated) continue;
            if (Math.abs(other.laneX - candidateApexX) < 2.2) {
              const dAhead = wrappedForwardDistance(ai.s, other.s, 1, L);
              const dBehind = wrappedForwardDistance(other.s, ai.s, 1, L);
              if (dAhead < 14 || dBehind < 9) {
                apexClear = false;
                break;
              }
            }
          }
          if (apexClear && Math.abs(playerLateral - candidateApexX) < 2.2) {
            const pAhead = wrappedForwardDistance(ai.s, currS, 1, L);
            const pBehind = wrappedForwardDistance(currS, ai.s, 1, L);
            if (pAhead < 12 || pBehind < 8) apexClear = false;
          }
          if (apexClear) {
            ai.targetLaneX = candidateApexX;
          }
        }
      }

      if (minGapAhead < 9) {
        targetSpeedMs = Math.min(targetSpeedMs, Math.max(4, leadSpeedMs * 0.72));
      } else if (minGapAhead < 18) {
        targetSpeedMs = Math.min(targetSpeedMs, Math.max(8, leadSpeedMs * 0.94));
      }
    }

    // Clamp target & smoothly steer into targetLaneX within drivable tarmac bounds
    ai.targetLaneX = Math.max(-4.8, Math.min(4.8, ai.targetLaneX));
    const laneDiff = ai.targetLaneX - ai.laneX;
    if (Math.abs(laneDiff) > 0.02) {
      const step = Math.sign(laneDiff) * Math.min(Math.abs(laneDiff), 3.6 * safeDt);
      ai.laneX += step;
    }
    ai.laneX = Math.max(-4.8, Math.min(4.8, ai.laneX));

    const prevSpeed = ai.currentSpeedMs;
    if (ai.currentSpeedMs < targetSpeedMs) {
      ai.currentSpeedMs = Math.min(
        targetSpeedMs,
        ai.currentSpeedMs + ai.accelMps2 * safeDt
      );
      ai.braking = false;
    } else {
      const decel = ai.role === 'pursuer' ? 22.0 : 18.0;
      ai.currentSpeedMs = Math.max(
        targetSpeedMs,
        ai.currentSpeedMs - decel * safeDt
      );
      ai.braking = prevSpeed - ai.currentSpeedMs > 0.12;
    }

    const advanceM = ai.currentSpeedMs * safeDt;
    ai.s = wrapLoopS(ai.s + advanceM, L);
    ai.totalProgressM += advanceM;

    // Speed trap capture for AI
    if (race.modeId === 'speed_trap') {
      for (let g = 0; g < race.gates.length; g++) {
        if (ai.trapSpeedsKmh.length <= g && ai.totalProgressM >= race.gates[g].distanceM) {
          const kSpeed = Math.round(ai.currentSpeedMs * 3.6 * 10) / 10;
          ai.trapSpeedsKmh.push(kSpeed);
          ai.peakTrapSpeedKmh = Math.max(ai.peakTrapSpeedKmh, kSpeed);
          if (g === race.gates.length - 1) {
            ai.finalTrapSpeedKmh = kSpeed;
          }
        }
      }
    }

    // Drift King simulated drift score accrual for AI rivals
    if (race.modeId === 'drift_king' && !race.raceFinished) {
      const cornerLoad = Math.min(1, maxCurv / 0.012);
      const rate = (120 + cornerLoad * 620) * ai.driftRateBias;
      ai.driftScore += rate * safeDt;
    }

    if (ai.finishTimeSec === null && ai.totalProgressM >= totalRaceDistM) {
      const overshoot = ai.totalProgressM - totalRaceDistM;
      const backSec = advanceM > 0.01 ? (overshoot / advanceM) * safeDt : 0;
      ai.finishTimeSec = Math.max(0.1, race.raceElapsedSec - backSec);
    }
  }

  // 3B. AI-to-AI collision avoidance & minimum spacing pass (prevents overlapping rivals)
  if (race.raceStarted && !race.raceFinished && !isStraight) {
    for (let i = 0; i < race.opponents.length; i++) {
      const a = race.opponents[i];
      if (a.eliminated) continue;
      for (let j = i + 1; j < race.opponents.length; j++) {
        const b = race.opponents[j];
        if (b.eliminated) continue;
        let ds = a.s - b.s;
        if (ds > L * 0.5) ds -= L;
        if (ds < -L * 0.5) ds += L;
        const absDs = Math.abs(ds);
        const dx = a.laneX - b.laneX;
        const absDx = Math.abs(dx);
        if (absDs >= 4.8 || absDx >= 2.15) continue;

        if (absDs < 3.6 && absDx < 2.15) {
          const dirX = dx >= 0 ? 1 : -1;
          const pushHalf = Math.min(0.6, (2.15 - absDx) * 0.52);
          a.laneX = Math.max(-4.8, Math.min(4.8, a.laneX + dirX * pushHalf));
          b.laneX = Math.max(-4.8, Math.min(4.8, b.laneX - dirX * pushHalf));
        }

        if (Math.abs(a.laneX - b.laneX) < 1.9 && absDs < 4.6) {
          const aAhead = ds >= 0;
          const leader = aAhead ? a : b;
          const trailer = aAhead ? b : a;
          const nudge = Math.min(2.4, 4.6 - absDs);
          applyRaceOpponentLongitudinalCorrection(trailer, -nudge, L);
          trailer.currentSpeedMs = Math.min(
            trailer.currentSpeedMs,
            Math.max(4, leader.currentSpeedMs * 0.88)
          );
          trailer.braking = true;
        }
      }
    }
  }

  // 4. Mode-specific timer / elimination / pursuit end checks
  if (!race.raceFinished && race.raceStarted) {
    if (race.modeId === 'pursuit_escape') {
      race.nearestPursuerDistM = Number.isFinite(minPursuerDist) ? Math.round(minPursuerDist * 10) / 10 : null;
      const playerKmh = Math.abs(playerSpeedMs) * 3.6;
      if (closePursuersCount >= 2 || (closePursuersCount >= 1 && playerKmh < 65)) {
        const gain = closePursuersCount >= 2 ? 46 : playerKmh < 30 ? 52 : 28;
        race.pursuitCapturePct = Math.min(100, race.pursuitCapturePct + gain * safeDt);
      } else {
        race.pursuitCapturePct = Math.max(0, race.pursuitCapturePct - 20 * safeDt);
      }

      if (race.pursuitCapturePct >= 100) {
        race.raceFinished = true;
        race.raceFailed = true;
        race.failReason = 'Intercepted & pinned by Pursuit units!';
        race.winnerIsPlayer = false;
        setCallout(race, 'BUSTED · PURSUIT CAPTURED!', 4.0);
      } else if (race.timeRemainingSec !== null && race.timeRemainingSec <= 0) {
        race.raceFinished = true;
        race.raceFailed = false;
        race.winnerIsPlayer = true;
        race.playerFinishTimeSec = Math.max(0.1, race.raceElapsedSec);
        setCallout(race, 'ESCAPED PURSUIT · VICTORY!', 4.0);
      }
    } else if (race.modeId === 'checkpoint_rush') {
      if (race.timeRemainingSec !== null && race.timeRemainingSec <= 0) {
        race.raceFinished = true;
        race.raceFailed = true;
        race.failReason = `Ran out of time (${race.checkpointsCleared}/${race.gates.length} checkpoints).`;
        race.winnerIsPlayer = false;
        setCallout(race, 'TIME EXPIRED · MISSION FAILED', 4.0);
      }
    } else if (race.modeId === 'drift_king') {
      if (race.timeRemainingSec !== null && race.timeRemainingSec <= 0) {
        if (race.driftLivePoints > 0) {
          race.driftScore += Math.round(race.driftLivePoints);
          race.driftLivePoints = 0;
        }
        race.driftActive = false;
        race.raceFinished = true;
        race.playerFinishTimeSec = Math.max(0.1, race.raceElapsedSec);
      }
    } else if (race.modeId === 'last_car_standing') {
      // Eliminate last-place active car when (active - 1) cars clear knockout gate k
      while (!race.raceFinished && race.nextEliminationIdx < race.gates.length) {
        const gate = race.gates[race.nextEliminationIdx];
        let totalActive = 1;
        let clearedCount = race.playerProgressM >= gate.distanceM ? 1 : 0;
        for (let oi = 0; oi < race.opponents.length; oi++) {
          const ai = race.opponents[oi];
          if (ai.eliminated) continue;
          totalActive += 1;
          if (ai.totalProgressM >= gate.distanceM) clearedCount += 1;
        }
        if (clearedCount >= Math.max(1, totalActive - 1)) {
          gate.cleared = true;
          race.checkpointsCleared += 1;
          race.nextEliminationIdx += 1;
          triggerLastPlaceElimination(race, `KO Gate ${race.nextEliminationIdx}`);
        } else {
          break;
        }
      }
    } else if (race.modeId === 'elimination') {
      while (!race.raceFinished && race.nextEliminationIdx < race.totalLaps) {
        const lapDist = (race.nextEliminationIdx + 1) * L;
        let totalActive = 1;
        let clearedCount = race.playerProgressM >= lapDist ? 1 : 0;
        for (let oi = 0; oi < race.opponents.length; oi++) {
          const ai = race.opponents[oi];
          if (ai.eliminated) continue;
          totalActive += 1;
          if (ai.totalProgressM >= lapDist) clearedCount += 1;
        }
        if (clearedCount >= Math.max(1, totalActive - 1)) {
          race.nextEliminationIdx += 1;
          triggerLastPlaceElimination(race, `Lap ${race.nextEliminationIdx}`);
        } else {
          break;
        }
      }
    }
  }

  // 5. Compute live or finalized standings
  if (race.raceFinished) {
    if (race.standings.length === 0) {
      finalizeStandings(race);
    }
  } else {
    updateLivePosition(race);
  }
}

export function buildRaceTelemetrySnapshot(
  race: RaceState,
  playerS: number
): RaceTelemetrySnapshot {
  const modeSpec = getRaceModeSpec(race.modeId);
  const track = RACE_TRACK_PRESETS[race.trackId];
  const sector =
    race.modeId === 'drag'
      ? {
          cornerName: 'Drag Strip · 600 m',
          advisory: 'Flat-Out Launch & Crisp Manual Upshifts',
        }
      : getRaceTrackSectorInfo(playerS, race.trackId);

  let activeOpponents = 0;
  for (let i = 0; i < race.opponents.length; i++) {
    if (!race.opponents[i].eliminated) activeOpponents += 1;
  }
  const nextGate = race.gates[race.nextGateIndex];
  const nextCheckpointDistM = nextGate
    ? Math.max(0, Math.round(nextGate.distanceM - race.playerProgressM))
    : null;
  const wrappedS = wrapLoopS(playerS, race.loopLengthM);
  const trackSectorNum = Math.min(
    3,
    Math.max(1, Math.floor((wrappedS / Math.max(1, race.loopLengthM)) * 3) + 1)
  );

  let leaderTrapSpeedKmh = race.finalTrapSpeedKmh ?? race.peakTrapSpeedKmh;
  let leaderDriftScore = Math.round(race.driftScore + race.driftLivePoints);
  for (const ai of race.opponents) {
    const aiTrap = ai.finalTrapSpeedKmh ?? ai.peakTrapSpeedKmh;
    if (aiTrap > leaderTrapSpeedKmh) leaderTrapSpeedKmh = aiTrap;
    if (ai.driftScore > leaderDriftScore) leaderDriftScore = Math.round(ai.driftScore);
  }

  const seriesAdvancementRule =
    race.modeId === 'showdown_1v1'
      ? race.seriesRound < race.seriesTotalRounds
        ? 'Win 1v1 to Advance'
        : 'Win Final for Trophy'
      : race.modeId === 'tournament'
        ? race.seriesRound === 1
          ? 'Finish Top 3 to Advance'
          : race.seriesRound === 2
            ? 'Finish Top 2 for Finale'
            : 'Finale Championship Race'
        : null;

  const diffMult = RACE_DIFFICULTY_SPECS[race.difficulty].rewardMultiplier;
  const previewCredits = Math.round(
    (race.winnerIsPlayer ? modeSpec.winRewardCredits : modeSpec.baseRewardCredits) * diffMult
  );

  return {
    modeId: race.modeId,
    modeName: modeSpec.name,
    difficulty: race.difficulty,
    trackId: race.trackId,
    trackName: race.modeId === 'drag' ? `${track.shortName} Strip` : track.shortName,
    opponentClass: race.opponentClass,
    position: race.playerPosition,
    totalRacers: race.opponents.length + 1,
    activeRacers: (race.raceFailed ? 0 : 1) + activeOpponents,
    lap: Math.min(race.totalLaps, race.playerLap),
    totalLaps: race.totalLaps,
    lapTimeSec: race.lapTimeSec,
    previousLapTimeSec: race.previousLapTimeSec,
    bestLapTimeSec: race.bestLapTimeSec,
    liveDeltaSec: race.liveDeltaSec,
    lastLapDeltaSec: race.lastLapDeltaSec,
    totalRaceTimeSec: race.playerFinishTimeSec ?? race.raceElapsedSec,
    lapTimesSec: [...race.lapTimesSec],
    countdownSec: race.countdownSec,
    lightsLit: race.lightsLit,
    countdownActive: !race.raceStarted,
    goBannerTimerSec: race.goBannerTimerSec,
    raceFinished: race.raceFinished,
    raceFailed: race.raceFailed,
    failReason: race.failReason,
    winnerName: race.winnerName,
    winnerCarName: race.winnerCarName,
    winnerIsPlayer: race.winnerIsPlayer,
    standings: race.standings,
    nextCornerName: sector.cornerName,
    nextCornerAdvisory: sector.advisory,
    timeRemainingSec: race.timeRemainingSec,
    checkpointsCleared: race.checkpointsCleared,
    totalCheckpoints: race.gates.length,
    nextCheckpointDistM,
    sector: trackSectorNum,
    totalSectors: 3,
    recentCallout: race.calloutText,
    latestTrapSpeedKmh: race.latestTrapSpeedKmh,
    finalTrapSpeedKmh: race.finalTrapSpeedKmh,
    peakTrapSpeedKmh: race.peakTrapSpeedKmh > 0 ? Math.round(race.peakTrapSpeedKmh * 10) / 10 : null,
    leaderTrapSpeedKmh: leaderTrapSpeedKmh > 0 ? Math.round(leaderTrapSpeedKmh * 10) / 10 : null,
    driftScore: Math.round(race.driftScore),
    driftLivePoints: Math.round(race.driftLivePoints),
    driftCombo: race.driftCombo,
    driftActive: race.driftActive,
    leaderDriftScore,
    pursuitCapturePct: Math.round(race.pursuitCapturePct),
    nearestPursuerDistM: race.nearestPursuerDistM,
    pursuerCount: race.modeId === 'pursuit_escape' ? race.opponents.length : 0,
    dragReactionSec: race.dragReactionSec,
    dragLaunchGrade: race.dragLaunchGrade,
    dragShiftBonusCount: race.dragShiftBonusCount,
    dragStripLengthM: DRAG_STRIP_DISTANCE_M,
    seriesRound: race.seriesRound,
    seriesTotalRounds: race.seriesTotalRounds,
    seriesPoints: race.seriesPoints,
    seriesCanAdvance: race.seriesCanAdvance,
    seriesAdvanced: race.seriesAdvanced,
    seriesChampion: race.seriesChampion,
    seriesAdvancementRule,
    rewardCredits: previewCredits,
    trophyEarned: !race.raceFailed && race.winnerIsPlayer && (!modeSpec.isSeries || race.seriesChampion),
    isNewRecord: false,
  };
}
