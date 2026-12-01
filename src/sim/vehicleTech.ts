import type {
  ActiveAeroMode,
  CarId,
  CarPreset,
  DriveModeId,
} from '../types';

export type PowertrainArchitecture =
  | 'NA'
  | 'TWIN_TURBO'
  | 'NA_HYBRID'
  | 'TT_HYBRID';

export type DrivetrainLayout = 'RWD' | 'AWD';

export type AeroSystemType =
  | 'passive'
  | 'active_wing'
  | 'active_drs'
  | 'airbrake'
  | 'ground_fan';

export type BrakeSystemType =
  | 'carbon_carbon'
  | 'ccm_r'
  | 'carbon_ceramic'
  | 'vented_steel';

export interface VehicleTechProfile {
  id: CarId;
  layout: DrivetrainLayout;
  architecture: PowertrainArchitecture;
  powertrainBadge: string;
  maxBoostBar: number;
  hasAntiLagFill: boolean;
  hybridPeakKw: number;
  hybridPeakTorqueNm: number;
  hybridLabel: string;
  aeroSystem: AeroSystemType;
  aeroLabel: string;
  drsCapable: boolean;
  airbrakeCapable: boolean;
  brakeSystem: BrakeSystemType;
  brakeLabel: string;
  brakeFadeTempC: number;
  rearWheelSteerDeg: number;
  chassisBadge: string;
  defaultDriveMode: DriveModeId;
}

export interface DriveModeCalibration {
  id: DriveModeId;
  label: string;
  shortLabel: string;
  throttleExponent: number;
  shiftScale: number;
  tcsSlipTolerance: number;
  hybridDeployGain: number;
  regenGain: number;
  exhaustValveBias: number;
  steeringResponseGain: number;
  activeAeroBias: number;
}

export const DRIVE_MODE_ORDER: DriveModeId[] = ['comfort', 'sport', 'track'];

export const DRIVE_MODE_PRESETS: Record<DriveModeId, DriveModeCalibration> = {
  comfort: {
    id: 'comfort',
    label: 'Comfort',
    shortLabel: 'COMFORT',
    throttleExponent: 1.32,
    shiftScale: 0.82,
    tcsSlipTolerance: 1.0,
    hybridDeployGain: 0.45,
    regenGain: 1.15,
    exhaustValveBias: -0.18,
    steeringResponseGain: 0.9,
    activeAeroBias: 0.4,
  },
  sport: {
    id: 'sport',
    label: 'Sport',
    shortLabel: 'SPORT',
    throttleExponent: 1.04,
    shiftScale: 1.0,
    tcsSlipTolerance: 1.06,
    hybridDeployGain: 0.8,
    regenGain: 1.0,
    exhaustValveBias: 0.08,
    steeringResponseGain: 1.0,
    activeAeroBias: 0.85,
  },
  track: {
    id: 'track',
    label: 'Track',
    shortLabel: 'TRACK',
    throttleExponent: 0.86,
    shiftScale: 1.15,
    tcsSlipTolerance: 1.14,
    hybridDeployGain: 1.0,
    regenGain: 0.85,
    exhaustValveBias: 0.34,
    steeringResponseGain: 1.12,
    activeAeroBias: 1.15,
  },
};

export interface VehicleTechOptions {
  driveMode?: DriveModeId;
  tcsEnabled?: boolean;
  autoRevMatchEnabled?: boolean;
}

