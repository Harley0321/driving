import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createClutchAssistTracker,
  stepClutchAssist,
} from './clutchAssist';

test('clutchAssist yields 0 immediately when disabled', () => {
  const tracker = createClutchAssistTracker(1);
  const clutch = stepClutchAssist(
    tracker,
    {
      enabled: false,
      engineRunning: true,
      currentGear: 1,
      requestedGear: 2,
      speedKmh: 25,
      rpm: 3000,
      idleRpm: 800,
      throttle: 0,
      brake: 0,
      isShifterDragging: true,
    },
    0.016
  );
  assert.equal(clutch, 0);
});

test('clutchAssist depresses clutch quickly when dragging shifter or changing gear, then releases smoothly with throttle', () => {
  const tracker = createClutchAssistTracker(1);
  let clutch = 0;
  for (let i = 0; i < 6; i++) {
    clutch = stepClutchAssist(
      tracker,
      {
        enabled: true,
        engineRunning: true,
        currentGear: 1,
        requestedGear: 2,
        speedKmh: 35,
        rpm: 4200,
        idleRpm: 800,
        throttle: 0,
        brake: 0,
        isShifterDragging: true,
      },
      0.016
    );
  }
  assert.ok(clutch >= 0.75, `expected clutch >= 0.75 during shift, got ${clutch}`);

  // Once engaged in 2nd above launch speed, release progressively toward 0
  for (let i = 0; i < 60; i++) {
    clutch = stepClutchAssist(
      tracker,
      {
        enabled: true,
        engineRunning: true,
        currentGear: 2,
        requestedGear: 2,
        speedKmh: 40,
        rpm: 3000,
        idleRpm: 800,
        throttle: 0.5,
        brake: 0,
        isShifterDragging: false,
      },
      0.016
    );
  }
  assert.ok(clutch < 0.05, `expected clutch released after shift, got ${clutch}`);
});

test('clutchAssist prevents stall when stopped in 1st gear with brake or low RPM', () => {
  const tracker = createClutchAssistTracker(1);
  let clutch = 0;
  for (let i = 0; i < 20; i++) {
    clutch = stepClutchAssist(
      tracker,
      {
        enabled: true,
        engineRunning: true,
        currentGear: 1,
        requestedGear: 1,
        speedKmh: 0,
        rpm: 750,
        idleRpm: 800,
        throttle: 0,
        brake: 0.8,
        isShifterDragging: false,
      },
      0.016
    );
  }
  assert.ok(clutch >= 0.8, `expected anti-stall clutch >= 0.8, got ${clutch}`);
});

test('clutchAssist opens clutch immediately (>= 0.9) on the first frame of a gear shift request', () => {
  const tracker = createClutchAssistTracker(0);
  const clutch = stepClutchAssist(
    tracker,
    {
      enabled: true,
      engineRunning: true,
      currentGear: 0,
      requestedGear: 1,
      speedKmh: 0,
      rpm: 800,
      idleRpm: 750,
      throttle: 0,
      brake: 0,
      isShifterDragging: false,
    },
    0.016
  );
  assert.ok(clutch >= 0.9, `expected immediate synchro clutch >= 0.9 on first frame, got ${clutch}`);
});
