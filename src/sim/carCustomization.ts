import type {CarId, CarPreset} from '../types';

export type CarDesignOption = 'sporty' | 'aggressive' | 'luxury';
export type CarDesignSide = 'front' | 'rear';

export interface CarBodyDesignSelection {
  front: CarDesignOption;
  rear: CarDesignOption;
}

export const CAR_DESIGN_OPTIONS: readonly CarDesignOption[] = [
  'sporty',
  'aggressive',
  'luxury',
];

export const CAR_DESIGN_OPTION_LABELS: Record<CarDesignOption, string> = {
  sporty: 'Sporty',
  aggressive: 'Aggressive',
  luxury: 'Luxury',
};

export const CAR_DESIGN_OPTION_TAGLINES: Record<
  CarDesignSide,
  Record<CarDesignOption, string>
> = {
  front: {
    sporty: 'Sleek lip & sculpted intakes',
    aggressive: 'Carbon splitter & dive canards',
    luxury: 'Slim LED bar & satin valance',
  },
  rear: {
    sporty: 'Curved diffuser & quad tips',
    aggressive: 'Carbon GT wing & Venturi fins',
    luxury: 'Full light bar & clean valance',
  },
};

export const CAR_DESIGN_STORAGE_KEY = 'clutchcraft_xr_car_body_designs_v1';

const AGGRESSIVE_SUPER_AND_JDM_IDS = new Set<CarId>([
  'caldera_redrock',
  'eisenhart_sturm',
  'tauern_karst6',
  'valcaro_saetta',
  'morven_severn',
  'asagiri_hayate_drift',
  'kurogane_raiju_awd',
  'tatsumi_rekka_rs',
  'hoshino_kurokaze_4w',
]);

export function getDefaultCarDesignSelection(car: CarPreset): CarBodyDesignSelection {
  if (car.category === 'Luxury') {
    return {front: 'luxury', rear: 'luxury'};
  }
  if (car.category === 'Hypercar' || AGGRESSIVE_SUPER_AND_JDM_IDS.has(car.id)) {
    return {front: 'aggressive', rear: 'aggressive'};
  }
  return {front: 'sporty', rear: 'sporty'};
}

export function normalizeCarDesignOption(val: unknown): CarDesignOption | null {
  if (val === 'sporty' || val === 'aggressive' || val === 'luxury') {
    return val;
  }
  return null;
}

export function designsEqual(
  a: CarBodyDesignSelection,
  b: CarBodyDesignSelection
): boolean {
  return a.front === b.front && a.rear === b.rear;
}