export const VEHICLE_TECH_PROFILES: Record<CarId, VehicleTechProfile> = {
  veltari_canto: {
    id: 'veltari_canto',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.0L Twin-Turbo V12',
    maxBoostBar: 1.35,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure Mechanical',
    aeroSystem: 'airbrake',
    aeroLabel: '4-Flap Active Aero',
    drsCapable: false,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '410mm Carbon-Ceramic',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Carbo-Titanium Monocoque',
    defaultDriveMode: 'sport',
  },
  nordmark_fenris: {
    id: 'nordmark_fenris',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '5.0L Flat-Plane TT V8',
    maxBoostBar: 2.2,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: '9-Speed Air-Injection',
    aeroSystem: 'active_drs',
    aeroLabel: 'Active Twin-Blade DRS',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '410mm Ceramic Composite',
    brakeFadeTempC: 950,
    rearWheelSteerDeg: 3.0,
    chassisBadge: 'Triplex Damper + RWS',
    defaultDriveMode: 'track',
  },
  alsatia_souverain: {
    id: 'alsatia_souverain',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '8.3L NA V16 + Tri-Motor',
    maxBoostBar: 0,
    hasAntiLagFill: true,
    hybridPeakKw: 588,
    hybridPeakTorqueNm: 260,
    hybridLabel: '800V Tri-Motor e-Axle',
    aeroSystem: 'airbrake',
    aeroLabel: 'Active Telemetry Wing',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '420mm Carbon-Ceramic',
    brakeFadeTempC: 960,
    rearWheelSteerDeg: 2.0,
    chassisBadge: 'e-Torque Vector AWD',
    defaultDriveMode: 'sport',
  },
  ferroviere_etna: {
    id: 'ferroviere_etna',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '6.5L NA V12 + Tri-Motor',
    maxBoostBar: 0,
    hasAntiLagFill: true,
    hybridPeakKw: 140,
    hybridPeakTorqueNm: 150,
    hybridLabel: 'Tri-Motor e-AWD',
    aeroSystem: 'active_wing',
    aeroLabel: '3-Pos Active Wing',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'ccm_r',
    brakeLabel: '410mm CCM-R 10-Piston',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 3.0,
    chassisBadge: 'Torque-Vector AWD + RWS',
    defaultDriveMode: 'sport',
  },
  britannia_aether: {
    id: 'britannia_aether',
    layout: 'RWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '6.5L NA V12 + KERS',
    maxBoostBar: 0,
    hasAntiLagFill: true,
    hybridPeakKw: 119,
    hybridPeakTorqueNm: 140,
    hybridLabel: 'KERS High-Output Boost',
    aeroSystem: 'ground_fan',
    aeroLabel: 'Venturi Ground Tunnels',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_carbon',
    brakeLabel: 'Track Carbon-Carbon',
    brakeFadeTempC: 1120,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Active Pushrod Suspension',
    defaultDriveMode: 'track',
  },
  nordmark_kronos: {
    id: 'nordmark_kronos',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '3.9L NA V12 12.1k',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA Mechanical',
    aeroSystem: 'ground_fan',
    aeroLabel: 'Underbody Venturi Strakes',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'ccm_r',
    brakeLabel: '400mm Carbon-Ceramic',
    brakeFadeTempC: 960,
    rearWheelSteerDeg: 0,
    chassisBadge: '986 kg Ground-Suction Tub',
    defaultDriveMode: 'track',
  },
  veltari_solaris: {
    id: 'veltari_solaris',
    layout: 'RWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '6.3L NA V12 KERS',
    maxBoostBar: 0,
    hasAntiLagFill: true,
    hybridPeakKw: 120,
    hybridPeakTorqueNm: 145,
    hybridLabel: 'Kinetic MGU-K Hybrid',
    aeroSystem: 'active_drs',
    aeroLabel: 'Active Diffuser + Wing',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'ccm_r',
    brakeLabel: '398mm Track CCM',
    brakeFadeTempC: 960,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Traction Vector + Active Diff',
    defaultDriveMode: 'track',
  },
  britannia_vortex: {
    id: 'britannia_vortex',
    layout: 'RWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '3.8L TT V8 + E-Assist',
    maxBoostBar: 2.4,
    hasAntiLagFill: true,
    hybridPeakKw: 131,
    hybridPeakTorqueNm: 170,
    hybridLabel: 'Instant Torque-Fill E-Motor',
    aeroSystem: 'active_drs',
    aeroLabel: 'Hydraulic DRS + Airbrake',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'ccm_r',
    brakeLabel: '390mm SiC Ceramic',
    brakeFadeTempC: 990,
    rearWheelSteerDeg: 0,
    chassisBadge: 'RaceActive Hydraulic Roll',
    defaultDriveMode: 'track',
  },
  kessler_apex9: {
    id: 'kessler_apex9',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '4.6L NA V8 + Dual E-Drive',
    maxBoostBar: 0,
    hasAntiLagFill: true,
    hybridPeakKw: 210,
    hybridPeakTorqueNm: 180,
    hybridLabel: 'Dual-Motor e-AWD',
    aeroSystem: 'airbrake',
    aeroLabel: 'Active Rear Wing Flap',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '410mm Ceramic Regen',
    brakeFadeTempC: 950,
    rearWheelSteerDeg: 3.0,
    chassisBadge: 'Track Pack E-AWD + RWS',
    defaultDriveMode: 'sport',
  },
  caldera_taipan: {
    id: 'caldera_taipan',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.6L Twin-Turbo V8',
    maxBoostBar: 1.6,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure Twin-Turbo',
    aeroSystem: 'active_wing',
    aeroLabel: 'Low-Drag Vmax Aero',
    drsCapable: true,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Carbon-Ceramic',
    brakeFadeTempC: 930,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Featherweight Carbon Tub',
    defaultDriveMode: 'sport',
  },
  veltari_ardente: {
    id: 'veltari_ardente',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '6.5L NA 65° V12',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA V12',
    aeroSystem: 'passive',
    aeroLabel: 'Underbody Venturi Louvres',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '398mm Carbon-Ceramic',
    brakeFadeTempC: 930,
    rearWheelSteerDeg: 1.5,
    chassisBadge: 'Side-Slip Control 6.1',
    defaultDriveMode: 'sport',
  },
  britannia_albion: {
    id: 'britannia_albion',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '4.0L Twin-Scroll TT V8',
    maxBoostBar: 1.8,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Twin-Scroll Turbo',
    aeroSystem: 'active_drs',
    aeroLabel: 'Active Carbon Airbrake',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Ceramic Airbrake',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Proactive Electro-Hydraulic',
    defaultDriveMode: 'sport',
  },
  kessler_renn6: {
    id: 'kessler_renn6',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '4.0L NA Flat-6 9k',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA Motorsport',
    aeroSystem: 'active_drs',
    aeroLabel: 'Hydraulic Swan-Neck DRS',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '410mm Ceramic Composite',
    brakeFadeTempC: 960,
    rearWheelSteerDeg: 2.5,
    chassisBadge: 'Active Dampers + RWS',
    defaultDriveMode: 'track',
  },
  kessler_falke: {
    id: 'kessler_falke',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.7L NA Motorsport V10',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure Analog Ceramic Clutch',
    aeroSystem: 'airbrake',
    aeroLabel: 'Speed-Deploy Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '380mm Carbon-Ceramic',
    brakeFadeTempC: 910,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Twin-Plate Ceramic Clutch',
    defaultDriveMode: 'sport',
  },
  kurogane_raijin: {
    id: 'kurogane_raijin',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '4.8L NA Acoustic V10',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure Acoustic V10',
    aeroSystem: 'airbrake',
    aeroLabel: 'Speed-Deploy Gurney',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Carbon-Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 0,
    chassisBadge: '65% CFRP Transaxle',
    defaultDriveMode: 'sport',
  },
  ferroviere_lampo: {
    id: 'ferroviere_lampo',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.2L NA Odd-Fire V10',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA V10',
    aeroSystem: 'active_wing',
    aeroLabel: 'Clamshell + High Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'ccm_r',
    brakeLabel: '390mm CCM-R Racing',
    brakeFadeTempC: 980,
    rearWheelSteerDeg: 2.5,
    chassisBadge: 'Magnetic Ride + RWS',
    defaultDriveMode: 'track',
  },
  caldera_canyon: {
    id: 'caldera_canyon',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '3.5L Anti-Lag TT V6',
    maxBoostBar: 1.65,
    hasAntiLagFill: true,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Anti-Lag Twin-Turbo',
    aeroSystem: 'airbrake',
    aeroLabel: 'Hydraulic Active Wing',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '394mm Carbon-Ceramic',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Torsion-Bar Track Drop',
    defaultDriveMode: 'sport',
  },
  caldera_riptide: {
    id: 'caldera_riptide',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.5L NA Flat-Plane V8',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA 8,600 RPM',
    aeroSystem: 'active_wing',
    aeroLabel: 'Track Pack Carbon Aero',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '398mm Track Ceramic',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Adaptive Magnetic Dampers',
    defaultDriveMode: 'sport',
  },
  eisenhart_sturm: {
    id: 'eisenhart_sturm',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '4.0L Flat-Plane TT V8',
    maxBoostBar: 1.9,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: '9-Stage Traction Control',
    aeroSystem: 'active_drs',
    aeroLabel: 'Dual-Plane Active Flap',
    drsCapable: true,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '402mm Ceramic Composite',
    brakeFadeTempC: 950,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Coilover Adaptive Ride',
    defaultDriveMode: 'track',
  },
  veltari_scatto: {
    id: 'veltari_scatto',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '3.0L Pre-Chamber TT V6',
    maxBoostBar: 2.0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Twin-Spark Pre-Chamber',
    aeroSystem: 'passive',
    aeroLabel: 'Venturi Underfloor Aero',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Carbon-Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Structural Carbon Monocoque',
    defaultDriveMode: 'sport',
  },
  aureon_sovereign: {
    id: 'aureon_sovereign',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.75L Twin-Turbo V12',
    maxBoostBar: 1.05,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Predictive Gear Torque',
    aeroSystem: 'passive',
    aeroLabel: 'Acoustic Smooth Underbody',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '400mm Acoustic Vented',
    brakeFadeTempC: 760,
    rearWheelSteerDeg: 2.5,
    chassisBadge: 'Road-Scan Air Ride + RWS',
    defaultDriveMode: 'comfort',
  },
  aureon_nocturne: {
    id: 'aureon_nocturne',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.75L Nocturne TT V12',
    maxBoostBar: 1.15,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Dynamic Low-Gear Torque',
    aeroSystem: 'passive',
    aeroLabel: 'Clean Aero Sill Channels',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '410mm Vented Discs',
    brakeFadeTempC: 780,
    rearWheelSteerDeg: 2.5,
    chassisBadge: 'Planar Upper-Wishbone + RWS',
    defaultDriveMode: 'comfort',
  },
  aureon_bastion: {
    id: 'aureon_bastion',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.75L Nocturne TT V12',
    maxBoostBar: 1.2,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'All-Wheel Torque Split',
    aeroSystem: 'passive',
    aeroLabel: 'Acoustic Underbody Shielding',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '410mm Acoustic Vented',
    brakeFadeTempC: 790,
    rearWheelSteerDeg: 2.5,
    chassisBadge: 'Road-Scan Air + AWD + RWS',
    defaultDriveMode: 'comfort',
  },
  eisenhart_archon: {
    id: 'eisenhart_archon',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.0L Twin-Turbo V12',
    maxBoostBar: 1.15,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Active Torque Split AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Cd 0.23 Flush Aero',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '400mm Perforated Steel',
    brakeFadeTempC: 770,
    rearWheelSteerDeg: 4.5,
    chassisBadge: 'Active Hydro Body + 4.5° RWS',
    defaultDriveMode: 'comfort',
  },
  eisenhart_colossus: {
    id: 'eisenhart_colossus',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '4.0L Twin-Turbo V8',
    maxBoostBar: 1.4,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Active AWD Vectoring',
    aeroSystem: 'passive',
    aeroLabel: 'Active Air Curtain Floor',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '400mm Perforated Steel',
    brakeFadeTempC: 785,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Active Curve-Tilt Air Ride',
    defaultDriveMode: 'comfort',
  },
  aureon_regent: {
    id: 'aureon_regent',
    layout: 'AWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.0L TT V8 PHEV',
    maxBoostBar: 1.5,
    hasAntiLagFill: true,
    hybridPeakKw: 140,
    hybridPeakTorqueNm: 185,
    hybridLabel: 'High-Output PHEV Motor',
    aeroSystem: 'passive',
    aeroLabel: 'Flush Diffuser Floor',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '440mm SiC Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 3.0,
    chassisBadge: '48V e-Roll + eLSD + RWS',
    defaultDriveMode: 'sport',
  },
  aureon_citadel: {
    id: 'aureon_citadel',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.0L Twin-Turbo W12',
    maxBoostBar: 1.35,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Twin-Scroll W12 AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Bi-Plane Roof Spoiler',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '440mm SiC Ceramic',
    brakeFadeTempC: 930,
    rearWheelSteerDeg: 2.5,
    chassisBadge: '48V Dynamic Ride + RWS',
    defaultDriveMode: 'sport',
  },
  aureon_consort: {
    id: 'aureon_consort',
    layout: 'AWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.0L TT V8 PHEV',
    maxBoostBar: 1.5,
    hasAntiLagFill: true,
    hybridPeakKw: 140,
    hybridPeakTorqueNm: 185,
    hybridLabel: 'High-Output PHEV Motor',
    aeroSystem: 'airbrake',
    aeroLabel: 'Active Trunk Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '440mm SiC Ceramic',
    brakeFadeTempC: 930,
    rearWheelSteerDeg: 3.0,
    chassisBadge: '48V Dynamic Ride + RWS',
    defaultDriveMode: 'sport',
  },
  britannia_halberd: {
    id: 'britannia_halberd',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '4.0L Hot-V TT V8',
    maxBoostBar: 1.4,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Twin-Turbo e-Diff',
    aeroSystem: 'airbrake',
    aeroLabel: 'Slot-Vent Virtual Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '400mm CCM Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Adaptive DTX + e-Diff',
    defaultDriveMode: 'sport',
  },
  veltari_serena: {
    id: 'veltari_serena',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '3.9L Flat-Plane TT V8',
    maxBoostBar: 1.3,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Variable Boost Mgmt',
    aeroSystem: 'airbrake',
    aeroLabel: '3-Stage Active Spoiler',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Carbon-Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Side-Slip Control 6.0',
    defaultDriveMode: 'sport',
  },
  kessler_kontinent: {
    id: 'kessler_kontinent',
    layout: 'AWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.0L TT V8 PHEV',
    maxBoostBar: 1.5,
    hasAntiLagFill: true,
    hybridPeakKw: 140,
    hybridPeakTorqueNm: 185,
    hybridLabel: 'E-Hybrid Torque-Fill',
    aeroSystem: 'airbrake',
    aeroLabel: '3-Way Split Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '420mm Carbon-Ceramic',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 2.8,
    chassisBadge: 'Active Ride + RWS',
    defaultDriveMode: 'sport',
  },
  eisenhart_greif: {
    id: 'eisenhart_greif',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '4.4L Cross-V TT V8',
    maxBoostBar: 1.55,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Active Rear-Bias AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Carbon Splitter + Lip',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '400mm Carbon-Ceramic',
    brakeFadeTempC: 920,
    rearWheelSteerDeg: 0,
    chassisBadge: 'AWD Bias + Brake-by-Wire',
    defaultDriveMode: 'sport',
  },
  kurogane_akira: {
    id: 'kurogane_akira',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.0L NA V8',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Pure NA V8',
    aeroSystem: 'active_wing',
    aeroLabel: 'Speed-Deploy Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '6-Pot Vented Steel',
    brakeFadeTempC: 790,
    rearWheelSteerDeg: 2.0,
    chassisBadge: 'Variable-Ratio Steer + RWS',
    defaultDriveMode: 'sport',
  },
  alsatia_lumiere: {
    id: 'alsatia_lumiere',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '6.3L Front-Mid NA V12',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Dry-Sump RWD e-Diff',
    aeroSystem: 'active_wing',
    aeroLabel: 'Forged-Carbon Active Aero',
    drsCapable: false,
    airbrakeCapable: true,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '410mm Carbon-Ceramic',
    brakeFadeTempC: 940,
    rearWheelSteerDeg: 2.2,
    chassisBadge: 'Magnetorheological + RWS',
    defaultDriveMode: 'sport',
  },
};

