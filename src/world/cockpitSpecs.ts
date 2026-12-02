import {
  type ShifterLayoutSpec,
  getLayoutSlot3D,
  getShifterLayoutByFamily,
} from '../sim/shifterLayouts';
import type {CarId, CarPreset, Gear} from '../types';

export type InteriorTrimKind =
  | 'carbon'
  | 'forged_carbon'
  | 'titanium'
  | 'walnut'
  | 'aluminum';
export type SteeringWheelStyle = 'hyper_flat' | 'sport_round' | 'luxury_classic';
export type ShifterStyle = 'gated_billet' | 'booted_sport' | 'luxury_crest';
export type ClusterTheme =
  | 'horology'
  | 'tourbillon'
  | 'vermilion'
  | 'five_ring'
  | 'hyper'
  | 'luxury';
export type ConsoleStyle = 'sculpted_bridge' | 'raised_magnesium' | 'grand_tunnel';
export type KnobShape = 'sphere' | 'teardrop' | 'pistol' | 'crystal';
export type VentStyle = 'turbine' | 'hex_jet' | 'classic_organ';
export type SeatPatternStyle = 'quilted_diamond' | 'ribbed_sport';
export type DashArchitecture =
  | 'horology_bridge'
  | 'dual_cowl'
  | 'winged_monolith'
  | 'royal_gallery';
export type CabinPhilosophy = 'hypercar' | 'supercar' | 'luxury';
export type HorologyDetailLevel = 'tourbillon' | 'chronograph' | 'executive';

export interface ShifterGateCoord {
  x: number;
  z: number;
}

export const SHIFTER_PLATE_WIDTH_M = 0.168;
export const SHIFTER_PLATE_DEPTH_M = 0.148;
export const SHIFTER_COLUMNS = [-0.042, -0.014, 0.014, 0.042] as const;
export const SHIFTER_ROW_TOP = -0.040;
export const SHIFTER_ROW_BOT = 0.040;
export const SHIFTER_PIVOT_TO_GATE_M = 0.086;

/**
 * Default 4-column 6-speed + dedicated Reverse H-pattern gate coordinates (meters):
 *   1   3   5
 *   |   |   |
 *   +---+---+---+ (Neutral crossbar)
 *   |   |   |   |
 *   2   4   6   R
 */
export const SHIFTER_SLOTS: Partial<Record<Gear, ShifterGateCoord>> &
  Record<-1 | 0 | 1 | 2 | 3 | 4 | 5 | 6, ShifterGateCoord> = {
  [-1]: {x: SHIFTER_COLUMNS[3], z: SHIFTER_ROW_BOT}, // Reverse: dedicated far-right 4th gate
  0: {x: 0, z: 0}, // Neutral: center crossbar
  1: {x: SHIFTER_COLUMNS[0], z: SHIFTER_ROW_TOP}, // 1st: top-left
  2: {x: SHIFTER_COLUMNS[0], z: SHIFTER_ROW_BOT}, // 2nd: bottom-left
  3: {x: SHIFTER_COLUMNS[1], z: SHIFTER_ROW_TOP}, // 3rd: top-center-left
  4: {x: SHIFTER_COLUMNS[1], z: SHIFTER_ROW_BOT}, // 4th: bottom-center-left
  5: {x: SHIFTER_COLUMNS[2], z: SHIFTER_ROW_TOP}, // 5th: top-center-right
  6: {x: SHIFTER_COLUMNS[2], z: SHIFTER_ROW_BOT}, // 6th: bottom-center-right
};

const DEFAULT_GATE_LAYOUT = getShifterLayoutByFamily('bottom_right_6');

export interface ShifterMechanicalState {
  pos: ShifterGateCoord;
  collarLift: number;
  grindTimerSec: number;
  grindTargetGear: Gear | null;
  grindOffsetX: number;
  grindOffsetZ: number;
}

export function createInitialShifterMechanicalState(
  layout?: ShifterLayoutSpec
): ShifterMechanicalState {
  const start = layout ? getLayoutSlot3D(layout, 0) : SHIFTER_SLOTS[0];
  return {
    pos: {x: start.x, z: start.z},
    collarLift: 0,
    grindTimerSec: 0,
    grindTargetGear: null,
    grindOffsetX: 0,
    grindOffsetZ: 0,
  };
}

/**
 * Pure two-phase H-gate shifter kinematics:
 * moves through the neutral crossbar (z=0) before crossing between vertical gates,
 * replicating real mechanical H-gate linkage travel rather than diagonal clipping.
 */
