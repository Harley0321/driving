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
  veltari_solen: {
    id: 'veltari_solen',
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
  nordmark_skagen: {
    id: 'nordmark_skagen',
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
  bellerive_couronne: {
    id: 'bellerive_couronne',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '7.2L Twin-Scroll V12 + Tri-Motor',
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
  valcaro_breva: {
    id: 'valcaro_breva',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '6.2L NA V12 + Tri-Motor',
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
  morven_stratum: {
    id: 'morven_stratum',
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
  nordmark_kalmar: {
    id: 'nordmark_kalmar',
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
  veltari_astrale: {
    id: 'veltari_astrale',
    layout: 'RWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '6.1L NA V12 KERS',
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
  morven_cairn: {
    id: 'morven_cairn',
    layout: 'RWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.2L TT V8 + E-Assist',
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
  tauern_grat9: {
    id: 'tauern_grat9',
    layout: 'AWD',
    architecture: 'NA_HYBRID',
    powertrainBadge: '4.4L NA V8 + Dual E-Drive',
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
  caldera_mojave: {
    id: 'caldera_mojave',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.8L Twin-Turbo V8',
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
  veltari_rubino: {
    id: 'veltari_rubino',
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
  morven_severn: {
    id: 'morven_severn',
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
  tauern_karst6: {
    id: 'tauern_karst6',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '4.2L NA Flat-6 8.8k',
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
  tauern_kamm: {
    id: 'tauern_kamm',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.4L NA Motorsport V10',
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
  valcaro_saetta: {
    id: 'valcaro_saetta',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '5.0L NA Odd-Fire V10',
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
  caldera_redrock: {
    id: 'caldera_redrock',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '3.8L Anti-Lag TT V6',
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
  veltari_svelto: {
    id: 'veltari_svelto',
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
  margrave_palladian: {
    id: 'margrave_palladian',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.6L Twin-Turbo V12',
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
  margrave_nocturne: {
    id: 'margrave_nocturne',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.6L Nocturne TT V12',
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
  margrave_bastion: {
    id: 'margrave_bastion',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.6L Nocturne TT V12',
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
  margrave_belgravia: {
    id: 'margrave_belgravia',
    layout: 'AWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.2L TT V8 PHEV',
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
  margrave_savile: {
    id: 'margrave_savile',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '6.2L Twin-Turbo W12',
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
  margrave_henley: {
    id: 'margrave_henley',
    layout: 'AWD',
    architecture: 'TT_HYBRID',
    powertrainBadge: '4.2L TT V8 PHEV',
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
  morven_cambria: {
    id: 'morven_cambria',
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
  veltari_lario: {
    id: 'veltari_lario',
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
  tauern_brenner: {
    id: 'tauern_brenner',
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
  bellerive_lumiere: {
    id: 'bellerive_lumiere',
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
  asagiri_hakone_lt: {
    id: 'asagiri_hakone_lt',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '1.8L NA Twin-Cam I4',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: '2-Way Mechanical LSD',
    aeroSystem: 'passive',
    aeroLabel: 'Touge Ducktail & Chin Lip',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '4-Pot Vented Steel',
    brakeFadeTempC: 720,
    rearWheelSteerDeg: 0,
    chassisBadge: 'MacPherson Front + 4-Link Live Axle',
    defaultDriveMode: 'sport',
  },
  tatsumi_suisei_r: {
    id: 'tatsumi_suisei_r',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '3.0L Sequential TT Inline-6',
    maxBoostBar: 1.35,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Torsen RWD Differential',
    aeroSystem: 'active_wing',
    aeroLabel: 'Wangan Active Rear Spoiler',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '360mm 6-Pot Vented Steel',
    brakeFadeTempC: 800,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Double-Wishbone Alloy GT',
    defaultDriveMode: 'sport',
  },
  shiden_kaze_r2: {
    id: 'shiden_kaze_r2',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '1.3L Twin-Rotor Seq Turbo',
    maxBoostBar: 1.15,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: '50:50 Front-Mid Torsen',
    aeroSystem: 'passive',
    aeroLabel: 'Drift Blade Wing & Undertray',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '355mm Slotted Iron',
    brakeFadeTempC: 780,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Ultra-Low Center-of-Gravity Monocoque',
    defaultDriveMode: 'track',
  },
  asagiri_hayate_drift: {
    id: 'asagiri_hayate_drift',
    layout: 'RWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '2.2L Big-Turbo I4',
    maxBoostBar: 1.65,
    hasAntiLagFill: true,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Spool Lock Drift Diff',
    aeroSystem: 'passive',
    aeroLabel: 'Widebody Canards & Drift GT Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '370mm 6-Pot + Hydro Drift',
    brakeFadeTempC: 810,
    rearWheelSteerDeg: 0,
    chassisBadge: 'High-Angle Drift Knuckles',
    defaultDriveMode: 'track',
  },
  kurogane_raiju_awd: {
    id: 'kurogane_raiju_awd',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '2.8L Twin-Turbo Inline-6',
    maxBoostBar: 1.45,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Electronic Torque-Split AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Bi-Plane Forged Carbon Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '390mm Forged 6-Pot Track',
    brakeFadeTempC: 890,
    rearWheelSteerDeg: 2.0,
    chassisBadge: 'Active Yaw AWD + RWS',
    defaultDriveMode: 'track',
  },
  hoshino_arashi_b4: {
    id: 'hoshino_arashi_b4',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '2.5L Turbo Boxer-4',
    maxBoostBar: 1.4,
    hasAntiLagFill: true,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Driver-Controlled Center Diff',
    aeroSystem: 'passive',
    aeroLabel: 'Homologation Rally Box Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '355mm Gravel-Spec 6-Pot',
    brakeFadeTempC: 820,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Symmetrical Rally AWD + Inverted Coilovers',
    defaultDriveMode: 'sport',
  },
  tatsumi_rekka_rs: {
    id: 'tatsumi_rekka_rs',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '2.0L Twin-Scroll Turbo I4',
    maxBoostBar: 1.55,
    hasAntiLagFill: true,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Active Super-Yaw AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Dual-Tier Tarmac Carbon Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '365mm Twin-Scroll Track Spec',
    brakeFadeTempC: 840,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Active Center Diff + Yaw Vectoring',
    defaultDriveMode: 'track',
  },
  shiden_hibiki_cs: {
    id: 'shiden_hibiki_cs',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '2.0L High-Cam NA I4',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Helical Mechanical LSD',
    aeroSystem: 'passive',
    aeroLabel: 'Roofline Gurney Hatch Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '340mm Lightweight 4-Pot',
    brakeFadeTempC: 770,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Seam-Welded Featherweight Hatch',
    defaultDriveMode: 'track',
  },
  hoshino_kurokaze_4w: {
    id: 'hoshino_kurokaze_4w',
    layout: 'AWD',
    architecture: 'TWIN_TURBO',
    powertrainBadge: '1.8L Rally Turbo I4',
    maxBoostBar: 1.5,
    hasAntiLagFill: true,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Torsen Front & Rear AWD',
    aeroSystem: 'passive',
    aeroLabel: 'Carbon Rally Roof Wing',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'vented_steel',
    brakeLabel: '356mm Two-Piece Slotted Steel',
    brakeFadeTempC: 830,
    rearWheelSteerDeg: 0,
    chassisBadge: 'Homologation Wide-Fender AWD',
    defaultDriveMode: 'sport',
  },
  tatsumi_sora_m: {
    id: 'tatsumi_sora_m',
    layout: 'RWD',
    architecture: 'NA',
    powertrainBadge: '3.5L High-Rev NA V6',
    maxBoostBar: 0,
    hasAntiLagFill: false,
    hybridPeakKw: 0,
    hybridPeakTorqueNm: 0,
    hybridLabel: 'Titanium-Rod Mid-Engine LSD',
    aeroSystem: 'passive',
    aeroLabel: 'Integrated Aero Ducktail',
    drsCapable: false,
    airbrakeCapable: false,
    brakeSystem: 'carbon_ceramic',
    brakeLabel: '380mm Track Carbon-Ceramic',
    brakeFadeTempC: 910,
    rearWheelSteerDeg: 0,
    chassisBadge: 'All-Aluminum Mid-Engine Tub',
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
  if (profile.maxBoostBar <= 0 || !engineRunning) {
    out.boostBar = 0;
    out.boostFrac = 0;
    out.torqueMultiplier = 1;
    return out;
  }

  const rpmNorm = clamp01((rpm - car.idleRpm) / Math.max(1000, car.redlineRpm - car.idleRpm));
  const t = clamp01(throttle);
  const spoolBand = clamp01((rpmNorm - 0.08) / 0.34);
  const targetFrac = clamp01(spoolBand * (0.14 + 0.86 * t));
  const targetBar = targetFrac * profile.maxBoostBar;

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

  const offBoostFloor = profile.hasAntiLagFill ? 0.95 : 0.86;
  const torqueMultiplier = offBoostFloor + (1 - offBoostFloor) * Math.min(1, boostFrac * 1.15);

  out.boostBar = nextBoostBar;
  out.boostFrac = boostFrac;
  out.torqueMultiplier = torqueMultiplier;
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
    const regenFrac = clamp01(b * 1.15) * clamp01(absSpeed / 18) * cal.regenGain;
    const regenKw = Math.min(profile.hybridPeakKw * 0.72, profile.hybridPeakKw * 0.65 * regenFrac);
    hybridPowerKw = -regenKw;
    regenBrakeForceN = (regenKw * 1000) / Math.max(4.5, absSpeed);
  } else if (engineRunning && t > 0.12 && soc > 10) {
    const deployAllow = clamp01((soc - 10) / 14);
    const lowRpmFill = clamp01(1 - Math.max(0, rpmRatio - 0.62) / 0.34);
    const deployFrac = t * cal.hybridDeployGain * deployAllow * (0.25 + 0.75 * lowRpmFill);
    hybridPowerKw = profile.hybridPeakKw * deployFrac;
    eMotorTorqueNm = profile.hybridPeakTorqueNm * deployFrac;
  } else if (engineRunning && absSpeed > 8 && t < 0.05 && soc < 88) {
    hybridPowerKw = -Math.min(18, profile.hybridPeakKw * 0.08 * cal.regenGain);
    regenBrakeForceN = Math.abs(hybridPowerKw * 1000) / Math.max(8, absSpeed);
  }

  const deltaSoc = (-hybridPowerKw / Math.max(80, profile.hybridPeakKw)) * 0.42 * dt;
  out.batterySocPct = clamp(soc + deltaSoc, 8, 98);
  out.hybridPowerKw = hybridPowerKw;
  out.eMotorTorqueNm = eMotorTorqueNm;
  out.regenBrakeForceN = regenBrakeForceN;
  return out;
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
  const isLowSpeed = Math.abs(speedMs) < 28;
  const awdLaunchBonus =
    profile.layout === 'AWD'
      ? 1.12 + (1 - clamp01(weatherGripMultiplier)) * 0.45 + (isLowSpeed ? 0.08 : 0)
      : 1.0;

  const effectiveGripLimit = maxTireForceN * awdLaunchBonus;
  const absRaw = Math.abs(rawDriveForceN);

  if (absRaw <= effectiveGripLimit) {
    out.driveForceN = rawDriveForceN;
    out.tractionSlip = false;
    out.tcsIntervening = false;
    return out;
  }

  const cal = DRIVE_MODE_PRESETS[driveMode];
  if (tcsEnabled && engagement > 0.35) {
    const tcsCap = effectiveGripLimit * Math.min(1.04, 0.96 * cal.tcsSlipTolerance);
    out.driveForceN = Math.sign(rawDriveForceN) * Math.min(absRaw, tcsCap);
    out.tractionSlip = cal.tcsSlipTolerance > 1.08 && absRaw > effectiveGripLimit * 1.12;
    out.tcsIntervening = true;
    return out;
  }

  out.driveForceN = Math.sign(rawDriveForceN) * effectiveGripLimit;
  out.tractionSlip = absRaw > effectiveGripLimit * 1.05 && engagement > 0.4;
  out.tcsIntervening = false;
  return out;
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
