import type {BackgroundId, WeatherId} from '../types';
import {BACKGROUND_PRESETS} from './backgrounds';

export interface SunShadowLightConfig {
  direction: [number, number, number];
  position: [number, number, number];
  target: [number, number, number];
  castShadow: boolean;
  mapSize: number;
  frustumHalfWidth: number;
  frustumHalfHeight: number;
  near: number;
  far: number;
  shadowRadius: number;
  bias: number;
  normalBias: number;
}

export interface ShowroomKeyShadowConfig {
  castShadow: boolean;
  position: [number, number, number];
  target: [number, number, number];
  mapSize: number;
  frustumHalfExtent: number;
  near: number;
  far: number;
  shadowRadius: number;
  bias: number;
  normalBias: number;
}

const MIN_SHADOW_ELEVATION = 0.28;

/**
 * Clamps the shadow-casting light elevation so low sunset rays still produce
 * long, dramatic oblique shadows without frustum clipping or shadow-acne streaking.
 */
export function normalizeShadowDirection(
  rawDir: readonly [number, number, number],
  minY = MIN_SHADOW_ELEVATION
): [number, number, number] {
  const len0 = Math.hypot(rawDir[0], rawDir[1], rawDir[2]) || 1;
  const rx = rawDir[0] / len0;
  const ry = rawDir[1] / len0;
  const rz = rawDir[2] / len0;
  if (ry >= minY) {
    return [rx, ry, rz];
  }
  const clampedY = Math.min(0.99, Math.max(-0.99, minY));
  const horizScaleTarget = Math.sqrt(Math.max(0, 1 - clampedY * clampedY));
  const horizLen = Math.hypot(rx, rz);
  if (horizLen < 1e-6) {
    return [0, clampedY, -horizScaleTarget];
  }
  const scale = horizScaleTarget / horizLen;
  return [rx * scale, clampedY, rz * scale];
}

export function computeSunShadowLightConfig(params: {
  backgroundId: BackgroundId;
  weatherId: WeatherId;
  nightFactor: number;
  sunDirection?: readonly [number, number, number];
  solarElevationDeg?: number;
  isShowroomMode: boolean;
  isSoftwareGl: boolean;
  isMobile?: boolean;
  shadowMapSizeOverride?: number;
  shadowDistanceM?: number;
}): SunShadowLightConfig {
  const bg = BACKGROUND_PRESETS[params.backgroundId];
  const rawDir = params.sunDirection ?? bg.sunDirection;
  const dir = normalizeShadowDirection(rawDir);

  const isNightShowroom = params.isShowroomMode && params.nightFactor >= 0.5;
  const castShadow = !isNightShowroom;

  const isMobileDriving = !params.isShowroomMode && Boolean(params.isMobile);
  const focusedDriving =
    !params.isShowroomMode &&
    (isMobileDriving ||
      (params.shadowDistanceM !== undefined && params.shadowDistanceM < 46));
  const focusScale = focusedDriving
    ? Math.max(
        0.58,
        Math.min(1, (params.shadowDistanceM ?? (isMobileDriving ? 38 : 54)) / 54)
      )
    : 1;

  const target: [number, number, number] = params.isShowroomMode
    ? [0, 0.35, -12]
    : isMobileDriving
      ? [0, 0, -10]
      : focusedDriving
        ? [0, 0, -Math.round(22 * focusScale)]
        : [0, 0, -22];
  const distance = params.isShowroomMode ? 56 : isMobileDriving ? 48 : focusedDriving ? 56 : 64;
  const position: [number, number, number] = [
    target[0] + dir[0] * distance,
    target[1] + dir[1] * distance,
    target[2] + dir[2] * distance,
  ];

  const frustumHalfWidth = params.isShowroomMode
    ? 18
    : isMobileDriving
      ? Math.max(13, Math.min(16, Math.round(22 * focusScale)))
      : focusedDriving
        ? Math.round(28 * focusScale)
        : 28;
  const frustumHalfHeight = params.isShowroomMode
    ? 20
    : isMobileDriving
      ? Math.max(15, Math.min(18, Math.round(24 * focusScale)))
      : focusedDriving
        ? Math.round(30 * focusScale)
        : 30;
  const near = 6;
  const far = params.isShowroomMode ? 115 : isMobileDriving ? 96 : focusedDriving ? 105 : 135;

  let shadowRadius = params.isSoftwareGl ? 3.2 : 4.0;
  const lowSolarAngle =
    params.solarElevationDeg !== undefined
      ? params.solarElevationDeg < 18
      : params.backgroundId === 'golden_sunset' ||
        params.backgroundId === 'misty_valley';
  if (lowSolarAngle) {
    shadowRadius += 0.7;
  }
  if (params.weatherId === 'snow') shadowRadius += 0.8;
  else if (params.weatherId === 'rain') shadowRadius += 1.0;
  else if (params.weatherId === 'fog') shadowRadius += 1.4;
  shadowRadius = Math.max(2.6, Math.min(6.2, Number(shadowRadius.toFixed(2))));

  const rawMapSize =
    params.shadowMapSizeOverride !== undefined
      ? params.shadowMapSizeOverride
      : params.isSoftwareGl
        ? 512
        : 2048;
  const mapSize = params.isMobile ? Math.min(rawMapSize, 1024) : rawMapSize;

  return {
    direction: dir,
    position,
    target,
    castShadow,
    mapSize,
    frustumHalfWidth,
    frustumHalfHeight,
    near,
    far,
    shadowRadius,
    bias: -0.00045,
    normalBias: params.isSoftwareGl ? 0.032 : 0.024,
  };
}

