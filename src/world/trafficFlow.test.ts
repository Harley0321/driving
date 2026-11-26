import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LEFT_LANE_X,
  MAX_TRAFFIC_VEHICLES,
  RIGHT_LANE_X,
  STOP_SIGN_POSITIONS,
  clampTrafficVehicleCount,
  createInitialTrafficAgents,
  evaluatePlayerStopSignCompliance,
  stepTrafficFlow,
  type PlayerBehaviorSnapshot,
  type PlayerStopSignTracker,
  type TrafficSignalRef,
} from './trafficFlow';

function makePlayer(overrides: Partial<PlayerBehaviorSnapshot> = {}): PlayerBehaviorSnapshot {
  return {
    s: 0,
    lateral: RIGHT_LANE_X,
    speedMs: 0,
    brakeLight: false,
    turnSignal: 'none',
    honking: false,
    ...overrides,
  };
}

test('AI cars obey stop signs by coming to a full stop, dwelling, and yielding to crossing user', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = STOP_SIGN_POSITIONS[0] - 20;
  agents[0].currentSpeedMs = 12;

  const stopSigns = [{s: STOP_SIGN_POSITIONS[0]}];
  const signals: TrafficSignalRef[] = [];
  const playerAway = makePlayer({s: 300});

  let sawFullStop = false;
  for (let step = 0; step < 90; step++) {
    stepTrafficFlow(
      agents,
      signals,
      stopSigns,
      playerAway,
      {scenarioId: 'city', hasTrafficLights: false, hasStopSigns: true},
      0.05
    );
    if (agents[0].currentSpeedMs < 0.25 && agents[0].stopSignTimerSec > 0) {
      sawFullStop = true;
    }
  }

  assert.ok(sawFullStop, 'AI vehicle must come to a full stop and hold dwell timer at stop sign');
  assert.ok(
    agents[0].s > STOP_SIGN_POSITIONS[0] - 8 && agents[0].currentSpeedMs > 1.0,
    'AI vehicle should resume driving smoothly after completing stop dwell'
  );
});

test('AI cars obey red and amber traffic lights and wait behind the stop bar', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 104;
  agents[0].currentSpeedMs = 13;

  const signals: TrafficSignalRef[] = [{s: 130, state: 'red'}];
  const playerAway = makePlayer({s: 350});

  for (let i = 0; i < 60; i++) {
    stepTrafficFlow(
      agents,
      signals,
      [],
      playerAway,
      {scenarioId: 'city', hasTrafficLights: true, hasStopSigns: false},
      0.05
    );
  }

  assert.ok(agents[0].currentSpeedMs < 0.3, `Expected car stopped at red light, got ${agents[0].currentSpeedMs}`);
  assert.ok(agents[0].s <= 125.5, `Car crossed stop bar: s=${agents[0].s}`);
  assert.equal(agents[0].braking, true);

  // Switch light to green -> car resumes acceleration
  signals[0].state = 'green';
  for (let i = 0; i < 50; i++) {
    stepTrafficFlow(
      agents,
      signals,
      [],
      playerAway,
      {scenarioId: 'city', hasTrafficLights: true, hasStopSigns: false},
      0.05
    );
  }
  assert.ok(agents[0].currentSpeedMs > 5.0, 'AI vehicle should accelerate cleanly on green');
});

test('IDM vehicle following keeps safe spacing behind slower traffic without collision', () => {
  const agents = createInitialTrafficAgents(2);
  agents[0].s = 50;
  agents[0].laneX = RIGHT_LANE_X;
  agents[0].homeLaneX = RIGHT_LANE_X;
  agents[0].targetLaneX = RIGHT_LANE_X;
  agents[0].direction = 1;
  agents[0].cruiseRatio = 1.0;
  agents[0].currentSpeedMs = 24;

  // Slower lead car 18m ahead in same lane
  agents[1].s = 68;
  agents[1].laneX = RIGHT_LANE_X;
  agents[1].homeLaneX = RIGHT_LANE_X;
  agents[1].targetLaneX = RIGHT_LANE_X;
  agents[1].direction = 1;
  agents[1].cruiseRatio = 0.45;
  agents[1].currentSpeedMs = 11;

  const playerAway = makePlayer({s: 350});
  for (let i = 0; i < 100; i++) {
    stepTrafficFlow(
      agents,
      [],
      [],
      playerAway,
      {scenarioId: 'highway', hasTrafficLights: false, hasStopSigns: false},
      0.05
    );
    const gap = ((agents[1].s - agents[0].s) % 480 + 480) % 480;
    assert.ok(gap > 5.0, `Trailing car got dangerously close: gap=${gap}`);
  }
});

