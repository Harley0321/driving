import test from 'node:test';
import assert from 'node:assert/strict';
import {LapTelemetryRecorder, MAX_SAMPLES_PER_LAP} from './lapTelemetry';

test('LapTelemetryRecorder captures throttle, brake, and gear shifts per lap', () => {
  const recorder = new LapTelemetryRecorder();

  // Lap 1 driving sequence
  recorder.record(0.05, 1, 0.2, 0.0, 0, 0);
  recorder.record(0.05, 1, 0.65, 0.0, 1, 18);
  recorder.record(0.22, 1, 0.9, 0.0, 1, 45);
  recorder.record(0.05, 1, 0.95, 0.0, 2, 72);
  recorder.record(0.22, 1, 0.0, 0.85, 2, 54);

  // Lap 2 driving sequence
  recorder.record(0.05, 2, 0.8, 0.0, 3, 110);
  recorder.record(0.25, 2, 1.0, 0.0, 4, 152);
  recorder.record(0.25, 2, 0.1, 0.7, 3, 98);

  const series = recorder.buildSeries();
  assert.equal(series.length, 2);

  assert.equal(series[0].lap, 1);
  assert.equal(series[0].shiftCount, 2); // 0 -> 1 -> 2
  assert.equal(series[0].maxSpeedKmh, 72);
  assert.ok(series[0].samples.length >= 4);
  assert.equal(series[0].samples[0].gear, 0);
  assert.equal(series[0].samples[1].gear, 1);

  assert.equal(series[1].lap, 2);
  assert.equal(series[1].shiftCount, 2); // 3 -> 4 -> 3
  assert.equal(series[1].maxSpeedKmh, 152);
  assert.ok(series[1].avgThrottlePct > 50);
  assert.ok(series[1].avgBrakePct > 10);
});

test('LapTelemetryRecorder downsamples very long laps cleanly within budget', () => {
  const recorder = new LapTelemetryRecorder();
  for (let i = 0; i < 1200; i++) {
    recorder.record(0.22, 1, 0.8, 0.1, ((i % 4) + 1) as 1 | 2 | 3 | 4, 120);
  }
  const series = recorder.buildSeries();
  assert.equal(series.length, 1);
  assert.ok(series[0].samples.length <= MAX_SAMPLES_PER_LAP);
});

test('LapTelemetryRecorder reset clears previous laps', () => {
  const recorder = new LapTelemetryRecorder();
  recorder.record(0.1, 1, 0.5, 0, 1, 30);
  recorder.reset();
  assert.deepEqual(recorder.buildSeries(), []);
});