export function computeShowroomKeyShadowConfig(params: {
  nightFactor: number;
  isShowroomMode: boolean;
  isSoftwareGl: boolean;
}): ShowroomKeyShadowConfig {
  const castShadow = params.isShowroomMode && params.nightFactor >= 0.5;
  return {
    castShadow,
    position: [4.5, 5.6, 5.0],
    target: [0, 0.35, 0],
    mapSize: params.isSoftwareGl ? 512 : 1024,
    frustumHalfExtent: 4.2,
    near: 1.0,
    far: 16.0,
    shadowRadius: params.isSoftwareGl ? 3.6 : 4.5,
    bias: -0.00035,
    normalBias: 0.018,
  };
}

/**
 * Computes light-space texel-snapped world offset (dx, dy, dz) to add to both
 * the directional sun light and its target so moving `worldRoot` geometry stays
 * aligned to exact shadow-map texel boundaries (eliminating shadow edge shimmer/crawl).
 */
export function computeTexelSnappedShadowOffset(params: {
  worldShiftX: number;
  worldShiftY: number;
  worldShiftZ: number;
  sunDirection: readonly [number, number, number];
  frustumHalfWidth: number;
  frustumHalfHeight: number;
  mapSize: number;
  out?: [number, number, number];
}): [number, number, number] {
  const {worldShiftX, worldShiftY, worldShiftZ, sunDirection, frustumHalfWidth, frustumHalfHeight, mapSize} = params;
  const out = params.out ?? [0, 0, 0];
  if (mapSize <= 0 || frustumHalfWidth <= 0 || frustumHalfHeight <= 0) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    return out;
  }
  const len = Math.hypot(sunDirection[0], sunDirection[1], sunDirection[2]) || 1;
  // Forward vector of light camera points from light position toward target (-sunDirection)
  const fx = -sunDirection[0] / len;
  const fy = -sunDirection[1] / len;
  const fz = -sunDirection[2] / len;

  // Orthonormal right = normalize(worldUp x (-forward)) = normalize(worldUp x sunDir)
  let rx = fz;
  let ry = 0;
  let rz = -fx;
  let rLen = Math.hypot(rx, rz);
  if (rLen < 1e-4) {
    rx = 1;
    ry = 0;
    rz = 0;
    rLen = 1;
  } else {
    rx /= rLen;
    rz /= rLen;
  }

  // Up = cross(right, -forward) = cross(right, sunDir)
  const ux = ry * -fz - rz * -fy;
  const uy = rz * -fx - rx * -fz;
  const uz = rx * -fy - ry * -fx;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  const nux = ux / uLen;
  const nuy = uy / uLen;
  const nuz = uz / uLen;

  const texelX = (frustumHalfWidth * 2) / mapSize;
  const texelY = (frustumHalfHeight * 2) / mapSize;

  const projX = worldShiftX * rx + worldShiftY * ry + worldShiftZ * rz;
  const projY = worldShiftX * nux + worldShiftY * nuy + worldShiftZ * nuz;

  const remX = projX - Math.round(projX / texelX) * texelX;
  const remY = projY - Math.round(projY / texelY) * texelY;

  out[0] = rx * remX + nux * remY;
  out[1] = ry * remX + nuy * remY;
  out[2] = rz * remX + nuz * remY;
  return out;
}
