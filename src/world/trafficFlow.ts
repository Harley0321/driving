import type {ScenarioId} from '../types';

export const TRAFFIC_LOOP_LENGTH_M = 480;
export const MAX_TRAFFIC_VEHICLES = 16;
export const DEFAULT_TRAFFIC_COUNT = 8;
export const RIGHT_LANE_X = 2.1;
export const LEFT_LANE_X = -2.1;
export const STOP_SIGN_POSITIONS = [72, 210, 360] as const;
export const SIGNAL_POSITIONS = [130, 290, 430] as const;

export type SignalColor = 'green' | 'amber' | 'red';

export interface TrafficSignalRef {
  s: number;
  state: SignalColor;
}

export interface StopSignZone {
  s: number;
}

export interface PlayerBehaviorSnapshot {
  /** Player wrapped road coordinate [0, LOOP_LENGTH_M) */
  s: number;
  /** Player lateral offset (RIGHT_LANE_X = +2.1, LEFT_LANE_X = -2.1) */
  lateral: number;
  /** Signed player speed along +s in m/s */
  speedMs: number;
  /** True when user is depressing brake pedal or handbrake */
  brakeLight: boolean;
  /** User active turn signal */
  turnSignal: 'none' | 'left' | 'right';
  /** True when user recently sounded horn */
  honking: boolean;
}

export type TrafficReactionReason =
  | 'none'
  | 'stop_sign'
  | 'red_light'
  | 'following'
  | 'yield_lane_change'
  | 'cutoff_brake'
  | 'wrong_way_evade'
  | 'lane_obstruction';

export type TrafficHornCadence = 'tap' | 'double' | 'blast';

export interface TrafficAgentState {
  id: number;
  s: number;
  laneX: number;
  homeLaneX: number;
  targetLaneX: number;
  direction: 1 | -1;
  /** Preferred speed ratio within scenario speed limit [0.8 .. 1.05] */
  cruiseRatio: number;
  currentSpeedMs: number;
  /** Remaining dwell time while held at a stop sign */
  stopSignTimerSec: number;
  /** Cooldown after clearing a stop sign before checking the next stop */
  stopSignCooldownSec: number;
  activeStopSignS: number | null;
  /** Delay before launching smoothly after light turns green */
  greenReactionTimerSec: number;
  wasStoppedAtLight: boolean;
  /** Temporary lane change timer for yielding to fast trailing player */
  laneReturnCooldownSec: number;
  /** Cooldown to prevent rapid horn/flash spam */
  reactionCooldownSec: number;
  /** Accumulated seconds this vehicle has been obstructed by the player */
  obstructionTimerSec: number;
  /** Number of horns sounded during current obstruction episode */
  hornCount: number;
  /** Latest horn cadence pattern emitted by this vehicle */
  hornCadence: TrafficHornCadence;
  /** Active high-beam flash timer (s) */
  flashBeamTimerSec: number;
  /** Active hazard-light flash timer (s) */
  hazardTimerSec: number;
  /** Visual turn/hazard indicator intent */
  signalIntent: 'none' | 'left' | 'right' | 'hazard';
  braking: boolean;
  emergencyBraking: boolean;
  justHonked: boolean;
  reactionReason: TrafficReactionReason;
}

export function wrapLoopS(s: number, loopLength = TRAFFIC_LOOP_LENGTH_M): number {
  return ((s % loopLength) + loopLength) % loopLength;
}

/**
 * Forward distance along `direction` (+1 or -1) from `fromS` to `toS` on the circular road loop.
 */
export function wrappedForwardDistance(
  fromS: number,
  toS: number,
  direction: 1 | -1,
  loopLength = TRAFFIC_LOOP_LENGTH_M
): number {
  return direction === 1
    ? wrapLoopS(toS - fromS, loopLength)
    : wrapLoopS(fromS - toS, loopLength);
}

/**
 * Shortest signed displacement (targetS - refS) in [-loopLength/2, +loopLength/2].
 */
export function signedWrappedDelta(
  targetS: number,
  refS: number,
  loopLength = TRAFFIC_LOOP_LENGTH_M
): number {
  let d = targetS - refS;
  if (d < -loopLength * 0.5) d += loopLength;
  if (d > loopLength * 0.5) d -= loopLength;
  return d;
}