function getSafeStorage(
  storageOverride?: Pick<Storage, 'getItem'> | null
): Pick<Storage, 'getItem'> | null {
  if (storageOverride !== undefined) return storageOverride;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadAllCarDesignSelections(
  storageOverride?: Pick<Storage, 'getItem'> | null
): Partial<Record<CarId, CarBodyDesignSelection>> {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return {};
  try {
    const raw = storage.getItem(CAR_DESIGN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Partial<Record<CarId, CarBodyDesignSelection>> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const front = normalizeCarDesignOption(obj.front);
      const rear = normalizeCarDesignOption(obj.rear);
      if (front && rear) {
        result[key as CarId] = {front, rear};
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function loadCarDesignSelection(
  car: CarPreset,
  storageOverride?: Pick<Storage, 'getItem'> | null
): CarBodyDesignSelection {
  const saved = loadAllCarDesignSelections(storageOverride)[car.id];
  if (saved) return {...saved};
  return getDefaultCarDesignSelection(car);
}

export function saveCarDesignSelection(
  car: CarPreset,
  selection: CarBodyDesignSelection,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): CarBodyDesignSelection {
  const normalized: CarBodyDesignSelection = {
    front: normalizeCarDesignOption(selection.front) ?? getDefaultCarDesignSelection(car).front,
    rear: normalizeCarDesignOption(selection.rear) ?? getDefaultCarDesignSelection(car).rear,
  };
  const storage =
    storageOverride !== undefined
      ? storageOverride
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage ?? null;
            } catch {
              return null;
            }
          })()
        : null;
  if (storage) {
    try {
      const all = loadAllCarDesignSelections(storage);
      all[car.id] = normalized;
      storage.setItem(CAR_DESIGN_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota or sandbox failures
    }
  }
  return normalized;
}

export type CarPaintFinish = 'glossy' | 'matte' | 'metallic' | 'pearl' | 'satin';

export interface CarPaintFinishPbrSpec {
  id: CarPaintFinish;
  label: string;
  description: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  clearcoatNormalScale: number;
  iridescence: number;
  iridescenceIOR: number;
  sheen: number;
  sheenRoughness: number;
  envMapIntensity: number;
  softwareRoughness: number;
  softwareMetalness: number;
}

export interface CarPaintSelection {
  colorHex: number;
  finish: CarPaintFinish;
}

export const CAR_PAINT_FINISHES: readonly CarPaintFinish[] = [
  'glossy',
  'matte',
  'metallic',
  'pearl',
  'satin',
];

export const CAR_PAINT_FINISH_SPECS: Record<CarPaintFinish, CarPaintFinishPbrSpec> = {
  glossy: {
    id: 'glossy',
    label: 'Glossy',
    description: 'Deep wet showroom clearcoat',
    roughness: 0.11,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    clearcoatNormalScale: 0.045,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.0,
    sheenRoughness: 0.3,
    envMapIntensity: 1.62,
    softwareRoughness: 0.14,
    softwareMetalness: 0.2,
  },
  matte: {
    id: 'matte',
    label: 'Matte',
    description: 'Flat stealth low-glare finish',
    roughness: 0.72,
    metalness: 0.08,
    clearcoat: 0.0,
    clearcoatRoughness: 0.65,
    clearcoatNormalScale: 0.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.18,
    sheenRoughness: 0.78,
    envMapIntensity: 0.85,
    softwareRoughness: 0.74,
    softwareMetalness: 0.08,
  },
  metallic: {
    id: 'metallic',
    label: 'Metallic',
    description: 'High-flake metallic clearcoat',
    roughness: 0.17,
    metalness: 0.74,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    clearcoatNormalScale: 0.06,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.0,
    sheenRoughness: 0.3,
    envMapIntensity: 1.78,
    softwareRoughness: 0.2,
    softwareMetalness: 0.72,
  },
  pearl: {
    id: 'pearl',
    label: 'Pearl',
    description: 'Iridescent multi-layer mica shimmer',
    roughness: 0.13,
    metalness: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    clearcoatNormalScale: 0.04,
    iridescence: 0.68,
    iridescenceIOR: 1.42,
    sheen: 0.42,
    sheenRoughness: 0.34,
    envMapIntensity: 1.72,
    softwareRoughness: 0.16,
    softwareMetalness: 0.44,
  },
  satin: {
    id: 'satin',
    label: 'Satin',
    description: 'Silky semi-gloss anodized sheen',
    roughness: 0.36,
    metalness: 0.42,
    clearcoat: 0.28,
    clearcoatRoughness: 0.28,
    clearcoatNormalScale: 0.02,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.26,
    sheenRoughness: 0.46,
    envMapIntensity: 1.24,
    softwareRoughness: 0.38,
    softwareMetalness: 0.42,
  },
};

export const CAR_PAINT_STORAGE_KEY = 'clutchcraft_xr_car_paints_v1';

export function getCarPaintFinishSpec(finish: CarPaintFinish): CarPaintFinishPbrSpec {
  return CAR_PAINT_FINISH_SPECS[finish] ?? CAR_PAINT_FINISH_SPECS.glossy;
}

export function normalizePaintHex(val: unknown, fallback = 0xdbeafe): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return (Math.round(val) >>> 0) & 0xffffff;
  }
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      return Number.parseInt(cleaned, 16) & 0xffffff;
    }
  }
  return (Math.round(fallback) >>> 0) & 0xffffff;
}

export function paintHexToCss(hex: number): string {
  return `#${normalizePaintHex(hex).toString(16).padStart(6, '0')}`;
}

export function normalizeCarPaintFinish(val: unknown): CarPaintFinish | null {
  if (
    val === 'glossy' ||
    val === 'matte' ||
    val === 'metallic' ||
    val === 'pearl' ||
    val === 'satin'
  ) {
    return val;
  }
  return null;
}

