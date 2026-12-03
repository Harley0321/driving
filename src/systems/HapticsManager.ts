import {
  DEFAULT_HAPTIC_INTENSITY_PCT,
  clampHapticIntensityPercent,
  hapticPercentToScale,
  scaleHapticMagnitudes,
} from '../sim/hapticsConfig';
import type {ShiftHapticPulse} from '../sim/shiftFeedback';
import type {DrivetrainState} from '../types';

interface DualRumbleActuator {
  playEffect?: (
    type: string,
    params: {
      startDelay: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    }
  ) => Promise<unknown>;
  pulse?: (value: number, duration: number) => Promise<boolean>;
}

export type PulseDispatcher = (
  weakMagnitude: number,
  strongMagnitude: number,
  durationMs: number
) => void;

export interface HapticsManagerOptions {
  pulseDispatcher?: PulseDispatcher;
  getXrSession?: () => XRSession | null | undefined;
}

const IMPULSE_PRESETS: Record<
  'click' | 'shift' | 'grind' | 'stall' | 'shock' | 'collision',
  {
    cue: string;
    holdMs: number;
    weakMagnitude: number;
    strongMagnitude: number;
    durationMs: number;
  }
> = {
  click: {
    cue: 'UI CLICK',
    holdMs: 90,
    weakMagnitude: 0.2,
    strongMagnitude: 0.08,
    durationMs: 18,
  },
  shift: {
    cue: 'GEAR LOCK',
    holdMs: 240,
    weakMagnitude: 0.35,
    strongMagnitude: 0.15,
    durationMs: 38,
  },
  grind: {
    cue: 'GEAR GRIND',
    holdMs: 320,
    weakMagnitude: 0.95,
    strongMagnitude: 0.8,
    durationMs: 170,
  },
  stall: {
    cue: 'ENGINE STALL',
    holdMs: 380,
    weakMagnitude: 0.7,
    strongMagnitude: 1.0,
    durationMs: 220,
  },
  shock: {
    cue: 'SHIFT SHOCK',
    holdMs: 280,
    weakMagnitude: 0.45,
    strongMagnitude: 0.75,
    durationMs: 110,
  },
  collision: {
    cue: 'IMPACT',
    holdMs: 420,
    weakMagnitude: 1.0,
    strongMagnitude: 1.0,
    durationMs: 240,
  },
};

export class HapticsManager {
  private lastContinuousPulseMs = 0;
  private impulseHoldUntilMs = 0;
  private impulseCue = 'IDLE';
  private impulseLevel = 0;
  private enabled = true;
  private intensityPct = DEFAULT_HAPTIC_INTENSITY_PCT;
  private eventIntensity = hapticPercentToScale(DEFAULT_HAPTIC_INTENSITY_PCT);
  private pulseDispatcher: PulseDispatcher;
  private getXrSession?: () => XRSession | null | undefined;
  public activeLevel = 0;
  public activeCue = 'IDLE';

