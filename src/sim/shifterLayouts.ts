import type {CarId, Gear} from '../types';

export type ReversePlacement =
  | 'top-left'
  | 'bottom-left'
  | 'top-right'
  | 'bottom-right';

export type ReverseLockoutType = 'push-down' | 'pull-collar' | 'detent';

export interface ShifterSlotCoord2D {
  /** Normalized horizontal position inside gate diagram (-1..+1) */
  x: number;
  /** Normalized vertical position (+0.82 top row, -0.82 bottom row, 0 neutral) */
  y: number;
  /** Zero-based column index */
  col: number;
  /** Row placement in H-gate */
  row: 'top' | 'bottom' | 'neutral';
}

export interface ShifterSlotCoord3D {
  /** Local meters across console width (-left .. +right) */
  x: number;
  /** Local meters along console depth (-forward/up .. +rear/down) */
  z: number;
}

export interface ShifterColumnSpec {
  col: number;
  /** Normalized 2D x position (-1..+1) */
  x2d: number;
  /** Local 3D gate coordinate x in meters */
  x3d: number;
  top: Gear | null;
  bottom: Gear | null;
}

export interface ShifterLayoutSpec {
  id: string;
  badge: string;
  forwardGears: 5 | 6 | 7;
  doglegFirst: boolean;
  reversePlacement: ReversePlacement;
  reverseLockout: ReverseLockoutType;
  reverseLabel: string;
  neutralColumnIndex: number;
  neutralX2d: number;
  neutralX3d: number;
  columns: readonly ShifterColumnSpec[];
  slots2d: Partial<Record<Gear, ShifterSlotCoord2D>>;
  slots3d: Partial<Record<Gear, ShifterSlotCoord3D>>;
  /** Divider finger X positions in normalized 2D coordinates */
  dividerXs2d: readonly number[];
  /** Divider finger X positions in 3D gate meters */
  dividerXs3d: readonly number[];
  /** Physical 3D gate plate width in meters */
  plateWidthM: number;
  /** Physical 3D gate plate depth in meters */
  plateDepthM: number;
}

export const SHIFTER_ROW_Y_TOP_2D = -0.82;
export const SHIFTER_ROW_Y_BOT_2D = 0.82;
export const SHIFTER_ROW_Z_TOP_3D = -0.04;
export const SHIFTER_ROW_Z_BOT_3D = 0.04;

interface ColumnDef {
  top: Gear | null;
  bottom: Gear | null;
}

