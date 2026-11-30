import {DEFAULT_CAR} from '../constants';
import {computeWheelSyncRpm} from './drivetrain';
import type {CarPreset, Gear} from '../types';

export interface HGateColumn {
  index: number;
  x: number;
  topGear: Gear | null;
  bottomGear: Gear;
}

export const H_GATE_COLUMNS: readonly HGateColumn[] = [
  {index: 0, x: -0.75, topGear: 1, bottomGear: 2},
  {index: 1, x: -0.25, topGear: 3, bottomGear: 4},
  {index: 2, x: 0.25, topGear: 5, bottomGear: 6},
  {index: 3, x: 0.75, topGear: null, bottomGear: -1},
] as const;

export const H_GATE_NEUTRAL_REST_X = -0.25;
export const H_GATE_NEUTRAL_HALF_Y = 0.22;
export const H_GATE_SLOT_Y = 0.82;
export const H_GATE_ENGAGE_Y = 0.50;
export const H_GATE_DISENGAGE_Y = 0.32;
export const H_GATE_ALIGN_TOLERANCE_X = 0.23;
export const H_GATE_SYNCHRO_BLOCK_Y = 0.44;
const GRIND_COOLDOWN_MS = 380;

export type SynchroBlockReason = 'none' | 'clutch' | 'direction';

export interface HGateShifterState {
  x: number;
  y: number;
  dragging: boolean;
  activePointerId: number | null;
  engagedGear: Gear;
  activeColumn: number;
  synchroBlockedReason: SynchroBlockReason;
  lastGrindTimeMs: number;
  rattlePhase: number;
}

export interface HGateContext {
  clutchDepressed: number;
  engineRunning: boolean;
  rpm: number;
  speedMs: number;
  car?: CarPreset;
  nowMs: number;
}

