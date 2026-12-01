import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clamp01,
  clampTouchTargetPx,
  classifyTouchViewport,
  computeSteerFromButtonPair,
  computeTouchPedalTravelPx,
  computeTouchPedalValueFromClientY,
  computeTouchWheelLockPx,
  formatScaleXRatio,
  formatScaleYRatio,
} from './touchLayout.ts';

test('clamp01 clamps out-of-range and non-finite inputs safely', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(Number.NaN), 0);
});

test('computeTouchWheelLockPx scales proportionally with wheel diameter and sensitivity', () => {
  const desktopLock = computeTouchWheelLockPx(116, 1.0);
  const phonePortraitLock = computeTouchWheelLockPx(88, 1.0);
  const phoneLandscapeLock = computeTouchWheelLockPx(76, 1.0);
  assert.ok(desktopLock > phonePortraitLock);
  assert.ok(phonePortraitLock >= phoneLandscapeLock);
  assert.equal(computeTouchWheelLockPx(40, 1.0), 38);
  assert.equal(computeTouchWheelLockPx(200, 1.0), 64);
  // Higher sensitivity reduces drag distance needed for full lock
  assert.ok(computeTouchWheelLockPx(88, 2.0) < phonePortraitLock);
  assert.ok(computeTouchWheelLockPx(88, 0.5) > phonePortraitLock);
});

test('computeTouchPedalTravelPx adapts cleanly to desktop, portrait, and landscape tracks', () => {
  assert.equal(computeTouchPedalTravelPx(122, 34, 0), 0);
  assert.equal(computeTouchPedalTravelPx(122, 34, 1), 76);
  assert.equal(computeTouchPedalTravelPx(86, 28, 1), 46);
  assert.equal(computeTouchPedalTravelPx(74, 24, 1), 38);
  // Clamps gracefully even if pad is larger than track
  assert.equal(computeTouchPedalTravelPx(30, 34, 1), 0);
});

test('computeTouchPedalValueFromClientY maps top->bottom within [0.02, 1]', () => {
  // With 128px track height and 14px pad inset, usable range is [114, 214] (100px)
  assert.equal(computeTouchPedalValueFromClientY(114, 100, 128), 0.02);
  assert.equal(computeTouchPedalValueFromClientY(214, 100, 128), 1);
  assert.ok(Math.abs(computeTouchPedalValueFromClientY(164, 100, 128) - 0.5) < 1e-6);
  assert.equal(computeTouchPedalValueFromClientY(250, 100, 128), 1);
  assert.equal(computeTouchPedalValueFromClientY(80, 100, 128), 0.02);
});

test('formatScaleXRatio and formatScaleYRatio emit deterministic GPU transform strings', () => {
  assert.equal(formatScaleXRatio(0), 'scaleX(0.000)');
  assert.equal(formatScaleXRatio(0.5), 'scaleX(0.500)');
  assert.equal(formatScaleXRatio(1.4), 'scaleX(1.000)');
  assert.equal(formatScaleYRatio(0.25), 'scaleY(0.250)');
  assert.equal(formatScaleYRatio(-1), 'scaleY(0.000)');
});

test('computeSteerFromButtonPair resolves left, right, conflict, and release cleanly', () => {
  assert.equal(computeSteerFromButtonPair(false, false), null);
  assert.equal(computeSteerFromButtonPair(true, false), -1);
  assert.equal(computeSteerFromButtonPair(false, true), 1);
  assert.equal(computeSteerFromButtonPair(true, true), 0);
});

test('classifyTouchViewport and clampTouchTargetPx distinguish mobile/tablet/desktop viewports', () => {
  assert.equal(classifyTouchViewport(390, 844), 'phone-portrait');
  assert.equal(classifyTouchViewport(844, 390), 'phone-landscape');
  assert.equal(classifyTouchViewport(768, 1024), 'tablet');
  assert.equal(classifyTouchViewport(1024, 768), 'tablet');
  assert.equal(classifyTouchViewport(1440, 900), 'desktop');
  assert.equal(clampTouchTargetPx(32), 44);
  assert.equal(clampTouchTargetPx(52), 52);
  assert.equal(clampTouchTargetPx(Number.NaN, 48), 48);
});
