import type {CarPreset} from '../types';

export type ShowroomCameraPreset = 'hero' | 'profile' | 'rear' | 'cabin';

export const SHOWROOM_STAGE_Z = -4.35;
export const SHOWROOM_ORBIT_RADIUS_M = 4.05;
export const SHOWROOM_ORBIT_SPEED_RAD_S = 0.62;

export interface ShowroomCameraPose {
  preset: ShowroomCameraPreset;
  position: [number, number, number];
  lookAt: [number, number, number];
  /** Target turntable angle (radians) when snapping to a preset view, or null for Hero auto-orbit. */
  turntableAngleRad: number | null;
  autoRotate: boolean;
}

export function getShowroomHeightBoost(car: CarPreset): number {
  const isSuv =
    car.id === 'rolls_cullinan' ||
    car.id === 'maybach_gls600' ||
    car.id === 'bentley_bentayga';
  if (isSuv) return 0.26;
  const isTallSaloon =
    car.id === 'rolls_phantom' ||
    car.id === 'rolls_ghost' ||
    car.id === 'maybach_s680' ||
    car.id === 'bentley_flying_spur';
  return isTallSaloon ? 0.14 : car.category === 'Luxury' ? 0.06 : 0;
}

/**
 * Pure camera pose solver for the 3D Showroom inspection views around the turntable
 * located at world origin (0, 0.11, -4.35).
 * Mirrors the desktop showroom camera geometry so every preset frames any of the
 * 33 vehicles cleanly inside the open center viewport.
 */
export function getShowroomCameraPose(
  preset: ShowroomCameraPreset,
  car: CarPreset
): ShowroomCameraPose {
  const stageZ = SHOWROOM_STAGE_Z;
  const heightBoost = getShowroomHeightBoost(car);

  switch (preset) {
    case 'profile':
      return {
        preset,
        position: [0.0, 1.24 + heightBoost * 0.4, -0.30],
        lookAt: [0.0, 0.56 + heightBoost * 0.4, stageZ],
        // +90 deg turns -Z nose to -X (left) so full wheel, caliper & aero profile faces camera
        turntableAngleRad: Math.PI * 0.5,
        autoRotate: false,
      };
    case 'rear':
      return {
        preset,
        position: [0.0, 1.38 + heightBoost * 0.4, -0.45],
        lookAt: [0.0, 0.58 + heightBoost * 0.4, stageZ],
        // +Z tail faces +Z camera with slight 3/4 yaw showing OLED lightbar, diffuser & haunches
        turntableAngleRad: 0.42,
        autoRotate: false,
      };
    case 'cabin':
      return {
        preset,
        position: [-0.36, 1.38 + heightBoost * 0.35, -1.75],
        lookAt: [0.02, 0.72 + heightBoost * 0.3, stageZ],
        turntableAngleRad: Math.PI - 0.52,
        autoRotate: false,
      };
    case 'hero':
    default:
      return {
        preset: 'hero',
        position: [0.0, 1.46, 0.25],
        lookAt: [0.0, 0.56 + heightBoost * 0.25, stageZ],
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
      1.48 + heightBoost * 0.35,
      SHOWROOM_STAGE_Z + Math.cos(angleRad) * SHOWROOM_ORBIT_RADIUS_M,
    ],
    lookAt: [0.0, 0.56 + heightBoost * 0.3, SHOWROOM_STAGE_Z],
  };
}
