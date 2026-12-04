import type {
  ActiveAeroMode,
  CarId,
  CarPreset,
  DriveModeId,
} from '../types';

export type DrivetrainLayout = 'RWD' | 'AWD' | 'FWD';
export type AeroSystemType =
  | 'passive'
  | 'active_wing'
  | 'active_drs'
  | 'ground_fan';

export interface DriveModeCalibration {
  id: DriveModeId;
  label: string;
  shortLabel: string;
  throttleExponent: number;
  steeringResponseGain: number;
  shiftScale: number;
  tcsHeadroom: number;
  hybridDeployScale: number;
}

export const DRIVE_MODE_ORDER: DriveModeId[] = ['comfort', 'sport', 'track'];

export const DRIVE_MODE_PRESETS: Record<DriveModeId, DriveModeCalibration> = {
  comfort: {
    id: 'comfort',
    label: 'Comfort',
    shortLabel: 'CMFT',
    throttleExponent: 1.24,
    steeringResponseGain: 0.9,
    shiftScale: 0.84,
    tcsHeadroom: 0.9,
    hybridDeployScale: 0.72,
  },
  sport: {
    id: 'sport',
    label: 'Sport',
    shortLabel: 'SPRT',
    throttleExponent: 1.0,
    steeringResponseGain: 1.0,
    shiftScale: 1.0,
    tcsHeadroom: 0.95,
    hybridDeployScale: 0.95,
  },
  track: {
    id: 'track',
    label: 'Track',
    shortLabel: 'TRCK',
    throttleExponent: 0.86,
    steeringResponseGain: 1.1,
    shiftScale: 1.15,
    tcsHeadroom: 0.98,
    hybridDeployScale: 1.12,
  },
};

export function getNextDriveMode(current: DriveModeId): DriveModeId {
  const idx = DRIVE_MODE_ORDER.indexOf(current);
  return DRIVE_MODE_ORDER[(idx + 1) % DRIVE_MODE_ORDER.length];
}

export interface VehicleTechOptions {
  driveMode?: DriveModeId;
  tcsEnabled?: boolean;
  autoRevMatchEnabled?: boolean;
}

export interface VehicleTechProfile {
  layout: DrivetrainLayout;
  defaultDriveMode: DriveModeId;
  maxBoostBar: number;
  boostSpoolRpm: number;
  hybridPeakKw: number;
  hybridMaxTorqueNm: number;
  aeroSystem: AeroSystemType;
  rearWheelSteerDeg: number;
  brakeFadeTempC: number;
  brakeThermalCapacity: number;
  powertrainBadge: string;
  aeroLabel: string;
  brakeLabel: string;
  chassisBadge: string;
}

