import type {
  AiAudioVehicleSnapshot,
  CarId,
  CarPreset,
  EngineSoundProfile,
  EngineSoundType,
  Gear,
} from '../types';

export type CrankArchitecture =
  | 'inline_4'
  | 'inline_6'
  | 'boxer_4'
  | 'rotary_twin'
  | 'diesel'
  | 'electric'
  | 'flat_plane'
  | 'cross_plane'
  | 'odd_fire'
  | 'even_v10'
  | 'flat_6'
  | 'v12_na'
  | 'v12_tt'
  | 'v12_luxury'
  | 'v6_tt_90'
  | 'v6_tt_60';

export interface RpmBandWeights {
  /** Idle combustion pulse & warm crank foundation */
  idle: number;
  /** Low-RPM muscular chest & torque pull */
  low: number;
  /** Mid-RPM collector resonance & exhaust body */
  medium: number;
  /** High-RPM induction roar & open-valve upper harmonics */
  high: number;
  /** Maximum-RPM top-end scream, ram-air & top-speed sustain */
  maximum: number;
}

export interface EngineAcousticParams {
  engineType: EngineSoundType;
  cylinders: 4 | 6 | 8 | 10 | 12;
  crankType: CrankArchitecture;
  isTurbocharged: boolean;
  gatedShifter: boolean;
  firingHz: number;
  bankDetune: number;
  subRatio: number;
  harmonicRatio: number;
  overtoneRatio: number;
  order4Ratio: number;
  bankAGain: number;
  bankBGain: number;
  subGain: number;
  harmonicGain: number;
  overtoneGain: number;
  order4Gain: number;
  lopeHz: number;
  lopeDepth: number;
  exhaustDrive: number;
  filterCutoffHz: number;
  filterQ: number;
  exhaustPeakHz: number;
  exhaustPeakQ: number;
  exhaustPeakGainDb: number;
  secondaryPeakHz: number;
  secondaryPeakQ: number;
  secondaryPeakGainDb: number;
  valveOpenFactor: number;
  intakeGain: number;
  intakeCutoffHz: number;
  turboSpoolLevel: number;
  turboWhistleHz: number;
  turboAirGain: number;
  hybridWhineGain: number;
  hybridWhineHz: number;
  transmissionWhineHz: number;
  transmissionWhineGain: number;
  engineLoad: number;
  overrunLoad: number;
  freeRevFactor: number;
  luggingDepth: number;
  cabinIsolation: number;
  limiterGate: number;
  masterEngineGain: number;
  bandWeights: RpmBandWeights;
  speedNorm: number;
  crankBaseHz: number;
  crankPulses: number;
  overrunPopPitchHz: number;
  overrunPopCount: number;
  overrunPopIntensity: number;
  bovPitchHz: number;
  bovIntensity: number;
}

export interface CarAcousticSpec {
  cylinders: 4 | 6 | 8 | 10 | 12;
  crankType: CrankArchitecture;
  isTurbocharged: boolean;
  gatedShifter: boolean;
  bankDetune: number;
  subRatio: number;
  harmonicRatio: number;
  overtoneRatio: number;
  order4Ratio: number;
  subBase: number;
  harmonicBase: number;
  harmonicSpan: number;
  overtoneBase: number;
  overtoneSpan: number;
  order4Base: number;
  order4Span: number;
  lopeOrderRatio: number;
  lopeDepth: number;
  exhaustDrive: number;
  cutoffMin: number;
  cutoffSpan: number;
  filterQ: number;
  peakBase: number;
  peakSpan: number;
  peakQ: number;
  peakGainDb: number;
  secondaryPeakBase: number;
  secondaryPeakSpan: number;
  secondaryPeakQ: number;
  secondaryPeakGainDb: number;
  valveOpenRpmFrac: number;
  intakeBase: number;
  intakeCutoffBase: number;
  turboWhistleMin: number;
  turboWhistleSpan: number;
  turboAirBase: number;
  hybridWhineBase: number;
  hybridWhineMinHz: number;
  hybridWhineSpanHz: number;
  cabinIsolation: number;
  crankBaseHz: number;
  crankPulses: number;
  overrunPopPitchHz: number;
  overrunPopCount: number;
  overrunPopIntensity: number;
  bovPitchHz: number;
  bovIntensity: number;
}

