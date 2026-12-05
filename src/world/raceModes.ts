import type {
  CarId,
  RaceDifficulty,
  RaceModeId,
  RaceModeSpec,
  RaceProgressionState,
  RaceRewardSummary,
  RaceTelemetrySnapshot,
  RaceTrackId,
} from '../types';
import {RACE_TRACK_ORDER, RACE_TRACK_PRESETS} from './raceTracks';

export const DEFAULT_RACE_MODE_ID: RaceModeId = 'circuit';
export const DEFAULT_RACE_DIFFICULTY: RaceDifficulty = 'pro';

export const RACE_MODE_ORDER: RaceModeId[] = [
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

export const RACE_DIFFICULTIES: RaceDifficulty[] = ['rookie', 'pro', 'legend'];

export interface RaceDifficultySpec {
  id: RaceDifficulty;
  label: string;
  aiSpeedScale: number;
  aiAccelScale: number;
  aiSkillScale: number;
  timerBonusFactor: number;
  rewardMultiplier: number;
  pursuerSpeedBoostMs: number;
}

export const RACE_DIFFICULTY_SPECS: Record<RaceDifficulty, RaceDifficultySpec> = {
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    aiSpeedScale: 0.86,
    aiAccelScale: 0.86,
    aiSkillScale: 0.88,
    timerBonusFactor: 1.15,
    rewardMultiplier: 1.0,
    pursuerSpeedBoostMs: 6,
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    aiSpeedScale: 0.99,
    aiAccelScale: 1.0,
    aiSkillScale: 1.0,
    timerBonusFactor: 1.0,
    rewardMultiplier: 1.35,
    pursuerSpeedBoostMs: 11,
  },
  legend: {
    id: 'legend',
    label: 'Legend',
    aiSpeedScale: 1.11,
    aiAccelScale: 1.14,
    aiSkillScale: 1.12,
    timerBonusFactor: 0.9,
    rewardMultiplier: 1.8,
    pursuerSpeedBoostMs: 16,
  },
};

