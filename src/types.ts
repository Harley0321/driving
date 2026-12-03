export type Gear = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type ScenarioId = 'tutorial' | 'city' | 'hills' | 'highway' | 'race';

export type RaceTrackId =
  | 'spa'
  | 'nurburgring'
  | 'lemans'
  | 'suzuka'
  | 'bathurst'
  | 'interlagos'
  | 'laguna_seca'
  | 'monza'
  | 'silverstone'
  | 'cota';

export type RaceOpponentClass = 'mixed' | 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM';

export type RaceModeId =
  | 'last_car_standing'
  | 'speed_trap'
  | 'checkpoint_rush'
  | 'showdown_1v1'
  | 'drift_king'
  | 'pursuit_escape'
  | 'time_attack'
  | 'circuit'
  | 'sprint'
  | 'drag'
  | 'elimination'
  | 'tournament';

export type RaceDifficulty = 'rookie' | 'pro' | 'legend';

export type RaceModeIconId =
  | 'last_car_standing'
  | 'speed_trap'
  | 'checkpoint_rush'
  | 'showdown_1v1'
  | 'drift_king'
  | 'pursuit_escape'
  | 'time_attack'
  | 'circuit'
  | 'sprint'
  | 'drag'
  | 'elimination'
  | 'tournament';

export interface RaceModeSpec {
  id: RaceModeId;
  iconId: RaceModeIconId;
  name: string;
  shortLabel: string;
  shortDesc: string;
  formatTag: string;
  rules: string;
  lapsLabel: string;
  hasTimer: boolean;
  defaultTimerSec: number;
  defaultLaps: number;
  gridOpponents: number;
  baseRewardCredits: number;
  winRewardCredits: number;
  championTrophy: boolean;
  isStraightStrip?: boolean;
  usesCheckpoints?: boolean;
  isSeries?: boolean;
  totalRounds?: number;
}

export interface RaceRewardSummary {
  creditsEarned: number;
  trophyEarned: boolean;
  isNewBestTime: boolean;
  isNewBestDrift: boolean;
  isNewBestSpeed: boolean;
  winRecorded: boolean;
  championCrowned: boolean;
  breakdown: string[];
}

export interface TournamentProgressState {
  active: boolean;
  round: number;
  totalRounds: number;
  points: number;
  trackOrder: RaceTrackId[];
}

export interface RaceProgressionState {
  credits: number;
  trophies: number;
  winsTotal: number;
  racesCompleted: number;
  winsByMode: Partial<Record<RaceModeId, number>>;
  bestLapByTrackCar: Record<string, number>;
  bestTimeByModeTrack: Record<string, number>;
  bestDriftScoreByTrack: Record<string, number>;
  bestDriftScoreOverall: number;
  bestSpeedTrapKmh: number;
  bestDragTimeSec: number | null;
  showdownRound: number;
  tournament: TournamentProgressState;
}

export interface RaceTrackPreset {
  id: RaceTrackId;
  name: string;
  shortName: string;
  country: string;
  realLengthKm: number;
  simLengthM: number;
  elevationGainM: number;
  cornerCount: number;
  famousCorners: string;
  defaultBackgroundId: BackgroundId;
  defaultLaps: number;
  summary: string;
}

export interface RaceStandingEntry {
  position: number;
  racerName: string;
  carId: CarId;
  carName: string;
  category: CarPreset['category'];
  isPlayer: boolean;
  finishTimeSec: number;
  gapSec: number;
  totalProgressM: number;
  eliminated?: boolean;
  eliminatedOrder?: number;
  driftScore?: number;
  finalTrapSpeedKmh?: number;
  peakTrapSpeedKmh?: number;
  seriesPoints?: number;
}