export function stepShifterGatePosition(
  current: ShifterGateCoord,
  targetGear: Gear,
  dt: number,
  layout?: ShifterLayoutSpec
): ShifterGateCoord {
  const target = layout
    ? getLayoutSlot3D(layout, targetGear)
    : (SHIFTER_SLOTS[targetGear] ?? getLayoutSlot3D(DEFAULT_GATE_LAYOUT, targetGear));
  const clampedDt = Math.min(0.06, Math.max(0, dt));
  const step = Math.min(1, clampedDt * 30);
  const dx = Math.abs(target.x - current.x);

  // Crossing between gate columns requires routing via neutral crossbar (z ≈ 0)
  if (dx > 0.006 && Math.abs(current.z) > 0.012) {
    return {
      x: current.x,
      z: current.z + (0 - current.z) * step,
    };
  }
  // Glide sideways along neutral crossbar first, then plunge into target gear slot
  if (dx > 0.003) {
    return {
      x: current.x + (target.x - current.x) * step,
      z: current.z + (0 - current.z) * step,
    };
  }
  return {
    x: target.x,
    z: current.z + (target.z - current.z) * step,
  };
}

export function stepShifterMechanicalState(
  state: ShifterMechanicalState,
  engagedGear: Gear,
  requestedGear: Gear,
  shiftGrindTriggered: boolean,
  dt: number,
  layout?: ShifterLayoutSpec
): ShifterMechanicalState {
  const activeLayout = layout ?? DEFAULT_GATE_LAYOUT;
  const nextPos = stepShifterGatePosition(state.pos, engagedGear, dt, layout);
  const revSlot = activeLayout.slots3d[-1];
  const nearReverseCol =
    revSlot !== undefined &&
    Math.abs(nextPos.x - revSlot.x) < 0.011 &&
    Math.sign(nextPos.z) === Math.sign(revSlot.z) &&
    Math.abs(nextPos.z) > 0.012;
  const enteringReverse = engagedGear === -1 || nearReverseCol;
  const targetCollarLift = enteringReverse ? 1 : 0;
  const collarRate = 1 - Math.exp(-18 * Math.max(0, dt));
  const collarLift = state.collarLift + (targetCollarLift - state.collarLift) * collarRate;

  let grindTimerSec = Math.max(0, state.grindTimerSec - dt);
  let grindTargetGear = state.grindTargetGear;
  if (shiftGrindTriggered) {
    grindTimerSec = 0.28;
    grindTargetGear = requestedGear;
  }

  let grindOffsetX = 0;
  let grindOffsetZ = 0;
  if (grindTimerSec > 0 && grindTargetGear !== null) {
    const progress = 1 - grindTimerSec / 0.28;
    const envelope = Math.sin(progress * Math.PI) * Math.exp(-progress * 1.4);
    const attemptSlot = layout
      ? getLayoutSlot3D(layout, grindTargetGear)
      : (SHIFTER_SLOTS[grindTargetGear] ?? getLayoutSlot3D(activeLayout, grindTargetGear));
    const dirX = attemptSlot.x - nextPos.x;
    const dirZ = attemptSlot.z - nextPos.z;
    const chatter = 1 + 0.28 * Math.sin(progress * Math.PI * 6);
    grindOffsetX = dirX * 0.22 * envelope * chatter;
    grindOffsetZ = dirZ * 0.26 * envelope * chatter;
  } else {
    grindTargetGear = null;
  }

  return {
    pos: nextPos,
    collarLift,
    grindTimerSec,
    grindTargetGear,
    grindOffsetX,
    grindOffsetZ,
  };
}

export interface ShifterPivotPose {
  rotX: number;
  rotZ: number;
  collarYOffset: number;
}

/**
 * Computes exact ball-joint pivot angles so the shifter shaft passes dead-center
 * through the physical machined gate slot `(pos.x, pos.z)` at `hGate` above pivot.
 */
export function computeShifterPivotPose(
  pos: ShifterGateCoord,
  collarLift: number,
  grindOffset?: ShifterGateCoord,
  hGate = SHIFTER_PIVOT_TO_GATE_M
): ShifterPivotPose {
  const gx = pos.x + (grindOffset?.x ?? 0);
  const gz = pos.z + (grindOffset?.z ?? 0);
  return {
    rotZ: -Math.atan2(gx, hGate),
    rotX: Math.atan2(gz, hGate),
    collarYOffset: Math.max(0, Math.min(1, collarLift)) * 0.013,
  };
}

