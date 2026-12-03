import type {RaceModeId, RaceTrackId, ScenarioId} from '../types';
import {DEFAULT_RACE_TRACK_ID, evaluateRaceTrackOutline} from './raceTracks';
import {TRAFFIC_LOOP_LENGTH_M, wrapLoopS} from './trafficFlow';

export const TRACK_MAP_VIEWBOX_WIDTH = 260;
export const TRACK_MAP_VIEWBOX_HEIGHT = 124;
export const TRACK_MAP_ROAD_VISUAL_HALF_WIDTH_PX = 5.4;
export const TRACK_ROAD_HALF_WIDTH_M = 4.2;

export interface TrackSignalMarker {
  s: number;
  state: 'green' | 'amber' | 'red';
}

export interface TrackTrafficMarker {
  s: number;
  laneX: number;
  direction: 1 | -1;
  category?: 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM';
  role?: 'racer' | 'pursuer';
  eliminated?: boolean;
}

export interface TrackCheckpointMarker {
  s: number;
  kind: 'checkpoint' | 'speed_trap' | 'drift' | 'finish' | 'knockout';
  cleared: boolean;
}

export interface TrackMapSnapshot {
  scenarioId: ScenarioId;
  raceTrackId?: RaceTrackId;
  raceModeId?: RaceModeId;
  loopLengthM: number;
  playerS: number;
  playerLateral: number;
  playerYaw: number;
  trafficSignals: TrackSignalMarker[];
  stopSignSList: number[];
  checkpointMarkers?: TrackCheckpointMarker[];
  trafficCars: TrackTrafficMarker[];
}

export interface TrackPoint2D {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  headingDeg: number;
  progressPct: number;
}

/**
 * Computes a smooth C-infinity closed loop centerpoint and analytical tangent
 * in SVG coordinates (origin top-left, +x right, +y down, clockwise travel).
 */
export function evaluateTrackCenterline(
  tNorm: number,
  scenarioId: ScenarioId,
  raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID,
  raceModeId?: RaceModeId
): {x: number; y: number; dx: number; dy: number} {
  if (scenarioId === 'race') {
    if (raceModeId === 'drag') {
      const clamped = Math.max(0, Math.min(1, tNorm));
      return {
        x: 24 + clamped * 212,
        y: TRACK_MAP_VIEWBOX_HEIGHT * 0.5,
        dx: 212,
        dy: 0,
      };
    }
    return evaluateRaceTrackOutline(tNorm, raceTrackId);
  }

  const phi = (((tNorm % 1) + 1) % 1) * Math.PI * 2;
  const cx = TRACK_MAP_VIEWBOX_WIDTH * 0.5;
  const cy = TRACK_MAP_VIEWBOX_HEIGHT * 0.5;

  const c1 = Math.cos(phi);
  const s1 = Math.sin(phi);
  const c2 = Math.cos(2 * phi);
  const s2 = Math.sin(2 * phi);
  const c3 = Math.cos(3 * phi);
  const s3 = Math.sin(3 * phi);

  switch (scenarioId) {
    case 'city': {
      // Rounded urban grid block with gentle chicane
      const rx = 98;
      const ry = 38;
      const x = cx + rx * s1 + 12 * s3 + 4 * c2;
      const y = cy - ry * c1 + 5 * s2 - 3 * c3;
      const dx = rx * c1 + 36 * c3 - 8 * s2;
      const dy = ry * s1 + 10 * c2 + 9 * s3;
      return {x, y, dx, dy};
    }
    case 'highway': {
      // High-speed elongated banked oval
      const rx = 108;
      const ry = 34;
      const x = cx + rx * s1 + 14 * s3;
      const y = cy - ry * c1 - 4 * c3;
      const dx = rx * c1 + 42 * c3;
      const dy = ry * s1 + 12 * s3;
      return {x, y, dx, dy};
    }
    case 'hills': {
      // Winding mountain switchback circuit
      const rx = 98;
      const ry = 35;
      const x = cx + rx * s1 - 10 * s2 + 8 * s3;
      const y = cy - ry * c1 + 9 * Math.sin(2 * phi - 0.5) + 4 * c3;
      const dx = rx * c1 - 20 * c2 + 24 * c3;
      const dy = ry * s1 + 18 * Math.cos(2 * phi - 0.5) - 12 * s3;
      return {x, y, dx, dy};
    }
    case 'tutorial':
    default: {
      // Smooth stadium training loop
      const rx = 102;
      const ry = 38;
      const x = cx + rx * s1 + 11 * s3;
      const y = cy - ry * c1 - 3 * c3;
      const dx = rx * c1 + 33 * c3;
      const dy = ry * s1 + 9 * s3;
      return {x, y, dx, dy};
    }
  }
}