export interface RaceTelemetrySnapshot {
  modeId: RaceModeId;
  modeName: string;
  difficulty: RaceDifficulty;
  trackId: RaceTrackId;
  trackName: string;
  opponentClass: RaceOpponentClass;
  position: number;
  totalRacers: number;
  activeRacers: number;
  lap: number;
  totalLaps: number;
  lapTimeSec: number;
  previousLapTimeSec: number | null;
  bestLapTimeSec: number | null;
  liveDeltaSec?: number | null;
  lastLapDeltaSec?: number | null;
  totalRaceTimeSec: number;
  lapTimesSec: number[];
  countdownSec: number;
  lightsLit: number;
  countdownActive: boolean;
  goBannerTimerSec: number;
  raceFinished: boolean;
  raceFailed: boolean;
  failReason: string | null;
  winnerName: string | null;
  winnerCarName: string | null;
  winnerIsPlayer: boolean;
  standings: RaceStandingEntry[];
  nextCornerName: string;
  nextCornerAdvisory: string;
  // Mode-specific telemetry
  timeRemainingSec: number | null;
  checkpointsCleared: number;
  totalCheckpoints: number;
  nextCheckpointDistM: number | null;
  sector?: number;
  totalSectors?: number;
  recentCallout: string | null;
  // Speed Trap
  latestTrapSpeedKmh: number | null;
  finalTrapSpeedKmh: number | null;
  peakTrapSpeedKmh: number | null;
  leaderTrapSpeedKmh: number | null;
  // Drift King
  driftScore: number;
  driftLivePoints: number;
  driftCombo: number;
  driftActive: boolean;
  leaderDriftScore: number;
  // Pursuit Escape
  pursuitCapturePct: number;
  nearestPursuerDistM: number | null;
  pursuerCount: number;
  // Drag Race
  dragReactionSec: number | null;
  dragLaunchGrade: string | null;
  dragShiftBonusCount: number;
  dragStripLengthM: number;
  // Series (1v1 Showdown & Tournament)
  seriesRound: number;
  seriesTotalRounds: number;
  seriesPoints: number;
  seriesCanAdvance: boolean;
  seriesAdvanced: boolean;
  seriesChampion: boolean;
  seriesAdvancementRule: string | null;
  // Target & Reward preview
  rewardCredits: number;
  trophyEarned: boolean;
  isNewRecord: boolean;
}

export type WeatherId = 'clear' | 'rain' | 'snow' | 'fog';

export type BackgroundId =
  | 'alpine_day'
  | 'mountain_pass'
  | 'coastal_pacific'
  | 'snow_peaks'
  | 'desert_canyon'
  | 'golden_sunset'
  | 'misty_valley'
  | 'night_city';

export type TimeOfDayId =
  | 'auto'
  | 'dawn'
  | 'morning'
  | 'noon'
  | 'golden_hour'
  | 'dusk'
  | 'night';

export interface TimeOfDayPreset {
  id: TimeOfDayId;
  label: string;
  shortLabel: string;
  clockLabel: string;
  elevationDeg: number;
  azimuthDeg: number;
  kelvin: number;
  previewGradient: string;
}

export type TerrainMode =
  | 'grass'
  | 'mountain'
  | 'coastal'
  | 'snow'
  | 'desert'
  | 'urban';

export type HorizonMode =
  | 'alpine'
  | 'mountain_cliff'
  | 'coastal_ocean'
  | 'snow_alpine'
  | 'canyon'
  | 'sunset_ridge'
  | 'misty_ridge'
  | 'skyline';

export type BrandId =
  | 'veltari'
  | 'nordmark'
  | 'bellerive'
  | 'valcaro'
  | 'tauern'
  | 'morven'
  | 'margrave'
  | 'eisenhart'
  | 'kurogane'
  | 'caldera'
  | 'asagiri'
  | 'tatsumi'
  | 'hoshino'
  | 'shiden';

export type BrandEmblemKind =
  | 'solen_crest'
  | 'boreal_compass'
  | 'arch_spire'
  | 'prism_bolt'
  | 'tauern_chevron'
  | 'morven_pinion'
  | 'monolith_crest'
  | 'winged_octa'
  | 'kurogane_lattice'
  | 'caldera_delta'
  | 'asagiri_torii'
  | 'tatsumi_crest'
  | 'hoshino_star'
  | 'shiden_bolt';

export type CarId =
  | 'veltari_solen'
  | 'nordmark_skagen'
  | 'bellerive_couronne'
  | 'valcaro_breva'
  | 'veltari_rubino'
  | 'morven_severn'
  | 'tauern_karst6'
  | 'morven_stratum'
  | 'nordmark_kalmar'
  | 'veltari_astrale'
  | 'morven_cairn'
  | 'tauern_grat9'
  | 'caldera_mojave'
  | 'tauern_kamm'
  | 'kurogane_raijin'
  | 'valcaro_saetta'
  | 'caldera_redrock'
  | 'caldera_riptide'
  | 'eisenhart_sturm'
  | 'veltari_svelto'
  | 'margrave_palladian'
  | 'margrave_nocturne'
  | 'margrave_bastion'
  | 'eisenhart_archon'
  | 'eisenhart_colossus'
  | 'margrave_belgravia'
  | 'margrave_savile'
  | 'margrave_henley'
  | 'morven_cambria'
  | 'veltari_lario'
  | 'tauern_brenner'
  | 'eisenhart_greif'
  | 'kurogane_akira'
  | 'bellerive_lumiere'
  | 'asagiri_hakone_lt'
  | 'tatsumi_suisei_r'
  | 'shiden_kaze_r2'
  | 'asagiri_hayate_drift'
  | 'kurogane_raiju_awd'
  | 'hoshino_arashi_b4'
  | 'tatsumi_rekka_rs'
  | 'shiden_hibiki_cs'
  | 'hoshino_kurokaze_4w'
  | 'tatsumi_sora_m';


