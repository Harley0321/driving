import * as xb from 'xrblocks';
import {DEFAULT_WHEEL_CALIBRATION} from '../constants';
import {clamp, clamp01} from '../sim/drivetrain';
import {
  detectHardwareSteerSource,
  shapeAnalogSteering,
  stepKeyboardSteering,
  type SteeringInputSource,
} from '../sim/speedSteering';
import type {ControlInputs, Gear, WheelCalibration} from '../types';

const CALIBRATION_STORAGE_KEY = 'clutchcraft_xr_wheel_calibration_v1';

const DRIVING_KEY_CODES = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyU',
  'KeyE',
  'KeyR',
  'KeyI',
  'KeyC',
  'KeyZ',
  'KeyX',
  'KeyV',
  'KeyH',
  'KeyM',
  'KeyT',
  'KeyG',
  'KeyK',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit0',
  'Backquote',
]);

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  axesCount: number;
  buttonsCount: number;
  axes: number[];
}

export class InputManager {
  private downKeys = new Set<string>();
  private calibration: WheelCalibration;
  private prevGamepadButtons: boolean[] = [];

  // Keyboard smooth analog accumulators
  private kbSteer = 0;
  private hwSteer = 0;
  private touchSmoothedSteer = 0;
  private touchReleaseActive = false;
  private steeringSensitivity = 1.0;
  private lastSteerAuthorityPct = 100;
  private lastSteerSource: SteeringInputSource = 'keyboard';
  private kbThrottle = 0;
  private kbBrake = 0;
  private kbClutch = 0;
  /** Optional precision clutch hold target controlled via Q/mouse-wheel/HUD slider */
  private precisionClutchHold: number | null = null;
  private handbrakeActive = false;
  private requestedGear: Gear = 0;
  private maxForwardGear: 5 | 6 | 7 = 6;
  private turnSignal: 'none' | 'left' | 'right' = 'none';

  // XR interactive overrides (steering wheel grab / triggers)
  private xrWheelSteerOverride: number | null = null;

  // Multi-touch mobile/tablet driver cockpit overrides
  private touchSteer: number | null = null;
  private touchThrottle: number | null = null;
  private touchBrake: number | null = null;
  private touchClutch: number | null = null;

  // One-shot callbacks
  public onIgnitionToggle?: () => void;
  public onHorn?: () => void;
  public onCycleDriveMode?: () => void;
  public onToggleTcs?: () => void;
  public onToggleAutoRevMatch?: () => void;
  public onCycleHandlingPreset?: () => void;
  public onInvalidGear?: (attemptedGear: Gear, maxForwardGear: 5 | 6 | 7) => void;

  private active = false;

