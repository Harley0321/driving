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

export type DisplayLayoutClass =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet-portrait'
  | 'tablet-landscape'
  | 'desktop';

/**
 * Classifies the viewport + touch capability into ergonomic display buckets,
 * explicitly separating phone landscape, tablet landscape, and tablet portrait
 * so UI sizing and orientation guards adapt cleanly across phones and tablets.
 */
export function classifyDisplayLayout(
  widthPx: number,
  heightPx: number,
  isTouchDevice: boolean
): DisplayLayoutClass {
  const w = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : 1280;
  const h = Number.isFinite(heightPx) && heightPx > 0 ? heightPx : 720;
  const isLandscape = w >= h;
  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);

  if (isLandscape) {
    if (shortSide <= 560 && (isTouchDevice || longSide <= 1040)) {
      return 'phone-landscape';
    }
    if (isTouchDevice && longSide <= 1440) {
      return 'tablet-landscape';
    }
    return 'desktop';
  }

  // Portrait orientation
  if (w <= 680 || shortSide <= 560) {
    return 'phone-portrait';
  }
  if (isTouchDevice || w <= 1180) {
    return 'tablet-portrait';
  }
  return 'desktop';
}

export function isPortraitDisplayLayout(layout: DisplayLayoutClass): boolean {
  return layout === 'phone-portrait' || layout === 'tablet-portrait';
}

/**
 * Determines whether the non-blocking "Rotate to Landscape" prompt should be shown
 * during active gameplay on touch phones and tablets when held in portrait.
 */
export function shouldPromptRotateLandscape(
  layout: DisplayLayoutClass,
  gameState: string,
  isTouchDevice: boolean,
  dismissedPortraitPrompt = false
): boolean {
  if (!isTouchDevice || dismissedPortraitPrompt) return false;
  if (gameState !== 'playing') return false;
  return isPortraitDisplayLayout(layout);
}

export interface SafeGestureInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Combines hardware safe-area insets (notches, rounded corners, home indicator)
 * with ergonomic OS gesture edge buffers so critical driving controls do not sit
 * directly over Android/iOS swipe-back or swipe-home zones.
 */
export function computeSafeGestureInsets(
  rawInsets: Partial<SafeGestureInsets> | null | undefined,
  layout: DisplayLayoutClass,
  isTouchDevice: boolean
): SafeGestureInsets {
  const safeVal = (v: number | undefined): number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

  const rawTop = safeVal(rawInsets?.top);
  const rawRight = safeVal(rawInsets?.right);
  const rawBottom = safeVal(rawInsets?.bottom);
  const rawLeft = safeVal(rawInsets?.left);

  if (!isTouchDevice || layout === 'desktop') {
    return {
      top: Math.max(8, rawTop),
      right: Math.max(8, rawRight),
      bottom: Math.max(8, rawBottom),
      left: Math.max(8, rawLeft),
    };
  }

  const minSide = layout === 'phone-landscape' ? 16 : 18;
  const minBottom = layout === 'phone-landscape' || layout === 'tablet-landscape' ? 18 : 20;
  const minTop = layout === 'phone-landscape' ? 8 : 12;

  return {
    top: Math.max(minTop, rawTop),
    right: Math.max(minSide, rawRight + 4),
    bottom: Math.max(minBottom, rawBottom + 6),
    left: Math.max(minSide, rawLeft + 4),
  };
}

/**
 * Returns true if a touch point lands inside the extreme outer screen border
 * where Android/iOS OS back/home/notification-shade gestures trigger, allowing
 * active driving mode to suppress browser navigation/scroll swipes without blocking
 * centered or inset driving buttons.
 */
