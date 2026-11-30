import type {CarPreset, DrivetrainState, Gear, WeatherId} from '../types';
import {DEFAULT_CAR} from '../constants';
import {
  computeEngineAcoustics,
  getCarAcousticSpec,
} from '../sim/engineAcoustics';

export interface GearChangeAudioDetails {
  fromGear: Gear;
  toGear: Gear;
  rpm: number;
  throttle: number;
  shiftQuality: DrivetrainState['lastShiftQuality'];
  revMatchBlipActive?: boolean;
  speedKmh?: number;
}

function createExhaustSaturationCurve(amount = 2.2): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    // Slight asymmetry emphasizes even-order titanium exhaust harmonics
    curve[i] = Math.tanh(x * amount + 0.08 * x * x);
  }
  return curve;
}

export interface OutsideNoiseIsolationProfile {
  hornGainScale: number;
  hornFilterHz: number;
  roadLevelScale: number;
  roadCutoffScale: number;
}

/**
 * Attenuates outside-world traffic horns and road/tire high-frequency hiss based
 * on the vehicle's laminated acoustic glass and cabin sound deadening [0..1].
 */
export function computeOutsideNoiseIsolation(
  cabinIsolation: number
): OutsideNoiseIsolationProfile {
  const iso = Math.max(0, Math.min(1, cabinIsolation));
  return {
    hornGainScale: 1 - iso * 0.76,
    hornFilterHz: 1480 - iso * 820,
    roadLevelScale: 1 - iso * 0.62,
    roadCutoffScale: 1 - iso * 0.42,
  };
}