export function getVehicleTechProfile(carId: CarId): VehicleTechProfile {
  return VEHICLE_TECH_PROFILES[carId];
}

export function getNextDriveMode(current: DriveModeId): DriveModeId {
  const idx = DRIVE_MODE_ORDER.indexOf(current);
  return DRIVE_MODE_ORDER[(idx + 1) % DRIVE_MODE_ORDER.length];
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/**
 * Simulates transient turbocharger boost spool and hybrid anti-lag torque fill.
 * Designed so sustained full throttle quickly reaches rated boost (= 1.0x rated torque)
 * while producing realistic off-boost spool delay & live bar pressure.
 */
export function stepTurboBoost(params: {
  currentBoostBar: number;
  profile: VehicleTechProfile;
  car: CarPreset;
  rpm: number;
  throttle: number;
  engineRunning: boolean;
  dt: number;
}): {
  boostBar: number;
  boostFrac: number;
  torqueMultiplier: number;
} {
  const {currentBoostBar, profile, car, rpm, throttle, engineRunning, dt} = params;
  if (profile.maxBoostBar <= 0 || !engineRunning) {
    return {
      boostBar: 0,
      boostFrac: 0,
      torqueMultiplier: 1,
    };
  }

  const rpmNorm = clamp01((rpm - car.idleRpm) / Math.max(1000, car.redlineRpm - car.idleRpm));
  const t = clamp01(throttle);
  // Target boost rises rapidly once RPM climbs past spool threshold under load
  const spoolBand = clamp01((rpmNorm - 0.08) / 0.34);
  const targetFrac = clamp01(spoolBand * (0.14 + 0.86 * t));
  const targetBar = targetFrac * profile.maxBoostBar;

  // Spool rate: anti-lag hybrids fill almost instantaneously (~0.14s), pure twin-turbos (~0.38s), blow-off drops quickly
  const rate =
    targetBar >= currentBoostBar
      ? profile.hasAntiLagFill
        ? 14.0
        : 7.5
      : 10.5;
  const alpha = 1 - Math.exp(-rate * dt);
  const nextBoostBar = clamp(
    currentBoostBar + (targetBar - currentBoostBar) * alpha,
    0,
    profile.maxBoostBar
  );
  const boostFrac = clamp01(nextBoostBar / profile.maxBoostBar);

  // Torque floor when boost isn't built yet (~86% NA/low-pressure base, 95% with hybrid anti-lag), scaling smoothly to 1.00 at target boost
  const offBoostFloor = profile.hasAntiLagFill ? 0.95 : 0.86;
  const torqueMultiplier = offBoostFloor + (1 - offBoostFloor) * Math.min(1, boostFrac * 1.15);

  return {
    boostBar: nextBoostBar,
    boostFrac,
    torqueMultiplier,
  };
}

/**
 * Simulates hybrid electric torque-fill at low RPM and regenerative braking recharging SoC.
 * Tapers e-boost near high-RPM redline so top speed stays faithful to rated `topSpeedKmh`.
 */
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
}): {
  batterySocPct: number;
  hybridPowerKw: number;
  eMotorTorqueNm: number;
  regenBrakeForceN: number;
} {
  const {
    currentSocPct,
    profile,
    car,
    rpm,
    speedMs,
    throttle,
    brake,
    engineRunning,
    driveMode,
    dt,
  } = params;

  if (profile.hybridPeakKw <= 0) {
    return {
      batterySocPct: 0,
      hybridPowerKw: 0,
      eMotorTorqueNm: 0,
      regenBrakeForceN: 0,
    };
  }

  const cal = DRIVE_MODE_PRESETS[driveMode];
  const soc = clamp(currentSocPct, 8, 98);
  const absSpeed = Math.abs(speedMs);
  const rpmRatio = clamp01(rpm / Math.max(1000, car.redlineRpm));
  const t = clamp01(throttle);
  const b = clamp01(brake);

  let hybridPowerKw = 0;
  let eMotorTorqueNm = 0;
  let regenBrakeForceN = 0;

  if (b > 0.04 && absSpeed > 1.8 && soc < 98) {
    // Regenerative braking harvests kinetic energy into the battery
    const regenFrac = clamp01(b * 1.15) * clamp01(absSpeed / 18) * cal.regenGain;
    const regenKw = Math.min(profile.hybridPeakKw * 0.72, profile.hybridPeakKw * 0.65 * regenFrac);
    hybridPowerKw = -regenKw;
    regenBrakeForceN = (regenKw * 1000) / Math.max(4.5, absSpeed);
  } else if (engineRunning && t > 0.12 && soc > 10) {
    // Instant low-RPM electric torque-fill that tapers gently above 75% RPM
    const deployAllow = clamp01((soc - 10) / 14);
    const lowRpmFill = clamp01(1 - Math.max(0, rpmRatio - 0.62) / 0.34);
    const deployFrac = t * cal.hybridDeployGain * deployAllow * (0.25 + 0.75 * lowRpmFill);
    hybridPowerKw = profile.hybridPeakKw * deployFrac;
    eMotorTorqueNm = profile.hybridPeakTorqueNm * deployFrac;
  } else if (engineRunning && absSpeed > 8 && t < 0.05 && soc < 88) {
    // Gentle overrun coasting harvest
    hybridPowerKw = -Math.min(18, profile.hybridPeakKw * 0.08 * cal.regenGain);
    regenBrakeForceN = Math.abs(hybridPowerKw * 1000) / Math.max(8, absSpeed);
  }

  // Integrate SoC% (scaled briskly enough to observe deploy/regen within a driving session)
  const deltaSoc = (-hybridPowerKw / Math.max(80, profile.hybridPeakKw)) * 0.42 * dt;
  const nextSocPct = clamp(soc + deltaSoc, 8, 98);

  return {
    batterySocPct: nextSocPct,
    hybridPowerKw,
    eMotorTorqueNm,
    regenBrakeForceN,
  };
}