export const RACE_MODE_SPECS: Record<RaceModeId, RaceModeSpec> = {
  last_car_standing: {
    id: 'last_car_standing',
    iconId: 'last_car_standing',
    name: 'Last Car Standing',
    shortLabel: 'Last Standing',
    shortDesc: 'Last car at each KO gate is out.',
    formatTag: '6 Cars · CP KO',
    rules:
      'Start in a 6-car pack. At every knockout checkpoint sector, the car in last place is eliminated until only 1 survivor remains.',
    lapsLabel: '5 KO Sectors',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 2,
    gridOpponents: 5,
    baseRewardCredits: 180,
    winRewardCredits: 650,
    championTrophy: true,
    usesCheckpoints: true,
  },
  speed_trap: {
    id: 'speed_trap',
    iconId: 'speed_trap',
    name: 'Speed Trap',
    shortLabel: 'Speed Trap',
    shortDesc: 'Clock top velocity at 4 radar gates.',
    formatTag: '4 Radar Traps',
    rules:
      'Radar traps clock your speed at 4 checkpoints along the course. Highest recorded speed through the final speed trap wins.',
    lapsLabel: '1 Lap · 4 Traps',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 1,
    gridOpponents: 5,
    baseRewardCredits: 150,
    winRewardCredits: 520,
    championTrophy: true,
    usesCheckpoints: true,
  },
  checkpoint_rush: {
    id: 'checkpoint_rush',
    iconId: 'checkpoint_rush',
    name: 'Checkpoint Rush',
    shortLabel: 'CP Rush',
    shortDesc: 'Beat the clock through 6 time gates.',
    formatTag: 'Timer · 6 CPs',
    rules:
      'Race against the clock through 6 sequential route checkpoints. Each gate adds bonus seconds—reach the finish before time runs out.',
    lapsLabel: '42s Base + Bonus',
    hasTimer: true,
    defaultTimerSec: 42,
    defaultLaps: 1,
    gridOpponents: 3,
    baseRewardCredits: 140,
    winRewardCredits: 480,
    championTrophy: true,
    usesCheckpoints: true,
  },
  showdown_1v1: {
    id: 'showdown_1v1',
    iconId: 'showdown_1v1',
    name: '1v1 Showdown',
    shortLabel: '1v1 Showdown',
    shortDesc: '3-round knockout duel vs rival ace.',
    formatTag: '1v1 · 3 Rnds',
    rules:
      'Head-to-head duel against a rival champion. Win your round to advance through Quarterfinal, Semifinal, and Final.',
    lapsLabel: '1 Lap × 3 Rounds',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 1,
    gridOpponents: 1,
    baseRewardCredits: 160,
    winRewardCredits: 720,
    championTrophy: true,
    isSeries: true,
    totalRounds: 3,
  },
  drift_king: {
    id: 'drift_king',
    iconId: 'drift_king',
    name: 'Drift King',
    shortLabel: 'Drift King',
    shortDesc: 'Chain slides for combo drift points.',
    formatTag: '65s · Drift Pts',
    rules:
      'Slide through corners on a drift timer. Earn points from drift angle, speed, and multiplier combos—highest drift score wins.',
    lapsLabel: '65s Drift Heat',
    hasTimer: true,
    defaultTimerSec: 65,
    defaultLaps: 2,
    gridOpponents: 3,
    baseRewardCredits: 170,
    winRewardCredits: 580,
    championTrophy: true,
    usesCheckpoints: true,
  },
  pursuit_escape: {
    id: 'pursuit_escape',
    iconId: 'pursuit_escape',
    name: 'Pursuit Escape',
    shortLabel: 'Pursuit',
    shortDesc: 'Outrun interceptors until time expires.',
    formatTag: '48s · Evade',
    rules:
      'High-speed interceptor pursuers chase and try to box you in. Evade capture until the escape timer expires—getting pinned fails the run.',
    lapsLabel: '48s Survival',
    hasTimer: true,
    defaultTimerSec: 48,
    defaultLaps: 3,
    gridOpponents: 4,
    baseRewardCredits: 190,
    winRewardCredits: 680,
    championTrophy: true,
  },
  time_attack: {
    id: 'time_attack',
    iconId: 'time_attack',
    name: 'Time Attack',
    shortLabel: 'Time Attack',
    shortDesc: 'Solo hot-lap chase for track records.',
    formatTag: 'Solo · Best Lap',
    rules:
      'Pure solo hot-lapping with an open track. Set your fastest lap time—best times are saved automatically per circuit and car.',
    lapsLabel: '2 Flying Laps',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 2,
    gridOpponents: 0,
    baseRewardCredits: 130,
    winRewardCredits: 420,
    championTrophy: true,
  },
  circuit: {
    id: 'circuit',
    iconId: 'circuit',
    name: 'Circuit Race',
    shortLabel: 'Circuit',
    shortDesc: '8-car multi-lap pack battle from grid.',
    formatTag: '8 Cars · Laps',
    rules:
      'Classic multi-lap closed-circuit battle from standing grid lights. Outbrake rivals into technical corners and lead across the final lap.',
    lapsLabel: '2–3 Laps (Track)',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 3,
    gridOpponents: 7,
    baseRewardCredits: 160,
    winRewardCredits: 560,
    championTrophy: true,
  },
  sprint: {
    id: 'sprint',
    iconId: 'sprint',
    name: 'Sprint Race',
    shortLabel: 'Sprint',
    shortDesc: 'One-shot point-to-point full-throttle dash.',
    formatTag: 'Point-to-Point',
    rules:
      'All-out single-stage dash from the start gantry to the distant finish arch with zero lap repeats. First across the line takes the win.',
    lapsLabel: '1 Point-to-Point',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 1,
    gridOpponents: 5,
    baseRewardCredits: 140,
    winRewardCredits: 460,
    championTrophy: true,
    usesCheckpoints: true,
  },
  drag: {
    id: 'drag',
    iconId: 'drag',
    name: 'Drag Race',
    shortLabel: 'Drag Strip',
    shortDesc: '600m launch reaction & manual shift duel.',
    formatTag: '600m Straight',
    rules:
      'Dead-straight 600 m quarter-mile-plus strip duel. Nail launch reaction at lights-out, hit clean manual gear shifts, and cross first.',
    lapsLabel: '600 m Straight',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 1,
    gridOpponents: 1,
    baseRewardCredits: 135,
    winRewardCredits: 450,
    championTrophy: true,
    isStraightStrip: true,
    usesCheckpoints: true,
  },
  elimination: {
    id: 'elimination',
    iconId: 'elimination',
    name: 'Elimination Race',
    shortLabel: 'Elimination',
    shortDesc: 'Last driver each lap gets eliminated.',
    formatTag: '5 Cars · Lap KO',
    rules:
      'Multi-car endurance knockout. After every completed lap round, the trailing last-place driver is removed until the final champion stands.',
    lapsLabel: '4 Lap Rounds',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 4,
    gridOpponents: 4,
    baseRewardCredits: 185,
    winRewardCredits: 660,
    championTrophy: true,
  },
  tournament: {
    id: 'tournament',
    iconId: 'tournament',
    name: 'Tournament Mode',
    shortLabel: 'Tournament',
    shortDesc: '3-track championship series for trophy.',
    formatTag: '3-Race Series',
    rules:
      '3-round Championship Series across rotating circuits. Finish Top 3 in Round 1 and Top 2 in Round 2 to fight for the Champion Trophy.',
    lapsLabel: '2 Laps × 3 Races',
    hasTimer: false,
    defaultTimerSec: 0,
    defaultLaps: 2,
    gridOpponents: 5,
    baseRewardCredits: 220,
    winRewardCredits: 1100,
    championTrophy: true,
    isSeries: true,
    totalRounds: 3,
  },
};