export interface CarInteriorSpec {
  trimKind: InteriorTrimKind;
  wheelStyle: SteeringWheelStyle;
  shifterStyle: ShifterStyle;
  clusterTheme: ClusterTheme;
  consoleStyle: ConsoleStyle;
  knobShape: KnobShape;
  /** Vent silhouette archetype */
  ventStyle: VentStyle;
  /** Seat insert leather quilting & stitching pattern */
  seatPattern: SeatPatternStyle;
  /** Sculptural dashboard layout language */
  dashArchitecture: DashArchitecture;
  /** Primary upper dash / seat bolster leather or Alcantara hex */
  upholsteryHex: number;
  /** Secondary lower dash / console / door insert leather hex */
  secondaryLeatherHex: number;
  /** Contrast stitching & 12-o'clock wheel band hex */
  stitchHex: number;
  /** Contrasting bespoke seat & armrest piping welt hex */
  luxuryPipingHex: number;
  /** Metal bezel / spoke finish hex */
  metalHex: number;
  /** Shift knob material finish hex */
  knobHex: number;
  /** Primary ambient cabin light-blade LED color */
  ambientHex: number;
  /** Secondary upper cove / indirect accent LED color */
  ambientSecondaryHex: number;
  /** Tachometer dial accent / background tint */
  dialFaceHex: string;
  dialAccentHex: string;
  /** Display badge / marque subtitle on infotainment & cluster */
  cabinLabel: string;
  /** Whether steering wheel features integrated LED shift strip on top rim */
  hasWheelShiftLeds: boolean;
  /** Flip-up anodized red starter guard over center ignition switch */
  hasStarterCover: boolean;
  /** Flush Co-Pilot passenger OLED telemetry display in right dash fascia */
  hasPassengerDisplay: boolean;
  /** Bespoke illuminated glass art showcase fascia on passenger dash */
  hasArtShowcase: boolean;
  /** Sculpted Y-shaped structural center console spine */
  hasCenterSpineY: boolean;
  /** Track-focused rear titanium/carbon roll-cage crossbar visible behind seats */
  hasRollCage: boolean;
  /** Bespoke ambient optical canopy light strips across roof headliner */
  hasAmbientCanopy: boolean;
  /** Lightweight woven motorsport door pull-straps */
  hasTrackPullStraps: boolean;
  /** Core interior architecture philosophy across Hypercar / Supercar / Luxury */
  cabinPhilosophy: CabinPhilosophy;
  /** Concise showroom & HUD badge label for cabin architecture */
  philosophyBadge: string;
  /** Descriptive interior design focus */
  philosophySummary: string;
  /** Hypercars strip carpet & heavy sound deadening for raw carbon & titanium */
  strippedDeadening: boolean;
  /** Watchmaker dial & mechanical chronometer detail archetype */
  horologyDetailLevel: HorologyDetailLevel;
  /** Center infotainment stack cant angle (radians, negative turns toward driver eye) */
  driverCantedYawRad: number;
  /** Sculpted Alcantara/carbon wing framing driver line-of-sight controls */
  hasDriverSightlineWing: boolean;
  /** Rear executive lounge seating, walnut divider & acoustic sconces */
  hasRearLounge: boolean;
  /** Rear quarter & backlite glazing opacity (higher = acoustic privacy glass) */
  rearPrivacyTintOpacity: number;
  /** Cabin outside-world acoustic isolation attenuation in dB */
  acousticIsolationDb: number;
}

type BaseCarInteriorSpec = Omit<
  CarInteriorSpec,
  | 'cabinPhilosophy'
  | 'philosophyBadge'
  | 'philosophySummary'
  | 'strippedDeadening'
  | 'horologyDetailLevel'
  | 'driverCantedYawRad'
  | 'hasDriverSightlineWing'
  | 'hasRearLounge'
  | 'rearPrivacyTintOpacity'
  | 'acousticIsolationDb'
>;

const WOOD_LUXURY_IDS = new Set<CarId>([
  'margrave_palladian',
  'margrave_nocturne',
  'margrave_bastion',
  'eisenhart_archon',
  'eisenhart_colossus',
  'margrave_belgravia',
  'margrave_savile',
  'margrave_henley',
  'kurogane_akira',
]);

const GATED_MANUAL_IDS = new Set<CarId>([
  'veltari_solen',
  'nordmark_kalmar',
  'veltari_rubino',
  'tauern_kamm',
  'valcaro_breva',
  'valcaro_saetta',
  'veltari_svelto',
]);

