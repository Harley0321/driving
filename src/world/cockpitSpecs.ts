import type {CarId, CarPreset} from '../types';

export type InteriorTrimKind = 'carbon' | 'titanium' | 'walnut' | 'aluminum';
export type SteeringWheelStyle = 'hyper_flat' | 'sport_round' | 'luxury_classic';
export type ShifterStyle = 'gated_billet' | 'booted_sport' | 'luxury_crest';
export type ClusterTheme = 'pagani' | 'ferrari' | 'porsche' | 'hyper' | 'luxury';

export interface CarInteriorSpec {
  trimKind: InteriorTrimKind;
  wheelStyle: SteeringWheelStyle;
  shifterStyle: ShifterStyle;
  clusterTheme: ClusterTheme;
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

const FERRARI_IDS = new Set<CarId>(['ferrari', 'laferrari', 'ferrari_roma']);
const PORSCHE_IDS = new Set<CarId>(['gt3rs', 'porsche918', 'carreragt', 'porsche_panamera']);

export function getCarInteriorSpec(car: CarPreset): CarInteriorSpec {
  const accentNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const safeAccentNum = Number.isFinite(accentNum) ? accentNum : 0x38bdf8;

  // Pagani Utopia: bespoke tan Cuoio leather, brushed titanium & exposed bronze/silver gated linkage
  if (car.id === 'pagani') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'hyper_flat',
      shifterStyle: 'gated_billet',
      clusterTheme: 'pagani',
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
    };
  }

  // Gordon Murray T.50: ultra-pure driver cockpit, exposed titanium linkage, central-inspired trim
  if (car.id === 'gma_t50') {
    return {
      trimKind: 'titanium',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'pagani',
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
    };
  }

  // Porsche Carrera GT: dark basalt leather, magnesium console & iconic beechwood shift knob
  if (car.id === 'carreragt') {
    return {
      trimKind: 'aluminum',
      wheelStyle: 'sport_round',
      shifterStyle: 'gated_billet',
      clusterTheme: 'porsche',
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
    };
  }

  // Ferrari family: Rosso / Cuoio / Nero Alcantara, Giallo Modena yellow tach, LED shift wheel
  if (FERRARI_IDS.has(car.id)) {
    const isRoma = car.id === 'ferrari_roma';
    return {
      trimKind: isRoma ? 'aluminum' : 'carbon',
      wheelStyle: isRoma ? 'sport_round' : 'hyper_flat',
      shifterStyle: car.id === 'ferrari' ? 'gated_billet' : 'booted_sport',
      clusterTheme: 'ferrari',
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
    };
  }

  // Porsche family (GT3 RS, 918, Panamera)
  if (PORSCHE_IDS.has(car.id)) {
    const isPanamera = car.id === 'porsche_panamera';
    return {
      trimKind: isPanamera ? 'aluminum' : 'carbon',
      wheelStyle: isPanamera ? 'sport_round' : 'hyper_flat',
      shifterStyle: 'booted_sport',
      clusterTheme: 'porsche',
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
    };
  }

  // Ultra-luxury Grand Tourers & Saloons (Rolls-Royce, Maybach, Bentley, Aston, BMW M8, Lexus LC500)
  if (car.category === 'Luxury') {
    const isWood = WOOD_LUXURY_IDS.has(car.id);
    const isRolls = car.id === 'rolls_phantom' || car.id === 'rolls_ghost';
    const isBlackBadge = car.id === 'rolls_ghost';
    return {
      trimKind: isWood ? 'walnut' : 'aluminum',
      wheelStyle: isRolls || car.id === 'maybach_s680' ? 'luxury_classic' : 'sport_round',
      shifterStyle: 'luxury_crest',
      clusterTheme: 'luxury',
      upholsteryHex: isRolls && !isBlackBadge ? 0x1e222b : 0x171a20,
      secondaryLeatherHex: isRolls && !isBlackBadge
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
    };
  }

  // Hypercars & Track Supercars (Koenigsegg, Bugatti, Lamborghini, McLaren, Valkyrie, Venom F5, etc.)
  const isBugatti = car.id === 'bugatti';
  return {
    trimKind: isBugatti ? 'titanium' : 'carbon',
    wheelStyle: 'hyper_flat',
    shifterStyle: GATED_MANUAL_IDS.has(car.id) ? 'gated_billet' : 'booted_sport',
    clusterTheme: 'hyper',
    upholsteryHex: isBugatti ? 0x141a26 : 0x15171c,
    secondaryLeatherHex: isBugatti ? 0x1e3554 : 0x22262e,
    stitchHex: safeAccentNum,
    metalHex: isBugatti ? 0xdbeafe : 0xaeb7c4,
    knobHex: GATED_MANUAL_IDS.has(car.id) ? 0xd1d5db : 0x1b1f26,
    ambientHex: safeAccentNum,
    dialFaceHex: '#0b1019',
    dialAccentHex: car.accentHex,
    cabinLabel: car.name.toUpperCase(),
    hasWheelShiftLeds: true,
  };
}