export function getScenarioCruiseCapMs(scenarioId: ScenarioId): number {
  if (scenarioId === 'city') return 13.4; // ~48 km/h (strictly obeys 50 km/h city limit)
  if (scenarioId === 'hills') return 15.8; // ~57 km/h (strictly obeys 60 km/h hill limit)
  if (scenarioId === 'highway') return 31.0; // ~112 km/h realistic arterial flow
  return 12.5;
}

export function clampTrafficVehicleCount(
  count: number,
  maxVehicles = MAX_TRAFFIC_VEHICLES
): number {
  if (!Number.isFinite(count)) return DEFAULT_TRAFFIC_COUNT;
  return Math.max(0, Math.min(maxVehicles, Math.round(count)));
}

export function createInitialTrafficAgents(count = MAX_TRAFFIC_VEHICLES): TrafficAgentState[] {
  const agents: TrafficAgentState[] = [];
  for (let i = 0; i < count; i++) {
    // Interleave slots 0..7 and 8..15 so reducing density keeps cars evenly distributed
    const tier = Math.floor(i / 8);
    const slotInTier = i % 8;
    const baseS = slotInTier * 60 + 42 - tier * 30;
    const sameLane = (slotInTier + tier) % 2 === 0;
    const laneX = sameLane ? RIGHT_LANE_X : LEFT_LANE_X;
    const direction: 1 | -1 = sameLane ? 1 : -1;
    agents.push({
      id: i,
      s: wrapLoopS(baseS),
      laneX,
      homeLaneX: laneX,
      targetLaneX: laneX,
      direction,
      cruiseRatio: 0.86 + (i % 4) * 0.05,
      currentSpeedMs: sameLane ? 10.5 : 12.0,
      stopSignTimerSec: 0,
      stopSignCooldownSec: 0,
      activeStopSignS: null,
      greenReactionTimerSec: 0,
      wasStoppedAtLight: false,
      laneReturnCooldownSec: 0,
      reactionCooldownSec: 0,
      obstructionTimerSec: 0,
      hornCount: 0,
      hornCadence: 'tap',
      flashBeamTimerSec: 0,
      hazardTimerSec: 0,
      signalIntent: 'none',
      braking: false,
      emergencyBraking: false,
      justHonked: false,
      reactionReason: 'none',
    });
  }
  return agents;
}