const VALCARO_IDS = new Set<CarId>(['valcaro_breva', 'valcaro_saetta']);
const VELTARI_IDS = new Set<CarId>(['veltari_rubino', 'veltari_astrale', 'veltari_lario']);
const TAUERN_IDS = new Set<CarId>([
  'tauern_karst6',
  'tauern_grat9',
  'tauern_kamm',
  'tauern_brenner',
]);
const TRACK_PULL_STRAP_IDS = new Set<CarId>([
  'tauern_karst6',
  'valcaro_saetta',
  'nordmark_kalmar',
  'morven_stratum',
  'eisenhart_sturm',
  'morven_severn',
  'asagiri_hakone_lt',
  'asagiri_hayate_drift',
  'shiden_kaze_r2',
  'shiden_hibiki_cs',
  'tatsumi_rekka_rs',
]);
const ROLL_CAGE_IDS = new Set<CarId>([
  'tauern_karst6',
  'valcaro_saetta',
  'eisenhart_sturm',
  'morven_stratum',
  'asagiri_hayate_drift',
  'shiden_kaze_r2',
  'kurogane_raiju_awd',
  'hoshino_arashi_b4',
]);
const PASSENGER_DISPLAY_IDS = new Set<CarId>([
  'valcaro_breva',
  'veltari_lario',
  'tauern_brenner',
  'eisenhart_archon',
  'eisenhart_colossus',
  'margrave_belgravia',
  'margrave_savile',
  'margrave_henley',
  'morven_cambria',
  'eisenhart_greif',
  'kurogane_akira',
  'bellerive_lumiere',
  'nordmark_skagen',
]);
const ART_SHOWCASE_IDS = new Set<CarId>([
  'margrave_palladian',
  'margrave_nocturne',
  'margrave_bastion',
]);
const AMBIENT_CANOPY_IDS = new Set<CarId>([
  'margrave_palladian',
  'margrave_nocturne',
  'margrave_bastion',
  'eisenhart_archon',
  'eisenhart_colossus',
]);
const FORGED_CARBON_IDS = new Set<CarId>([
  'valcaro_breva',
  'valcaro_saetta',
  'morven_stratum',
  'eisenhart_sturm',
  'asagiri_hayate_drift',
  'hoshino_arashi_b4',
  'tatsumi_rekka_rs',
]);

const ACOUSTIC_ISOLATION_DB: Partial<Record<CarId, number>> = {
  veltari_solen: 11,
  nordmark_skagen: 10,
  bellerive_couronne: 14,
  valcaro_breva: 11,
  morven_stratum: 6,
  nordmark_kalmar: 7,
  veltari_astrale: 10,
  morven_cairn: 9,
  tauern_grat9: 11,
  caldera_mojave: 8,
  veltari_rubino: 20,
  morven_severn: 19,
  tauern_karst6: 17,
  tauern_kamm: 16,
  kurogane_raijin: 20,
  valcaro_saetta: 16,
  caldera_redrock: 17,
  caldera_riptide: 21,
  eisenhart_sturm: 19,
  veltari_svelto: 21,
  margrave_palladian: 42,
  margrave_nocturne: 40,
  margrave_bastion: 41,
  eisenhart_archon: 39,
  eisenhart_colossus: 39,
  margrave_belgravia: 36,
  margrave_savile: 36,
  margrave_henley: 32,
  morven_cambria: 30,
  veltari_lario: 29,
  tauern_brenner: 34,
  eisenhart_greif: 31,
  kurogane_akira: 30,
  bellerive_lumiere: 32,
  asagiri_hakone_lt: 14,
  tatsumi_suisei_r: 22,
  shiden_kaze_r2: 16,
  asagiri_hayate_drift: 12,
  kurogane_raiju_awd: 21,
  hoshino_arashi_b4: 18,
  tatsumi_rekka_rs: 19,
  shiden_hibiki_cs: 15,
  hoshino_kurokaze_4w: 20,
  tatsumi_sora_m: 18,
};

