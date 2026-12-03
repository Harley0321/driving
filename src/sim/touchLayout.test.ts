import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clamp01,
  clampTouchTargetPx,
  classifyDisplayLayout,
  classifyTouchViewport,
  computePortraitAwareDriverFovDeg,
  computeSafeGestureInsets,
  computeSteerFromButtonPair,
  computeTouchCockpitFitMetrics,
  computeTouchPedalTravelPx,
  computeTouchPedalValueFromClientY,
  computeTouchWheelLockPx,
  formatScaleXRatio,
  formatScaleYRatio,
  isPortraitDisplayLayout,
  isSystemGestureEdgeTouch,
  shouldPromptRotateLandscape,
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

test('classifyDisplayLayout covers compact phones, large phones, tablets, and desktop', () => {
  assert.equal(classifyDisplayLayout(568, 320, true), 'phone-landscape');
  assert.equal(classifyDisplayLayout(667, 375, true), 'phone-landscape');
  assert.equal(classifyDisplayLayout(844, 390, true), 'phone-landscape');
  assert.equal(classifyDisplayLayout(932, 430, true), 'phone-landscape');
  assert.equal(classifyDisplayLayout(390, 844, true), 'phone-portrait');
  assert.equal(classifyDisplayLayout(768, 1024, true), 'tablet-portrait');
  assert.equal(classifyDisplayLayout(1024, 768, true), 'tablet-landscape');
  assert.equal(classifyDisplayLayout(1180, 820, true), 'tablet-landscape');
  assert.equal(classifyDisplayLayout(1280, 800, true), 'tablet-landscape');
  assert.equal(classifyDisplayLayout(1366, 1024, true), 'tablet-landscape');
  assert.equal(classifyDisplayLayout(1440, 900, false), 'desktop');
});

test('shouldPromptRotateLandscape only triggers during touch portrait gameplay unless dismissed', () => {
  assert.equal(isPortraitDisplayLayout('phone-portrait'), true);
  assert.equal(isPortraitDisplayLayout('tablet-portrait'), true);
  assert.equal(isPortraitDisplayLayout('tablet-landscape'), false);

  assert.equal(shouldPromptRotateLandscape('phone-portrait', 'playing', true, false), true);
  assert.equal(shouldPromptRotateLandscape('tablet-portrait', 'playing', true, false), true);
  assert.equal(shouldPromptRotateLandscape('phone-portrait', 'playing', true, true), false);
  assert.equal(shouldPromptRotateLandscape('phone-portrait', 'title', true, false), false);
  assert.equal(shouldPromptRotateLandscape('phone-portrait', 'paused', true, false), false);
  assert.equal(shouldPromptRotateLandscape('phone-landscape', 'playing', true, false), false);
  assert.equal(shouldPromptRotateLandscape('phone-portrait', 'playing', false, false), false);
});

test('computeSafeGestureInsets protects bottom home indicator and side back-gesture zones', () => {
  const phoneNotch = computeSafeGestureInsets(
    { top: 0, right: 44, bottom: 21, left: 44 },
    'phone-landscape',
    true
  );
  assert.ok(phoneNotch.left >= 48);
  assert.ok(phoneNotch.right >= 48);
  assert.ok(phoneNotch.bottom >= 27);
  assert.ok(phoneNotch.top >= 8);

  const tabletZeroInsets = computeSafeGestureInsets(
    { top: 0, right: 0, bottom: 0, left: 0 },
    'tablet-landscape',
    true
  );
  assert.ok(tabletZeroInsets.left >= 18);
  assert.ok(tabletZeroInsets.right >= 18);
  assert.ok(tabletZeroInsets.bottom >= 18);
});

test('isSystemGestureEdgeTouch detects outer edge swipes while leaving center driving area untouched', () => {
  assert.equal(isSystemGestureEdgeTouch(6, 200, 844, 390), true);
  assert.equal(isSystemGestureEdgeTouch(838, 200, 844, 390), true);
  assert.equal(isSystemGestureEdgeTouch(400, 382, 844, 390), true);
  assert.equal(isSystemGestureEdgeTouch(400, 8, 844, 390), true);
  assert.equal(isSystemGestureEdgeTouch(120, 220, 844, 390), false);
  assert.equal(isSystemGestureEdgeTouch(700, 260, 844, 390), false);
});

test('computeTouchCockpitFitMetrics guarantees clear center windshield and bounded controls across screen sizes', () => {
  const sizes: Array<[number, number, 'phone-landscape' | 'tablet-landscape']> = [
    [568, 320, 'phone-landscape'],
    [667, 375, 'phone-landscape'],
    [844, 390, 'phone-landscape'],
    [932, 430, 'phone-landscape'],
    [1024, 768, 'tablet-landscape'],
    [1180, 820, 'tablet-landscape'],
    [1280, 800, 'tablet-landscape'],
    [1366, 1024, 'tablet-landscape'],
  ];

  for (const [w, h, layout] of sizes) {
    const safe = computeSafeGestureInsets({ top: 0, right: 24, bottom: 20, left: 24 }, layout, true);
    const fit = computeTouchCockpitFitMetrics(w, h, safe, layout);
    assert.ok(fit.wheelDiameterPx >= 66 && fit.wheelDiameterPx <= 126);
    assert.ok(fit.pedalTrackHeightPx >= 66 && fit.pedalTrackHeightPx <= 132);
    assert.ok(fit.shifterPadWidthPx >= 114 && fit.shifterPadWidthPx <= 184);
    assert.ok(fit.centerWindshieldClearHeightPx >= 80);
  }
});

test('computePortraitAwareDriverFovDeg widens FOV smoothly in portrait while preserving landscape', () => {
  assert.equal(computePortraitAwareDriverFovDeg(60, 16 / 9), 60);
  assert.equal(computePortraitAwareDriverFovDeg(60, 1.0), 60);
  const tabletPortraitFov = computePortraitAwareDriverFovDeg(60, 768 / 1024);
  const phonePortraitFov = computePortraitAwareDriverFovDeg(60, 390 / 844);
  assert.ok(tabletPortraitFov > 60 && tabletPortraitFov < phonePortraitFov);
  assert.ok(phonePortraitFov <= 86);
});

