import {clamp, clamp01} from './drivetrain';

export const DEFAULT_HAPTIC_INTENSITY_PCT = 100;
export const HAPTICS_INTENSITY_STORAGE_KEY =
  'clutchcraft_xr_haptics_intensity_v1';

export function clampHapticIntensityPercent(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_HAPTIC_INTENSITY_PCT;
  return Math.round(clamp(raw, 0, 100));
}

export function hapticPercentToScale(pct: number): number {
  return clamp01(clampHapticIntensityPercent(pct) / 100);
}

export interface ScaledHapticMagnitudes {
  weakMagnitude: number;
  strongMagnitude: number;
  shouldDispatch: boolean;
}

export function scaleHapticMagnitudes(
  weakMagnitude: number,
  strongMagnitude: number,
  scale: number
): ScaledHapticMagnitudes {
  const safeScale = clamp01(Number.isFinite(scale) ? scale : 0);
  const weak = clamp01((Number.isFinite(weakMagnitude) ? weakMagnitude : 0) * safeScale);
  const strong = clamp01(
    (Number.isFinite(strongMagnitude) ? strongMagnitude : 0) * safeScale
  );
  return {
    weakMagnitude: weak,
    strongMagnitude: strong,
    shouldDispatch: safeScale > 0 && (weak > 0 || strong > 0),
  };
}

export function formatHapticIntensityLabel(pct: number): string {
  const clamped = clampHapticIntensityPercent(pct);
  return clamped === 0 ? 'Off · 0%' : `${clamped}%`;
}

export function formatHapticHudBadge(pct: number): string {
  const clamped = clampHapticIntensityPercent(pct);
  return clamped === 0 ? 'Haptics Off' : `Haptics ${clamped}%`;
}

export function loadHapticIntensityPercent(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_HAPTIC_INTENSITY_PCT;
    const raw = localStorage.getItem(HAPTICS_INTENSITY_STORAGE_KEY);
    if (raw === null) return DEFAULT_HAPTIC_INTENSITY_PCT;
    const parsed = Number(raw);
    return Number.isFinite(parsed)
      ? clampHapticIntensityPercent(parsed)
      : DEFAULT_HAPTIC_INTENSITY_PCT;
  } catch {
    return DEFAULT_HAPTIC_INTENSITY_PCT;
  }
}

export function saveHapticIntensityPercent(pct: number): number {
  const clamped = clampHapticIntensityPercent(pct);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HAPTICS_INTENSITY_STORAGE_KEY, String(clamped));
    }
  } catch {
    // ignore storage errors
  }
  return clamped;
}