export type EngineSoundType =
  | 'petrol'
  | 'diesel'
  | 'turbo'
  | 'electric'
  | 'v6'
  | 'v8'
  | 'other';

export type EngineSoundProfile =
  | 'petrol'
  | 'diesel'
  | 'turbo'
  | 'electric'
  | 'v12_atelier'
  | 'v12_scream'
  | 'v12_hybrid'
  | 'v12_luxury'
  | 'v10_scream'
  | 'v8_flat'
  | 'v8_cross'
  | 'v8_na'
  | 'v8_hybrid'
  | 'v8_luxury_na'
  | 'v6_tt'
  | 'flat6'
  | 'inline4_na'
  | 'inline4_turbo'
  | 'inline6_tt'
  | 'rotary_twin'
  | 'boxer4_turbo'
  | 'v6_na_jdm';

export interface CarPreset {
  id: CarId;
  brandId: BrandId;
  make: string;
  model: string;
  year: number;
  name: string;
  shortName: string;
  category: 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM';
  bodyStyleLabel?: string;
  engineLabel: string;
  soundProfile: EngineSoundProfile;
  powerHp: number;
  peakTorqueNm: number;
  topSpeedKmh: number;
  /** Optional factory electronic speed governor limit (km/h) */
  speedLimiterKmh?: number;
  zeroToHundredSec: number;
  massKg: number;
  frontMassShare: number;
  cgHeightM: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelbaseM: number;
  frontTrackM: number;
  rearTrackM: number;
  groundClearanceM: number;
  frontWheelRadiusM: number;
  rearWheelRadiusM: number;
  frontWheelWidthM: number;
  rearWheelWidthM: number;
  engineInertia: number;
  wheelRadiusM: number;
  finalDriveRatio: number;
  gearRatios: Partial<Record<Gear, number>> &
    Record<-1 | 0 | 1 | 2 | 3 | 4 | 5, number>;
  idleRpm: number;
  stallRpm: number;
  optimalRpmLow: number;
  optimalRpmHigh: number;
  redlineRpm: number;
  maxRpm: number;
  torqueCurve: ReadonlyArray<[number, number]>;
  maxClutchCapacityNm: number;
  aeroDragCoeff: number;
  downforceCoeff: number;
  tireGripCoeff: number;
  brakeForceN: number;
  paintHex: number;
  paintName: string;
  accentHex: string;
  summary: string;
}

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type DriveModeId = 'comfort' | 'sport' | 'track';

export type HandlingPresetId = 'baseline' | 'street' | 'grip' | 'drift' | 'rally';

export type SurfaceType =
  | 'asphalt'
  | 'wet'
  | 'snow'
  | 'fog_damp'
  | 'kerb'
  | 'shoulder';

export type ActiveAeroMode =
  | 'STOWED'
  | 'ACTIVE'
  | 'DRS'
  | 'AIRBRAKE'
  | 'GROUND_FAN';

export interface ControlInputs {
  /** Steering angle normalized [-1 (left) .. +1 (right)] */
  steer: number;
  /** Throttle pedal [0 .. 1] */
  throttle: number;
  /** Foot brake pedal [0 .. 1] */
  brake: number;
  /** Clutch pedal depression: 0 = fully released/engaged, 1 = fully pressed/disengaged */
  clutchDepressed: number;
  /** Handbrake engaged */
  handbrake: boolean;
  /** Target gear requested */
  requestedGear: Gear;
  /** Left / Right turn indicator */
  turnSignal: 'none' | 'left' | 'right';
}