test('AI reacts to user cutoff/braking with emergency braking, hazards, high beams, and horn', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 100;
  agents[0].currentSpeedMs = 20;

  const cuttingUser = makePlayer({
    s: 109,
    lateral: RIGHT_LANE_X,
    speedMs: 5,
    brakeLight: true,
  });

  stepTrafficFlow(
    agents,
    [],
    [],
    cuttingUser,
    {scenarioId: 'highway', hasTrafficLights: false, hasStopSigns: false},
    0.05
  );

  assert.equal(agents[0].emergencyBraking, true);
  assert.equal(agents[0].justHonked, true);
  assert.equal(agents[0].signalIntent, 'hazard');
  assert.ok(agents[0].flashBeamTimerSec > 0);
  assert.equal(agents[0].reactionReason, 'cutoff_brake');
});

test('oncoming AI reacts to wrong-way user by braking, honking, flashing beams, and swerving toward shoulder', () => {
  const agents = createInitialTrafficAgents(2);
  const oncoming = agents[1]; // direction = -1, lane = -2.1
  oncoming.s = 180;
  oncoming.currentSpeedMs = 18;

  const wrongWayUser = makePlayer({
    s: 150,
    lateral: LEFT_LANE_X,
    speedMs: 16,
  });

  for (let i = 0; i < 12; i++) {
    stepTrafficFlow(
      [oncoming],
      [],
      [],
      wrongWayUser,
      {scenarioId: 'highway', hasTrafficLights: false, hasStopSigns: false},
      0.05
    );
  }

  assert.equal(oncoming.reactionReason, 'wrong_way_evade');
  assert.equal(oncoming.emergencyBraking, true);
  assert.ok(oncoming.laneX < -2.3, `Expected evasive shoulder swerve, got laneX=${oncoming.laneX}`);
});

test('lead AI on highway signals turn and yields lane when fast user approaches/honks from behind', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 120;
  agents[0].laneX = RIGHT_LANE_X;
  agents[0].homeLaneX = RIGHT_LANE_X;
  agents[0].targetLaneX = RIGHT_LANE_X;
  agents[0].currentSpeedMs = 22;

  const fastUserBehind = makePlayer({
    s: 106,
    lateral: RIGHT_LANE_X,
    speedMs: 42,
    honking: true,
  });

  stepTrafficFlow(
    agents,
    [],
    [],
    fastUserBehind,
    {scenarioId: 'highway', hasTrafficLights: false, hasStopSigns: false},
    0.05
  );

  assert.equal(agents[0].reactionReason, 'yield_lane_change');
  assert.equal(agents[0].signalIntent, 'left');
  assert.ok(agents[0].targetLaneX < 0, 'Lead car should initiate lane change to clear path');
});

test('player stop-sign compliance tracker detects rolling violations and rewards complete stops', () => {
  const trackerViolation: PlayerStopSignTracker = {
    s: 72,
    enteredApproach: false,
    stoppedInZone: false,
    violatedThisPass: false,
  };
  assert.equal(evaluatePlayerStopSignCompliance(trackerViolation, 64, 12, true), 'none');
  assert.equal(evaluatePlayerStopSignCompliance(trackerViolation, 75, 11, true), 'violation');

  const trackerObeyed: PlayerStopSignTracker = {
    s: 72,
    enteredApproach: false,
    stoppedInZone: false,
    violatedThisPass: false,
  };
  assert.equal(evaluatePlayerStopSignCompliance(trackerObeyed, 65, 6, true), 'none');
  assert.equal(evaluatePlayerStopSignCompliance(trackerObeyed, 67, 0.3, true), 'none');
  assert.equal(evaluatePlayerStopSignCompliance(trackerObeyed, 75, 8, true), 'obeyed');
});