export function isSystemGestureEdgeTouch(
  clientX: number,
  clientY: number,
  viewportW: number,
  viewportH: number,
  edgeThresholdPx = 18
): boolean {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(viewportW) ||
    !Number.isFinite(viewportH) ||
    viewportW <= 0 ||
    viewportH <= 0
  ) {
    return false;
  }
  const threshold = Number.isFinite(edgeThresholdPx) && edgeThresholdPx > 0 ? edgeThresholdPx : 18;
  return (
    clientX <= threshold ||
    clientX >= viewportW - threshold ||
    clientY <= threshold * 0.75 ||
    clientY >= viewportH - threshold
  );
}

export interface TouchCockpitFitMetrics {
  usableWidthPx: number;
  usableHeightPx: number;
  scaleFactor: number;
  wheelDiameterPx: number;
  pedalTrackHeightPx: number;
  shifterPadWidthPx: number;
  topHudClearancePx: number;
  centerWindshieldClearHeightPx: number;
}

/**
 * Computes deterministic, non-overlapping touch cockpit dimensions for any phone
 * or tablet landscape viewport so steering, pedals, gear shifter, and top HUD
 * remain completely visible without edge clipping or windshield obstruction.
 */
export function computeTouchCockpitFitMetrics(
  viewportW: number,
  viewportH: number,
  safeInsets: SafeGestureInsets,
  layout: DisplayLayoutClass
): TouchCockpitFitMetrics {
  const w = Number.isFinite(viewportW) && viewportW > 0 ? viewportW : 844;
  const h = Number.isFinite(viewportH) && viewportH > 0 ? viewportH : 390;

  const usableWidthPx = Math.max(300, w - safeInsets.left - safeInsets.right);
  const usableHeightPx = Math.max(240, h - safeInsets.top - safeInsets.bottom);

  const widthRatio = usableWidthPx / 760;
  const heightRatio = usableHeightPx / 390;
  const baseScale =
    layout === 'tablet-landscape'
      ? Math.min(1.08, Math.max(0.88, Math.min(widthRatio * 0.9, heightRatio * 0.65)))
      : Math.min(1.0, Math.max(0.72, Math.min(widthRatio, heightRatio)));

  const wheelDiameterPx =
    layout === 'tablet-landscape'
      ? Math.round(Math.min(126, Math.max(98, usableHeightPx * 0.175)))
      : Math.round(Math.min(96, Math.max(66, usableHeightPx * 0.23)));

  const pedalTrackHeightPx =
    layout === 'tablet-landscape'
      ? Math.round(Math.min(132, Math.max(96, usableHeightPx * 0.19)))
      : Math.round(Math.min(96, Math.max(66, usableHeightPx * 0.24)));

  const shifterPadWidthPx =
    layout === 'tablet-landscape'
      ? Math.round(Math.min(184, Math.max(146, usableWidthPx * 0.18)))
      : Math.round(Math.min(156, Math.max(114, usableWidthPx * 0.22)));

  const topHudClearancePx = layout === 'phone-landscape' ? 68 : 96;
  const bottomZonePx = Math.max(wheelDiameterPx + 24, pedalTrackHeightPx + 30);
  const centerWindshieldClearHeightPx = Math.max(
    80,
    usableHeightPx - topHudClearancePx - bottomZonePx
  );

  return {
    usableWidthPx,
    usableHeightPx,
    scaleFactor: Number(baseScale.toFixed(3)),
    wheelDiameterPx,
    pedalTrackHeightPx,
    shifterPadWidthPx,
    topHudClearancePx,
    centerWindshieldClearHeightPx,
  };
}

/**
 * Widens vertical driver-camera FOV smoothly on portrait phones and tablets
 * (aspect < 1.0) so left/right mirrors and road shoulders stay visible without
 * distorting landscape viewports.
 */
export function computePortraitAwareDriverFovDeg(
  baseFovDeg: number,
  aspect: number
): number {
  const safeBase = Number.isFinite(baseFovDeg) && baseFovDeg > 0 ? baseFovDeg : 60;
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1.0) {
    return safeBase;
  }
  const deficit = clamp01((1.0 - aspect) / 0.55);
  return Math.min(86, Number((safeBase + deficit * 12).toFixed(2)));
}