/**
 * Evaluates active aerodynamics mode, wing extension [0..1], drag multiplier, and downforce multiplier.
 */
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
}): {
  activeAeroMode: ActiveAeroMode;
  aeroWingDeploy: number;
  dragMultiplier: number;
  downforceMultiplier: number;
  downforceKg: number;
} {
  const {currentDeploy, profile, car, speedMs, brake, throttle, steer, driveMode, dt} = params;
  const cal = DRIVE_MODE_PRESETS[driveMode];
  const speedKmh = Math.abs(speedMs) * 3.6;
  const b = clamp01(brake);
  const t = clamp01(throttle);
  const absSteer = Math.abs(steer);

  let mode: ActiveAeroMode = 'STOWED';
  let targetDeploy = 0;
  let dragMultiplier = 1.0;
  let downforceMultiplier = 1.0;
  let staticFanDownforceN = 0;

  if (profile.aeroSystem === 'ground_fan') {
    mode = 'GROUND_FAN';
    targetDeploy = speedKmh > 60 ? 0.75 : 0.45;
    staticFanDownforceN = (driveMode === 'track' ? 320 : 190) * 9.81;
    if (profile.airbrakeCapable && b > 0.42 && speedKmh > 95) {
      mode = 'AIRBRAKE';
      targetDeploy = 1.0;
      dragMultiplier = 1.28;
      downforceMultiplier = 1.38;
    } else if (profile.drsCapable && speedKmh > 190 && absSteer < 0.14 && t > 0.7 && driveMode !== 'comfort') {
      mode = 'DRS';
      targetDeploy = 0.22;
      dragMultiplier = 0.94;
      downforceMultiplier = 0.86;
    } else {
      downforceMultiplier = 1.15 * cal.activeAeroBias;
    }
  } else if (profile.aeroSystem === 'passive') {
    mode = 'STOWED';
    targetDeploy = 0;
  } else {
    if (profile.airbrakeCapable && b > 0.42 && speedKmh > 95) {
      mode = 'AIRBRAKE';
      targetDeploy = 1.0;
      dragMultiplier = 1.34;
      downforceMultiplier = 1.48;
    } else if (
      profile.drsCapable &&
      speedKmh > 185 &&
      absSteer < 0.14 &&
      t > 0.72 &&
      driveMode !== 'comfort'
    ) {
      mode = 'DRS';
      targetDeploy = 0.25;
      dragMultiplier = 0.94;
      downforceMultiplier = 0.84;
    } else if (speedKmh > 85 || (driveMode === 'track' && speedKmh > 35)) {
      mode = 'ACTIVE';
      const speedFrac = clamp01((speedKmh - 70) / 170);
      targetDeploy = clamp01((0.35 + 0.5 * speedFrac) * cal.activeAeroBias);
      dragMultiplier = 1.0 + targetDeploy * 0.04;
      downforceMultiplier = 1.0 + targetDeploy * 0.24;
    } else {
      mode = 'STOWED';
      targetDeploy = 0;
    }
  }

  const nextDeploy = clamp01(
    currentDeploy + (targetDeploy - currentDeploy) * (1 - Math.exp(-8 * dt))
  );
  const dynamicDownforceN =
    car.downforceCoeff * speedMs * speedMs * downforceMultiplier + staticFanDownforceN;
  const downforceKg = dynamicDownforceN / 9.81;

  return {
    activeAeroMode: mode,
    aeroWingDeploy: nextDeploy,
    dragMultiplier,
    downforceMultiplier,
    downforceKg,
  };
}