export function hslToPaintHex(hDeg: number, sPct = 82, lPct = 50): number {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;

  if (s === 0) {
    const v = Math.round(l * 255);
    return ((v & 0xff) << 16) | ((v & 0xff) << 8) | (v & 0xff);
  }

  const hueToRgb = (p: number, q: number, tInput: number) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = Math.round(hueToRgb(p, q, h + 1 / 3) * 255);
  const g = Math.round(hueToRgb(p, q, h) * 255);
  const b = Math.round(hueToRgb(p, q, h - 1 / 3) * 255);
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

export function paintHexToHsl(hex: number): {h: number; s: number; l: number} {
  const clean = normalizePaintHex(hex);
  const r = ((clean >> 16) & 0xff) / 255;
  const g = ((clean >> 8) & 0xff) / 255;
  const b = (clean & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function getDefaultCarPaintSelection(car: CarPreset): CarPaintSelection {
  const colorHex = normalizePaintHex(car.paintHex);
  const defaultFinish: CarPaintFinish =
    car.id === 'bellerive_lumiere' ? 'metallic' : 'glossy';
  return {
    colorHex,
    finish: defaultFinish,
  };
}

export function paintSelectionsEqual(
  a: CarPaintSelection,
  b: CarPaintSelection
): boolean {
  return (
    normalizePaintHex(a.colorHex) === normalizePaintHex(b.colorHex) &&
    a.finish === b.finish
  );
}

export function formatPaintSelectionLabel(
  selection: CarPaintSelection,
  car?: CarPreset
): string {
  const hex = paintHexToCss(selection.colorHex).toUpperCase();
  if (car && normalizePaintHex(selection.colorHex) === normalizePaintHex(car.paintHex)) {
    return `Factory (${hex})`;
  }
  return `Custom ${hex}`;
}

export function loadAllCarPaintSelections(
  storageOverride?: Pick<Storage, 'getItem'> | null
): Partial<Record<CarId, CarPaintSelection>> {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return {};
  try {
    const raw = storage.getItem(CAR_PAINT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Partial<Record<CarId, CarPaintSelection>> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const finish = normalizeCarPaintFinish(obj.finish);
      if (finish === null) continue;
      if (obj.colorHex === undefined && obj.colorHex === null) continue;
      const colorHex = normalizePaintHex(obj.colorHex);
      result[key as CarId] = {
        colorHex,
        finish,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function loadCarPaintSelection(
  car: CarPreset,
  storageOverride?: Pick<Storage, 'getItem'> | null
): CarPaintSelection {
  const saved = loadAllCarPaintSelections(storageOverride)[car.id];
  if (saved) return {...saved};
  return getDefaultCarPaintSelection(car);
}

export function saveCarPaintSelection(
  car: CarPreset,
  selection: CarPaintSelection,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): CarPaintSelection {
  const defaults = getDefaultCarPaintSelection(car);
  const colorHex = normalizePaintHex(selection.colorHex, defaults.colorHex);
  const finish = normalizeCarPaintFinish(selection.finish) ?? defaults.finish;
  const normalized: CarPaintSelection = {
    colorHex,
    finish,
  };
  const storage =
    storageOverride !== undefined
      ? storageOverride
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage ?? null;
            } catch {
              return null;
            }
          })()
        : null;
  if (storage) {
    try {
      const all = loadAllCarPaintSelections(storage);
      all[car.id] = normalized;
      storage.setItem(CAR_PAINT_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota or sandbox failures
    }
  }
  return normalized;
}

export type WheelStyleId =
  | 'sport'
  | 'luxury'
  | 'race'
  | 'offroad'
  | 'classic'
  | 'jdm'
  | 'deep_dish'
  | 'mesh'
  | 'multi_spoke'
  | 'five_spoke';

export type RimColorPresetId =
  | 'black'
  | 'silver'
  | 'chrome'
  | 'gold'
  | 'bronze'
  | 'white'
  | 'red'
  | 'blue'
  | 'green'
  | 'purple'
  | 'gunmetal'
  | 'custom';

export type TireTypeId =
  | 'street'
  | 'sport'
  | 'race'
  | 'drift'
  | 'offroad'
  | 'all_season';

export type RimSizeId = 'small' | 'medium' | 'large' | 'xlarge';

export interface CarWheelSelection {
  style: WheelStyleId;
  rimColorPreset: RimColorPresetId;
  rimColorHex: number;
  tireType: TireTypeId;
  rimSize: RimSizeId;
}

export interface WheelStyleSpec {
  id: WheelStyleId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface RimColorSpec {
  id: Exclude<RimColorPresetId, 'custom'>;
  label: string;
  colorHex: number;
  swatchCss: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  envMapIntensity: number;
}

export interface TireTypeSpec {
  id: TireTypeId;
  label: string;
  shortLabel: string;
  description: string;
  roughness: number;
  metalness: number;
  bumpScale: number;
}

export interface RimSizeSpec {
  id: RimSizeId;
  label: string;
  shortLabel: string;
  inchLabel: string;
  rimRadiusRatio: number;
  outerRadiusScale: number;
  rotorRatioScale: number;
}

export const WHEEL_STYLES: readonly WheelStyleId[] = [
  'sport',
  'luxury',
  'race',
  'offroad',
  'classic',
  'jdm',
  'deep_dish',
  'mesh',
  'multi_spoke',
  'five_spoke',
];

export const WHEEL_STYLE_SPECS: Record<WheelStyleId, WheelStyleSpec> = {
  sport: {
    id: 'sport',
    label: 'Sport',
    shortLabel: 'Sport',
    description: 'Sculpted twin Y-5 forged spokes',
  },
  luxury: {
    id: 'luxury',
    label: 'Luxury',
    shortLabel: 'Luxury',
    description: 'Swept machined turbine aero dish',
  },
  race: {
    id: 'race',
    label: 'Race',
    shortLabel: 'Race',
    description: 'Center-lock billet track wheel with aero ring',
  },
  offroad: {
    id: 'offroad',
    label: 'Off-Road',
    shortLabel: 'Off-Road',
    description: 'Reinforced 6-pillar beadlock trail wheel',
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    shortLabel: 'Classic',
    description: 'Stepped mirror lip with cross-lattice center',
  },
  jdm: {
    id: 'jdm',
    label: 'JDM',
    shortLabel: 'JDM',
    description: 'Deep-concave 6-spoke street monoblock',
  },
  deep_dish: {
    id: 'deep_dish',
    label: 'Deep Dish',
    shortLabel: 'Deep Dish',
    description: 'Wide stepped barrel lip & recessed 5-star',
  },
  mesh: {
    id: 'mesh',
    label: 'Mesh',
    shortLabel: 'Mesh',
    description: 'Interlaced 16-spoke cross-web lattice',
  },
  multi_spoke: {
    id: 'multi_spoke',
    label: 'Multi-Spoke',
    shortLabel: 'Multi',
    description: 'High-density 14-fin motorsport spokes',
  },
  five_spoke: {
    id: 'five_spoke',
    label: 'Five-Spoke',
    shortLabel: '5-Spoke',
    description: 'Bold chamfered 5-arm forged star',
  },
};

export const RIM_COLOR_PRESETS: readonly Exclude<RimColorPresetId, 'custom'>[] = [
  'black',
  'silver',
  'chrome',
  'gold',
  'bronze',
  'white',
  'red',
  'blue',
  'green',
  'purple',
  'gunmetal',
];

export const RIM_COLOR_SPECS: Record<Exclude<RimColorPresetId, 'custom'>, RimColorSpec> = {
  black: {
    id: 'black',
    label: 'Black',
    colorHex: 0x161920,
    swatchCss: 'linear-gradient(135deg, #272d3a 0%, #0d1017 100%)',
    metalness: 0.72,
    roughness: 0.34,
    clearcoat: 0.25,
    envMapIntensity: 1.15,
  },
  silver: {
    id: 'silver',
    label: 'Silver',
    colorHex: 0xdbe2ea,
    swatchCss: 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 100%)',
    metalness: 0.93,
    roughness: 0.16,
    clearcoat: 0.42,
    envMapIntensity: 1.55,
  },
  chrome: {
    id: 'chrome',
    label: 'Chrome',
    colorHex: 0xf4f7fb,
    swatchCss: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 45%, #64748b 55%, #f8fafc 100%)',
    metalness: 0.99,
    roughness: 0.05,
    clearcoat: 0.95,
    envMapIntensity: 2.15,
  },
  gold: {
    id: 'gold',
    label: 'Gold',
    colorHex: 0xd4a438,
    swatchCss: 'linear-gradient(135deg, #fde68a 0%, #b47b16 100%)',
    metalness: 0.92,
    roughness: 0.17,
    clearcoat: 0.55,
    envMapIntensity: 1.65,
  },
  bronze: {
    id: 'bronze',
    label: 'Bronze',
    colorHex: 0x8f6239,
    swatchCss: 'linear-gradient(135deg, #c28e5b 0%, #5c3a1e 100%)',
    metalness: 0.88,
    roughness: 0.23,
    clearcoat: 0.32,
    envMapIntensity: 1.45,
  },
  white: {
    id: 'white',
    label: 'White',
    colorHex: 0xf1f5f9,
    swatchCss: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%)',
    metalness: 0.18,
    roughness: 0.16,
    clearcoat: 0.92,
    envMapIntensity: 1.35,
  },
  red: {
    id: 'red',
    label: 'Red',
    colorHex: 0xdc2626,
    swatchCss: 'linear-gradient(135deg, #f87171 0%, #991b1b 100%)',
    metalness: 0.54,
    roughness: 0.17,
    clearcoat: 0.92,
    envMapIntensity: 1.55,
  },
  blue: {
    id: 'blue',
    label: 'Blue',
    colorHex: 0x2563eb,
    swatchCss: 'linear-gradient(135deg, #60a5fa 0%, #1e40af 100%)',
    metalness: 0.58,
    roughness: 0.16,
    clearcoat: 0.92,
    envMapIntensity: 1.58,
  },
  green: {
    id: 'green',
    label: 'Green',
    colorHex: 0x15803d,
    swatchCss: 'linear-gradient(135deg, #4ade80 0%, #14532d 100%)',
    metalness: 0.52,
    roughness: 0.18,
    clearcoat: 0.88,
    envMapIntensity: 1.50,
  },
  purple: {
    id: 'purple',
    label: 'Purple',
    colorHex: 0x7e22ce,
    swatchCss: 'linear-gradient(135deg, #c084fc 0%, #4c1d95 100%)',
    metalness: 0.60,
    roughness: 0.16,
    clearcoat: 0.92,
    envMapIntensity: 1.58,
  },
  gunmetal: {
    id: 'gunmetal',
    label: 'Gunmetal',
    colorHex: 0x4b5563,
    swatchCss: 'linear-gradient(135deg, #9ca3af 0%, #374151 100%)',
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.36,
    envMapIntensity: 1.45,
  },
};

export const TIRE_TYPES: readonly TireTypeId[] = [
  'street',
  'sport',
  'race',
  'drift',
  'offroad',
  'all_season',
];

export const TIRE_TYPE_SPECS: Record<TireTypeId, TireTypeSpec> = {
  street: {
    id: 'street',
    label: 'Street',
    shortLabel: 'Street',
    description: 'Balanced dual-channel touring rubber',
    roughness: 0.84,
    metalness: 0.04,
    bumpScale: 0.008,
  },
  sport: {
    id: 'sport',
    label: 'Sport',
    shortLabel: 'Sport',
    description: 'Sharp-shoulder asymmetric performance compound',
    roughness: 0.77,
    metalness: 0.05,
    bumpScale: 0.009,
  },
  race: {
    id: 'race',
    label: 'Race',
    shortLabel: 'Race',
    description: 'Wide-contact semi-slick competition rubber',
    roughness: 0.67,
    metalness: 0.06,
    bumpScale: 0.003,
  },
  drift: {
    id: 'drift',
    label: 'Drift',
    shortLabel: 'Drift',
    description: 'Stretched low-deflection sidewall profile',
    roughness: 0.75,
    metalness: 0.05,
    bumpScale: 0.007,
  },
  offroad: {
    id: 'offroad',
    label: 'Off-Road',
    shortLabel: 'Off-Road',
    description: 'Deep 3D shoulder blocks & trail lugs',
    roughness: 0.94,
    metalness: 0.02,
    bumpScale: 0.015,
  },
  all_season: {
    id: 'all_season',
    label: 'All-Season',
    shortLabel: 'All-Season',
    description: '4-groove siped all-weather tread pattern',
    roughness: 0.86,
    metalness: 0.04,
    bumpScale: 0.01,
  },
};

export const RIM_SIZES: readonly RimSizeId[] = [
  'small',
  'medium',
  'large',
  'xlarge',
];

export const RIM_SIZE_SPECS: Record<RimSizeId, RimSizeSpec> = {
  small: {
    id: 'small',
    label: 'Small',
    shortLabel: 'Small',
    inchLabel: '17"',
    rimRadiusRatio: 0.62,
    outerRadiusScale: 0.968,
    rotorRatioScale: 0.86,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    inchLabel: '19"',
    rimRadiusRatio: 0.715,
    outerRadiusScale: 1.0,
    rotorRatioScale: 1.0,
  },
  large: {
    id: 'large',
    label: 'Large',
    shortLabel: 'Large',
    inchLabel: '21"',
    rimRadiusRatio: 0.775,
    outerRadiusScale: 1.026,
    rotorRatioScale: 1.08,
  },
  xlarge: {
    id: 'xlarge',
    label: 'Extra Large',
    shortLabel: 'XL',
    inchLabel: '23"',
    rimRadiusRatio: 0.83,
    outerRadiusScale: 1.046,
    rotorRatioScale: 1.16,
  },
};

export const CAR_WHEEL_STORAGE_KEY = 'clutchcraft_xr_car_wheels_v1';

const DARK_GUNMETAL_CAR_IDS = new Set<CarId>([
  'margrave_nocturne',
  'margrave_bastion',
  'asagiri_hayate_drift',
  'kurogane_raiju_awd',
  'tatsumi_rekka_rs',
  'hoshino_kurokaze_4w',
]);

const GOLD_RALLY_JDM_IDS = new Set<CarId>([
  'hoshino_arashi_b4',
  'hoshino_kurokaze_4w',
]);

export function normalizeWheelStyleId(val: unknown): WheelStyleId | null {
  if (typeof val === 'string' && (WHEEL_STYLES as readonly string[]).includes(val)) {
    return val as WheelStyleId;
  }
  return null;
}

export function normalizeRimColorPresetId(val: unknown): RimColorPresetId | null {
  if (val === 'custom') return 'custom';
  if (typeof val === 'string' && (RIM_COLOR_PRESETS as readonly string[]).includes(val)) {
    return val as RimColorPresetId;
  }
  return null;
}

export function normalizeTireTypeId(val: unknown): TireTypeId | null {
  if (typeof val === 'string' && (TIRE_TYPES as readonly string[]).includes(val)) {
    return val as TireTypeId;
  }
  return null;
}

export function normalizeRimSizeId(val: unknown): RimSizeId | null {
  if (typeof val === 'string' && (RIM_SIZES as readonly string[]).includes(val)) {
    return val as RimSizeId;
  }
  return null;
}

export function resolveRimMaterialSpec(
  selection: Pick<CarWheelSelection, 'rimColorPreset' | 'rimColorHex'>
): {
  colorHex: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
  envMapIntensity: number;
} {
  if (selection.rimColorPreset !== 'custom') {
    const preset = RIM_COLOR_SPECS[selection.rimColorPreset];
    if (preset) {
      return {
        colorHex: preset.colorHex,
        metalness: preset.metalness,
        roughness: preset.roughness,
        clearcoat: preset.clearcoat,
        envMapIntensity: preset.envMapIntensity,
      };
    }
  }
  return {
    colorHex: normalizePaintHex(selection.rimColorHex, 0xdbe2ea),
    metalness: 0.62,
    roughness: 0.17,
    clearcoat: 0.88,
    envMapIntensity: 1.58,
  };
}

export function getDefaultCarWheelSelection(car: CarPreset): CarWheelSelection {
  let style: WheelStyleId = 'sport';
  let tireType: TireTypeId = 'sport';
  let rimSize: RimSizeId = 'medium';
  let rimColorPreset: RimColorPresetId = 'silver';

  if (car.category === 'Luxury') {
    style =
      car.id === 'bellerive_lumiere'
        ? 'sport'
        : car.id === 'margrave_palladian' ||
            car.id === 'eisenhart_archon' ||
            car.id === 'eisenhart_colossus'
          ? 'luxury'
          : 'mesh';
    tireType = 'street';
    rimSize = car.id.includes('colossus') || car.id.includes('bastion') || car.id.includes('savile')
      ? 'large'
      : 'medium';
  } else if (car.category === 'Hypercar') {
    style =
      car.id === 'veltari_solen' ||
      car.id === 'nordmark_skagen' ||
      car.id === 'bellerive_couronne' ||
      car.id === 'morven_stratum' ||
      car.id === 'caldera_mojave'
        ? 'race'
        : 'five_spoke';
    tireType = 'race';
    rimSize = 'large';
  } else if (car.category === 'JDM') {
    if (car.id === 'asagiri_hakone_lt' || car.id === 'asagiri_hayate_drift') {
      style = 'deep_dish';
      tireType = 'drift';
    } else if (
      car.id === 'hoshino_arashi_b4' ||
      car.id === 'tatsumi_rekka_rs' ||
      car.id === 'hoshino_kurokaze_4w'
    ) {
      style = 'multi_spoke';
      tireType = 'sport';
    } else {
      style = 'jdm';
      tireType = 'sport';
    }
  }

  if (GOLD_RALLY_JDM_IDS.has(car.id)) {
    rimColorPreset = 'gold';
  } else if (DARK_GUNMETAL_CAR_IDS.has(car.id)) {
    rimColorPreset = 'gunmetal';
  }

  return {
    style,
    rimColorPreset,
    rimColorHex: RIM_COLOR_SPECS[rimColorPreset].colorHex,
    tireType,
    rimSize,
  };
}

export function wheelSelectionsEqual(a: CarWheelSelection, b: CarWheelSelection): boolean {
  return (
    a.style === b.style &&
    a.rimColorPreset === b.rimColorPreset &&
    normalizePaintHex(a.rimColorHex) === normalizePaintHex(b.rimColorHex) &&
    a.tireType === b.tireType &&
    a.rimSize === b.rimSize
  );
}

export function formatWheelSelectionSummary(selection: CarWheelSelection): string {
  const styleLabel = WHEEL_STYLE_SPECS[selection.style].shortLabel;
  const colorLabel =
    selection.rimColorPreset === 'custom'
      ? paintHexToCss(selection.rimColorHex).toUpperCase()
      : RIM_COLOR_SPECS[selection.rimColorPreset].label;
  const tireLabel = TIRE_TYPE_SPECS[selection.tireType].shortLabel;
  const sizeLabel = RIM_SIZE_SPECS[selection.rimSize].inchLabel;
  return `${styleLabel} · ${colorLabel} · ${tireLabel} · ${sizeLabel}`;
}

export function loadAllCarWheelSelections(
  storageOverride?: Pick<Storage, 'getItem'> | null
): Partial<Record<CarId, CarWheelSelection>> {
  const storage = getSafeStorage(storageOverride);
  if (!storage) return {};
  try {
    const raw = storage.getItem(CAR_WHEEL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Partial<Record<CarId, CarWheelSelection>> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const style = normalizeWheelStyleId(obj.style);
      const rimColorPreset = normalizeRimColorPresetId(obj.rimColorPreset);
      const tireType = normalizeTireTypeId(obj.tireType);
      const rimSize = normalizeRimSizeId(obj.rimSize);
      if (!style || !rimColorPreset || !tireType || !rimSize) continue;
      const rimColorHex =
        rimColorPreset === 'custom'
          ? normalizePaintHex(obj.rimColorHex, 0xdbe2ea)
          : RIM_COLOR_SPECS[rimColorPreset].colorHex;
      result[key as CarId] = {
        style,
        rimColorPreset,
        rimColorHex,
        tireType,
        rimSize,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function loadCarWheelSelection(
  car: CarPreset,
  storageOverride?: Pick<Storage, 'getItem'> | null
): CarWheelSelection {
  const saved = loadAllCarWheelSelections(storageOverride)[car.id];
  if (saved) return {...saved};
  return getDefaultCarWheelSelection(car);
}

export function saveCarWheelSelection(
  car: CarPreset,
  selection: CarWheelSelection,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): CarWheelSelection {
  const defaults = getDefaultCarWheelSelection(car);
  const style = normalizeWheelStyleId(selection.style) ?? defaults.style;
  const rimColorPreset =
    normalizeRimColorPresetId(selection.rimColorPreset) ?? defaults.rimColorPreset;
  const rimColorHex =
    rimColorPreset === 'custom'
      ? normalizePaintHex(selection.rimColorHex, defaults.rimColorHex)
      : RIM_COLOR_SPECS[rimColorPreset].colorHex;
  const tireType = normalizeTireTypeId(selection.tireType) ?? defaults.tireType;
  const rimSize = normalizeRimSizeId(selection.rimSize) ?? defaults.rimSize;

  const normalized: CarWheelSelection = {
    style,
    rimColorPreset,
    rimColorHex,
    tireType,
    rimSize,
  };

  const storage =
    storageOverride !== undefined
      ? storageOverride
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage ?? null;
            } catch {
              return null;
            }
          })()
        : null;
  if (storage) {
    try {
      const all = loadAllCarWheelSelections(storage);
      all[car.id] = normalized;
      storage.setItem(CAR_WHEEL_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota or sandbox failures
    }
  }
  return normalized;
}



