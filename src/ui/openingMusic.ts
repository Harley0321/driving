export const MUSIC_STORAGE_KEY = 'clutchcraft.musicEnabled';

export interface OpeningMusicOptions {
  enabled?: boolean;
  onStateChange?: () => void;
}

interface ChordBar {
  bassHz: readonly [number, number];
  padHz: readonly [number, number, number, number];
  arpHz: readonly number[];
}

// Upbeat A-minor motorsport synthwave progression (Am -> Fmaj7 -> C -> G6)
const PROGRESSION: readonly ChordBar[] = [
  {
    bassHz: [55.0, 110.0],
    padHz: [110.0, 220.0, 261.63, 329.63],
    arpHz: [220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63],
  },
  {
    bassHz: [43.65, 87.31],
    padHz: [87.31, 174.61, 220.0, 329.63],
    arpHz: [174.61, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0],
  },
  {
    bassHz: [65.41, 130.81],
    padHz: [130.81, 196.0, 261.63, 329.63],
    arpHz: [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63],
  },
  {
    bassHz: [49.0, 98.0],
    padHz: [98.0, 196.0, 246.94, 329.63],
    arpHz: [196.0, 246.94, 293.66, 392.0, 493.88, 392.0, 293.66, 246.94],
  },
];

const ARP_STEPS = new Set([0, 2, 3, 5, 6, 8, 10, 11, 13, 14]);
const STEP_SEC = 60 / 118 / 4; // 118 BPM, 16th-note pulse (~127 ms)

