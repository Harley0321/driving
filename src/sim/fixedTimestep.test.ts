import test from 'node:test';
import assert from 'node:assert/strict';
import {FixedTimestepClock} from './fixedTimestep';

test('fixed clock accumulates partial frames and emits fixed 60 Hz steps', () => {
  const clock = new FixedTimestepClock();
  const first = clock.advance(1 / 120);
  assert.equal(first.steps, 0);
  assert.ok(Math.abs(first.alpha - 0.5) < 1e-8);

  const second = clock.advance(1 / 120);
  assert.equal(second.steps, 1);
  assert.ok(second.alpha < 1e-8);
});

test('fixed clock catches up with multiple deterministic steps after a slow frame', () => {
  const clock = new FixedTimestepClock(1 / 60, 5, 0.25);
  const result = clock.advance(1 / 30);
  assert.equal(result.steps, 2);
  assert.ok(Math.abs(result.alpha) < 1e-8);
  assert.equal(result.droppedTimeSeconds, 0);
});

test('fixed clock caps catch-up work and discards excess backlog', () => {
  const clock = new FixedTimestepClock(1 / 60, 5, 0.25);
  const result = clock.advance(0.2);
  assert.equal(result.steps, 5);
  assert.ok(result.droppedTimeSeconds > 0.1);
  assert.ok(result.alpha >= 0 && result.alpha < 1);
});

test('fixed clock clamps invalid and negative frame deltas safely', () => {
  const clock = new FixedTimestepClock();
  assert.equal(clock.advance(Number.NaN).steps, 0);
  assert.equal(clock.advance(-1).steps, 0);
  assert.equal(clock.advance(Number.POSITIVE_INFINITY).steps, 0);
});

test('fixed clock reset clears accumulated remainder after backgrounding', () => {
  const clock = new FixedTimestepClock();
  clock.advance(1 / 120);
  clock.reset();
  assert.equal(clock.interpolationAlpha, 0);
  assert.equal(clock.advance(1 / 120).steps, 0);
});