/**
 * Procedural Hypercar, Supercar & Luxury Acoustic Synthesizer:
 * - True 4-stroke firing frequency per cylinder count (Flat-6, V6, V8, V10, V12, V16)
 * - Crankshaft firing topology: cross-plane lope vs flat-plane alternating vs odd-fire V10
 * - Dual-bank phase detune + collector 5th harmonic + 8th/4th-order overtone scream
 * - Dynamic exhaust saturation drive, dual exhaust formants & active bypass valve
 * - Live engine load, uphill strain, lugging tremor, closed-throttle overrun & free-rev
 * - Speed/ratio-tracked transmission gear whine & multi-layered gear-change transients
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private driveGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private exhaustResonance: BiquadFilterNode | null = null;
  private exhaustResonance2: BiquadFilterNode | null = null;
  private oscBankA: OscillatorNode | null = null;
  private oscBankB: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscSoprano: OscillatorNode | null = null;
  private oscOrder4: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private lopeOsc: OscillatorNode | null = null;
  private lopeSubGain: GainNode | null = null;
  private lopeBankGain: GainNode | null = null;
  private bankAMix: GainNode | null = null;
  private bankBMix: GainNode | null = null;
  private harmonicMix: GainNode | null = null;
  private sopranoMix: GainNode | null = null;
  private order4Mix: GainNode | null = null;
  private subMix: GainNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private turboAirFilter: BiquadFilterNode | null = null;
  private turboAirGain: GainNode | null = null;
  private hybridOsc: OscillatorNode | null = null;
  private hybridFilter: BiquadFilterNode | null = null;
  private hybridGain: GainNode | null = null;
  private transOsc: OscillatorNode | null = null;
  private transFilter: BiquadFilterNode | null = null;
  private transGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private biteGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private signalTimer = 0;
  private signalPhase = false;
  private prevThrottle = 0;
  private prevTurboLevel = 0;
  private prevClutchEngagement = 1;
  private prevGearState: Gear = 0;
  private popCooldown = 0;
  private bovCooldown = 0;
  private lockupCooldown = 0;
  private overrunBurbleCooldown = 0;
  private shiftDipUntil = 0;
  private shiftDipDurationSec = 0.085;
  private shiftDipPeak = 0;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.46;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Dynamic pre-saturation drive + Dual-Formant Exhaust Chain
      const driveGain = ctx.createGain();
      driveGain.gain.value = 1.1;

      const shaper = ctx.createWaveShaper();
      shaper.curve = createExhaustSaturationCurve(2.2);
      shaper.oversample = '2x';

      const exhaustResonance = ctx.createBiquadFilter();
      exhaustResonance.type = 'peaking';
      exhaustResonance.frequency.value = 920;
      exhaustResonance.Q.value = 2.6;
      exhaustResonance.gain.value = 6.5;

      const exhaustResonance2 = ctx.createBiquadFilter();
      exhaustResonance2.type = 'peaking';
      exhaustResonance2.frequency.value = 1650;
      exhaustResonance2.Q.value = 2.4;
      exhaustResonance2.gain.value = 4.0;

      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.6;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const oscBankA = ctx.createOscillator();
      oscBankA.type = 'sawtooth';
      oscBankA.frequency.value = 88;

      const oscBankB = ctx.createOscillator();
      oscBankB.type = 'sawtooth';
      oscBankB.frequency.value = 88.5;

      const oscHarmonic = ctx.createOscillator();
      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.value = 132;

      const oscSoprano = ctx.createOscillator();
      oscSoprano.type = 'triangle';
      oscSoprano.frequency.value = 176;

      const oscOrder4 = ctx.createOscillator();
      oscOrder4.type = 'triangle';
      oscOrder4.frequency.value = 264;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 44;

      const bankAMix = ctx.createGain();
      bankAMix.gain.value = 0.34;
      const bankBMix = ctx.createGain();
      bankBMix.gain.value = 0.31;
      const harmonicMix = ctx.createGain();
      harmonicMix.gain.value = 0.16;
      const sopranoMix = ctx.createGain();
      sopranoMix.gain.value = 0.2;
      const order4Mix = ctx.createGain();
      order4Mix.gain.value = 0.04;
      const subMix = ctx.createGain();
      subMix.gain.value = 0.32;

      // Crankshaft firing lope modulator (cross-plane V8/V16 rumble & odd-fire V10/90deg V6 snarl)
      const lopeOsc = ctx.createOscillator();
      lopeOsc.type = 'sine';
      lopeOsc.frequency.value = 22;
      const lopeSubGain = ctx.createGain();
      lopeSubGain.gain.value = 0;
      const lopeBankGain = ctx.createGain();
      lopeBankGain.gain.value = 0;
      lopeOsc.connect(lopeSubGain);
      lopeOsc.connect(lopeBankGain);
      lopeSubGain.connect(subMix.gain);
      lopeBankGain.connect(bankAMix.gain);

      oscBankA.connect(bankAMix);
      oscBankB.connect(bankBMix);
      oscHarmonic.connect(harmonicMix);
      oscSoprano.connect(sopranoMix);
      oscOrder4.connect(order4Mix);
      oscSub.connect(subMix);

      bankAMix.connect(driveGain);
      bankBMix.connect(driveGain);
      harmonicMix.connect(driveGain);
      sopranoMix.connect(driveGain);
      order4Mix.connect(driveGain);
      subMix.connect(driveGain);

      driveGain.connect(shaper);
      shaper.connect(exhaustResonance);
      exhaustResonance.connect(exhaustResonance2);
      exhaustResonance2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      oscBankA.start();
      oscBankB.start();
      oscHarmonic.start();
      oscSoprano.start();
      oscOrder4.start();
      oscSub.start();
      lopeOsc.start();

      this.driveGain = driveGain;
      this.engineFilter = engineFilter;
      this.exhaustResonance = exhaustResonance;
      this.exhaustResonance2 = exhaustResonance2;
      this.engineGain = engineGain;
      this.oscBankA = oscBankA;
      this.oscBankB = oscBankB;
      this.oscHarmonic = oscHarmonic;
      this.oscSoprano = oscSoprano;
      this.oscOrder4 = oscOrder4;
      this.oscSub = oscSub;
      this.lopeOsc = lopeOsc;
      this.lopeSubGain = lopeSubGain;
      this.lopeBankGain = lopeBankGain;
      this.bankAMix = bankAMix;
      this.bankBMix = bankBMix;
      this.harmonicMix = harmonicMix;
      this.sopranoMix = sopranoMix;
      this.order4Mix = order4Mix;
      this.subMix = subMix;

      // Twin-turbocharger spool whistle (active only on turbocharged models)
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 2600;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      // Hybrid e-axle inverter whine & straight-cut racing gear whine
      const hybridOsc = ctx.createOscillator();
      hybridOsc.type = 'triangle';
      hybridOsc.frequency.value = 1800;
      const hybridFilter = ctx.createBiquadFilter();
      hybridFilter.type = 'bandpass';
      hybridFilter.frequency.value = 2200;
      hybridFilter.Q.value = 2.4;
      const hybridGain = ctx.createGain();
      hybridGain.gain.value = 0;
      hybridOsc.connect(hybridFilter);
      hybridFilter.connect(hybridGain);
      hybridGain.connect(master);
      hybridOsc.start();
      this.hybridOsc = hybridOsc;
      this.hybridFilter = hybridFilter;
      this.hybridGain = hybridGain;

      // Transmission gear-mesh whine (tracks road speed, engaged gear ratio & reverse straight-cut spur)
      const transOsc = ctx.createOscillator();
      transOsc.type = 'triangle';
      transOsc.frequency.value = 520;
      const transFilter = ctx.createBiquadFilter();
      transFilter.type = 'bandpass';
      transFilter.frequency.value = 620;
      transFilter.Q.value = 3.1;
      const transGain = ctx.createGain();
      transGain.gain.value = 0;
      transOsc.connect(transFilter);
      transFilter.connect(transGain);
      transGain.connect(master);
      transOsc.start();
      this.transOsc = transOsc;
      this.transFilter = transFilter;
      this.transGain = transGain;

      // Procedural noise buffer for intake induction, turbo air rush, road/rain + overrun pops
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.8;
      }
      this.noiseBuffer = noiseBuffer;

      // Carbon-fiber airbox intake induction roar
      const intakeSrc = ctx.createBufferSource();
      intakeSrc.buffer = noiseBuffer;
      intakeSrc.loop = true;
      const intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 680;
      intakeFilter.Q.value = 1.1;
      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0;
      intakeSrc.connect(intakeFilter);
      intakeFilter.connect(intakeGain);
      intakeGain.connect(master);
      intakeSrc.start();
      this.intakeFilter = intakeFilter;
      this.intakeGain = intakeGain;

      // Pressurized turbo compressor / anti-lag air rush
      const turboAirSrc = ctx.createBufferSource();
      turboAirSrc.buffer = noiseBuffer;
      turboAirSrc.loop = true;
      const turboAirFilter = ctx.createBiquadFilter();
      turboAirFilter.type = 'bandpass';
      turboAirFilter.frequency.value = 2900;
      turboAirFilter.Q.value = 1.6;
      const turboAirGain = ctx.createGain();
      turboAirGain.gain.value = 0;
      turboAirSrc.connect(turboAirFilter);
      turboAirFilter.connect(turboAirGain);
      turboAirGain.connect(master);
      turboAirSrc.start();
      this.turboAirFilter = turboAirFilter;
      this.turboAirGain = turboAirGain;

      // Road & aero surface noise
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = noiseBuffer;
      roadSrc.loop = true;

      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 340;
      roadFilter.Q.value = 0.7;

      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;

      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(master);
      roadSrc.start();

      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // Tire lateral slip squeal / wet hydroplane hiss / gravel-snow crunch
      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuffer;
      skidSrc.loop = true;

      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1280;
      skidFilter.Q.value = 5.2;

      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;

      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();

      this.skidFilter = skidFilter;
      this.skidGain = skidGain;

      // Subtle mechanical clutch slip whisper
      const biteSrc = ctx.createBufferSource();
      biteSrc.buffer = noiseBuffer;
      biteSrc.loop = true;
      const biteFilter = ctx.createBiquadFilter();
      biteFilter.type = 'bandpass';
      biteFilter.frequency.value = 185;
      biteFilter.Q.value = 3.2;
      const biteGain = ctx.createGain();
      biteGain.gain.value = 0;
      biteSrc.connect(biteFilter);
      biteFilter.connect(biteGain);
      biteGain.connect(master);
      biteSrc.start();
      this.biteGain = biteGain;

      this.unlocked = true;
    } catch {
      // AudioContext creation failed or blocked
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.46,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(
    dt: number,
    state: DrivetrainState,
    throttle: number,
    weatherId: WeatherId,
    turnSignal: 'none' | 'left' | 'right',
    active: boolean,
    car: CarPreset = DEFAULT_CAR
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.intakeGain?.gain.setTargetAtTime(0, now, 0.05);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.05);
      this.turboAirGain?.gain.setTargetAtTime(0, now, 0.05);
      this.hybridGain?.gain.setTargetAtTime(0, now, 0.05);
      this.transGain?.gain.setTargetAtTime(0, now, 0.05);
      this.roadGain?.gain.setTargetAtTime(0, now, 0.05);
      this.skidGain?.gain.setTargetAtTime(0, now, 0.05);
      this.biteGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    if (this.popCooldown > 0) this.popCooldown -= dt;
    if (this.bovCooldown > 0) this.bovCooldown -= dt;
    if (this.lockupCooldown > 0) this.lockupCooldown -= dt;
    if (this.overrunBurbleCooldown > 0) this.overrunBurbleCooldown -= dt;

    const spec = getCarAcousticSpec(car.id);
    const shiftDipRemaining = Math.max(0, this.shiftDipUntil - now);
    const shiftDipAmount =
      shiftDipRemaining > 0
        ? this.shiftDipPeak * (shiftDipRemaining / Math.max(0.02, this.shiftDipDurationSec))
        : 0;

    if (state.engineRunning && state.rpm > 100) {
      const p = computeEngineAcoustics(car, state.rpm, throttle, now, {
        driveMode: state.driveMode,
        boostBar: state.boostBar,
        hybridPowerKw: state.hybridPowerKw,
        gear: state.gear,
        clutchEngagement: state.clutchEngagement,
        wheelTorqueNm: state.wheelTorqueNm,
        roadGradeRad: state.roadGradeRad,
        speedKmh: state.speedKmh,
        isLugging: state.isLugging,
        revMatchBlipActive: state.revMatchBlipActive,
        shiftDipAmount,
      });

      this.oscBankA?.frequency.setTargetAtTime(p.firingHz, now, 0.016);
      this.oscBankB?.frequency.setTargetAtTime(p.firingHz * p.bankDetune, now, 0.016);
      this.oscHarmonic?.frequency.setTargetAtTime(
        p.firingHz * p.harmonicRatio,
        now,
        0.016
      );
      this.oscSoprano?.frequency.setTargetAtTime(
        p.firingHz * p.overtoneRatio,
        now,
        0.016
      );
      this.oscOrder4?.frequency.setTargetAtTime(
        p.firingHz * p.order4Ratio,
        now,
        0.016
      );
      this.oscSub?.frequency.setTargetAtTime(p.firingHz * p.subRatio, now, 0.016);
      this.lopeOsc?.frequency.setTargetAtTime(p.lopeHz, now, 0.02);

      this.bankAMix?.gain.setTargetAtTime(p.bankAGain, now, 0.03);
      this.bankBMix?.gain.setTargetAtTime(p.bankBGain, now, 0.03);
      this.subMix?.gain.setTargetAtTime(p.subGain, now, 0.03);
      this.harmonicMix?.gain.setTargetAtTime(p.harmonicGain, now, 0.03);
      this.sopranoMix?.gain.setTargetAtTime(p.overtoneGain, now, 0.03);
      this.order4Mix?.gain.setTargetAtTime(p.order4Gain, now, 0.03);

      // Crankshaft pulse modulation (cross-plane rumble / odd-fire snarl / low-RPM lugging)
      this.lopeSubGain?.gain.setTargetAtTime(p.subGain * p.lopeDepth, now, 0.03);
      this.lopeBankGain?.gain.setTargetAtTime(
        p.bankAGain * p.lopeDepth * 0.42,
        now,
        0.03
      );

      this.driveGain?.gain.setTargetAtTime(p.exhaustDrive, now, 0.03);
      this.engineFilter.frequency.setTargetAtTime(p.filterCutoffHz, now, 0.025);
      this.engineFilter.Q.setTargetAtTime(p.filterQ, now, 0.04);
      this.exhaustResonance?.frequency.setTargetAtTime(p.exhaustPeakHz, now, 0.03);
      this.exhaustResonance?.Q.setTargetAtTime(p.exhaustPeakQ, now, 0.04);
      this.exhaustResonance?.gain.setTargetAtTime(p.exhaustPeakGainDb, now, 0.04);
      this.exhaustResonance2?.frequency.setTargetAtTime(p.secondaryPeakHz, now, 0.03);
      this.exhaustResonance2?.Q.setTargetAtTime(p.secondaryPeakQ, now, 0.04);
      this.exhaustResonance2?.gain.setTargetAtTime(p.secondaryPeakGainDb, now, 0.04);
      this.engineGain.gain.setTargetAtTime(p.masterEngineGain, now, 0.016);

      // Intake induction roar
      this.intakeFilter?.frequency.setTargetAtTime(p.intakeCutoffHz, now, 0.03);
      this.intakeGain?.gain.setTargetAtTime(p.intakeGain, now, 0.03);

      // Hybrid e-axle inverter / straight-cut racing whine
      if (this.hybridOsc && this.hybridFilter && this.hybridGain) {
        if (p.hybridWhineGain > 0.001) {
          this.hybridOsc.frequency.setTargetAtTime(p.hybridWhineHz, now, 0.03);
          this.hybridFilter.frequency.setTargetAtTime(
            Math.min(7200, p.hybridWhineHz * 1.15),
            now,
            0.04
          );
          this.hybridGain.gain.setTargetAtTime(p.hybridWhineGain, now, 0.04);
        } else {
          this.hybridGain.gain.setTargetAtTime(0, now, 0.05);
        }
      }

      // Transmission gear-mesh whine (tracks road speed, engaged ratio, reverse whine, and load)
      if (this.transOsc && this.transFilter && this.transGain) {
        if (p.transmissionWhineGain > 0.0005) {
          this.transOsc.frequency.setTargetAtTime(p.transmissionWhineHz, now, 0.035);
          this.transFilter.frequency.setTargetAtTime(
            Math.min(5400, p.transmissionWhineHz * 1.08),
            now,
            0.04
          );
          this.transGain.gain.setTargetAtTime(p.transmissionWhineGain, now, 0.045);
        } else {
          this.transGain.gain.setTargetAtTime(0, now, 0.05);
        }
      }

      // Twin-turbocharger spool whistle, pressurized air rush & blow-off valve flutter
      if (this.turboOsc && this.turboGain) {
        if (p.isTurbocharged && p.turboSpoolLevel > 0.02) {
          this.turboOsc.frequency.setTargetAtTime(p.turboWhistleHz, now, 0.05);
          this.turboGain.gain.setTargetAtTime(
            p.turboSpoolLevel * 0.022 * (1 - p.cabinIsolation * 0.5),
            now,
            0.06
          );
        } else {
          this.turboGain.gain.setTargetAtTime(0, now, 0.05);
        }
      }
      if (this.turboAirFilter && this.turboAirGain) {
        if (p.isTurbocharged && p.turboAirGain > 0.001) {
          this.turboAirFilter.frequency.setTargetAtTime(
            2400 + p.turboSpoolLevel * 1800,
            now,
            0.05
          );
          this.turboAirGain.gain.setTargetAtTime(p.turboAirGain, now, 0.05);
        } else {
          this.turboAirGain.gain.setTargetAtTime(0, now, 0.05);
        }
      }

      if (
        p.isTurbocharged &&
        p.bovIntensity > 0.15 &&
        this.prevThrottle > 0.4 &&
        throttle < 0.1 &&
        this.prevTurboLevel > 0.35 &&
        this.bovCooldown <= 0
      ) {
        this.bovCooldown = 0.55;
        this.playTurboBlowOff(car);
      }
      this.prevTurboLevel = p.turboSpoolLevel;

      // Overrun exhaust crackle/pops on sharp throttle lift OR sustained high-RPM engine-braking decel
      if (
        p.overrunPopCount > 0 &&
        p.overrunPopIntensity > 0.05 &&
        this.prevThrottle > 0.32 &&
        throttle < 0.08 &&
        state.rpm > car.optimalRpmLow * 1.4 &&
        this.popCooldown <= 0
      ) {
        this.popCooldown = 0.45;
        this.overrunBurbleCooldown = 0.72;
        this.playExhaustOverrunPops(car, 1.0);
      } else if (
        p.overrunPopCount > 0 &&
        p.overrunPopIntensity > 0.25 &&
        p.overrunLoad > 0.45 &&
        this.overrunBurbleCooldown <= 0 &&
        this.popCooldown <= 0
      ) {
        this.overrunBurbleCooldown = 0.78;
        this.playExhaustOverrunPops(car, 0.52 * p.overrunLoad);
      }

      // Clutch lockup driveline bite thump when smoothly releasing into full gear engagement
      if (
        state.gear !== 0 &&
        this.prevGearState === state.gear &&
        this.prevClutchEngagement < 0.55 &&
        state.clutchEngagement >= 0.84 &&
        (state.clutchSlipRpm > 280 || throttle > 0.25) &&
        this.lockupCooldown <= 0
      ) {
        this.lockupCooldown = 0.35;
        this.playDrivelineLockupThump(car, Math.max(0.3, p.engineLoad));
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      this.intakeGain?.gain.setTargetAtTime(0, now, 0.04);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.04);
      this.turboAirGain?.gain.setTargetAtTime(0, now, 0.04);
      this.hybridGain?.gain.setTargetAtTime(0, now, 0.04);
      this.transGain?.gain.setTargetAtTime(0, now, 0.04);
      this.prevTurboLevel = 0;
    }
    this.prevThrottle = throttle;
    this.prevClutchEngagement = state.clutchEngagement;
    this.prevGearState = state.gear;

    // Road / weather tire & high-speed aero rush noise (attenuated by acoustic luxury glass)
    if (this.roadGain && this.roadFilter) {
      const speedNorm = Math.min(1, state.speedKmh / Math.max(280, car.topSpeedKmh * 0.9));
      const rainBase = weatherId === 'rain' ? 0.055 : 0;
      const weatherMul =
        weatherId === 'rain' ? 1.55 : weatherId === 'snow' ? 1.3 : 1.0;
      const outsideIso = computeOutsideNoiseIsolation(spec.cabinIsolation);
      const roadLevel =
        (rainBase + Math.pow(speedNorm, 0.8) * 0.18 * weatherMul) * outsideIso.roadLevelScale;
      const baseRoadFreq =
        weatherId === 'rain'
          ? 780 + speedNorm * 950
          : weatherId === 'snow'
            ? 240 + speedNorm * 320
            : 320 + speedNorm * 680;
      const roadFreq = Math.max(120, baseRoadFreq * outsideIso.roadCutoffScale);
      this.roadFilter.frequency.setTargetAtTime(roadFreq, now, 0.08);
      this.roadGain.gain.setTargetAtTime(roadLevel, now, 0.08);
    }

    // Tire slip squeal / wet spray / gravel crunch
    if (this.skidGain && this.skidFilter) {
      const outsideIso = computeOutsideNoiseIsolation(spec.cabinIsolation);
      const slipDeg = state.slipAngleDeg ?? 0;
      const surface = state.surfaceType ?? 'asphalt';
      const slipFromAngle = Math.max(0, Math.min(1, (slipDeg - 4.2) / 22));
      const longitudinalSlip = state.absActive ? 0.55 : state.tractionSlip ? 0.48 : 0;
      const driftBoost = state.isDrifting ? 0.25 : 0;
      const speedGate = Math.min(1, Math.max(0, state.speedKmh / 18));
      const slipIntensity = Math.min(1, Math.max(slipFromAngle, longitudinalSlip) + driftBoost) * speedGate;

      const isWet = surface === 'wet' || weatherId === 'rain';
      const isLoose = surface === 'shoulder' || surface === 'snow' || weatherId === 'snow';
      const targetFreq = isLoose
        ? 440 + slipIntensity * 260
        : isWet
          ? 2100 + slipIntensity * 950
          : 1180 + slipIntensity * 380;
      const targetQ = isLoose ? 1.4 : isWet ? 1.2 : 6.4;
      const targetGain =
        slipIntensity > 0.04
          ? slipIntensity * (isWet ? 0.095 : isLoose ? 0.11 : 0.085) * outsideIso.roadLevelScale
          : 0;

      this.skidFilter.frequency.setTargetAtTime(targetFreq, now, 0.045);
      this.skidFilter.Q.setTargetAtTime(targetQ, now, 0.05);
      this.skidGain.gain.setTargetAtTime(targetGain, now, 0.04);
    }

    // Clutch slip friction whisper
    if (this.biteGain) {
      const biteVol = state.inBiteZone ? state.biteHapticStrength * 0.07 : 0;
      this.biteGain.gain.setTargetAtTime(biteVol, now, 0.04);
    }

    // Turn signal relay click
    if (turnSignal !== 'none') {
      this.signalTimer += dt;
      if (this.signalTimer >= 0.42) {
        this.signalTimer = 0;
        this.signalPhase = !this.signalPhase;
        this.playRelayTick(this.signalPhase);
      }
    } else {
      this.signalTimer = 0.42;
    }
  }

  private playTurboBlowOff(car: CarPreset = DEFAULT_CAR): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const spec = getCarAcousticSpec(car.id);
    const baseHz = Math.max(1800, spec.bovPitchHz);
    const intensity = Math.max(0.1, spec.bovIntensity);

    // Rapid twin-turbo flutter chirps on throttle lift
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.max(900, baseHz - i * 400), t);
      filter.Q.value = 5.5;
      const g = this.ctx.createGain();
      const peak = Math.max(0.015, (0.072 - i * 0.018) * intensity);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.055);
    }
  }

  private playExhaustOverrunPops(car: CarPreset = DEFAULT_CAR, intensityScale = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const spec = getCarAcousticSpec(car.id);
    if (spec.overrunPopCount <= 0 || spec.overrunPopIntensity <= 0) return;

    const count =
      intensityScale < 0.7 ? Math.max(1, Math.ceil(spec.overrunPopCount * 0.5)) : spec.overrunPopCount;
    for (let i = 0; i < count; i++) {
      const t = now + 0.02 + i * 0.08 + Math.random() * 0.026;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = spec.overrunPopPitchHz + Math.random() * 440;
      filter.Q.value = 1.9;
      const g = this.ctx.createGain();
      const peak = Math.max(
        0.015,
        (0.14 - i * 0.024) * spec.overrunPopIntensity * intensityScale
      );
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.075);
    }
  }

  playStarterCrank(car: CarPreset = DEFAULT_CAR): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const spec = getCarAcousticSpec(car.id);
    const stepMs = 0.068;
    const barkPresence = 1 - spec.cabinIsolation * 0.45;

    for (let i = 0; i < spec.crankPulses; i++) {
      const t = now + i * stepMs;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(spec.crankBaseHz + i * 24, t);
      osc.frequency.exponentialRampToValueAtTime(spec.crankBaseHz * 1.42, t + 0.055);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.105 * barkPresence, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.062);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.066);
    }

    // Car-accurate ignition flare decaying to true idle firing Hz
    const flareStart = now + spec.crankPulses * stepMs;
    const idleFiringHz = Math.max(36, (car.idleRpm / 60) * (spec.cylinders / 2));
    const barkOsc = this.ctx.createOscillator();
    const barkFilter = this.ctx.createBiquadFilter();
    const barkGain = this.ctx.createGain();
    barkOsc.type = 'sawtooth';
    barkOsc.frequency.setValueAtTime(idleFiringHz * 2.25, flareStart);
    barkOsc.frequency.exponentialRampToValueAtTime(idleFiringHz, flareStart + 0.34);
    barkFilter.type = 'lowpass';
    barkFilter.frequency.setValueAtTime(
      Math.max(420, 1950 * barkPresence),
      flareStart
    );
    barkFilter.frequency.exponentialRampToValueAtTime(400, flareStart + 0.34);
    barkGain.gain.setValueAtTime(0.001, flareStart);
    barkGain.gain.linearRampToValueAtTime(0.24 * barkPresence, flareStart + 0.03);
    barkGain.gain.exponentialRampToValueAtTime(0.001, flareStart + 0.36);
    barkOsc.connect(barkFilter);
    barkFilter.connect(barkGain);
    barkGain.connect(this.masterGain);
    barkOsc.start(flareStart);
    barkOsc.stop(flareStart + 0.38);
  }

  playEngineStop(car: CarPreset = DEFAULT_CAR): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const spec = getCarAcousticSpec(car.id);
    const isolation = 1 - spec.cabinIsolation * 0.45;

    // Ignition relay click
    const click = this.ctx.createOscillator();
    const clickG = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1650, now);
    click.frequency.exponentialRampToValueAtTime(520, now + 0.018);
    clickG.gain.setValueAtTime(0.065, now);
    clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    click.connect(clickG);
    clickG.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.026);

    // Compression shutoff shudder decaying to 0 RPM
    const shut = this.ctx.createOscillator();
    const shutFilter = this.ctx.createBiquadFilter();
    const shutG = this.ctx.createGain();
    shut.type = 'sawtooth';
    shut.frequency.setValueAtTime(Math.max(42, spec.crankBaseHz * 0.95), now + 0.015);
    shut.frequency.exponentialRampToValueAtTime(18, now + 0.24);
    shutFilter.type = 'lowpass';
    shutFilter.frequency.setValueAtTime(420 * isolation, now + 0.015);
    shutG.gain.setValueAtTime(0.001, now + 0.015);
    shutG.gain.linearRampToValueAtTime(0.11 * isolation, now + 0.032);
    shutG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    shut.connect(shutFilter);
    shutFilter.connect(shutG);
    shutG.connect(this.masterGain);
    shut.start(now + 0.015);
    shut.stop(now + 0.27);
  }

  playGearChange(car: CarPreset = DEFAULT_CAR, details: GearChangeAudioDetails): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const spec = getCarAcousticSpec(car.id);
    const isGatedMetal = spec.gatedShifter;
    const rpmNorm = Math.max(
      0,
      Math.min(1, (details.rpm - car.idleRpm) / Math.max(1000, car.redlineRpm - car.idleRpm))
    );
    const rpmScale = 1 + rpmNorm * 0.45;
    const isolationScale = 1 - spec.cabinIsolation * 0.42;
    const isToNeutral = details.toGear === 0;
    const isToReverse = details.toGear === -1;
    const isUpshift = details.toGear > details.fromGear && details.fromGear >= 1;
    const isDownshift = details.toGear < details.fromGear && details.toGear >= 1;

    // 1. Mechanical gate / linkage throw + reverse lockout collar detent
    const throwWeight = isToNeutral ? 0.65 : isToReverse ? 1.15 : 1.0;
    const low = this.ctx.createOscillator();
    const lowG = this.ctx.createGain();
    low.type = 'triangle';
    low.frequency.setValueAtTime(
      (isGatedMetal ? 215 : 175) * (0.95 + rpmNorm * 0.15) * (isToReverse ? 0.85 : 1),
      now
    );
    low.frequency.exponentialRampToValueAtTime(isToReverse ? 54 : 68, now + 0.048);
    lowG.gain.setValueAtTime(Math.min(0.28, 0.15 * rpmScale * throwWeight), now);
    lowG.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    low.connect(lowG);
    lowG.connect(this.masterGain);
    low.start(now);
    low.stop(now + 0.062);

    const clack = this.ctx.createOscillator();
    const clackG = this.ctx.createGain();
    clack.type = 'sine';
    const clackStartHz =
      (isGatedMetal ? 2050 : 1480) *
      (1 + rpmNorm * 0.12) *
      (isToNeutral ? 1.14 : isToReverse ? 0.88 : 1);
    clack.frequency.setValueAtTime(clackStartHz, now + 0.012);
    clack.frequency.exponentialRampToValueAtTime(
      isGatedMetal ? 1020 : 720,
      now + 0.042
    );
    clackG.gain.setValueAtTime(
      Math.min(0.18, (isGatedMetal ? 0.1 : 0.065) * rpmScale * throwWeight),
      now + 0.012
    );
    clackG.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    clack.connect(clackG);
    clackG.connect(this.masterGain);
    clack.start(now + 0.012);
    clack.stop(now + 0.052);

    if (isToReverse) {
      // Spring-loaded reverse lockout collar snap before spur engagement
      const collar = this.ctx.createOscillator();
      const collarG = this.ctx.createGain();
      collar.type = 'sine';
      collar.frequency.setValueAtTime(2480, now);
      collar.frequency.exponentialRampToValueAtTime(1420, now + 0.018);
      collarG.gain.setValueAtTime(0.075, now);
      collarG.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      collar.connect(collarG);
      collarG.connect(this.masterGain);
      collar.start(now);
      collar.stop(now + 0.025);
    }

    // 2. Upshift ignition-cut torque dip + exhaust upshift bark/snap
    if (isUpshift && details.throttle > 0.25 && details.rpm > car.idleRpm * 1.3) {
      this.shiftDipDurationSec = 0.085;
      this.shiftDipUntil = now + this.shiftDipDurationSec;
      this.shiftDipPeak = Math.min(0.85, 0.38 + details.throttle * 0.45);

      if (this.noiseBuffer) {
        const snapSrc = this.ctx.createBufferSource();
        snapSrc.buffer = this.noiseBuffer;
        const snapFilter = this.ctx.createBiquadFilter();
        snapFilter.type = 'bandpass';
        snapFilter.frequency.setValueAtTime(
          Math.min(1800, 320 + rpmNorm * 820),
          now + 0.015
        );
        snapFilter.Q.value = 1.6;
        const snapGain = this.ctx.createGain();
        const snapVol = Math.min(
          0.19,
          (0.075 + rpmNorm * 0.085) * details.throttle * isolationScale
        );
        snapGain.gain.setValueAtTime(0.001, now + 0.015);
        snapGain.gain.linearRampToValueAtTime(snapVol, now + 0.024);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        snapSrc.connect(snapFilter);
        snapFilter.connect(snapGain);
        snapGain.connect(this.masterGain);
        snapSrc.start(now + 0.015);
        snapSrc.stop(now + 0.105);
      }

      if (spec.isTurbocharged && spec.bovIntensity > 0.15 && this.prevTurboLevel > 0.35) {
        this.bovCooldown = 0.35;
        this.playTurboBlowOff(car);
      }
    }

    // 3. Downshift rev-match throttle blip flare OR rough-shift driveline shock
    if (isDownshift && details.rpm > car.idleRpm * 1.1) {
      if (details.revMatchBlipActive || details.shiftQuality === 'perfect') {
        const firingHz = Math.max(45, (details.rpm / 60) * (spec.cylinders / 2));
        const blipOsc = this.ctx.createOscillator();
        const blipFilter = this.ctx.createBiquadFilter();
        const blipG = this.ctx.createGain();
        blipOsc.type = 'sawtooth';
        blipOsc.frequency.setValueAtTime(firingHz * 0.85, now + 0.01);
        blipOsc.frequency.exponentialRampToValueAtTime(firingHz * 1.24, now + 0.055);
        blipOsc.frequency.exponentialRampToValueAtTime(firingHz * 1.02, now + 0.13);
        blipFilter.type = 'lowpass';
        blipFilter.frequency.setValueAtTime(1600 * isolationScale, now + 0.01);
        blipG.gain.setValueAtTime(0.001, now + 0.01);
        blipG.gain.linearRampToValueAtTime(0.11 * isolationScale, now + 0.038);
        blipG.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        blipOsc.connect(blipFilter);
        blipFilter.connect(blipG);
        blipG.connect(this.masterGain);
        blipOsc.start(now + 0.01);
        blipOsc.stop(now + 0.15);
      } else if (details.shiftQuality === 'rough') {
        this.playDrivelineLockupThump(car, 0.9);
      }
    }
  }

  private playDrivelineLockupThump(car: CarPreset, strength: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const isolation = 1 - getCarAcousticSpec(car.id).cabinIsolation * 0.45;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    g.gain.setValueAtTime(Math.min(0.18, 0.12 * strength * isolation), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playShiftClick(car: CarPreset = DEFAULT_CAR, rpmIntensity = 0): void {
    const clamped = Math.max(0, Math.min(1, rpmIntensity));
    this.playGearChange(car, {
      fromGear: 1,
      toGear: 2,
      rpm: car.idleRpm + clamped * (car.redlineRpm - car.idleRpm),
      throttle: 0,
      shiftQuality: 'good',
    });
  }

  playGearGrind(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    mod.type = 'square';
    mod.frequency.setValueAtTime(42, now);
    modGain.gain.value = 65;

    mod.connect(modGain);
    modGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.25);
    mod.stop(now + 0.25);
  }

  playStall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.28);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [440, 554.37]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  playTrafficHorn(
    options: {
      distanceM?: number;
      pan?: number;
      pitchFactor?: number;
      cadence?: 'tap' | 'double' | 'blast';
      cabinIsolation?: number;
    } = {}
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const distanceM = Math.max(3, options.distanceM ?? 14);
    if (distanceM > 65) return;

    const pitchFactor = Math.max(0.75, Math.min(1.25, options.pitchFactor ?? 1.0));
    const cadence = options.cadence ?? 'tap';
    const pan = Math.max(-0.85, Math.min(0.85, options.pan ?? 0));
    const outsideIso = computeOutsideNoiseIsolation(options.cabinIsolation ?? 0.2);

    // Realistic inverse-distance attenuation + acoustic glazing attenuation for outside traffic horns
    const atten = Math.max(0.18, Math.min(1.0, 14 / (distanceM + 6)));
    const peakGain = (cadence === 'blast' ? 0.072 : 0.056) * atten * outsideIso.hornGainScale;

    const pulses: Array<{offset: number; dur: number}> =
      cadence === 'double'
        ? [
            {offset: 0, dur: 0.13},
            {offset: 0.2, dur: 0.19},
          ]
        : cadence === 'blast'
          ? [{offset: 0, dur: 0.36}]
          : [{offset: 0, dur: 0.17}];

    const now = this.ctx.currentTime;
    const dest: AudioNode =
      typeof this.ctx.createStereoPanner === 'function'
        ? (() => {
            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(pan, now);
            panner.connect(this.masterGain!);
            return panner;
          })()
        : this.masterGain;

    for (const pulse of pulses) {
      const t0 = now + pulse.offset;
      const t1 = t0 + pulse.dur;
      for (const baseFreq of [392, 493.88]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq * pitchFactor, t0);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1180 * pitchFactor, t0);
        filter.Q.value = 1.35;
        const isoFilter = this.ctx.createBiquadFilter();
        isoFilter.type = 'lowpass';
        isoFilter.frequency.setValueAtTime(outsideIso.hornFilterHz * pitchFactor, t0);
        isoFilter.Q.value = 0.7;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peakGain, t0 + 0.018);
        g.gain.setValueAtTime(peakGain * 0.9, Math.max(t0 + 0.03, t1 - 0.035));
        g.gain.exponentialRampToValueAtTime(0.0008, t1);
        osc.connect(filter);
        filter.connect(isoFilter);
        isoFilter.connect(g);
        g.connect(dest);
        osc.start(t0);
        osc.stop(t1 + 0.015);
      }
    }
  }

  private playRelayTick(high: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = high ? 1200 : 860;
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playRaceCelebrationFanfare(winnerIsPlayer: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = winnerIsPlayer
      ? [
          {freq: 523.25, offset: 0, dur: 0.16},
          {freq: 659.25, offset: 0.13, dur: 0.16},
          {freq: 783.99, offset: 0.26, dur: 0.18},
          {freq: 1046.5, offset: 0.41, dur: 0.55},
        ]
      : [
          {freq: 440.0, offset: 0, dur: 0.16},
          {freq: 554.37, offset: 0.14, dur: 0.18},
          {freq: 659.25, offset: 0.29, dur: 0.44},
        ];

    for (const note of notes) {
      const t0 = now + note.offset;
      const t1 = t0 + note.dur;
      for (const [detune, gainMul] of [
        [0, 0.11],
        [7, 0.06],
      ] as const) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.freq, t0);
        osc.detune.setValueAtTime(detune, t0);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3200, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(gainMul, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0008, t1);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t1 + 0.02);
      }
    }
  }

  dispose(): void {
    try {
      this.oscBankA?.stop();
      this.oscBankB?.stop();
      this.oscHarmonic?.stop();
      this.oscSoprano?.stop();
      this.oscOrder4?.stop();
      this.oscSub?.stop();
      this.lopeOsc?.stop();
      this.turboOsc?.stop();
      this.hybridOsc?.stop();
      this.transOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
