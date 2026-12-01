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
  | 'pagani'
  | 'bugatti'
  | 'ferrari'
  | 'porsche'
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
  /** Iconic Lamborghini flip-up red missile-switch starter cover */
  hasStarterCover: boolean;
  /** Flush Co-Pilot passenger OLED telemetry display in right dash fascia */
  hasPassengerDisplay: boolean;
  /** Bespoke Rolls-Royce illuminated glass "Gallery" fascia on passenger dash */
  hasGalleryGlass: boolean;
  /** Sculpted Lamborghini Y-shaped center console spine */
  hasCenterSpineY: boolean;
  /** Track-focused rear titanium/carbon roll-cage crossbar visible behind seats */
  hasRollCage: boolean;
  /** Bespoke fiber-optic Starlight Headliner roof canopy (Rolls-Royce / Maybach) */
  hasStarlightRoof: boolean;
  /** Lightweight woven motorsport door pull-straps (GT3 RS / STO / Valkyrie / T.50) */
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
  'rolls_phantom',
  'rolls_ghost',
  'rolls_cullinan',
  'maybach_s680',
  'maybach_gls600',
  'bentley_flying_spur',
  'bentley_bentayga',
  'bentley_continental',
  'lexus_lc500',
]);

const GATED_MANUAL_IDS = new Set<CarId>([
  'pagani',
  'gma_t50',
  'ferrari',
  'carreragt',
  'lamborghini',
  'huracan_sto',
  'maserati_mc20',
]);

const LAMBO_IDS = new Set<CarId>(['lamborghini', 'huracan_sto']);
const FERRARI_IDS = new Set<CarId>(['ferrari', 'laferrari', 'ferrari_roma']);
const PORSCHE_IDS = new Set<CarId>([
  'gt3rs',
  'porsche918',
  'carreragt',
  'porsche_panamera',
]);
const TRACK_PULL_STRAP_IDS = new Set<CarId>([
  'gt3rs',
  'huracan_sto',
  'gma_t50',
  'valkyrie',
  'amg_gt_black',
  'mclaren',
]);
const ROLL_CAGE_IDS = new Set<CarId>([
  'gt3rs',
  'huracan_sto',
  'amg_gt_black',
  'valkyrie',
]);
const PASSENGER_DISPLAY_IDS = new Set<CarId>([
  'lamborghini',
  'ferrari_roma',
  'porsche_panamera',
  'maybach_s680',
  'maybach_gls600',
  'bentley_flying_spur',
  'bentley_bentayga',
  'bentley_continental',
  'aston_db12',
  'bmw_m8',
  'lexus_lc500',
  'aurelia_gt',
  'koenigsegg',
]);
const GALLERY_GLASS_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'rolls_cullinan',
]);
const STARLIGHT_ROOF_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'rolls_cullinan',
  'maybach_s680',
  'maybach_gls600',
]);
const FORGED_CARBON_IDS = new Set<CarId>([
  'lamborghini',
  'huracan_sto',
  'valkyrie',
  'amg_gt_black',
]);