const CAR_ACOUSTIC_SPECS: Record<CarId, CarAcousticSpec> = {
  // 2026 Veltari Solen R12: 6.0L Twin-Turbo 60deg V12, deep mechanical quad-titanium growl
  veltari_solen: {
    cylinders: 12,
    crankType: 'v12_tt',
    isTurbocharged: true,
    gatedShifter: true,
    bankDetune: 1.006,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.39,
    harmonicBase: 0.13,
    harmonicSpan: 0.19,
    overtoneBase: 0.11,
    overtoneSpan: 0.19,
    order4Base: 0.02,
    order4Span: 0.05,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.04,
    exhaustDrive: 1.18,
    cutoffMin: 230,
    cutoffSpan: 2050,
    filterQ: 2.1,
    peakBase: 460,
    peakSpan: 860,
    peakQ: 2.3,
    peakGainDb: 6.2,
    secondaryPeakBase: 920,
    secondaryPeakSpan: 950,
    secondaryPeakQ: 2.4,
    secondaryPeakGainDb: 3.8,
    valveOpenRpmFrac: 0.38,
    intakeBase: 0.044,
    intakeCutoffBase: 510,
    turboWhistleMin: 2350,
    turboWhistleSpan: 2700,
    turboAirBase: 0.052,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.18,
    crankBaseHz: 145,
    crankPulses: 3,
    overrunPopPitchHz: 310,
    overrunPopCount: 3,
    overrunPopIntensity: 0.72,
    bovPitchHz: 2650,
    bovIntensity: 0.9,
  },

  // 2026 Nordmark Skagen X9: 5.0L 180deg Flat-Plane Twin-Turbo V8, 8,500 RPM + anti-lag air-injection
  nordmark_skagen: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.005,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.25,
    harmonicBase: 0.16,
    harmonicSpan: 0.25,
    overtoneBase: 0.19,
    overtoneSpan: 0.33,
    order4Base: 0.04,
    order4Span: 0.10,
    lopeOrderRatio: 0.5,
    lopeDepth: 0, // Pure flat-plane alternating firing
    exhaustDrive: 1.24,
    cutoffMin: 315,
    cutoffSpan: 3450,
    filterQ: 2.5,
    peakBase: 640,
    peakSpan: 1380,
    peakQ: 2.5,
    peakGainDb: 6.4,
    secondaryPeakBase: 1420,
    secondaryPeakSpan: 1550,
    secondaryPeakQ: 2.6,
    secondaryPeakGainDb: 4.5,
    valveOpenRpmFrac: 0.3,
    intakeBase: 0.064,
    intakeCutoffBase: 620,
    turboWhistleMin: 2750,
    turboWhistleSpan: 3600,
    turboAirBase: 0.085,
    hybridWhineBase: 0.008, // Lightened gear-train mechanical whine
    hybridWhineMinHz: 1450,
    hybridWhineSpanHz: 2600,
    cabinIsolation: 0.12,
    crankBaseHz: 138,
    crankPulses: 3,
    overrunPopPitchHz: 330,
    overrunPopCount: 4,
    overrunPopIntensity: 0.92,
    bovPitchHz: 3900,
    bovIntensity: 1.15,
  },

  // 2026 Bellerive Couronne H12: 7.2L Twin-Scroll V12 (9,000 RPM) + Tri-Motor Hybrid E-Axle
  bellerive_couronne: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0032,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.28,
    harmonicBase: 0.19,
    harmonicSpan: 0.27,
    overtoneBase: 0.21,
    overtoneSpan: 0.34,
    order4Base: 0.05,
    order4Span: 0.11,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.14, // Twin-scroll V12 low-RPM bass cadence tapering cleanly at high RPM
    exhaustDrive: 1.28,
    cutoffMin: 365,
    cutoffSpan: 4100,
    filterQ: 2.5,
    peakBase: 860,
    peakSpan: 1700,
    peakQ: 2.5,
    peakGainDb: 6.5,
    secondaryPeakBase: 1650,
    secondaryPeakSpan: 1700,
    secondaryPeakQ: 2.6,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.075,
    intakeCutoffBase: 810,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.022, // Tri-motor e-axle inverter whine
    hybridWhineMinHz: 1650,
    hybridWhineSpanHz: 3400,
    cabinIsolation: 0.2,
    crankBaseHz: 182,
    crankPulses: 3,
    overrunPopPitchHz: 410,
    overrunPopCount: 3,
    overrunPopIntensity: 0.78,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Valcaro Breva H12: 6.2L NA 60deg V12 (9,250 RPM) + Tri-Motor Hybrid, fierce Como rasp & crackles
  valcaro_breva: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0062,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.33,
    harmonicBase: 0.17,
    harmonicSpan: 0.29,
    overtoneBase: 0.21,
    overtoneSpan: 0.37,
    order4Base: 0.06,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.05,
    exhaustDrive: 1.48,
    cutoffMin: 400,
    cutoffSpan: 4050,
    filterQ: 3.0,
    peakBase: 940,
    peakSpan: 1800,
    peakQ: 3.1,
    peakGainDb: 7.6,
    secondaryPeakBase: 1720,
    secondaryPeakSpan: 1850,
    secondaryPeakQ: 2.8,
    secondaryPeakGainDb: 5.0,
    valveOpenRpmFrac: 0.28,
    intakeBase: 0.066,
    intakeCutoffBase: 710,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.018,
    hybridWhineMinHz: 1550,
    hybridWhineSpanHz: 3100,
    cabinIsolation: 0.1,
    crankBaseHz: 170,
    crankPulses: 3,
    overrunPopPitchHz: 345,
    overrunPopCount: 5,
    overrunPopIntensity: 1.25,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Veltari Rubino V12: 6.5L NA 65deg V12 (9,500 RPM), pure singing metallic crescendo
  veltari_rubino: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: true,
    bankDetune: 1.0026,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.21,
    harmonicSpan: 0.31,
    overtoneBase: 0.26,
    overtoneSpan: 0.39,
    order4Base: 0.07,
    order4Span: 0.13,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.18,
    cutoffMin: 420,
    cutoffSpan: 4250,
    filterQ: 2.8,
    peakBase: 1080,
    peakSpan: 1920,
    peakQ: 3.0,
    peakGainDb: 7.4,
    secondaryPeakBase: 1980,
    secondaryPeakSpan: 1950,
    secondaryPeakQ: 2.9,
    secondaryPeakGainDb: 5.2,
    valveOpenRpmFrac: 0.32,
    intakeBase: 0.06,
    intakeCutoffBase: 760,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.08,
    crankBaseHz: 176,
    crankPulses: 3,
    overrunPopPitchHz: 405,
    overrunPopCount: 3,
    overrunPopIntensity: 0.85,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Morven Severn 740: 4.0L TT Flat-Plane V8 tuned specifically for 8th-order harmonics & Intake Sound Generator
  morven_severn: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0, // 8th-order engine harmonic prominence
    order4Ratio: 3.0,
    subBase: 0.22, // Suppressed muddy lower orders for crisp flat-plane timbre
    harmonicBase: 0.15,
    harmonicSpan: 0.22,
    overtoneBase: 0.22,
    overtoneSpan: 0.34,
    order4Base: 0.05,
    order4Span: 0.11,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.14,
    cutoffMin: 330,
    cutoffSpan: 3300,
    filterQ: 2.4,
    peakBase: 690,
    peakSpan: 1380,
    peakQ: 2.4,
    peakGainDb: 6.2,
    secondaryPeakBase: 1220,
    secondaryPeakSpan: 1750,
    secondaryPeakQ: 2.8,
    secondaryPeakGainDb: 5.4,
    valveOpenRpmFrac: 0.35,
    intakeBase: 0.062, // Mechanical diaphragm intake channel
    intakeCutoffBase: 640,
    turboWhistleMin: 2850,
    turboWhistleSpan: 3250,
    turboAirBase: 0.058,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.14,
    crankBaseHz: 142,
    crankPulses: 3,
    overrunPopPitchHz: 340,
    overrunPopCount: 3,
    overrunPopIntensity: 0.85,
    bovPitchHz: 3500,
    bovIntensity: 1.0,
  },

  // Tauern Karst-6 Track: 4.2L NA Opposed Flat-6 (8,800 RPM), ITB bark + metallic cup-car wail
  tauern_karst6: {
    cylinders: 6,
    crankType: 'flat_6',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.012,
    subRatio: 0.5,
    harmonicRatio: 2.0,
    overtoneRatio: 3.0,
    order4Ratio: 4.0,
    subBase: 0.32,
    harmonicBase: 0.21,
    harmonicSpan: 0.29,
    overtoneBase: 0.16,
    overtoneSpan: 0.36,
    order4Base: 0.04,
    order4Span: 0.11,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.14, // Opposed-bank cadence at low RPM
    exhaustDrive: 1.24,
    cutoffMin: 340,
    cutoffSpan: 3900,
    filterQ: 2.8,
    peakBase: 710,
    peakSpan: 1620,
    peakQ: 2.9,
    peakGainDb: 7.0,
    secondaryPeakBase: 1450,
    secondaryPeakSpan: 1750,
    secondaryPeakQ: 2.7,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.32,
    intakeBase: 0.078, // Six individual throttle bodies
    intakeCutoffBase: 690,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.012, // Solid-lifter valvetrain / mechanical cam whine
    hybridWhineMinHz: 1350,
    hybridWhineSpanHz: 2400,
    cabinIsolation: 0.06,
    crankBaseHz: 122,
    crankPulses: 4,
    overrunPopPitchHz: 380,
    overrunPopCount: 2,
    overrunPopIntensity: 0.72,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Morven Stratum R12: 6.5L NA V12 (10,500+ RPM) + KERS Hybrid, brutal prototype intake + straight-cut gear whine
  morven_stratum: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0024,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.21,
    harmonicBase: 0.23,
    harmonicSpan: 0.33,
    overtoneBase: 0.27,
    overtoneSpan: 0.43,
    order4Base: 0.08,
    order4Span: 0.16,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.46,
    cutoffMin: 480,
    cutoffSpan: 5000,
    filterQ: 3.2,
    peakBase: 1200,
    peakSpan: 2200,
    peakQ: 3.2,
    peakGainDb: 8.0,
    secondaryPeakBase: 2150,
    secondaryPeakSpan: 2200,
    secondaryPeakQ: 2.8,
    secondaryPeakGainDb: 5.8,
    valveOpenRpmFrac: 0.2,
    intakeBase: 0.09,
    intakeCutoffBase: 910,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.036, // Signature straight-cut transaxle gearbox + KERS motor whine
    hybridWhineMinHz: 1750,
    hybridWhineSpanHz: 3950,
    cabinIsolation: 0.0, // Raw carbon monocoque cockpit
    crankBaseHz: 196,
    crankPulses: 3,
    overrunPopPitchHz: 460,
    overrunPopCount: 3,
    overrunPopIntensity: 1.05,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Nordmark Kalmar V12: 3.9L NA V12 (12,100 RPM), pure formula-inspired shriek + gated titanium shifter
  nordmark_kalmar: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: true,
    bankDetune: 1.0018,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.18,
    harmonicBase: 0.22,
    harmonicSpan: 0.35,
    overtoneBase: 0.28,
    overtoneSpan: 0.46,
    order4Base: 0.09,
    order4Span: 0.17,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.08, // Clean crystalline harmonic shriek
    cutoffMin: 500,
    cutoffSpan: 5400,
    filterQ: 3.1,
    peakBase: 1280,
    peakSpan: 2350,
    peakQ: 3.1,
    peakGainDb: 7.6,
    secondaryPeakBase: 2300,
    secondaryPeakSpan: 2300,
    secondaryPeakQ: 3.0,
    secondaryPeakGainDb: 5.5,
    valveOpenRpmFrac: 0.24,
    intakeBase: 0.086, // Roof-mounted Direct Induction Sound System
    intakeCutoffBase: 940,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.018, // Ground-suction unit + gear-driven cams
    hybridWhineMinHz: 1850,
    hybridWhineSpanHz: 3500,
    cabinIsolation: 0.05,
    crankBaseHz: 208,
    crankPulses: 3,
    overrunPopPitchHz: 485,
    overrunPopCount: 2,
    overrunPopIntensity: 0.78,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Veltari Astrale H12: 6.1L NA 65deg V12 + Kinetic Hybrid, soaring scream + e-motor assist
  veltari_astrale: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0028,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.20,
    harmonicSpan: 0.31,
    overtoneBase: 0.25,
    overtoneSpan: 0.39,
    order4Base: 0.07,
    order4Span: 0.13,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.22,
    cutoffMin: 410,
    cutoffSpan: 4200,
    filterQ: 2.9,
    peakBase: 1040,
    peakSpan: 1900,
    peakQ: 3.0,
    peakGainDb: 7.3,
    secondaryPeakBase: 1920,
    secondaryPeakSpan: 1900,
    secondaryPeakQ: 2.8,
    secondaryPeakGainDb: 5.0,
    valveOpenRpmFrac: 0.3,
    intakeBase: 0.062,
    intakeCutoffBase: 760,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.014,
    hybridWhineMinHz: 1500,
    hybridWhineSpanHz: 2900,
    cabinIsolation: 0.1,
    crankBaseHz: 174,
    crankPulses: 3,
    overrunPopPitchHz: 410,
    overrunPopCount: 3,
    overrunPopIntensity: 0.88,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Morven Cairn H8: 4.2L TT Flat-Plane V8 Hybrid, ferocious boost + wastegate hiss + e-motor fill
  morven_cairn: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.006,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.26,
    harmonicBase: 0.15,
    harmonicSpan: 0.23,
    overtoneBase: 0.19,
    overtoneSpan: 0.31,
    order4Base: 0.04,
    order4Span: 0.09,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.26,
    cutoffMin: 325,
    cutoffSpan: 3250,
    filterQ: 2.5,
    peakBase: 660,
    peakSpan: 1320,
    peakQ: 2.4,
    peakGainDb: 6.3,
    secondaryPeakBase: 1300,
    secondaryPeakSpan: 1550,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.5,
    valveOpenRpmFrac: 0.3,
    intakeBase: 0.058,
    intakeCutoffBase: 620,
    turboWhistleMin: 2750,
    turboWhistleSpan: 3400,
    turboAirBase: 0.08,
    hybridWhineBase: 0.02,
    hybridWhineMinHz: 1600,
    hybridWhineSpanHz: 3100,
    cabinIsolation: 0.1,
    crankBaseHz: 144,
    crankPulses: 3,
    overrunPopPitchHz: 345,
    overrunPopCount: 4,
    overrunPopIntensity: 0.96,
    bovPitchHz: 3650,
    bovIntensity: 1.15,
  },

  // Tauern Grat-9 H8: 4.4L NA 180deg Flat-Plane V8 Hybrid with Rear-Deck Slot Extractor (9,000 RPM)
  tauern_grat9: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0038,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.19,
    harmonicSpan: 0.30,
    overtoneBase: 0.24,
    overtoneSpan: 0.36,
    order4Base: 0.06,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.24,
    cutoffMin: 375,
    cutoffSpan: 4100,
    filterQ: 2.8,
    peakBase: 920,
    peakSpan: 1760,
    peakQ: 2.9,
    peakGainDb: 7.2,
    secondaryPeakBase: 1750,
    secondaryPeakSpan: 1850,
    secondaryPeakQ: 2.8,
    secondaryPeakGainDb: 5.4,
    valveOpenRpmFrac: 0.26,
    intakeBase: 0.076, // Top-exit exhaust sits inches behind driver's head
    intakeCutoffBase: 760,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0.024, // Dual electric axle motors
    hybridWhineMinHz: 1700,
    hybridWhineSpanHz: 3300,
    cabinIsolation: 0.06,
    crankBaseHz: 152,
    crankPulses: 3,
    overrunPopPitchHz: 395,
    overrunPopCount: 3,
    overrunPopIntensity: 0.9,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Caldera Mojave F9: 6.6L Twin-Turbo Cross-Plane Pushrod V8, colossal low-end rumble & boost surge
  caldera_mojave: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.015,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.44,
    harmonicBase: 0.11,
    harmonicSpan: 0.18,
    overtoneBase: 0.12,
    overtoneSpan: 0.22,
    order4Base: 0.02,
    order4Span: 0.05,
    lopeOrderRatio: 0.25, // Signature 90deg cross-plane V8 lope
    lopeDepth: 0.38,
    exhaustDrive: 1.38,
    cutoffMin: 225,
    cutoffSpan: 2650,
    filterQ: 2.1,
    peakBase: 430,
    peakSpan: 980,
    peakQ: 2.0,
    peakGainDb: 6.6,
    secondaryPeakBase: 860,
    secondaryPeakSpan: 1020,
    secondaryPeakQ: 2.1,
    secondaryPeakGainDb: 3.6,
    valveOpenRpmFrac: 0.32,
    intakeBase: 0.058,
    intakeCutoffBase: 480,
    turboWhistleMin: 2350,
    turboWhistleSpan: 3350,
    turboAirBase: 0.072,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.1,
    crankBaseHz: 108,
    crankPulses: 4,
    overrunPopPitchHz: 235,
    overrunPopCount: 4,
    overrunPopIntensity: 1.15,
    bovPitchHz: 2750,
    bovIntensity: 1.1,
  },

  // Tauern Kamm V10: 5.4L NA 68deg Motorsport V10 + walnut gated manual
  tauern_kamm: {
    cylinders: 10,
    crankType: 'even_v10',
    isTurbocharged: false,
    gatedShifter: true,
    bankDetune: 1.0036,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.22,
    harmonicSpan: 0.31,
    overtoneBase: 0.24,
    overtoneSpan: 0.38,
    order4Base: 0.06,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.14,
    cutoffMin: 400,
    cutoffSpan: 4300,
    filterQ: 3.0,
    peakBase: 1020,
    peakSpan: 1920,
    peakQ: 3.1,
    peakGainDb: 7.5,
    secondaryPeakBase: 1950,
    secondaryPeakSpan: 1900,
    secondaryPeakQ: 2.9,
    secondaryPeakGainDb: 5.2,
    valveOpenRpmFrac: 0.28,
    intakeBase: 0.07,
    intakeCutoffBase: 780,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.08,
    crankBaseHz: 168,
    crankPulses: 3,
    overrunPopPitchHz: 415,
    overrunPopCount: 2,
    overrunPopIntensity: 0.72,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Kurogane Raijin V10: 4.8L NA 72deg Even-Fire V10 with carbon surge-tank acoustic tuning
  kurogane_raijin: {
    cylinders: 10,
    crankType: 'even_v10',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0018,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.20,
    harmonicBase: 0.24,
    harmonicSpan: 0.34,
    overtoneBase: 0.28,
    overtoneSpan: 0.42,
    order4Base: 0.08,
    order4Span: 0.15,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.06, // Pure harmonic wind-instrument resonance
    cutoffMin: 440,
    cutoffSpan: 4650,
    filterQ: 3.3,
    peakBase: 1120,
    peakSpan: 2100,
    peakQ: 3.4,
    peakGainDb: 8.0,
    secondaryPeakBase: 2250, // Surge-tank secondary acoustic formant
    secondaryPeakSpan: 2000,
    secondaryPeakQ: 3.4,
    secondaryPeakGainDb: 6.8,
    valveOpenRpmFrac: 0.25,
    intakeBase: 0.078,
    intakeCutoffBase: 860,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.12,
    crankBaseHz: 180,
    crankPulses: 3,
    overrunPopPitchHz: 445,
    overrunPopCount: 2,
    overrunPopIntensity: 0.65,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Valcaro Saetta R10: 5.0L NA 90deg Odd-Fire (54/90deg split-pin) V10 jagged snarl + loud overruns
  valcaro_saetta: {
    cylinders: 10,
    crankType: 'odd_fire',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0072,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.32,
    harmonicBase: 0.19,
    harmonicSpan: 0.28,
    overtoneBase: 0.22,
    overtoneSpan: 0.35,
    order4Base: 0.06,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.26, // Jagged 54/90deg odd-fire pulse
    exhaustDrive: 1.44,
    cutoffMin: 375,
    cutoffSpan: 3950,
    filterQ: 2.9,
    peakBase: 900,
    peakSpan: 1720,
    peakQ: 2.9,
    peakGainDb: 7.4,
    secondaryPeakBase: 1620,
    secondaryPeakSpan: 1650,
    secondaryPeakQ: 2.7,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.28,
    intakeBase: 0.068,
    intakeCutoffBase: 710,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.05,
    crankBaseHz: 160,
    crankPulses: 3,
    overrunPopPitchHz: 345,
    overrunPopCount: 5,
    overrunPopIntensity: 1.3,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Caldera Redrock LM6: 3.8L Twin-Turbo 60deg V6, boost-heavy growl + prominent compressor air rush
  caldera_redrock: {
    cylinders: 6,
    crankType: 'v6_tt_60',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0085,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.35,
    harmonicBase: 0.14,
    harmonicSpan: 0.22,
    overtoneBase: 0.15,
    overtoneSpan: 0.25,
    order4Base: 0.03,
    order4Span: 0.07,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.05,
    exhaustDrive: 1.18,
    cutoffMin: 265,
    cutoffSpan: 2700,
    filterQ: 2.2,
    peakBase: 510,
    peakSpan: 1050,
    peakQ: 2.2,
    peakGainDb: 6.0,
    secondaryPeakBase: 1080,
    secondaryPeakSpan: 1120,
    secondaryPeakQ: 2.3,
    secondaryPeakGainDb: 3.8,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.058,
    intakeCutoffBase: 540,
    turboWhistleMin: 2600,
    turboWhistleSpan: 3150,
    turboAirBase: 0.075,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.12,
    crankBaseHz: 118,
    crankPulses: 4,
    overrunPopPitchHz: 300,
    overrunPopCount: 3,
    overrunPopIntensity: 0.85,
    bovPitchHz: 3350,
    bovIntensity: 1.05,
  },

  // Caldera Riptide V8: 5.5L NA 180deg Flat-Plane V8 (8,600 RPM), endurance-class metallic wail
  caldera_riptide: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.26,
    harmonicBase: 0.19,
    harmonicSpan: 0.29,
    overtoneBase: 0.23,
    overtoneSpan: 0.35,
    order4Base: 0.05,
    order4Span: 0.11,
    lopeOrderRatio: 0.5,
    lopeDepth: 0, // Pure flat-plane crank
    exhaustDrive: 1.26,
    cutoffMin: 355,
    cutoffSpan: 3850,
    filterQ: 2.8,
    peakBase: 850,
    peakSpan: 1620,
    peakQ: 2.8,
    peakGainDb: 7.0,
    secondaryPeakBase: 1600,
    secondaryPeakSpan: 1650,
    secondaryPeakQ: 2.7,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.3,
    intakeBase: 0.068,
    intakeCutoffBase: 710,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.12,
    crankBaseHz: 146,
    crankPulses: 3,
    overrunPopPitchHz: 375,
    overrunPopCount: 3,
    overrunPopIntensity: 0.92,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Eisenhart Sturm R8: 4.0L Twin-Turbo 180deg Flat-Plane V8
  eisenhart_sturm: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0065,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.27,
    harmonicBase: 0.16,
    harmonicSpan: 0.24,
    overtoneBase: 0.18,
    overtoneSpan: 0.29,
    order4Base: 0.04,
    order4Span: 0.09,
    lopeOrderRatio: 0.5,
    lopeDepth: 0, // Flat-plane crank
    exhaustDrive: 1.32,
    cutoffMin: 300,
    cutoffSpan: 3050,
    filterQ: 2.4,
    peakBase: 580,
    peakSpan: 1240,
    peakQ: 2.4,
    peakGainDb: 6.4,
    secondaryPeakBase: 1220,
    secondaryPeakSpan: 1350,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.4,
    valveOpenRpmFrac: 0.3,
    intakeBase: 0.056,
    intakeCutoffBase: 570,
    turboWhistleMin: 2500,
    turboWhistleSpan: 3050,
    turboAirBase: 0.062,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.12,
    crankBaseHz: 132,
    crankPulses: 3,
    overrunPopPitchHz: 305,
    overrunPopCount: 4,
    overrunPopIntensity: 1.1,
    bovPitchHz: 3150,
    bovIntensity: 0.95,
  },

  // Veltari Svelto V6: 3.0L Twin-Turbo 90deg V6, uneven 90deg crank cadence + pre-chamber mechanical edge
  veltari_svelto: {
    cylinders: 6,
    crankType: 'v6_tt_90',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.009,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.32,
    harmonicBase: 0.16,
    harmonicSpan: 0.24,
    overtoneBase: 0.18,
    overtoneSpan: 0.29,
    order4Base: 0.04,
    order4Span: 0.08,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.19, // 90deg V6 uneven firing character
    exhaustDrive: 1.24,
    cutoffMin: 295,
    cutoffSpan: 3000,
    filterQ: 2.5,
    peakBase: 600,
    peakSpan: 1220,
    peakQ: 2.4,
    peakGainDb: 6.2,
    secondaryPeakBase: 1280,
    secondaryPeakSpan: 1300,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.2,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.056,
    intakeCutoffBase: 580,
    turboWhistleMin: 2650,
    turboWhistleSpan: 3150,
    turboAirBase: 0.058,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.16,
    crankBaseHz: 124,
    crankPulses: 3,
    overrunPopPitchHz: 330,
    overrunPopCount: 3,
    overrunPopIntensity: 0.85,
    bovPitchHz: 3400,
    bovIntensity: 0.95,
  },

  // Margrave Palladian V12: 6.75L TT V12, acoustic sanctuary near-silent velvet torque
  margrave_palladian: {
    cylinders: 12,
    crankType: 'v12_luxury',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0012,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.34,
    harmonicBase: 0.05,
    harmonicSpan: 0.08,
    overtoneBase: 0.03,
    overtoneSpan: 0.06,
    order4Base: 0,
    order4Span: 0.02,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 0.42, // Ultra-clean low-distortion silk
    cutoffMin: 145,
    cutoffSpan: 950,
    filterQ: 1.3,
    peakBase: 290,
    peakSpan: 420,
    peakQ: 1.3,
    peakGainDb: 2.2,
    secondaryPeakBase: 580,
    secondaryPeakSpan: 420,
    secondaryPeakQ: 1.3,
    secondaryPeakGainDb: 1.0,
    valveOpenRpmFrac: 0.72,
    intakeBase: 0.012,
    intakeCutoffBase: 320,
    turboWhistleMin: 2150,
    turboWhistleSpan: 850,
    turboAirBase: 0.01,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.9,
    crankBaseHz: 105,
    crankPulses: 2,
    overrunPopPitchHz: 220,
    overrunPopCount: 0,
    overrunPopIntensity: 0,
    bovPitchHz: 2100,
    bovIntensity: 0.12,
  },

  // Margrave Nocturne V12: 6.75L TT V12, discreet dark velvet warmth
  margrave_nocturne: {
    cylinders: 12,
    crankType: 'v12_luxury',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0016,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.35,
    harmonicBase: 0.07,
    harmonicSpan: 0.11,
    overtoneBase: 0.05,
    overtoneSpan: 0.09,
    order4Base: 0.01,
    order4Span: 0.03,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 0.48,
    cutoffMin: 165,
    cutoffSpan: 1150,
    filterQ: 1.5,
    peakBase: 340,
    peakSpan: 510,
    peakQ: 1.5,
    peakGainDb: 2.9,
    secondaryPeakBase: 640,
    secondaryPeakSpan: 500,
    secondaryPeakQ: 1.4,
    secondaryPeakGainDb: 1.4,
    valveOpenRpmFrac: 0.64,
    intakeBase: 0.016,
    intakeCutoffBase: 360,
    turboWhistleMin: 2200,
    turboWhistleSpan: 1050,
    turboAirBase: 0.014,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.85,
    crankBaseHz: 110,
    crankPulses: 2,
    overrunPopPitchHz: 240,
    overrunPopCount: 0,
    overrunPopIntensity: 0,
    bovPitchHz: 2150,
    bovIntensity: 0.15,
  },

  // Margrave Bastion V12: 6.75L TT V12, acoustic sanctuary cabin isolation
  margrave_bastion: {
    cylinders: 12,
    crankType: 'v12_luxury',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0014,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.35,
    harmonicBase: 0.06,
    harmonicSpan: 0.09,
    overtoneBase: 0.04,
    overtoneSpan: 0.07,
    order4Base: 0,
    order4Span: 0.02,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 0.45,
    cutoffMin: 155,
    cutoffSpan: 1020,
    filterQ: 1.4,
    peakBase: 310,
    peakSpan: 450,
    peakQ: 1.4,
    peakGainDb: 2.5,
    secondaryPeakBase: 600,
    secondaryPeakSpan: 440,
    secondaryPeakQ: 1.3,
    secondaryPeakGainDb: 1.2,
    valveOpenRpmFrac: 0.68,
    intakeBase: 0.014,
    intakeCutoffBase: 340,
    turboWhistleMin: 2160,
    turboWhistleSpan: 920,
    turboAirBase: 0.012,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.89,
    crankBaseHz: 106,
    crankPulses: 2,
    overrunPopPitchHz: 225,
    overrunPopCount: 0,
    overrunPopIntensity: 0,
    bovPitchHz: 2100,
    bovIntensity: 0.14,
  },

  // Eisenhart Archon V12: 6.0L Twin-Turbo V12, effortless cushioned autobahn hush
  eisenhart_archon: {
    cylinders: 12,
    crankType: 'v12_luxury',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0015,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.34,
    harmonicBase: 0.07,
    harmonicSpan: 0.12,
    overtoneBase: 0.06,
    overtoneSpan: 0.10,
    order4Base: 0.01,
    order4Span: 0.03,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 0.5,
    cutoffMin: 170,
    cutoffSpan: 1250,
    filterQ: 1.5,
    peakBase: 360,
    peakSpan: 560,
    peakQ: 1.6,
    peakGainDb: 3.2,
    secondaryPeakBase: 680,
    secondaryPeakSpan: 540,
    secondaryPeakQ: 1.5,
    secondaryPeakGainDb: 1.6,
    valveOpenRpmFrac: 0.62,
    intakeBase: 0.018,
    intakeCutoffBase: 380,
    turboWhistleMin: 2250,
    turboWhistleSpan: 1150,
    turboAirBase: 0.016,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.84,
    crankBaseHz: 114,
    crankPulses: 2,
    overrunPopPitchHz: 250,
    overrunPopCount: 0,
    overrunPopIntensity: 0,
    bovPitchHz: 2200,
    bovIntensity: 0.18,
  },

  // Eisenhart Colossus V8: 4.0L Twin-Turbo Cross-Plane V8, deeply muted acoustic lounge
  eisenhart_colossus: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.35,
    harmonicBase: 0.07,
    harmonicSpan: 0.11,
    overtoneBase: 0.06,
    overtoneSpan: 0.10,
    order4Base: 0.01,
    order4Span: 0.02,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.16,
    exhaustDrive: 0.54,
    cutoffMin: 175,
    cutoffSpan: 1200,
    filterQ: 1.5,
    peakBase: 340,
    peakSpan: 540,
    peakQ: 1.5,
    peakGainDb: 3.0,
    secondaryPeakBase: 670,
    secondaryPeakSpan: 510,
    secondaryPeakQ: 1.5,
    secondaryPeakGainDb: 1.5,
    valveOpenRpmFrac: 0.64,
    intakeBase: 0.018,
    intakeCutoffBase: 380,
    turboWhistleMin: 2240,
    turboWhistleSpan: 1100,
    turboAirBase: 0.016,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.85,
    crankBaseHz: 112,
    crankPulses: 2,
    overrunPopPitchHz: 245,
    overrunPopCount: 0,
    overrunPopIntensity: 0,
    bovPitchHz: 2200,
    bovIntensity: 0.16,
  },

  // Margrave Belgravia V8: 4.0L Twin-Turbo Cross-Plane V8 PHEV (771 hp) + acoustic glass
  margrave_belgravia: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.009,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.37,
    harmonicBase: 0.10,
    harmonicSpan: 0.16,
    overtoneBase: 0.09,
    overtoneSpan: 0.17,
    order4Base: 0.01,
    order4Span: 0.04,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.24,
    exhaustDrive: 0.88,
    cutoffMin: 215,
    cutoffSpan: 1950,
    filterQ: 1.9,
    peakBase: 410,
    peakSpan: 820,
    peakQ: 1.9,
    peakGainDb: 4.5,
    secondaryPeakBase: 820,
    secondaryPeakSpan: 860,
    secondaryPeakQ: 1.8,
    secondaryPeakGainDb: 2.6,
    valveOpenRpmFrac: 0.52, // Acoustic luxury cruise until Sport throttle opens valves
    intakeBase: 0.032,
    intakeCutoffBase: 450,
    turboWhistleMin: 2320,
    turboWhistleSpan: 2050,
    turboAirBase: 0.036,
    hybridWhineBase: 0.011, // PHEV e-motor undertone
    hybridWhineMinHz: 1350,
    hybridWhineSpanHz: 2100,
    cabinIsolation: 0.68,
    crankBaseHz: 116,
    crankPulses: 3,
    overrunPopPitchHz: 260,
    overrunPopCount: 2,
    overrunPopIntensity: 0.45,
    bovPitchHz: 2500,
    bovIntensity: 0.42,
  },

  // Margrave Savile W12: 6.0L Twin-Turbo W12, acoustic laminated glass + refined velvet surge
  margrave_savile: {
    cylinders: 12,
    crankType: 'v12_luxury',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0024,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.36,
    harmonicBase: 0.09,
    harmonicSpan: 0.14,
    overtoneBase: 0.08,
    overtoneSpan: 0.13,
    order4Base: 0.01,
    order4Span: 0.03,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 0.66,
    cutoffMin: 185,
    cutoffSpan: 1550,
    filterQ: 1.7,
    peakBase: 390,
    peakSpan: 680,
    peakQ: 1.7,
    peakGainDb: 3.8,
    secondaryPeakBase: 760,
    secondaryPeakSpan: 690,
    secondaryPeakQ: 1.6,
    secondaryPeakGainDb: 2.0,
    valveOpenRpmFrac: 0.56,
    intakeBase: 0.024,
    intakeCutoffBase: 420,
    turboWhistleMin: 2290,
    turboWhistleSpan: 1550,
    turboAirBase: 0.025,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.78,
    crankBaseHz: 114,
    crankPulses: 2,
    overrunPopPitchHz: 255,
    overrunPopCount: 1,
    overrunPopIntensity: 0.25,
    bovPitchHz: 2350,
    bovIntensity: 0.28,
  },

  // Margrave Henley GT: 4.0L Twin-Turbo Cross-Plane V8 PHEV (771 hp)
  margrave_henley: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.011,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.38,
    harmonicBase: 0.11,
    harmonicSpan: 0.18,
    overtoneBase: 0.11,
    overtoneSpan: 0.20,
    order4Base: 0.02,
    order4Span: 0.05,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.28,
    exhaustDrive: 0.98,
    cutoffMin: 235,
    cutoffSpan: 2250,
    filterQ: 2.0,
    peakBase: 450,
    peakSpan: 920,
    peakQ: 2.0,
    peakGainDb: 5.0,
    secondaryPeakBase: 890,
    secondaryPeakSpan: 950,
    secondaryPeakQ: 2.0,
    secondaryPeakGainDb: 3.1,
    valveOpenRpmFrac: 0.45,
    intakeBase: 0.038,
    intakeCutoffBase: 480,
    turboWhistleMin: 2380,
    turboWhistleSpan: 2250,
    turboAirBase: 0.042,
    hybridWhineBase: 0.012,
    hybridWhineMinHz: 1380,
    hybridWhineSpanHz: 2200,
    cabinIsolation: 0.48,
    crankBaseHz: 118,
    crankPulses: 3,
    overrunPopPitchHz: 270,
    overrunPopCount: 2,
    overrunPopIntensity: 0.6,
    bovPitchHz: 2600,
    bovIntensity: 0.55,
  },

  // Morven Cambria V8: 4.0L Twin-Turbo Cross-Plane V8, deep guttural bass growl
  morven_cambria: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.012,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.39,
    harmonicBase: 0.12,
    harmonicSpan: 0.19,
    overtoneBase: 0.12,
    overtoneSpan: 0.22,
    order4Base: 0.02,
    order4Span: 0.05,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.3,
    exhaustDrive: 1.08,
    cutoffMin: 245,
    cutoffSpan: 2550,
    filterQ: 2.1,
    peakBase: 460,
    peakSpan: 1020,
    peakQ: 2.2,
    peakGainDb: 5.6,
    secondaryPeakBase: 940,
    secondaryPeakSpan: 1050,
    secondaryPeakQ: 2.1,
    secondaryPeakGainDb: 3.4,
    valveOpenRpmFrac: 0.38,
    intakeBase: 0.044,
    intakeCutoffBase: 510,
    turboWhistleMin: 2450,
    turboWhistleSpan: 2500,
    turboAirBase: 0.048,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.34,
    crankBaseHz: 122,
    crankPulses: 3,
    overrunPopPitchHz: 285,
    overrunPopCount: 3,
    overrunPopIntensity: 0.78,
    bovPitchHz: 2750,
    bovIntensity: 0.68,
  },

  // Veltari Lario GT: 3.9L Twin-Turbo Flat-Plane V8, GPF-damped elegance opening into crisp flat-plane edge
  veltari_lario: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0055,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.26,
    harmonicBase: 0.15,
    harmonicSpan: 0.23,
    overtoneBase: 0.18,
    overtoneSpan: 0.29,
    order4Base: 0.04,
    order4Span: 0.08,
    lopeOrderRatio: 0.5,
    lopeDepth: 0, // Flat-plane crank
    exhaustDrive: 0.96,
    cutoffMin: 305,
    cutoffSpan: 3100,
    filterQ: 2.4,
    peakBase: 670,
    peakSpan: 1320,
    peakQ: 2.5,
    peakGainDb: 5.9,
    secondaryPeakBase: 1320,
    secondaryPeakSpan: 1350,
    secondaryPeakQ: 2.4,
    secondaryPeakGainDb: 4.1,
    valveOpenRpmFrac: 0.45,
    intakeBase: 0.048,
    intakeCutoffBase: 600,
    turboWhistleMin: 2600,
    turboWhistleSpan: 2700,
    turboAirBase: 0.045,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.36,
    crankBaseHz: 140,
    crankPulses: 3,
    overrunPopPitchHz: 340,
    overrunPopCount: 2,
    overrunPopIntensity: 0.62,
    bovPitchHz: 3050,
    bovIntensity: 0.65,
  },

  // Tauern Brenner E8: 4.0L TT Cross-Plane V8 PHEV (785 hp)
  tauern_brenner: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0095,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.35,
    harmonicBase: 0.11,
    harmonicSpan: 0.17,
    overtoneBase: 0.11,
    overtoneSpan: 0.20,
    order4Base: 0.02,
    order4Span: 0.04,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.24,
    exhaustDrive: 0.94,
    cutoffMin: 235,
    cutoffSpan: 2350,
    filterQ: 2.0,
    peakBase: 470,
    peakSpan: 950,
    peakQ: 2.1,
    peakGainDb: 5.1,
    secondaryPeakBase: 920,
    secondaryPeakSpan: 960,
    secondaryPeakQ: 2.0,
    secondaryPeakGainDb: 2.9,
    valveOpenRpmFrac: 0.46,
    intakeBase: 0.036,
    intakeCutoffBase: 500,
    turboWhistleMin: 2400,
    turboWhistleSpan: 2300,
    turboAirBase: 0.04,
    hybridWhineBase: 0.011,
    hybridWhineMinHz: 1400,
    hybridWhineSpanHz: 2150,
    cabinIsolation: 0.62,
    crankBaseHz: 120,
    crankPulses: 3,
    overrunPopPitchHz: 275,
    overrunPopCount: 2,
    overrunPopIntensity: 0.55,
    bovPitchHz: 2700,
    bovIntensity: 0.5,
  },

  // Eisenhart Greif V8: 4.4L Twin-Turbo Cross-Plane V8, dark booming baritone + sport exhaust cracks
  eisenhart_greif: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0125,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.40,
    harmonicBase: 0.12,
    harmonicSpan: 0.18,
    overtoneBase: 0.12,
    overtoneSpan: 0.22,
    order4Base: 0.02,
    order4Span: 0.05,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.32,
    exhaustDrive: 1.16,
    cutoffMin: 240,
    cutoffSpan: 2500,
    filterQ: 2.2,
    peakBase: 465,
    peakSpan: 1020,
    peakQ: 2.2,
    peakGainDb: 5.8,
    secondaryPeakBase: 940,
    secondaryPeakSpan: 1050,
    secondaryPeakQ: 2.2,
    secondaryPeakGainDb: 3.5,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.042,
    intakeCutoffBase: 510,
    turboWhistleMin: 2420,
    turboWhistleSpan: 2550,
    turboAirBase: 0.048,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.35,
    crankBaseHz: 118,
    crankPulses: 3,
    overrunPopPitchHz: 275,
    overrunPopCount: 4,
    overrunPopIntensity: 1.05,
    bovPitchHz: 2800,
    bovIntensity: 0.7,
  },

  // Kurogane Akira V8: 5.0L NA Cross-Plane V8, acoustically tuned linear bellow & cabin intake tube
  kurogane_akira: {
    cylinders: 8,
    crankType: 'cross_plane',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0068,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 2.5,
    subBase: 0.34,
    harmonicBase: 0.17,
    harmonicSpan: 0.25,
    overtoneBase: 0.19,
    overtoneSpan: 0.30,
    order4Base: 0.04,
    order4Span: 0.08,
    lopeOrderRatio: 0.25,
    lopeDepth: 0.26,
    exhaustDrive: 1.04,
    cutoffMin: 300,
    cutoffSpan: 3300,
    filterQ: 2.6,
    peakBase: 690,
    peakSpan: 1380,
    peakQ: 2.8,
    peakGainDb: 6.5,
    secondaryPeakBase: 1380,
    secondaryPeakSpan: 1400,
    secondaryPeakQ: 2.7,
    secondaryPeakGainDb: 4.4,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.068, // Acoustic sound generator induction tube
    intakeCutoffBase: 640,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.28,
    crankBaseHz: 132,
    crankPulses: 3,
    overrunPopPitchHz: 330,
    overrunPopCount: 2,
    overrunPopIntensity: 0.65,
    bovPitchHz: 0,
    bovIntensity: 0,
  },

  // Bellerive Lumiere V12: 6.3L NA Front-Mid V12, satin sculpted baritone-to-tenor GT howl & insulated cabin
  bellerive_lumiere: {
    cylinders: 12,
    crankType: 'v12_na',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0038,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.25,
    harmonicBase: 0.19,
    harmonicSpan: 0.29,
    overtoneBase: 0.21,
    overtoneSpan: 0.34,
    order4Base: 0.05,
    order4Span: 0.11,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.12,
    cutoffMin: 340,
    cutoffSpan: 3650,
    filterQ: 2.6,
    peakBase: 760,
    peakSpan: 1580,
    peakQ: 2.6,
    peakGainDb: 6.8,
    secondaryPeakBase: 1460,
    secondaryPeakSpan: 1620,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.5,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.068,
    intakeCutoffBase: 690,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.32,
    crankBaseHz: 152,
    crankPulses: 3,
    overrunPopPitchHz: 345,
    overrunPopCount: 3,
    overrunPopIntensity: 0.72,
    bovPitchHz: 0,
    bovIntensity: 0,
  },
  asagiri_hakone_lt: {
    cylinders: 4,
    crankType: 'inline_4',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.004,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.21,
    harmonicSpan: 0.30,
    overtoneBase: 0.22,
    overtoneSpan: 0.34,
    order4Base: 0.05,
    order4Span: 0.11,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.02,
    exhaustDrive: 1.08,
    cutoffMin: 350,
    cutoffSpan: 3450,
    filterQ: 2.5,
    peakBase: 720,
    peakSpan: 1480,
    peakQ: 2.6,
    peakGainDb: 6.4,
    secondaryPeakBase: 1480,
    secondaryPeakSpan: 1580,
    secondaryPeakQ: 2.4,
    secondaryPeakGainDb: 4.6,
    valveOpenRpmFrac: 0.44,
    intakeBase: 0.088,
    intakeCutoffBase: 760,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.20,
    crankBaseHz: 118,
    crankPulses: 3,
    overrunPopPitchHz: 320,
    overrunPopCount: 3,
    overrunPopIntensity: 0.68,
    bovPitchHz: 0,
    bovIntensity: 0,
  },
  tatsumi_suisei_r: {
    cylinders: 6,
    crankType: 'inline_6',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.003,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.26,
    harmonicBase: 0.20,
    harmonicSpan: 0.28,
    overtoneBase: 0.20,
    overtoneSpan: 0.30,
    order4Base: 0.04,
    order4Span: 0.10,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.12,
    cutoffMin: 300,
    cutoffSpan: 3000,
    filterQ: 2.4,
    peakBase: 640,
    peakSpan: 1320,
    peakQ: 2.4,
    peakGainDb: 6.2,
    secondaryPeakBase: 1360,
    secondaryPeakSpan: 1420,
    secondaryPeakQ: 2.2,
    secondaryPeakGainDb: 4.2,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.068,
    intakeCutoffBase: 680,
    turboWhistleMin: 2700,
    turboWhistleSpan: 3400,
    turboAirBase: 0.072,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.30,
    crankBaseHz: 132,
    crankPulses: 3,
    overrunPopPitchHz: 295,
    overrunPopCount: 3,
    overrunPopIntensity: 0.62,
    bovPitchHz: 2950,
    bovIntensity: 0.56,
  },
  shiden_kaze_r2: {
    cylinders: 4,
    crankType: 'rotary_twin',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.002,
    subRatio: 0.5,
    harmonicRatio: 2.0,
    overtoneRatio: 3.0,
    order4Ratio: 4.0,
    subBase: 0.16,
    harmonicBase: 0.26,
    harmonicSpan: 0.36,
    overtoneBase: 0.28,
    overtoneSpan: 0.38,
    order4Base: 0.08,
    order4Span: 0.15,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.14,
    exhaustDrive: 1.24,
    cutoffMin: 420,
    cutoffSpan: 3900,
    filterQ: 2.8,
    peakBase: 920,
    peakSpan: 1850,
    peakQ: 2.9,
    peakGainDb: 7.4,
    secondaryPeakBase: 1780,
    secondaryPeakSpan: 1900,
    secondaryPeakQ: 2.6,
    secondaryPeakGainDb: 5.2,
    valveOpenRpmFrac: 0.30,
    intakeBase: 0.082,
    intakeCutoffBase: 820,
    turboWhistleMin: 3100,
    turboWhistleSpan: 3900,
    turboAirBase: 0.068,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.22,
    crankBaseHz: 162,
    crankPulses: 4,
    overrunPopPitchHz: 390,
    overrunPopCount: 4,
    overrunPopIntensity: 0.84,
    bovPitchHz: 3250,
    bovIntensity: 0.58,
  },
  asagiri_hayate_drift: {
    cylinders: 4,
    crankType: 'inline_4',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.005,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.26,
    harmonicBase: 0.18,
    harmonicSpan: 0.26,
    overtoneBase: 0.20,
    overtoneSpan: 0.30,
    order4Base: 0.04,
    order4Span: 0.10,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.05,
    exhaustDrive: 1.20,
    cutoffMin: 310,
    cutoffSpan: 3250,
    filterQ: 2.5,
    peakBase: 660,
    peakSpan: 1420,
    peakQ: 2.6,
    peakGainDb: 6.8,
    secondaryPeakBase: 1420,
    secondaryPeakSpan: 1520,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.078,
    intakeCutoffBase: 720,
    turboWhistleMin: 3000,
    turboWhistleSpan: 4100,
    turboAirBase: 0.092,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.18,
    crankBaseHz: 122,
    crankPulses: 3,
    overrunPopPitchHz: 365,
    overrunPopCount: 4,
    overrunPopIntensity: 0.86,
    bovPitchHz: 3400,
    bovIntensity: 0.72,
  },
  kurogane_raiju_awd: {
    cylinders: 6,
    crankType: 'inline_6',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.003,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.25,
    harmonicBase: 0.22,
    harmonicSpan: 0.30,
    overtoneBase: 0.23,
    overtoneSpan: 0.34,
    order4Base: 0.05,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.18,
    cutoffMin: 340,
    cutoffSpan: 3350,
    filterQ: 2.6,
    peakBase: 710,
    peakSpan: 1500,
    peakQ: 2.6,
    peakGainDb: 6.6,
    secondaryPeakBase: 1480,
    secondaryPeakSpan: 1580,
    secondaryPeakQ: 2.4,
    secondaryPeakGainDb: 4.7,
    valveOpenRpmFrac: 0.32,
    intakeBase: 0.072,
    intakeCutoffBase: 720,
    turboWhistleMin: 2850,
    turboWhistleSpan: 3650,
    turboAirBase: 0.078,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.26,
    crankBaseHz: 138,
    crankPulses: 3,
    overrunPopPitchHz: 330,
    overrunPopCount: 4,
    overrunPopIntensity: 0.76,
    bovPitchHz: 3150,
    bovIntensity: 0.62,
  },
  hoshino_arashi_b4: {
    cylinders: 4,
    crankType: 'boxer_4',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.012,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.38,
    harmonicBase: 0.18,
    harmonicSpan: 0.24,
    overtoneBase: 0.16,
    overtoneSpan: 0.24,
    order4Base: 0.04,
    order4Span: 0.09,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.16,
    exhaustDrive: 1.16,
    cutoffMin: 240,
    cutoffSpan: 2700,
    filterQ: 2.4,
    peakBase: 460,
    peakSpan: 1080,
    peakQ: 2.5,
    peakGainDb: 6.9,
    secondaryPeakBase: 1120,
    secondaryPeakSpan: 1220,
    secondaryPeakQ: 2.2,
    secondaryPeakGainDb: 4.0,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.068,
    intakeCutoffBase: 620,
    turboWhistleMin: 2750,
    turboWhistleSpan: 3450,
    turboAirBase: 0.080,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.24,
    crankBaseHz: 106,
    crankPulses: 4,
    overrunPopPitchHz: 315,
    overrunPopCount: 4,
    overrunPopIntensity: 0.80,
    bovPitchHz: 2950,
    bovIntensity: 0.66,
  },
  tatsumi_rekka_rs: {
    cylinders: 4,
    crankType: 'inline_4',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.005,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.28,
    harmonicBase: 0.19,
    harmonicSpan: 0.26,
    overtoneBase: 0.19,
    overtoneSpan: 0.28,
    order4Base: 0.04,
    order4Span: 0.09,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.03,
    exhaustDrive: 1.18,
    cutoffMin: 290,
    cutoffSpan: 3100,
    filterQ: 2.5,
    peakBase: 610,
    peakSpan: 1320,
    peakQ: 2.5,
    peakGainDb: 6.5,
    secondaryPeakBase: 1340,
    secondaryPeakSpan: 1440,
    secondaryPeakQ: 2.3,
    secondaryPeakGainDb: 4.3,
    valveOpenRpmFrac: 0.34,
    intakeBase: 0.074,
    intakeCutoffBase: 690,
    turboWhistleMin: 2850,
    turboWhistleSpan: 3700,
    turboAirBase: 0.084,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.25,
    crankBaseHz: 118,
    crankPulses: 3,
    overrunPopPitchHz: 350,
    overrunPopCount: 4,
    overrunPopIntensity: 0.82,
    bovPitchHz: 3200,
    bovIntensity: 0.68,
  },
  shiden_hibiki_cs: {
    cylinders: 4,
    crankType: 'inline_4',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0035,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.22,
    harmonicBase: 0.23,
    harmonicSpan: 0.34,
    overtoneBase: 0.25,
    overtoneSpan: 0.36,
    order4Base: 0.06,
    order4Span: 0.13,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.02,
    exhaustDrive: 1.14,
    cutoffMin: 380,
    cutoffSpan: 3750,
    filterQ: 2.7,
    peakBase: 790,
    peakSpan: 1620,
    peakQ: 2.8,
    peakGainDb: 7.0,
    secondaryPeakBase: 1580,
    secondaryPeakSpan: 1680,
    secondaryPeakQ: 2.6,
    secondaryPeakGainDb: 5.0,
    valveOpenRpmFrac: 0.48,
    intakeBase: 0.095,
    intakeCutoffBase: 820,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.22,
    crankBaseHz: 126,
    crankPulses: 3,
    overrunPopPitchHz: 340,
    overrunPopCount: 3,
    overrunPopIntensity: 0.66,
    bovPitchHz: 0,
    bovIntensity: 0,
  },
  hoshino_kurokaze_4w: {
    cylinders: 4,
    crankType: 'inline_4',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.27,
    harmonicBase: 0.20,
    harmonicSpan: 0.26,
    overtoneBase: 0.18,
    overtoneSpan: 0.28,
    order4Base: 0.04,
    order4Span: 0.09,
    lopeOrderRatio: 0.5,
    lopeDepth: 0.03,
    exhaustDrive: 1.14,
    cutoffMin: 280,
    cutoffSpan: 3000,
    filterQ: 2.4,
    peakBase: 580,
    peakSpan: 1280,
    peakQ: 2.5,
    peakGainDb: 6.4,
    secondaryPeakBase: 1290,
    secondaryPeakSpan: 1380,
    secondaryPeakQ: 2.3,
    secondaryPeakGainDb: 4.1,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.070,
    intakeCutoffBase: 670,
    turboWhistleMin: 2750,
    turboWhistleSpan: 3500,
    turboAirBase: 0.076,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.28,
    crankBaseHz: 116,
    crankPulses: 3,
    overrunPopPitchHz: 325,
    overrunPopCount: 3,
    overrunPopIntensity: 0.72,
    bovPitchHz: 3050,
    bovIntensity: 0.58,
  },
  tatsumi_sora_m: {
    cylinders: 6,
    crankType: 'v6_tt_60',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.003,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24,
    harmonicBase: 0.22,
    harmonicSpan: 0.32,
    overtoneBase: 0.24,
    overtoneSpan: 0.36,
    order4Base: 0.06,
    order4Span: 0.12,
    lopeOrderRatio: 0.5,
    lopeDepth: 0,
    exhaustDrive: 1.16,
    cutoffMin: 360,
    cutoffSpan: 3750,
    filterQ: 2.6,
    peakBase: 770,
    peakSpan: 1620,
    peakQ: 2.7,
    peakGainDb: 6.9,
    secondaryPeakBase: 1520,
    secondaryPeakSpan: 1660,
    secondaryPeakQ: 2.5,
    secondaryPeakGainDb: 4.8,
    valveOpenRpmFrac: 0.38,
    intakeBase: 0.082,
    intakeCutoffBase: 760,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: 0,
    hybridWhineMinHz: 0,
    hybridWhineSpanHz: 0,
    cabinIsolation: 0.24,
    crankBaseHz: 146,
    crankPulses: 3,
    overrunPopPitchHz: 355,
    overrunPopCount: 3,
    overrunPopIntensity: 0.74,
    bovPitchHz: 0,
    bovIntensity: 0,
  },
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function clampRange(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function cosineBell(x: number, center: number, halfWidth: number): number {
  const d = Math.abs(x - center) / Math.max(0.001, halfWidth);
  if (d >= 1) return 0;
  return 0.5 * (1 + Math.cos(Math.PI * d));
}

export function getCarAcousticSpec(carId: CarId): CarAcousticSpec {
  return CAR_ACOUSTIC_SPECS[carId];
}

const GENERIC_SOUND_PROFILES = new Set<EngineSoundProfile>([
  'petrol',
  'diesel',
  'turbo',
  'electric',
]);

/**
 * Resolves a vehicle's high-level engine sound type ('petrol' | 'diesel' |
 * 'turbo' | 'electric' | 'v6' | 'v8' | 'other') from its profile and label.
 */
export function resolveCarEngineSoundType(
  car: Pick<CarPreset, 'id' | 'soundProfile' | 'engineLabel'>
): EngineSoundType {
  switch (car.soundProfile) {
    case 'electric':
      return 'electric';
    case 'diesel':
      return 'diesel';
    case 'turbo':
    case 'inline4_turbo':
    case 'boxer4_turbo':
    case 'inline6_tt':
      return 'turbo';
    case 'petrol':
    case 'inline4_na':
      return 'petrol';
    case 'v6_tt':
    case 'v6_na_jdm':
      return 'v6';
    case 'v8_flat':
    case 'v8_cross':
    case 'v8_na':
    case 'v8_hybrid':
    case 'v8_luxury_na':
      return 'v8';
    case 'v12_atelier':
    case 'v12_scream':
    case 'v12_hybrid':
    case 'v12_luxury':
    case 'v10_scream':
    case 'flat6':
    case 'rotary_twin':
      return 'other';
  }
}

function buildDynamicAcousticSpec(car: CarPreset): CarAcousticSpec {
  const powerScale = clampRange((car.powerHp - 220) / 800, 0, 1);
  const torqueScale = clampRange((car.peakTorqueNm - 280) / 800, 0, 1);
  const revScale = clampRange((car.redlineRpm - 4500) / 5000, 0, 1);
  const isLuxury = car.category === 'Luxury';
  const label = car.engineLabel.toLowerCase();

  if (car.soundProfile === 'electric') {
    return {
      cylinders: 4,
      crankType: 'electric',
      isTurbocharged: false,
      gatedShifter: false,
      bankDetune: 1.0,
      subRatio: 0.5,
      harmonicRatio: 1.5,
      overtoneRatio: 2.0,
      order4Ratio: 3.0,
      subBase: 0,
      harmonicBase: 0,
      harmonicSpan: 0,
      overtoneBase: 0,
      overtoneSpan: 0,
      order4Base: 0,
      order4Span: 0,
      lopeOrderRatio: 0.5,
      lopeDepth: 0,
      exhaustDrive: 0.25,
      cutoffMin: 300,
      cutoffSpan: 1800,
      filterQ: 1.0,
      peakBase: 600,
      peakSpan: 1200,
      peakQ: 1.4,
      peakGainDb: 2.0,
      secondaryPeakBase: 1400,
      secondaryPeakSpan: 1800,
      secondaryPeakQ: 1.4,
      secondaryPeakGainDb: 1.5,
      valveOpenRpmFrac: 0.5,
      intakeBase: 0,
      intakeCutoffBase: 400,
      turboWhistleMin: 0,
      turboWhistleSpan: 0,
      turboAirBase: 0,
      hybridWhineBase: 0.048 + powerScale * 0.032,
      hybridWhineMinHz: 210 + torqueScale * 40,
      hybridWhineSpanHz: 2400 + powerScale * 950,
      cabinIsolation: isLuxury ? 0.68 : 0.34,
      crankBaseHz: 0,
      crankPulses: 0,
      overrunPopPitchHz: 0,
      overrunPopCount: 0,
      overrunPopIntensity: 0,
      bovPitchHz: 0,
      bovIntensity: 0,
    };
  }

  if (car.soundProfile === 'diesel') {
    const cyl: 4 | 6 | 8 = label.includes('v8') ? 8 : label.includes('i4') ? 4 : 6;
    const isNaDiesel = label.includes('na ') || label.includes('naturally aspirated');
    return {
      cylinders: cyl,
      crankType: 'diesel',
      isTurbocharged: !isNaDiesel,
      gatedShifter: false,
      bankDetune: 1.007,
      subRatio: 0.5,
      harmonicRatio: 1.5,
      overtoneRatio: 2.0,
      order4Ratio: 3.0,
      subBase: 0.40 + torqueScale * 0.06,
      harmonicBase: 0.14,
      harmonicSpan: 0.16,
      overtoneBase: 0.09,
      overtoneSpan: 0.13,
      order4Base: 0.02,
      order4Span: 0.04,
      lopeOrderRatio: 0.5,
      lopeDepth: 0.24,
      exhaustDrive: (isLuxury ? 0.68 : 0.92) + torqueScale * 0.14,
      cutoffMin: 185,
      cutoffSpan: 1550 + revScale * 300,
      filterQ: 2.0,
      peakBase: 360,
      peakSpan: 680,
      peakQ: 2.2,
      peakGainDb: 5.2,
      secondaryPeakBase: 1450,
      secondaryPeakSpan: 750,
      secondaryPeakQ: 2.6,
      secondaryPeakGainDb: 3.8,
      valveOpenRpmFrac: 0.48,
      intakeBase: 0.036,
      intakeCutoffBase: 420,
      turboWhistleMin: isNaDiesel ? 0 : 2100,
      turboWhistleSpan: isNaDiesel ? 0 : 2350,
      turboAirBase: isNaDiesel ? 0 : 0.044 + torqueScale * 0.014,
      hybridWhineBase: 0,
      hybridWhineMinHz: 0,
      hybridWhineSpanHz: 0,
      cabinIsolation: isLuxury ? 0.62 : 0.36,
      crankBaseHz: 94,
      crankPulses: 4,
      overrunPopPitchHz: 0,
      overrunPopCount: 0,
      overrunPopIntensity: 0,
      bovPitchHz: isNaDiesel ? 0 : 2250,
      bovIntensity: isNaDiesel ? 0 : 0.2,
    };
  }

  if (car.soundProfile === 'turbo') {
    const cyl: 4 | 6 = label.includes('v6') || label.includes('6') ? 6 : 4;
    return {
      cylinders: cyl,
      crankType: cyl === 6 ? 'v6_tt_60' : 'inline_4',
      isTurbocharged: true,
      gatedShifter: false,
      bankDetune: 1.0055,
      subRatio: 0.5,
      harmonicRatio: 1.5,
      overtoneRatio: 2.0,
      order4Ratio: 3.0,
      subBase: 0.28 + torqueScale * 0.06,
      harmonicBase: 0.15,
      harmonicSpan: 0.22 + revScale * 0.05,
      overtoneBase: 0.14,
      overtoneSpan: 0.23 + powerScale * 0.06,
      order4Base: 0.03,
      order4Span: 0.07,
      lopeOrderRatio: 0.5,
      lopeDepth: 0.03,
      exhaustDrive: (isLuxury ? 0.78 : 1.08) + powerScale * 0.16,
      cutoffMin: 245,
      cutoffSpan: 2450 + revScale * 650,
      filterQ: 2.3,
      peakBase: 510,
      peakSpan: 1120,
      peakQ: 2.4,
      peakGainDb: 5.8,
      secondaryPeakBase: 1180,
      secondaryPeakSpan: 1200,
      secondaryPeakQ: 2.3,
      secondaryPeakGainDb: 3.6,
      valveOpenRpmFrac: 0.36,
      intakeBase: 0.054 + powerScale * 0.015,
      intakeCutoffBase: 560,
      turboWhistleMin: 2450,
      turboWhistleSpan: 3100 + powerScale * 500,
      turboAirBase: 0.068 + powerScale * 0.02,
      hybridWhineBase: label.includes('hybrid') ? 0.012 : 0,
      hybridWhineMinHz: label.includes('hybrid') ? 1350 : 0,
      hybridWhineSpanHz: label.includes('hybrid') ? 2100 : 0,
      cabinIsolation: isLuxury ? 0.55 : 0.26,
      crankBaseHz: 118,
      crankPulses: 3,
      overrunPopPitchHz: 320,
      overrunPopCount: isLuxury ? 0 : 2,
      overrunPopIntensity: isLuxury ? 0 : 0.72,
      bovPitchHz: 3150,
      bovIntensity: isLuxury ? 0.45 : 0.95,
    };
  }

  // 'petrol' (NA I4 / standard petrol) or custom non-preset car fallback
  const cyl: 4 | 6 | 8 = label.includes('v8') ? 8 : label.includes('v6') ? 6 : 4;
  return {
    cylinders: cyl,
    crankType: cyl === 8 ? 'cross_plane' : cyl === 6 ? 'v6_tt_60' : 'inline_4',
    isTurbocharged: false,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0,
    order4Ratio: 3.0,
    subBase: 0.24 + torqueScale * 0.05,
    harmonicBase: 0.16,
    harmonicSpan: 0.24 + revScale * 0.06,
    overtoneBase: 0.15,
    overtoneSpan: 0.25 + revScale * 0.08,
    order4Base: 0.03,
    order4Span: 0.08,
    lopeOrderRatio: cyl === 8 ? 0.25 : 0.5,
    lopeDepth: cyl === 8 ? 0.22 : 0.05,
    exhaustDrive: (isLuxury ? 0.72 : 0.96) + powerScale * 0.18,
    cutoffMin: 260,
    cutoffSpan: 2700 + revScale * 900,
    filterQ: 2.4,
    peakBase: 540,
    peakSpan: 1180,
    peakQ: 2.4,
    peakGainDb: 5.8,
    secondaryPeakBase: 1220,
    secondaryPeakSpan: 1250,
    secondaryPeakQ: 2.4,
    secondaryPeakGainDb: 3.8,
    valveOpenRpmFrac: 0.36,
    intakeBase: 0.052 + powerScale * 0.018,
    intakeCutoffBase: 580,
    turboWhistleMin: 0,
    turboWhistleSpan: 0,
    turboAirBase: 0,
    hybridWhineBase: label.includes('hybrid') ? 0.012 : 0,
    hybridWhineMinHz: label.includes('hybrid') ? 1400 : 0,
    hybridWhineSpanHz: label.includes('hybrid') ? 2200 : 0,
    cabinIsolation: isLuxury ? 0.58 : 0.28,
    crankBaseHz: 112,
    crankPulses: 3,
    overrunPopPitchHz: 310,
    overrunPopCount: isLuxury ? 0 : 2,
    overrunPopIntensity: isLuxury ? 0 : 0.6,
    bovPitchHz: 0,
    bovIntensity: 0,
  };
}

export function getAcousticSpecForCar(car: CarPreset): CarAcousticSpec {
  if (!GENERIC_SOUND_PROFILES.has(car.soundProfile) && CAR_ACOUSTIC_SPECS[car.id]) {
    return CAR_ACOUSTIC_SPECS[car.id];
  }
  return buildDynamicAcousticSpec(car);
}

export interface LiveAcousticTechInput {
  driveMode?: 'comfort' | 'sport' | 'track';
  boostBar?: number;
  hybridPowerKw?: number;
  gear?: Gear;
  clutchEngagement?: number;
  wheelTorqueNm?: number;
  roadGradeRad?: number;
  speedKmh?: number;
  isLugging?: boolean;
  revMatchBlipActive?: boolean;
  shiftDipAmount?: number;
}

export interface EngineLoadProfile {
  /** Normalized positive combustion/driveline load [0..1] */
  engineLoad: number;
  /** Closed-throttle engine braking load while coupled in gear [0..1] */
  overrunLoad: number;
  /** 1 when revving uncoupled (Neutral or clutch pressed), 0 when locked in gear */
  freeRevFactor: number;
  /** Low-RPM tall-gear strain intensity [0..1] */
  luggingDepth: number;
  /** Mechanical coupling factor between flywheel and wheels [0..1] */
  gearCoupling: number;
}

const STRAIGHT_CUT_WHINE_CARS = new Set<CarId>([
  'tauern_karst6',
  'morven_stratum',
  'nordmark_kalmar',
  'valcaro_saetta',
  'caldera_riptide',
  'eisenhart_sturm',
  'caldera_redrock',
  'kurogane_raiju_awd',
  'hoshino_arashi_b4',
  'tatsumi_rekka_rs',
  'hoshino_kurokaze_4w',
]);

/**
 * Computes C1-continuous equal-power 5-band RPM weights (idle, low, medium, high, maximum)
 * blended smoothly with RPM, road speed, throttle, gear, driveline load, and boost/exhaust state.
 */
export function computeRpmBandWeights(
  car: CarPreset,
  rpm: number,
  throttle: number,
  speedKmh: number,
  gear: Gear | undefined,
  engineLoad: number,
  overrunLoad: number,
  turboSpoolLevel: number,
  valveOpenFactor: number
): RpmBandWeights {
  const safeRpm = clampRange(rpm, 0, car.maxRpm * 1.15);
  const idleFloor = Math.max(450, car.idleRpm * 0.85);
  const span = Math.max(800, car.maxRpm - idleFloor);
  const pos = clamp01((safeRpm - idleFloor) / span);
  const t = clamp01(throttle);
  const speedNorm = clamp01(Math.max(0, speedKmh) / Math.max(120, car.topSpeedKmh));
  const absGear = Math.abs(gear ?? 0);
  const highGearFactor = absGear >= 5 ? clamp01((absGear - 4) / 2) : 0;

  // Overlapping raised-cosine bands across [0..1] so adjacent RPM layers crossfade smoothly
  const rawIdle = cosineBell(pos, 0.0, 0.30) * (1 - t * 0.25);
  const rawLow = cosineBell(pos, 0.25, 0.30) * (0.85 + engineLoad * 0.25 + highGearFactor * 0.14 * speedNorm);
  const rawMedium =
    cosineBell(pos, 0.50, 0.32) *
    (0.84 + t * 0.18 + engineLoad * 0.14 + turboSpoolLevel * 0.12 + overrunLoad * 0.12);
  const rawHigh =
    cosineBell(pos, 0.76, 0.30) *
    (0.80 + Math.max(t, engineLoad) * 0.22 + valveOpenFactor * 0.18 + speedNorm * 0.12);
  // Maximum band ramps smoothly from 0.68 -> 1.0+ and anchors top-gear / top-speed sustain
  const maxRamp = clamp01((pos - 0.66) / 0.34);
  const maxSmooth = maxRamp * maxRamp * (3 - 2 * maxRamp);
  const rawMaximum =
    maxSmooth *
    (0.86 + Math.max(t, overrunLoad * 0.65) * 0.22 + speedNorm * 0.16 + valveOpenFactor * 0.12);

  // Soft floor in tall-gear cruising/top-speed so the fundamental body never thins out
  const lowBodyFloor = highGearFactor * speedNorm * 0.20;
  const medBodyFloor = highGearFactor * speedNorm * 0.24;

  const idle = clampRange(rawIdle, 0, 1);
  const low = clampRange(Math.max(rawLow, lowBodyFloor), 0, 1);
  const medium = clampRange(Math.max(rawMedium, medBodyFloor), 0, 1);
  const high = clampRange(rawHigh, 0, 1);
  const maximum = clampRange(rawMaximum, 0, 1);

  return {idle, low, medium, high, maximum};
}

/**
 * Derives mechanical engine load, closed-throttle overrun braking, uncoupled free-rev
 * behavior, and low-RPM lugging depth from live drivetrain telemetry.
 */
export function computeEngineLoad(
  car: CarPreset,
  rpm: number,
  throttle: number,
  liveTech?: LiveAcousticTechInput
): EngineLoadProfile {
  const t = clamp01(throttle);
  const hasDrivetrainContext =
    liveTech?.gear !== undefined || liveTech?.clutchEngagement !== undefined;

  if (!hasDrivetrainContext) {
    // Backwards-compatible neutral/synthetic baseline when called with 4 args
    return {
      engineLoad: t,
      overrunLoad: 0,
      freeRevFactor: 0,
      luggingDepth: 0,
      gearCoupling: 1,
    };
  }

  const gear = liveTech?.gear ?? 0;
  const clutchEngagement = clamp01(liveTech?.clutchEngagement ?? 1);
  const gearCoupling =
    gear === 0 ? 0 : clamp01((clutchEngagement - 0.14) / 0.72);
  const freeRevFactor = 1 - gearCoupling;

  const speedKmh = Math.max(0, liveTech?.speedKmh ?? 0);
  const speedNorm = clamp01(speedKmh / Math.max(120, car.topSpeedKmh));
  // Aerodynamic drag load at high speed keeps coupled top-gear acoustics full even near speed governor
  const aeroLoadFloor =
    gear !== 0 ? Math.pow(speedNorm, 1.55) * t * 0.78 * gearCoupling : 0;

  const rawTorqueDemand =
    liveTech?.wheelTorqueNm !== undefined && gear !== 0
      ? clamp01(
          Math.max(0, liveTech.wheelTorqueNm) /
            Math.max(450, car.peakTorqueNm * Math.abs(car.gearRatios[gear] ?? 0) * 1.15)
        )
      : t * gearCoupling;
  const torqueDemand = Math.max(rawTorqueDemand, aeroLoadFloor);

  const gradeDemand =
    liveTech?.roadGradeRad !== undefined
      ? clamp01(Math.max(0, liveTech.roadGradeRad) / 0.14) * gearCoupling
      : 0;
  const tallGearStrain =
    gear >= 4 && rpm < car.optimalRpmLow * 1.1 && t > 0.25 ? 0.14 * gearCoupling : 0;
  const luggingDepth =
    liveTech?.isLugging && gear !== 0
      ? clamp01(0.45 + t * 0.55) * gearCoupling
      : 0;

  const coupledLoad = clamp01(
    t * 0.56 + torqueDemand * 0.28 + gradeDemand * 0.22 + tallGearStrain + luggingDepth * 0.18
  );
  const freeRevLoad = t * 0.34;
  const engineLoad = clamp01(
    freeRevLoad * freeRevFactor + coupledLoad * gearCoupling
  );

  // Overrun engine braking: closed throttle while coupled in gear above idle
  const rpmAboveCoast = Math.max(0, rpm - car.idleRpm * 1.45);
  const coastSpan = Math.max(600, car.redlineRpm * 0.65);
  const throttleClosed = clamp01(1 - t / 0.11);
  const overrunLoad =
    gear !== 0 && gearCoupling > 0.25
      ? clamp01((rpmAboveCoast / coastSpan) * throttleClosed * gearCoupling)
      : 0;

  return {
    engineLoad,
    overrunLoad,
    freeRevFactor,
    luggingDepth,
    gearCoupling,
  };
}

/**
 * Computes physically accurate firing-order frequencies, 5-band RPM layer weights,
 * crankshaft lope asymmetry, dual-stage exhaust formants, active exhaust valves,
 * intake roar, twin-turbo boost/air rush, hybrid e-axle/gear whine, drivetrain load,
 * transmission mesh whine, overrun braking, and smooth non-cutting rev-limiter modulation.
 */
export function computeEngineAcoustics(
  car: CarPreset,
  rpm: number,
  throttle: number,
  clockSec: number,
  liveTech?: LiveAcousticTechInput
): EngineAcousticParams {
  const spec = getAcousticSpecForCar(car);
  const engineType = resolveCarEngineSoundType(car);
  const safeRpm = clampRange(rpm, 0, car.maxRpm * 1.15);
  const safeClock = Number.isFinite(clockSec) ? clockSec : 0;
  const t = clamp01(throttle);
  const rpmNorm = clamp01(safeRpm / Math.max(1000, car.maxRpm));
  const loadProfile = computeEngineLoad(car, safeRpm, t, liveTech);
  const {engineLoad, overrunLoad, freeRevFactor, luggingDepth, gearCoupling} =
    loadProfile;
  const hasContext =
    liveTech?.gear !== undefined || liveTech?.clutchEngagement !== undefined;
  const loadDelta = hasContext ? engineLoad - t : 0;

  const speedKmh = Math.max(0, liveTech?.speedKmh ?? 0);
  const speedNorm = clamp01(speedKmh / Math.max(120, car.topSpeedKmh));
  const gear = liveTech?.gear;
  const absGear = Math.abs(gear ?? 0);
  const highGearWarmth = absGear >= 5 ? clamp01((absGear - 4) / 2) * speedNorm : 0;

  // Performance matching: high torque/power adds low-end authority & subtle presence
  const torqueAuthority = clampRange((car.peakTorqueNm - 500) / 1000, -0.08, 0.28);
  const powerAuthority = clampRange((car.powerHp - 550) / 1100, -0.06, 0.24);

  const bandWeights = computeRpmBandWeights(
    car,
    safeRpm,
    t,
    speedKmh,
    gear,
    engineLoad,
    overrunLoad,
    0,
    t * 0.85
  );

  // Pure electric powertrain: zero combustion firing, zero exhaust/intake/turbo,
  // clean speed/load-reactive EV inverter & regen motor acoustics.
  if (spec.crankType === 'electric' || engineType === 'electric') {
    const driveIntensity = Math.max(
      t * 0.9,
      engineLoad,
      overrunLoad * 0.72,
      speedNorm * 0.65
    );
    const evHz = clampRange(
      spec.hybridWhineMinHz +
        speedNorm * spec.hybridWhineSpanHz * 0.68 +
        rpmNorm * spec.hybridWhineSpanHz * 0.32 +
        t * 220,
      180,
      4600
    );
    const evMoving = speedKmh > 0.6 || t > 0.04 || safeRpm > 120;
    const evGain = evMoving
      ? spec.hybridWhineBase *
        (0.28 + 0.72 * driveIntensity) *
        (0.3 + 0.7 * Math.max(speedNorm, rpmNorm, t * 0.6)) *
        (1 + Math.max(0, powerAuthority) * 0.35) *
        (1 - spec.cabinIsolation * 0.35)
      : 0;
    const evGearWhineHz = clampRange(240 + speedNorm * 1650, 200, 3200);
    const evGearWhineGain =
      speedKmh > 1.5
        ? 0.005 * Math.pow(speedNorm, 0.75) * (0.35 + 0.65 * driveIntensity) * (1 - spec.cabinIsolation * 0.4)
        : 0;

    return {
      engineType,
      cylinders: spec.cylinders,
      crankType: spec.crankType,
      isTurbocharged: false,
      gatedShifter: false,
      firingHz: evHz,
      bankDetune: 1,
      subRatio: spec.subRatio,
      harmonicRatio: spec.harmonicRatio,
      overtoneRatio: spec.overtoneRatio,
      order4Ratio: spec.order4Ratio,
      bankAGain: 0,
      bankBGain: 0,
      subGain: 0,
      harmonicGain: 0,
      overtoneGain: 0,
      order4Gain: 0,
      lopeHz: 12,
      lopeDepth: 0,
      exhaustDrive: 0.25,
      filterCutoffHz: clampRange(800 + speedNorm * 2400 + t * 800, 300, 5200),
      filterQ: 1.0,
      exhaustPeakHz: 900,
      exhaustPeakQ: 1.2,
      exhaustPeakGainDb: 0,
      secondaryPeakHz: 2100,
      secondaryPeakQ: 1.2,
      secondaryPeakGainDb: 0,
      valveOpenFactor: 0,
      intakeGain: 0,
      intakeCutoffHz: 400,
      turboSpoolLevel: 0,
      turboWhistleHz: 0,
      turboAirGain: 0,
      hybridWhineGain: evGain,
      hybridWhineHz: evHz,
      transmissionWhineHz: evGearWhineHz,
      transmissionWhineGain: evGearWhineGain,
      engineLoad,
      overrunLoad,
      freeRevFactor,
      luggingDepth: 0,
      cabinIsolation: spec.cabinIsolation,
      limiterGate: 1.0,
      masterEngineGain: 0,
      bandWeights,
      speedNorm,
      crankBaseHz: 0,
      crankPulses: 0,
      overrunPopPitchHz: 0,
      overrunPopCount: 0,
      overrunPopIntensity: 0,
      bovPitchHz: 0,
      bovIntensity: 0,
    };
  }

  const valveBias =
    liveTech?.driveMode === 'track'
      ? 0.28
      : liveTech?.driveMode === 'comfort'
        ? -0.2
        : 0;

  // True 4-stroke combustion firing frequency: (RPM / 60) * (cylinders / 2)
  const firingHz = Math.max(30, (safeRpm / 60) * (spec.cylinders / 2));

  // Smooth musical spark-cut rev-limiter bounce near redline (never drops out or chops to silence)
  const atLimiter = safeRpm >= car.redlineRpm - 50 && t > 0.2;
  const limiterPulse = 0.5 + 0.5 * Math.sin(safeClock * Math.PI * 2 * 14);
  const limiterGate = atLimiter ? 0.74 + 0.26 * limiterPulse : 1.0;

  // Active valvetronic exhaust bypass: opens smoothly above valveOpenRpmFrac or high load (+ Drive Mode bias)
  const effectiveValveThresh = clamp01(spec.valveOpenRpmFrac - valveBias * 0.45);
  const valveRpmOpen = clamp01(
    (rpmNorm - effectiveValveThresh) / Math.max(0.15, 0.72 - effectiveValveThresh)
  );
  const valveDemand = hasContext ? Math.max(t * 0.65, engineLoad * 0.92) : t * 0.85;
  const valveOpenFactor = clamp01(
    Math.max(valveRpmOpen, valveDemand, overrunLoad * 0.35) + valveBias * 0.45
  );

  // Cross-plane / odd-fire / diesel lope: strongest at idle/midrange, intensifies under lugging strain & overrun
  const lopeHz = Math.max(8, firingHz * spec.lopeOrderRatio);
  const lopeTaper =
    spec.crankType === 'v12_na' && spec.lopeDepth > 0.1
      ? 1 - rpmNorm * 0.44
      : 1 - rpmNorm * 0.25;
  const lopeDepth =
    spec.lopeDepth * lopeTaper + luggingDepth * 0.18 + overrunLoad * 0.04;

  // Turbocharger boost spool responds to live drivetrain boost pressure & engine load
  let turboSpoolLevel = 0;
  let turboWhistleHz = 0;
  let turboAirGain = 0;
  if (spec.isTurbocharged) {
    const loadSpoolScale = hasContext
      ? 0.24 + 0.76 * engineLoad - freeRevFactor * 0.24
      : 0.25 + 0.75 * t;
    const fallbackDemand =
      clamp01((rpmNorm - 0.18) / 0.65) * Math.max(0.08, loadSpoolScale);
    const boostDemand =
      liveTech?.boostBar !== undefined && liveTech.boostBar > 0
        ? clamp01(Math.max(fallbackDemand * 0.35, liveTech.boostBar / 1.8))
        : fallbackDemand;
    turboSpoolLevel = clamp01(boostDemand);
    turboWhistleHz = spec.turboWhistleMin + turboSpoolLevel * spec.turboWhistleSpan;
    turboAirGain =
      spec.turboAirBase * turboSpoolLevel * (0.35 + 0.65 * Math.max(t, engineLoad));
  }

  // Smooth 5-band RPM layer blending driven by RPM, speed, throttle, gear, load, and turbo/exhaust
  const refinedBandWeights = computeRpmBandWeights(
    car,
    safeRpm,
    t,
    speedKmh,
    gear,
    engineLoad,
    overrunLoad,
    turboSpoolLevel,
    valveOpenFactor
  );

  // Hybrid e-Axle / Straight-Cut Racing Gearbox Whine (tracks electric deploy AND regen)
  let hybridWhineGain = 0;
  let hybridWhineHz = 0;
  if (spec.hybridWhineBase > 0) {
    const hybridActiveBoost =
      liveTech?.hybridPowerKw !== undefined
        ? clamp01(Math.abs(liveTech.hybridPowerKw) / 140)
        : 0;
    const loadMix =
      0.35 +
      0.65 * Math.max(t, engineLoad, overrunLoad * 0.7, rpmNorm * 0.7, hybridActiveBoost);
    hybridWhineGain = spec.hybridWhineBase * (0.25 + 0.75 * rpmNorm) * loadMix;
    hybridWhineHz =
      spec.hybridWhineMinHz +
      (rpmNorm * 0.85 + hybridActiveBoost * 0.15) * spec.hybridWhineSpanHz;
  }

  // Transmission gear-mesh whine: tracks road speed, gear ratio, reverse straight-cut whine, and load
  let transmissionWhineHz = 0;
  let transmissionWhineGain = 0;
  if (gear !== undefined && gear !== 0 && gearCoupling > 0.12 && speedKmh > 1.5) {
    const gearRatioAbs = Math.abs(car.gearRatios[gear] || 1);
    const isReverse = gear === -1;
    const isTrackGearbox = STRAIGHT_CUT_WHINE_CARS.has(car.id);
    const baseGain = isReverse
      ? 0.022
      : isTrackGearbox
        ? 0.015
        : car.category === 'Luxury'
          ? 0.0022
          : 0.0065;
    const speedFactor = clamp01(speedKmh / (isReverse ? 42 : 240));
    const meshIntensity = 0.25 + 0.75 * Math.max(engineLoad, overrunLoad * 0.85);
    transmissionWhineHz = Math.min(
      4600,
      Math.max(
        240,
        240 + speedKmh * (isReverse ? 15.5 : 4.1 + gearRatioAbs * 1.65)
      )
    );
    transmissionWhineGain =
      baseGain *
      Math.pow(speedFactor, 0.72) *
      gearCoupling *
      meshIntensity *
      (1 - spec.cabinIsolation * 0.55);
  }

  // Cabin acoustic isolation gently trims raw cockpit harshness & master volume on luxury flagships
  const isolationPresence = 1 - spec.cabinIsolation * 0.42;
  const cutoffValveBoost = 1 + valveOpenFactor * 0.24;
  const shiftDipScale = 1 - clamp01(liveTech?.shiftDipAmount ?? 0) * 0.62;
  const revBlipBoost = liveTech?.revMatchBlipActive ? 0.036 : 0;

  // Smooth Nyquist-safe upper-order rolloff prevents shrill/aliased fizz at 9,500-12,100 RPM
  const sopranoRolloff = clampRange(
    1 - Math.max(0, firingHz * spec.overtoneRatio - 3800) / 4800,
    0.58,
    1
  );
  const order4Rolloff = clampRange(
    1 - Math.max(0, firingHz * spec.order4Ratio - 4200) / 5200,
    0.36,
    1
  );

  // 5-band blended layer gains with torque-scaled low-end weight
  const subGain = Math.max(
    0.055,
    spec.subBase +
      Math.max(0, torqueAuthority) * 0.03 +
      (refinedBandWeights.idle * 0.065 +
        refinedBandWeights.low * 0.075 +
        highGearWarmth * 0.045) +
      (hasContext ? engineLoad * 0.075 - freeRevFactor * 0.035 + luggingDepth * 0.04 : 0)
  );
  const bankBaseGain =
    0.32 +
    refinedBandWeights.idle * 0.03 +
    refinedBandWeights.low * 0.055 +
    refinedBandWeights.medium * 0.045 +
    highGearWarmth * 0.03;
  const harmonicGain =
    spec.harmonicBase +
    (refinedBandWeights.low * 0.18 +
      refinedBandWeights.medium * 0.62 +
      refinedBandWeights.high * 0.78 +
      refinedBandWeights.maximum * 0.85) *
      spec.harmonicSpan *
      0.88 +
    t * 0.09 +
    (hasContext ? engineLoad * 0.04 + overrunLoad * 0.035 : 0);
  const overtoneGain =
    (spec.overtoneBase +
      (refinedBandWeights.medium * 0.25 +
        refinedBandWeights.high * 0.72 +
        refinedBandWeights.maximum * 0.96) *
        spec.overtoneSpan *
        0.9 +
      t * 0.11 +
      freeRevFactor * 0.03) *
    (0.75 + 0.25 * valveOpenFactor) *
    sopranoRolloff;
  const order4Gain =
    (spec.order4Base +
      (refinedBandWeights.high * 0.45 + refinedBandWeights.maximum * 1.05) *
        Math.pow(rpmNorm, 1.1) *
        spec.order4Span) *
    (0.4 + 0.6 * Math.max(t, engineLoad * 0.85)) *
    order4Rolloff;

  // Slightly soften saturation drive at extreme max RPM so upper formants stay clean & un-clipped
  const maxRpmDriveRelief = 1 - refinedBandWeights.maximum * 0.10;
  const exhaustDrive =
    spec.exhaustDrive *
    (1 + Math.max(0, powerAuthority) * 0.04) *
    (0.85 + 0.15 * valveOpenFactor) *
    maxRpmDriveRelief *
    (hasContext ? 0.92 + engineLoad * 0.22 - freeRevFactor * 0.08 + overrunLoad * 0.06 : 1);

  const loadCutoffMod = hasContext
    ? loadDelta * 480 + freeRevFactor * 240 - overrunLoad * 280
    : 0;
  const filterCutoffHz = clampRange(
    (spec.cutoffMin +
      Math.pow(rpmNorm, 1.15) * spec.cutoffSpan +
      refinedBandWeights.high * 220 +
      refinedBandWeights.maximum * 320 +
      t * 1350 +
      loadCutoffMod) *
      cutoffValveBoost,
    180,
    9200
  );

  const exhaustPeakGainDb =
    spec.peakGainDb *
    (0.72 + 0.28 * valveOpenFactor + (hasContext ? engineLoad * 0.12 : 0));

  const perfGainScale = 0.96 + Math.max(0, powerAuthority) * 0.12;
  const baseMasterGain = Math.max(
    0.072,
    (0.092 +
      rpmNorm * 0.135 +
      (refinedBandWeights.high * 0.016 +
        refinedBandWeights.maximum * 0.028 +
        highGearWarmth * 0.018) +
      t * 0.108 +
      (hasContext
        ? engineLoad * 0.036 + overrunLoad * 0.042 - freeRevFactor * 0.014 + revBlipBoost
        : 0)) *
      perfGainScale
  );

  return {
    engineType,
    cylinders: spec.cylinders,
    crankType: spec.crankType,
    isTurbocharged: spec.isTurbocharged,
    gatedShifter: spec.gatedShifter,
    firingHz,
    bankDetune: spec.bankDetune,
    subRatio: spec.subRatio,
    harmonicRatio: spec.harmonicRatio,
    overtoneRatio: spec.overtoneRatio,
    order4Ratio: spec.order4Ratio,
    bankAGain: bankBaseGain,
    bankBGain: bankBaseGain * 0.91,
    subGain,
    harmonicGain,
    overtoneGain,
    order4Gain,
    lopeHz,
    lopeDepth,
    exhaustDrive,
    filterCutoffHz,
    filterQ: spec.filterQ,
    exhaustPeakHz: clampRange(spec.peakBase + rpmNorm * spec.peakSpan, 140, 7500),
    exhaustPeakQ: spec.peakQ,
    exhaustPeakGainDb,
    secondaryPeakHz: clampRange(spec.secondaryPeakBase + rpmNorm * spec.secondaryPeakSpan, 240, 8200),
    secondaryPeakQ: spec.secondaryPeakQ,
    secondaryPeakGainDb:
      spec.secondaryPeakGainDb *
      (0.7 + 0.3 * valveOpenFactor + refinedBandWeights.maximum * 0.12),
    valveOpenFactor,
    intakeGain:
      spec.intakeBase *
      (0.18 + Math.max(t, engineLoad * 0.9) * 0.82) *
      (0.32 + rpmNorm * 0.56 + refinedBandWeights.maximum * 0.18 + speedNorm * 0.12) *
      (1 + freeRevFactor * 0.12),
    intakeCutoffHz: clampRange(
      spec.intakeCutoffBase +
        rpmNorm * 1550 +
        speedNorm * 280 +
        Math.max(t, engineLoad * 0.85) * 650,
      180,
      7800
    ),
    turboSpoolLevel,
    turboWhistleHz,
    turboAirGain,
    hybridWhineGain,
    hybridWhineHz,
    transmissionWhineHz,
    transmissionWhineGain,
    engineLoad,
    overrunLoad,
    freeRevFactor,
    luggingDepth,
    cabinIsolation: spec.cabinIsolation,
    limiterGate,
    masterEngineGain: Math.max(
      0.045,
      baseMasterGain * isolationPresence * limiterGate * shiftDipScale
    ),
    bandWeights: refinedBandWeights,
    speedNorm,
    crankBaseHz: spec.crankBaseHz,
    crankPulses: spec.crankPulses,
    overrunPopPitchHz: spec.overrunPopPitchHz,
    overrunPopCount: spec.overrunPopCount,
    overrunPopIntensity: spec.overrunPopIntensity,
    bovPitchHz: spec.bovPitchHz,
    bovIntensity: spec.bovIntensity,
  };
}

// ============================================================================
// Mobile & Tablet Audio Optimization, Compression, Harmonic Tables & Polyphony
// ============================================================================

export interface AudioDeviceProfile {
  isMobileOrTablet: boolean;
  maxTransientVoices: number;
  waveshaperOversample: 'none' | '2x';
  paramDeltaEpsilon: number;
  noiseDurationSec: number;
}

export function detectAudioDeviceProfile(hints?: {
  userAgent?: string;
  maxTouchPoints?: number;
  hardwareConcurrency?: number;
  coarsePointer?: boolean;
}): AudioDeviceProfile {
  const ua = (hints?.userAgent ?? '').toLowerCase();
  const uaMobile = /android|iphone|ipad|ipod|mobile|tablet|silk|kindle/.test(ua);
  const ipadDesktopUa =
    /macintosh/.test(ua) && (hints?.maxTouchPoints ?? 0) > 1;
  const lowCoreTouch =
    Boolean(hints?.coarsePointer) && (hints?.hardwareConcurrency ?? 8) <= 6;
  const isMobileOrTablet = uaMobile || ipadDesktopUa || lowCoreTouch;

  return {
    isMobileOrTablet,
    maxTransientVoices: isMobileOrTablet ? 6 : 12,
    waveshaperOversample: isMobileOrTablet ? 'none' : '2x',
    paramDeltaEpsilon: isMobileOrTablet ? 0.0028 : 0.0008,
    noiseDurationSec: isMobileOrTablet ? 3.2 : 4.0,
  };
}

export interface MasterDynamicsConfig {
  compressorThresholdDb: number;
  compressorKneeDb: number;
  compressorRatio: number;
  compressorAttackSec: number;
  compressorReleaseSec: number;
  masterGain: number;
  limiterCeiling: number;
}

export function computeMasterDynamicsConfig(
  isMobileOrTablet: boolean
): MasterDynamicsConfig {
  return {
    compressorThresholdDb: -15,
    compressorKneeDb: 14,
    compressorRatio: 4.5,
    compressorAttackSec: 0.003,
    compressorReleaseSec: isMobileOrTablet ? 0.16 : 0.12,
    masterGain: 0.56,
    limiterCeiling: 0.96,
  };
}

export function createMasterLimiterCurve(ceiling = 0.96): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const safeCeiling = clampRange(ceiling, 0.5, 0.99);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Linear transparency below ~0.72, smooth asymptotic soft-knee limiting up to ceiling
    if (Math.abs(x) <= 0.65) {
      curve[i] = x;
    } else {
      const sign = Math.sign(x);
      const excess = (Math.abs(x) - 0.65) / 0.35;
      const room = safeCeiling - 0.65;
      curve[i] = sign * (0.65 + room * Math.tanh(excess * 1.45));
    }
  }
  return curve;
}