/**
 * Models brake rotor thermal state and high-temperature brake fade.
 */
export function stepBrakeThermal(params: {
  currentBrakeTempC: number;
  profile: VehicleTechProfile;
  speedMs: number;
  brake: number;
  massKg: number;
  dt: number;
}): {
  brakeTempC: number;
  brakeEfficiency: number;
} {
  const {currentBrakeTempC, profile, speedMs, brake, massKg, dt} = params;
  const ambientC = 28;
  const b = clamp01(brake);
  const absSpeed = Math.abs(speedMs);

  // Kinetic energy dissipated into rotors during braking
  const heatRate = b * absSpeed * (massKg / 1500) * 1.45;
  // Forced air cooling increases smoothly with vehicle speed
  const coolCoeff = 0.032 + absSpeed * 0.0024;
  const nextTemp = clamp(
    currentBrakeTempC + (heatRate - (currentBrakeTempC - ambientC) * coolCoeff) * dt,
    ambientC,
    1200
  );

  // Fade only starts noticeably past material fade temperature
  const overTemp = Math.max(0, nextTemp - profile.brakeFadeTempC);
  const fadeLoss = clamp(overTemp / 320, 0, 0.34);
  return {
    brakeTempC: nextTemp,
    brakeEfficiency: 1 - fadeLoss,
  };
}