function buildLayoutSpec(opts: {
  id: string;
  badge: string;
  forwardGears: 5 | 6 | 7;
  doglegFirst: boolean;
  reversePlacement: ReversePlacement;
  reverseLockout: ReverseLockoutType;
  reverseLabel: string;
  neutralColumnIndex: number;
  cols: ColumnDef[];
}): ShifterLayoutSpec {
  const count = opts.cols.length;
  // Span columns cleanly inside [-0.78..+0.78] (2D) and [-0.048..+0.048] (3D)
  const span2d = count <= 3 ? 0.64 : count === 4 ? 0.75 : 0.78;
  const span3d = count <= 3 ? 0.036 : count === 4 ? 0.042 : 0.048;

  const columns: ShifterColumnSpec[] = [];
  const slots2d: Partial<Record<Gear, ShifterSlotCoord2D>> = {};
  const slots3d: Partial<Record<Gear, ShifterSlotCoord3D>> = {};

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const x2d = Number((t * span2d).toFixed(4));
    const x3d = Number((t * span3d).toFixed(5));
    const def = opts.cols[i];
    columns.push({
      col: i,
      x2d,
      x3d,
      top: def.top,
      bottom: def.bottom,
    });
    if (def.top !== null) {
      slots2d[def.top] = {
        x: x2d,
        y: SHIFTER_ROW_Y_TOP_2D,
        col: i,
        row: 'top',
      };
      slots3d[def.top] = {x: x3d, z: SHIFTER_ROW_Z_TOP_3D};
    }
    if (def.bottom !== null) {
      slots2d[def.bottom] = {
        x: x2d,
        y: SHIFTER_ROW_Y_BOT_2D,
        col: i,
        row: 'bottom',
      };
      slots3d[def.bottom] = {x: x3d, z: SHIFTER_ROW_Z_BOT_3D};
    }
  }

  const neutralCol = columns[opts.neutralColumnIndex] ?? columns[1];
  const neutralX2d = neutralCol.x2d;
  const neutralX3d = neutralCol.x3d;

  slots2d[0] = {
    x: neutralX2d,
    y: 0,
    col: neutralCol.col,
    row: 'neutral',
  };
  slots3d[0] = {x: neutralX3d, z: 0};

  const dividerXs2d: number[] = [];
  const dividerXs3d: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    dividerXs2d.push(Number(((columns[i].x2d + columns[i + 1].x2d) * 0.5).toFixed(4)));
    dividerXs3d.push(Number(((columns[i].x3d + columns[i + 1].x3d) * 0.5).toFixed(5)));
  }

  return {
    id: opts.id,
    badge: opts.badge,
    forwardGears: opts.forwardGears,
    doglegFirst: opts.doglegFirst,
    reversePlacement: opts.reversePlacement,
    reverseLockout: opts.reverseLockout,
    reverseLabel: opts.reverseLabel,
    neutralColumnIndex: opts.neutralColumnIndex,
    neutralX2d,
    neutralX3d,
    columns,
    slots2d,
    slots3d,
    dividerXs2d,
    dividerXs3d,
    plateWidthM: count >= 5 ? 0.184 : 0.168,
    plateDepthM: 0.148,
  };
}

/**
 * Authentic real-world H-pattern gearbox families:
 * 1. 7-Speed Dogleg Gated (Pagani Utopia: R top-left over 1, 2/3, 4/5, 6/7)
 * 2. 7-Speed Porsche / European Push-Left R (R top-left, 1/2, 3/4, 5/6, 7 top-right)
 * 3. 7-Speed Tremec / Aston Right-R (1/2, 3/4, 5/6, 7 top / R bottom-right)
 * 4. 6-Speed Top-Left Lockout (Carrera GT / GMA T.50 / Ferrari / Porsche: R top-left, 1/2, 3/4, 5/6)
 * 5. 6-Speed Bottom-Right R (Supercar/GT conventional: 1/2, 3/4, 5/6, null/R)
 * 6. 5-Speed Classic (1/2, 3/4, 5/R)
 */