export type NoiseTextureMode = 'warm_intake' | 'air_rush' | 'tire_grain';

/**
 * Generates a loopable mono noise buffer with cosine boundary crossfading so
 * WebAudio `loop = true` plays continuously without loop-seam clicks or pops.
 */
export function createSeamlessNoiseSamples(
  length: number,
  mode: NoiseTextureMode,
  seed = 1337
): Float32Array<ArrayBuffer> {
  const safeLen = Math.max(64, Math.floor(length));
  const fadeLen = Math.max(16, Math.min(Math.floor(safeLen * 0.1), 4096));
  const totalLen = safeLen + fadeLen;
  const raw = new Float32Array(totalLen);
  let state = (seed >>> 0) || 1;
  const nextRand = (): number => {
    // Mulberry32 deterministic PRNG for reproducible tests & zero-GC buffer fill
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let brown = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < totalLen; i++) {
    const white = nextRand() * 2 - 1;
    if (mode === 'warm_intake') {
      brown = (brown + 0.042 * white) / 1.042;
      raw[i] = brown * 2.9;
    } else if (mode === 'air_rush') {
      // Paul Kellet pink-noise approximation for silky turbo & aero air flow
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      raw[i] = (b0 + b1 + b2 + white * 0.1848) * 0.24;
    } else {
      // Modulated tire tread grain prevents repetitive static whistle during drifts
      const microMod = 0.72 + 0.28 * Math.sin((i / safeLen) * Math.PI * 2 * 11);
      brown = (brown + 0.11 * white) / 1.11;
      raw[i] = (brown * 1.45 + white * 0.22) * microMod;
    }
  }

  const out = new Float32Array(new ArrayBuffer(safeLen * 4));
  out.set(raw.subarray(0, safeLen));
  // Cosine crossfade extra continuation [safeLen .. totalLen-1] into head [0 .. fadeLen-1]
  // so sample [safeLen-1] transitions seamlessly into sample [0] on loop wrap
  for (let i = 0; i < fadeLen; i++) {
    const alpha = 0.5 * (1 - Math.cos((Math.PI * i) / fadeLen));
    out[i] = raw[safeLen + i] * (1 - alpha) + raw[i] * alpha;
  }

  return out;
}