export interface HGateMoveResult {
  gearChange: Gear | null;
  grindReason: SynchroBlockReason;
  crossedNeutral: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getGateSlotCoords(gear: Gear): {
  x: number;
  y: number;
  column: number;
} {
  if (gear === 0) {
    return {x: H_GATE_NEUTRAL_REST_X, y: 0, column: 1};
  }
  for (const col of H_GATE_COLUMNS) {
    if (col.topGear === gear) {
      return {x: col.x, y: -H_GATE_SLOT_Y, column: col.index};
    }
    if (col.bottomGear === gear) {
      return {x: col.x, y: H_GATE_SLOT_Y, column: col.index};
    }
  }
  return {x: H_GATE_NEUTRAL_REST_X, y: 0, column: 1};
}

export function createHGateShifterState(initialGear: Gear = 0): HGateShifterState {
  const slot = getGateSlotCoords(initialGear);
  return {
    x: slot.x,
    y: slot.y,
    dragging: false,
    activePointerId: null,
    engagedGear: initialGear,
    activeColumn: slot.column,
    synchroBlockedReason: 'none',
    lastGrindTimeMs: -1000,
    rattlePhase: 0,
  };
}

export function findNearestHGateColumn(x: number): HGateColumn {
  let best = H_GATE_COLUMNS[0];
  let bestDist = Math.abs(x - best.x);
  for (let i = 1; i < H_GATE_COLUMNS.length; i++) {
    const dist = Math.abs(x - H_GATE_COLUMNS[i].x);
    if (dist < bestDist) {
      best = H_GATE_COLUMNS[i];
      bestDist = dist;
    }
  }
  return best;
}

export function checkHGateSynchro(
  targetGear: Gear,
  ctx: HGateContext
): SynchroBlockReason {
  if (targetGear === 0) return 'none';
  if (
    (targetGear === -1 && ctx.speedMs > 1.5) ||
    (targetGear >= 1 && ctx.speedMs < -1.5)
  ) {
    return 'direction';
  }
  if (ctx.clutchDepressed >= 0.58) return 'none';

  const car = ctx.car ?? DEFAULT_CAR;
  const syncRpm = computeWheelSyncRpm(ctx.speedMs, targetGear, car);
  if (ctx.engineRunning && Math.abs(ctx.rpm - syncRpm) <= 220) {
    return 'none';
  }
  return 'clutch';
}

export function moveHGateToward(
  state: HGateShifterState,
  rawTargetX: number,
  rawTargetY: number,
  ctx: HGateContext
): HGateMoveResult {
  const targetX = clamp(rawTargetX, -0.82, 0.82);
  const targetY = clamp(rawTargetY, -0.92, 0.92);
  const prevGear = state.engagedGear;
  const prevInNeutral = Math.abs(state.y) <= H_GATE_NEUTRAL_HALF_Y;

  let nextX = state.x;
  let nextY = state.y;
  let gearChange: Gear | null = null;
  let grindReason: SynchroBlockReason = 'none';
  let steppedThroughNeutral = false;

  // Step 1: If currently in a vertical gear leg, stay constrained on that column's rail
  // until pulling back into the neutral crossbar.
  if (Math.abs(state.y) > H_GATE_NEUTRAL_HALF_Y) {
    const col = H_GATE_COLUMNS[state.activeColumn] ?? findNearestHGateColumn(state.x);
    nextX = col.x;

    // Allow vertical travel along the leg; if user drags across 0 toward another column,
    // stop at 0 first so Step 2 can smoothly slide along the neutral crossbar.
    const wantsCrossNeutral =
      (state.y < 0 && targetY >= -H_GATE_NEUTRAL_HALF_Y && Math.abs(targetX - col.x) > H_GATE_ALIGN_TOLERANCE_X) ||
      (state.y > 0 && targetY <= H_GATE_NEUTRAL_HALF_Y && Math.abs(targetX - col.x) > H_GATE_ALIGN_TOLERANCE_X);

    nextY = wantsCrossNeutral ? 0 : targetY;
    if (Math.abs(nextY) <= H_GATE_NEUTRAL_HALF_Y) {
      steppedThroughNeutral = true;
    }

    if (prevGear !== 0 && Math.abs(nextY) <= H_GATE_DISENGAGE_Y) {
      state.engagedGear = 0;
      gearChange = 0;
    }
  }

  // Step 2: Inside neutral crossbar (or just entered neutral from Step 1), allow horizontal
  // gate selection and controlled entry into an aligned vertical gear leg.
  if (Math.abs(nextY) <= H_GATE_NEUTRAL_HALF_Y) {
    nextX = clamp(targetX, -0.78, 0.78);
    const col = findNearestHGateColumn(nextX);
    state.activeColumn = col.index;

    const wantsVerticalEntry = Math.abs(targetY) > H_GATE_NEUTRAL_HALF_Y;
    const alignedWithColumn = Math.abs(nextX - col.x) <= H_GATE_ALIGN_TOLERANCE_X;

    if (wantsVerticalEntry && alignedWithColumn) {
      const candidateGear = targetY < 0 ? col.topGear : col.bottomGear;
      if (candidateGear === null) {
        // Solid machined Reverse lockout wall above column 3
        nextY = clamp(targetY, -H_GATE_NEUTRAL_HALF_Y, H_GATE_NEUTRAL_HALF_Y);
        state.synchroBlockedReason = 'none';
      } else {
        // Pull knob into column rail as it enters the slot
        nextX = col.x;
        const block = checkHGateSynchro(candidateGear, ctx);
        if (block !== 'none') {
          const sign = Math.sign(targetY);
          nextY = sign * Math.min(Math.abs(targetY), H_GATE_SYNCHRO_BLOCK_Y);
          state.synchroBlockedReason = block;
          if (
            Math.abs(targetY) >= H_GATE_SYNCHRO_BLOCK_Y &&
            ctx.nowMs - state.lastGrindTimeMs >= GRIND_COOLDOWN_MS
          ) {
            state.lastGrindTimeMs = ctx.nowMs;
            grindReason = block;
          }
        } else {
          state.synchroBlockedReason = 'none';
          nextY = clamp(targetY, -0.9, 0.9);
          if (Math.abs(nextY) >= H_GATE_ENGAGE_Y && state.engagedGear !== candidateGear) {
            state.engagedGear = candidateGear;
            gearChange = candidateGear;
          }
        }
      }
    } else {
      nextY = clamp(targetY, -H_GATE_NEUTRAL_HALF_Y, H_GATE_NEUTRAL_HALF_Y);
      state.synchroBlockedReason = 'none';
    }
  } else {
    // Still inside vertical leg after Step 1 (e.g. sliding up/down same column or pushing into gear)
    const col = H_GATE_COLUMNS[state.activeColumn] ?? findNearestHGateColumn(nextX);
    const candidateGear = nextY < 0 ? col.topGear : col.bottomGear;
    if (candidateGear === null) {
      nextY = Math.max(-H_GATE_NEUTRAL_HALF_Y, nextY);
      state.synchroBlockedReason = 'none';
    } else if (state.engagedGear !== candidateGear) {
      const block = checkHGateSynchro(candidateGear, ctx);
      if (block !== 'none') {
        const sign = Math.sign(nextY);
        nextY = sign * Math.min(Math.abs(nextY), H_GATE_SYNCHRO_BLOCK_Y);
        state.synchroBlockedReason = block;
        if (
          Math.abs(targetY) >= H_GATE_SYNCHRO_BLOCK_Y &&
          ctx.nowMs - state.lastGrindTimeMs >= GRIND_COOLDOWN_MS
        ) {
          state.lastGrindTimeMs = ctx.nowMs;
          grindReason = block;
        }
      } else {
        state.synchroBlockedReason = 'none';
        if (Math.abs(nextY) >= H_GATE_ENGAGE_Y) {
          state.engagedGear = candidateGear;
          gearChange = candidateGear;
        }
      }
    }
  }

  state.x = nextX;
  state.y = nextY;

  const nowInNeutral = Math.abs(state.y) <= H_GATE_NEUTRAL_HALF_Y;
  return {
    gearChange,
    grindReason,
    crossedNeutral: !prevInNeutral && (nowInNeutral || steppedThroughNeutral),
  };
}

export function releaseHGateKnob(state: HGateShifterState): Gear | null {
  state.dragging = false;
  state.activePointerId = null;
  state.synchroBlockedReason = 'none';

  // If knob wasn't latched all the way into a gear gate, spring back to Neutral
  if (Math.abs(state.y) < H_GATE_ENGAGE_Y && state.engagedGear !== 0) {
    state.engagedGear = 0;
    return 0;
  }
  return null;
}

export function stepHGateSpring(
  state: HGateShifterState,
  dt: number,
  drivetrainGear: Gear
): void {
  if (state.dragging) {
    if (state.synchroBlockedReason !== 'none') {
      state.rattlePhase += dt * 52;
    } else {
      state.rattlePhase = 0;
    }
    return;
  }

  state.rattlePhase = 0;
  state.engagedGear = drivetrainGear;
  const target = getGateSlotCoords(drivetrainGear);
  state.activeColumn = target.column;
  const blend = Math.min(1, dt * 18);
  state.x += (target.x - state.x) * blend;
  state.y += (target.y - state.y) * blend;
}