export function readStoredMusicEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(MUSIC_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function persistMusicEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MUSIC_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export class OpeningMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled: boolean;
  private voiceDucked = false;
  private fadingOut = false;
  private disposed = false;

  private schedulerTimer: number | null = null;
  private closeTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private introPlayed = false;

  private unlockBound = false;
  private readonly onStateChange?: () => void;

  constructor(options: OpeningMusicOptions = {}) {
    this.enabled =
      typeof options.enabled === 'boolean' ? options.enabled : readStoredMusicEnabled();
    this.onStateChange = options.onStateChange;
  }

  start(): void {
    if (this.disposed || this.fadingOut) return;
    if (!this.enabled) {
      this.onStateChange?.();
      return;
    }
    this.ensureContext();
    if (!this.ctx) {
      this.onStateChange?.();
      return;
    }
    if (this.ctx.state === 'suspended') {
      this.bindGestureUnlock();
      void this.ctx.resume?.().catch(() => {});
    }
    if (this.schedulerTimer === null) {
      this.nextStepTime = this.ctx.currentTime + 0.03;
      this.startScheduler();
    }
    if (this.ctx.state === 'running' && !this.introPlayed) {
      this.triggerIntroShimmer(this.ctx.currentTime);
    }
    this.updateMasterGain();
    this.onStateChange?.();
  }

  unlockFromGesture(): boolean {
    if (this.disposed || this.fadingOut) return false;
    if (!this.enabled) return false;
    this.ensureContext();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume?.().catch(() => {});
    }
    if (this.schedulerTimer === null) {
      this.nextStepTime = this.ctx.currentTime + 0.02;
      this.startScheduler();
    }
    if (!this.introPlayed) {
      this.triggerIntroShimmer(this.ctx.currentTime);
    }
    this.updateMasterGain();
    this.onStateChange?.();
    return true;
  }

  setEnabled(enabled: boolean, fromUserGesture = false): void {
    this.enabled = enabled;
    persistMusicEnabled(enabled);
    if (enabled && !this.disposed && !this.fadingOut) {
      if (fromUserGesture) {
        this.unlockFromGesture();
      } else {
        this.start();
      }
    } else {
      this.updateMasterGain();
      this.onStateChange?.();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isPlaying(): boolean {
    return Boolean(
      this.enabled &&
        !this.disposed &&
        !this.fadingOut &&
        this.ctx &&
        this.ctx.state === 'running'
    );
  }

  needsUnlock(): boolean {
    if (!this.enabled || this.disposed || this.fadingOut) return false;
    if (!this.ctx) return false;
    return this.ctx.state === 'suspended';
  }

  setVoiceDucking(ducked: boolean): void {
    if (this.voiceDucked === ducked) return;
    this.voiceDucked = ducked;
    this.updateMasterGain();
  }

  fadeOutAndStop(fadeMs = 440): void {
    if (this.disposed || this.fadingOut) return;
    this.fadingOut = true;
    this.unbindGestureUnlock();
    this.stopScheduler();

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const tau = Math.max(0.04, fadeMs / 3200);
      try {
        this.masterGain.gain.setTargetAtTime(0, now, tau);
      } catch {
        // Ignore AudioParam state errors
      }
      if (typeof window !== 'undefined') {
        this.closeTimer = window.setTimeout(() => {
          this.closeTimer = null;
          this.dispose();
        }, Math.max(100, fadeMs + 80));
        return;
      }
    }
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unbindGestureUnlock();
    this.stopScheduler();
    if (this.closeTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    const ctx = this.ctx;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    if (ctx && typeof ctx.close === 'function') {
      void ctx.close().catch(() => {});
    }
  }

  private ensureContext(): void {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({latencyHint: 'interactive'});
      } catch {
        ctx = new AudioCtx();
      }
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 12;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.16;

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.compressor = compressor;
      this.noiseBuffer = this.buildNoiseBuffer(ctx);

      ctx.addEventListener?.('statechange', () => {
        if (this.disposed) return;
        if (ctx.state === 'running') {
          this.unbindGestureUnlock();
          if (this.enabled && !this.fadingOut && !this.introPlayed) {
            this.triggerIntroShimmer(ctx.currentTime);
          }
          if (this.nextStepTime < ctx.currentTime) {
            this.nextStepTime = ctx.currentTime + 0.02;
          }
        }
        this.updateMasterGain();
        this.onStateChange?.();
      });
    } catch {
      this.ctx = null;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (typeof ctx.createBuffer !== 'function') return null;
    const length = Math.max(256, Math.round(ctx.sampleRate * 0.25));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let s = 1337;
    for (let i = 0; i < length; i++) {
      s = (s * 16807) % 2147483647;
      data[i] = (s / 1073741823.5) - 1;
    }
    return buf;
  }

  private updateMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target =
      this.fadingOut || !this.enabled
        ? 0
        : this.voiceDucked
          ? 0.115
          : 0.26;
    try {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.09);
    } catch {
      // Ignore parameter automation errors
    }
  }

  private startScheduler(): void {
    if (typeof window === 'undefined' || this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 65);
    this.scheduleAhead();
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleAhead(): void {
    if (this.disposed || this.fadingOut || !this.enabled || !this.ctx || !this.compressor) {
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (this.nextStepTime < now - 0.15) {
      this.nextStepTime = now + 0.02;
    }
    while (this.nextStepTime < now + 0.18) {
      this.scheduleStep(this.currentStep, this.nextStepTime);
      this.nextStepTime += STEP_SEC;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  private triggerIntroShimmer(atTime: number): void {
    if (!this.ctx || !this.compressor || this.introPlayed) return;
    this.introPlayed = true;

    const chord = [220.0, 329.63, 440.0, 659.25];
    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(chord[i] * 0.96, atTime);
      osc.frequency.exponentialRampToValueAtTime(chord[i], atTime + 0.22);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, atTime);
      filter.frequency.exponentialRampToValueAtTime(2400, atTime + 0.32);

      const start = atTime + i * 0.035;
      g.gain.setValueAtTime(0.0005, start);
      g.gain.linearRampToValueAtTime(0.085, start + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.72);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(start);
      osc.stop(start + 0.75);
    }
  }

  private scheduleStep(stepIndex: number, t: number): void {
    if (!this.ctx || !this.compressor) return;
    const barIdx = Math.floor(stepIndex / 16) % PROGRESSION.length;
    const stepInBar = stepIndex % 16;
    const bar = PROGRESSION[barIdx];

    // 1. Lush sustained synth pad chord on downbeat of each bar
    if (stepInBar === 0) {
      const padDur = STEP_SEC * 15.6;
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(760, t);
      padFilter.frequency.linearRampToValueAtTime(1180, t + padDur * 0.5);
      padFilter.frequency.linearRampToValueAtTime(680, t + padDur);
      padFilter.connect(this.compressor);

      for (let i = 0; i < bar.padHz.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(bar.padHz[i], t);
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.08 : 0.045, t + 0.16);
        g.gain.setValueAtTime(i === 0 ? 0.075 : 0.04, t + padDur - 0.18);
        g.gain.exponentialRampToValueAtTime(0.0005, t + padDur);
        osc.connect(g);
        g.connect(padFilter);
        osc.start(t);
        osc.stop(t + padDur + 0.02);
      }
    }

    // 2. Driving 8th-note synthwave bassline (root / octave bounce)
    if (stepInBar % 2 === 0) {
      const isOctave = stepInBar % 4 === 2;
      const bassHz = bar.bassHz[isOctave ? 1 : 0];
      const dur = STEP_SEC * 1.7;

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassHz, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.2;
      filter.frequency.setValueAtTime(720, t);
      filter.frequency.exponentialRampToValueAtTime(145, t + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    // 3. Kinetic synth arpeggio pluck
    if (ARP_STEPS.has(stepInBar)) {
      const noteHz = bar.arpHz[stepInBar % bar.arpHz.length];
      const dur = STEP_SEC * 1.35;

      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscA.frequency.setValueAtTime(noteHz, t);
      oscB.frequency.setValueAtTime(noteHz * 1.003, t);

      const mixB = this.ctx.createGain();
      mixB.gain.value = 0.28;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(2400, t);
      filter.frequency.exponentialRampToValueAtTime(480, t + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0006, t + dur);

      oscA.connect(filter);
      oscB.connect(mixB);
      mixB.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);

      oscA.start(t);
      oscB.start(t);
      oscA.stop(t + dur + 0.02);
      oscB.stop(t + dur + 0.02);
    }

    // 4. Kick punch on every quarter beat
    if (stepInBar % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(122, t);
      kick.frequency.exponentialRampToValueAtTime(42, t + 0.095);
      kg.gain.setValueAtTime(0.001, t);
      kg.gain.linearRampToValueAtTime(0.24, t + 0.005);
      kg.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
      kick.connect(kg);
      kg.connect(this.compressor);
      kick.start(t);
      kick.stop(t + 0.155);
    }

    // 5. Crisp electronic snare/clap on beats 2 & 4 + light hi-hat ticks
    if (this.noiseBuffer && (stepInBar === 4 || stepInBar === 12)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, t);
      bp.Q.value = 0.9;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.085, t + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.0006, t + 0.11);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(this.compressor);
      src.start(t);
      src.stop(t + 0.125);
    } else if (this.noiseBuffer && (stepInBar % 4 === 2 || stepInBar === 15)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6800, t);
      const hg = this.ctx.createGain();
      const peak = stepInBar === 15 ? 0.02 : 0.038;
      hg.gain.setValueAtTime(0.0006, t);
      hg.gain.linearRampToValueAtTime(peak, t + 0.003);
      hg.gain.exponentialRampToValueAtTime(0.0005, t + 0.048);
      src.connect(hp);
      hp.connect(hg);
      hg.connect(this.compressor);
      src.start(t);
      src.stop(t + 0.055);
    }
  }

  private handleGestureUnlock = (): void => {
    if (this.disposed || this.fadingOut) {
      this.unbindGestureUnlock();
      return;
    }
    this.unlockFromGesture();
  };

  private bindGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleGestureUnlock, {
      passive: true,
      capture: true,
    });
    window.addEventListener('touchstart', this.handleGestureUnlock, {
      passive: true,
      capture: true,
    });
    window.addEventListener('keydown', this.handleGestureUnlock, {
      capture: true,
    });
  }

  private unbindGestureUnlock(): void {
    if (!this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = false;
    window.removeEventListener('pointerdown', this.handleGestureUnlock, true);
    window.removeEventListener('touchstart', this.handleGestureUnlock, true);
    window.removeEventListener('keydown', this.handleGestureUnlock, true);
  }
}