export type EngineWaveRole = 'sub' | 'main' | 'harmonic' | 'upper';

/**
 * Builds Gibbs-tapered, band-limited Fourier coefficient arrays for WebAudio
 * PeriodicWave synthesis per crank architecture and harmonic role.
 * Eliminates raw sawtooth high-RPM aliasing and lowers mobile CPU load.
 */
export function computeBandLimitedHarmonics(
  crankType: CrankArchitecture,
  role: EngineWaveRole
): {real: Float32Array<ArrayBuffer>; imag: Float32Array<ArrayBuffer>} {
  const weightsByRole: Record<EngineWaveRole, number[]> = {
    sub: [1.0, 0.26, 0.07, 0.02],
    harmonic: [0.88, 0.48, 0.28, 0.15, 0.08, 0.04],
    upper: [0.94, 0.36, 0.15, 0.06, 0.025],
    main: (() => {
      switch (crankType) {
        case 'inline_4':
          return [0.95, 0.72, 0.42, 0.28, 0.18, 0.11, 0.06, 0.035, 0.02, 0.01];
        case 'inline_6':
          return [0.92, 0.76, 0.56, 0.40, 0.28, 0.19, 0.12, 0.075, 0.045, 0.025];
        case 'boxer_4':
          return [1.0, 0.56, 0.66, 0.34, 0.38, 0.22, 0.14, 0.08, 0.045, 0.02];
        case 'rotary_twin':
          return [0.76, 0.84, 0.64, 0.52, 0.38, 0.26, 0.18, 0.11, 0.065, 0.035, 0.02];
        case 'diesel':
          return [1.0, 0.48, 0.68, 0.34, 0.44, 0.26, 0.22, 0.15, 0.10, 0.06, 0.035, 0.02];
        case 'electric':
          return [1.0, 0.14, 0.05, 0.015];
        case 'cross_plane':
          return [1.0, 0.62, 0.54, 0.36, 0.24, 0.15, 0.10, 0.07, 0.045, 0.03, 0.02, 0.012];
        case 'flat_plane':
          return [0.86, 0.78, 0.44, 0.54, 0.26, 0.32, 0.18, 0.20, 0.10, 0.08, 0.045, 0.025];
        case 'odd_fire':
          return [0.92, 0.58, 0.64, 0.36, 0.38, 0.20, 0.15, 0.09, 0.06, 0.035, 0.02, 0.012];
        case 'even_v10':
          return [0.88, 0.70, 0.58, 0.44, 0.34, 0.22, 0.15, 0.10, 0.06, 0.035, 0.02, 0.01];
        case 'flat_6':
          return [0.90, 0.72, 0.50, 0.38, 0.28, 0.18, 0.12, 0.08, 0.05, 0.03, 0.018, 0.01];
        case 'v12_na':
          return [0.92, 0.74, 0.60, 0.45, 0.32, 0.21, 0.14, 0.09, 0.055, 0.03, 0.018, 0.01];
        case 'v12_luxury':
          return [1.0, 0.52, 0.28, 0.15, 0.08, 0.04, 0.02, 0.01];
        case 'v12_tt':
        case 'v6_tt_90':
        case 'v6_tt_60':
        default:
          return [0.98, 0.68, 0.46, 0.30, 0.20, 0.12, 0.08, 0.045, 0.025, 0.015];
      }
    })(),
  };

  const weights = weightsByRole[role];
  const len = weights.length + 1;
  const real = new Float32Array(new ArrayBuffer(len * 4));
  const imag = new Float32Array(new ArrayBuffer(len * 4));
  for (let k = 1; k < len; k++) {
    // Cosine Lanczos-style taper prevents ringing on sharp harmonic edges
    const taper = Math.cos((Math.PI * 0.5 * (k - 1)) / Math.max(1, weights.length));
    imag[k] = weights[k - 1] * (0.45 + 0.55 * taper);
  }
  return {real, imag};
}

