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
 * Distinct H-pattern gearbox families across the original fictional fleet:
 * 1. 7-Speed Dogleg Gated (R top-left over 1, 2/3, 4/5, 6/7)
 * 2. 7-Speed European Push-Left R (R top-left, 1/2, 3/4, 5/6, 7 top-right)
 * 3. 7-Speed Transaxle Right-R (1/2, 3/4, 5/6, 7 top / R bottom-right)
 * 4. 6-Speed Top-Left Lockout (R top-left, 1/2, 3/4, 5/6)
 * 5. 6-Speed Bottom-Right R (1/2, 3/4, 5/6, null/R)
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
  transaxle_7: buildLayoutSpec({
    id: 'transaxle_7',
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
  veltari_solen: 'dogleg_7', // 2026 Veltari Solen R12 — exposed gated 7-speed dogleg manual
  nordmark_skagen: 'top_left_6', // Nordmark Skagen X9 — 6-speed Nordic gated gearbox (R top-left)
  bellerive_couronne: 'top_left_6', // Bellerive Couronne H12 — 6-speed gated billet manual
  valcaro_breva: 'bottom_right_6', // Valcaro Breva H12 — 6-speed open-gate style (R bottom-right)
  morven_stratum: 'top_left_6', // Morven Stratum R12 — motorsport 6-speed (R top-left)
  nordmark_kalmar: 'top_left_6', // Nordmark Kalmar V12 — 6-speed featherweight H-pattern (R top-left collar)
  veltari_astrale: 'bottom_right_6', // Veltari Astrale H12 — 6-speed gated H-pattern
  morven_cairn: 'top_left_6', // Morven Cairn H8 — 6-speed motorsport H-gate
  tauern_grat9: 'euro_7', // Tauern Motorsport Grat-9 H8 — 7-speed H-pattern (R far-left, 7 top-right)
  caldera_mojave: 'transaxle_7', // Caldera Mojave F9 — 7-speed high-Vmax manual (7 top-right, R bottom-right)

  // Supercars
  veltari_rubino: 'bottom_right_6', // Veltari Rubino V12 — open-gate 6-speed (R bottom-right)
  morven_severn: 'top_left_6', // Morven Severn 740 — 6-speed supercar H-gate
  tauern_karst6: 'euro_7', // Tauern Karst-6 Track — 7-speed H-pattern (R top-left, 7 top-right)
  tauern_kamm: 'top_left_6', // Tauern Kamm V10 — 6-speed walnut-knob manual (R top-left)
  kurogane_raijin: 'bottom_right_6', // Kurogane Raijin V10 — 6-speed gated H-pattern
  valcaro_saetta: 'bottom_right_6', // Valcaro Saetta R10 — 6-speed track gated H-pattern
  caldera_redrock: 'top_left_6', // Caldera Redrock LM6 — 6-speed transaxle H-gate (R top-left)
  caldera_riptide: 'transaxle_7', // Caldera Riptide V8 — 7-speed transaxle manual (7 top-right, R bottom-right)
  eisenhart_sturm: 'transaxle_7', // Eisenhart Sturm R8 — 7-speed transaxle H-pattern
  veltari_svelto: 'bottom_right_6', // Veltari Svelto V6 — 6-speed open-gate H-gate

  // Luxury GT & Flagships
  margrave_palladian: 'classic_5', // Margrave Palladian V12 — effortless 5-speed long-stride cruiser
  margrave_nocturne: 'top_left_6', // Margrave Nocturne V12 — 6-speed smooth luxury manual
  margrave_bastion: 'classic_5', // Margrave Bastion V12 — 5-speed high-torque AWD cruiser
  eisenhart_archon: 'top_left_6', // Eisenhart Archon V12 — 6-speed executive gearbox
  eisenhart_colossus: 'classic_5', // Eisenhart Colossus V8 — 5-speed tall-torque luxury SUV box
  margrave_belgravia: 'top_left_6', // Margrave Belgravia V8 — 6-speed grand tourer
  margrave_savile: 'top_left_6', // Margrave Savile W12 — 6-speed W12 grand tourer
  margrave_henley: 'transaxle_7', // Margrave Henley GT — 7-speed long-legged grand tourer
  morven_cambria: 'transaxle_7', // Morven Cambria V8 — 7-speed grand tourer overdrive
  veltari_lario: 'dogleg_7', // Veltari Lario GT — 7-speed gated GT manual
  tauern_brenner: 'euro_7', // Tauern Brenner E8 — 7-speed H-pattern
  eisenhart_greif: 'euro_7', // Eisenhart Greif V8 — 7-speed H-pattern (R top-left, 7 top-right)
  kurogane_akira: 'top_left_6', // Kurogane Akira V8 — 6-speed GT cruiser
  bellerive_lumiere: 'bottom_right_6', // Bellerive Lumiere V12 — 6-speed open-gate grand tourer

  // JDM Legends (Coupes, Drift, Rally Sedans & Hatchbacks)
  asagiri_hakone_lt: 'classic_5', // Asagiri Hakone LT-R — crisp 5-speed touge mechanical gearbox
  tatsumi_suisei_r: 'bottom_right_6', // Tatsumi Suisei GT-6 — heavy-duty 6-speed close-ratio dog-ring box
  shiden_kaze_r2: 'top_left_6', // Shiden Kaze Twin-Rotor — 6-speed featherweight rotary box
  asagiri_hayate_drift: 'bottom_right_6', // Asagiri Hayate Spec-D — 6-speed short-throw drift gearbox
  kurogane_raiju_awd: 'top_left_6', // Kurogane Raiju Track AWD — 6-speed reinforced AWD box
  hoshino_arashi_b4: 'top_left_6', // Hoshino Arashi Boxer S4 — 6-speed rally AWD dogleg-reverse lockout box
  tatsumi_rekka_rs: 'bottom_right_6', // Tatsumi Rekka RS-9 — 6-speed tarmac AWD close-ratio box
  shiden_hibiki_cs: 'bottom_right_6', // Shiden Hibiki CS — 6-speed crisp titanium-knob hatch shifter
  hoshino_kurokaze_4w: 'top_left_6', // Hoshino Kurokaze 4W — 6-speed gravel/tarmac AWD box
  tatsumi_sora_m: 'bottom_right_6', // Tatsumi Sora V6 — 6-speed titanium-ball mid-engine manual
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
