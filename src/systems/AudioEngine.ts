import type {
  AiAudioVehicleSnapshot,
  CarPreset,
  DrivetrainState,
  Gear,
  WeatherId,
} from '../types';
import {DEFAULT_CAR} from '../constants';
import {createInitialDrivetrainState} from '../sim/drivetrain';
import {
  type AiVehicleAudioMix,
  type AudioDeviceProfile,
  AudioVoiceBudget,
  computeBandLimitedHarmonics,
  computeEngineAcoustics,
  computeMasterDynamicsConfig,
  computeAiVehicleAudioMix,
  type CrankArchitecture,
  createMasterLimiterCurve,
  createSeamlessNoiseSamples,
  detectAudioDeviceProfile,
  type EngineWaveRole,
  getAcousticSpecForCar,
  type NoiseTextureMode,
  selectActiveAiAudioTargets,
  smoothSlewRpm,
} from '../sim/engineAcoustics';
import {
  persistMusicEnabled,
  readStoredMusicEnabled,
} from '../ui/openingMusic';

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
    const x = (i * 2) / (samples - 1) - 1;
    // Slight asymmetry emphasizes even-order titanium exhaust harmonics without harsh digital fizz
    curve[i] = Math.tanh(x * amount + 0.07 * x * x);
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

const ALL_CRANK_ARCHITECTURES: CrankArchitecture[] = [
  'inline_4',
  'inline_6',
  'boxer_4',
  'rotary_twin',
  'diesel',
  'electric',
  'flat_plane',
  'cross_plane',
  'odd_fire',
  'even_v10',
  'flat_6',
  'v12_na',
  'v12_tt',
  'v12_luxury',
  'v6_tt_90',
  'v6_tt_60',
];

interface CachedWaveSet {
  sub: PeriodicWave;
  main: PeriodicWave;
  harmonic: PeriodicWave;
  upper: PeriodicWave;
}

interface AiCarVoice {
  slotIndex: number;
  primaryOsc: OscillatorNode;
  secondaryOsc: OscillatorNode;
  secondaryMix: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  panner: StereoPannerNode | null;
  assignedId: string | null;
  crankType: CrankArchitecture | null;
  lowCostActive: boolean;
}

const MUSIC_CHORD_PROGRESSION_HZ: ReadonlyArray<readonly [number, number, number]> = [
  [110.0, 220.0, 329.63], // Am
  [87.31, 174.61, 261.63], // Fmaj7
  [130.81, 196.0, 261.63], // C
  [98.0, 196.0, 293.66],  // G6
];
const SHOWROOM_ARP_CHORDS_HZ: ReadonlyArray<readonly number[]> = [
  [220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63],
  [174.61, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0],
  [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63],
  [196.0, 246.94, 293.66, 392.0, 493.88, 392.0, 293.66, 246.94],
];
const SHOWROOM_PULSE_STEP_SEC = 60 / 118 / 2; // 118 BPM 8th-note groove

export function computeShowroomPreviewEnvelope(
  car: CarPreset,
  elapsedSec: number
): {rpm: number; throttle: number; boostBar: number; active: boolean} {
  if (elapsedSec < 0 || elapsedSec > 2.75) {
    return {rpm: 0, throttle: 0, boostBar: 0, active: false};
  }
  const idle = Math.max(700, car.idleRpm);
  const peak = Math.min(car.maxRpm, idle + (car.redlineRpm - idle) * 0.78);
  const flare = Math.min(car.redlineRpm, idle + (car.redlineRpm - idle) * 0.32);

  if (elapsedSec < 0.28) {
    // Starter crank rising to flare
    const u = elapsedSec / 0.28;
    return {rpm: idle * (0.45 + u * 0.65), throttle: 0.25, boostBar: 0, active: true};
  }
  if (elapsedSec < 0.72) {
    // Ignition flare settling into warm idle
    const u = (elapsedSec - 0.28) / 0.44;
    const rpm = flare + (idle * 1.08 - flare) * Math.min(1, u * 1.1);
    return {rpm, throttle: 0.08, boostBar: 0.05, active: true};
  }
  if (elapsedSec < 1.38) {
    // Crisp throttle rev sweep
    const u = (elapsedSec - 0.72) / 0.66;
    const ease = 1 - Math.pow(1 - u, 2.2);
    return {
      rpm: idle * 1.08 + (peak - idle * 1.08) * ease,
      throttle: 0.92,
      boostBar: 0.85 * ease,
      active: true,
    };
  }
  if (elapsedSec < 2.25) {
    // Fast off-throttle overrun drop back to warm idle
    const u = (elapsedSec - 1.38) / 0.87;
    const decay = Math.exp(-3.1 * u);
    return {
      rpm: idle + (peak - idle) * decay,
      throttle: 0.0,
      boostBar: 0.25 * decay,
      active: true,
    };
  }
  // Gentle fade-out on idle
  const u = (elapsedSec - 2.25) / 0.50;
  return {
    rpm: idle * (1 - u * 0.04),
    throttle: 0,
    boostBar: 0,
    active: true,
  };
}