/**
 * Rate-limited exponential RPM smoother preventing sudden pitch jumps during
 * rapid clutch drops, wheelspin spikes, or uneven frame deltas.
 */
export function smoothSlewRpm(
  currentRpm: number,
  targetRpm: number,
  dt: number,
  maxDeltaPerSec = 14000
): number {
  const hasCurrent = Number.isFinite(currentRpm) && currentRpm > 0;
  if (!Number.isFinite(targetRpm)) {
    return hasCurrent ? currentRpm : 0;
  }
  const safeTarget = Math.max(0, targetRpm);
  if (!hasCurrent) {
    return safeTarget;
  }
  const safeDt = clampRange(dt, 0.001, 0.05);
  const alpha = 1 - Math.exp(-safeDt / 0.018);
  const expStep = currentRpm + (safeTarget - currentRpm) * alpha;
  const maxStep = Math.max(500, maxDeltaPerSec) * safeDt;
  const delta = expStep - currentRpm;
  if (Math.abs(delta) > maxStep) {
    return currentRpm + Math.sign(delta) * maxStep;
  }
  return expStep;
}

export type TransientVoiceKind =
  | 'gear_change'
  | 'starter'
  | 'engine_stop'
  | 'stall'
  | 'gear_grind'
  | 'bov'
  | 'overrun_pop'
  | 'lockup_thump'
  | 'horn'
  | 'traffic_horn'
  | 'relay_tick'
  | 'fanfare'
  | 'race_light'
  | 'ui'
  | 'music_arp'
  | 'music_bass';