/**
 * Computes AWD vs RWD wet/launch traction scaling and Drive-Mode-calibrated TCS torque modulation.
 */
export function evaluateTractionAndTcs(params: {
  rawDriveForceN: number;
  maxTireForceN: number;
  engagement: number;
  profile: VehicleTechProfile;
  driveMode: DriveModeId;
  tcsEnabled: boolean;
  weatherGripMultiplier: number;
  speedMs: number;
}): {
  driveForceN: number;
  tractionSlip: boolean;
  tcsIntervening: boolean;
} {
  const {
    rawDriveForceN,
    maxTireForceN,
    engagement,
    profile,
    driveMode,
    tcsEnabled,
    weatherGripMultiplier,
    speedMs,
  } = params;

  const isLowSpeed = Math.abs(speedMs) < 28;
  const awdLaunchBonus =
    profile.layout === 'AWD'
      ? 1.12 + (1 - clamp01(weatherGripMultiplier)) * 0.45 + (isLowSpeed ? 0.08 : 0)
      : 1.0;

  const effectiveGripLimit = maxTireForceN * awdLaunchBonus;
  const absRaw = Math.abs(rawDriveForceN);

  if (absRaw <= effectiveGripLimit) {
    return {
      driveForceN: rawDriveForceN,
      tractionSlip: false,
      tcsIntervening: false,
    };
  }

  const cal = DRIVE_MODE_PRESETS[driveMode];
  if (tcsEnabled && engagement > 0.35) {
    // TCS allows mode-calibrated slight slip (track = 14%, sport = 6%, comfort = 0%) before cutting excess torque cleanly
    const tcsCap = effectiveGripLimit * Math.min(1.04, 0.96 * cal.tcsSlipTolerance);
    return {
      driveForceN: Math.sign(rawDriveForceN) * Math.min(absRaw, tcsCap),
      tractionSlip: cal.tcsSlipTolerance > 1.08 && absRaw > effectiveGripLimit * 1.12,
      tcsIntervening: true,
    };
  }

  return {
    driveForceN: Math.sign(rawDriveForceN) * effectiveGripLimit,
    tractionSlip: absRaw > effectiveGripLimit * 1.05 && engagement > 0.4,
    tcsIntervening: false,
  };
}