  constructor(options?: PulseDispatcher | HapticsManagerOptions) {
    if (typeof options === 'function') {
      this.pulseDispatcher = options;
    } else {
      this.getXrSession = options?.getXrSession;
      this.pulseDispatcher =
        options?.pulseDispatcher ??
        ((weak, strong, durationMs) =>
          this.dispatchPulse(weak, strong, durationMs));
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setIntensityPercent(pct: number): void {
    this.intensityPct = clampHapticIntensityPercent(pct);
    this.eventIntensity = hapticPercentToScale(this.intensityPct);
    if (this.eventIntensity <= 0) {
      this.impulseLevel = 0;
      this.impulseHoldUntilMs = 0;
      this.activeLevel = 0;
      if (this.impulseCue !== 'IDLE') {
        this.impulseCue = 'IDLE';
        this.activeCue = 'IDLE';
      }
    }
  }

  getIntensityPercent(): number {
    return this.intensityPct;
  }

  updateContinuous(state: DrivetrainState): void {
    const now = performance.now();
    let targetLevel = 0;
    let cue = 'IDLE';

    const slipAngleDeg = state.slipAngleDeg ?? 0;
    const surfaceType = state.surfaceType ?? 'asphalt';
    const isRoughSurface = surfaceType === 'kerb' || surfaceType === 'shoulder';

    if (state.absActive) {
      targetLevel = 0.62;
      cue = 'ABS PULSE';
    } else if (state.biteHapticStrength > 0.06) {
      targetLevel = 0.18 + state.biteHapticStrength * 0.56;
      cue = 'CLUTCH BITE';
    } else if (state.isDrifting || slipAngleDeg > 8.5) {
      const slipNorm = Math.min(1, Math.max(0, (slipAngleDeg - 4) / 28));
      targetLevel = 0.34 + slipNorm * 0.42;
      cue = state.isDrifting ? 'DRIFT SLIP' : 'TIRE SLIP';
    } else if (state.isLugging) {
      targetLevel = 0.45;
      cue = 'ENGINE LUG';
    } else if (state.tractionSlip) {
      targetLevel = 0.52;
      cue = 'TRACTION SLIP';
    } else if (isRoughSurface && state.speedKmh > 10) {
      const speedNorm = Math.min(1, state.speedKmh / 120);
      targetLevel = (surfaceType === 'shoulder' ? 0.38 : 0.28) * (0.45 + 0.55 * speedNorm);
      cue = surfaceType === 'shoulder' ? 'GRAVEL RUMBLE' : 'KERB RUMBLE';
    }

    if (now < this.impulseHoldUntilMs && !state.absActive) {
      this.activeLevel = Math.max(targetLevel, this.impulseLevel);
      this.activeCue = this.impulseCue;
    } else {
      this.activeLevel = targetLevel;
      this.activeCue = cue;
    }

    if (!this.enabled || targetLevel <= 0.05) return;
    if (now - this.lastContinuousPulseMs < 55) return;
    this.lastContinuousPulseMs = now;

    // Slight frequency pulse modulation inside bite zone so the user feels engagement
    const weak = Math.min(1, targetLevel);
    const strong = state.biteHapticStrength > 0.1 ? targetLevel * 0.65 : targetLevel * 0.85;
    this.pulseDispatcher(weak, strong, 52);
  }

  triggerShiftFeedback(pulse: ShiftHapticPulse): void {
    const scaled = scaleHapticMagnitudes(
      pulse.weakMagnitude,
      pulse.strongMagnitude,
      this.eventIntensity
    );
    const level = Math.max(scaled.weakMagnitude, scaled.strongMagnitude);
    if (!scaled.shouldDispatch) {
      this.impulseCue = 'IDLE';
      this.impulseLevel = 0;
      this.impulseHoldUntilMs = 0;
      this.activeCue = 'IDLE';
      this.activeLevel = 0;
      return;
    }

    this.impulseCue = pulse.cue;
    this.impulseLevel = level;
    this.impulseHoldUntilMs =
      performance.now() + Math.max(240, pulse.durationMs + 180);
    this.activeCue = pulse.cue;
    this.activeLevel = level;
    if (!this.enabled) return;
    this.pulseDispatcher(
      scaled.weakMagnitude,
      scaled.strongMagnitude,
      pulse.durationMs
    );
  }

  triggerImpulse(
    kind: 'click' | 'shift' | 'grind' | 'stall' | 'shock' | 'collision'
  ): void {
    const preset = IMPULSE_PRESETS[kind];
    const scaled = scaleHapticMagnitudes(
      preset.weakMagnitude,
      preset.strongMagnitude,
      this.eventIntensity
    );
    if (!scaled.shouldDispatch) {
      this.impulseCue = 'IDLE';
      this.impulseLevel = 0;
      this.impulseHoldUntilMs = 0;
      this.activeCue = 'IDLE';
      this.activeLevel = 0;
      return;
    }

    const now = performance.now();
    this.impulseCue = preset.cue;
    this.impulseLevel = Math.max(scaled.weakMagnitude, scaled.strongMagnitude);
    this.impulseHoldUntilMs = now + preset.holdMs;
    this.activeCue = this.impulseCue;
    this.activeLevel = this.impulseLevel;
    if (this.enabled) {
      this.pulseDispatcher(
        scaled.weakMagnitude,
        scaled.strongMagnitude,
        preset.durationMs
      );
    }
  }

  private dispatchPulse(
    weakMagnitude: number,
    strongMagnitude: number,
    durationMs: number
  ): void {
    // 1. WebXR InputSource hapticActuators (VR controllers)
    try {
      const xrSession = this.getXrSession?.();
      if (xrSession?.inputSources) {
        for (const source of xrSession.inputSources) {
          const gp = source.gamepad as unknown as {
            hapticActuators?: Array<{
              pulse?: (value: number, duration: number) => Promise<boolean>;
            }>;
            vibrationActuator?: DualRumbleActuator;
          } | null;
          if (!gp) continue;
          const actuator = gp.hapticActuators?.[0];
          if (actuator?.pulse) {
            void actuator.pulse(
              Math.max(weakMagnitude, strongMagnitude),
              durationMs
            );
          } else if (gp.vibrationActuator?.playEffect) {
            void gp.vibrationActuator.playEffect('dual-rumble', {
              startDelay: 0,
              duration: durationMs,
              weakMagnitude,
              strongMagnitude,
            });
          }
        }
      }
    } catch {
      // ignore unsupported WebXR haptics
    }

    // 2. Standard Web Gamepad API / Steering Wheel vibrationActuator
    try {
      const gamepads = navigator.getGamepads?.() ?? [];
      for (const gp of gamepads) {
        if (!gp) continue;
        const ext = gp as unknown as {
          vibrationActuator?: DualRumbleActuator;
          hapticActuators?: DualRumbleActuator[];
        };
        if (ext.vibrationActuator?.playEffect) {
          void ext.vibrationActuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs,
            weakMagnitude,
            strongMagnitude,
          });
        } else if (ext.hapticActuators?.[0]?.pulse) {
          void ext.hapticActuators[0].pulse(
            Math.max(weakMagnitude, strongMagnitude),
            durationMs
          );
        }
      }
    } catch {
      // ignore unsupported Gamepad haptics
    }
  }
}