interface ActiveVoiceEntry {
  kind: TransientVoiceKind;
  priority: number;
  endSec: number;
}

/**
 * Priority-aware polyphony budget for transient one-shots so WebAudio never
 * saturates mobile/tablet audio threads. Continuous player engine layers live
 * outside this budget and are never evicted.
 */
export class AudioVoiceBudget {
  private readonly maxVoices: number;
  private readonly active: ActiveVoiceEntry[] = [];
  private readonly lastTriggerByKind = new Map<TransientVoiceKind, number>();

  constructor(maxVoices: number) {
    this.maxVoices = Math.max(2, Math.floor(maxVoices));
  }

  prune(nowSec: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (this.active[i].endSec <= nowSec) {
        this.active.splice(i, 1);
      }
    }
  }

  activeCount(nowSec: number): number {
    this.prune(nowSec);
    return this.active.length;
  }

  acquire(
    kind: TransientVoiceKind,
    priority: number,
    nowSec: number,
    durationSec: number,
    minIntervalSec = 0,
    maxPerKind = Infinity
  ): boolean {
    const safeNow = Number.isFinite(nowSec) ? nowSec : 0;
    const safeDur = clampRange(durationSec, 0.02, 2.5);
    this.prune(safeNow);

    if (minIntervalSec > 0) {
      const prev = this.lastTriggerByKind.get(kind);
      if (prev !== undefined && safeNow - prev < minIntervalSec) {
        return false;
      }
    }

    if (Number.isFinite(maxPerKind)) {
      let sameKindCount = 0;
      for (const entry of this.active) {
        if (entry.kind === kind) sameKindCount++;
      }
      if (sameKindCount >= maxPerKind) {
        return false;
      }
    }

    if (this.active.length >= this.maxVoices) {
      // Evict the lowest-priority active transient only if incoming priority is strictly higher
      let lowestIdx = -1;
      let lowestPriority = Infinity;
      for (let i = 0; i < this.active.length; i++) {
        if (this.active[i].priority < lowestPriority) {
          lowestPriority = this.active[i].priority;
          lowestIdx = i;
        }
      }
      if (lowestIdx >= 0 && priority > lowestPriority) {
        this.active.splice(lowestIdx, 1);
      } else {
        return false;
      }
    }

    this.active.push({
      kind,
      priority,
      endSec: safeNow + safeDur,
    });
    this.lastTriggerByKind.set(kind, safeNow);
    return true;
  }

  clear(): void {
    this.active.length = 0;
    this.lastTriggerByKind.clear();
  }
}