function withCabinPhilosophy(
  car: CarPreset,
  base: BaseCarInteriorSpec
): CarInteriorSpec {
  const cabinPhilosophy: CabinPhilosophy =
    car.category === 'Hypercar'
      ? 'hypercar'
      : car.category === 'Luxury'
        ? 'luxury'
        : 'supercar';

  if (cabinPhilosophy === 'hypercar') {
    return {
      ...base,
      cabinPhilosophy,
      philosophyBadge: 'Structural & Horology',
      philosophySummary:
        'Stripped acoustic deadening, exposed structural carbon-titanium tub, and skeletonized watchmaker horology.',
      strippedDeadening: true,
      horologyDetailLevel: 'tourbillon',
      driverCantedYawRad: -0.24,
      hasDriverSightlineWing: false,
      hasRearLounge: false,
      rearPrivacyTintOpacity: 0.10,
      acousticIsolationDb: ACOUSTIC_ISOLATION_DB[car.id] ?? 10,
    };
  }

  if (cabinPhilosophy === 'luxury') {
    const isFlagshipLounge =
      car.id === 'margrave_palladian' ||
      car.id === 'margrave_nocturne' ||
      car.id === 'margrave_bastion' ||
      car.id === 'eisenhart_archon' ||
      car.id === 'eisenhart_colossus' ||
      car.id === 'margrave_belgravia' ||
      car.id === 'margrave_savile' ||
      car.id === 'tauern_brenner';
    return {
      ...base,
      cabinPhilosophy,
      philosophyBadge: 'Rear Lounge & Isolation',
      philosophySummary:
        'Rear executive lounge priority with quilted bolsters, acoustic privacy glazing, and serene cabin isolation.',
      strippedDeadening: false,
      horologyDetailLevel: 'executive',
      driverCantedYawRad: -0.08,
      hasDriverSightlineWing: false,
      hasRearLounge: true,
      rearPrivacyTintOpacity: isFlagshipLounge ? 0.44 : 0.34,
      acousticIsolationDb: ACOUSTIC_ISOLATION_DB[car.id] ?? 32,
    };
  }

  return {
    ...base,
    cabinPhilosophy,
    philosophyBadge: 'Driver Line-of-Sight',
    philosophySummary:
      'Street-to-track ergonomics with driver-canted switchgear, sightline wrap cowl, and telemetry framing.',
    strippedDeadening: false,
    horologyDetailLevel: 'chronograph',
    driverCantedYawRad: -0.44,
    hasDriverSightlineWing: true,
    hasRearLounge: false,
    rearPrivacyTintOpacity: 0.15,
    acousticIsolationDb: ACOUSTIC_ISOLATION_DB[car.id] ?? 19,
  };
}

export function getCarInteriorSpec(car: CarPreset): CarInteriorSpec {
  return withCabinPhilosophy(car, getBaseCarInteriorSpec(car));
}