  constructor() {
    this.calibration = this.loadCalibration();
    window.addEventListener('keydown', this.handleKeyDown, {capture: true});
    window.addEventListener('keyup', this.handleKeyUp, {capture: true});
    window.addEventListener('wheel', this.handleWheel, {passive: true});
    window.addEventListener('blur', this.clearKeys);
    document.addEventListener('visibilitychange', this.clearKeys);
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.downKeys.clear();
    }
    // Suppress XRBlocks Simulator gamepad camera-walk while driving
    if (xb.core?.input?.gamepadController) {
      xb.core.input.gamepadController.menuActive = active;
    }
  }

  resetControls(): void {
    this.kbSteer = 0;
    this.hwSteer = 0;
    this.touchSmoothedSteer = 0;
    this.touchReleaseActive = false;
    this.lastSteerAuthorityPct = 100;
    this.kbThrottle = 0;
    this.kbBrake = 0;
    this.kbClutch = 0;
    this.precisionClutchHold = null;
    this.handbrakeActive = false;
    this.requestedGear = 0;
    this.turnSignal = 'none';
    this.xrWheelSteerOverride = null;
    this.touchSteer = null;
    this.touchThrottle = null;
    this.touchBrake = null;
    this.touchClutch = null;
  }

  setSteeringSensitivity(sensitivity: number): void {
    this.steeringSensitivity = Number.isFinite(sensitivity)
      ? clamp(sensitivity, 0.5, 2.0)
      : 1.0;
  }

  getSteeringSensitivity(): number {
    return this.steeringSensitivity;
  }

  getSteerAuthorityInfo(): {authorityPct: number; source: SteeringInputSource} {
    return {
      authorityPct: this.lastSteerAuthorityPct,
      source: this.lastSteerSource,
    };
  }

  setMaxForwardGear(max: 5 | 6 | 7): void {
    this.maxForwardGear = max;
    if (this.requestedGear > max) {
      this.requestedGear = max;
    }
  }

  setGear(gear: Gear): boolean {
    if (gear < -1 || gear > this.maxForwardGear) {
      this.onInvalidGear?.(gear, this.maxForwardGear);
      return false;
    }
    this.requestedGear = gear;
    return true;
  }

  getRequestedGear(): Gear {
    return this.requestedGear;
  }

  shiftUp(): void {
    if (this.requestedGear === -1) this.requestedGear = 0;
    else if (this.requestedGear < this.maxForwardGear) {
      this.requestedGear = (this.requestedGear + 1) as Gear;
    }
  }

  shiftDown(): void {
    if (this.requestedGear > -1) {
      this.requestedGear = (this.requestedGear - 1) as Gear;
    }
  }

  setHandbrake(engaged: boolean): void {
    this.handbrakeActive = engaged;
  }

  toggleHandbrake(): void {
    this.handbrakeActive = !this.handbrakeActive;
  }

  setPrecisionClutch(value: number | null): void {
    this.precisionClutchHold = value === null ? null : clamp01(value);
  }

  nudgePrecisionClutch(delta: number): void {
    const current = this.precisionClutchHold ?? this.kbClutch;
    this.precisionClutchHold = clamp01(current + delta);
  }

  setXrWheelSteer(steer: number | null): void {
    this.xrWheelSteerOverride = steer === null ? null : clamp(steer, -1, 1);
  }

  setTouchSteer(steer: number | null): void {
    if (steer === null) {
      if (this.touchSteer !== null && Math.abs(this.touchSmoothedSteer) > 0.008) {
        this.touchReleaseActive = true;
      }
      this.touchSteer = null;
      return;
    }
    this.touchReleaseActive = false;
    this.touchSteer = clamp(steer, -1, 1);
  }

  setTouchThrottle(val: number | null): void {
    this.touchThrottle = val === null ? null : clamp01(val);
  }

  setTouchBrake(val: number | null): void {
    this.touchBrake = val === null ? null : clamp01(val);
  }

  setTouchClutch(val: number | null): void {
    if (val === null) {
      if (this.touchClutch !== null) {
        // Hand off current pedal depth to keyboard release spring so lifting finger
        // feathers smoothly through the bite zone instead of stalling instantaneously.
        this.kbClutch = Math.max(this.kbClutch, this.touchClutch);
      }
      this.touchClutch = null;
      return;
    }
    this.precisionClutchHold = null;
    this.touchClutch = clamp01(val);
  }

  toggleTurnSignal(side: 'left' | 'right'): void {
    this.turnSignal = this.turnSignal === side ? 'none' : side;
  }

  getCalibration(): WheelCalibration {
    return {...this.calibration};
  }

  saveCalibration(next: WheelCalibration): void {
    this.calibration = {
      ...DEFAULT_WHEEL_CALIBRATION,
      ...next,
      steerDeadzone: clamp(Number(next.steerDeadzone) || 0, 0, 0.4),
      steeringAssistStrength: clamp(Number(next.steeringAssistStrength) || 1.0, 0.25, 1.5),
      speedSensitiveSteering: Boolean(next.speedSensitiveSteering),
      controllerInputMode:
        next.controllerInputMode === 'gamepad' || next.controllerInputMode === 'wheel'
          ? next.controllerInputMode
          : 'auto',
    };
    try {
      localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(this.calibration));
    } catch {
      // ignore storage quota errors
    }
  }

  resetCalibration(): WheelCalibration {
    this.saveCalibration({...DEFAULT_WHEEL_CALIBRATION});
    return this.getCalibration();
  }

  private loadCalibration(): WheelCalibration {
    try {
      const raw = localStorage.getItem(CALIBRATION_STORAGE_KEY);
      if (raw) {
        const merged = {...DEFAULT_WHEEL_CALIBRATION, ...JSON.parse(raw)};
        return {
          ...merged,
          steerDeadzone: clamp(Number(merged.steerDeadzone) || 0.04, 0, 0.4),
          steeringAssistStrength: clamp(
            Number(merged.steeringAssistStrength) || 1.0,
            0.25,
            1.5
          ),
          speedSensitiveSteering: merged.speedSensitiveSteering !== false,
          controllerInputMode:
            merged.controllerInputMode === 'gamepad' ||
            merged.controllerInputMode === 'wheel'
              ? merged.controllerInputMode
              : 'auto',
        };
      }
    } catch {
      // ignore
    }
    return {...DEFAULT_WHEEL_CALIBRATION};
  }

  listConnectedGamepads(): ConnectedGamepadInfo[] {
    const pads = navigator.getGamepads?.() ?? [];
    const list: ConnectedGamepadInfo[] = [];
    for (const gp of pads) {
      if (!gp) continue;
      list.push({
        index: gp.index,
        id: gp.id,
        axesCount: gp.axes.length,
        buttonsCount: gp.buttons.length,
        axes: Array.from(gp.axes),
      });
    }
    return list;
  }

  private clearKeys = (): void => {
    this.downKeys.clear();
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.active) return;

    if (DRIVING_KEY_CODES.has(event.code)) {
      // Stop SimulatorUserMode from hijacking WASD/QE to walk the camera out of the car
      event.stopPropagation();
    }

    const firstPress = !this.downKeys.has(event.code);
    this.downKeys.add(event.code);
    if (!firstPress) return;

    const isClutchKeyHeld = () =>
      event.shiftKey ||
      this.downKeys.has('ShiftLeft') ||
      this.downKeys.has('ShiftRight') ||
      this.downKeys.has('KeyC');

    switch (event.code) {
      case 'KeyE':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.shiftUp();
        break;
      case 'KeyR':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.shiftDown();
        break;
      case 'Digit1':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = 1;
        break;
      case 'Digit2':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = 2;
        break;
      case 'Digit3':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = 3;
        break;
      case 'Digit4':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = 4;
        break;
      case 'Digit5':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = 5;
        break;
      case 'Digit6':
        if (this.maxForwardGear >= 6) {
          if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
          this.requestedGear = 6;
        } else {
          this.onInvalidGear?.(6, this.maxForwardGear);
        }
        break;
      case 'Digit7':
        if (this.maxForwardGear >= 7) {
          if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
          this.requestedGear = 7;
        } else {
          this.onInvalidGear?.(7, this.maxForwardGear);
        }
        break;
      case 'Digit0':
      case 'Backquote':
        this.requestedGear = 0;
        break;
      case 'KeyV':
        if (isClutchKeyHeld()) this.kbClutch = Math.max(this.kbClutch, 0.88);
        this.requestedGear = -1;
        break;
      case 'KeyI':
        this.onIgnitionToggle?.();
        break;
      case 'Space':
        event.preventDefault();
        this.toggleHandbrake();
        break;
      case 'KeyZ':
        this.toggleTurnSignal('left');
        break;
      case 'KeyX':
        this.toggleTurnSignal('right');
        break;
      case 'KeyH':
        this.onHorn?.();
        break;
      case 'KeyM':
        this.onCycleDriveMode?.();
        break;
      case 'KeyT':
        this.onToggleTcs?.();
        break;
      case 'KeyG':
        this.onToggleAutoRevMatch?.();
        break;
      case 'KeyK':
        this.onCycleHandlingPreset?.();
        break;
      case 'KeyU':
        this.precisionClutchHold = null;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyC':
        // Pressing clutch pedal clears manual slider hold so pedal acts naturally
        this.precisionClutchHold = null;
        this.kbClutch = Math.max(this.kbClutch, 0.85);
        break;
      default:
        break;
    }
  };

  private handleWheel = (event: WheelEvent): void => {
    if (!this.active) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.closest('.cc-modal') ||
        target.closest('.cc-quick-switchers') ||
        target.tagName === 'SELECT' ||
        target.tagName === 'INPUT')
    ) {
      return;
    }
    if (Math.abs(event.deltaY) < 0.5) return;
    const step = event.deltaY > 0 ? 0.045 : -0.045;
    this.nudgePrecisionClutch(step);
    if (this.precisionClutchHold !== null && this.precisionClutchHold <= 0.015) {
      this.precisionClutchHold = null;
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (DRIVING_KEY_CODES.has(event.code) && this.active) {
      event.stopPropagation();
    }
    this.downKeys.delete(event.code);
  };

  sample(dt: number, speedKmh: number, topSpeedKmh = 380): ControlInputs {
    const speedAssistEnabled = this.calibration.speedSensitiveSteering;
    const assistStrength = this.calibration.steeringAssistStrength;

    // 1. Keyboard analog smoothing with speed-sensitive sensitivity & counter-steer recovery
    const steerLeft =
      this.downKeys.has('KeyA') || this.downKeys.has('ArrowLeft');
    const steerRight =
      this.downKeys.has('KeyD') || this.downKeys.has('ArrowRight');
    const rawSteerDir = ((steerRight ? 1 : 0) - (steerLeft ? 1 : 0)) as -1 | 0 | 1;
    const kbResult = stepKeyboardSteering({
      currentSteer: this.kbSteer,
      rawSteerDir,
      dt,
      speedKmh,
      topSpeedKmh,
      enabled: speedAssistEnabled,
      assistStrength,
      sensitivity: this.steeringSensitivity,
    });
    this.kbSteer = kbResult.steer;
    if (rawSteerDir !== 0) {
      this.touchReleaseActive = false;
    }
    let activeAuthorityPct = Math.round(kbResult.profile.maxSteerScale * 100);
    let activeSource: SteeringInputSource = 'keyboard';

    const throttleHeld =
      this.downKeys.has('KeyW') || this.downKeys.has('ArrowUp');
    const brakeHeld =
      this.downKeys.has('KeyS') || this.downKeys.has('ArrowDown');
    const clutchHeld =
      this.downKeys.has('ShiftLeft') ||
      this.downKeys.has('ShiftRight') ||
      this.downKeys.has('KeyC');

    this.kbThrottle = throttleHeld
      ? clamp01(this.kbThrottle + dt * 4.5)
      : clamp01(this.kbThrottle - dt * 5.2);
    this.kbBrake = brakeHeld
      ? clamp01(this.kbBrake + dt * 4.4)
      : clamp01(this.kbBrake - dt * 5.5);

    if (this.precisionClutchHold !== null) {
      this.kbClutch = this.precisionClutchHold;
    } else if (clutchHeld) {
      this.kbClutch = clamp01(this.kbClutch + dt * 11.0);
    } else {
      // Realistic gradual clutch release through bite point (~0.5s full release, slower in bite window)
      const inBiteWindow = this.kbClutch > 0.25 && this.kbClutch < 0.72;
      const releaseSpeed = inBiteWindow ? 0.95 : 2.3;
      this.kbClutch = clamp01(this.kbClutch - dt * releaseSpeed);
    }

    // Q key slowly feathers clutch into the 52% sweet-spot bite zone!
    if (this.downKeys.has('KeyQ')) {
      const targetBite = 0.52;
      this.kbClutch += (targetBite - this.kbClutch) * Math.min(1, dt * 6);
      this.precisionClutchHold = this.kbClutch;
    }

    let steer = this.kbSteer;
    let throttle = this.kbThrottle;
    let brake = this.kbBrake;
    let clutchDepressed = this.kbClutch;

    // 2. Steering Wheel / Gamepad hardware polling with speed-sensitive center precision & lock scaling
    if (this.calibration.enabled) {
      const wheelResult = this.pollHardwareWheel();
      if (wheelResult) {
        const shaped = shapeAnalogSteering({
          rawAxis: wheelResult.steerRaw,
          deadzone: this.calibration.steerDeadzone,
          previousSteer: this.hwSteer,
          dt,
          speedKmh,
          topSpeedKmh,
          source: wheelResult.source,
          enabled: speedAssistEnabled,
          assistStrength,
          sensitivity: this.steeringSensitivity,
        });
        this.hwSteer = shaped.steer;
        if (Math.abs(wheelResult.steerRaw) > this.calibration.steerDeadzone || Math.abs(this.hwSteer) > 0.005) {
          if (rawSteerDir === 0) {
            steer = this.hwSteer;
            activeAuthorityPct = Math.round(shaped.profile.maxSteerScale * 100);
            activeSource = wheelResult.source;
            this.touchReleaseActive = false;
          }
        }
        if (wheelResult.throttle > 0.02) throttle = wheelResult.throttle;
        if (wheelResult.brake > 0.02) brake = wheelResult.brake;
        if (wheelResult.clutch > 0.02) clutchDepressed = wheelResult.clutch;
      }
    }

    // 3. WebXR controller triggers & virtual wheel override
    const xrResult = this.pollXrControllers();
    if (xrResult) {
      if (xrResult.throttle > 0.02) throttle = Math.max(throttle, xrResult.throttle);
      if (xrResult.clutch > 0.02) {
        clutchDepressed = Math.max(clutchDepressed, xrResult.clutch);
      }
      if (xrResult.brake > 0.02) brake = Math.max(brake, xrResult.brake);
    }
    if (this.xrWheelSteerOverride !== null) {
      const xrShaped = shapeAnalogSteering({
        rawAxis: this.xrWheelSteerOverride,
        deadzone: 0.01,
        previousSteer: this.xrWheelSteerOverride,
        dt,
        speedKmh,
        topSpeedKmh,
        source: 'xr',
        enabled: speedAssistEnabled,
        assistStrength,
        sensitivity: this.steeringSensitivity,
      });
      steer = xrShaped.steer;
      activeAuthorityPct = Math.round(xrShaped.profile.maxSteerScale * 100);
      activeSource = 'xr';
      this.touchReleaseActive = false;
    }

    // 4. Multi-touch driver cockpit pedals & wheel
    if (this.touchSteer !== null) {
      const touchShaped = shapeAnalogSteering({
        rawAxis: this.touchSteer,
        deadzone: 0.008,
        previousSteer: this.touchSmoothedSteer,
        dt,
        speedKmh,
        topSpeedKmh,
        source: 'touch',
        enabled: speedAssistEnabled,
        assistStrength,
        sensitivity: this.steeringSensitivity,
      });
      this.touchSmoothedSteer = touchShaped.steer;
      steer = touchShaped.steer;
      activeAuthorityPct = Math.round(touchShaped.profile.maxSteerScale * 100);
      activeSource = 'touch';
    } else if (this.touchReleaseActive && rawSteerDir === 0) {
      const decayShaped = shapeAnalogSteering({
        rawAxis: 0,
        deadzone: 0.008,
        previousSteer: this.touchSmoothedSteer,
        dt,
        speedKmh,
        topSpeedKmh,
        source: 'touch',
        enabled: speedAssistEnabled,
        assistStrength,
        sensitivity: this.steeringSensitivity,
      });
      this.touchSmoothedSteer = decayShaped.steer;
      steer = decayShaped.steer;
      activeAuthorityPct = Math.round(decayShaped.profile.maxSteerScale * 100);
      activeSource = 'touch';
      if (Math.abs(this.touchSmoothedSteer) < 0.008) {
        this.touchSmoothedSteer = 0;
        this.touchReleaseActive = false;
      }
    } else {
      this.touchReleaseActive = false;
      this.touchSmoothedSteer = steer;
    }
    if (this.touchThrottle !== null) {
      throttle = Math.max(throttle, this.touchThrottle);
    }
    if (this.touchBrake !== null) {
      brake = Math.max(brake, this.touchBrake);
    }
    if (this.touchClutch !== null) {
      clutchDepressed = Math.max(clutchDepressed, this.touchClutch);
    }

    this.lastSteerAuthorityPct = activeAuthorityPct;
    this.lastSteerSource = activeSource;

    return {
      steer,
      throttle,
      brake,
      clutchDepressed,
      handbrake: this.handbrakeActive,
      requestedGear: this.requestedGear,
      turnSignal: this.turnSignal,
    };
  }

  private pollHardwareWheel(): {
    steerRaw: number;
    source: 'controller' | 'wheel';
    throttle: number;
    brake: number;
    clutch: number;
  } | null {
    const pads = navigator.getGamepads?.();
    if (!pads) return null;

    let chosen: Gamepad | null = null;
    for (const gp of pads) {
      if (!gp) continue;
      if (this.calibration.deviceId && gp.id === this.calibration.deviceId) {
        chosen = gp;
        break;
      }
      if (!chosen) chosen = gp;
    }
    if (!chosen) return null;

    const cal = this.calibration;
    const rawSteer = clamp(chosen.axes[cal.steerAxis] ?? 0, -1, 1);
    const source = detectHardwareSteerSource(
      chosen.id,
      chosen.mapping,
      cal.controllerInputMode
    );

    const normalizePedal = (axisIdx: number, inverted: boolean): number => {
      if (axisIdx < 0 || axisIdx >= chosen!.axes.length) return 0;
      const raw = chosen!.axes[axisIdx] ?? 0;
      return clamp01(inverted ? (1 - raw) * 0.5 : (raw + 1) * 0.5);
    };

    // Standard Xbox/PS gamepad fallback if only 4 standard axes and triggers are buttons[6]/[7]
    const isStandardPad = chosen.mapping === 'standard';
    const throttle = isStandardPad
      ? chosen.buttons[7]?.value ?? 0
      : normalizePedal(cal.throttleAxis, cal.throttleInverted);
    const brake = isStandardPad
      ? chosen.buttons[6]?.value ?? 0
      : normalizePedal(cal.brakeAxis, cal.brakeInverted);
    const clutch = isStandardPad
      ? chosen.buttons[4]?.value ?? 0
      : normalizePedal(cal.clutchAxis, cal.clutchInverted);

    // Rising-edge button actions
    const justPressed = (btnIdx: number): boolean => {
      if (btnIdx < 0 || btnIdx >= chosen!.buttons.length) return false;
      const pressed = Boolean(chosen!.buttons[btnIdx]?.pressed);
      const prev = this.prevGamepadButtons[btnIdx] ?? false;
      return pressed && !prev;
    };

    if (justPressed(cal.shiftUpButton)) this.shiftUp();
    if (justPressed(cal.shiftDownButton)) this.shiftDown();
    if (justPressed(cal.ignitionButton)) this.onIgnitionToggle?.();
    if (justPressed(cal.handbrakeButton)) this.toggleHandbrake();

    this.prevGamepadButtons = chosen.buttons.map((b) => Boolean(b.pressed));
    return {steerRaw: rawSteer, source, throttle, brake, clutch};
  }

  private pollXrControllers(): {
    throttle: number;
    brake: number;
    clutch: number;
  } | null {
    try {
      const xrSession = (
        xb.core?.renderer?.xr as unknown as {
          getSession?: () => XRSession | null;
        }
      )?.getSession?.();
      if (!xrSession?.inputSources) return null;

      let throttle = 0;
      let brake = 0;
      let clutch = 0;

      for (const source of xrSession.inputSources) {
        const gp = source.gamepad;
        if (!gp) continue;
        if (source.handedness === 'left') {
          // Left trigger = analog clutch, Left squeeze/grip = foot brake
          clutch = Math.max(clutch, gp.buttons[0]?.value ?? 0);
          brake = Math.max(brake, gp.buttons[1]?.value ?? 0);
        } else if (source.handedness === 'right') {
          // Right trigger = analog throttle
          throttle = Math.max(throttle, gp.buttons[0]?.value ?? 0);
        }
      }
      return {throttle, brake, clutch};
    } catch {
      return null;
    }
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown, {capture: true});
    window.removeEventListener('keyup', this.handleKeyUp, {capture: true});
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('blur', this.clearKeys);
    document.removeEventListener('visibilitychange', this.clearKeys);
  }
}