function isLaneWindowClear(
  agent: TrafficAgentState,
  candidateLaneX: number,
  agents: TrafficAgentState[],
  player: PlayerBehaviorSnapshot
): boolean {
  const playerDelta = signedWrappedDelta(player.s, agent.s);
  if (
    Math.abs(player.lateral - candidateLaneX) < 1.65 &&
    playerDelta > -18 &&
    playerDelta < 22
  ) {
    return false;
  }
  for (const other of agents) {
    if (other === agent) continue;
    if (Math.abs(other.laneX - candidateLaneX) > 1.55) continue;
    const rel = signedWrappedDelta(other.s, agent.s);
    if (rel > -20 && rel < 26) {
      return false;
    }
  }
  return true;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export interface TrafficStepRulesConfig {
  scenarioId: ScenarioId;
  hasTrafficLights: boolean;
  hasStopSigns: boolean;
}

/**
 * Steps every AI traffic agent through traffic rules (speed limits, signals, stop signs),
 * IDM longitudinal car-following, and realistic reactions to user driving behavior.
 */
export function stepTrafficFlow(
  agents: TrafficAgentState[],
  signals: readonly TrafficSignalRef[],
  stopSigns: readonly StopSignZone[],
  player: PlayerBehaviorSnapshot,
  rules: TrafficStepRulesConfig,
  dt: number
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.1);
  const cruiseCapMs = getScenarioCruiseCapMs(rules.scenarioId);

  for (const car of agents) {
    car.justHonked = false;
    car.stopSignCooldownSec = Math.max(0, car.stopSignCooldownSec - safeDt);
    car.laneReturnCooldownSec = Math.max(0, car.laneReturnCooldownSec - safeDt);
    car.reactionCooldownSec = Math.max(0, car.reactionCooldownSec - safeDt);
    car.flashBeamTimerSec = Math.max(0, car.flashBeamTimerSec - safeDt);
    car.hazardTimerSec = Math.max(0, car.hazardTimerSec - safeDt);

    const desiredCruiseMs = cruiseCapMs * car.cruiseRatio;
    let targetSpeedMs = desiredCruiseMs;
    let emergencyBrake = false;
    let activeReason: TrafficReactionReason = 'none';

    // -----------------------------------------------------------------------
    // 1. Traffic Signal Obedience (Stop cleanly behind stop bar on red/amber)
    // -----------------------------------------------------------------------
    let heldAtSignal = false;
    if (rules.hasTrafficLights && car.direction === 1) {
      for (const sig of signals) {
        const stopBarS = wrapLoopS(sig.s - 6);
        const distToBar = wrappedForwardDistance(car.s, stopBarS, 1);
        if (distToBar > 0.2 && distToBar < 36) {
          const brakingDistNeeded = (car.currentSpeedMs * car.currentSpeedMs) / 7.2 + 2.5;
          const mustStopForLight =
            sig.state === 'red' ||
            (sig.state === 'amber' && distToBar > Math.min(9, brakingDistNeeded));
          if (mustStopForLight) {
            heldAtSignal = true;
            car.wasStoppedAtLight = true;
            activeReason = 'red_light';
            if (distToBar < 3.6) {
              targetSpeedMs = 0;
            } else {
              // Smooth deceleration curve into stop bar
              const maxApproachSpeed = Math.sqrt(Math.max(0, distToBar - 2.2) * 5.2);
              targetSpeedMs = Math.min(targetSpeedMs, maxApproachSpeed);
            }
            break;
          }
        }
      }
    }

    // Staggered human launch delay when light turns green
    if (!heldAtSignal && car.wasStoppedAtLight) {
      car.wasStoppedAtLight = false;
      car.greenReactionTimerSec = 0.22 + (car.id % 3) * 0.14;
    }
    if (car.greenReactionTimerSec > 0) {
      car.greenReactionTimerSec = Math.max(0, car.greenReactionTimerSec - safeDt);
      targetSpeedMs = Math.min(targetSpeedMs, 1.0);
    }

    // -----------------------------------------------------------------------
    // 2. Stop Sign Obedience (Approach, Full Stop >= 1.7s, Yield Intersection)
    // -----------------------------------------------------------------------
    if (rules.hasStopSigns && car.stopSignCooldownSec <= 0) {
      // Currently holding at an active stop sign
      if (car.stopSignTimerSec > 0 && car.activeStopSignS !== null) {
        car.stopSignTimerSec = Math.max(0, car.stopSignTimerSec - safeDt);
        targetSpeedMs = 0;
        activeReason = 'stop_sign';

        // Yield right-of-way if player is actively crossing this stop-sign intersection
        const playerRelToSign = Math.abs(signedWrappedDelta(player.s, car.activeStopSignS));
        if (car.stopSignTimerSec <= 0.05 && playerRelToSign < 8.5 && Math.abs(player.speedMs) > 1.2) {
          car.stopSignTimerSec = 0.35; // Keep yielding until player clears junction
        } else if (car.stopSignTimerSec <= 0) {
          car.stopSignCooldownSec = 6.5;
          car.activeStopSignS = null;
        }
      } else {
        // Check upcoming stop sign along travel direction
        for (const sign of stopSigns) {
          const stopBarOffset = car.direction === 1 ? -5.5 : 5.5;
          const stopBarS = wrapLoopS(sign.s + stopBarOffset);
          const distToBar = wrappedForwardDistance(car.s, stopBarS, car.direction);
          if (distToBar >= 0 && distToBar < 34) {
            activeReason = 'stop_sign';
            if (distToBar < 3.4) {
              targetSpeedMs = 0;
              if (car.currentSpeedMs <= 0.28) {
                car.currentSpeedMs = 0;
                car.stopSignTimerSec = 1.75;
                car.activeStopSignS = sign.s;
              }
            } else {
              const creepSpeed = Math.sqrt(Math.max(0, distToBar - 2.0) * 4.8);
              targetSpeedMs = Math.min(targetSpeedMs, creepSpeed);
            }
            break;
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 3. IDM Same-Lane Following Behind Leading AI Traffic
    // -----------------------------------------------------------------------
    let nearestLeadDist = Infinity;
    let nearestLeadSpeed = desiredCruiseMs;
    for (const other of agents) {
      if (other === car || other.direction !== car.direction) continue;
      if (Math.abs(other.laneX - car.laneX) > 1.45) continue;
      const dist = wrappedForwardDistance(car.s, other.s, car.direction);
      if (dist > 0.2 && dist < nearestLeadDist) {
        nearestLeadDist = dist;
        nearestLeadSpeed = other.currentSpeedMs;
      }
    }

    if (nearestLeadDist < 42) {
      const safeGap = 6.2 + car.currentSpeedMs * 1.15;
      if (nearestLeadDist < safeGap * 0.65) {
        targetSpeedMs = Math.min(targetSpeedMs, Math.max(0, nearestLeadSpeed - 2.5));
        activeReason = activeReason === 'none' ? 'following' : activeReason;
      } else if (nearestLeadDist < safeGap) {
        const blend = (nearestLeadDist - safeGap * 0.65) / (safeGap * 0.35);
        const capSpeed = nearestLeadSpeed + blend * Math.max(0, desiredCruiseMs - nearestLeadSpeed);
        targetSpeedMs = Math.min(targetSpeedMs, capSpeed);
        if (capSpeed < car.currentSpeedMs - 0.8 && activeReason === 'none') {
          activeReason = 'following';
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. Reactions to User Driving Behavior
    // -----------------------------------------------------------------------
    const playerFwdDistFromCar = wrappedForwardDistance(car.s, player.s, car.direction);
    const carFwdDistFromPlayer = wrappedForwardDistance(player.s, car.s, 1);

    const playerBlocksLane =
      Math.abs(player.lateral - car.laneX) < 1.75 ||
      (Math.abs(player.lateral) < 1.15 && Math.abs(car.laneX) < 2.4);
    const playerStationaryOrCrawling =
      Math.abs(player.speedMs) < 2.2 ||
      (Math.abs(player.speedMs) < desiredCruiseMs * 0.45 && playerFwdDistFromCar < 20);
    const freeToProceed =
      !heldAtSignal && activeReason !== 'stop_sign' && car.greenReactionTimerSec <= 0;

    let obstructedThisTick = false;

    // 4A. User Wrong-Way Hazard toward oncoming AI car (direction === -1)
    if (
      car.direction === -1 &&
      player.lateral < 0.25 &&
      playerFwdDistFromCar > 1.5 &&
      playerFwdDistFromCar < 58
    ) {
      emergencyBrake = true;
      targetSpeedMs = 0;
      activeReason = 'wrong_way_evade';
      car.targetLaneX = -3.25; // Evasive swerve onto outer shoulder
      car.laneReturnCooldownSec = 2.5;
      car.flashBeamTimerSec = Math.max(car.flashBeamTimerSec, 0.9);
      car.hazardTimerSec = Math.max(car.hazardTimerSec, 1.3);
      if (car.reactionCooldownSec <= 0) {
        car.hornCadence = 'blast';
        car.hornCount += 1;
        car.justHonked = true;
        car.reactionCooldownSec = 3.2;
      }
      obstructedThisTick = true;
    } else if (car.direction === 1 && playerBlocksLane) {
      // 4B. User Cut-in, Sudden Hard Braking, or Lane Obstruction ahead of this AI car
      const closingSpeed = car.currentSpeedMs - player.speedMs;
      if (
        playerFwdDistFromCar > 1.0 &&
        playerFwdDistFromCar < 28 &&
        (playerFwdDistFromCar < 13 || closingSpeed > 2.2 || player.brakeLight)
      ) {
        const desiredFollowGap = 6.5 + car.currentSpeedMs * 1.25;
        if (
          playerFwdDistFromCar < 12.5 &&
          closingSpeed > 3.0 &&
          (!heldAtSignal || playerFwdDistFromCar < 6.5)
        ) {
          emergencyBrake = true;
          targetSpeedMs = 0;
          activeReason = 'cutoff_brake';
          car.flashBeamTimerSec = Math.max(car.flashBeamTimerSec, 0.85);
          car.hazardTimerSec = Math.max(car.hazardTimerSec, 1.1);
          if (car.reactionCooldownSec <= 0) {
            car.hornCadence = 'blast';
            car.hornCount += 1;
            car.justHonked = true;
            car.reactionCooldownSec = 3.5;
          }
          obstructedThisTick = true;
        } else if (playerFwdDistFromCar < desiredFollowGap) {
          if (playerFwdDistFromCar < 7.2 && Math.abs(player.speedMs) < 1.5) {
            targetSpeedMs = 0;
          } else {
            targetSpeedMs = Math.min(targetSpeedMs, Math.max(0, player.speedMs - 0.6));
          }
          if (activeReason === 'none') activeReason = 'following';
        }
      }

      // 4B-2. Lane Obstruction / Blocking Horn (respects red lights & stop signs)
      if (
        !emergencyBrake &&
        freeToProceed &&
        playerFwdDistFromCar > 1.0 &&
        playerFwdDistFromCar < 28 &&
        playerStationaryOrCrawling
      ) {
        obstructedThisTick = true;
        car.obstructionTimerSec += safeDt;
        if (playerFwdDistFromCar < 7.2 && Math.abs(player.speedMs) < 1.5) {
          targetSpeedMs = 0;
        } else if (playerFwdDistFromCar < 22) {
          targetSpeedMs = Math.min(targetSpeedMs, Math.max(0, player.speedMs - 0.5));
        }

        const patienceSec = Math.abs(player.speedMs) < 1.8 ? 0.85 : 1.45;
        if (car.obstructionTimerSec >= 0.35 && activeReason !== 'stop_sign') {
          activeReason = 'lane_obstruction';
        }
        if (car.obstructionTimerSec >= patienceSec && car.reactionCooldownSec <= 0) {
          car.hornCount += 1;
          car.hornCadence = car.hornCount >= 2 ? 'double' : 'tap';
          car.justHonked = true;
          car.flashBeamTimerSec = Math.max(car.flashBeamTimerSec, 0.75);
          car.reactionCooldownSec = car.hornCount >= 2 ? 3.8 : 3.0;
          activeReason = 'lane_obstruction';
        }
      }

      // 4C. User Tailgating / Honking behind AI car -> Yield via smooth lane change
      const playerClosingBehind = player.speedMs - car.currentSpeedMs;
      const shouldYieldToUser =
        carFwdDistFromPlayer > 3.5 &&
        carFwdDistFromPlayer < 24 &&
        (player.honking || playerClosingBehind > 3.2 || (carFwdDistFromPlayer < 11 && player.speedMs > 5));

      if (shouldYieldToUser && Math.abs(car.targetLaneX - car.homeLaneX) < 0.2) {
        // On 3-lane highway or clear left lane, shift to adjacent passing/shoulder lane if clear
        const candidateLane =
          rules.scenarioId === 'highway'
            ? car.laneX > 0
              ? LEFT_LANE_X
              : RIGHT_LANE_X
            : car.laneX > 0
              ? 3.15
              : LEFT_LANE_X;

        if (
          Math.abs(candidateLane - car.laneX) > 0.6 &&
          isLaneWindowClear(car, candidateLane, agents, player)
        ) {
          car.targetLaneX = candidateLane;
          car.laneReturnCooldownSec = 5.5;
          activeReason = 'yield_lane_change';
        }
      }
    }

    // 4D. Secondary Queued Traffic Impatience (car stuck behind lead car blocked by player)
    if (
      !obstructedThisTick &&
      car.direction === 1 &&
      freeToProceed &&
      playerBlocksLane &&
      nearestLeadDist < 16 &&
      playerFwdDistFromCar > 8 &&
      playerFwdDistFromCar < 38 &&
      Math.abs(player.speedMs) < 2.2 &&
      car.currentSpeedMs < 2.5
    ) {
      obstructedThisTick = true;
      car.obstructionTimerSec += safeDt * 0.65;
      if (car.obstructionTimerSec >= 1.8 && car.reactionCooldownSec <= 0) {
        car.hornCount += 1;
        car.hornCadence = 'tap';
        car.justHonked = true;
        car.flashBeamTimerSec = Math.max(car.flashBeamTimerSec, 0.55);
        car.reactionCooldownSec = 4.5;
        activeReason = 'lane_obstruction';
      }
    }

    if (!obstructedThisTick) {
      car.obstructionTimerSec = Math.max(0, car.obstructionTimerSec - safeDt * 1.6);
      if (car.obstructionTimerSec <= 0.05) {
        car.hornCount = 0;
      }
    }

    // Smoothly return to home lane after yielding cooldown expires & home lane is clear
    if (
      car.laneReturnCooldownSec <= 0 &&
      Math.abs(car.targetLaneX - car.homeLaneX) > 0.15 &&
      isLaneWindowClear(car, car.homeLaneX, agents, player)
    ) {
      car.targetLaneX = car.homeLaneX;
    }

    // Animate lateral lane change & set turn signal / hazard intent
    const laneDiff = car.targetLaneX - car.laneX;
    if (Math.abs(laneDiff) > 0.04) {
      const maxLatStep = 1.65 * safeDt;
      car.laneX += Math.sign(laneDiff) * Math.min(Math.abs(laneDiff), maxLatStep);
    } else {
      car.laneX = car.targetLaneX;
    }

    if (car.hazardTimerSec > 0) {
      car.signalIntent = 'hazard';
    } else if (Math.abs(laneDiff) > 0.12) {
      // Relative to car's own heading: direction === 1 -> -laneDiff is left?
      // World +X is right for direction === 1, and left for direction === -1.
      const movingRightInCarFrame = laneDiff * car.direction > 0;
      car.signalIntent = movingRightInCarFrame ? 'right' : 'left';
    } else {
      car.signalIntent = 'none';
    }

    // -----------------------------------------------------------------------
    // 5. Longitudinal Speed Integration & Braking Indicator State
    // -----------------------------------------------------------------------
    const decelerating = targetSpeedMs < car.currentSpeedMs - 0.35 || targetSpeedMs === 0;
    const rate = emergencyBrake ? 8.5 : decelerating ? 4.4 : 1.7;
    car.currentSpeedMs = damp(car.currentSpeedMs, targetSpeedMs, rate, safeDt);
    if (targetSpeedMs === 0 && car.currentSpeedMs < 0.08) {
      car.currentSpeedMs = 0;
    }

    car.emergencyBraking = emergencyBrake;
    car.braking =
      emergencyBrake ||
      car.stopSignTimerSec > 0 ||
      heldAtSignal ||
      targetSpeedMs < car.currentSpeedMs - 0.65;
    car.reactionReason = activeReason;

    car.s = wrapLoopS(car.s + car.direction * car.currentSpeedMs * safeDt);
  }
}

export interface PlayerStopSignTracker {
  s: number;
  enteredApproach: boolean;
  stoppedInZone: boolean;
  violatedThisPass: boolean;
}

/**
 * Evaluates whether the player obeyed a stop sign before crossing its stop bar.
 */
export function evaluatePlayerStopSignCompliance(
  tracker: PlayerStopSignTracker,
  playerWrappedS: number,
  playerSpeedMs: number,
  playing: boolean
): 'none' | 'obeyed' | 'violation' {
  const rel = signedWrappedDelta(tracker.s, playerWrappedS);

  // Reset tracker once player drives cleanly past the intersection
  if (rel < -14 || rel > 30) {
    tracker.enteredApproach = false;
    tracker.stoppedInZone = false;
    tracker.violatedThisPass = false;
    return 'none';
  }

  if (!playing) return 'none';

  // Approach & stop bar zone: [0m .. +18m] ahead of sign (stop bar is at +5.5m)
  if (rel >= -1.0 && rel <= 18.0) {
    tracker.enteredApproach = true;
    if (Math.abs(playerSpeedMs) < 1.35) {
      tracker.stoppedInZone = true;
    }
  }

  // Player crossed past the stop sign line (rel < -1.5m)
  if (tracker.enteredApproach && rel < -1.5 && !tracker.violatedThisPass) {
    tracker.violatedThisPass = true;
    if (tracker.stoppedInZone) {
      return 'obeyed';
    }
    return 'violation';
  }

  return 'none';
}
