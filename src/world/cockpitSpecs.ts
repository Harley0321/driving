import type {CarId, CarPreset, Gear} from '../types';

export type InteriorTrimKind =
  | 'carbon'
  | 'forged_carbon'
  | 'titanium'
  | 'walnut'
  | 'aluminum';
export type SteeringWheelStyle = 'hyper_flat' | 'sport_round' | 'luxury_classic';
export type ShifterStyle = 'gated_billet' | 'booted_sport' | 'luxury_crest';
export type ClusterTheme = 'pagani' | 'ferrari' | 'porsche' | 'hyper' | 'luxury';
export type ConsoleStyle = 'sculpted_bridge' | 'raised_magnesium' | 'grand_tunnel';
export type KnobShape = 'sphere' | 'teardrop' | 'pistol' | 'crystal';
export type VentStyle = 'turbine' | 'hex_jet' | 'classic_organ';
export type SeatPatternStyle = 'quilted_diamond' | 'ribbed_sport';

export interface ShifterGateCoord {
  x: number;
  z: number;
}

export const SHIFTER_SLOTS: Record<Gear, ShifterGateCoord> = {
  [-1]: {x: 0.040, z: 0.044}, // Reverse: bottom-right
  0: {x: 0, z: 0},
  1: {x: -0.040, z: -0.044}, // 1st: top-left
  2: {x: -0.040, z: 0.044}, // 2nd: bottom-left
  3: {x: 0, z: -0.044}, // 3rd: top-center
  4: {x: 0, z: 0.044}, // 4th: bottom-center
  5: {x: 0.040, z: -0.044}, // 5th: top-right
  6: {x: 0.040, z: 0.044}, // 6th: bottom-right
};

/**
 * Pure two-phase H-gate shifter kinematics:
 * moves through the neutral crossbar (z=0) before crossing between vertical gates,
 * replicating real mechanical H-gate linkage travel rather than diagonal clipping.
 */
export function stepShifterGatePosition(
  current: ShifterGateCoord,
  targetGear: Gear,
  dt: number
): ShifterGateCoord {
  const target = SHIFTER_SLOTS[targetGear];
  const step = Math.min(1, Math.max(0, dt * 18));
  const dx = Math.abs(target.x - current.x);

  // Crossing between gate columns requires routing via neutral crossbar (z ≈ 0)
  if (dx > 0.008 && Math.abs(current.z) > 0.012) {
    return {
      x: current.x,
      z: current.z + (0 - current.z) * step,
    };
  }
  // Glide sideways along neutral crossbar first, then plunge into target gear slot
  if (dx > 0.004) {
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
  /** Primary upper dash / seat bolster leather or Alcantara hex */
  upholsteryHex: number;
  /** Secondary lower dash / console / door insert leather hex */
  secondaryLeatherHex: number;
  /** Contrast stitching & 12-o'clock wheel band hex */
  stitchHex: number;
  /** Metal bezel / spoke finish hex */
  metalHex: number;
  /** Shift knob material finish hex */
  knobHex: number;
  /** Subtle ambient cabin footwell/door strip LED color */
  ambientHex: number;
  /** Tachometer dial accent / background tint */
  dialFaceHex: string;
  dialAccentHex: string;
  /** Display badge / marque subtitle on infotainment & cluster */
  cabinLabel: string;
  /** Whether steering wheel features integrated LED shift strip on top rim */
  hasWheelShiftLeds: boolean;
  /** Iconic Lamborghini flip-up red missile-switch starter cover */
  hasStarterCover: boolean;
  /** Flush Co-Pilot passenger OLED telemetry display in right dash fascia (Revuelto / Roma / Panamera / GT) */
  hasPassengerDisplay: boolean;
  /** Bespoke fiber-optic Starlight Headliner roof canopy (Rolls-Royce / Maybach) */
  hasStarlightRoof: boolean;
  /** Lightweight woven motorsport door pull-straps (GT3 RS / STO / Valkyrie / T.50) */
  hasTrackPullStraps: boolean;
}

const WOOD_LUXURY_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'maybach_s680',
  'bentley_flying_spur',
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
const PASSENGER_DISPLAY_IDS = new Set<CarId>([
  'lamborghini',
  'ferrari_roma',
  'porsche_panamera',
  'maybach_s680',
  'bentley_flying_spur',
  'bentley_continental',
  'aston_db12',
  'bmw_m8',
  'lexus_lc500',
  'koenigsegg',
]);
const STARLIGHT_ROOF_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'maybach_s680',
]);
const FORGED_CARBON_IDS = new Set<CarId>([
  'lamborghini',
  'huracan_sto',
  'valkyrie',
  'amg_gt_black',
]);

