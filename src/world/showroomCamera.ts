import type {CarPreset} from '../types';

export type ShowroomCameraPreset = 'hero' | 'profile' | 'rear' | 'cabin';

export const SHOWROOM_STAGE_Z = -4.35;
export const SHOWROOM_ORBIT_RADIUS_M = 4.35;
export const SHOWROOM_ORBIT_SPEED_RAD_S = 0.62;

export interface ShowroomCameraPose {
  preset: ShowroomCameraPreset;
  position: [number, number, number];
  lookAt: [number, number, number];
  /** Vertical field of view in degrees (38 deg approximates a 35mm full-frame lens). */
  fovDeg: number;
  /** Target turntable angle (radians) when snapping to a preset view, or null for Hero auto-orbit. */
  turntableAngleRad: number | null;
  autoRotate: boolean;
}

export function getShowroomHeightBoost(car: CarPreset): number {
  const isSuv =
    car.id === 'margrave_bastion' ||
    car.id === 'eisenhart_colossus' ||
    car.id === 'margrave_savile';
  if (isSuv) return 0.26;
  const isTallSaloon =
    car.id === 'margrave_palladian' ||
    car.id === 'margrave_nocturne' ||
    car.id === 'eisenhart_archon' ||
    car.id === 'margrave_belgravia';
  return isTallSaloon ? 0.14 : car.category === 'Luxury' ? 0.06 : 0;
}

/**
 * Pure camera pose solver for the 3D Showroom inspection views around the turntable
 * located at world origin (0, 0.11, -4.35).
 * Mirrors the desktop showroom camera geometry so every preset frames any of the
 * 34 vehicles cleanly inside the open center viewport.
 */
export function getShowroomCameraPose(
  preset: ShowroomCameraPreset,
  car: CarPreset
): ShowroomCameraPose {
  const stageZ = SHOWROOM_STAGE_Z;
  const heightBoost = getShowroomHeightBoost(car);
  const lenExtra = Math.max(0, car.lengthM - 4.80);

  switch (preset) {
    case 'profile':
      return {
        preset,
        position: [0.0, 1.94 + heightBoost * 0.4, 8.65 + lenExtra * 1.45],
        lookAt: [0.0, 0.40 + heightBoost * 0.35, stageZ],
        fovDeg: 43,
        // +90 deg turns -Z nose to -X (left) so full wheel, caliper & aero profile faces camera
        turntableAngleRad: Math.PI * 0.5,
        autoRotate: false,
      };
    case 'rear':
      return {
        preset,
        position: [0.0, 1.98 + heightBoost * 0.4, 7.95 + lenExtra * 0.75],
        lookAt: [0.0, 0.38 + heightBoost * 0.35, stageZ],
        fovDeg: 38,
        // +Z tail faces +Z camera with slight 3/4 yaw showing OLED lightbar, diffuser & haunches
        turntableAngleRad: 0.44,
        autoRotate: false,
      };
    case 'cabin':
      return {
        preset,
        position: [-0.36, 1.38 + heightBoost * 0.35, -1.75],
        lookAt: [0.02, 0.72 + heightBoost * 0.3, stageZ],
        fovDeg: 54,
        turntableAngleRad: Math.PI - 0.52,
        autoRotate: false,
      };
    case 'hero':
    default:
      return {
        preset: 'hero',
        position: [0.0, 2.04 + heightBoost * 0.25, 8.20 + lenExtra * 0.85],
        lookAt: [0.0, 0.38 + heightBoost * 0.25, stageZ],
        fovDeg: 38,
        turntableAngleRad: null,
        autoRotate: true,
      };
  }
}

/**
 * Pure 360-degree camera orbit pose around the showroom vehicle at SHOWROOM_STAGE_Z.
 * Keeps radius inside the roadside guardrail corridor while keeping overhead lighting clear.
 */
export function getShowroomOrbitPose(
  angleRad: number,
  car: CarPreset
): {position: [number, number, number]; lookAt: [number, number, number]} {
  const heightBoost = getShowroomHeightBoost(car);
  return {
    position: [
      Math.sin(angleRad) * SHOWROOM_ORBIT_RADIUS_M,
      1.54 + heightBoost * 0.35,
      SHOWROOM_STAGE_Z + Math.cos(angleRad) * SHOWROOM_ORBIT_RADIUS_M,
    ],
    lookAt: [0.0, 0.42 + heightBoost * 0.3, SHOWROOM_STAGE_Z],
  };
}

export const SHOWROOM_CYCLORAMA_SAFE_RADIUS_M = 14.2;
export const DEFAULT_SHOWROOM_ZOOM = 1.0;
export const MIN_SHOWROOM_ZOOM = 0.56;
export const MAX_SHOWROOM_ZOOM = 1.52;

export function clampShowroomZoomFactor(
  zoomFactor: number,
  preset?: ShowroomCameraPreset
): number {
  if (!Number.isFinite(zoomFactor) || zoomFactor <= 0) {
    return DEFAULT_SHOWROOM_ZOOM;
  }
  const minZoom = preset === 'cabin' ? 0.78 : MIN_SHOWROOM_ZOOM;
  const maxZoom = preset === 'cabin' ? 1.30 : MAX_SHOWROOM_ZOOM;
  return Math.max(minZoom, Math.min(maxZoom, zoomFactor));
}