export interface DrivetrainState {
  engineRunning: boolean;
  stalled: boolean;
  rpm: number;
  gear: Gear;
  /** 0 = fully open (disengaged), 1 = fully locked (engaged) */
  clutchEngagement: number;
  /** True when clutch engagement is inside the friction bite window */
  inBiteZone: boolean;
  /** Strength of bite-point haptic vibration [0..1] */
  biteHapticStrength: number;
  /** Magnitude of RPM slip across clutch plates */
  clutchSlipRpm: number;
  /** Vehicle forward speed in m/s (negative in reverse) */
  speedMs: number;
  /** Speed in km/h (absolute) */
  speedKmh: number;
  /** Wheel angular speed equivalent engine RPM in current gear */
  targetSyncRpm: number;
  /** Instantaneous torque at wheels (Nm) */
  wheelTorqueNm: number;
  /** Instantaneous fuel consumption L/100km */
  fuelRateL100Km: number;
  /** Shift quality feedback event emitted on recent gear change */
  lastShiftQuality: 'none' | 'perfect' | 'good' | 'rough' | 'grind';
  /** Reason a shift attempt was blocked ('clutch' | 'direction' | 'overspeed' | 'none') */
  lastShiftBlockReason: 'none' | 'clutch' | 'direction' | 'overspeed';
  /** Active ABS modulation */
  absActive: boolean;
  /** Active traction / wheelspin slip */
  tractionSlip: boolean;
  /** Current road grade slope (radians, positive = uphill) */
  roadGradeRad: number;
  /** Recommended gear for current speed */
  recommendedGear: Gear;
  /** Direction of shift suggestion */
  shiftSuggestion: 'up' | 'down' | 'ok';
  /** Distance traveled in meters */
  distanceM: number;
  /** Lugging warning when RPM too low under throttle load */
  isLugging: boolean;
  /** Remaining tire tread/condition percentage [0..100] */
  tireConditionPct: number;
  /** Tire carcass/surface temperature in degrees Celsius */
  tireTempC: number;
  /** Active chassis & powertrain calibration mode */
  driveMode: DriveModeId;
  /** Active handling & suspension physics preset */
  handlingPreset: HandlingPresetId;
  /** Traction Control System enabled state */
  tcsEnabled: boolean;
  /** Auto Rev-Match downshift throttle blip enabled state */
  autoRevMatchEnabled: boolean;
  /** Instantaneous turbocharger boost pressure in Bar (0 for NA) */
  boostBar: number;
  /** Net electric motor deploy (+kW) or regenerative charge (-kW) */
  hybridPowerKw: number;
  /** Hybrid high-voltage battery State of Charge [0..100] */
  batterySocPct: number;
  /** Active aerodynamics operating state */
  activeAeroMode: ActiveAeroMode;
  /** Deployed rear wing / active flap fraction [0..1] */
  aeroWingDeploy: number;
  /** Instantaneous aerodynamic downforce load in kg-force */
  downforceKg: number;
  /** Estimated brake rotor temperature in degrees Celsius */
  brakeTempC: number;
  /** True when TCS is actively trimming wheelspin torque */
  tcsIntervening: boolean;
  /** True during an active auto rev-match downshift blip */
  revMatchBlipActive: boolean;
  /** Instantaneous lateral acceleration in G (+ right turn load, - left turn load) */
  latG: number;
  /** Instantaneous longitudinal acceleration in G (+ accel, - braking) */
  longG: number;
  /** Peak tire slip angle magnitude in degrees */
  slipAngleDeg: number;
  /** Signed vehicle sideslip / drift angle in degrees */
  driftAngleDeg: number;
  /** Suspension body roll angle in radians */
  bodyRollRad: number;
  /** Suspension body pitch angle in radians (+ squat, - brake dive) */
  bodyPitchRad: number;
  /** Active surface patch under tires */
  surfaceType: SurfaceType;
  /** True when rear slip exceeds drift threshold with sustained yaw/countersteer */
  isDrifting: boolean;
}

export interface WeatherPreset {
  id: WeatherId;
  label: string;
  gripMultiplier: number;
  dragMultiplier: number;
  fogDensity: number;
  fogColorHex: number;
  skyColorHex: number;
  sunIntensity: number;
  ambientIntensity: number;
  roadRoughness: number;
  visibilityMeters: number;
  advisory: string;
}

export interface BackgroundPreset {
  id: BackgroundId;
  label: string;
  subtitle: string;
  zenithHex: number;
  horizonHex: number;
  groundHex: number;
  sunHex: number;
  cloudHex: number;
  sunDirection: [number, number, number];
  sunIntensity: number;
  ambientIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  fogColorHex: number;
  fogBaseDensity: number;
  nightFactor: number;
  cloudDensity: number;
  terrainMode: TerrainMode;
  horizonMode: HorizonMode;
  headlightDemand: number;
  streetlampGlow: number;
  previewGradient: string;
}

export interface ScenarioPreset {
  id: ScenarioId;
  title: string;
  subtitle: string;
  speedLimitKmh: number;
  hasTraffic: boolean;
  hasTrafficLights: boolean;
  hasStopSigns: boolean;
  maxGradePercent: number;
  description: string;
}

