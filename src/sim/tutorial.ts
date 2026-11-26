import {TUTORIAL_STEPS} from '../constants';
import type {DrivetrainState, TutorialStep} from '../types';

export interface TutorialProgressState {
  stepIndex: number; // 0..TUTORIAL_STEPS.length (equals length when complete)
  completed: boolean;
  biteHoldTimerSec: number;
  biteHoldRecorded: boolean;
  upshiftedToHigher: boolean;
}

export function createTutorialProgress(): TutorialProgressState {
  return {
    stepIndex: 0,
    completed: false,
    biteHoldTimerSec: 0,
    biteHoldRecorded: false,
    upshiftedToHigher: false,
  };
}

export function getActiveTutorialStep(
  progress: TutorialProgressState
): TutorialStep | null {
  if (progress.completed) return null;
  return TUTORIAL_STEPS[progress.stepIndex] ?? null;
}

export interface TutorialStepOutcome {
  advanced: boolean;
  justCompletedTutorial: boolean;
  biteHoldSuccessTriggered: boolean;
}

/**
 * Pure state machine advancing the 5-step beginner manual clutch bite-point
 * academy based on live drivetrain telemetry.
 */
export function updateTutorialProgress(
  progress: TutorialProgressState,
  state: DrivetrainState,
  dt: number
): TutorialStepOutcome {
  const outcome: TutorialStepOutcome = {
    advanced: false,
    justCompletedTutorial: false,
    biteHoldSuccessTriggered: false,
  };

  if (progress.completed) return outcome;

  switch (progress.stepIndex) {
    case 0: {
      // Step 1: Start the engine
      if (state.engineRunning && !state.stalled) {
        progress.stepIndex = 1;
        outcome.advanced = true;
      }
      break;
    }
    case 1: {
      // Step 2: Select 1st gear and hold clutch in the bite zone smoothly
      if (state.engineRunning && state.gear === 1 && state.inBiteZone) {
        progress.biteHoldTimerSec += dt;
        if (progress.biteHoldTimerSec >= 1.1) {
          progress.stepIndex = 2;
          outcome.advanced = true;
          if (!progress.biteHoldRecorded) {
            progress.biteHoldRecorded = true;
            outcome.biteHoldSuccessTriggered = true;
          }
        }
      } else {
        progress.biteHoldTimerSec = Math.max(0, progress.biteHoldTimerSec - dt * 0.5);
      }
      break;
    }
    case 2: {
      // Step 3: Smooth launch to >= 18 km/h with clutch released (> 0.85 engagement)
      if (
        state.engineRunning &&
        state.gear >= 1 &&
        state.speedKmh >= 18 &&
        state.clutchEngagement >= 0.85
      ) {
        progress.stepIndex = 3;
        outcome.advanced = true;
      }
      break;
    }
    case 3: {
      // Step 4: Shift smoothly into 2nd or 3rd gear while moving (>= 24 km/h)
      if (
        state.engineRunning &&
        state.gear >= 2 &&
        state.clutchEngagement >= 0.8 &&
        state.speedKmh >= 24
      ) {
        progress.upshiftedToHigher = true;
        progress.stepIndex = 4;
        outcome.advanced = true;
      }
      break;
    }
    case 4: {
      // Step 5: Controlled stop in Neutral or with clutch depressed, engine still running
      if (
        state.engineRunning &&
        state.speedKmh < 1.0 &&
        (state.gear === 0 || state.clutchEngagement < 0.25)
      ) {
        progress.stepIndex = TUTORIAL_STEPS.length;
        progress.completed = true;
        outcome.advanced = true;
        outcome.justCompletedTutorial = true;
      }
      break;
    }
    default:
      break;
  }

  return outcome;
}