export function getCarInteriorSpec(car: CarPreset): CarInteriorSpec {
  const accentNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const safeAccentNum = Number.isFinite(accentNum) ? accentNum : 0x38bdf8;
  const hasPassengerDisplay = PASSENGER_DISPLAY_IDS.has(car.id);
  const hasStarlightRoof = STARLIGHT_ROOF_IDS.has(car.id);
  const hasTrackPullStraps = TRACK_PULL_STRAP_IDS.has(car.id);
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
      upholsteryHex: 0x1a1e26,
      secondaryLeatherHex: 0x6b442a,
      stitchHex: 0xd4a373,
      metalHex: 0xcbd5e1,
      knobHex: 0xd1d5db,
      ambientHex: 0x38bdf8,
      dialFaceHex: '#10151f',
      dialAccentHex: '#e2e8f0',
      cabinLabel: 'PAGANI MODENA · ATELIER',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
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
      upholsteryHex: 0x17191e,
      secondaryLeatherHex: 0x262a33,
      stitchHex: 0x93c5fd,
      metalHex: 0xd4d4d8,
      knobHex: 0xe4e4e7,
      ambientHex: 0x60a5fa,
      dialFaceHex: '#0b0f17',
      dialAccentHex: '#93c5fd',
      cabinLabel: 'GMA T.50 · COSWORTH V12',
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay: false,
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
      upholsteryHex: 0x191b20,
      secondaryLeatherHex: 0x2e2a27,
      stitchHex: 0xd97706,
      metalHex: 0xc7cdd6,
      knobHex: 0xc28e5c, // Iconic laminated beechwood knob
      ambientHex: 0xf59e0b,
      dialFaceHex: '#111318',
      dialAccentHex: '#f59e0b',
      cabinLabel: 'PORSCHE · CARRERA GT',
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay: false,
      hasStarlightRoof: false,
      hasTrackPullStraps: false,
    };
  }

  // Lamborghini Revuelto & Huracan STO: forged carbon, hexagonal jet vents, red flip-up starter cover & fighter pistol grip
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
      upholsteryHex: 0x14161b,
      secondaryLeatherHex: 0x1f222a,
      stitchHex: safeAccentNum,
      metalHex: 0x9ca3af,
      knobHex: 0x1f242c,
      ambientHex: safeAccentNum,
      dialFaceHex: '#090c14',
      dialAccentHex: car.accentHex,
      cabinLabel: `LAMBORGHINI · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: true,
      hasPassengerDisplay,
      hasStarlightRoof: false,
      hasTrackPullStraps,
    };
  }

  // Ferrari family: Rosso / Cuoio / Nero Alcantara, Giallo Modena yellow tach, LED shift wheel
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
      upholsteryHex: isRoma ? 0x241a18 : 0x17181c,
      secondaryLeatherHex: isRoma ? 0x6d3b26 : 0x5c231c,
      stitchHex: isRoma ? 0xfca5a5 : 0xfacc15,
      metalHex: 0xb8c0cc,
      knobHex: isRoma ? 0x1f242c : 0xd1d5db,
      ambientHex: 0xef4444,
      dialFaceHex: '#eab308',
      dialAccentHex: '#facc15',
      cabinLabel: `FERRARI · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: true,
      hasStarterCover: false,
      hasPassengerDisplay,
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
      upholsteryHex: 0x181a1f,
      secondaryLeatherHex: isPanamera ? 0x2a2422 : 0x22252b,
      stitchHex: safeAccentNum,
      metalHex: 0xbac4d1,
      knobHex: 0x1d2128,
      ambientHex: safeAccentNum,
      dialFaceHex: '#0f141d',
      dialAccentHex: car.accentHex,
      cabinLabel: `PORSCHE · ${car.shortName.toUpperCase()}`,
      hasWheelShiftLeds: !isPanamera,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasStarlightRoof: false,
      hasTrackPullStraps,
    };
  }

  // Ultra-luxury Grand Tourers & Saloons (Rolls-Royce, Maybach, Bentley, Aston, BMW M8, Lexus LC500)
  if (car.category === 'Luxury') {
    const isWood = WOOD_LUXURY_IDS.has(car.id);
    const isRolls = car.id === 'rolls_phantom' || car.id === 'rolls_ghost';
    const isBentley =
      car.id === 'bentley_flying_spur' || car.id === 'bentley_continental';
    const isBlackBadge = car.id === 'rolls_ghost';
    return {
      trimKind: isWood ? 'walnut' : 'aluminum',
      wheelStyle:
        isRolls || car.id === 'maybach_s680' ? 'luxury_classic' : 'sport_round',
      shifterStyle: 'luxury_crest',
      clusterTheme: 'luxury',
      consoleStyle: 'grand_tunnel',
      knobShape: isRolls || car.id === 'maybach_s680' ? 'crystal' : 'teardrop',
      ventStyle: isRolls || isBentley ? 'classic_organ' : 'turbine',
      seatPattern: 'quilted_diamond',
      upholsteryHex: isRolls && !isBlackBadge ? 0x1e222b : 0x171a20,
      secondaryLeatherHex:
        isRolls && !isBlackBadge
          ? 0x7a6552
          : car.id === 'aston_db12'
            ? 0x1d342d
            : car.id === 'bentley_flying_spur'
              ? 0x3b2a20
              : 0x282b33,
      stitchHex: safeAccentNum,
      metalHex: isBlackBadge ? 0x94a3b8 : 0xdce2ea,
      knobHex: isWood ? 0x4b2e1b : 0x232730,
      ambientHex: safeAccentNum,
      dialFaceHex: '#101622',
      dialAccentHex: car.accentHex,
      cabinLabel: car.name.toUpperCase(),
      hasWheelShiftLeds: false,
      hasStarterCover: false,
      hasPassengerDisplay,
      hasStarlightRoof,
      hasTrackPullStraps: false,
    };
  }

  // Hypercars & Track Supercars (Koenigsegg, Bugatti, McLaren, Valkyrie, Venom F5, etc.)
  const isBugatti = car.id === 'bugatti';
  const isGated = GATED_MANUAL_IDS.has(car.id);
  const isPistolGrip =
    car.id === 'mclaren' || car.id === 'p1' || car.id === 'valkyrie';
  return {
    trimKind: isBugatti ? 'titanium' : isForgedCarbon ? 'forged_carbon' : 'carbon',
    wheelStyle: 'hyper_flat',
    shifterStyle: isGated ? 'gated_billet' : 'booted_sport',
    clusterTheme: isBugatti ? 'pagani' : 'hyper',
    consoleStyle: 'sculpted_bridge',
    knobShape: isGated ? 'sphere' : isPistolGrip ? 'pistol' : 'teardrop',
    ventStyle: 'turbine',
    seatPattern: isBugatti ? 'quilted_diamond' : 'ribbed_sport',
    upholsteryHex: isBugatti ? 0x141a26 : 0x15171c,
    secondaryLeatherHex: isBugatti ? 0x1e3554 : 0x22262e,
    stitchHex: safeAccentNum,
    metalHex: isBugatti ? 0xdbeafe : 0xaeb7c4,
    knobHex: isGated ? 0xd1d5db : 0x1b1f26,
    ambientHex: safeAccentNum,
    dialFaceHex: '#0b1019',
    dialAccentHex: car.accentHex,
    cabinLabel: car.name.toUpperCase(),
    hasWheelShiftLeds: true,
    hasStarterCover: false,
    hasPassengerDisplay,
    hasStarlightRoof: false,
    hasTrackPullStraps,
  };
}
