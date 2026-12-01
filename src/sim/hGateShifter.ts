import {DEFAULT_CAR} from '../constants';
import type {CarPreset, Gear} from '../types';
import {computeWheelSyncRpm} from './drivetrain';
import {
  type ShifterColumnSpec,
  type ShifterLayoutSpec,
  getLayoutSlot2D,
  getShifterLayoutByFamily,
} from './shifterLayouts';

export interface HGateColumn {
  index: number;
  x: number;
  topGear: Gear | null;
  bottomGear: Gear | null;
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

export type SynchroBlockReason = 'none' | 'clutch' | 'direction' | 'overspeed';

export interface HGateShifterState {
  layout: ShifterLayoutSpec;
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

function getColumnAlignToleranceX(layout: ShifterLayoutSpec): number {
  if (layout.columns.length <= 1) return H_GATE_ALIGN_TOLERANCE_X;
  const stepX = Math.abs(layout.columns[1].x2d - layout.columns[0].x2d);
  return clamp(stepX * 0.46, 0.16, 0.28);
}

export function getGateSlotCoords(
  gear: Gear,
  layout?: ShifterLayoutSpec
): {
  x: number;
  y: number;
  column: number;
} {
  if (layout) {
    const slot = getLayoutSlot2D(layout, gear);
    return {x: slot.x, y: slot.y, column: slot.col};
  }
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

export function createHGateShifterState(
  initialGear: Gear = 0,
  layout: ShifterLayoutSpec = getShifterLayoutByFamily('bottom_right_6')
): HGateShifterState {
  const slot = getGateSlotCoords(initialGear, layout);
  return {
    layout,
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

export function setHGateLayout(
  state: HGateShifterState,
  layout: ShifterLayoutSpec,
  gear: Gear = 0
): void {
  state.layout = layout;
  const safeGear: Gear = layout.slots2d[gear] ? gear : 0;
  const slot = getGateSlotCoords(safeGear, layout);
  state.engagedGear = safeGear;
  state.activeColumn = slot.column;
  state.x = slot.x;
  state.y = slot.y;
  state.synchroBlockedReason = 'none';
  state.dragging = false;
  state.activePointerId = null;
}

export function findNearestHGateColumn(
  x: number,
  layout: ShifterLayoutSpec = getShifterLayoutByFamily('bottom_right_6')
): ShifterColumnSpec {
  const cols = layout.columns;
  let best = cols[0];
  let bestDist = Math.abs(x - best.x2d);
  for (let i = 1; i < cols.length; i++) {
    const dist = Math.abs(x - cols[i].x2d);
    if (dist < bestDist) {
      best = cols[i];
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

  const car = ctx.car ?? DEFAULT_CAR;
  const syncRpm = computeWheelSyncRpm(ctx.speedMs, targetGear, car);
  if (
    targetGear >= 1 &&
    ctx.speedMs > 2.0 &&
    syncRpm > car.maxRpm * 1.06
  ) {
    return 'overspeed';
  }

  if (ctx.clutchDepressed >= 0.58) return 'none';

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
  const layout = state.layout;
  const cols = layout.columns;
  const minX = cols[0]?.x2d ?? -0.75;
  const maxX = cols[cols.length - 1]?.x2d ?? 0.75;
  const alignTolX = getColumnAlignToleranceX(layout);

  const targetX = clamp(rawTargetX, minX - 0.08, maxX + 0.08);
  const targetY = clamp(rawTargetY, -0.92, 0.92);
  const prevGear = state.engagedGear;
  const prevInNeutral = Math.abs(state.y) <= H_GATE_NEUTRAL_HALF_Y;

  let nextX = state.x;
  let nextY = state.y;
  let gearChange: Gear | null = null;
  let grindReason: SynchroBlockReason = 'none';
  let steppedThroughNeutral = false;

  // Step 1: If currently in a vertical gear leg, stay constrained on that column's rail
  // while deep in the slot, or cross smoothly into Neutral when pulling back / swiping diagonally.
  if (Math.abs(state.y) > H_GATE_NEUTRAL_HALF_Y) {
    const col = cols[state.activeColumn] ?? findNearestHGateColumn(state.x, layout);
    nextX = col.x2d;

    const pullingOutTowardOtherCol =
      Math.abs(targetX - col.x2d) > alignTolX &&
      (Math.sign(targetY) !== Math.sign(state.y) ||
        Math.abs(targetY) <= H_GATE_DISENGAGE_Y);

    const crossingNeutralInSameCol =
      Math.sign(targetY) !== 0 &&
      Math.sign(targetY) !== Math.sign(state.y);

    nextY = pullingOutTowardOtherCol ? 0 : targetY;
    if (Math.abs(nextY) <= H_GATE_NEUTRAL_HALF_Y || crossingNeutralInSameCol) {
      steppedThroughNeutral = true;
    }

    if (
      prevGear !== 0 &&
      (Math.abs(nextY) <= H_GATE_DISENGAGE_Y || crossingNeutralInSameCol)
    ) {
      state.engagedGear = 0;
      gearChange = 0;
    }
  }

  // Step 2: Inside neutral crossbar (or just entered neutral from Step 1), allow smooth
  // horizontal gate selection and entry into any aligned valid gear leg.
  if (Math.abs(nextY) <= H_GATE_NEUTRAL_HALF_Y) {
    nextX = clamp(targetX, minX - 0.03, maxX + 0.03);
    const col = findNearestHGateColumn(nextX, layout);
    state.activeColumn = col.col;

    const wantsVerticalEntry = Math.abs(targetY) > H_GATE_NEUTRAL_HALF_Y;
    const alignedWithColumn = Math.abs(nextX - col.x2d) <= alignTolX;

    if (wantsVerticalEntry && alignedWithColumn) {
      const candidateGear = targetY < 0 ? col.top : col.bottom;
      if (candidateGear === null) {
        // Solid machined billet wall where no gear exists in this half of the column
        nextY = clamp(targetY, -H_GATE_NEUTRAL_HALF_Y, H_GATE_NEUTRAL_HALF_Y);
        state.synchroBlockedReason = 'none';
      } else {
        // Funnel cleanly into column rail
        nextX = col.x2d;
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
    // Still inside vertical leg after Step 1 (sliding up/down same column or pushing into gear)
    const col = cols[state.activeColumn] ?? findNearestHGateColumn(nextX, layout);
    const candidateGear = nextY < 0 ? col.top : col.bottom;
    if (candidateGear === null) {
      nextY =
        nextY < 0
          ? Math.max(-H_GATE_NEUTRAL_HALF_Y, nextY)
          : Math.min(H_GATE_NEUTRAL_HALF_Y, nextY);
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
  const safeGear: Gear = state.layout.slots2d[drivetrainGear] ? drivetrainGear : 0;
  state.engagedGear = safeGear;
  const target = getGateSlotCoords(safeGear, state.layout);
  state.activeColumn = target.column;
  const blend = Math.min(1, dt * 18);
  state.x += (target.x - state.x) * blend;
  state.y += (target.y - state.y) * blend;
}