export const SHIFTER_LAYOUT_FAMILIES = {
  dogleg_7: buildLayoutSpec({
    id: 'dogleg_7',
    badge: '7-SPD DOGLEG',
    forwardGears: 7,
    doglegFirst: true,
    reversePlacement: 'top-left',
    reverseLockout: 'pull-collar',
    reverseLabel: 'Lift Collar + Left-Up',
    neutralColumnIndex: 1,
    cols: [
      {top: -1, bottom: 1},
      {top: 2, bottom: 3},
      {top: 4, bottom: 5},
      {top: 6, bottom: 7},
    ],
  }),
  euro_7: buildLayoutSpec({
    id: 'euro_7',
    badge: '7-SPD H-GATE',
    forwardGears: 7,
    doglegFirst: false,
    reversePlacement: 'top-left',
    reverseLockout: 'push-down',
    reverseLabel: 'Push Down + Far Left',
    neutralColumnIndex: 2,
    cols: [
      {top: -1, bottom: null},
      {top: 1, bottom: 2},
      {top: 3, bottom: 4},
      {top: 5, bottom: 6},
      {top: 7, bottom: null},
    ],
  }),
  tremec_7: buildLayoutSpec({
    id: 'tremec_7',
    badge: '7-SPD H-GATE',
    forwardGears: 7,
    doglegFirst: false,
    reversePlacement: 'bottom-right',
    reverseLockout: 'detent',
    reverseLabel: 'Far Right + Down',
    neutralColumnIndex: 1,
    cols: [
      {top: 1, bottom: 2},
      {top: 3, bottom: 4},
      {top: 5, bottom: 6},
      {top: 7, bottom: -1},
    ],
  }),
  top_left_6: buildLayoutSpec({
    id: 'top_left_6',
    badge: '6-SPD H-GATE',
    forwardGears: 6,
    doglegFirst: false,
    reversePlacement: 'top-left',
    reverseLockout: 'pull-collar',
    reverseLabel: 'Lift Collar + Far Left',
    neutralColumnIndex: 2,
    cols: [
      {top: -1, bottom: null},
      {top: 1, bottom: 2},
      {top: 3, bottom: 4},
      {top: 5, bottom: 6},
    ],
  }),
  bottom_right_6: buildLayoutSpec({
    id: 'bottom_right_6',
    badge: '6-SPD GATED',
    forwardGears: 6,
    doglegFirst: false,
    reversePlacement: 'bottom-right',
    reverseLockout: 'pull-collar',
    reverseLabel: 'Lift Collar + Far Right',
    neutralColumnIndex: 1,
    cols: [
      {top: 1, bottom: 2},
      {top: 3, bottom: 4},
      {top: 5, bottom: 6},
      {top: null, bottom: -1},
    ],
  }),
  classic_5: buildLayoutSpec({
    id: 'classic_5',
    badge: '5-SPD CLASSIC',
    forwardGears: 5,
    doglegFirst: false,
    reversePlacement: 'bottom-right',
    reverseLockout: 'detent',
    reverseLabel: 'Right + Down',
    neutralColumnIndex: 1,
    cols: [
      {top: 1, bottom: 2},
      {top: 3, bottom: 4},
      {top: 5, bottom: -1},
    ],
  }),
} as const;

export type ShifterLayoutFamilyId = keyof typeof SHIFTER_LAYOUT_FAMILIES;

