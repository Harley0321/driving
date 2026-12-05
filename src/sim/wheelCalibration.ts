import {DEFAULT_WHEEL_CALIBRATION} from '../constants';
import type {WheelCalibration} from '../types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function boundedIndex(value: unknown, fallback: number, max: number): number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= max
    ? value
    : fallback;
}

function boundedNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function strictBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Converts untrusted browser storage or calibration UI data into safe gamepad
 * mappings. Invalid axes/buttons fall back to defaults rather than silently
 * mapping pedals and shifts to unrelated controls.
 */
export function normalizeWheelCalibration(value: unknown): WheelCalibration {
  const raw = isRecord(value) ? value : {};
  const defaults = DEFAULT_WHEEL_CALIBRATION;
  const controllerInputMode =
    raw.controllerInputMode === 'gamepad' || raw.controllerInputMode === 'wheel'
      ? raw.controllerInputMode
      : raw.controllerInputMode === 'auto'
        ? 'auto'
        : defaults.controllerInputMode;
  return {
    enabled: strictBoolean(raw.enabled, defaults.enabled),
    deviceId:
      typeof raw.deviceId === 'string' ? raw.deviceId.slice(0, 256) : defaults.deviceId,
    steerAxis: boundedIndex(raw.steerAxis, defaults.steerAxis, 31),
    steerDeadzone: boundedNumber(raw.steerDeadzone, defaults.steerDeadzone, 0, 0.4),
    throttleAxis: boundedIndex(raw.throttleAxis, defaults.throttleAxis, 31),
    throttleInverted: strictBoolean(raw.throttleInverted, defaults.throttleInverted),
    brakeAxis: boundedIndex(raw.brakeAxis, defaults.brakeAxis, 31),
    brakeInverted: strictBoolean(raw.brakeInverted, defaults.brakeInverted),
    clutchAxis: boundedIndex(raw.clutchAxis, defaults.clutchAxis, 31),
    clutchInverted: strictBoolean(raw.clutchInverted, defaults.clutchInverted),
    shiftUpButton: boundedIndex(raw.shiftUpButton, defaults.shiftUpButton, 63),
    shiftDownButton: boundedIndex(raw.shiftDownButton, defaults.shiftDownButton, 63),
    ignitionButton: boundedIndex(raw.ignitionButton, defaults.ignitionButton, 63),
    handbrakeButton: boundedIndex(raw.handbrakeButton, defaults.handbrakeButton, 63),
    speedSensitiveSteering: strictBoolean(
      raw.speedSensitiveSteering,
      defaults.speedSensitiveSteering
    ),
    steeringAssistStrength: boundedNumber(
      raw.steeringAssistStrength,
      defaults.steeringAssistStrength,
      0.25,
      1.5
    ),
    controllerInputMode,
  };
}
