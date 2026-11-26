import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialDrivetrainState} from './drivetrain';
import {
  createTutorialProgress,
  getActiveTutorialStep,
  getTutorialStepProgressInfo,
  updateTutorialProgress,
} from './tutorial';

describe('Tutorial progression state machine', () => {
  it('progresses cleanly through all 5 bite-point academy steps without stalling', () => {
    const progress = createTutorialProgress();
    const state = createInitialDrivetrainState(false);

    assert.equal(getActiveTutorialStep(progress)?.id, 'ignition');

    // Step 1 -> Step 2
    state.engineRunning = true;
    state.rpm = 850;
    let out = updateTutorialProgress(progress, state, 0.1);
    assert.equal(out.advanced, true);
    assert.equal(getActiveTutorialStep(progress)?.id, 'bite_point');

    // Step 2 -> Step 3 (hold 1st gear in bite zone >= 1.1s)
    state.gear = 1;
    state.inBiteZone = true;
    for (let i = 0; i < 10; i++) {
      out = updateTutorialProgress(progress, state, 0.1);
    }
    assert.equal(getActiveTutorialStep(progress)?.id, 'bite_point');
    out = updateTutorialProgress(progress, state, 0.2);
    assert.equal(out.advanced, true);
    assert.equal(out.biteHoldSuccessTriggered, true);
    assert.equal(getActiveTutorialStep(progress)?.id, 'smooth_launch');

    // Step 3 -> Step 4 (launch >= 18 km/h with clutch released)
    state.inBiteZone = false;
    state.clutchEngagement = 1.0;
    state.speedKmh = 20;
    out = updateTutorialProgress(progress, state, 0.1);
    assert.equal(out.advanced, true);
    assert.equal(getActiveTutorialStep(progress)?.id, 'upshift');

    // Step 4 -> Step 5 (shift into 2nd/3rd >= 24 km/h)
    state.gear = 2;
    state.speedKmh = 28;
    out = updateTutorialProgress(progress, state, 0.1);
    assert.equal(out.advanced, true);
    assert.equal(getActiveTutorialStep(progress)?.id, 'controlled_stop');

    // Step 5 -> Complete (clean stop in N)
    state.gear = 0;
    state.speedKmh = 0.2;
    out = updateTutorialProgress(progress, state, 0.1);
    assert.equal(out.advanced, true);
    assert.equal(out.justCompletedTutorial, true);
    assert.equal(progress.completed, true);
    assert.equal(getActiveTutorialStep(progress), null);
    assert.equal(getTutorialStepProgressInfo(progress, state).pct, 100);
  });

  it('reports granular step telemetry via getTutorialStepProgressInfo', () => {
    const progress = createTutorialProgress();
    const state = createInitialDrivetrainState(false);

    const step1 = getTutorialStepProgressInfo(progress, state);
    assert.equal(step1.detail, 'Waiting for Ignition');

    progress.stepIndex = 1;
    state.engineRunning = true;
    state.gear = 1;
    state.inBiteZone = true;
    progress.biteHoldTimerSec = 0.55;
    const step2 = getTutorialStepProgressInfo(progress, state);
    assert.equal(step2.detail, 'Bite Hold 50%');
    assert.ok(step2.pct > 20 && step2.pct < 40);
  });
});