/**
 * Projects a vehicle pose (s along loop, lateral offset in meters, yaw rad)
 * onto the 2D SVG overhead track canvas.
 */
export function sampleTrackCircuitPoint(
  sMeters: number,
  lateralMeters: number,
  yawRad: number,
  scenarioId: ScenarioId,
  loopLengthM = TRAFFIC_LOOP_LENGTH_M,
  raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID,
  raceModeId?: RaceModeId
): TrackPoint2D {
  const safeLoop = Math.max(1, loopLengthM);
  const wrappedS = wrapLoopS(sMeters, safeLoop);
  const tNorm = wrappedS / safeLoop;
  const {x, y, dx, dy} = evaluateTrackCenterline(tNorm, scenarioId, raceTrackId, raceModeId);

  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  // Right-hand lateral normal in SVG coords (+x right, +y down)
  const nx = -ty;
  const ny = tx;

  const roadHalfW = scenarioId === 'race' ? 6.2 : TRACK_ROAD_HALF_WIDTH_M;
  const clampedLat = Math.max(-roadHalfW, Math.min(roadHalfW, lateralMeters));
  const lateralPx = (clampedLat / roadHalfW) * TRACK_MAP_ROAD_VISUAL_HALF_WIDTH_PX;

  const tangentDeg = (Math.atan2(ty, tx) * 180) / Math.PI;
  // In RoadWorld, negative carYaw corresponds to steering right (clockwise in SVG)
  const yawDeg = (-yawRad * 180) / Math.PI;

  return {
    x: x + nx * lateralPx,
    y: y + ny * lateralPx,
    tx,
    ty,
    nx,
    ny,
    headingDeg: tangentDeg + yawDeg,
    progressPct: tNorm * 100,
  };
}

/**
 * Builds an SVG path ("M x y L ... Z") describing the track centerline.
 */