export const VEHICLE_TECH_PROFILES: Record<CarId, VehicleTechProfile> = {
  veltari_solen: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.35,
    boostSpoolRpm: 2400,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 1080,
    brakeThermalCapacity: 1.15,
    powertrainBadge: '6.2L TT V12',
    aeroLabel: 'Active Split Wing',
    brakeLabel: 'CCM-R Ceramic',
    chassisBadge: 'Carbo-Ti Monocoque',
  },
  nordmark_skagen: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 1.85,
    boostSpoolRpm: 2900,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 1.8,
    brakeFadeTempC: 1120,
    brakeThermalCapacity: 1.2,
    powertrainBadge: '4.8L TT V8',
    aeroLabel: 'Low-Drag Active DRS',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Carbon Airframe',
  },
  bellerive_couronne: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 295,
    hybridMaxTorqueNm: 360,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.5,
    brakeFadeTempC: 1100,
    brakeThermalCapacity: 1.22,
    powertrainBadge: '6.8L V12 + e-Axle',
    aeroLabel: 'Active Twin-Fin DRS',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Tri-Motor AWD Tub',
  },
  valcaro_breva: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 155,
    hybridMaxTorqueNm: 220,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.8,
    brakeFadeTempC: 1090,
    brakeThermalCapacity: 1.18,
    powertrainBadge: '6.3L V12 Hybrid',
    aeroLabel: 'Delta Active Aero',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Axial e-AWD Tub',
  },
  veltari_rubino: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.4,
    brakeFadeTempC: 1050,
    brakeThermalCapacity: 1.12,
    powertrainBadge: '6.3L NA V12',
    aeroLabel: 'Vortex Active Flap',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Bonded Alloy Spaceframe',
  },
  morven_severn: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.45,
    boostSpoolRpm: 2500,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 1060,
    brakeThermalCapacity: 1.14,
    powertrainBadge: '4.2L TT V8',
    aeroLabel: 'Active Airbrake Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'MonoCage Carbon Tub',
  },
  tauern_karst6: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.6,
    brakeFadeTempC: 1080,
    brakeThermalCapacity: 1.18,
    powertrainBadge: '4.1L NA Flat-6',
    aeroLabel: 'Swan-Neck DRS Wing',
    brakeLabel: 'PCCB Ceramic',
    chassisBadge: 'Track Double-Wishbone',
  },
  morven_stratum: {
    layout: 'AWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 185,
    hybridMaxTorqueNm: 210,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.0,
    brakeFadeTempC: 1180,
    brakeThermalCapacity: 1.32,
    powertrainBadge: '6.1L V12 KERS',
    aeroLabel: 'Underfloor Venturi DRS',
    brakeLabel: 'Carbon-Carbon',
    chassisBadge: 'F1-Spec Monocoque',
  },
  nordmark_kalmar: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'ground_fan',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 1100,
    brakeThermalCapacity: 1.24,
    powertrainBadge: '4.1L 11.2k V12',
    aeroLabel: 'Ground-Effect Fan',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: '1,040kg Carbon Tub',
  },
  veltari_astrale: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 145,
    hybridMaxTorqueNm: 195,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 1080,
    brakeThermalCapacity: 1.16,
    powertrainBadge: '6.2L V12 HY-KERS',
    aeroLabel: 'Active Nose & Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Composite Monocoque',
  },
  morven_cairn: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.35,
    boostSpoolRpm: 2550,
    hybridPeakKw: 175,
    hybridMaxTorqueNm: 240,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 1.6,
    brakeFadeTempC: 1100,
    brakeThermalCapacity: 1.2,
    powertrainBadge: '4.3L TT V8 Hybrid',
    aeroLabel: 'Hydraulic Aero DRS',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'RaceActive Monocoque',
  },
  tauern_grat9: {
    layout: 'AWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 210,
    hybridMaxTorqueNm: 280,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.7,
    brakeFadeTempC: 1110,
    brakeThermalCapacity: 1.22,
    powertrainBadge: '4.5L V8 e-AWD',
    aeroLabel: 'Slot Extractor DRS',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Carbon-CFRP Tub',
  },
  caldera_mojave: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 2.05,
    boostSpoolRpm: 2950,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 1090,
    brakeThermalCapacity: 1.18,
    powertrainBadge: '6.4L TT V8',
    aeroLabel: 'High-Speed Trim Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Carbon Monocoque',
  },
  tauern_kamm: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 980,
    brakeThermalCapacity: 1.08,
    powertrainBadge: '5.3L NA V10',
    aeroLabel: 'Twin-Fairing Deck',
    brakeLabel: 'Forged Ceramic',
    chassisBadge: 'Open-Gate Carbon',
  },
  kurogane_raijin: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 1020,
    brakeThermalCapacity: 1.1,
    powertrainBadge: '4.9L NA V10',
    aeroLabel: 'Deployable Rear Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'CFRP Cabin Cell',
  },
  valcaro_saetta: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.3,
    brakeFadeTempC: 1070,
    brakeThermalCapacity: 1.16,
    powertrainBadge: '5.3L NA V10',
    aeroLabel: 'Dual-Tier Aero Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Hybrid Alu-Carbon',
  },
  caldera_redrock: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.45,
    boostSpoolRpm: 2350,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 1060,
    brakeThermalCapacity: 1.15,
    powertrainBadge: '3.9L TT V6',
    aeroLabel: 'Buttress Active Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Endurance Carbon Tub',
  },
  caldera_riptide: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 1.5,
    brakeFadeTempC: 1040,
    brakeThermalCapacity: 1.14,
    powertrainBadge: '5.4L Flat-Plane V8',
    aeroLabel: 'High-Downforce Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Widebody Carbon Spine',
  },
  eisenhart_sturm: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 1.38,
    boostSpoolRpm: 2300,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_drs',
    rearWheelSteerDeg: 2.0,
    brakeFadeTempC: 1050,
    brakeThermalCapacity: 1.15,
    powertrainBadge: '4.3L TT V8',
    aeroLabel: 'Dual-Plane GT Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Transaxle Aluminum',
  },
  veltari_svelto: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.55,
    boostSpoolRpm: 2450,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 1020,
    brakeThermalCapacity: 1.1,
    powertrainBadge: '3.1L TT V6',
    aeroLabel: 'Active Rear Spoiler',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Composite Monocoque',
  },
  margrave_palladian: {
    layout: 'RWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.15,
    boostSpoolRpm: 1650,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.0,
    brakeFadeTempC: 760,
    brakeThermalCapacity: 0.96,
    powertrainBadge: '6.6L TT V12',
    aeroLabel: 'Planar Underbody',
    brakeLabel: 'Ventilated Steel',
    chassisBadge: 'Architecture of Luxury',
  },
  margrave_nocturne: {
    layout: 'AWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.2,
    boostSpoolRpm: 1700,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.4,
    brakeFadeTempC: 780,
    brakeThermalCapacity: 1.0,
    powertrainBadge: '6.6L TT V12 AWD',
    aeroLabel: 'Acoustic Fairing',
    brakeLabel: 'Ventilated Steel',
    chassisBadge: 'Planar AWD Air',
  },
  margrave_bastion: {
    layout: 'AWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.22,
    boostSpoolRpm: 1700,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 780,
    brakeThermalCapacity: 1.02,
    powertrainBadge: '6.6L TT V12 AWD',
    aeroLabel: 'Active Air Curtain',
    brakeLabel: 'Heavy-Duty Iron',
    chassisBadge: 'All-Terrain Air AWD',
  },
  eisenhart_archon: {
    layout: 'AWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.25,
    boostSpoolRpm: 1750,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.5,
    brakeFadeTempC: 790,
    brakeThermalCapacity: 1.0,
    powertrainBadge: '6.1L TT V12 AWD',
    aeroLabel: 'Executive Smooth Floor',
    brakeLabel: 'Ventilated Steel',
    chassisBadge: 'E-Active Air Body',
  },
  eisenhart_colossus: {
    layout: 'AWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.32,
    boostSpoolRpm: 1850,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.4,
    brakeFadeTempC: 810,
    brakeThermalCapacity: 1.04,
    powertrainBadge: '4.2L TT V8 AWD',
    aeroLabel: 'Active Grille Shutters',
    brakeLabel: 'Composite Iron',
    chassisBadge: 'Active Roll AWD',
  },
  margrave_belgravia: {
    layout: 'AWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 1.38,
    boostSpoolRpm: 1900,
    hybridPeakKw: 135,
    hybridMaxTorqueNm: 260,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.6,
    brakeFadeTempC: 960,
    brakeThermalCapacity: 1.08,
    powertrainBadge: '4.2L V8 PHEV AWD',
    aeroLabel: 'Flush Deck Spoiler',
    brakeLabel: 'Carbon-Silicon',
    chassisBadge: '48V Active Roll AWD',
  },
  margrave_savile: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.35,
    boostSpoolRpm: 1800,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 980,
    brakeThermalCapacity: 1.08,
    powertrainBadge: '6.1L TT W12 AWD',
    aeroLabel: 'Twin-Vortex Roof Lip',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: '48V Anti-Roll AWD',
  },
  margrave_henley: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.4,
    boostSpoolRpm: 1950,
    hybridPeakKw: 140,
    hybridMaxTorqueNm: 265,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.5,
    brakeFadeTempC: 1020,
    brakeThermalCapacity: 1.12,
    powertrainBadge: '4.2L V8 PHEV AWD',
    aeroLabel: 'Deployable GT Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Torque-Vector AWD',
  },
  morven_cambria: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.35,
    boostSpoolRpm: 2100,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 1.8,
    brakeFadeTempC: 990,
    brakeThermalCapacity: 1.08,
    powertrainBadge: '4.2L TT V8',
    aeroLabel: 'Integrated Tail Blade',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Bonded Aluminum GT',
  },
  veltari_lario: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.3,
    boostSpoolRpm: 2150,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 1.5,
    brakeFadeTempC: 960,
    brakeThermalCapacity: 1.06,
    powertrainBadge: '4.1L TT V8',
    aeroLabel: 'Concealed Rear Wing',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Front-Mid Alloy GT',
  },
  tauern_brenner: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.38,
    boostSpoolRpm: 1950,
    hybridPeakKw: 140,
    hybridMaxTorqueNm: 255,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.8,
    brakeFadeTempC: 1020,
    brakeThermalCapacity: 1.12,
    powertrainBadge: '4.2L V8 PHEV AWD',
    aeroLabel: '3-Stage Split Wing',
    brakeLabel: 'PCCB Ceramic',
    chassisBadge: 'Active Ride AWD',
  },
  eisenhart_greif: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.36,
    boostSpoolRpm: 2050,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.0,
    brakeFadeTempC: 1000,
    brakeThermalCapacity: 1.1,
    powertrainBadge: '4.4L TT V8 AWD',
    aeroLabel: 'Active Lip & Diffuser',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Rear-Biased M-AWD',
  },
  kurogane_akira: {
    layout: 'RWD',
    defaultDriveMode: 'comfort',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 1.5,
    brakeFadeTempC: 820,
    brakeThermalCapacity: 1.0,
    powertrainBadge: '5.1L NA V8',
    aeroLabel: 'Flush Touring Aero',
    brakeLabel: 'Brembo Slotted Steel',
    chassisBadge: 'GA-L Rigid Coupe',
  },
  bellerive_lumiere: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'active_wing',
    rearWheelSteerDeg: 2.2,
    brakeFadeTempC: 1010,
    brakeThermalCapacity: 1.1,
    powertrainBadge: '6.6L NA V12',
    aeroLabel: 'Active Coachwork Lip',
    brakeLabel: 'Carbon-Ceramic',
    chassisBadge: 'Coachbuilt Aluminum',
  },
  asagiri_hakone_lt: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 740,
    brakeThermalCapacity: 0.92,
    powertrainBadge: '1.8L Twin-Cam I4',
    aeroLabel: 'Touge Ducktail',
    brakeLabel: 'Vented Touge Discs',
    chassisBadge: '1,020kg Live-Axle RWD',
  },
  tatsumi_suisei_r: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.32,
    boostSpoolRpm: 2800,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 830,
    brakeThermalCapacity: 1.02,
    powertrainBadge: '3.0L TT I6',
    aeroLabel: 'Wangan High Wing',
    brakeLabel: '4-Pot Forged Steel',
    chassisBadge: 'Torsen LSD RWD',
  },
  shiden_kaze_r2: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.18,
    boostSpoolRpm: 3000,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 810,
    brakeThermalCapacity: 0.98,
    powertrainBadge: '1.3L Seq TT Rotary',
    aeroLabel: '99-Spec Fixed Wing',
    brakeLabel: 'Slotted Alloy-Hat',
    chassisBadge: '50:50 Double-Wishbone',
  },
  asagiri_hayate_drift: {
    layout: 'RWD',
    defaultDriveMode: 'track',
    maxBoostBar: 1.65,
    boostSpoolRpm: 3100,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 860,
    brakeThermalCapacity: 1.02,
    powertrainBadge: '2.2L Big-Turbo I4',
    aeroLabel: 'Chassis-Mount GT Wing',
    brakeLabel: '6-Pot Drift Spec',
    chassisBadge: 'High-Angle 2-Way LSD',
  },
  kurogane_raiju_awd: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.42,
    boostSpoolRpm: 2950,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 1.8,
    brakeFadeTempC: 880,
    brakeThermalCapacity: 1.05,
    powertrainBadge: '2.8L TT I6 AWD',
    aeroLabel: 'Carbon Diffuser Wing',
    brakeLabel: 'Brembo Gold Iron',
    chassisBadge: 'ATTESA E-TS Pro AWD',
  },
  hoshino_arashi_b4: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.38,
    boostSpoolRpm: 2700,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 840,
    brakeThermalCapacity: 1.02,
    powertrainBadge: '2.5L Turbo Boxer-4',
    aeroLabel: 'Rally Box Wing',
    brakeLabel: 'Brembo 4-Pot Rally',
    chassisBadge: 'Symmetrical DCCD AWD',
  },
  tatsumi_rekka_rs: {
    layout: 'AWD',
    defaultDriveMode: 'track',
    maxBoostBar: 1.52,
    boostSpoolRpm: 2800,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 870,
    brakeThermalCapacity: 1.04,
    powertrainBadge: '2.0L Twin-Scroll AWD',
    aeroLabel: 'Carbon Gurney Wing',
    brakeLabel: '2-Piece Slotted Steel',
    chassisBadge: 'AYC Active Yaw AWD',
  },
  shiden_hibiki_cs: {
    layout: 'FWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 770,
    brakeThermalCapacity: 0.94,
    powertrainBadge: '2.0L High-Cam I4',
    aeroLabel: 'Hatch Roof Spoiler',
    brakeLabel: 'Track Vented Steel',
    chassisBadge: 'Helical LSD Seam-Weld',
  },
  hoshino_kurokaze_4w: {
    layout: 'AWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 1.48,
    boostSpoolRpm: 2650,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 850,
    brakeThermalCapacity: 1.02,
    powertrainBadge: '1.8L Turbo I4 AWD',
    aeroLabel: 'Wide-Fender Rally Aero',
    brakeLabel: '4-Pot Slotted Steel',
    chassisBadge: 'Torsen Twin-LSD AWD',
  },
  tatsumi_sora_m: {
    layout: 'RWD',
    defaultDriveMode: 'sport',
    maxBoostBar: 0,
    boostSpoolRpm: 0,
    hybridPeakKw: 0,
    hybridMaxTorqueNm: 0,
    aeroSystem: 'passive',
    rearWheelSteerDeg: 0,
    brakeFadeTempC: 840,
    brakeThermalCapacity: 1.0,
    powertrainBadge: '3.5L High-Rev NA V6',
    aeroLabel: 'Integrated Rear Wing',
    brakeLabel: 'Forged Monoblock',
    chassisBadge: 'All-Aluminum Mid-RWD',
  },
};

