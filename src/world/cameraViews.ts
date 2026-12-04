export type DrivingCameraPov = 'cockpit' | 'chase' | 'far_chase';

export const DRIVING_CAMERA_POV_ORDER: readonly DrivingCameraPov[] = [
  'cockpit',
  'chase',
  'far_chase',
];

export const DRIVING_CAMERA_POV_LABELS: Record<DrivingCameraPov, string> = {
  cockpit: 'Cockpit',
  chase: 'Chase',
  far_chase: 'Far Chase',
};

export const DRIVING_CAMERA_POV_SHORT_LABELS: Record<DrivingCameraPov, string> = {
  cockpit: 'Cockpit',
  chase: 'Chase',
  far_chase: 'Far',
};

const CAMERA_POV_STORAGE_KEY = 'clutchcraft_xr_driving_pov_v1';

export function isValidDrivingCameraPov(val: unknown): val is DrivingCameraPov {
  return val === 'cockpit' || val === 'chase' || val === 'far_chase';
}

export function isExteriorCameraPov(pov: DrivingCameraPov): boolean {
  return pov === 'chase' || pov === 'far_chase';
}

export function getNextDrivingCameraPov(current: DrivingCameraPov): DrivingCameraPov {
  const idx = DRIVING_CAMERA_POV_ORDER.indexOf(current);
  const nextIdx = (idx + 1) % DRIVING_CAMERA_POV_ORDER.length;
  return DRIVING_CAMERA_POV_ORDER[nextIdx];
}

export function loadDrivingCameraPov(): DrivingCameraPov {
  try {
    const raw = localStorage.getItem(CAMERA_POV_STORAGE_KEY);
    if (isValidDrivingCameraPov(raw)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'cockpit';
}

export function saveDrivingCameraPov(pov: DrivingCameraPov): DrivingCameraPov {
  const valid: DrivingCameraPov = isValidDrivingCameraPov(pov) ? pov : 'cockpit';
  try {
    localStorage.setItem(CAMERA_POV_STORAGE_KEY, valid);
  } catch {
    // ignore storage errors
  }
  return valid;
}

export interface ExteriorChaseCameraInput {
  pov: 'chase' | 'far_chase';
  carLengthM: number;
  carWidthM: number;
  carHeightM: number;
  aspect: number;
  speedNorm: number;
  chaseLagYawRad?: number;
  orbitYawRad?: number;
  orbitPitchRad?: number;
}

export interface ExteriorChaseCameraPose {
  position: [number, number, number];
  lookAt: [number, number, number];
  fovDeg: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

/**
 * Pure camera pose solver for exterior 3rd-person Chase & Far Chase POVs.
 * Vehicle origin sits at (0, 0, 0) on the road surface with forward along -Z.
 */
export function solveExteriorChaseCameraPoseInto(
  out: ExteriorChaseCameraPose,
  input: ExteriorChaseCameraInput
): ExteriorChaseCameraPose {
  const lengthM = clamp(input.carLengthM || 4.6, 3.6, 6.2);
  const widthM = clamp(input.carWidthM || 1.95, 1.6, 2.4);
  const heightM = clamp(input.carHeightM || 1.25, 1.0, 2.1);
  const aspect = clamp(Number.isFinite(input.aspect) && input.aspect > 0 ? input.aspect : 16 / 9, 0.45, 3.2);
  const speedNorm = clamp(input.speedNorm || 0, 0, 1);

  const isFar = input.pov === 'far_chase';
  const baseRearClearance = isFar ? 5.15 : 3.35;
  const baseHeightAboveRoof = isFar ? 1.48 : 0.88;
  const baseFov = isFar ? 66 : 62;

  // Pull back smoothly in narrow/portrait viewports so full car width + road borders stay framed
  const portraitScale = aspect < 1.05 ? clamp(1.0 + (1.05 - aspect) * 0.42, 1.0, 1.28) : 1.0;
  const widthScale = clamp(widthM / 1.98, 0.96, 1.12);
  const distFromCenter =
    (lengthM * 0.5 + baseRearClearance) * portraitScale * widthScale + speedNorm * (isFar ? 0.45 : 0.28);

  const targetY = heightM * 0.62;
  const cameraBaseY = (heightM + baseHeightAboveRoof) * (aspect < 1.0 ? 1.06 : 1.0);

  const lagYaw = clamp(input.chaseLagYawRad ?? 0, -0.35, 0.35);
  const orbitYaw = clamp(input.orbitYawRad ?? 0, -Math.PI, Math.PI);
  const totalYaw = orbitYaw + lagYaw;

  // Base pitch angles downward from cameraBaseY toward targetY over distFromCenter
  const baseElevAngle = Math.atan2(cameraBaseY - targetY, distFromCenter);
  const orbitPitch = clamp(input.orbitPitchRad ?? 0, -0.65, 0.55);
  // Note: dragging downward/upward adjusts elevation cleanly without dipping below road
  const elevAngle = clamp(baseElevAngle - orbitPitch * 0.72, 0.04, 0.88);

  const horizRadius = distFromCenter * Math.cos(elevAngle);
  const camX = Math.sin(totalYaw) * horizRadius;
  const camZ = Math.cos(totalYaw) * horizRadius;
  const camY = Math.max(0.42, targetY + distFromCenter * Math.sin(elevAngle));

  // When looking straight behind (orbitYaw ~ 0), aim slightly ahead of the car nose
  // so the car sits in the lower-middle third and the upcoming track/apex stays clear.
  const aheadWeight = Math.max(0, Math.cos(orbitYaw));
  const lookAheadZ = -(isFar ? 2.2 : 1.55) * aheadWeight;
  const lookSideX = -lagYaw * 0.65 * aheadWeight;

  const portraitFovBoost = aspect < 1.0 ? (1.0 - aspect) * 14 : 0;
  const speedFovBoost = Math.pow(speedNorm, 1.15) * (isFar ? 8.5 : 7.5);
  const fovDeg = clamp(baseFov + portraitFovBoost + speedFovBoost, 54, 86);

  out.position[0] = camX;
  out.position[1] = camY;
  out.position[2] = camZ;
  out.lookAt[0] = lookSideX;
  out.lookAt[1] = targetY;
  out.lookAt[2] = lookAheadZ;
  out.fovDeg = fovDeg;
  return out;
}

export function solveExteriorChaseCameraPose(
  input: ExteriorChaseCameraInput
): ExteriorChaseCameraPose {
  return solveExteriorChaseCameraPoseInto(
    {position: [0, 0, 0], lookAt: [0, 0, 0], fovDeg: 62},
    input
  );
}
