import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WHEEL_CALIBRATION} from '../constants';
import {normalizeWheelCalibration} from './wheelCalibration';

test('normalizeWheelCalibration returns a complete copy of defaults for missing or malformed data', () => {
  assert.deepEqual(normalizeWheelCalibration(null), DEFAULT_WHEEL_CALIBRATION);
  assert.deepEqual(normalizeWheelCalibration('invalid-json-shape'), DEFAULT_WHEEL_CALIBRATION);
  assert.deepEqual(normalizeWheelCalibration(['not', 'a', 'mapping']), DEFAULT_WHEEL_CALIBRATION);
});

test('normalizeWheelCalibration preserves valid user mappings and clamps bounded values', () => {
  const result = normalizeWheelCalibration({
    ...DEFAULT_WHEEL_CALIBRATION,
    enabled: false,
    deviceId: 'Custom USB Wheel',
    steerAxis: 3,
    steerDeadzone: 0.8,
    throttleAxis: 4,
    throttleInverted: false,
    brakeAxis: 5,
    brakeInverted: false,
    clutchAxis: 6,
    clutchInverted: false,
    shiftUpButton: 9,
    shiftDownButton: 8,
    ignitionButton: 7,
    handbrakeButton: 6,
    speedSensitiveSteering: false,
    steeringAssistStrength: 2,
    controllerInputMode: 'wheel',
  });

  assert.equal(result.enabled, false);
  assert.equal(result.deviceId, 'Custom USB Wheel');
  assert.equal(result.steerAxis, 3);
  assert.equal(result.steerDeadzone, 0.4);
  assert.equal(result.throttleAxis, 4);
  assert.equal(result.throttleInverted, false);
  assert.equal(result.brakeAxis, 5);
  assert.equal(result.brakeInverted, false);
  assert.equal(result.clutchAxis, 6);
  assert.equal(result.clutchInverted, false);
  assert.equal(result.shiftUpButton, 9);
  assert.equal(result.shiftDownButton, 8);
  assert.equal(result.ignitionButton, 7);
  assert.equal(result.handbrakeButton, 6);
  assert.equal(result.speedSensitiveSteering, false);
  assert.equal(result.steeringAssistStrength, 1.5);
  assert.equal(result.controllerInputMode, 'wheel');
});

test('normalizeWheelCalibration rejects string booleans, invalid indices, and invalid controller modes', () => {
  const result = normalizeWheelCalibration({
    enabled: 'false',
    deviceId: {id: 'spoofed'},
    steerAxis: -1,
    steerDeadzone: Number.NaN,
    throttleAxis: 'Infinity',
    throttleInverted: 'false',
    brakeAxis: 99,
    brakeInverted: null,
    clutchAxis: 1.5,
    clutchInverted: 1,
    shiftUpButton: -2,
    shiftDownButton: 64,
    ignitionButton: Number.POSITIVE_INFINITY,
    handbrakeButton: '1',
    speedSensitiveSteering: 'false',
    steeringAssistStrength: Number.NaN,
    controllerInputMode: 'unknown',
  });

  assert.equal(result.enabled, DEFAULT_WHEEL_CALIBRATION.enabled);
  assert.equal(result.deviceId, DEFAULT_WHEEL_CALIBRATION.deviceId);
  assert.equal(result.steerAxis, DEFAULT_WHEEL_CALIBRATION.steerAxis);
  assert.equal(result.steerDeadzone, DEFAULT_WHEEL_CALIBRATION.steerDeadzone);
  assert.equal(result.throttleAxis, DEFAULT_WHEEL_CALIBRATION.throttleAxis);
  assert.equal(result.throttleInverted, DEFAULT_WHEEL_CALIBRATION.throttleInverted);
  assert.equal(result.brakeAxis, DEFAULT_WHEEL_CALIBRATION.brakeAxis);
  assert.equal(result.brakeInverted, DEFAULT_WHEEL_CALIBRATION.brakeInverted);
  assert.equal(result.clutchAxis, DEFAULT_WHEEL_CALIBRATION.clutchAxis);
  assert.equal(result.clutchInverted, DEFAULT_WHEEL_CALIBRATION.clutchInverted);
  assert.equal(result.shiftUpButton, DEFAULT_WHEEL_CALIBRATION.shiftUpButton);
  assert.equal(result.shiftDownButton, DEFAULT_WHEEL_CALIBRATION.shiftDownButton);
  assert.equal(result.ignitionButton, DEFAULT_WHEEL_CALIBRATION.ignitionButton);
  assert.equal(result.handbrakeButton, DEFAULT_WHEEL_CALIBRATION.handbrakeButton);
  assert.equal(result.speedSensitiveSteering, DEFAULT_WHEEL_CALIBRATION.speedSensitiveSteering);
  assert.equal(result.steeringAssistStrength, DEFAULT_WHEEL_CALIBRATION.steeringAssistStrength);
  assert.equal(result.controllerInputMode, DEFAULT_WHEEL_CALIBRATION.controllerInputMode);
});

test('normalizeWheelCalibration accepts the literal auto controller mapping mode', () => {
  assert.equal(
    normalizeWheelCalibration({controllerInputMode: 'auto'}).controllerInputMode,
    'auto'
  );
});