export function getVehicleTechProfile(carId: CarId): VehicleTechProfile {
  return VEHICLE_TECH_PROFILES[carId] ?? VEHICLE_TECH_PROFILES.bellerive_lumiere;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

export interface TurboBoostResult {
  boostBar: number;
  boostFrac: number;
  torqueMultiplier: number;
}

export function stepTurboBoostInto(
  out: TurboBoostResult,
  currentBoostBar: number,
  profile: VehicleTechProfile,
  car: CarPreset,
  rpm: number,
  throttle: number,
  engineRunning: boolean,
  dt: number
): TurboBoostResult {
  if (profile.maxBoostBar <= 0) {
    out.boostBar = 0;
    out.boostFrac = 0;
    out.torqueMultiplier = 1;
    return out;
  }

  const safeDt = clamp(dt, 0.0001, 0.1);
  if (!engineRunning) {
    const bleed = Math.exp(-12 * safeDt);
    out.boostBar = currentBoostBar * bleed;
    out.boostFrac = clamp01(out.boostBar / profile.maxBoostBar);
    out.torqueMultiplier = 1;
    return out;
  }

  const spoolSpan = Math.max(800, car.redlineRpm * 0.55 - profile.boostSpoolRpm * 0.45);
  const rpmSpoolFactor = clamp01(
    (rpm - profile.boostSpoolRpm * 0.45) / spoolSpan
  );
  const smoothRpmFactor = rpmSpoolFactor * rpmSpoolFactor * (3 - 2 * rpmSpoolFactor);
  const loadDemand = clamp01(throttle);
  const targetBoost =
    profile.maxBoostBar * smoothRpmFactor * Math.pow(loadDemand, 0.72);

  const tau = targetBoost >= currentBoostBar ? 0.18 : 0.085;
  const alpha = 1 - Math.exp(-safeDt / tau);
  const nextBoost = clamp(
    currentBoostBar + (targetBoost - currentBoostBar) * alpha,
    0,
    profile.maxBoostBar
  );
  const boostFrac = clamp01(nextBoost / profile.maxBoostBar);

  out.boostBar = nextBoost;
  out.boostFrac = boostFrac;
  // Reflect mild turbo lag at low boost without double-penalizing dyno curve's low-RPM taper
  out.torqueMultiplier = 0.94 + 0.06 * boostFrac;
  return out;
}

export function stepTurboBoost(params: {
  currentBoostBar: number;
  profile: VehicleTechProfile;
  car: CarPreset;
  rpm: number;
  throttle: number;
  engineRunning: boolean;
  dt: number;
}): TurboBoostResult {
  return stepTurboBoostInto(
    {boostBar: 0, boostFrac: 0, torqueMultiplier: 1},
    params.currentBoostBar,
    params.profile,
    params.car,
    params.rpm,
    params.throttle,
    params.engineRunning,
    params.dt
  );
}

export interface HybridSystemResult {
  batterySocPct: number;
  hybridPowerKw: number;
  eMotorTorqueNm: number;
  regenBrakeForceN: number;
}

export function stepHybridSystemInto(
  out: HybridSystemResult,
  currentSocPct: number,
  profile: VehicleTechProfile,
  car: CarPreset,
  rpm: number,
  speedMs: number,
  throttle: number,
  brake: number,
  engineRunning: boolean,
  driveMode: DriveModeId,
  dt: number
): HybridSystemResult {
  if (profile.hybridPeakKw <= 0) {
    out.batterySocPct = 0;
    out.hybridPowerKw = 0;
    out.eMotorTorqueNm = 0;
    out.regenBrakeForceN = 0;
    return out;
  }

  const safeDt = clamp(dt, 0.0001, 0.25);
  const modeCal = DRIVE_MODE_PRESETS[driveMode] ?? DRIVE_MODE_PRESETS.sport;
  const soc = clamp(currentSocPct, 0, 100);
  const thr = clamp01(throttle);
  const brk = clamp01(brake);
  const absSpeed = Math.abs(speedMs);

  let powerKw = 0;
  let eTorqueNm = 0;
  let regenForceN = 0;
  let nextSoc = soc;

  if (brk > 0.05 && absSpeed > 1.5 && soc < 99.5) {
    // Regenerative braking harvests kinetic energy into the HV battery
    const speedFactor = clamp01(absSpeed / 22);
    const maxRegenKw = profile.hybridPeakKw * 0.72;
    const regenKw = maxRegenKw * brk * speedFactor;
    powerKw = -regenKw;
    regenForceN = clamp((regenKw * 1000) / Math.max(4, absSpeed), 0, car.brakeForceN * 0.35);
    // Scaled battery capacity (~4.2 kWh usable buffer) for visible session SoC dynamics
    nextSoc = clamp(soc + (regenKw * safeDt) / 14, 0, 100);
  } else if (engineRunning && thr > 0.15 && soc > 2.0) {
    const socAvailability = clamp01((soc - 2) / 10);
    const rpmNorm = clamp01(rpm / Math.max(1000, car.redlineRpm));
    const torqueFill = 0.75 + 0.25 * (1 - rpmNorm);
    const deployFraction = clamp01((thr - 0.1) / 0.9) * modeCal.hybridDeployScale * socAvailability;
    powerKw = profile.hybridPeakKw * deployFraction * (0.75 + 0.25 * rpmNorm);
    eTorqueNm = profile.hybridMaxTorqueNm * deployFraction * torqueFill;
    nextSoc = clamp(soc - (powerKw * safeDt) / 18, 0, 100);
  }

  out.batterySocPct = nextSoc;
  out.hybridPowerKw = powerKw;
  out.eMotorTorqueNm = eTorqueNm;
  out.regenBrakeForceN = regenForceN;
  return out;
}

export function stepHybridSystem(params: {
  currentSocPct: number;
  profile: VehicleTechProfile;
  car: CarPreset;
  rpm: number;
  speedMs: number;
  throttle: number;
  brake: number;
  engineRunning: boolean;
  driveMode: DriveModeId;
  dt: number;
}): HybridSystemResult {
  return stepHybridSystemInto(
    {batterySocPct: 0, hybridPowerKw: 0, eMotorTorqueNm: 0, regenBrakeForceN: 0},
    params.currentSocPct,
    params.profile,
    params.car,
    params.rpm,
    params.speedMs,
    params.throttle,
    params.brake,
    params.engineRunning,
    params.driveMode,
    params.dt
  );
}

export interface ActiveAeroResult {
  activeAeroMode: ActiveAeroMode;
  aeroWingDeploy: number;
  downforceKg: number;
  dragMultiplier: number;
  downforceMultiplier: number;
}

export function stepActiveAero(params: {
  currentDeploy: number;
  profile: VehicleTechProfile;
  car: CarPreset;
  speedMs: number;
  brake: number;
  throttle: number;
  steer: number;
  driveMode: DriveModeId;
  dt: number;
}): ActiveAeroResult {
  const {
    currentDeploy,
    profile,
    car,
    speedMs,
    brake,
    throttle,
    steer,
    driveMode,
    dt,
  } = params;
  const safeDt = clamp(dt, 0.0001, 0.25);
  const absSpeed = Math.abs(speedMs);
  const absSteer = Math.abs(steer);
  const baseDynamicDownforceKg =
    (0.5 * 1.225 * car.downforceCoeff * 2.1 * absSpeed * absSpeed) / 9.81;

  if (profile.aeroSystem === 'ground_fan') {
    const fanAuthority = driveMode === 'track' ? 1.0 : driveMode === 'sport' ? 0.88 : 0.72;
    const targetDeploy = absSpeed > 2 ? fanAuthority : 0.45 * fanAuthority;
    const deploy = clamp01(
      currentDeploy + (targetDeploy - currentDeploy) * (1 - Math.exp(-10 * safeDt))
    );
    // Dedicated rear suction fan provides huge speed-independent ground-effect downforce
    const fanSuctionKg = 260 * fanAuthority + 95 * deploy;
    const downforceMultiplier = 1.35 + 0.35 * deploy;
    return {
      activeAeroMode: 'GROUND_FAN',
      aeroWingDeploy: deploy,
      downforceKg: baseDynamicDownforceKg * downforceMultiplier + fanSuctionKg,
      dragMultiplier: 1.02,
      downforceMultiplier,
    };
  }

  if (profile.aeroSystem === 'passive') {
    return {
      activeAeroMode: 'STOWED',
      aeroWingDeploy: 0,
      downforceKg: baseDynamicDownforceKg,
      dragMultiplier: 1.0,
      downforceMultiplier: 1.0,
    };
  }

  // Active wing / DRS systems
  let mode: ActiveAeroMode = 'STOWED';
  let targetDeploy = 0;
  let dragMultiplier = 1.0;
  let downforceMultiplier = 1.0;

  if (brake >= 0.45 && absSpeed >= 22) {
    mode = 'AIRBRAKE';
    targetDeploy = 1.0;
    dragMultiplier = 1.48;
    downforceMultiplier = 1.56;
  } else if (
    profile.aeroSystem === 'active_drs' &&
    absSpeed >= 48 &&
    throttle >= 0.75 &&
    absSteer < 0.14 &&
    brake < 0.05 &&
    driveMode !== 'comfort'
  ) {
    mode = 'DRS';
    targetDeploy = 0.85;
    dragMultiplier = 0.82;
    downforceMultiplier = 0.78;
  } else if (absSpeed >= 26 || (absSteer >= 0.18 && absSpeed >= 18)) {
    mode = 'ACTIVE';
    targetDeploy = clamp01(0.35 + (absSpeed - 20) / 70 + absSteer * 0.4);
    dragMultiplier = 1.04 + 0.06 * targetDeploy;
    downforceMultiplier = 1.15 + 0.25 * targetDeploy;
  }

  const deploy = clamp01(
    currentDeploy + (targetDeploy - currentDeploy) * (1 - Math.exp(-9.5 * safeDt))
  );

  return {
    activeAeroMode: mode,
    aeroWingDeploy: deploy,
    downforceKg: baseDynamicDownforceKg * downforceMultiplier,
    dragMultiplier,
    downforceMultiplier,
  };
}

export interface TractionAndTcsResult {
  driveForceN: number;
  tractionSlip: boolean;
  tcsIntervening: boolean;
}

export function evaluateTractionAndTcsInto(
  out: TractionAndTcsResult,
  rawDriveForceN: number,
  maxTireForceN: number,
  engagement: number,
  profile: VehicleTechProfile,
  driveMode: DriveModeId,
  tcsEnabled: boolean,
  weatherGripMultiplier: number,
  speedMs: number
): TractionAndTcsResult {
  const modeCal = DRIVE_MODE_PRESETS[driveMode] ?? DRIVE_MODE_PRESETS.sport;
  const absRaw = Math.abs(rawDriveForceN);
  const sign = Math.sign(rawDriveForceN);
  const safeMax = Math.max(400, maxTireForceN);

  // AWD splits longitudinal torque across 4 contact patches, yielding superior wet/launch traction
  // over single-axle RWD or FWD weight transfer limits.
  const layoutGripFactor =
    profile.layout === 'AWD'
      ? 1.08 + (1 - clamp01(weatherGripMultiplier)) * 0.16
      : profile.layout === 'FWD'
        ? 0.86
        : 0.94;
  const effectiveGripLimit = safeMax * layoutGripFactor;

  const isExceeding = absRaw > effectiveGripLimit && engagement > 0.18;

  if (!isExceeding) {
    out.driveForceN = rawDriveForceN;
    out.tractionSlip = false;
    out.tcsIntervening = false;
    return out;
  }

  if (tcsEnabled) {
    // Electronic TCS trims excess torque just below peak tire saturation so the car stays stable
    const speedBlend = clamp01(Math.abs(speedMs) / 35);
    const tcsCapRatio = clamp(modeCal.tcsHeadroom - (1 - speedBlend) * 0.03, 0.82, 0.97);
    const cappedForce = Math.min(effectiveGripLimit * tcsCapRatio, safeMax * 0.96);
    out.driveForceN = sign * cappedForce;
    out.tractionSlip = true;
    out.tcsIntervening = true;
    return out;
  }

  // With TCS off, wheelspin drops longitudinal traction below peak static grip
  const excessRatio = clamp((absRaw - effectiveGripLimit) / effectiveGripLimit, 0, 1.5);
  const spinLossFactor =
    profile.layout === 'AWD'
      ? clamp(0.95 - excessRatio * 0.08, 0.82, 0.95)
      : clamp(0.84 - excessRatio * 0.16, 0.62, 0.84);
  out.driveForceN = sign * effectiveGripLimit * spinLossFactor;
  out.tractionSlip = true;
  out.tcsIntervening = false;
  return out;
}

export function evaluateTractionAndTcs(params: {
  rawDriveForceN: number;
  maxTireForceN: number;
  engagement: number;
  profile: VehicleTechProfile;
  driveMode: DriveModeId;
  tcsEnabled: boolean;
  weatherGripMultiplier: number;
  speedMs: number;
}): TractionAndTcsResult {
  return evaluateTractionAndTcsInto(
    {driveForceN: 0, tractionSlip: false, tcsIntervening: false},
    params.rawDriveForceN,
    params.maxTireForceN,
    params.engagement,
    params.profile,
    params.driveMode,
    params.tcsEnabled,
    params.weatherGripMultiplier,
    params.speedMs
  );
}

export interface BrakeThermalResult {
  brakeTempC: number;
  brakeEfficiency: number;
}

export function stepBrakeThermal(params: {
  currentBrakeTempC: number;
  profile: VehicleTechProfile;
  speedMs: number;
  brake: number;
  massKg: number;
  dt: number;
}): BrakeThermalResult {
  const {currentBrakeTempC, profile, speedMs, brake, massKg, dt} = params;
  const safeDt = clamp(dt, 0.0001, 0.25);
  const ambientC = 28;
  const absSpeed = Math.abs(speedMs);
  const brk = clamp01(brake);

  const thermalCap = Math.max(0.75, profile.brakeThermalCapacity);
  const massFactor = clamp(massKg / 1550, 0.65, 1.75);
  const heatInputRate = (brk * absSpeed * 3.8 * massFactor) / thermalCap;
  const airflowCoolingRate =
    ((0.05 + absSpeed * 0.0022) * (currentBrakeTempC - ambientC)) / thermalCap;

  const nextTemp = clamp(
    currentBrakeTempC + (heatInputRate - airflowCoolingRate) * safeDt,
    ambientC,
    1350
  );

  let efficiency = 1.0;
  if (nextTemp > profile.brakeFadeTempC) {
    const overTemp = nextTemp - profile.brakeFadeTempC;
    efficiency = clamp(1.0 - overTemp / 420, 0.52, 1.0);
  }

  return {
    brakeTempC: nextTemp,
    brakeEfficiency: efficiency,
  };
}