export function buildTrackOutlineSvgPath(
  scenarioId: ScenarioId,
  segments = 96,
  raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID,
  raceModeId?: RaceModeId
): string {
  if (scenarioId === 'race' && raceModeId === 'drag') {
    const cy = (TRACK_MAP_VIEWBOX_HEIGHT * 0.5).toFixed(1);
    return `M24.0 ${cy} L236.0 ${cy}`;
  }
  const count = Math.max(24, segments);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const pt = evaluateTrackCenterline(t, scenarioId, raceTrackId, raceModeId);
    const cmd = i === 0 ? 'M' : 'L';
    parts.push(`${cmd}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

export type TrackMapZoomMode = 'full' | 'proximity';
export type TrackMapOrientationMode = 'static' | 'rotating';

export interface TrackMapViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export interface TrackMapTransform {
  orientationMode: TrackMapOrientationMode;
  rotationDeg: number;
  pivotX: number;
  pivotY: number;
  worldTransform: string;
  compassRotationDeg: number;
  playerScale: number;
  viewBox: TrackMapViewBox;
}

export const TRACK_MAP_PROXIMITY_ZOOM = 3.2;
export const TRACK_MAP_PROXIMITY_LEAD_PX = 6;
const TRACK_MAP_ROTATING_FULL_HALF_W = 122;
const TRACK_MAP_ROTATING_FULL_HALF_H = 54;

export function normalizeAngleDeg(deg: number): number {
  const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/**
 * Computes the SVG viewBox rectangle for either the full circuit overview
 * or a close-up centered around the player vehicle for high-traffic navigation.
 */
export function computeTrackMapViewBox(
  mode: TrackMapZoomMode,
  playerPoint?: Pick<TrackPoint2D, 'x' | 'y' | 'tx' | 'ty'>
): TrackMapViewBox {
  if (mode !== 'proximity' || !playerPoint) {
    return {
      minX: 0,
      minY: 0,
      width: TRACK_MAP_VIEWBOX_WIDTH,
      height: TRACK_MAP_VIEWBOX_HEIGHT,
    };
  }

  const width = TRACK_MAP_VIEWBOX_WIDTH / TRACK_MAP_PROXIMITY_ZOOM;
  const height = TRACK_MAP_VIEWBOX_HEIGHT / TRACK_MAP_PROXIMITY_ZOOM;
  const focusX = playerPoint.x + playerPoint.tx * TRACK_MAP_PROXIMITY_LEAD_PX;
  const focusY = playerPoint.y + playerPoint.ty * TRACK_MAP_PROXIMITY_LEAD_PX;

  return {
    minX: focusX - width * 0.5,
    minY: focusY - height * 0.5,
    width,
    height,
  };
}

/**
 * Computes the SVG world rotation, pivot, viewBox, and compass angle for
 * either 'static' (North-up) or 'rotating' (driver-view heading-up) mode.
 */
export function computeTrackMapTransform(
  zoomMode: TrackMapZoomMode,
  orientationMode: TrackMapOrientationMode,
  playerPoint?: Pick<TrackPoint2D, 'x' | 'y' | 'tx' | 'ty' | 'headingDeg'>
): TrackMapTransform {
  const centerX = TRACK_MAP_VIEWBOX_WIDTH * 0.5;
  const centerY = TRACK_MAP_VIEWBOX_HEIGHT * 0.5;

  if (orientationMode !== 'rotating' || !playerPoint) {
    return {
      orientationMode: orientationMode === 'rotating' ? 'rotating' : 'static',
      rotationDeg: 0,
      pivotX: centerX,
      pivotY: centerY,
      worldTransform: '',
      compassRotationDeg: 0,
      playerScale: zoomMode === 'proximity' ? 0.56 : 1,
      viewBox: computeTrackMapViewBox(zoomMode, playerPoint),
    };
  }

  // Rotate SVG world so player's heading points straight up (-90 deg in SVG)
  const rotationDeg = normalizeAngleDeg(-90 - playerPoint.headingDeg);

  if (zoomMode === 'proximity') {
    const pivotX = playerPoint.x;
    const pivotY = playerPoint.y;
    const width = TRACK_MAP_VIEWBOX_WIDTH / TRACK_MAP_PROXIMITY_ZOOM;
    const height = TRACK_MAP_VIEWBOX_HEIGHT / TRACK_MAP_PROXIMITY_ZOOM;
    const focusX = pivotX;
    const focusY = pivotY - TRACK_MAP_PROXIMITY_LEAD_PX;

    return {
      orientationMode: 'rotating',
      rotationDeg,
      pivotX,
      pivotY,
      worldTransform: `rotate(${rotationDeg.toFixed(2)} ${pivotX.toFixed(2)} ${pivotY.toFixed(2)})`,
      compassRotationDeg: rotationDeg,
      playerScale: 0.56,
      viewBox: {
        minX: focusX - width * 0.5,
        minY: focusY - height * 0.5,
        width,
        height,
      },
    };
  }

  // Full-track rotating view: pivot at circuit center and expand viewBox uniformly
  // so elongated circuits never clip when rotated sideways.
  const rad = (rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const rotW =
    2 * (TRACK_MAP_ROTATING_FULL_HALF_W * absCos + TRACK_MAP_ROTATING_FULL_HALF_H * absSin);
  const rotH =
    2 * (TRACK_MAP_ROTATING_FULL_HALF_W * absSin + TRACK_MAP_ROTATING_FULL_HALF_H * absCos);
  const scale = Math.max(
    1,
    rotW / TRACK_MAP_VIEWBOX_WIDTH,
    rotH / TRACK_MAP_VIEWBOX_HEIGHT
  );
  const width = TRACK_MAP_VIEWBOX_WIDTH * scale;
  const height = TRACK_MAP_VIEWBOX_HEIGHT * scale;

  return {
    orientationMode: 'rotating',
    rotationDeg,
    pivotX: centerX,
    pivotY: centerY,
    worldTransform: `rotate(${rotationDeg.toFixed(2)} ${centerX.toFixed(2)} ${centerY.toFixed(2)})`,
    compassRotationDeg: rotationDeg,
    playerScale: Math.min(1.45, Math.sqrt(scale)),
    viewBox: {
      minX: centerX - width * 0.5,
      minY: centerY - height * 0.5,
      width,
      height,
    },
  };
}

export function formatTrackMapViewBox(vb: TrackMapViewBox): string {
  return `${vb.minX.toFixed(1)} ${vb.minY.toFixed(1)} ${vb.width.toFixed(1)} ${vb.height.toFixed(1)}`;
}

/**
 * Computes the start/finish transverse tick line endpoints on the SVG track.
 */
export function getTrackStartLineSegment(
  scenarioId: ScenarioId,
  raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID,
  raceModeId?: RaceModeId
): {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
} {
  const pt = sampleTrackCircuitPoint(
    0,
    0,
    0,
    scenarioId,
    TRAFFIC_LOOP_LENGTH_M,
    raceTrackId,
    raceModeId
  );
  const halfSpan = TRACK_MAP_ROAD_VISUAL_HALF_WIDTH_PX + 2.5;
  return {
    x1: pt.x - pt.nx * halfSpan,
    y1: pt.y - pt.ny * halfSpan,
    x2: pt.x + pt.nx * halfSpan,
    y2: pt.y + pt.ny * halfSpan,
  };
}