export interface TutorialStep {
  id: string;
  stepNumber: number;
  title: string;
  instruction: string;
  hint: string;
}

export interface DrivingEventLog {
  timestampSec: number;
  type:
    | 'stall'
    | 'grind'
    | 'shift_perfect'
    | 'shift_good'
    | 'shift_rough'
    | 'bite_hold'
    | 'abs_trigger'
    | 'speeding'
    | 'red_light'
    | 'stop_sign'
    | 'collision'
    | 'lane_obstruction';
  detail: string;
}

export interface LapTelemetrySample {
  /** Seconds elapsed since the start of this lap (or session) */
  tSec: number;
  /** 1-based lap number */
  lap: number;
  /** Throttle position [0 .. 1] */
  throttle: number;
  /** Brake pedal position [0 .. 1] */
  brake: number;
  /** Engaged gear (-1=R, 0=N, 1..6) */
  gear: Gear;
  /** Vehicle speed in km/h */
  speedKmh: number;
}

export interface LapTelemetrySeries {
  lap: number;
  durationSec: number;
  maxSpeedKmh: number;
  avgThrottlePct: number;
  avgBrakePct: number;
  shiftCount: number;
  samples: LapTelemetrySample[];
}

export interface SessionReport {
  carId: CarId;
  carName: string;
  scenarioId: ScenarioId;
  weatherId: WeatherId;
  durationSec: number;
  distanceKm: number;
  overallScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  clutchSmoothnessScore: number;
  shiftQualityScore: number;
  ecoEfficiencyScore: number;
  trafficSafetyScore: number;
  stalls: number;
  grinds: number;
  perfectShifts: number;
  roughShifts: number;
  totalShifts: number;
  absEvents: number;
  speedingSeconds: number;
  redLightViolations: number;
  stopSignViolations: number;
  collisions: number;
  avgFuelL100Km: number;
  maxSpeedKmh: number;
  raceTrackName?: string;
  raceModeId?: RaceModeId;
  raceModeName?: string;
  raceDifficulty?: RaceDifficulty;
  racePosition?: number;
  raceTotalCars?: number;
  raceBestLapSec?: number | null;
  raceLapsCompleted?: number;
  raceWinnerName?: string;
  raceWinnerCarName?: string;
  raceWinnerIsPlayer?: boolean;
  raceFailed?: boolean;
  raceFailReason?: string | null;
  raceTotalTimeSec?: number;
  raceStandings?: RaceStandingEntry[];
  raceRewardsCredits?: number;
  raceTrophyEarned?: boolean;
  raceIsNewRecord?: boolean;
  raceDriftScore?: number;
  racePeakTrapSpeedKmh?: number;
  raceDragReactionSec?: number | null;
  raceDragLaunchGrade?: string | null;
  raceSeriesRound?: number;
  raceSeriesTotalRounds?: number;
  raceSeriesPoints?: number;
  raceSeriesChampion?: boolean;
  lapTelemetry: LapTelemetrySeries[];
  coachingTips: string[];
  recentEvents: DrivingEventLog[];
}

export interface WheelCalibration {
  enabled: boolean;
  deviceId: string;
  steerAxis: number;
  steerDeadzone: number;
  throttleAxis: number;
  throttleInverted: boolean;
  brakeAxis: number;
  brakeInverted: boolean;
  clutchAxis: number;
  clutchInverted: boolean;
  shiftUpButton: number;
  shiftDownButton: number;
  ignitionButton: number;
  handbrakeButton: number;
  /** Enables progressive high-speed steering sensitivity reduction for keyboard & controller */
  speedSensitiveSteering: boolean;
  /** High-speed damping / curve strength multiplier [0.25 .. 1.5] (1.0 = 100% Realistic) */
  steeringAssistStrength: number;
  /** Input shaping mode: auto-detect racing wheel vs gamepad thumbstick, or force one */
  controllerInputMode: 'auto' | 'gamepad' | 'wheel';
}

export interface AiAudioVehicleSnapshot {
  id: string;
  engineType: EngineSoundType;
  engineLabel: string;
  cylinders: 4 | 6 | 8 | 10 | 12;
  isTurbocharged: boolean;
  isHybrid: boolean;
  powerHp: number;
  peakTorqueNm: number;
  idleRpm: number;
  redlineRpm: number;
  maxRpm: number;
  rpm: number;
  throttle: number;
  speedMs: number;
  relS: number;
  relLateralM: number;
  distanceM: number;
  radialSpeedMs: number;
  engineRunning: boolean;
}