// ============================================================================
// AI Traffic & Race Opponent Engine State & Distance-Tiered Audio Synthesis
// ============================================================================

export type AiAudioTier = 'near' | 'distant' | 'culled';

export interface AiVehicleAudioMix {
  tier: AiAudioTier;
  isHighQuality: boolean;
  useOptimizedLowCost: boolean;
  crankType: CrankArchitecture;
  primaryFreqHz: number;
  secondaryFreqHz: number;
  primaryGain: number;
  secondaryGain: number;
  filterCutoffHz: number;
  filterQ: number;
  pan: number;
  dopplerRatio: number;
  attenuation: number;
}

const AI_ENGINE_GEAR_STEPS = [1, 2, 3, 4, 5, 6, 7] as const;

export interface EstimateAiEngineInput {
  speedMs: number;
  accelerating: boolean;
  braking: boolean;
  idleRpm: number;
  redlineRpm: number;
  maxRpm: number;
  engineType: EngineSoundType;
  car?: CarPreset;
}

export interface AiVehicleEngineStateEstimate {
  rpm: number;
  throttle: number;
}

export function estimateAiVehicleEngineStateInto(
  input: EstimateAiEngineInput,
  out: AiVehicleEngineStateEstimate
): AiVehicleEngineStateEstimate {
  const speedMs = Math.max(0, Number.isFinite(input.speedMs) ? input.speedMs : 0);
  const speedKmh = speedMs * 3.6;

  if (input.engineType === 'electric') {
    out.rpm = clampRange(speedMs * 245, 0, input.redlineRpm);
    out.throttle = input.braking
      ? 0
      : input.accelerating
        ? 0.82
        : speedMs > 1.0
          ? 0.32
          : 0.02;
    return out;
  }

  let rpm = input.idleRpm;
  if (input.car) {
    const car = input.car;
    const wheelCirc = 2 * Math.PI * Math.max(0.25, car.wheelRadiusM);
    const wheelRpm = (speedMs / wheelCirc) * 60;
    let bestRpm = car.idleRpm;
    for (const g of AI_ENGINE_GEAR_STEPS) {
      const ratio = car.gearRatios[g];
      if (!ratio) continue;
      const candidateRpm = wheelRpm * ratio * car.finalDriveRatio;
      bestRpm = candidateRpm;
      if (candidateRpm <= car.redlineRpm * 0.91) {
        break;
      }
    }
    const accelBoost = input.accelerating ? 260 : 0;
    rpm = clampRange(Math.max(car.idleRpm, bestRpm + accelBoost), car.idleRpm, car.maxRpm);
  } else {
    // Realistic 6-speed shift curve for traffic fleet vehicles
    const topGearSpeedKmh = input.engineType === 'diesel' ? 195 : 225;
    const gearCutoffsKmh = [0, 34, 62, 95, 134, 178, topGearSpeedKmh];
    let gearIndex = 1;
    while (gearIndex < gearCutoffsKmh.length - 1 && speedKmh > gearCutoffsKmh[gearIndex]) {
      gearIndex++;
    }
    const prevCutoff = gearCutoffsKmh[gearIndex - 1] * 0.55;
    const span = Math.max(18, gearCutoffsKmh[gearIndex] - prevCutoff);
    const gearFrac = clamp01((speedKmh - prevCutoff) / span);
    const usableSpan = Math.max(1200, input.redlineRpm * 0.92 - input.idleRpm);
    const rawRpm =
      speedMs < 0.8
        ? input.idleRpm + (input.accelerating ? 420 : 0)
        : input.idleRpm * 1.35 + gearFrac * usableSpan * 0.72 + (input.accelerating ? 360 : 0);
    rpm = clampRange(rawRpm, input.idleRpm, input.maxRpm);
  }

  out.rpm = rpm;
  out.throttle = input.braking
    ? 0
    : input.accelerating
      ? input.car
        ? 0.9
        : 0.72
      : speedMs > 1.2
        ? 0.3
        : 0.05;
  return out;
}