export interface ShowroomFrameInput {
  position: [number, number, number];
  lookAt: [number, number, number];
  fovDeg: number;
  aspect: number;
  carLengthM: number;
  preset?: ShowroomCameraPreset;
  mobileLayout?: boolean;
  zoomFactor?: number;
}

export interface ShowroomFrameResult {
  position: [number, number, number];
  lookAt: [number, number, number];
  fovDeg: number;
}

function applyShowroomZoomToFrame(
  result: ShowroomFrameResult,
  zoom: number
): ShowroomFrameResult {
  if (Math.abs(zoom - 1.0) <= 0.002) {
    return result;
  }
  let scaledX = result.lookAt[0] + (result.position[0] - result.lookAt[0]) * zoom;
  const scaledY = Math.max(
    0.72,
    result.lookAt[1] + (result.position[1] - result.lookAt[1]) * zoom
  );
  let scaledZ = result.lookAt[2] + (result.position[2] - result.lookAt[2]) * zoom;
  const radialXZ = Math.hypot(scaledX, scaledZ - SHOWROOM_STAGE_Z);
  if (radialXZ > SHOWROOM_CYCLORAMA_SAFE_RADIUS_M && radialXZ > 1e-4) {
    const clampScale = SHOWROOM_CYCLORAMA_SAFE_RADIUS_M / radialXZ;
    scaledX *= clampScale;
    scaledZ = SHOWROOM_STAGE_Z + (scaledZ - SHOWROOM_STAGE_Z) * clampScale;
  }
  return {
    position: [scaledX, scaledY, scaledZ],
    lookAt: result.lookAt,
    fovDeg: result.fovDeg,
  };
}

/**
 * Adjusts showroom camera distance, FOV, zoom, and vertical framing for mobile/portrait
 * viewports so the full vehicle + circular turntable platform stay inside horizontal
 * bounds, safely within the studio cyclorama radius, and vertically centered inside
 * the open stage window below the top car card and above the compact customizer dock.
 */
export function solveShowroomCameraFrame(
  input: ShowroomFrameInput
): ShowroomFrameResult {
  const safeAspect = input.aspect > 0 ? input.aspect : 1.6;
  const isMobile = Boolean(input.mobileLayout);
  const zoom = clampShowroomZoomFactor(
    input.zoomFactor ?? DEFAULT_SHOWROOM_ZOOM,
    input.preset
  );

  if (safeAspect >= 0.95 && !isMobile) {
    return applyShowroomZoomToFrame(
      {
        position: [...input.position],
        lookAt: [...input.lookAt],
        fovDeg: input.fovDeg,
      },
      zoom
    );
  }

  const dx = input.position[0] - input.lookAt[0];
  const dy = input.position[1] - input.lookAt[1];
  const dz = input.position[2] - input.lookAt[2];
  const baseDist = Math.max(0.5, Math.hypot(dx, dy, dz));

  // Compact mobile landscape: top bar + tabs + car header occupy the top strip,
  // so lift lookAt.y and camera.y together to center the car and platform in open space.
  if (safeAspect >= 0.95) {
    const halfFovRad = (input.fovDeg * Math.PI) / 360;
    const halfVertSpan = baseDist * Math.tan(halfFovRad);
    const shiftRatio = input.preset === 'cabin' ? 0.05 : 0.24;
    const lookLiftY = halfVertSpan * shiftRatio;
    return applyShowroomZoomToFrame(
      {
        position: [
          input.position[0],
          input.position[1] + lookLiftY * 0.78,
          input.position[2],
        ],
        lookAt: [input.lookAt[0], input.lookAt[1] + lookLiftY, input.lookAt[2]],
        fovDeg: input.fovDeg,
      },
      zoom
    );
  }

  const portraitFactor = Math.min(1, (0.95 - safeAspect) / 0.5);
  const mobileLiftFactor = isMobile ? Math.max(0.65, portraitFactor) : portraitFactor;
  const framedFov = Math.min(60, input.fovDeg + portraitFactor * 21);
  const halfFovRad = (framedFov * Math.PI) / 360;

  const targetSpanM = Math.max(6.2, input.carLengthM * 1.24);
  const requiredDist =
    (targetSpanM * 0.5) /
    (Math.tan(halfFovRad) * Math.max(0.32, safeAspect));

  const clampedDist =
    input.preset === 'cabin'
      ? Math.min(Math.max(baseDist, baseDist * 1.3), 4.8)
      : Math.min(Math.max(baseDist, requiredDist), SHOWROOM_CYCLORAMA_SAFE_RADIUS_M);
  const distScale = clampedDist / baseDist;

  // Raising lookAt.y and camera.y keeps the car & circular platform centered in open space.
  const halfVertSpan = clampedDist * Math.tan(halfFovRad);
  const verticalShiftRatio = input.preset === 'cabin' ? 0.06 : 0.15;
  const lookLiftY = mobileLiftFactor * (halfVertSpan * verticalShiftRatio);
  const framedLookY = input.lookAt[1] + lookLiftY;

  const scaledPos: [number, number, number] = [
    input.lookAt[0] + dx * distScale,
    Math.max(0.92, input.lookAt[1] + dy * Math.min(1.28, distScale) + lookLiftY * 0.78),
    input.lookAt[2] + dz * distScale,
  ];

  return applyShowroomZoomToFrame(
    {
      position: scaledPos,
      lookAt: [input.lookAt[0], framedLookY, input.lookAt[2]],
      fovDeg: framedFov,
    },
    zoom
  );
}