export const CAR_SHIFTER_FAMILY: Record<CarId, ShifterLayoutFamilyId> = {
  // Hypercars
  pagani: 'dogleg_7', // 2023 Pagani Utopia — exposed gated 7-speed dogleg Xtrac manual
  koenigsegg: 'top_left_6', // Jesko — 6-speed European gated conversion (R top-left)
  bugatti: 'top_left_6', // Tourbillon — 6-speed gated billet manual
  lamborghini: 'bottom_right_6', // Revuelto — 6-speed Italian open-gate style (R bottom-right)
  valkyrie: 'top_left_6', // Valkyrie — motorsport 6-speed (R top-left)
  gma_t50: 'top_left_6', // GMA T.50 — 6-speed Xtrac H-pattern (R top-left collar)
  laferrari: 'bottom_right_6', // LaFerrari — 6-speed Ferrari gated H-pattern
  p1: 'top_left_6', // McLaren P1 — 6-speed motorsport H-gate
  porsche918: 'euro_7', // Porsche 918 — 7-speed Porsche H-pattern (R far-left, 7 top-right)
  venom_f5: 'tremec_7', // Venom F5 — 7-speed high-Vmax manual (7 top-right, R bottom-right)

  // Supercars
  ferrari: 'bottom_right_6', // Daytona SP3 — classic Ferrari open-gate 6-speed (R bottom-right)
  mclaren: 'top_left_6', // 750S — 6-speed British supercar H-gate
  gt3rs: 'euro_7', // 992 GT3 RS — 7-speed Porsche H-pattern (R top-left, 7 top-right)
  carreragt: 'top_left_6', // Carrera GT — iconic 6-speed beechwood manual (R top-left)
  lfa: 'bottom_right_6', // Lexus LFA — 6-speed Japanese gated H-pattern
  huracan_sto: 'bottom_right_6', // Huracan STO — 6-speed Lamborghini gated H-pattern
  ford_gt: 'top_left_6', // Ford GT — 6-speed Ricardo/transaxle H-gate (R top-left)
  corvette_z06: 'tremec_7', // Corvette Z06 — authentic 7-speed Tremec TR-6070 (7 top-right, R bottom-right)
  amg_gt_black: 'tremec_7', // AMG GT Black — 7-speed transaxle H-pattern
  maserati_mc20: 'bottom_right_6', // Maserati MC20 — 6-speed Italian H-gate

  // Luxury GT & Flagships
  rolls_phantom: 'classic_5', // Phantom — effortless 5-speed long-stride V12 cruiser
  rolls_ghost: 'top_left_6', // Ghost Black Badge — 6-speed smooth luxury manual
  rolls_cullinan: 'classic_5', // Cullinan — 5-speed high-torque V12 AWD cruiser
  maybach_s680: 'top_left_6', // Maybach S680 — 6-speed autobahn chauffeur gearbox
  maybach_gls600: 'classic_5', // Maybach GLS 600 — 5-speed tall-torque luxury SUV box
  bentley_flying_spur: 'top_left_6', // Flying Spur — 6-speed Crewe grand tourer
  bentley_bentayga: 'top_left_6', // Bentayga Speed — 6-speed W12 grand tourer
  bentley_continental: 'tremec_7', // Continental GT Speed — 7-speed long-legged Continental GT
  aston_db12: 'tremec_7', // Aston DB12 — 7-speed Aston Martin dogleg/Tremec-style 7th overdrive
  ferrari_roma: 'dogleg_7', // Ferrari Roma — 7-speed Ferrari gated GT tribute
  porsche_panamera: 'euro_7', // Panamera Turbo S — 7-speed Porsche H-pattern
  bmw_m8: 'euro_7', // BMW M8 Competition — 7-speed BMW M H-pattern (R top-left, 7 top-right)
  lexus_lc500: 'top_left_6', // Lexus LC 500 — 6-speed GT cruiser
  aurelia_gt: 'bottom_right_6', // Aurelia Bespoke GT — 6-speed open-gate Italian GT
};

export function getShifterLayoutByFamily(
  familyId: ShifterLayoutFamilyId
): ShifterLayoutSpec {
  return SHIFTER_LAYOUT_FAMILIES[familyId];
}

export function getCarShifterLayout(carId: CarId): ShifterLayoutSpec {
  const familyId = CAR_SHIFTER_FAMILY[carId] ?? 'bottom_right_6';
  return SHIFTER_LAYOUT_FAMILIES[familyId];
}

export function getMaxForwardGear(carOrId: CarId | {id: CarId}): 5 | 6 | 7 {
  const id = typeof carOrId === 'string' ? carOrId : carOrId.id;
  return getCarShifterLayout(id).forwardGears;
}

export function isValidGearForLayout(
  gear: Gear,
  layout: ShifterLayoutSpec
): boolean {
  if (gear === 0) return true;
  if (gear === -1) return Boolean(layout.slots2d[-1]);
  return gear >= 1 && gear <= layout.forwardGears;
}

/**
 * Find normalized 2D slot coordinate for a gear in the active layout,
 * falling back cleanly to Neutral if invalid.
 */
export function getLayoutSlot2D(
  layout: ShifterLayoutSpec,
  gear: Gear
): ShifterSlotCoord2D {
  return (
    layout.slots2d[gear] ??
    layout.slots2d[0] ?? {
      x: 0,
      y: 0,
      col: layout.neutralColumnIndex,
      row: 'neutral',
    }
  );
}

/**
 * Find 3D console gate coordinate in meters for a gear in the active layout.
 */
export function getLayoutSlot3D(
  layout: ShifterLayoutSpec,
  gear: Gear
): ShifterSlotCoord3D {
  return layout.slots3d[gear] ?? layout.slots3d[0] ?? {x: 0, z: 0};
}
