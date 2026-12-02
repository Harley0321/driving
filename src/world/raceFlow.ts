import {CAR_ORDER, CAR_PRESETS} from '../constants';
import type {
  CarId,
  CarPreset,
  RaceOpponentClass,
  RaceStandingEntry,
  RaceTelemetrySnapshot,
  RaceTrackId,
} from '../types';
import {
  RACE_TRACK_PRESETS,
  evaluateRaceTrackCurvature,
  getRaceTrackSectorInfo,
} from './raceTracks';
import {wrapLoopS, wrappedForwardDistance} from './trafficFlow';

export const RACE_ROAD_HALF_WIDTH_M = 6.2;
export const RACE_LANES_X = [-3.6, 0, 3.6] as const;
export const DEFAULT_RACE_GRID_COUNT = 8;
const LAP_SPLIT_BUCKETS = 100;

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

export interface RaceOpponentAgent {
  id: number;
  racerName: string;
  car: CarPreset;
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
  /** Small launch stagger after green light */
  launchDelaySec: number;
  /** Elapsed race time when this opponent crossed the finish line */
  finishTimeSec: number | null;
}

export interface RaceState {
  trackId: RaceTrackId;
  opponentClass: RaceOpponentClass;
  playerCarId: CarId;
  playerCarName: string;
  playerCarCategory: CarPreset['category'];
  loopLengthM: number;
  totalLaps: number;
  countdownSec: number;
  lightsLit: number;
  goBannerTimerSec: number;
  raceStarted: boolean;
  raceFinished: boolean;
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
}

