import type {BiomeBermMode} from './biomeScenery';

/**
 * Wraps a periodic corridor placement coordinate `baseS` relative to monotonic
 * track progress `contS` inside `[-behindM, corridorLen - behindM)`.
 * Using monotonic `contS` (instead of modulo-wrapped lap coordinates) guarantees
 * zero prop teleporting/popping across Start/Finish lap boundaries even when
 * `loopLengthM` is not divisible by `corridorLen`.
 */
export function wrapCorridorRel(
  baseS: number,
  contS: number,
  corridorLen: number,
  behindM: number
): number {
  const span = Number.isFinite(corridorLen) && corridorLen > 0.001 ? corridorLen : 0.001;
  const safeBaseS = Number.isFinite(baseS) ? baseS : 0;
  const safeContS = Number.isFinite(contS) ? contS : 0;
  const safeBehindM = Number.isFinite(behindM) ? behindM : 0;
  return (((safeBaseS - safeContS + safeBehindM) % span) + span) % span - safeBehindM;
}

/**
 * Clamps outer terrain/water lateral offsets on the inside of curved corners so
 * wide roadside ribbons never overshoot the turn's center of curvature and fold
 * back through the race track.
 */
export function clampCurvedLateralOffset(
  absLat: number,
  side: -1 | 1,
  curvatureRadPerM: number,
  safetyRatio = 0.86
): number {
  const safeAbsLat = Number.isFinite(absLat) ? Math.max(0, absLat) : 0;
  const safeCurvature = Number.isFinite(curvatureRadPerM) ? curvatureRadPerM : 0;
  const safeRatio = Number.isFinite(safetyRatio) ? Math.max(0.1, Math.min(0.99, safetyRatio)) : 0.86;
  const signedTowardSide = side * safeCurvature;
  if (signedTowardSide <= 1e-4) {
    return safeAbsLat;
  }
  const radiusM = 1 / signedTowardSide;
  const maxSafeLat = Math.max(8.5, radiusM * safeRatio);
  return Math.min(safeAbsLat, maxSafeLat);
}

/**
 * Computes the local X pitch angle (`'YXZ'` Euler order) needed for a road-parallel
 * instanced barrier/guardrail oriented by `sideRotY = pyaw + (side > 0 ? 0 : Math.PI)`.
 */
export function computeSlopeAlignedSideRotX(gradeRad: number, side: -1 | 1): number {
  return (Number.isFinite(gradeRad) ? gradeRad : 0) * side;
}

/**
 * Evaluates outer terrain wing elevation (meters above local road centerline) beyond
 * the 16m sculpted roadside berm so continuous curved wings match rigid biome segments.
 */
export function computeContinuousWingY(
  absLat: number,
  bermOuterAbsLat: number,
  wingWidthM: number,
  edgeY: number,
  mode: BiomeBermMode,
  zPhase: number
): number {
  const safeAbsLat = Number.isFinite(absLat) ? absLat : 0;
  const safeBermOuter = Number.isFinite(bermOuterAbsLat) ? bermOuterAbsLat : 0;
  const safeWingWidth = Number.isFinite(wingWidthM) ? Math.max(1, wingWidthM) : 1;
  const safeEdgeY = Number.isFinite(edgeY) ? edgeY : 0;
  const safeZPhase = Number.isFinite(zPhase) ? zPhase : 0;
  const localDist = Math.max(0, safeAbsLat - safeBermOuter);
  const t = Math.max(0, Math.min(1, localDist / safeWingWidth));
  const absLocalX = 16 + localDist;
  const waveAngle = safeZPhase * Math.PI * 2;
  const farWave =
    mode === 'mountain_cliff'
      ? 1.8 * t + Math.sin(waveAngle + absLocalX * 0.04) * 0.65 * t
      : mode === 'snow_drifts' || mode === 'desert_dunes'
        ? 0.9 * t + Math.sin(waveAngle + absLocalX * 0.05) * 0.55 * t
        : 0.45 * t + Math.sin(waveAngle + absLocalX * 0.045) * 0.35 * t;
  return safeEdgeY * (1 - t * 0.32) + farWave;
}