function getBaseCarInteriorSpec(car: CarPreset): BaseCarInteriorSpec {
  const accentNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const safeAccentNum = Number.isFinite(accentNum) ? accentNum : 0x38bdf8;
  const hasPassengerDisplay = PASSENGER_DISPLAY_IDS.has(car.id);
  const hasArtShowcase = ART_SHOWCASE_IDS.has(car.id);
  const hasAmbientCanopy = AMBIENT_CANOPY_IDS.has(car.id);
  const hasTrackPullStraps = TRACK_PULL_STRAP_IDS.has(car.id);
  const hasRollCage = ROLL_CAGE_IDS.has(car.id);
  const isForgedCarbon = FORGED_CARBON_IDS.has(car.id);

  // Veltari Solen: bespoke saddle leather, brushed titanium & exposed gated linkage
  if (car.id === 'veltari_solen') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'gated_billet',
      clusterTheme: 'horology',
      consoleStyle: 'sculpted_bridge',
      knobShape: 'sphere',
      ventStyle: 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'horology_bridge',
      upholsteryHex: 0x1a1e26,
      secondaryLeatherHex: 0x6b442a,
      stitchHex: 0xd4a373,
      luxuryPipingHex: 0xe6c39c,
      metalHex: 0xcbd5e1,
      knobHex: 0xd1d5db,
      ambientHex: 0x38bdf8,
      ambientSecondaryHex: 0xd4a373,
      dialFaceHex: '#10151f',
      dialAccentHex: '#e2e8f0',
      cabinLabel: 'VELTARI · SOLEN ATELIER',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy: false,
      hasTrackPullStraps: false,
    };
  }

  // Bellerive Couronne: fixed-hub horology cluster, sapphire-titanium finish & machined aluminum bridge
  if (car.id === 'bellerive_couronne') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'booted_sport',
      clusterTheme: 'tourbillon',
      consoleStyle: 'sculpted_bridge',
      knobShape: 'crystal',
      ventStyle: 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'horology_bridge',
      upholsteryHex: 0x121926,
      secondaryLeatherHex: 0x1d3557,
      stitchHex: 0x60a5fa,
      luxuryPipingHex: 0xdbeafe,
      metalHex: 0xe2e8f0,
      knobHex: 0xcbd5e1,
      ambientHex: 0x3b82f6,
      ambientSecondaryHex: 0xf5d08a,
      dialFaceHex: '#0a1120',
      dialAccentHex: '#60a5fa',
      cabinLabel: 'BELLERIVE · COURONNE V12',
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy: false,
      hasTrackPullStraps: false,
    };
  }

  // Nordmark Kalmar: featherweight driver cockpit, exposed titanium linkage, raised magnesium bridge
  if (car.id === 'nordmark_kalmar') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'horology',
      consoleStyle: 'raised_magnesium',
      knobShape: 'sphere',
      ventStyle: 'turbine',
      seatPattern: 'ribbed_sport',
      dashArchitecture: 'horology_bridge',
      upholsteryHex: 0x17191e,
      secondaryLeatherHex: 0x262a33,
      stitchHex: 0x93c5fd,
      luxuryPipingHex: 0xbfdbfe,
      metalHex: 0xd4d4d8,
      knobHex: 0xe4e4e7,
      ambientHex: 0x60a5fa,
      ambientSecondaryHex: 0xf59e0b,
      dialFaceHex: '#0b0f17',
      dialAccentHex: '#93c5fd',
      cabinLabel: 'NORDMARK · KALMAR V12',
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy: false,
      hasTrackPullStraps: true,
    };
  }

  // Tauern Kamm: dark basalt leather, raised magnesium bridge & laminated walnut teardrop knob
  if (car.id === 'tauern_kamm') {
    return {
      trimKind: 'aluminum',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'five_ring',
      consoleStyle: 'raised_magnesium',
      knobShape: 'teardrop',
      ventStyle: 'turbine',
      seatPattern: 'ribbed_sport',
      dashArchitecture: 'winged_monolith',
      upholsteryHex: 0x191b20,
      secondaryLeatherHex: 0x2e2a27,
      stitchHex: 0xd97706,
      luxuryPipingHex: 0xfbbf24,
      metalHex: 0xc7cdd6,
      knobHex: 0xc28e5c,
      ambientHex: 0xf59e0b,
      ambientSecondaryHex: 0xfef3c7,
      dialFaceHex: '#111318',
      dialAccentHex: '#f59e0b',
      cabinLabel: 'TAUERN · KAMM V10',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy: false,
      hasTrackPullStraps: false,
    };
  }

  // Valcaro Squadra: forged carbon, Y-spine console, hex jet vents, red flip-up starter cover & pistol grip
  if (VALCARO_IDS.has(car.id)) {
    return {
      trimKind: 'forged_carbon',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'gated_billet',
      clusterTheme: 'hyper',
      consoleStyle: 'sculpted_bridge',
      knobShape: 'pistol',
      ventStyle: 'hex_jet',
      seatPattern: 'ribbed_sport',
      dashArchitecture: 'winged_monolith',
      upholsteryHex: 0x14161b,
      secondaryLeatherHex: 0x1f222a,
      stitchHex: safeAccentNum,
      luxuryPipingHex: safeAccentNum,
      metalHex: 0x9ca3af,
      knobHex: 0x1f242c,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: 0xef4444,
      dialFaceHex: '#090c14',
      dialAccentHex: car.accentHex,
      cabinLabel: `VALCARO · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: true,
      hasPassengerDisplay,
      hasArtShowcase: false,
      hasCenterSpineY: true,
      hasRollCage,
      hasAmbientCanopy: false,
      hasTrackPullStraps,
    };
  }

  // Veltari Vermilion GT family: Dual-cockpit cowl arch, saddle/crimson leather, saffron tach, LED shift wheel
  if (VELTARI_IDS.has(car.id)) {
    const isLario = car.id === 'veltari_lario';
    const isGated = car.id === 'veltari_rubino';
    return {
      trimKind: isLario ? 'aluminum' : 'carbon',
      wheelStyle: isLario ? 'sport_round' : 'hyper_flat',
      shifterStyle: isGated ? 'gated_billet' : 'booted_sport',
      clusterTheme: 'vermilion',
      consoleStyle: isLario ? 'grand_tunnel' : 'sculpted_bridge',
      knobShape: isGated ? 'sphere' : 'teardrop',
      ventStyle: 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'dual_cowl',
      upholsteryHex: isLario ? 0x241a18 : 0x17181c,
      secondaryLeatherHex: isLario ? 0x6d3b26 : 0x5c231c,
      stitchHex: isLario ? 0xfca5a5 : 0xfacc15,
      luxuryPipingHex: isLario ? 0xf3d5c0 : 0xfacc15,
      metalHex: 0xb8c0cc,
      knobHex: isLario ? 0x1f242c : 0xd1d5db,
      ambientHex: 0xef4444,
      ambientSecondaryHex: 0xfacc15,
      dialFaceHex: '#eab308',
      dialAccentHex: '#facc15',
      cabinLabel: `VELTARI · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy: false,
      hasTrackPullStraps: false,
    };
  }

  // Tauern precision family
  if (TAUERN_IDS.has(car.id)) {
    const isBrenner = car.id === 'tauern_brenner';
    const isGrat9 = car.id === 'tauern_grat9';
    return {
      trimKind: isBrenner ? 'aluminum' : 'carbon',
      wheelStyle: isBrenner ? 'sport_round' : 'hyper_flat',
      shifterStyle: 'booted_sport',
      clusterTheme: 'five_ring',
      consoleStyle: isGrat9
        ? 'raised_magnesium'
        : isBrenner
          ? 'grand_tunnel'
          : 'sculpted_bridge',
      knobShape: isBrenner ? 'pistol' : 'teardrop',
      ventStyle: 'turbine',
      seatPattern: isBrenner ? 'quilted_diamond' : 'ribbed_sport',
      dashArchitecture: isBrenner ? 'royal_gallery' : 'winged_monolith',
      upholsteryHex: 0x181a1f,
      secondaryLeatherHex: isBrenner ? 0x2a2422 : 0x22252b,
      stitchHex: safeAccentNum,
      luxuryPipingHex: safeAccentNum,
      metalHex: 0xbac4d1,
      knobHex: 0x1d2128,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: 0xe2e8f0,
      dialFaceHex: '#0f141d',
      dialAccentHex: car.accentHex,
      cabinLabel: `TAUERN · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: !isBrenner,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage,
      hasAmbientCanopy: false,
      hasTrackPullStraps,
    };
  }

  // Ultra-luxury Grand Tourers, Saloons & SUVs
  if (car.category === 'Luxury') {
    const isWood = WOOD_LUXURY_IDS.has(car.id);
    const isMargraveFlagship =
      car.id === 'margrave_palladian' ||
      car.id === 'margrave_nocturne' ||
      car.id === 'margrave_bastion';
    const isEisenhartLuxury =
      car.id === 'eisenhart_archon' || car.id === 'eisenhart_colossus';
    const isMargraveGrand =
      car.id === 'margrave_belgravia' ||
      car.id === 'margrave_savile' ||
      car.id === 'margrave_henley';
    const isDarkTrim =
      car.id === 'margrave_nocturne' || car.id === 'margrave_bastion';
    return {
      trimKind: isWood ? 'walnut' : 'aluminum',
      wheelStyle:
        isMargraveFlagship || isEisenhartLuxury ? 'luxury_classic' : 'sport_round',
      shifterStyle: 'luxury_crest',
      clusterTheme: 'luxury',
      consoleStyle: 'grand_tunnel',
      knobShape: isMargraveFlagship || isEisenhartLuxury ? 'crystal' : 'teardrop',
      ventStyle: isMargraveFlagship || isMargraveGrand ? 'classic_organ' : 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'royal_gallery',
      upholsteryHex: isMargraveFlagship && !isDarkTrim ? 0x1e222b : 0x171a20,
      secondaryLeatherHex:
        isMargraveFlagship && !isDarkTrim
          ? 0x7a6552
          : car.id === 'margrave_bastion'
            ? 0x3b2a2c
            : car.id === 'morven_cambria'
              ? 0x1d342d
              : car.id === 'margrave_belgravia'
                ? 0x3b2a20
                : car.id === 'margrave_savile'
                  ? 0x2b241d
                  : car.id === 'margrave_henley'
                    ? 0x26352e
                    : car.id === 'bellerive_lumiere'
                      ? 0x252b36
                      : 0x282b33,
      stitchHex: safeAccentNum,
      luxuryPipingHex: isMargraveFlagship
        ? 0xf3e5d0
        : isMargraveGrand
          ? 0xe6c39c
          : car.id === 'bellerive_lumiere'
            ? 0xd0d7e2
            : safeAccentNum,
      metalHex: isDarkTrim ? 0x94a3b8 : car.id === 'bellerive_lumiere' ? 0xe2e8f0 : 0xdce2ea,
      knobHex: isWood ? 0x4b2e1b : car.id === 'bellerive_lumiere' ? 0xcbd5e1 : 0x232730,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: isMargraveFlagship || isMargraveGrand ? 0xf6d38b : 0xe2e8f0,
      dialFaceHex: '#101622',
      dialAccentHex: car.accentHex,
      cabinLabel: car.name.toUpperCase(),
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasArtShowcase,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasAmbientCanopy,
      hasTrackPullStraps: false,
    };
  }

  // JDM Legends: driver-focused sport cockpits, deep round wheels, rally/drift roll cages & anodized shift hardware
  if (car.category === 'JDM') {
    const isLightClassic =
      car.id === 'asagiri_hakone_lt' || car.id === 'shiden_hibiki_cs';
    const isRally =
      car.id === 'hoshino_arashi_b4' ||
      car.id === 'tatsumi_rekka_rs' ||
      car.id === 'hoshino_kurokaze_4w';
    const isDrift =
      car.id === 'asagiri_hayate_drift' || car.id === 'shiden_kaze_r2';
    const isMidV6 = car.id === 'tatsumi_sora_m';
    const isGatedJdm = isMidV6;
    return {
      trimKind: isForgedCarbon
        ? 'forged_carbon'
        : isLightClassic
          ? 'aluminum'
          : 'carbon',
      wheelStyle: 'sport_round',
      shifterStyle: isGatedJdm ? 'gated_billet' : 'booted_sport',
      clusterTheme: isRally || isDrift ? 'five_ring' : 'vermilion',
      consoleStyle:
        isLightClassic || car.id === 'hoshino_kurokaze_4w'
          ? 'grand_tunnel'
          : 'sculpted_bridge',
      knobShape: isDrift ? 'pistol' : isLightClassic || isMidV6 ? 'sphere' : 'teardrop',
      ventStyle: 'turbine',
      seatPattern: 'ribbed_sport',
      dashArchitecture:
        car.id === 'tatsumi_suisei_r' || isMidV6 || car.id === 'asagiri_hayate_drift'
          ? 'dual_cowl'
          : 'winged_monolith',
      upholsteryHex: isLightClassic ? 0x1a1c22 : 0x13161c,
      secondaryLeatherHex:
        car.id === 'shiden_hibiki_cs'
          ? 0x5c1919
          : isRally
            ? 0x1e293b
            : 0x22262f,
      stitchHex: safeAccentNum,
      luxuryPipingHex: safeAccentNum,
      metalHex: isLightClassic ? 0xd1d5db : 0x94a3b8,
      knobHex: isGatedJdm ? 0xd1d5db : safeAccentNum,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: 0xf8fafc,
      dialFaceHex: isLightClassic ? '#14171f' : '#0b1019',
      dialAccentHex: car.accentHex,
      cabinLabel: car.name.toUpperCase(),
      hasWheelShiftLeds:
        car.id === 'kurogane_raiju_awd' ||
        car.id === 'tatsumi_rekka_rs' ||
        car.id === 'hoshino_kurokaze_4w',
      hasStarterCover: car.id === 'asagiri_hayate_drift',
      hasPassengerDisplay: false,
      hasArtShowcase: false,
      hasCenterSpineY: false,
      hasRollCage,
      hasAmbientCanopy: false,
      hasTrackPullStraps,
    };
  }

  // Hypercars & Track Supercars
  const isGated = GATED_MANUAL_IDS.has(car.id);
  const isPistolGrip =
    car.id === 'morven_severn' ||
    car.id === 'morven_cairn' ||
    car.id === 'morven_stratum';
  const isDualCowl = car.id === 'caldera_riptide';
  return {
    trimKind: isForgedCarbon ? 'forged_carbon' : 'carbon',
    wheelStyle: 'hyper_flat',
    shifterStyle: isGated ? 'gated_billet' : 'booted_sport',
    clusterTheme: 'hyper',
    consoleStyle: 'sculpted_bridge',
    knobShape: isGated ? 'sphere' : isPistolGrip ? 'pistol' : 'teardrop',
    ventStyle: 'turbine',
    seatPattern: 'ribbed_sport',
    dashArchitecture: isDualCowl ? 'dual_cowl' : 'winged_monolith',
    upholsteryHex: 0x15171c,
    secondaryLeatherHex: 0x22262e,
    stitchHex: safeAccentNum,
    luxuryPipingHex: safeAccentNum,
    metalHex: 0xaeb7c4,
    knobHex: isGated ? 0xd1d5db : 0x1b1f26,
    ambientHex: safeAccentNum,
    ambientSecondaryHex: 0xf8fafc,
    dialFaceHex: '#0b1019',
    dialAccentHex: car.accentHex,
    cabinLabel: car.name.toUpperCase(),
    hasWheelShiftLeds: true,
    hasStarterCover: false,
    hasPassengerDisplay,
    hasArtShowcase: false,
    hasCenterSpineY: false,
    hasRollCage,
    hasAmbientCanopy: false,
    hasTrackPullStraps,
  };
}