/** Allocation-friendly compatibility wrapper for callers outside realtime loops. */
export function estimateAiVehicleEngineState(input: EstimateAiEngineInput): AiVehicleEngineStateEstimate {
  return estimateAiVehicleEngineStateInto(input, {rpm: 0, throttle: 0});
}

export function resolveAiCrankArchitecture(
  engineType: EngineSoundType,
  cylinders: 4 | 6 | 8 | 10 | 12,
  engineLabel = ''
): CrankArchitecture {
  const label = engineLabel.toLowerCase();
  if (engineType === 'electric') return 'electric';
  if (engineType === 'diesel') return 'diesel';
  if (engineType === 'v6') return 'v6_tt_60';
  if (engineType === 'v8') {
    return label.includes('flat') ? 'flat_plane' : 'cross_plane';
  }
  if (engineType === 'other') {
    if (cylinders === 12) return 'v12_na';
    if (cylinders === 10) return 'even_v10';
    return 'flat_6';
  }
  return cylinders >= 6 ? 'v6_tt_60' : 'inline_4';
}

export function computeAiVehicleAudioMix(
  ai: AiAudioVehicleSnapshot,
  options: {
    playerCabinIsolation?: number;
    nearDistanceM?: number;
    maxAudibleDistanceM?: number;
  } = {}
): AiVehicleAudioMix {
  const nearDistanceM = options.nearDistanceM ?? 34;
  const maxAudibleDistanceM = options.maxAudibleDistanceM ?? 135;
  const iso = clamp01(options.playerCabinIsolation ?? 0.2);
  const crankType = resolveAiCrankArchitecture(
    ai.engineType,
    ai.cylinders,
    ai.engineLabel
  );

  if (!ai.engineRunning || !Number.isFinite(ai.distanceM) || ai.distanceM > maxAudibleDistanceM) {
    return {
      tier: 'culled',
      isHighQuality: false,
      useOptimizedLowCost: true,
      crankType,
      primaryFreqHz: 0,
      secondaryFreqHz: 0,
      primaryGain: 0,
      secondaryGain: 0,
      filterCutoffHz: 240,
      filterQ: 0.8,
      pan: 0,
      dopplerRatio: 1,
      attenuation: 0,
    };
  }

  const dist = Math.max(0.5, ai.distanceM);
  const isNear = dist <= nearDistanceM;
  const tier: AiAudioTier = isNear ? 'near' : 'distant';

  // Physical Doppler shift (c = 343 m/s; positive radialSpeedMs = receding -> lower pitch)
  const safeRadial = clampRange(ai.radialSpeedMs, -120, 120);
  const dopplerRatio = clampRange(343 / Math.max(220, 343 + safeRadial * 0.65), 0.84, 1.2);

  // Smooth inverse-distance attenuation + horizon rolloff to zero at maxAudibleDistanceM
  const rangeFrac = clamp01(1 - Math.max(0, dist - 4) / Math.max(10, maxAudibleDistanceM - 4));
  const attenuation = clamp01((7.5 / (dist + 7.5)) * Math.pow(rangeFrac, 0.72));

  // Player cabin glass insulation gently subdues external traffic/opponent volume
  const cabinScale = 1 - iso * 0.56;
  const perfScale = clampRange(0.72 + (ai.powerHp - 200) / 1400, 0.68, 1.32);
  const rpmNorm = clamp01(ai.rpm / Math.max(1000, ai.maxRpm));
  const t = clamp01(ai.throttle);
  const speedNorm = clamp01(Math.abs(ai.speedMs) / 75);

  const pan = clampRange(
    ai.relLateralM / Math.max(4.5, Math.abs(ai.relS) * 0.45 + 4.5),
    -0.88,
    0.88
  );

  const distFraction = clamp01(dist / maxAudibleDistanceM);

  if (ai.engineType === 'electric') {
    const moving = Math.abs(ai.speedMs) > 0.5 || t > 0.1;
    const baseHz = (165 + speedNorm * 1450 + rpmNorm * 950) * dopplerRatio;
    const evPresence = moving
      ? (0.045 + 0.055 * Math.max(speedNorm, t * 0.85)) * attenuation * cabinScale * perfScale
      : 0;
    const cutoffBase = isNear
      ? 2300 - iso * 650
      : clampRange(1350 * (1 - distFraction * 0.62), 260, 1350);

    return {
      tier,
      isHighQuality: isNear,
      useOptimizedLowCost: !isNear,
      crankType,
      primaryFreqHz: clampRange(baseHz, 120, 4200),
      secondaryFreqHz: isNear ? clampRange(baseHz * 2.0, 240, 6400) : 0,
      primaryGain: evPresence,
      secondaryGain: isNear ? evPresence * 0.28 : 0,
      filterCutoffHz: cutoffBase,
      filterQ: isNear ? 1.5 : 0.7,
      pan,
      dopplerRatio,
      attenuation,
    };
  }

  const firingHz = Math.max(24, (ai.rpm / 60) * (ai.cylinders / 2)) * dopplerRatio;
  const loadFactor = 0.5 + 0.5 * t + rpmNorm * 0.35;
  const primaryGain = clampRange(
    0.155 * attenuation * cabinScale * perfScale * loadFactor,
    0,
    0.22
  );

  let baseCutoff = 2400;
  let secondaryFreqHz = 0;
  let secondaryGain = 0;

  if (ai.engineType === 'diesel') {
    // Turbodiesel: heavier low-end fundamental, darker exhaust cutoff, audible VGT whistle when near
    baseCutoff = 880 + rpmNorm * 520 + t * 280;
    if (isNear) {
      secondaryFreqHz = ai.isTurbocharged
        ? clampRange((1950 + rpmNorm * 1400 + t * 700) * dopplerRatio, 1200, 5200)
        : clampRange(firingHz * 2.0, 60, 3200);
      secondaryGain = primaryGain * (ai.isTurbocharged ? 0.22 + t * 0.18 : 0.26);
    }
  } else if (ai.engineType === 'turbo' || (ai.isTurbocharged && isNear && t > 0.35)) {
    baseCutoff = 1650 + rpmNorm * 1500 + t * 650;
    if (isNear) {
      secondaryFreqHz = clampRange(
        (2350 + rpmNorm * 1850 + t * 900) * dopplerRatio,
        1400,
        6200
      );
      secondaryGain = primaryGain * (0.20 + t * 0.24);
    }
  } else {
    const highRevRichness = ai.engineType === 'other' || ai.engineType === 'v8' ? 1.18 : 1.0;
    baseCutoff = (1450 + rpmNorm * 2150 + t * 750) * highRevRichness;
    if (isNear) {
      const ratio = ai.engineType === 'other' || ai.engineType === 'v8' ? 2.0 : 1.5;
      secondaryFreqHz = clampRange(firingHz * ratio, 55, 6800);
      secondaryGain = primaryGain * (0.30 + t * 0.22);
    }
  }

  const filterCutoffHz = isNear
    ? clampRange(baseCutoff * (1 - iso * 0.42), 260, 4400)
    : clampRange(baseCutoff * (1 - distFraction * 0.7) * (1 - iso * 0.32), 210, 1450);

  return {
    tier,
    isHighQuality: isNear,
    useOptimizedLowCost: !isNear,
    crankType,
    primaryFreqHz: clampRange(firingHz, 22, 4200),
    secondaryFreqHz,
    primaryGain,
    secondaryGain,
    filterCutoffHz,
    filterQ: isNear ? 1.8 : 0.7,
    pan,
    dopplerRatio,
    attenuation,
  };
}

const _aiAudioEligibleScratch: Array<{item: AiAudioVehicleSnapshot; score: number}> = [];

export function selectActiveAiAudioTargets(
  candidates: readonly AiAudioVehicleSnapshot[],
  maxVoices: number,
  maxDistanceM = 135
): AiAudioVehicleSnapshot[] {
  const cap = Math.max(0, Math.floor(maxVoices));
  if (cap === 0 || candidates.length === 0) return [];

  let eligibleCount = 0;
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    if (!item.engineRunning || !Number.isFinite(item.distanceM) || item.distanceM > maxDistanceM) {
      continue;
    }
    if (item.engineType === 'electric' && Math.abs(item.speedMs) < 0.4 && item.throttle < 0.08) {
      continue;
    }
    const distScore = 100 / (Math.max(1, item.distanceM) + 4);
    const powerScore = clampRange(item.powerHp / 1200, 0, 1.5) * 0.8;
    const activeScore = item.throttle * 0.6;
    const score = distScore + powerScore + activeScore;
    if (eligibleCount < _aiAudioEligibleScratch.length) {
      const slot = _aiAudioEligibleScratch[eligibleCount];
      slot.item = item;
      slot.score = score;
    } else {
      _aiAudioEligibleScratch.push({item, score});
    }
    eligibleCount++;
  }

  // Partial selection sort for top-K voices without allocating per-frame sort tuples
  const count = Math.min(cap, eligibleCount);
  const out: AiAudioVehicleSnapshot[] = [];
  for (let i = 0; i < count; i++) {
    let bestIdx = i;
    let bestScore = _aiAudioEligibleScratch[i].score;
    for (let j = i + 1; j < eligibleCount; j++) {
      if (_aiAudioEligibleScratch[j].score > bestScore) {
        bestScore = _aiAudioEligibleScratch[j].score;
        bestIdx = j;
      }
    }
    if (bestIdx !== i) {
      const tmpItem = _aiAudioEligibleScratch[i].item;
      const tmpScore = _aiAudioEligibleScratch[i].score;
      _aiAudioEligibleScratch[i].item = _aiAudioEligibleScratch[bestIdx].item;
      _aiAudioEligibleScratch[i].score = _aiAudioEligibleScratch[bestIdx].score;
      _aiAudioEligibleScratch[bestIdx].item = tmpItem;
      _aiAudioEligibleScratch[bestIdx].score = tmpScore;
    }
    out.push(_aiAudioEligibleScratch[i].item);
  }
  return out;
}


