/**
 * Pure layout & geometry helpers for mobile/tablet touch driving controls.
 * Decoupled from DOM so responsive pedal travel, steering lock scaling,
 * and GPU transform formatting can be unit-tested independently.
 */

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Scales the horizontal finger drag distance (px) required to reach full steering
 * lock proportionally to the rendered touch steering wheel diameter and user
 * sensitivity setting, so compact phone wheels remain responsive in one thumb sweep.
 */
export function computeTouchWheelLockPx(
  wheelDiameterPx: number,
  sensitivity: number
): number {
  const safeDiameter = Number.isFinite(wheelDiameterPx) && wheelDiameterPx > 0
    ? wheelDiameterPx
    : 116;
  const baseDistance = Math.min(64, Math.max(38, safeDiameter * 0.48));
  const safeSens = Math.min(2.0, Math.max(0.5, Number.isFinite(sensitivity) ? sensitivity : 1.0));
  return baseDistance / safeSens;
}

/**
 * Computes vertical translation (in px, upward negative) for a touch pedal pad
 * within its track so pedal travel adapts cleanly across desktop, tablet,
 * portrait phone, and landscape phone heights.
 */
export function computeTouchPedalTravelPx(
  trackHeightPx: number,
  padHeightPx: number,
  value01: number
): number {
  const safeTrack = Number.isFinite(trackHeightPx) && trackHeightPx > 0 ? trackHeightPx : 122;
  const safePad = Number.isFinite(padHeightPx) && padHeightPx > 0 ? padHeightPx : 34;
  const maxTravel = Math.max(0, safeTrack - safePad - 12);
  return maxTravel * clamp01(value01);
}

/**
 * Maps a pointer's clientY coordinate inside a cached pedal track rect to a
 * normalized pedal depression value in [0.02, 1.0] (top = light press, bottom = full press),
 * or 0 if inputs are non-finite.
 */
export function computeTouchPedalValueFromClientY(
  clientY: number,
  rectTop: number,
  rectHeight: number
): number {
  if (!Number.isFinite(clientY) || !Number.isFinite(rectTop) || !Number.isFinite(rectHeight)) {
    return 0;
  }
  const padPx = 14;
  const usable = Math.max(24, rectHeight - padPx * 2);
  const norm = (clientY - (rectTop + padPx)) / usable;
  return Math.max(0.02, Math.min(1, norm));
}

/**
 * Formats a normalized [0, 1] ratio as a GPU-composited `scaleX(...)` transform string.
 */
export function formatScaleXRatio(ratio: number): string {
  return `scaleX(${clamp01(ratio).toFixed(3)})`;
}

/**
 * Formats a normalized [0, 1] ratio as a GPU-composited `scaleY(...)` transform string.
 */
export function formatScaleYRatio(ratio: number): string {
  return `scaleY(${clamp01(ratio).toFixed(3)})`;
}

/**
 * Resolves dual left/right steer pad pressed state into normalized steering target.
 * Returns `null` when neither button is held so InputManager smoothly auto-centers.
 */
export function computeSteerFromButtonPair(
  leftPressed: boolean,
  rightPressed: boolean
): number | null {
  if (leftPressed && !rightPressed) return -1;
  if (rightPressed && !leftPressed) return 1;
  if (leftPressed && rightPressed) return 0;
  return null;
}

export type TouchViewportClass =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet'
  | 'desktop';

/**
 * Classifies viewport dimensions into ergonomic layout buckets for mobile/tablet UI.
 */
export function classifyTouchViewport(
  widthPx: number,
  heightPx: number
): TouchViewportClass {
  const w = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : 1280;
  const h = Number.isFinite(heightPx) && heightPx > 0 ? heightPx : 720;
  if (h <= 540 && w > h) return 'phone-landscape';
  if (w <= 680) return 'phone-portrait';
  if (w <= 1180) return 'tablet';
  return 'desktop';
}

/**
 * Enforces an accessible minimum touch target size in CSS pixels.
 */
export function clampTouchTargetPx(sizePx: number, minPx = 44): number {
  const safeMin = Number.isFinite(minPx) && minPx > 0 ? minPx : 44;
  if (!Number.isFinite(sizePx) || sizePx <= 0) return safeMin;
  return Math.max(safeMin, Math.round(sizePx));
}