export interface RacePlayerInput {
  s: number;
  lateral: number;
  speedMs: number;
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
  const hypercars = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Hypercar' && c.id !== playerCarId
  );
  const supercars = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Supercar' && c.id !== playerCarId
  );
  const jdm = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'JDM' && c.id !== playerCarId
  );
  const luxury = CAR_ORDER.map((id) => CAR_PRESETS[id]).filter(
    (c) => c.category === 'Luxury' && c.id !== playerCarId
  );

  const roster: CarPreset[] = [];
  if (opponentClass === 'Hypercar') {
    for (let i = 0; i < count; i++) {
      roster.push(hypercars[i % hypercars.length]);
    }
    return roster;
  }
  if (opponentClass === 'Supercar') {
    for (let i = 0; i < count; i++) {
      roster.push(supercars[i % supercars.length]);
    }
    return roster;
  }
  if (opponentClass === 'JDM') {
    for (let i = 0; i < count; i++) {
      roster.push(jdm[i % jdm.length]);
    }
    return roster;
  }
  if (opponentClass === 'Luxury') {
    for (let i = 0; i < count; i++) {
      roster.push(luxury[i % luxury.length]);
    }
    return roster;
  }

  // Mixed grid: cycle Hypercar -> Supercar -> JDM -> Luxury so all four classes pack the grid
  let h = 0;
  let s = 0;
  let j = 0;
  let l = 0;
  for (let i = 0; i < count; i++) {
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

/**
 * Creates a fresh race grid state with staggered 2-wide starting slots ahead of player.
 * Player starts on back-of-grid slot s=0, rivals staged ahead at +10m .. +52m.
 */
export function createRaceState(
  trackId: RaceTrackId,
  opponentClass: RaceOpponentClass,
  playerCarId: CarId,
  count = DEFAULT_RACE_GRID_COUNT,
  totalLapsOverride?: number
): RaceState {
  const track = RACE_TRACK_PRESETS[trackId];
  const playerCar = CAR_PRESETS[playerCarId];
  const roster = selectRaceRoster(opponentClass, playerCarId, count);
  const totalLaps =
    totalLapsOverride && Number.isFinite(totalLapsOverride) && totalLapsOverride >= 1
      ? Math.min(10, Math.round(totalLapsOverride))
      : track.defaultLaps;

  const opponents: RaceOpponentAgent[] = roster.map((car, index) => {
    const row = Math.floor(index / 2);
    const col = index % 2;
    const gridS = 10 + row * 11 + (col === 1 ? 4.5 : 0);
    const laneX = col === 0 ? -2.7 : 2.7;

    // Class-tiered pace so Hypercars battle up front, Supercars & JDM mid-pack, Luxury grand-tourer pace
    const classFactor =
      car.category === 'Hypercar'
        ? 0.92
        : car.category === 'Supercar'
          ? 0.84
          : car.category === 'JDM'
            ? 0.86
            : 0.75;
    const skillOffset = ((index * 17) % 10) * 0.012;
    const topSpeedMs = Math.min(96, Math.max(46, (car.topSpeedKmh / 3.6) * classFactor * (0.9 + skillOffset)));
    const accelMps2 =
      car.category === 'Hypercar'
        ? 11.2 + (index % 3) * 0.8
        : car.category === 'Supercar'
          ? 9.4 + (index % 3) * 0.6
          : car.category === 'JDM'
            ? 9.1 + (index % 3) * 0.55
            : 7.4 + (index % 3) * 0.5;
    const cornerSkill =
      car.category === 'Hypercar'
        ? 1.15
        : car.category === 'Supercar'
          ? 1.05
          : car.category === 'JDM'
            ? 1.07
            : 0.92;

    return {
      id: index,
      racerName: AI_DRIVER_NAMES[index % AI_DRIVER_NAMES.length],
      car,
      s: wrapLoopS(gridS, track.simLengthM),
      totalProgressM: gridS,
      laneX,
      targetLaneX: laneX,
      currentSpeedMs: 0,
      topSpeedMs,
      accelMps2,
      cornerSkill,
      braking: false,
      overtakeCooldownSec: 0,
      launchDelaySec: 0.08 + (index % 4) * 0.07,
      finishTimeSec: null,
    };
  });

  return {
    trackId,
    opponentClass,
    playerCarId,
    playerCarName: playerCar.shortName,
    playerCarCategory: playerCar.category,
    loopLengthM: track.simLengthM,
    totalLaps,
    countdownSec: 3.2,
    lightsLit: 1,
    goBannerTimerSec: 0,
    raceStarted: false,
    raceFinished: false,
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
    playerPosition: count + 1,
    standings: [],
    winnerName: null,
    winnerCarName: null,
    winnerIsPlayer: false,
    opponents,
  };
}

function finalizeStandings(race: RaceState): void {
  const totalDistM = race.loopLengthM * race.totalLaps;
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
  }

  const raw: RawStanding[] = [
    {
      racerName: 'You',
      carId: race.playerCarId,
      carName: race.playerCarName,
      category: race.playerCarCategory,
      isPlayer: true,
      finished: true,
      finishTimeSec: playerFinishSec,
      totalProgressM: totalDistM,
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
      };
    }),
  ];

  raw.sort((a, b) => {
    if (a.finished && b.finished) {
      return a.finishTimeSec - b.finishTimeSec;
    }
    if (a.finished !== b.finished) {
      return a.finished ? -1 : 1;
    }
    return b.totalProgressM - a.totalProgressM;
  });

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
  }));

  const winner = race.standings[0];
  if (winner) {
    race.winnerName = winner.racerName;
    race.winnerCarName = winner.carName;
    race.winnerIsPlayer = winner.isPlayer;
  }
  const playerStanding = race.standings.find((s) => s.isPlayer);
  if (playerStanding) {
    race.playerPosition = playerStanding.position;
  }
}

/**
 * Advances race countdown lights, AI hypercar/supercar/luxury pace & overtaking,
 * lap crossings, and live/final standings.
 */