test('traffic density clamping and interleaved spawn spacing keep 0..16 vehicles well separated', () => {
  assert.equal(clampTrafficVehicleCount(-5), 0);
  assert.equal(clampTrafficVehicleCount(6.4), 6);
  assert.equal(clampTrafficVehicleCount(99), MAX_TRAFFIC_VEHICLES);

  const fullFleet = createInitialTrafficAgents(MAX_TRAFFIC_VEHICLES);
  assert.equal(fullFleet.length, 16);

  // Verify no two spawned vehicles start overlapping
  for (let i = 0; i < fullFleet.length; i++) {
    for (let j = i + 1; j < fullFleet.length; j++) {
      const a = fullFleet[i];
      const b = fullFleet[j];
      if (a.direction !== b.direction) continue;
      const dist = Math.abs(a.s - b.s);
      assert.ok(dist >= 25, `Cars ${i} and ${j} spawned too close in same lane: ${dist}m`);
    }
  }
});

test('AI traffic honks politely then double-honks when player blocks lane on clear road', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 100;
  agents[0].laneX = RIGHT_LANE_X;
  agents[0].homeLaneX = RIGHT_LANE_X;
  agents[0].targetLaneX = RIGHT_LANE_X;
  agents[0].direction = 1;
  agents[0].currentSpeedMs = 11;

  const stalledPlayer = makePlayer({
    s: 118,
    lateral: RIGHT_LANE_X,
    speedMs: 0,
  });

  const honks: Array<{cadence: string; reason: string}> = [];
  for (let i = 0; i < 110; i++) {
    stepTrafficFlow(
      agents,
      [],
      [],
      stalledPlayer,
      {scenarioId: 'city', hasTrafficLights: false, hasStopSigns: false},
      0.05
    );
    if (agents[0].justHonked) {
      honks.push({cadence: agents[0].hornCadence, reason: agents[0].reactionReason});
    }
  }

  assert.ok(honks.length >= 2, `Expected repeated horn escalation, got ${honks.length}`);
  assert.equal(honks[0].reason, 'lane_obstruction');
  assert.equal(honks[0].cadence, 'tap');
  assert.equal(honks[1].cadence, 'double');
  assert.ok(agents[0].currentSpeedMs < 1.0, 'AI car should stop safely behind blocked lane');
});

test('AI traffic detects player straddling centerline and sounds horn obstruction warning', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 200;
  agents[0].laneX = RIGHT_LANE_X;
  agents[0].direction = 1;
  agents[0].currentSpeedMs = 10;

  const straddlingPlayer = makePlayer({
    s: 215,
    lateral: 0.0, // straddling centerline between -2.1 and +2.1
    speedMs: 0.4,
  });

  let sawObstructionHorn = false;
  for (let i = 0; i < 30; i++) {
    stepTrafficFlow(
      agents,
      [],
      [],
      straddlingPlayer,
      {scenarioId: 'city', hasTrafficLights: false, hasStopSigns: false},
      0.05
    );
    if (agents[0].justHonked && agents[0].reactionReason === 'lane_obstruction') {
      sawObstructionHorn = true;
    }
  }

  assert.equal(sawObstructionHorn, true);
});

test('AI traffic waits patiently at red light without honking, then honks if player still blocks after green', () => {
  const agents = [createInitialTrafficAgents(1)[0]];
  agents[0].s = 112;
  agents[0].laneX = RIGHT_LANE_X;
  agents[0].direction = 1;
  agents[0].currentSpeedMs = 8;

  const signals: TrafficSignalRef[] = [{s: 130, state: 'red'}];
  const stoppedAtRedPlayer = makePlayer({
    s: 122,
    lateral: RIGHT_LANE_X,
    speedMs: 0,
    brakeLight: true,
  });

  let honkedOnRed = false;
  for (let i = 0; i < 60; i++) {
    stepTrafficFlow(
      agents,
      signals,
      [],
      stoppedAtRedPlayer,
      {scenarioId: 'city', hasTrafficLights: true, hasStopSigns: false},
      0.05
    );
    if (agents[0].justHonked) honkedOnRed = true;
  }
  assert.equal(honkedOnRed, false, 'AI must not honk while signal is red');

  // Signal turns green, player remains stationary blocking the lane
  signals[0].state = 'green';
  let honkedAfterGreen = false;
  for (let i = 0; i < 50; i++) {
    stepTrafficFlow(
      agents,
      signals,
      [],
      stoppedAtRedPlayer,
      {scenarioId: 'city', hasTrafficLights: true, hasStopSigns: false},
      0.05
    );
    if (agents[0].justHonked && agents[0].reactionReason === 'lane_obstruction') {
      honkedAfterGreen = true;
    }
  }
  assert.equal(honkedAfterGreen, true, 'AI should honk politely once signal turns green and player blocks lane');
});

