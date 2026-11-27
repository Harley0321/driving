import * as xb from 'xrblocks';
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

export class HapticsManager {
  private lastContinuousPulseMs = 0;
  private impulseHoldUntilMs = 0;
  private impulseCue = 'IDLE';
  private impulseLevel = 0;
  private enabled = true;
  public activeLevel = 0;
  public activeCue = 'IDLE';

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  updateContinuous(state: DrivetrainState): void {
    const now = performance.now();
    let targetLevel = 0;
    let cue = 'IDLE';

    if (state.absActive) {
      targetLevel = 0.62;
      cue = 'ABS PULSE';
    } else if (state.biteHapticStrength > 0.06) {
      targetLevel = 0.18 + state.biteHapticStrength * 0.56;
      cue = 'CLUTCH BITE';
    } else if (state.isLugging) {
      targetLevel = 0.45;
      cue = 'ENGINE LUG';
    } else if (state.tractionSlip) {
      targetLevel = 0.52;
      cue = 'TRACTION SLIP';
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
    this.dispatchPulse(weak, strong, 52);
  }

  triggerShiftFeedback(pulse: ShiftHapticPulse): void {
    const level = Math.max(pulse.weakMagnitude, pulse.strongMagnitude);
    this.impulseCue = pulse.cue;
    this.impulseLevel = level;
    this.impulseHoldUntilMs = performance.now() + Math.max(240, pulse.durationMs + 180);
    this.activeCue = pulse.cue;
    this.activeLevel = level;
    if (!this.enabled) return;
    this.dispatchPulse(pulse.weakMagnitude, pulse.strongMagnitude, pulse.durationMs);
  }

  triggerImpulse(
    kind: 'shift' | 'grind' | 'stall' | 'shock' | 'collision'
  ): void {
    const now = performance.now();
    switch (kind) {
      case 'shift':
        this.impulseCue = 'GEAR LOCK';
        this.impulseLevel = 0.35;
        this.impulseHoldUntilMs = now + 240;
        this.activeCue = this.impulseCue;
        this.activeLevel = this.impulseLevel;
        if (this.enabled) this.dispatchPulse(0.35, 0.15, 38);
        break;
      case 'grind':
        this.impulseCue = 'GEAR GRIND';
        this.impulseLevel = 0.9;
        this.impulseHoldUntilMs = now + 320;
        this.activeCue = this.impulseCue;
        this.activeLevel = this.impulseLevel;
        if (this.enabled) this.dispatchPulse(0.95, 0.8, 170);
        break;
      case 'stall':
        this.impulseCue = 'ENGINE STALL';
        this.impulseLevel = 1.0;
        this.impulseHoldUntilMs = now + 380;
        this.activeCue = this.impulseCue;
        this.activeLevel = this.impulseLevel;
        if (this.enabled) this.dispatchPulse(0.7, 1.0, 220);
        break;
      case 'shock':
        this.impulseCue = 'SHIFT SHOCK';
        this.impulseLevel = 0.72;
        this.impulseHoldUntilMs = now + 280;
        this.activeCue = this.impulseCue;
        this.activeLevel = this.impulseLevel;
        if (this.enabled) this.dispatchPulse(0.45, 0.75, 110);
        break;
      case 'collision':
        this.impulseCue = 'IMPACT';
        this.impulseLevel = 1.0;
        this.impulseHoldUntilMs = now + 420;
        this.activeCue = this.impulseCue;
        this.activeLevel = this.impulseLevel;
        if (this.enabled) this.dispatchPulse(1.0, 1.0, 240);
        break;
    }
  }

  private dispatchPulse(
    weakMagnitude: number,
    strongMagnitude: number,
    durationMs: number
  ): void {
    // 1. WebXR InputSource hapticActuators (VR controllers)
    try {
      const xrSession = (
        xb.core?.renderer?.xr as unknown as {
          getSession?: () => XRSession | null;
        }
      )?.getSession?.();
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