/**
 * Procedural Hypercar, Supercar & Luxury Acoustic Synthesizer:
 * - 5-band RPM crossfaded engine synthesis (idle, low, medium, high, maximum)
 * - Smoothly blended with RPM, speed, throttle, gear, driveline load, turbo & active exhaust
 * - Pre-computed Gibbs-tapered PeriodicWave tables per crank architecture (zero high-RPM aliasing)
 * - Preloaded seamless cosine-crossfaded noise buffers with randomized phase offsets (no repetition)
 * - Master DynamicsCompressor + soft-clip safety limiter (zero clipping/cracking on peaks)
 * - Priority polyphony voice budget & mobile/tablet adaptive CPU optimization
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private safetyLimiter: WaveShaperNode | null = null;
  private playerBus: GainNode | null = null;
  private envBus: GainNode | null = null;
  private envDuckGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicOscs: OscillatorNode[] = [];
  private musicBarTimerSec = 0;
  private musicPulseTimerSec = 0;
  private musicPulseStep = 0;
  private musicBarIndex = 0;
  private musicEnabled = readStoredMusicEnabled();

  private driveGain: GainNode | null = null;
  private exhaustShaper: WaveShaperNode | null = null;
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

  private intakeSrc: AudioBufferSourceNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;

  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private turboAirSrc: AudioBufferSourceNode | null = null;
  private turboAirFilter: BiquadFilterNode | null = null;
  private turboAirGain: GainNode | null = null;

  private hybridOsc: OscillatorNode | null = null;
  private hybridFilter: BiquadFilterNode | null = null;
  private hybridGain: GainNode | null = null;

  private transOsc: OscillatorNode | null = null;
  private transFilter: BiquadFilterNode | null = null;
  private transGain: GainNode | null = null;

  private warmNoiseBuffer: AudioBuffer | null = null;
  private airNoiseBuffer: AudioBuffer | null = null;
  private skidNoiseBuffer: AudioBuffer | null = null;

  private roadSrc: AudioBufferSourceNode | null = null;
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;

  private skidSrc: AudioBufferSourceNode | null = null;
  private skidGain: GainNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;

  private biteSrc: AudioBufferSourceNode | null = null;
  private biteGain: GainNode | null = null;

  private waveCache = new Map<CrankArchitecture, CachedWaveSet>();
  private aiVoices: AiCarVoice[] = [];
  private aiAssignedMap = new Map<string, AiCarVoice>();
  private aiActiveIds = new Set<string>();
  private aiTargetById = new Map<string, AiAudioVehicleSnapshot>();
  private currentCrankType: CrankArchitecture | null = null;
  private deviceProfile: AudioDeviceProfile;
  private voiceBudget: AudioVoiceBudget;
  private paramCache = new Map<string, number>();

  private muted = false;
  private unlocked = false;
  private backgroundSuspended = false;
  private continuousSilenced = false;
  private showroomPreviewStartedMs = 0;
  private showroomPreviewUntilMs = 0;
  private showroomPreviewCar: CarPreset | null = null;
  private showroomPreviewScratch: DrivetrainState | null = null;
  private lastUiSoundMs = 0;
  private smoothedRpm = 0;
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

  constructor() {
    this.deviceProfile = detectAudioDeviceProfile(
      typeof navigator !== 'undefined'
        ? {
            userAgent: navigator.userAgent,
            maxTouchPoints: navigator.maxTouchPoints,
            hardwareConcurrency: navigator.hardwareConcurrency,
            coarsePointer:
              typeof window !== 'undefined' &&
              window.matchMedia?.('(pointer: coarse)')?.matches,
          }
        : undefined
    );
    this.voiceBudget = new AudioVoiceBudget(this.deviceProfile.maxTransientVoices);
  }

  unlock(): void {
    if (this.unlocked) {
      this.resumeIfSuspended();
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({latencyHint: 'interactive'});
      } catch {
        ctx = new AudioCtx();
      }
      this.ctx = ctx;

      const dynamics = computeMasterDynamicsConfig(this.deviceProfile.isMobileOrTablet);

      // Master bus chain: playerBus / envDuck / sfxBus -> masterCompressor -> safetyLimiter -> masterGain -> destination
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : dynamics.masterGain;
      master.connect(ctx.destination);
      this.masterGain = master;

      const safetyLimiter = ctx.createWaveShaper();
      safetyLimiter.curve = createMasterLimiterCurve(dynamics.limiterCeiling);
      safetyLimiter.oversample = 'none';
      safetyLimiter.connect(master);
      this.safetyLimiter = safetyLimiter;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = dynamics.compressorThresholdDb;
      compressor.knee.value = dynamics.compressorKneeDb;
      compressor.ratio.value = dynamics.compressorRatio;
      compressor.attack.value = dynamics.compressorAttackSec;
      compressor.release.value = dynamics.compressorReleaseSec;
      compressor.connect(safetyLimiter);
      this.masterCompressor = compressor;

      const playerBus = ctx.createGain();
      playerBus.gain.value = 1.0;
      playerBus.connect(compressor);
      this.playerBus = playerBus;

      const envDuckGain = ctx.createGain();
      envDuckGain.gain.value = 1.0;
      envDuckGain.connect(compressor);
      this.envDuckGain = envDuckGain;

      const envBus = ctx.createGain();
      envBus.gain.value = 1.0;
      envBus.connect(envDuckGain);
      this.envBus = envBus;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 1.0;
      sfxBus.connect(compressor);
      this.sfxBus = sfxBus;

      // Lightweight toggleable ambient showroom/racing synth pad & groove
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicEnabled && !this.muted ? 0.075 : 0;
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 960;
      musicFilter.Q.value = 0.7;
      musicFilter.connect(musicBus);
      musicBus.connect(compressor);
      this.musicBus = musicBus;
      this.musicFilter = musicFilter;

      const initialChord = MUSIC_CHORD_PROGRESSION_HZ[0];
      for (let i = 0; i < initialChord.length; i++) {
        const mOsc = ctx.createOscillator();
        mOsc.type = 'sine';
        mOsc.frequency.value = initialChord[i];
        const voiceMix = ctx.createGain();
        voiceMix.gain.value = i === 0 ? 0.48 : i === 1 ? 0.30 : 0.22;
        mOsc.connect(voiceMix);
        voiceMix.connect(musicFilter);
        mOsc.start();
        this.musicOscs.push(mOsc);
      }

      // Band-limited PeriodicWave harmonic tables are built lazily per crank architecture
      // in getOrCreateWaveSet() so first-tap audio unlock has zero synchronous stall.

      // Preload 3 seamless cosine-crossfaded procedural noise buffers
      const bufferSamples = Math.round(ctx.sampleRate * this.deviceProfile.noiseDurationSec);
      this.warmNoiseBuffer = this.createBufferFromMode(ctx, bufferSamples, 'warm_intake', 101);
      this.airNoiseBuffer = this.createBufferFromMode(ctx, bufferSamples, 'air_rush', 202);
      this.skidNoiseBuffer = this.createBufferFromMode(ctx, bufferSamples, 'tire_grain', 303);

      // Dynamic pre-saturation drive + Dual-Formant Exhaust Chain
      const driveGain = ctx.createGain();
      driveGain.gain.value = 1.1;

      const shaper = ctx.createWaveShaper();
      shaper.curve = createExhaustSaturationCurve(2.05);
      shaper.oversample = this.deviceProfile.waveshaperOversample;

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
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const oscBankA = ctx.createOscillator();
      oscBankA.frequency.value = 88;
      const oscBankB = ctx.createOscillator();
      oscBankB.frequency.value = 88.5;
      const oscHarmonic = ctx.createOscillator();
      oscHarmonic.frequency.value = 132;
      const oscSoprano = ctx.createOscillator();
      oscSoprano.frequency.value = 176;
      const oscOrder4 = ctx.createOscillator();
      oscOrder4.frequency.value = 264;
      const oscSub = ctx.createOscillator();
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

      // Crankshaft firing lope modulator (cross-plane rumble, odd-fire snarl, lugging pulse)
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
      engineGain.connect(playerBus);

      this.driveGain = driveGain;
      this.exhaustShaper = shaper;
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

      // Apply default car harmonic waves before starting oscillators
      this.applyCarWaves(getAcousticSpecForCar(DEFAULT_CAR).crankType);

      oscBankA.start();
      oscBankB.start();
      oscHarmonic.start();
      oscSoprano.start();
      oscOrder4.start();
      oscSub.start();
      lopeOsc.start();

      // Twin-turbocharger spool whistle (active only on turbocharged models)
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 2600;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(playerBus);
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
      hybridGain.connect(playerBus);
      hybridOsc.start();
      this.hybridOsc = hybridOsc;
      this.hybridFilter = hybridFilter;
      this.hybridGain = hybridGain;

      // Transmission gear-mesh whine (tracks road speed, engaged gear ratio & reverse spur)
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
      transGain.connect(playerBus);
      transOsc.start();
      this.transOsc = transOsc;
      this.transFilter = transFilter;
      this.transGain = transGain;

      const dur = this.deviceProfile.noiseDurationSec;

      // Carbon-fiber airbox intake induction roar (phase-offset seamless warm buffer)
      const intakeSrc = ctx.createBufferSource();
      intakeSrc.buffer = this.warmNoiseBuffer;
      intakeSrc.loop = true;
      const intakeFilter = ctx.createBiquadFilter();
      intakeFilter.type = 'bandpass';
      intakeFilter.frequency.value = 680;
      intakeFilter.Q.value = 1.1;
      const intakeGain = ctx.createGain();
      intakeGain.gain.value = 0;
      intakeSrc.connect(intakeFilter);
      intakeFilter.connect(intakeGain);
      intakeGain.connect(playerBus);
      intakeSrc.start(0, dur * 0.11);
      this.intakeSrc = intakeSrc;
      this.intakeFilter = intakeFilter;
      this.intakeGain = intakeGain;

      // Pressurized turbo compressor / ram-air rush (phase-offset seamless air buffer)
      const turboAirSrc = ctx.createBufferSource();
      turboAirSrc.buffer = this.airNoiseBuffer;
      turboAirSrc.loop = true;
      const turboAirFilter = ctx.createBiquadFilter();
      turboAirFilter.type = 'bandpass';
      turboAirFilter.frequency.value = 2900;
      turboAirFilter.Q.value = 1.6;
      const turboAirGain = ctx.createGain();
      turboAirGain.gain.value = 0;
      turboAirSrc.connect(turboAirFilter);
      turboAirFilter.connect(turboAirGain);
      turboAirGain.connect(playerBus);
      turboAirSrc.start(0, dur * 0.37);
      this.turboAirSrc = turboAirSrc;
      this.turboAirFilter = turboAirFilter;
      this.turboAirGain = turboAirGain;

      // Road & aero surface noise (routed through envBus so player engine stays clear)
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = this.airNoiseBuffer;
      roadSrc.loop = true;
      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 340;
      roadFilter.Q.value = 0.7;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      roadSrc.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(envBus);
      roadSrc.start(0, dur * 0.63);
      this.roadSrc = roadSrc;
      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // Tire lateral slip squeal / wet spray / gravel-snow crunch (dedicated textured grain buffer)
      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = this.skidNoiseBuffer;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1280;
      skidFilter.Q.value = 5.2;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(envBus);
      skidSrc.start(0, dur * 0.23);
      this.skidSrc = skidSrc;
      this.skidFilter = skidFilter;
      this.skidGain = skidGain;

      // Subtle mechanical clutch slip whisper
      const biteSrc = ctx.createBufferSource();
      biteSrc.buffer = this.warmNoiseBuffer;
      biteSrc.loop = true;
      const biteFilter = ctx.createBiquadFilter();
      biteFilter.type = 'bandpass';
      biteFilter.frequency.value = 185;
      biteFilter.Q.value = 3.2;
      const biteGain = ctx.createGain();
      biteGain.gain.value = 0;
      biteSrc.connect(biteFilter);
      biteFilter.connect(biteGain);
      biteGain.connect(envBus);
      biteSrc.start(0, dur * 0.79);
      this.biteSrc = biteSrc;
      this.biteGain = biteGain;

      // Pooled spatialized AI traffic & race opponent voices (near = dual-osc PeriodicWave, distant = low-cost single osc)
      const maxAiVoices = this.deviceProfile.isMobileOrTablet ? 2 : 4;
      for (let i = 0; i < maxAiVoices; i++) {
        const primaryOsc = ctx.createOscillator();
        primaryOsc.type = 'triangle';
        primaryOsc.frequency.value = 90;
        const secondaryOsc = ctx.createOscillator();
        secondaryOsc.type = 'sine';
        secondaryOsc.frequency.value = 180;
        const secondaryMix = ctx.createGain();
        secondaryMix.gain.value = 0;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        filter.Q.value = 1.2;
        const gain = ctx.createGain();
        gain.gain.value = 0;

        primaryOsc.connect(filter);
        secondaryOsc.connect(secondaryMix);
        secondaryMix.connect(filter);
        filter.connect(gain);

        let panner: StereoPannerNode | null = null;
        if (typeof ctx.createStereoPanner === 'function') {
          panner = ctx.createStereoPanner();
          panner.pan.value = 0;
          gain.connect(panner);
          panner.connect(envBus);
        } else {
          gain.connect(envBus);
        }

        primaryOsc.start();
        secondaryOsc.start();
        this.aiVoices.push({
          slotIndex: i,
          primaryOsc,
          secondaryOsc,
          secondaryMix,
          filter,
          gain,
          panner,
          assignedId: null,
          crankType: null,
          lowCostActive: false,
        });
      }

      this.unlocked = true;
      this.resumeIfSuspended();
    } catch {
      // AudioContext creation failed or blocked
    }
  }

  preloadCar(car: CarPreset): void {
    if (!this.unlocked) return;
    const spec = getAcousticSpecForCar(car);
    this.applyCarWaves(spec.crankType);
  }

  private resumeIfSuspended(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private createBufferFromMode(
    ctx: AudioContext,
    samples: number,
    mode: NoiseTextureMode,
    seed: number
  ): AudioBuffer {
    const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = createSeamlessNoiseSamples(samples, mode, seed);
    buffer.copyToChannel(data, 0);
    return buffer;
  }

  private getOrCreateWaveSet(crank: CrankArchitecture): CachedWaveSet | null {
    const existing = this.waveCache.get(crank);
    if (existing) return existing;
    const ctx = this.ctx;
    if (!ctx) return null;
    const makeWave = (role: EngineWaveRole): PeriodicWave => {
      const coeffs = computeBandLimitedHarmonics(crank, role);
      return ctx.createPeriodicWave(coeffs.real, coeffs.imag, {
        disableNormalization: false,
      });
    };
    const created: CachedWaveSet = {
      sub: makeWave('sub'),
      main: makeWave('main'),
      harmonic: makeWave('harmonic'),
      upper: makeWave('upper'),
    };
    this.waveCache.set(crank, created);
    return created;
  }

  private applyCarWaves(crankType: CrankArchitecture): void {
    if (this.currentCrankType === crankType) return;
    const set = this.getOrCreateWaveSet(crankType);
    if (!set) return;
    this.oscSub?.setPeriodicWave(set.sub);
    this.oscBankA?.setPeriodicWave(set.main);
    this.oscBankB?.setPeriodicWave(set.main);
    this.oscHarmonic?.setPeriodicWave(set.harmonic);
    this.oscSoprano?.setPeriodicWave(set.upper);
    this.oscOrder4?.setPeriodicWave(set.upper);
    this.currentCrankType = crankType;
  }

  /**
   * Coalesced, finite-guarded, Nyquist-bounded AudioParam updater preventing
   * NaN automation glitches, zipper clicks, and redundant mobile automation events.
   */
  private setParam(
    key: string,
    param: AudioParam | undefined | null,
    value: number,
    now: number,
    tau: number,
    min: number,
    max: number
  ): void {
    if (!param || !Number.isFinite(value)) return;
    const clamped = Math.min(max, Math.max(min, value));
    const prev = this.paramCache.get(key);
    const eps = this.deviceProfile.paramDeltaEpsilon;
    const scale = Math.max(1, Math.abs(clamped));
    if (prev !== undefined && Math.abs(clamped - prev) <= eps * scale) {
      return;
    }
    this.paramCache.set(key, clamped);
    param.setTargetAtTime(clamped, now, Math.max(0.015, tau));
  }

  private randomNoiseOffset(): number {
    const dur = this.warmNoiseBuffer?.duration ?? this.deviceProfile.noiseDurationSec;
    return Math.random() * Math.max(0.25, dur - 0.3);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopShowroomEnginePreview();
    }
    if (this.masterGain && this.ctx) {
      const target =
        muted || this.backgroundSuspended
          ? 0
          : computeMasterDynamicsConfig(this.deviceProfile.isMobileOrTablet).masterGain;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    persistMusicEnabled(enabled);
    if (this.ctx && this.musicBus) {
      const target = enabled && !this.muted && !this.backgroundSuspended ? 0.075 : 0;
      this.setParam('musicGain', this.musicBus.gain, target, this.ctx.currentTime, 0.12, 0, 0.16);
    }
  }

  syncMusicPreferenceFromStorage(): boolean {
    const stored = readStoredMusicEnabled();
    if (stored !== this.musicEnabled) {
      this.musicEnabled = stored;
      if (this.ctx && this.musicBus) {
        const target = stored && !this.muted && !this.backgroundSuspended ? 0.075 : 0;
        this.setParam('musicGain', this.musicBus.gain, target, this.ctx.currentTime, 0.12, 0, 0.16);
      }
    }
    return this.musicEnabled;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  suspendForBackground(): void {
    this.backgroundSuspended = true;
    this.stopShowroomEnginePreview();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, now, 0.02);
    }
    if (this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromBackground(shouldRestoreAudio = true): void {
    this.backgroundSuspended = false;
    if (!this.ctx) return;
    if (shouldRestoreAudio && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.masterGain) {
      const target =
        this.muted || !shouldRestoreAudio
          ? 0
          : computeMasterDynamicsConfig(this.deviceProfile.isMobileOrTablet).masterGain;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  playShowroomEnginePreview(car: CarPreset): number {
    this.unlock();
    if (!this.ctx || this.muted || this.backgroundSuspended) {
      return 0;
    }
    const spec = getAcousticSpecForCar(car);
    this.applyCarWaves(spec.crankType);
    this.playStarterCrank(car);
    const nowMs = performance.now();
    this.showroomPreviewCar = car;
    this.showroomPreviewStartedMs = nowMs;
    this.showroomPreviewUntilMs = nowMs + 2750;
    if (!this.showroomPreviewScratch || this.showroomPreviewScratch.gear !== 0) {
      this.showroomPreviewScratch = createInitialDrivetrainState(true, car);
    }
    this.showroomPreviewScratch.engineRunning = true;
    this.showroomPreviewScratch.gear = 0;
    this.continuousSilenced = false;
    return 2750;
  }

  stopShowroomEnginePreview(): void {
    this.showroomPreviewUntilMs = 0;
    this.showroomPreviewCar = null;
  }

  isShowroomPreviewActive(nowMs = performance.now()): boolean {
    return this.showroomPreviewUntilMs > nowMs && this.showroomPreviewCar !== null;
  }

  playUiSound(kind: 'tap' | 'confirm' | 'toggle' = 'tap'): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const perfNow = performance.now();
    if (perfNow - this.lastUiSoundMs < 38) return;
    this.lastUiSoundMs = perfNow;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('ui', 2, now, 0.05, 0.035, 1)) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const startHz = kind === 'confirm' ? 740 : kind === 'toggle' ? 620 : 520;
    const endHz = kind === 'confirm' ? 980 : kind === 'toggle' ? 780 : 410;
    const dur = kind === 'confirm' ? 0.075 : 0.042;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(kind === 'confirm' ? 0.055 : 0.038, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.012);
  }

  private updateBackgroundMusic(dt: number, isDrivingActive: boolean): void {
    if (!this.ctx || !this.musicBus || this.musicOscs.length === 0) return;
    const now = this.ctx.currentTime;
    if (!this.musicEnabled || this.muted || this.backgroundSuspended) {
      this.setParam('musicGain', this.musicBus.gain, 0, now, 0.08, 0, 0.16);
      return;
    }
    const previewActive = !isDrivingActive && this.isShowroomPreviewActive();
    const targetVol = isDrivingActive ? 0.018 : previewActive ? 0.016 : 0.075;
    this.setParam('musicGain', this.musicBus.gain, targetVol, now, 0.18, 0, 0.16);
    if (this.musicFilter) {
      this.setParam(
        'musicFilterHz',
        this.musicFilter.frequency,
        isDrivingActive ? 540 : 1080,
        now,
        0.22,
        240,
        2400
      );
    }

    this.musicBarTimerSec += dt;
    if (this.musicBarTimerSec >= SHOWROOM_PULSE_STEP_SEC * 8) {
      this.musicBarTimerSec = 0;
      this.musicBarIndex = (this.musicBarIndex + 1) % MUSIC_CHORD_PROGRESSION_HZ.length;
      const chord = MUSIC_CHORD_PROGRESSION_HZ[this.musicBarIndex];
      for (let i = 0; i < this.musicOscs.length; i++) {
        this.setParam(
          `musicOsc_${i}`,
          this.musicOscs[i].frequency,
          chord[i % chord.length],
          now,
          0.35,
          40,
          1600
        );
      }
    }

    // Lively melodic showroom pulse when browsing cars (ducks away while driving or revving)
    if (!isDrivingActive && !previewActive && this.ctx.state === 'running' && this.masterCompressor) {
      this.musicPulseTimerSec += dt;
      if (this.musicPulseTimerSec >= SHOWROOM_PULSE_STEP_SEC) {
        this.musicPulseTimerSec -= SHOWROOM_PULSE_STEP_SEC;
        const step = this.musicPulseStep % 8;
        this.musicPulseStep = (this.musicPulseStep + 1) % 8;
        const arpPool = SHOWROOM_ARP_CHORDS_HZ[this.musicBarIndex];
        const noteHz = arpPool[step % arpPool.length];
        if (this.voiceBudget.acquire('music_arp', 2, now, 0.18, 0.025, 0)) {
          const osc = this.ctx.createOscillator();
          const f = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(noteHz, now);
          f.type = 'lowpass';
          f.frequency.setValueAtTime(1950, now);
          f.frequency.exponentialRampToValueAtTime(420, now + 0.19);
          g.gain.setValueAtTime(0.0005, now);
          g.gain.linearRampToValueAtTime(0.042, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.21);
          osc.connect(f);
          f.connect(g);
          g.connect(this.masterCompressor);
          osc.start(now);
          osc.stop(now + 0.22);
        }
        if (step % 2 === 0 && this.voiceBudget.acquire('music_bass', 2, now, 0.18, 0.025, 0)) {
          const root = MUSIC_CHORD_PROGRESSION_HZ[this.musicBarIndex][0] * 0.5;
          const bassOsc = this.ctx.createOscillator();
          const bg = this.ctx.createGain();
          bassOsc.type = 'sine';
          bassOsc.frequency.setValueAtTime(step % 4 === 2 ? root * 2 : root, now);
          bg.gain.setValueAtTime(0.0005, now);
          bg.gain.linearRampToValueAtTime(0.055, now + 0.012);
          bg.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
          bassOsc.connect(bg);
          bg.connect(this.masterCompressor);
          bassOsc.start(now);
          bassOsc.stop(now + 0.23);
        }
      }
    }
  }

  update(
    rawDt: number,
    state: DrivetrainState,
    rawThrottle: number,
    weatherId: WeatherId,
    turnSignal: 'none' | 'left' | 'right',
    active: boolean,
    car: CarPreset = DEFAULT_CAR
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;
    const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0.001, rawDt)) : 0.016;
    const perfNow = performance.now();

    this.updateBackgroundMusic(dt, active);

    let effectiveActive = active;
    let effectiveState = state;
    let effectiveCar = car;
    let throttle = Number.isFinite(rawThrottle) ? Math.min(1, Math.max(0, rawThrottle)) : 0;

    if (!active && this.showroomPreviewUntilMs > perfNow && this.showroomPreviewCar) {
      const previewCar = this.showroomPreviewCar;
      const env = computeShowroomPreviewEnvelope(
        previewCar,
        (perfNow - this.showroomPreviewStartedMs) * 0.001
      );
      if (env.active) {
        effectiveActive = true;
        effectiveCar = previewCar;
        throttle = env.throttle;
        const scratch =
          this.showroomPreviewScratch ??
          (this.showroomPreviewScratch = createInitialDrivetrainState(true, previewCar));
        scratch.engineRunning = true;
        scratch.rpm = env.rpm;
        scratch.boostBar = env.boostBar;
        scratch.speedMs = 0;
        scratch.speedKmh = 0;
        scratch.gear = 0;
        scratch.clutchEngagement = 1;
        scratch.inBiteZone = false;
        scratch.biteHapticStrength = 0;
        scratch.hybridPowerKw = 0;
        scratch.wheelTorqueNm = 0;
        scratch.isLugging = false;
        scratch.revMatchBlipActive = false;
        effectiveState = scratch;
      } else {
        this.stopShowroomEnginePreview();
      }
    }

    if (!effectiveActive || this.muted || this.backgroundSuspended) {
      if (!this.continuousSilenced) {
        this.continuousSilenced = true;
        this.setParam('engineGain', this.engineGain.gain, 0, now, 0.05, 0, 1);
        this.setParam('intakeGain', this.intakeGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('turboGain', this.turboGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('turboAirGain', this.turboAirGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('hybridGain', this.hybridGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('transGain', this.transGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('roadGain', this.roadGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('skidGain', this.skidGain?.gain, 0, now, 0.05, 0, 1);
        this.setParam('biteGain', this.biteGain?.gain, 0, now, 0.05, 0, 1);
        this.smoothedRpm = 0;
      }
      return;
    }
    this.continuousSilenced = false;

    state = effectiveState;
    car = effectiveCar;

    if (this.ctx.state === 'suspended') {
      // Wait for user activation if suspended, without resetting internal timers harshly
    }

    if (this.popCooldown > 0) this.popCooldown = Math.max(0, this.popCooldown - dt);
    if (this.bovCooldown > 0) this.bovCooldown = Math.max(0, this.bovCooldown - dt);
    if (this.lockupCooldown > 0) this.lockupCooldown = Math.max(0, this.lockupCooldown - dt);
    if (this.overrunBurbleCooldown > 0) {
      this.overrunBurbleCooldown = Math.max(0, this.overrunBurbleCooldown - dt);
    }

    const spec = getAcousticSpecForCar(car);
    this.applyCarWaves(spec.crankType);

    const nyquist = this.ctx.sampleRate * 0.5;
    const maxOscHz = Math.min(11500, nyquist * 0.42);
    const maxFilterHz = Math.min(13500, nyquist * 0.45);

    const shiftDipRemaining = Math.max(0, this.shiftDipUntil - now);
    const shiftDipAmount =
      shiftDipRemaining > 0
        ? this.shiftDipPeak * (shiftDipRemaining / Math.max(0.02, this.shiftDipDurationSec))
        : 0;

    let currentLoadForDuck = 0;

    if (state.engineRunning && (state.rpm > 100 || spec.crankType === 'electric')) {
      // Slew-limited smooth RPM prevents abrupt pitch jumps on instant clutch drop or wheelspin spike
      this.smoothedRpm = smoothSlewRpm(this.smoothedRpm, state.rpm, dt, 15000);

      const p = computeEngineAcoustics(car, this.smoothedRpm, throttle, now, {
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

      currentLoadForDuck = p.engineLoad;

      // Continuous frequency tracking across all 5 RPM harmonic bands (Nyquist-clamped)
      this.setParam('oscBankAFreq', this.oscBankA?.frequency, p.firingHz, now, 0.02, 20, maxOscHz);
      this.setParam(
        'oscBankBFreq',
        this.oscBankB?.frequency,
        p.firingHz * p.bankDetune,
        now,
        0.02,
        20,
        maxOscHz
      );
      this.setParam(
        'oscHarmFreq',
        this.oscHarmonic?.frequency,
        p.firingHz * p.harmonicRatio,
        now,
        0.02,
        25,
        maxOscHz
      );
      this.setParam(
        'oscSopFreq',
        this.oscSoprano?.frequency,
        p.firingHz * p.overtoneRatio,
        now,
        0.02,
        35,
        maxOscHz
      );
      this.setParam(
        'oscOrd4Freq',
        this.oscOrder4?.frequency,
        p.firingHz * p.order4Ratio,
        now,
        0.02,
        45,
        maxOscHz
      );
      this.setParam(
        'oscSubFreq',
        this.oscSub?.frequency,
        p.firingHz * p.subRatio,
        now,
        0.02,
        14,
        maxOscHz
      );
      this.setParam('lopeFreq', this.lopeOsc?.frequency, p.lopeHz, now, 0.025, 6, 400);

      // Smooth 5-band layer mix gains (idle, low, medium, high, maximum)
      this.setParam('bankAMix', this.bankAMix?.gain, p.bankAGain, now, 0.03, 0, 1);
      this.setParam('bankBMix', this.bankBMix?.gain, p.bankBGain, now, 0.03, 0, 1);
      this.setParam('subMix', this.subMix?.gain, p.subGain, now, 0.03, 0, 1);
      this.setParam('harmMix', this.harmonicMix?.gain, p.harmonicGain, now, 0.03, 0, 1);
      this.setParam('sopMix', this.sopranoMix?.gain, p.overtoneGain, now, 0.03, 0, 1);
      this.setParam('ord4Mix', this.order4Mix?.gain, p.order4Gain, now, 0.03, 0, 1);

      // Crankshaft pulse modulation (cross-plane rumble / odd-fire snarl / low-RPM lugging)
      this.setParam(
        'lopeSubGain',
        this.lopeSubGain?.gain,
        p.subGain * p.lopeDepth,
        now,
        0.035,
        0,
        0.5
      );
      this.setParam(
        'lopeBankGain',
        this.lopeBankGain?.gain,
        p.bankAGain * p.lopeDepth * 0.42,
        now,
        0.035,
        0,
        0.5
      );

      this.setParam('driveGain', this.driveGain?.gain, p.exhaustDrive, now, 0.035, 0.25, 2.2);
      this.setParam(
        'engineFilterFreq',
        this.engineFilter.frequency,
        p.filterCutoffHz,
        now,
        0.028,
        120,
        maxFilterHz
      );
      this.setParam('engineFilterQ', this.engineFilter.Q, p.filterQ, now, 0.045, 0.5, 6);
      this.setParam(
        'res1Freq',
        this.exhaustResonance?.frequency,
        p.exhaustPeakHz,
        now,
        0.035,
        100,
        maxFilterHz
      );
      this.setParam('res1Q', this.exhaustResonance?.Q, p.exhaustPeakQ, now, 0.045, 0.5, 6);
      this.setParam(
        'res1Gain',
        this.exhaustResonance?.gain,
        p.exhaustPeakGainDb,
        now,
        0.045,
        0,
        10
      );
      this.setParam(
        'res2Freq',
        this.exhaustResonance2?.frequency,
        p.secondaryPeakHz,
        now,
        0.035,
        160,
        maxFilterHz
      );
      this.setParam(
        'res2Q',
        this.exhaustResonance2?.Q,
        p.secondaryPeakQ,
        now,
        0.045,
        0.5,
        6
      );
      this.setParam(
        'res2Gain',
        this.exhaustResonance2?.gain,
        p.secondaryPeakGainDb,
        now,
        0.045,
        0,
        9
      );
      this.setParam(
        'engineGain',
        this.engineGain.gain,
        p.masterEngineGain,
        now,
        0.022,
        p.crankType === 'electric' ? 0 : 0.03,
        0.85
      );

      // Intake induction roar
      this.setParam(
        'intakeFreq',
        this.intakeFilter?.frequency,
        p.intakeCutoffHz,
        now,
        0.035,
        150,
        maxFilterHz
      );
      this.setParam('intakeGain', this.intakeGain?.gain, p.intakeGain, now, 0.035, 0, 0.25);

      // Hybrid e-axle inverter / straight-cut racing whine
      if (this.hybridOsc && this.hybridFilter && this.hybridGain) {
        if (p.hybridWhineGain > 0.001) {
          this.setParam(
            'hybridFreq',
            this.hybridOsc.frequency,
            p.hybridWhineHz,
            now,
            0.035,
            200,
            maxOscHz
          );
          this.setParam(
            'hybridFilterFreq',
            this.hybridFilter.frequency,
            Math.min(7200, p.hybridWhineHz * 1.15),
            now,
            0.045,
            250,
            maxFilterHz
          );
          this.setParam(
            'hybridGain',
            this.hybridGain.gain,
            p.hybridWhineGain,
            now,
            0.045,
            0,
            0.25
          );
        } else {
          this.setParam('hybridGain', this.hybridGain.gain, 0, now, 0.05, 0, 0.25);
        }
      }

      // Transmission gear-mesh whine
      if (this.transOsc && this.transFilter && this.transGain) {
        if (p.transmissionWhineGain > 0.0005) {
          this.setParam(
            'transFreq',
            this.transOsc.frequency,
            p.transmissionWhineHz,
            now,
            0.04,
            150,
            maxOscHz
          );
          this.setParam(
            'transFilterFreq',
            this.transFilter.frequency,
            Math.min(5400, p.transmissionWhineHz * 1.08),
            now,
            0.045,
            180,
            maxFilterHz
          );
          this.setParam(
            'transGain',
            this.transGain.gain,
            p.transmissionWhineGain,
            now,
            0.045,
            0,
            0.15
          );
        } else {
          this.setParam('transGain', this.transGain.gain, 0, now, 0.05, 0, 0.15);
        }
      }

      // Twin-turbocharger spool whistle, pressurized air rush & blow-off valve flutter
      if (this.turboOsc && this.turboGain) {
        if (p.isTurbocharged && p.turboSpoolLevel > 0.02) {
          this.setParam(
            'turboFreq',
            this.turboOsc.frequency,
            p.turboWhistleHz,
            now,
            0.05,
            800,
            maxOscHz
          );
          this.setParam(
            'turboGain',
            this.turboGain.gain,
            p.turboSpoolLevel * 0.022 * (1 - p.cabinIsolation * 0.5),
            now,
            0.06,
            0,
            0.12
          );
        } else {
          this.setParam('turboGain', this.turboGain.gain, 0, now, 0.05, 0, 0.12);
        }
      }
      if (this.turboAirFilter && this.turboAirGain) {
        if (p.isTurbocharged && p.turboAirGain > 0.001) {
          this.setParam(
            'turboAirFreq',
            this.turboAirFilter.frequency,
            2400 + p.turboSpoolLevel * 1800,
            now,
            0.05,
            800,
            maxFilterHz
          );
          this.setParam(
            'turboAirGain',
            this.turboAirGain.gain,
            p.turboAirGain,
            now,
            0.05,
            0,
            0.18
          );
        } else {
          this.setParam('turboAirGain', this.turboAirGain.gain, 0, now, 0.05, 0, 0.18);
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
      this.smoothedRpm = 0;
      this.setParam('engineGain', this.engineGain.gain, 0, now, 0.04, 0, 1);
      this.setParam('intakeGain', this.intakeGain?.gain, 0, now, 0.04, 0, 1);
      this.setParam('turboGain', this.turboGain?.gain, 0, now, 0.04, 0, 1);
      this.setParam('turboAirGain', this.turboAirGain?.gain, 0, now, 0.04, 0, 1);
      this.setParam('hybridGain', this.hybridGain?.gain, 0, now, 0.04, 0, 1);
      this.setParam('transGain', this.transGain?.gain, 0, now, 0.04, 0, 1);
      this.prevTurboLevel = 0;
    }
    this.prevThrottle = throttle;
    this.prevClutchEngagement = state.clutchEngagement;
    this.prevGearState = state.gear;

    // Road / weather tire & high-speed aero rush noise (attenuated by acoustic luxury glass)
    if (this.roadGain && this.roadFilter) {
      const speedNorm = Math.min(
        1,
        Math.max(0, state.speedKmh) / Math.max(280, car.topSpeedKmh * 0.9)
      );
      const rainBase = weatherId === 'rain' ? 0.052 : 0;
      const weatherMul =
        weatherId === 'rain' ? 1.5 : weatherId === 'snow' ? 1.28 : 1.0;
      const outsideIso = computeOutsideNoiseIsolation(spec.cabinIsolation);
      const roadLevel =
        (rainBase + Math.pow(speedNorm, 0.82) * 0.16 * weatherMul) * outsideIso.roadLevelScale;
      const baseRoadFreq =
        weatherId === 'rain'
          ? 780 + speedNorm * 950
          : weatherId === 'snow'
            ? 240 + speedNorm * 320
            : 320 + speedNorm * 680;
      const roadFreq = Math.max(120, baseRoadFreq * outsideIso.roadCutoffScale);
      this.setParam('roadFreq', this.roadFilter.frequency, roadFreq, now, 0.08, 100, maxFilterHz);
      this.setParam('roadGain', this.roadGain.gain, roadLevel, now, 0.08, 0, 0.3);
    }

    // Tire slip squeal / wet spray / gravel crunch + priority ducking so engine remains rock-solid during drift
    let slipIntensity = 0;
    if (this.skidGain && this.skidFilter) {
      const outsideIso = computeOutsideNoiseIsolation(spec.cabinIsolation);
      const slipDeg = state.slipAngleDeg ?? 0;
      const surface = state.surfaceType ?? 'asphalt';
      const slipFromAngle = Math.max(0, Math.min(1, (slipDeg - 4.2) / 22));
      const longitudinalSlip = state.absActive ? 0.55 : state.tractionSlip ? 0.48 : 0;
      const driftBoost = state.isDrifting ? 0.25 : 0;
      const speedGate = Math.min(1, Math.max(0, state.speedKmh / 18));
      slipIntensity =
        Math.min(1, Math.max(slipFromAngle, longitudinalSlip) + driftBoost) * speedGate;

      const isWet = surface === 'wet' || weatherId === 'rain';
      const isLoose = surface === 'shoulder' || surface === 'snow' || weatherId === 'snow';
      const targetFreq = isLoose
        ? 440 + slipIntensity * 260
        : isWet
          ? 2100 + slipIntensity * 950
          : 1180 + slipIntensity * 380;
      const targetQ = isLoose ? 1.4 : isWet ? 1.2 : 6.0;
      const targetGain =
        slipIntensity > 0.04
          ? slipIntensity * (isWet ? 0.085 : isLoose ? 0.095 : 0.075) * outsideIso.roadLevelScale
          : 0;

      this.setParam('skidFreq', this.skidFilter.frequency, targetFreq, now, 0.045, 160, maxFilterHz);
      this.setParam('skidQ', this.skidFilter.Q, targetQ, now, 0.05, 0.5, 9);
      this.setParam('skidGain', this.skidGain.gain, targetGain, now, 0.04, 0, 0.25);
    }

    // Gentle environment ducking during aggressive WOT drift/racing so engine remains crisp & dominant
    if (this.envDuckGain) {
      const duckScale =
        1 - Math.min(0.28, slipIntensity * 0.2 + currentLoadForDuck * 0.08);
      this.setParam('envDuck', this.envDuckGain.gain, duckScale, now, 0.06, 0.68, 1.0);
    }

    // Clutch slip friction whisper
    if (this.biteGain) {
      const biteVol = state.inBiteZone ? state.biteHapticStrength * 0.065 : 0;
      this.setParam('biteGain', this.biteGain.gain, biteVol, now, 0.04, 0, 0.15);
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
    if (!this.ctx || !this.sfxBus || !this.airNoiseBuffer || this.muted || this.backgroundSuspended) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('bov', 6, now, 0.22, 0.25, 2)) return;

    const spec = getAcousticSpecForCar(car);
    const baseHz = Math.max(1800, spec.bovPitchHz);
    const intensity = Math.max(0.1, spec.bovIntensity);
    const chirpCount = this.deviceProfile.isMobileOrTablet ? 2 : 3;

    for (let i = 0; i < chirpCount; i++) {
      const t = now + i * 0.055;
      const src = this.ctx.createBufferSource();
      src.buffer = this.airNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.max(900, baseHz - i * 400), t);
      filter.Q.value = 5.2;
      const g = this.ctx.createGain();
      const peak = Math.max(0.015, (0.068 - i * 0.018) * intensity);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);
      src.start(t, this.randomNoiseOffset(), 0.06);
    }
  }

  private playExhaustOverrunPops(car: CarPreset = DEFAULT_CAR, intensityScale = 1.0): void {
    if (!this.ctx || !this.sfxBus || !this.warmNoiseBuffer || this.muted || this.backgroundSuspended) {
      return;
    }
    const now = this.ctx.currentTime;
    const spec = getAcousticSpecForCar(car);
    if (spec.overrunPopCount <= 0 || spec.overrunPopIntensity <= 0) return;
    if (!this.voiceBudget.acquire('overrun_pop', 5, now, 0.28, 0.22, 2)) return;

    const rawCount =
      intensityScale < 0.7
        ? Math.max(1, Math.ceil(spec.overrunPopCount * 0.5))
        : spec.overrunPopCount;
    const maxPops = this.deviceProfile.isMobileOrTablet ? 2 : 4;
    const count = Math.min(maxPops, rawCount);

    for (let i = 0; i < count; i++) {
      const t = now + 0.02 + i * 0.082 + Math.random() * 0.024;
      const src = this.ctx.createBufferSource();
      src.buffer = this.warmNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = spec.overrunPopPitchHz + Math.random() * 440;
      filter.Q.value = 1.9;
      const g = this.ctx.createGain();
      const peak = Math.max(
        0.015,
        (0.13 - i * 0.022) * spec.overrunPopIntensity * intensityScale
      );
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);
      src.start(t, this.randomNoiseOffset(), 0.08);
    }
  }

  playStarterCrank(car: CarPreset = DEFAULT_CAR): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('starter', 10, now, 0.55, 0.15, 1)) return;

    const spec = getAcousticSpecForCar(car);
    if (spec.crankType === 'electric') {
      // Clean electric drive-ready harmonic chime
      for (const [freq, offset, dur] of [
        [440, 0, 0.14],
        [659.25, 0.08, 0.24],
      ] as const) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        g.gain.setValueAtTime(0.0008, now + offset);
        g.gain.linearRampToValueAtTime(0.075, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, now + offset + dur);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.015);
      }
      return;
    }

    const stepMs = 0.068;
    const barkPresence = 1 - spec.cabinIsolation * 0.45;
    const waveSet = this.waveCache.get(spec.crankType);

    for (let i = 0; i < spec.crankPulses; i++) {
      const t = now + i * stepMs;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      if (waveSet) osc.setPeriodicWave(waveSet.main);
      else osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(spec.crankBaseHz + i * 24, t);
      osc.frequency.exponentialRampToValueAtTime(spec.crankBaseHz * 1.42, t + 0.055);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.105 * barkPresence, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.062);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.066);
    }

    // Car-accurate ignition flare decaying to true idle firing Hz
    const flareStart = now + spec.crankPulses * stepMs;
    const idleFiringHz = Math.max(36, (car.idleRpm / 60) * (spec.cylinders / 2));
    const barkOsc = this.ctx.createOscillator();
    const barkFilter = this.ctx.createBiquadFilter();
    const barkGain = this.ctx.createGain();
    if (waveSet) barkOsc.setPeriodicWave(waveSet.main);
    else barkOsc.type = 'sawtooth';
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
    barkGain.connect(this.sfxBus);
    barkOsc.start(flareStart);
    barkOsc.stop(flareStart + 0.38);
  }

  playEngineStop(car: CarPreset = DEFAULT_CAR): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('engine_stop', 9, now, 0.28, 0.12, 1)) return;

    const spec = getAcousticSpecForCar(car);
    const isolation = 1 - spec.cabinIsolation * 0.45;

    const click = this.ctx.createOscillator();
    const clickG = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1650, now);
    click.frequency.exponentialRampToValueAtTime(520, now + 0.018);
    clickG.gain.setValueAtTime(0.0005, now);
    clickG.gain.linearRampToValueAtTime(0.065, now + 0.003);
    clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    click.connect(clickG);
    clickG.connect(this.sfxBus);
    click.start(now);
    click.stop(now + 0.026);

    if (spec.crankType === 'electric') return;

    const shut = this.ctx.createOscillator();
    const shutFilter = this.ctx.createBiquadFilter();
    const shutG = this.ctx.createGain();
    const waveSet = this.waveCache.get(spec.crankType);
    if (waveSet) shut.setPeriodicWave(waveSet.main);
    else shut.type = 'sawtooth';
    shut.frequency.setValueAtTime(Math.max(42, spec.crankBaseHz * 0.95), now + 0.015);
    shut.frequency.exponentialRampToValueAtTime(18, now + 0.24);
    shutFilter.type = 'lowpass';
    shutFilter.frequency.setValueAtTime(420 * isolation, now + 0.015);
    shutG.gain.setValueAtTime(0.001, now + 0.015);
    shutG.gain.linearRampToValueAtTime(0.11 * isolation, now + 0.032);
    shutG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    shut.connect(shutFilter);
    shutFilter.connect(shutG);
    shutG.connect(this.sfxBus);
    shut.start(now + 0.015);
    shut.stop(now + 0.27);
  }

  playGearChange(car: CarPreset = DEFAULT_CAR, details: GearChangeAudioDetails): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('gear_change', 9, now, 0.16, 0.04, 2)) return;

    const spec = getAcousticSpecForCar(car);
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
    lowG.gain.setValueAtTime(0.0005, now);
    lowG.gain.linearRampToValueAtTime(Math.min(0.28, 0.15 * rpmScale * throwWeight), now + 0.004);
    lowG.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    low.connect(lowG);
    lowG.connect(this.sfxBus);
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
    clackG.gain.setValueAtTime(0.0005, now + 0.012);
    clackG.gain.linearRampToValueAtTime(
      Math.min(0.18, (isGatedMetal ? 0.1 : 0.065) * rpmScale * throwWeight),
      now + 0.015
    );
    clackG.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    clack.connect(clackG);
    clackG.connect(this.sfxBus);
    clack.start(now + 0.012);
    clack.stop(now + 0.052);

    if (isToReverse) {
      const collar = this.ctx.createOscillator();
      const collarG = this.ctx.createGain();
      collar.type = 'sine';
      collar.frequency.setValueAtTime(2480, now);
      collar.frequency.exponentialRampToValueAtTime(1420, now + 0.018);
      collarG.gain.setValueAtTime(0.0005, now);
      collarG.gain.linearRampToValueAtTime(0.075, now + 0.003);
      collarG.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      collar.connect(collarG);
      collarG.connect(this.sfxBus);
      collar.start(now);
      collar.stop(now + 0.025);
    }

    // 2. Upshift ignition-cut torque dip + exhaust upshift bark/snap
    if (isUpshift && details.throttle > 0.25 && details.rpm > car.idleRpm * 1.3) {
      this.shiftDipDurationSec = 0.085;
      this.shiftDipUntil = now + this.shiftDipDurationSec;
      this.shiftDipPeak = Math.min(0.85, 0.38 + details.throttle * 0.45);

      if (this.warmNoiseBuffer) {
        const snapSrc = this.ctx.createBufferSource();
        snapSrc.buffer = this.warmNoiseBuffer;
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
        snapGain.connect(this.sfxBus);
        snapSrc.start(now + 0.015, this.randomNoiseOffset(), 0.095);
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
        const waveSet = this.waveCache.get(spec.crankType);
        if (waveSet) blipOsc.setPeriodicWave(waveSet.main);
        else blipOsc.type = 'sawtooth';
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
        blipG.connect(this.sfxBus);
        blipOsc.start(now + 0.01);
        blipOsc.stop(now + 0.15);
      } else if (details.shiftQuality === 'rough') {
        this.playDrivelineLockupThump(car, 0.9);
      }
    }
  }

  private playDrivelineLockupThump(car: CarPreset, strength: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('lockup_thump', 7, now, 0.11, 0.08, 2)) return;

    const isolation = 1 - getAcousticSpecForCar(car).cabinIsolation * 0.45;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(Math.min(0.18, 0.12 * strength * isolation), now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxBus);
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
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('gear_grind', 9, now, 0.25, 0.15, 1)) return;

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

    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.25);
    mod.stop(now + 0.25);
  }

  playStall(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('stall', 10, now, 0.32, 0.2, 1)) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.28);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playHorn(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('horn', 7, now, 0.26, 0.12, 1)) return;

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
      g.connect(this.sfxBus);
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
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const distanceM = Math.max(3, options.distanceM ?? 14);
    if (distanceM > 65) return;

    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('traffic_horn', 3, now, 0.4, 0.18, 2)) return;

    const pitchFactor = Math.max(0.75, Math.min(1.25, options.pitchFactor ?? 1.0));
    const cadence = options.cadence ?? 'tap';
    const pan = Math.max(-0.85, Math.min(0.85, options.pan ?? 0));
    const outsideIso = computeOutsideNoiseIsolation(options.cabinIsolation ?? 0.2);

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

    const panner =
      typeof this.ctx.createStereoPanner === 'function'
        ? this.ctx.createStereoPanner()
        : null;
    if (panner) {
      panner.pan.setValueAtTime(pan, now);
      panner.connect(this.sfxBus);
    }
    const dest: AudioNode = panner ?? this.sfxBus;

    let lastOsc: OscillatorNode | null = null;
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
        lastOsc = osc;
      }
    }
    if (panner && lastOsc) {
      lastOsc.onended = () => {
        try {
          panner.disconnect();
        } catch {
          // ignore
        }
      };
    }
  }

  private playRelayTick(high: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('relay_tick', 2, now, 0.03, 0.08, 1)) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = high ? 1200 : 860;
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playRaceCelebrationFanfare(winnerIsPlayer: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('fanfare', 8, now, 0.95, 0.5, 1)) return;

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
        g.connect(this.sfxBus);
        osc.start(t0);
        osc.stop(t1 + 0.02);
      }
    }
  }

  playRaceCountdownTone(lightsLit: number, isGo: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundSuspended) return;
    const now = this.ctx.currentTime;
    if (!this.voiceBudget.acquire('race_light', 7, now, isGo ? 0.28 : 0.12, 0.05, 1)) return;

    if (isGo) {
      for (const [freq, peak] of [
        [880, 0.14],
        [1318.51, 0.085],
      ] as const) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(now);
        osc.stop(now + 0.28);
      }
      return;
    }

    const stepOffset = Math.max(0, Math.min(4, lightsLit - 1));
    const toneFreq = 587.33 + stepOffset * 18;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(toneFreq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  updateAiVehicles(
    _rawDt: number,
    candidates: readonly AiAudioVehicleSnapshot[],
    playerCar: CarPreset = DEFAULT_CAR,
    active = true
  ): void {
    if (!this.ctx || this.aiVoices.length === 0) return;
    const now = this.ctx.currentTime;

    if (!active || this.muted || this.backgroundSuspended || candidates.length === 0) {
      for (const voice of this.aiVoices) {
        if (voice.assignedId !== null) {
          voice.assignedId = null;
          this.setParam(
            `aiGain_${voice.slotIndex}`,
            voice.gain.gain,
            0,
            now,
            0.05,
            0,
            0.4
          );
          this.setParam(
            `aiSecGain_${voice.slotIndex}`,
            voice.secondaryMix.gain,
            0,
            now,
            0.05,
            0,
            0.4
          );
        }
      }
      return;
    }

    const playerIso = getAcousticSpecForCar(playerCar).cabinIsolation;
    const targets = selectActiveAiAudioTargets(
      candidates,
      this.aiVoices.length,
      135
    );
    const assignedMap = this.aiAssignedMap;
    const activeIds = this.aiActiveIds;
    const targetById = this.aiTargetById;
    assignedMap.clear();
    activeIds.clear();
    targetById.clear();
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      activeIds.add(t.id);
      targetById.set(t.id, t);
    }

    // Release voices whose vehicles moved out of range or priority pool
    for (let i = 0; i < this.aiVoices.length; i++) {
      const voice = this.aiVoices[i];
      if (voice.assignedId && !activeIds.has(voice.assignedId)) {
        voice.assignedId = null;
      }
      if (voice.assignedId) {
        assignedMap.set(voice.assignedId, voice);
      }
    }

    // Bind new targets to free voice slots (sticky mapping avoids popping)
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (assignedMap.has(target.id)) continue;
      let freeSlot: AiCarVoice | undefined;
      for (let j = 0; j < this.aiVoices.length; j++) {
        if (this.aiVoices[j].assignedId === null) {
          freeSlot = this.aiVoices[j];
          break;
        }
      }
      if (!freeSlot) break;
      freeSlot.assignedId = target.id;
      assignedMap.set(target.id, freeSlot);
    }

    const nyquist = this.ctx.sampleRate * 0.5;
    const maxOscHz = Math.min(8200, nyquist * 0.42);
    const maxFilterHz = Math.min(9500, nyquist * 0.45);

    for (let i = 0; i < this.aiVoices.length; i++) {
      const voice = this.aiVoices[i];
      const idx = voice.slotIndex;
      const ai = voice.assignedId ? targetById.get(voice.assignedId) : undefined;
      if (!ai) {
        this.setParam(`aiGain_${idx}`, voice.gain.gain, 0, now, 0.05, 0, 0.4);
        this.setParam(`aiSecGain_${idx}`, voice.secondaryMix.gain, 0, now, 0.05, 0, 0.4);
        continue;
      }

      const mix: AiVehicleAudioMix = computeAiVehicleAudioMix(ai, {
        playerCabinIsolation: playerIso,
      });

      if (mix.tier === 'culled' || mix.primaryGain <= 0.0005) {
        this.setParam(`aiGain_${idx}`, voice.gain.gain, 0, now, 0.05, 0, 0.4);
        this.setParam(`aiSecGain_${idx}`, voice.secondaryMix.gain, 0, now, 0.05, 0, 0.4);
        continue;
      }

      if (mix.useOptimizedLowCost) {
        // Distant AI car: single low-cost triangle oscillator + coarse smoothed lowpass
        if (!voice.lowCostActive) {
          voice.primaryOsc.type = mix.crankType === 'electric' ? 'sine' : 'triangle';
          voice.lowCostActive = true;
          voice.crankType = null;
        }
        this.setParam(
          `aiPriFreq_${idx}`,
          voice.primaryOsc.frequency,
          mix.primaryFreqHz,
          now,
          0.065,
          20,
          maxOscHz
        );
        this.setParam(`aiSecGain_${idx}`, voice.secondaryMix.gain, 0, now, 0.06, 0, 0.4);
        this.setParam(
          `aiFilter_${idx}`,
          voice.filter.frequency,
          mix.filterCutoffHz,
          now,
          0.065,
          160,
          maxFilterHz
        );
        this.setParam(`aiQ_${idx}`, voice.filter.Q, mix.filterQ, now, 0.07, 0.5, 4);
        if (voice.panner) {
          this.setParam(`aiPan_${idx}`, voice.panner.pan, mix.pan, now, 0.07, -0.9, 0.9);
        }
        this.setParam(`aiGain_${idx}`, voice.gain.gain, mix.primaryGain, now, 0.065, 0, 0.35);
      } else {
        // Near AI car: full character PeriodicWave + secondary harmonic/turbo/EV layer + crisp spatial filter
        if (voice.lowCostActive || voice.crankType !== mix.crankType) {
          const waveSet = this.getOrCreateWaveSet(mix.crankType);
          if (waveSet) {
            voice.primaryOsc.setPeriodicWave(waveSet.main);
            if (mix.crankType === 'diesel' || ai.isTurbocharged || mix.crankType === 'electric') {
              voice.secondaryOsc.type = 'sine';
            } else {
              voice.secondaryOsc.setPeriodicWave(waveSet.harmonic);
            }
          }
          voice.crankType = mix.crankType;
          voice.lowCostActive = false;
        }
        this.setParam(
          `aiPriFreq_${idx}`,
          voice.primaryOsc.frequency,
          mix.primaryFreqHz,
          now,
          0.028,
          20,
          maxOscHz
        );
        this.setParam(
          `aiSecFreq_${idx}`,
          voice.secondaryOsc.frequency,
          mix.secondaryFreqHz,
          now,
          0.032,
          25,
          maxOscHz
        );
        this.setParam(
          `aiSecGain_${idx}`,
          voice.secondaryMix.gain,
          mix.secondaryGain,
          now,
          0.035,
          0,
          0.35
        );
        this.setParam(
          `aiFilter_${idx}`,
          voice.filter.frequency,
          mix.filterCutoffHz,
          now,
          0.032,
          180,
          maxFilterHz
        );
        this.setParam(`aiQ_${idx}`, voice.filter.Q, mix.filterQ, now, 0.04, 0.5, 4);
        if (voice.panner) {
          this.setParam(`aiPan_${idx}`, voice.panner.pan, mix.pan, now, 0.035, -0.9, 0.9);
        }
        this.setParam(`aiGain_${idx}`, voice.gain.gain, mix.primaryGain, now, 0.03, 0, 0.35);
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
      this.intakeSrc?.stop();
      this.turboAirSrc?.stop();
      this.roadSrc?.stop();
      this.skidSrc?.stop();
      this.biteSrc?.stop();
      for (const mOsc of this.musicOscs) {
        mOsc.stop();
      }
      this.musicOscs.length = 0;
      for (const v of this.aiVoices) {
        v.primaryOsc.stop();
        v.secondaryOsc.stop();
      }
      this.aiVoices.length = 0;
      this.waveCache.clear();
      this.paramCache.clear();
      this.voiceBudget.clear();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.unlocked = false;
    this.currentCrankType = null;
  }
}