export function isValidRaceModeId(value: unknown): value is RaceModeId {
  return typeof value === 'string' && value in RACE_MODE_SPECS;
}

export function isValidRaceDifficulty(value: unknown): value is RaceDifficulty {
  return typeof value === 'string' && value in RACE_DIFFICULTY_SPECS;
}

export function getRaceModeSpec(modeId: RaceModeId): RaceModeSpec {
  return RACE_MODE_SPECS[modeId] ?? RACE_MODE_SPECS.circuit;
}

export function buildTournamentTrackSequence(startTrackId: RaceTrackId): RaceTrackId[] {
  const idx = RACE_TRACK_ORDER.indexOf(startTrackId);
  const start = idx >= 0 ? idx : 0;
  const picks: RaceTrackId[] = [];
  for (let i = 0; i < 3; i++) {
    picks.push(RACE_TRACK_ORDER[(start + i * 3) % RACE_TRACK_ORDER.length]);
  }
  return picks;
}

export function getTimeAttackGoldTargetSec(
  trackId: RaceTrackId,
  difficulty: RaceDifficulty
): number {
  const track = RACE_TRACK_PRESETS[trackId] ?? RACE_TRACK_PRESETS.spa;
  // Target based on simulated lap length & brisk average pace
  const avgSpeedMs = difficulty === 'legend' ? 66 : difficulty === 'pro' ? 58 : 50;
  return Math.round((track.simLengthM / avgSpeedMs) * 10) / 10;
}

export const RACE_PROGRESSION_STORAGE_KEY = 'clutchcraft_race_progress_v1';

export function createDefaultRaceProgression(): RaceProgressionState {
  return {
    credits: 0,
    trophies: 0,
    winsTotal: 0,
    racesCompleted: 0,
    winsByMode: {},
    bestLapByTrackCar: {},
    bestTimeByModeTrack: {},
    bestDriftScoreByTrack: {},
    bestDriftScoreOverall: 0,
    bestSpeedTrapKmh: 0,
    bestDragTimeSec: null,
    showdownRound: 1,
    tournament: {
      active: false,
      round: 1,
      totalRounds: 3,
      points: 0,
      trackOrder: buildTournamentTrackSequence('spa'),
    },
  };
}

function getSafeRaceStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeNumericRecord(
  raw: unknown,
  minValue: number,
  roundInt: boolean
): Record<string, number> {
  if (!isPlainRecord(raw)) return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === 'number' && Number.isFinite(val) && val >= minValue) {
      result[key] = roundInt ? Math.round(val) : val;
    }
  }
  return result;
}

function sanitizePartialNumericRecord<K extends string>(
  raw: unknown,
  minValue: number,
  roundInt: boolean
): Partial<Record<K, number>> {
  return sanitizeNumericRecord(raw, minValue, roundInt) as Partial<Record<K, number>>;
}

export function loadRaceProgression(): RaceProgressionState {
  const fallback = createDefaultRaceProgression();
  const storage = getSafeRaceStorage();
  if (!storage) {
    return fallback;
  }
  try {
    const raw = storage.getItem(RACE_PROGRESSION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<RaceProgressionState>;
    if (!isPlainRecord(parsed)) return fallback;

    const rawTournament = isPlainRecord(parsed.tournament) ? parsed.tournament : null;
    const validTrackOrder =
      rawTournament &&
      Array.isArray(rawTournament.trackOrder) &&
      rawTournament.trackOrder.length === 3 &&
      new Set(rawTournament.trackOrder).size === 3 &&
      rawTournament.trackOrder.every(
        (id): id is RaceTrackId =>
          typeof id === 'string' && Object.prototype.hasOwnProperty.call(RACE_TRACK_PRESETS, id)
      )
        ? ([...rawTournament.trackOrder] as RaceTrackId[])
        : buildTournamentTrackSequence('spa');

    return {
      credits:
        typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
          ? Math.max(0, Math.round(parsed.credits))
          : 0,
      trophies:
        typeof parsed.trophies === 'number' && Number.isFinite(parsed.trophies)
          ? Math.max(0, Math.round(parsed.trophies))
          : 0,
      winsTotal:
        typeof parsed.winsTotal === 'number' && Number.isFinite(parsed.winsTotal)
          ? Math.max(0, Math.round(parsed.winsTotal))
          : 0,
      racesCompleted:
        typeof parsed.racesCompleted === 'number' && Number.isFinite(parsed.racesCompleted)
          ? Math.max(0, Math.round(parsed.racesCompleted))
          : 0,
      winsByMode: sanitizePartialNumericRecord<RaceModeId>(parsed.winsByMode, 0, true),
      bestLapByTrackCar: sanitizeNumericRecord(parsed.bestLapByTrackCar, 0.01, false),
      bestTimeByModeTrack: sanitizeNumericRecord(parsed.bestTimeByModeTrack, 0.01, false),
      bestDriftScoreByTrack: sanitizePartialNumericRecord<RaceTrackId>(
        parsed.bestDriftScoreByTrack,
        0,
        true
      ),
      bestDriftScoreOverall:
        typeof parsed.bestDriftScoreOverall === 'number' && Number.isFinite(parsed.bestDriftScoreOverall)
          ? Math.max(0, Math.round(parsed.bestDriftScoreOverall))
          : 0,
      bestSpeedTrapKmh:
        typeof parsed.bestSpeedTrapKmh === 'number' && Number.isFinite(parsed.bestSpeedTrapKmh)
          ? Math.max(0, Math.round(parsed.bestSpeedTrapKmh))
          : 0,
      bestDragTimeSec:
        typeof parsed.bestDragTimeSec === 'number' &&
        Number.isFinite(parsed.bestDragTimeSec) &&
        parsed.bestDragTimeSec > 0
          ? parsed.bestDragTimeSec
          : null,
      showdownRound:
        typeof parsed.showdownRound === 'number' &&
        Number.isFinite(parsed.showdownRound) &&
        parsed.showdownRound >= 1 &&
        parsed.showdownRound <= 3
          ? Math.round(parsed.showdownRound)
          : 1,
      tournament: rawTournament
        ? {
            active: rawTournament.active === true,
            round:
              typeof rawTournament.round === 'number' &&
              Number.isFinite(rawTournament.round) &&
              rawTournament.round >= 1 &&
              rawTournament.round <= 3
                ? Math.round(rawTournament.round)
                : 1,
            totalRounds: 3,
            points:
              typeof rawTournament.points === 'number' && Number.isFinite(rawTournament.points)
                ? Math.max(0, Math.round(rawTournament.points))
                : 0,
            trackOrder: validTrackOrder,
          }
        : fallback.tournament,
    };
  } catch {
    return fallback;
  }
}

export function saveRaceProgression(state: RaceProgressionState): void {
  const storage = getSafeRaceStorage();
  if (!storage) return;
  try {
    storage.setItem(RACE_PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function getBestLapKey(trackId: RaceTrackId, carId: CarId): string {
  return `${trackId}::${carId}`;
}

export function getBestModeTrackKey(modeId: RaceModeId, trackId: RaceTrackId): string {
  return `${modeId}::${trackId}`;
}

/**
 * Computes rewards, updates personal records & career progression, and persists to localStorage.
 */
export function recordRaceOutcome(
  progress: RaceProgressionState,
  snap: RaceTelemetrySnapshot,
  playerCarId: CarId
): RaceRewardSummary {
  const modeSpec = getRaceModeSpec(snap.modeId);
  const diffSpec = RACE_DIFFICULTY_SPECS[snap.difficulty] ?? RACE_DIFFICULTY_SPECS.pro;
  const breakdown: string[] = [];

  progress.racesCompleted += 1;

  let credits = 0;
  let trophyEarned = false;
  let isNewBestTime = false;
  let isNewBestDrift = false;
  let isNewBestSpeed = false;

  const wonEvent = !snap.raceFailed && snap.winnerIsPlayer;
  const podiumFinish = !snap.raceFailed && snap.position <= 3;
  const seriesChampion = snap.seriesChampion;

  if (snap.raceFailed) {
    credits += Math.round(modeSpec.baseRewardCredits * 0.45 * diffSpec.rewardMultiplier);
    breakdown.push(`Attempt Bonus +${credits} Cr`);
  } else if (wonEvent) {
    credits += Math.round(modeSpec.winRewardCredits * diffSpec.rewardMultiplier);
    breakdown.push(`${modeSpec.shortLabel} Victory +${credits} Cr`);
    trophyEarned = !modeSpec.isSeries || seriesChampion;
  } else if (podiumFinish) {
    const podiumScale = snap.position === 2 ? 0.65 : 0.45;
    const val = Math.round(modeSpec.winRewardCredits * podiumScale * diffSpec.rewardMultiplier);
    credits += val;
    breakdown.push(`P${snap.position} Podium +${val} Cr`);
  } else {
    const finishVal = Math.round(modeSpec.baseRewardCredits * diffSpec.rewardMultiplier);
    credits += finishVal;
    breakdown.push(`Race Finish +${finishVal} Cr`);
  }

  if (seriesChampion) {
    const champBonus = Math.round(450 * diffSpec.rewardMultiplier);
    credits += champBonus;
    trophyEarned = true;
    breakdown.push(`Series Champion Bonus +${champBonus} Cr`);
  }

  if (wonEvent || seriesChampion) {
    progress.winsTotal += 1;
    progress.winsByMode[snap.modeId] = (progress.winsByMode[snap.modeId] ?? 0) + 1;
  }

  // Save best lap time per (trackId, carId)
  if (snap.bestLapTimeSec !== null && snap.bestLapTimeSec > 2) {
    const lapKey = getBestLapKey(snap.trackId, playerCarId);
    const prevLap = progress.bestLapByTrackCar[lapKey];
    if (prevLap === undefined || snap.bestLapTimeSec < prevLap) {
      progress.bestLapByTrackCar[lapKey] = Math.round(snap.bestLapTimeSec * 100) / 100;
      isNewBestTime = true;
      const pbBonus = 90;
      credits += pbBonus;
      breakdown.push(`New Track/Car Best +${pbBonus} Cr`);
    }
  }

  // Save best race time for non-timer completion modes
  if (!snap.raceFailed && !modeSpec.hasTimer && snap.totalRaceTimeSec > 1) {
    const modeTrackKey = getBestModeTrackKey(snap.modeId, snap.trackId);
    const prevModeTime = progress.bestTimeByModeTrack[modeTrackKey];
    if (prevModeTime === undefined || snap.totalRaceTimeSec < prevModeTime) {
      progress.bestTimeByModeTrack[modeTrackKey] = Math.round(snap.totalRaceTimeSec * 100) / 100;
      if (snap.modeId === 'drag') {
        isNewBestTime = true;
        if (progress.bestDragTimeSec === null || snap.totalRaceTimeSec < progress.bestDragTimeSec) {
          progress.bestDragTimeSec = Math.round(snap.totalRaceTimeSec * 100) / 100;
        }
      }
    }
  }

  // Save best Drift King score
  if (snap.modeId === 'drift_king' && snap.driftScore > 0) {
    const roundedDrift = Math.round(snap.driftScore);
    const prevTrackDrift = progress.bestDriftScoreByTrack[snap.trackId] ?? 0;
    if (roundedDrift > prevTrackDrift) {
      progress.bestDriftScoreByTrack[snap.trackId] = roundedDrift;
      isNewBestDrift = true;
    }
    if (roundedDrift > progress.bestDriftScoreOverall) {
      progress.bestDriftScoreOverall = roundedDrift;
      isNewBestDrift = true;
      credits += 110;
      breakdown.push('New Drift Record +110 Cr');
    }
  }

  // Save best Speed Trap speed
  if (snap.peakTrapSpeedKmh !== null && snap.peakTrapSpeedKmh > 0) {
    const roundedTrap = Math.round(snap.peakTrapSpeedKmh);
    if (roundedTrap > progress.bestSpeedTrapKmh) {
      progress.bestSpeedTrapKmh = roundedTrap;
      isNewBestSpeed = true;
      if (snap.modeId === 'speed_trap') {
        credits += 75;
        breakdown.push('New Radar Record +75 Cr');
      }
    }
  }

  // Update 1v1 Showdown / Tournament multi-round progression
  if (snap.modeId === 'showdown_1v1') {
    if (snap.seriesChampion || snap.raceFailed || !snap.seriesCanAdvance) {
      progress.showdownRound = 1;
    } else if (snap.seriesCanAdvance) {
      progress.showdownRound = Math.min(3, snap.seriesRound + 1);
    }
  } else if (snap.modeId === 'tournament') {
    if (snap.seriesChampion || snap.raceFailed || !snap.seriesCanAdvance) {
      progress.tournament = {
        active: false,
        round: 1,
        totalRounds: 3,
        points: 0,
        trackOrder: buildTournamentTrackSequence(snap.trackId),
      };
    } else if (snap.seriesCanAdvance) {
      progress.tournament = {
        ...progress.tournament,
        active: true,
        round: Math.min(3, snap.seriesRound + 1),
        points: snap.seriesPoints,
      };
    }
  }

  progress.credits += credits;
  if (trophyEarned) {
    progress.trophies += 1;
  }
  saveRaceProgression(progress);

  return {
    creditsEarned: credits,
    trophyEarned,
    isNewBestTime,
    isNewBestDrift,
    isNewBestSpeed,
    winRecorded: wonEvent || seriesChampion,
    championCrowned: seriesChampion,
    breakdown,
  };
}
