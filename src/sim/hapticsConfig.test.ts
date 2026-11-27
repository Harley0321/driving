import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HAPTIC_INTENSITY_PCT,
  clampHapticIntensityPercent,
  formatHapticHudBadge,
  formatHapticIntensityLabel,
  hapticPercentToScale,
  scaleHapticMagnitudes,
} from './hapticsConfig';
import {HapticsManager} from '../systems/HapticsManager';

test('clampHapticIntensityPercent bounds values cleanly and falls back on non-finite', () => {
  assert.equal(clampHapticIntensityPercent(-25), 0);
  assert.equal(clampHapticIntensityPercent(0), 0);
  assert.equal(clampHapticIntensityPercent(64.6), 65);
  assert.equal(clampHapticIntensityPercent(150), 100);
  assert.equal(clampHapticIntensityPercent(Number.NaN), DEFAULT_HAPTIC_INTENSITY_PCT);
  assert.equal(hapticPercentToScale(50), 0.5);
  assert.equal(hapticPercentToScale(0), 0);
  assert.equal(hapticPercentToScale(100), 1);
});

test('scaleHapticMagnitudes scales gear shift and collision pulses and suppresses zero intensity', () => {
  const half = scaleHapticMagnitudes(0.8, 0.4, 0.5);
  assert.equal(half.shouldDispatch, true);
  assert.ok(Math.abs(half.weakMagnitude - 0.4) < 1e-6);
  assert.ok(Math.abs(half.strongMagnitude - 0.2) < 1e-6);

  const muted = scaleHapticMagnitudes(1.0, 1.0, 0);
  assert.equal(muted.shouldDispatch, false);
  assert.equal(muted.weakMagnitude, 0);
  assert.equal(muted.strongMagnitude, 0);
});

test('formatHapticIntensityLabel and formatHapticHudBadge format 0% and active values', () => {
  assert.equal(formatHapticIntensityLabel(0), 'Off · 0%');
  assert.equal(formatHapticIntensityLabel(80), '80%');
  assert.equal(formatHapticHudBadge(0), 'Haptics Off');
  assert.equal(formatHapticHudBadge(65), 'Haptics 65%');
});

test('HapticsManager scales gear shift and collision pulses by configured intensity', () => {
  const dispatched: Array<{weak: number; strong: number; durationMs: number}> = [];
  const mgr = new HapticsManager((weak, strong, durationMs) => {
    dispatched.push({weak, strong, durationMs});
  });

  mgr.setIntensityPercent(50);
  assert.equal(mgr.getIntensityPercent(), 50);

  mgr.triggerShiftFeedback({
    weakMagnitude: 0.8,
    strongMagnitude: 0.6,
    durationMs: 60,
    cue: 'GEAR LOCK',
  });
  assert.equal(dispatched.length, 1);
  assert.ok(Math.abs(dispatched[0].weak - 0.4) < 1e-6);
  assert.ok(Math.abs(dispatched[0].strong - 0.3) < 1e-6);
  assert.equal(mgr.activeCue, 'GEAR LOCK');
  assert.ok(Math.abs(mgr.activeLevel - 0.4) < 1e-6);

  mgr.triggerImpulse('collision');
  assert.equal(dispatched.length, 2);
  assert.ok(Math.abs(dispatched[1].weak - 0.5) < 1e-6);
  assert.ok(Math.abs(dispatched[1].strong - 0.5) < 1e-6);
  assert.equal(mgr.activeCue, 'IMPACT');

  // At 0%, gear shifts and collisions do not dispatch vibration pulses
  mgr.setIntensityPercent(0);
  mgr.triggerShiftFeedback({
    weakMagnitude: 0.9,
    strongMagnitude: 0.9,
    durationMs: 80,
    cue: 'GEAR GRIND',
  });
  mgr.triggerImpulse('collision');
  assert.equal(dispatched.length, 2);
  assert.equal(mgr.activeLevel, 0);
});
