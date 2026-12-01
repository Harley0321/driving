import type {CarId, CarPreset, Gear} from '../types';

export type CrankArchitecture =
  | 'flat_plane'
  | 'cross_plane'
  | 'odd_fire'
  | 'even_v10'
  | 'boxer'
  | 'v12_na'
  | 'v12_tt'
  | 'v12_luxury'
  | 'v16_cross'
  | 'v6_tt_90'
  | 'v6_tt_60';

export interface EngineAcousticParams {
  cylinders: 6 | 8 | 10 | 12 | 16;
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
  crankBaseHz: number;
  crankPulses: number;
  overrunPopPitchHz: number;
  overrunPopCount: number;
  overrunPopIntensity: number;
  bovPitchHz: number;
  bovIntensity: number;
}

export interface CarAcousticSpec {
  cylinders: 6 | 8 | 10 | 12 | 16;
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
  // 2025-2026 Pagani Utopia: 6.0L AMG M158 Twin-Turbo 60deg V12, deep mechanical quad-titanium growl (not Zonda NA shriek)
  pagani: {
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

  // Koenigsegg Jesko Absolut: 5.0L 180deg Flat-Plane Twin-Turbo V8, 8,500 RPM + 20-bar air-injection anti-lag
  koenigsegg: {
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

  // 2025-2026 Bugatti Tourbillon: 8.3L NA Cosworth Cross-Plane V16 (9,000 RPM) + Tri-Motor Hybrid E-Axle
  bugatti: {
    cylinders: 16,
    crankType: 'v16_cross',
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
    lopeDepth: 0.18, // Cross-plane V16 raw low-RPM bass gurgle tapering cleanly at high RPM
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

  // Lamborghini Revuelto: 6.5L NA 60deg V12 (9,500 RPM) + Tri-Motor Hybrid, fierce Sant'Agata rasp & crackles
  lamborghini: {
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

  // Ferrari Daytona SP3: 6.5L NA 65deg V12 (9,500 RPM), pure Maranello singing metallic crescendo
  ferrari: {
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

  // McLaren 750S: 4.0L TT Flat-Plane M840T V8 tuned specifically for 8th-order harmonics & Intake Sound Generator
  mclaren: {
    cylinders: 8,
    crankType: 'flat_plane',
    isTurbocharged: true,
    gatedShifter: false,
    bankDetune: 1.0045,
    subRatio: 0.5,
    harmonicRatio: 1.5,
    overtoneRatio: 2.0, // 8th-order engine harmonic prominence
    order4Ratio: 3.0,
    subBase: 0.22, // Suppressed muddy lower orders per M840T tuning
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
    intakeBase: 0.062, // ISG mechanical diaphragm intake channel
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

  // Porsche 911 GT3 RS (992): 4.0L NA Boxer Flat-6 (9,000 RPM), ITB bark + metallic cup-car wail
  gt3rs: {
    cylinders: 6,
    crankType: 'boxer',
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
    lopeDepth: 0.14, // Boxer opposed-bank cadence at low RPM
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

  // Aston Martin Valkyrie: 6.5L NA Cosworth V12 (11,000+ RPM) + KERS Hybrid, brutal LMP1 intake + straight-cut gear whine
  valkyrie: {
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
    hybridWhineBase: 0.036, // Signature straight-cut Ricardo gearbox + KERS motor whine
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

  // Gordon Murray T.50: 3.9L NA Cosworth V12 (12,100 RPM), pure 90s F1 shriek + gated titanium shifter
  gma_t50: {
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
    hybridWhineBase: 0.018, // Ground-effect fan + gear-driven cams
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

  // Ferrari LaFerrari: 6.3L NA 65deg V12 + HY-KERS, soaring Maranello scream + e-motor assist
  laferrari: {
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

  // McLaren P1: 3.8L TT Flat-Plane V8 Hybrid, ferocious boost + wastegate hiss + e-motor fill
  p1: {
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

  // Porsche 918 Spyder: 4.6L NA 180deg Flat-Plane V8 Hybrid with Top-Exit Exhaust (9,150 RPM)
  porsche918: {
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

  // Hennessey Venom F5: 6.6L Twin-Turbo Cross-Plane Pushrod "Fury" V8, colossal low-end rumble & boost surge
  venom_f5: {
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

  // Porsche Carrera GT: 5.7L NA 68deg F1-derived V10 + beechwood gated manual
  carreragt: {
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

  // Lexus LFA: 4.8L NA 72deg Even-Fire Yamaha V10 with carbon surge-tank acoustic tuning
  lfa: {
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
    secondaryPeakBase: 2250, // Yamaha surge-tank secondary acoustic formant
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

  // Lamborghini Huracan STO: 5.2L NA 90deg Odd-Fire (54/90deg split-pin) V10 jagged chainsaw snarl + loud overruns
  huracan_sto: {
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

  // Ford GT: 3.5L Twin-Turbo 60deg EcoBoost V6, boost-heavy growl + prominent compressor air rush
  ford_gt: {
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

  // Corvette C8 Z06: 5.5L NA LT6 180deg Flat-Plane V8 (8,600 RPM), GT3-class metallic wail
  corvette_z06: {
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
    lopeDepth: 0, // Pure flat-plane LT6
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

  // Mercedes-AMG GT Black Series: 4.0L Twin-Turbo 180deg Flat-Plane V8 (distinct from cross-plane AMGs!)
  amg_gt_black: {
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
    lopeDepth: 0, // Flat-plane M178 LS2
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

  // Maserati MC20: 3.0L Twin-Turbo 90deg Nettuno V6, uneven 90deg crank cadence + pre-chamber mechanical edge
  maserati_mc20: {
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

  // Rolls-Royce Phantom VIII: 6.75L TT V12, acoustic sanctuary near-silent velvet torque
  rolls_phantom: {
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

  // 2025 Rolls-Royce Ghost Series II Black Badge: 6.75L TT V12, discreet dark velvet warmth
  rolls_ghost: {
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

  // Rolls-Royce Cullinan Black Badge: 6.75L TT V12, acoustic sanctuary cabin isolation
  rolls_cullinan: {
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

  // Mercedes-Maybach S680: 6.0L Twin-Turbo V12, effortless cushioned autobahn hush
  maybach_s680: {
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

  // Mercedes-Maybach GLS 600: 4.0L Twin-Turbo Cross-Plane V8, deeply muted Burmester sanctuary
  maybach_gls600: {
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

  // 2025 Bentley Flying Spur Speed: Updated to 4.0L Twin-Turbo Cross-Plane V8 PHEV (771 hp) + acoustic glass
  bentley_flying_spur: {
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

  // Bentley Bentayga Speed: 6.0L Twin-Turbo W12, acoustic laminated glass + refined velvet surge
  bentley_bentayga: {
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

  // 2025 Bentley Continental GT Speed: 4.0L Twin-Turbo Cross-Plane V8 PHEV (771 hp)
  bentley_continental: {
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

  // Aston Martin DB12: 4.0L Twin-Turbo Cross-Plane V8, deep guttural British bass growl
  aston_db12: {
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

  // Ferrari Roma: 3.9L Twin-Turbo Flat-Plane V8 (F154), GPF-damped elegance opening into crisp Italian flat-plane edge
  ferrari_roma: {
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
    lopeDepth: 0, // Flat-plane F154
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

  // 2025 Porsche Panamera Turbo S E-Hybrid: 4.0L TT Cross-Plane V8 PHEV (771 hp)
  porsche_panamera: {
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

  // BMW M8 Competition: 4.4L Twin-Turbo Cross-Plane S63 V8, dark booming baritone + M Sport rifle cracks
  bmw_m8: {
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

  // Lexus LC 500: 5.0L NA Cross-Plane 2UR-GSE V8, Yamaha-tuned linear bellow & cabin intake tube
  lexus_lc500: {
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

  // Aurelia V12 Bespoke GT: 6.3L NA Front-Mid V12, satin sculpted baritone-to-tenor GT howl & insulated executive cabin
  aurelia_gt: {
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
};

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

export function getCarAcousticSpec(carId: CarId): CarAcousticSpec {
  return CAR_ACOUSTIC_SPECS[carId];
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
  'gt3rs',
  'valkyrie',
  'gma_t50',
  'huracan_sto',
  'corvette_z06',
  'amg_gt_black',
  'ford_gt',
]);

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

  const torqueDemand =
    liveTech?.wheelTorqueNm !== undefined && gear !== 0
      ? clamp01(
          Math.max(0, liveTech.wheelTorqueNm) /
            Math.max(450, car.peakTorqueNm * Math.abs(car.gearRatios[gear] ?? 0) * 1.15)
        )
      : t * gearCoupling;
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
 * Computes physically accurate firing-order frequencies, crankshaft lope
 * asymmetry (cross-plane vs flat-plane vs odd-fire), dual-stage exhaust formants,
 * active exhaust valves, intake roar, twin-turbo boost/air rush, hybrid e-axle/gear whine,
 * drivetrain load, transmission mesh whine, overrun braking, and rev-limiter cut.
 */
export function computeEngineAcoustics(
  car: CarPreset,
  rpm: number,
  throttle: number,
  clockSec: number,
  liveTech?: LiveAcousticTechInput
): EngineAcousticParams {
  const spec = CAR_ACOUSTIC_SPECS[car.id];
  const t = clamp01(throttle);
  const rpmNorm = clamp01(rpm / car.maxRpm);
  const loadProfile = computeEngineLoad(car, rpm, t, liveTech);
  const {engineLoad, overrunLoad, freeRevFactor, luggingDepth, gearCoupling} =
    loadProfile;
  const hasContext =
    liveTech?.gear !== undefined || liveTech?.clutchEngagement !== undefined;
  const loadDelta = hasContext ? engineLoad - t : 0;

  const valveBias =
    liveTech?.driveMode === 'track'
      ? 0.28
      : liveTech?.driveMode === 'comfort'
        ? -0.2
        : 0;

  // True 4-stroke combustion firing frequency: (RPM / 60) * (cylinders / 2)
  const firingHz = Math.max(30, (rpm / 60) * (spec.cylinders / 2));

  // Soft-hard rev limiter bounce right at redline under throttle
  const atLimiter = rpm >= car.redlineRpm - 50 && t > 0.2;
  const limiterPulse = Math.sin(clockSec * Math.PI * 2 * 14);
  const limiterGate = atLimiter ? (limiterPulse > 0 ? 1.0 : 0.22) : 1.0;

  // Active valvetronic exhaust bypass: opens smoothly above valveOpenRpmFrac or high load (+ Drive Mode bias)
  const effectiveValveThresh = clamp01(spec.valveOpenRpmFrac - valveBias * 0.45);
  const valveRpmOpen = clamp01(
    (rpmNorm - effectiveValveThresh) / Math.max(0.15, 0.72 - effectiveValveThresh)
  );
  const valveDemand = hasContext ? Math.max(t * 0.65, engineLoad * 0.92) : t * 0.85;
  const valveOpenFactor = clamp01(
    Math.max(valveRpmOpen, valveDemand, overrunLoad * 0.35) + valveBias * 0.45
  );

  // Cross-plane / odd-fire lope: strongest at idle/midrange, intensifies under lugging strain & overrun
  const lopeHz = Math.max(8, firingHz * spec.lopeOrderRatio);
  const lopeTaper =
    spec.crankType === 'v16_cross' ? 1 - rpmNorm * 0.48 : 1 - rpmNorm * 0.25;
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
  const gear = liveTech?.gear;
  const speedKmh = Math.max(0, liveTech?.speedKmh ?? 0);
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

  // Combustion pressure & mechanical load tone shaping
  const subGain = Math.max(
    0.05,
    spec.subBase +
      (1 - rpmNorm) * 0.08 +
      (hasContext ? engineLoad * 0.075 - freeRevFactor * 0.035 + luggingDepth * 0.04 : 0)
  );
  const harmonicGain =
    spec.harmonicBase +
    rpmNorm * spec.harmonicSpan +
    t * 0.09 +
    (hasContext ? engineLoad * 0.04 + overrunLoad * 0.035 : 0);
  const overtoneGain =
    (spec.overtoneBase +
      Math.pow(rpmNorm, 1.2) * spec.overtoneSpan +
      t * 0.11 +
      freeRevFactor * 0.03) *
    (0.75 + 0.25 * valveOpenFactor);
  const order4Gain =
    (spec.order4Base + Math.pow(rpmNorm, 1.45) * spec.order4Span) *
    (0.4 + 0.6 * Math.max(t, engineLoad * 0.85));

  const exhaustDrive =
    spec.exhaustDrive *
    (0.85 + 0.15 * valveOpenFactor) *
    (hasContext ? 0.92 + engineLoad * 0.22 - freeRevFactor * 0.08 + overrunLoad * 0.06 : 1);

  const loadCutoffMod = hasContext
    ? loadDelta * 480 + freeRevFactor * 240 - overrunLoad * 280
    : 0;
  const filterCutoffHz = Math.max(
    180,
    (spec.cutoffMin +
      Math.pow(rpmNorm, 1.15) * spec.cutoffSpan +
      t * 1350 +
      loadCutoffMod) *
      cutoffValveBoost
  );

  const exhaustPeakGainDb =
    spec.peakGainDb *
    (0.72 + 0.28 * valveOpenFactor + (hasContext ? engineLoad * 0.12 : 0));

  const baseMasterGain =
    0.088 +
    rpmNorm * 0.148 +
    t * 0.112 +
    (hasContext
      ? engineLoad * 0.036 + overrunLoad * 0.042 - freeRevFactor * 0.014 + revBlipBoost
      : 0);

  return {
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
    bankAGain: 0.34,
    bankBGain: 0.31,
    subGain,
    harmonicGain,
    overtoneGain,
    order4Gain,
    lopeHz,
    lopeDepth,
    exhaustDrive,
    filterCutoffHz,
    filterQ: spec.filterQ,
    exhaustPeakHz: spec.peakBase + rpmNorm * spec.peakSpan,
    exhaustPeakQ: spec.peakQ,
    exhaustPeakGainDb,
    secondaryPeakHz: spec.secondaryPeakBase + rpmNorm * spec.secondaryPeakSpan,
    secondaryPeakQ: spec.secondaryPeakQ,
    secondaryPeakGainDb: spec.secondaryPeakGainDb * (0.7 + 0.3 * valveOpenFactor),
    valveOpenFactor,
    intakeGain:
      spec.intakeBase *
      (0.18 + Math.max(t, engineLoad * 0.9) * 0.82) *
      (0.35 + rpmNorm * 0.65) *
      (1 + freeRevFactor * 0.12),
    intakeCutoffHz:
      spec.intakeCutoffBase +
      rpmNorm * 1550 +
      Math.max(t, engineLoad * 0.85) * 650,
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
    masterEngineGain: baseMasterGain * isolationPresence * limiterGate * shiftDipScale,
    crankBaseHz: spec.crankBaseHz,
    crankPulses: spec.crankPulses,
    overrunPopPitchHz: spec.overrunPopPitchHz,
    overrunPopCount: spec.overrunPopCount,
    overrunPopIntensity: spec.overrunPopIntensity,
    bovPitchHz: spec.bovPitchHz,
    bovIntensity: spec.bovIntensity,
  };
}
