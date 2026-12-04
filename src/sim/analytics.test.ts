import test from 'node:test';
import assert from 'node:assert/strict';
import {WEATHER_PRESETS} from '../constants';
import {SessionAnalytics} from './analytics';
import {createInitialDrivetrainState, stepDrivetrain} from './drivetrain';
import type {ControlInputs} from '../types';

function makeInputs(overrides: Partial<ControlInputs> = {}): ControlInputs {
  return {
    steer: 0,
    throttle: 0,
    brake: 0,
    clutchDepressed: 0,
    handbrake: false,
    requestedGear: 0,
    turnSignal: 'none',
    ...overrides,
  };
}

test('analytics records stalls, grinds, and generates tailored coaching tips', () => {
  const analytics = new SessionAnalytics();
  analytics.reset('city', 'snow');

  const state = createInitialDrivetrainState(true);
  // Trigger a gear grind
  const grindInputs = makeInputs({clutchDepressed: 0.05, requestedGear: 1});
  stepDrivetrain(state, grindInputs, WEATHER_PRESETS.snow, 0, 0.016);
  analytics.update(0.016, state, grindInputs);

  // Now shift properly, then stall
  const shiftInputs = makeInputs({clutchDepressed: 1.0, requestedGear: 1});
  stepDrivetrain(state, shiftInputs, WEATHER_PRESETS.snow, 0, 0.016);
  analytics.update(0.016, state, shiftInputs);

  const stallInputs = makeInputs({clutchDepressed: 0.0, brake: 1.0, requestedGear: 1});
  for (let i = 0; i < 35; i++) {
    stepDrivetrain(state, stallInputs, WEATHER_PRESETS.snow, 0, 0.016);
    analytics.update(0.016, state, stallInputs);
  }

  analytics.recordRedLightViolation();
  const report = analytics.buildReport(420);

  assert.equal(report.stalls, 1);
  assert.equal(report.grinds, 1);
  assert.equal(report.redLightViolations, 1);
  assert.ok(report.overallScore < 90);
  assert.ok(report.coachingTips.some((t) => t.includes('stalled')));
  assert.ok(report.coachingTips.some((t) => t.includes('gear grind')));
});

test('analytics rewards smooth bite-point control and eco driving with high grade', () => {
  const analytics = new SessionAnalytics();
  analytics.reset('tutorial', 'clear');
  analytics.recordBiteHoldSuccess();

  const state = createInitialDrivetrainState(true);
  state.gear = 3;
  state.speedMs = 13.5;
  state.speedKmh = 48.6;
  state.rpm = 2200;
  state.clutchEngagement = 1;
  state.fuelRateL100Km = 6.1;

  const inputs = makeInputs({throttle: 0.25, requestedGear: 3});
  for (let i = 0; i < 120; i++) {
    analytics.update(0.05, state, inputs);
  }
  const report = analytics.buildReport(1200);
  assert.ok(report.overallScore >= 90, `score=${report.overallScore}`);
  assert.equal(report.grade, 'S');
});

test('analytics records lane obstruction horn warnings and adds coaching tip', () => {
  const analytics = new SessionAnalytics();
  analytics.reset('city', 'clear');
  analytics.recordLaneObstruction('Executive Sport Sedan');
  analytics.recordLaneObstruction('Performance Luxury SUV');

  const report = analytics.buildReport(250);
  assert.ok(report.recentEvents.some((e) => e.type === 'lane_obstruction'));
  assert.ok(report.coachingTips.some((t) => t.includes('obstructed')));
});

test('analytics builds multi-lap telemetry series and attaches race winner metadata', () => {
  const analytics = new SessionAnalytics();
  analytics.reset('race', 'clear', 'veltari_svelto');

  const state = createInitialDrivetrainState(true);
  state.gear = 2;
  state.speedKmh = 92;
  analytics.update(0.25, state, makeInputs({throttle: 0.9, requestedGear: 2}), 1);
  state.gear = 3;
  analytics.update(0.25, state, makeInputs({throttle: 0.2, brake: 0.75, requestedGear: 3}), 2);

  analytics.setRaceSummary({
    trackName: 'Helix Loop',
    position: 1,
    totalCars: 9,
    bestLapSec: 34.2,
    lapsCompleted: 2,
    winnerName: 'You',
    winnerCarName: 'Veltari Svelto V6',
    winnerIsPlayer: true,
    totalRaceTimeSec: 70.4,
  });

  const report = analytics.buildReport(2400);
  assert.equal(report.lapTelemetry.length, 2);
  assert.equal(report.lapTelemetry[0].lap, 1);
  assert.equal(report.lapTelemetry[1].lap, 2);
  assert.equal(report.raceWinnerName, 'You');
  assert.equal(report.raceWinnerIsPlayer, true);
});