export function stepRaceFlow(
  race: RaceState,
  player: RacePlayerInput,
  dt: number
): void {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  const L = race.loopLengthM;
  const totalRaceDistM = L * race.totalLaps;

  // 1. FIA 5-light start countdown
  if (!race.raceStarted) {
    race.countdownSec = Math.max(0, race.countdownSec - safeDt);
    // Light up 1..5 over 3.2 -> 0.4s, then all out (GO!) at 0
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
    if (!race.raceFinished) {
      race.lapTimeSec += safeDt;
    }
  }

  // 2. Track player monotonic progress & lap crossings
  const prevS = race.playerPrevWrappedS;
  const currS = wrapLoopS(player.s, L);
  let deltaS = currS - prevS;
  if (deltaS < -L * 0.5) deltaS += L;
  if (deltaS > L * 0.5) deltaS -= L;

  // Check if player started early before green lights -> immediately start race clock if moving fast
  if (!race.raceStarted && Math.abs(player.speedMs) > 2.0) {
    race.raceStarted = true;
    race.lightsLit = 0;
    race.goBannerTimerSec = 1.6;
  }

  race.playerPrevWrappedS = currS;
  race.playerProgressM += deltaS;

  if (!race.raceFinished && race.raceStarted) {
    const lapBaseM = (race.playerLap - 1) * L;
    const lapFraction = (race.playerProgressM - lapBaseM) / L;
    recordLapSplitProgress(race.currentLapSplits, lapFraction, race.lapTimeSec);
  }

  const newLap = Math.max(1, Math.floor(race.playerProgressM / L) + 1);
  if (!race.raceFinished && newLap > race.playerLap && race.playerProgressM > L * 0.85) {
    if (race.lapTimeSec > 4) {
      const priorBest = race.bestLapTimeSec;
      race.previousLapTimeSec = race.lapTimeSec;
      race.lapTimesSec.push(Math.round(race.lapTimeSec * 100) / 100);
      race.lastLapDeltaSec = priorBest !== null ? priorBest - race.lapTimeSec : null;
      if (priorBest === null || race.lapTimeSec < priorBest) {
        race.bestLapTimeSec = race.lapTimeSec;
        race.bestLapSplits = finalizeLapSplits(race.currentLapSplits, race.lapTimeSec);
      }
    }
    race.currentLapSplits = createEmptyLapSplits();
    race.lapTimeSec = 0;
    race.playerLap = newLap;
    if (race.playerLap > race.totalLaps) {
      const overshoot = Math.max(0, race.playerProgressM - totalRaceDistM);
      const backSec = deltaS > 0.01 ? (overshoot / deltaS) * safeDt : 0;
      race.playerFinishTimeSec = Math.max(0.1, race.raceElapsedSec - backSec);
      race.raceFinished = true;
    }
  }

  if (!race.raceFinished && race.raceStarted && race.bestLapSplits !== null) {
    const lapBaseM = (race.playerLap - 1) * L;
    const lapFraction = (race.playerProgressM - lapBaseM) / L;
    const expectedPbSec = interpolateLapSplits(race.bestLapSplits, lapFraction);
    race.liveDeltaSec = expectedPbSec - race.lapTimeSec;
  } else {
    race.liveDeltaSec = null;
  }

  // 3. Step AI rivals
  for (let i = 0; i < race.opponents.length; i++) {
    const ai = race.opponents[i];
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

    // Look ahead for upcoming corner curvature to brake realistically
    const look1 = Math.abs(evaluateRaceTrackCurvature(ai.s + 24, race.trackId));
    const look2 = Math.abs(evaluateRaceTrackCurvature(ai.s + 58, race.trackId));
    const maxCurv = Math.max(look1, look2);

    // Lateral acceleration budget v^2 * curv <= a_lat -> v_corner = sqrt(a_lat / curv)
    const latGrip = 15.5 * ai.cornerSkill;
    const cornerLimitMs = maxCurv > 0.0025 ? Math.sqrt(latGrip / maxCurv) : ai.topSpeedMs;
    let targetSpeedMs = Math.min(ai.topSpeedMs, Math.max(18, cornerLimitMs));

    // Check closest car directly ahead in same lane (other AI or player)
    let minGapAhead = Infinity;
    let leadSpeedMs = targetSpeedMs;

    for (let j = 0; j < race.opponents.length; j++) {
      if (i === j) continue;
      const other = race.opponents[j];
      if (Math.abs(other.laneX - ai.laneX) > 2.2) continue;
      const gap = wrappedForwardDistance(ai.s, other.s, 1, L);
      if (gap > 0.5 && gap < 34 && gap < minGapAhead) {
        minGapAhead = gap;
        leadSpeedMs = other.currentSpeedMs;
      }
    }

    if (Math.abs(player.lateral - ai.laneX) < 2.3) {
      const playerGap = wrappedForwardDistance(ai.s, currS, 1, L);
      if (playerGap > 0.5 && playerGap < 34 && playerGap < minGapAhead) {
        minGapAhead = playerGap;
        leadSpeedMs = Math.max(0, player.speedMs);
      }
    }

    // Attempt clean overtake if blocked by slower car ahead
    if (minGapAhead < 22 && ai.overtakeCooldownSec <= 0) {
      const candidateLanes = RACE_LANES_X.filter((lx) => Math.abs(lx - ai.laneX) > 1.5);
      for (const candidate of candidateLanes) {
        let clear = true;
        for (let j = 0; j < race.opponents.length; j++) {
          if (i === j) continue;
          const other = race.opponents[j];
          if (Math.abs(other.laneX - candidate) < 2.2) {
            const dAhead = wrappedForwardDistance(ai.s, other.s, 1, L);
            const dBehind = wrappedForwardDistance(other.s, ai.s, 1, L);
            if (dAhead < 18 || dBehind < 12) {
              clear = false;
              break;
            }
          }
        }
        if (clear && Math.abs(player.lateral - candidate) < 2.2) {
          const pAhead = wrappedForwardDistance(ai.s, currS, 1, L);
          const pBehind = wrappedForwardDistance(currS, ai.s, 1, L);
          if (pAhead < 14 || pBehind < 10) clear = false;
        }
        if (clear) {
          ai.targetLaneX = candidate;
          ai.overtakeCooldownSec = 3.2;
          break;
        }
      }
    }

    // Longitudinal spacing safety
    if (minGapAhead < 9) {
      targetSpeedMs = Math.min(targetSpeedMs, Math.max(4, leadSpeedMs * 0.72));
    } else if (minGapAhead < 18) {
      targetSpeedMs = Math.min(targetSpeedMs, Math.max(8, leadSpeedMs * 0.94));
    }

    // Smoothly steer into targetLaneX
    const laneDiff = ai.targetLaneX - ai.laneX;
    if (Math.abs(laneDiff) > 0.02) {
      const step = Math.sign(laneDiff) * Math.min(Math.abs(laneDiff), 3.4 * safeDt);
      ai.laneX += step;
    }

    const prevSpeed = ai.currentSpeedMs;
    if (ai.currentSpeedMs < targetSpeedMs) {
      ai.currentSpeedMs = Math.min(
        targetSpeedMs,
        ai.currentSpeedMs + ai.accelMps2 * safeDt
      );
      ai.braking = false;
    } else {
      const decel = minGapAhead < 12 ? 18.0 : 12.5;
      ai.currentSpeedMs = Math.max(
        targetSpeedMs,
        ai.currentSpeedMs - decel * safeDt
      );
      ai.braking = prevSpeed - ai.currentSpeedMs > 0.12 || minGapAhead < 14;
    }

    const advanceM = ai.currentSpeedMs * safeDt;
    ai.s = wrapLoopS(ai.s + advanceM, L);
    ai.totalProgressM += advanceM;

    if (ai.finishTimeSec === null && ai.totalProgressM >= totalRaceDistM) {
      const overshoot = ai.totalProgressM - totalRaceDistM;
      const backSec = advanceM > 0.01 ? (overshoot / advanceM) * safeDt : 0;
      ai.finishTimeSec = Math.max(0.1, race.raceElapsedSec - backSec);
    }
  }

  // 4. Compute live or finalized standings
  if (race.raceFinished) {
    if (race.standings.length === 0) {
      finalizeStandings(race);
    }
  } else {
    let aheadCount = 0;
    for (const ai of race.opponents) {
      if (ai.totalProgressM > race.playerProgressM) {
        aheadCount += 1;
      }
    }
    race.playerPosition = aheadCount + 1;
  }
}

export function buildRaceTelemetrySnapshot(
  race: RaceState,
  playerS: number
): RaceTelemetrySnapshot {
  const track = RACE_TRACK_PRESETS[race.trackId];
  const sector = getRaceTrackSectorInfo(playerS, race.trackId);
  return {
    trackId: race.trackId,
    trackName: track.shortName,
    opponentClass: race.opponentClass,
    position: race.playerPosition,
    totalRacers: race.opponents.length + 1,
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
    winnerName: race.winnerName,
    winnerCarName: race.winnerCarName,
    winnerIsPlayer: race.winnerIsPlayer,
    standings: race.standings,
    nextCornerName: sector.cornerName,
    nextCornerAdvisory: sector.advisory,
  };
}