const ACOUSTIC_ISOLATION_DB: Partial<Record<CarId, number>> = {
  pagani: 11,
  koenigsegg: 10,
  bugatti: 14,
  lamborghini: 11,
  valkyrie: 6,
  gma_t50: 7,
  laferrari: 10,
  p1: 9,
  porsche918: 11,
  venom_f5: 8,
  ferrari: 20,
  mclaren: 19,
  gt3rs: 17,
  carreragt: 16,
  lfa: 20,
  huracan_sto: 16,
  ford_gt: 17,
  corvette_z06: 21,
  amg_gt_black: 19,
  maserati_mc20: 21,
  rolls_phantom: 42,
  rolls_ghost: 40,
  rolls_cullinan: 41,
  maybach_s680: 39,
  maybach_gls600: 39,
  bentley_flying_spur: 36,
  bentley_bentayga: 36,
  bentley_continental: 32,
  aston_db12: 30,
  ferrari_roma: 29,
  porsche_panamera: 34,
  bmw_m8: 31,
  lexus_lc500: 30,
  aurelia_gt: 32,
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
      car.id === 'rolls_phantom' ||
      car.id === 'rolls_ghost' ||
      car.id === 'rolls_cullinan' ||
      car.id === 'maybach_s680' ||
      car.id === 'maybach_gls600' ||
      car.id === 'bentley_flying_spur' ||
      car.id === 'bentley_bentayga' ||
      car.id === 'porsche_panamera';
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
  const hasGalleryGlass = GALLERY_GLASS_IDS.has(car.id);
  const hasStarlightRoof = STARLIGHT_ROOF_IDS.has(car.id);
  const hasTrackPullStraps = TRACK_PULL_STRAP_IDS.has(car.id);
  const hasRollCage = ROLL_CAGE_IDS.has(car.id);
  const isForgedCarbon = FORGED_CARBON_IDS.has(car.id);

  // Pagani Utopia: bespoke tan Cuoio leather, brushed titanium & exposed bronze/silver gated linkage
  if (car.id === 'pagani') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'gated_billet',
      clusterTheme: 'pagani',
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
      cabinLabel: 'PAGANI MODENA · ATELIER',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: false,
    };
  }

  // Bugatti Tourbillon (2026): fixed-hub Swiss horology cluster, sapphire-titanium finish & machined aluminum bridge
  if (car.id === 'bugatti') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'booted_sport',
      clusterTheme: 'bugatti',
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
      cabinLabel: 'BUGATTI · TOURBILLON MOLSHEIM',
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: false,
    };
  }

  // Gordon Murray T.50: ultra-pure driver cockpit, exposed titanium linkage, raised magnesium bridge
  if (car.id === 'gma_t50') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'pagani',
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
      cabinLabel: 'GMA T.50 · COSWORTH V12',
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: true,
    };
  }

  // Porsche Carrera GT: dark basalt leather, raised magnesium bridge & iconic beechwood teardrop knob
  if (car.id === 'carreragt') {
    return {
      trimKind: 'aluminum',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'porsche',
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
      knobHex: 0xc28e5c, // Iconic laminated beechwood knob
      ambientHex: 0xf59e0b,
      ambientSecondaryHex: 0xfef3c7,
      dialFaceHex: '#111318',
      dialAccentHex: '#f59e0b',
      cabinLabel: 'PORSCHE · CARRERA GT',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: false,
    };
  }

  // Lamborghini Revuelto & Huracan STO: forged carbon, Y-spine console, hex jet vents, red flip-up starter cover & pistol grip
  if (LAMBO_IDS.has(car.id)) {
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
      cabinLabel: `LAMBORGHINI · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: true,
      hasPassengerDisplay,
      hasGalleryGlass: false,
      hasCenterSpineY: true,
      hasRollCage,
      hasStarlightRoof: false,
      hasTrackPullStraps,
    };
  }

  // Ferrari family: Dual-cockpit cowl arch, Rosso / Cuoio / Nero Alcantara, Giallo Modena yellow tach, LED shift wheel
  if (FERRARI_IDS.has(car.id)) {
    const isRoma = car.id === 'ferrari_roma';
    const isGated = car.id === 'ferrari';
    return {
      trimKind: isRoma ? 'aluminum' : 'carbon',
      wheelStyle: isRoma ? 'sport_round' : 'hyper_flat',
      shifterStyle: isGated ? 'gated_billet' : 'booted_sport',
      clusterTheme: 'ferrari',
      consoleStyle: isRoma ? 'grand_tunnel' : 'sculpted_bridge',
      knobShape: isGated ? 'sphere' : 'teardrop',
      ventStyle: 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'dual_cowl',
      upholsteryHex: isRoma ? 0x241a18 : 0x17181c,
      secondaryLeatherHex: isRoma ? 0x6d3b26 : 0x5c231c,
      stitchHex: isRoma ? 0xfca5a5 : 0xfacc15,
      luxuryPipingHex: isRoma ? 0xf3d5c0 : 0xfacc15,
      metalHex: 0xb8c0cc,
      knobHex: isRoma ? 0x1f242c : 0xd1d5db,
      ambientHex: 0xef4444,
      ambientSecondaryHex: 0xfacc15,
      dialFaceHex: '#eab308',
      dialAccentHex: '#facc15',
      cabinLabel: `FERRARI · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: false,
    };
  }

  // Porsche family (GT3 RS, 918, Panamera)
  if (PORSCHE_IDS.has(car.id)) {
    const isPanamera = car.id === 'porsche_panamera';
    const is918 = car.id === 'porsche918';
    return {
      trimKind: isPanamera ? 'aluminum' : 'carbon',
      wheelStyle: isPanamera ? 'sport_round' : 'hyper_flat',
      shifterStyle: 'booted_sport',
      clusterTheme: 'porsche',
      consoleStyle: is918
        ? 'raised_magnesium'
        : isPanamera
          ? 'grand_tunnel'
          : 'sculpted_bridge',
      knobShape: isPanamera ? 'pistol' : 'teardrop',
      ventStyle: 'turbine',
      seatPattern: isPanamera ? 'quilted_diamond' : 'ribbed_sport',
      dashArchitecture: isPanamera ? 'royal_gallery' : 'winged_monolith',
      upholsteryHex: 0x181a1f,
      secondaryLeatherHex: isPanamera ? 0x2a2422 : 0x22252b,
      stitchHex: safeAccentNum,
      luxuryPipingHex: safeAccentNum,
      metalHex: 0xbac4d1,
      knobHex: 0x1d2128,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: 0xe2e8f0,
      dialFaceHex: '#0f141d',
      dialAccentHex: car.accentHex,
      cabinLabel: `PORSCHE · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: !isPanamera,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasGalleryGlass: false,
      hasCenterSpineY: false,
      hasRollCage,
      hasStarlightRoof: false,
      hasTrackPullStraps,
    };
  }

  // Ultra-luxury Grand Tourers, Saloons & SUVs (Rolls-Royce, Maybach, Bentley, Aston, BMW M8, Lexus LC500)
  if (car.category === 'Luxury') {
    const isWood = WOOD_LUXURY_IDS.has(car.id);
    const isRolls =
      car.id === 'rolls_phantom' ||
      car.id === 'rolls_ghost' ||
      car.id === 'rolls_cullinan';
    const isMaybach =
      car.id === 'maybach_s680' || car.id === 'maybach_gls600';
    const isBentley =
      car.id === 'bentley_flying_spur' ||
      car.id === 'bentley_bentayga' ||
      car.id === 'bentley_continental';
    const isBlackBadge =
      car.id === 'rolls_ghost' || car.id === 'rolls_cullinan';
    return {
      trimKind: isWood ? 'walnut' : 'aluminum',
      wheelStyle:
        isRolls || isMaybach ? 'luxury_classic' : 'sport_round',
      shifterStyle: 'luxury_crest',
      clusterTheme: 'luxury',
      consoleStyle: 'grand_tunnel',
      knobShape: isRolls || isMaybach ? 'crystal' : 'teardrop',
      ventStyle: isRolls || isBentley ? 'classic_organ' : 'turbine',
      seatPattern: 'quilted_diamond',
      dashArchitecture: 'royal_gallery',
      upholsteryHex: isRolls && !isBlackBadge ? 0x1e222b : 0x171a20,
      secondaryLeatherHex:
        isRolls && !isBlackBadge
          ? 0x7a6552
          : car.id === 'rolls_cullinan'
            ? 0x3b2a2c
            : car.id === 'aston_db12'
              ? 0x1d342d
              : car.id === 'bentley_flying_spur'
                ? 0x3b2a20
                : car.id === 'bentley_bentayga'
                  ? 0x2b241d
                  : car.id === 'bentley_continental'
                    ? 0x26352e
                    : car.id === 'aurelia_gt'
                      ? 0x252b36
                      : 0x282b33,
      stitchHex: safeAccentNum,
      luxuryPipingHex: isRolls ? 0xf3e5d0 : isBentley ? 0xe6c39c : car.id === 'aurelia_gt' ? 0xd0d7e2 : safeAccentNum,
      metalHex: isBlackBadge ? 0x94a3b8 : car.id === 'aurelia_gt' ? 0xe2e8f0 : 0xdce2ea,
      knobHex: isWood ? 0x4b2e1b : car.id === 'aurelia_gt' ? 0xcbd5e1 : 0x232730,
      ambientHex: safeAccentNum,
      ambientSecondaryHex: isRolls || isBentley ? 0xf6d38b : 0xe2e8f0,
      dialFaceHex: '#101622',
      dialAccentHex: car.accentHex,
      cabinLabel: car.name.toUpperCase(),
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasGalleryGlass,
      hasCenterSpineY: false,
      hasRollCage: false,
      hasStarlightRoof,
      hasTrackPullStraps: false,
    };
  }

  // Hypercars & Track Supercars (Koenigsegg, McLaren, Valkyrie, Venom F5, Corvette Z06, Ford GT, LFA, AMG GT, MC20)
  const isGated = GATED_MANUAL_IDS.has(car.id);
  const isPistolGrip =
    car.id === 'mclaren' || car.id === 'p1' || car.id === 'valkyrie';
  const isDualCowl = car.id === 'corvette_z06';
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
    hasGalleryGlass: false,
    hasCenterSpineY: false,
    hasRollCage,
    hasStarlightRoof: false,
    hasTrackPullStraps,
  };
}

