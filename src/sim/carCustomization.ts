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
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Partial<Record<CarId, CarPaintSelection>> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const obj = entry as Record<string, unknown>;
      const finish = normalizeCarPaintFinish(obj.finish);
      if (finish === null) continue;
      if (obj.colorHex === undefined || obj.colorHex === null) continue;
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

export type ShowroomBackgroundId =
  | 'modern_garage'
  | 'luxury_garage'
  | 'dark_garage'
  | 'neon_garage'
  | 'night_city_garage'
  | 'sunset_garage'
  | 'racing_garage'
  | 'industrial_garage'
  | 'beach_garage'
  | 'mountain_garage'
  | 'snow_garage'
  | 'desert_garage'
  | 'forest_garage'
  | 'rain_garage'
  | 'studio_background'
  | 'custom_background';

export type ShowroomBackgroundScope = 'garage' | 'car';

export type ShowroomFloorKind =
  | 'obsidian'
  | 'concrete'
  | 'marble'
  | 'wet_resin'
  | 'paddock_asphalt'
  | 'industrial_slab'
  | 'coastal_deck'
  | 'snow_stone'
  | 'forest_slate';

export type ShowroomEnvironmentKind =
  | 'cyclorama'
  | 'architectural_bay'
  | 'racing_paddock'
  | 'industrial_loft'
  | 'open_terrace';

export type ShowroomOutdoorSceneryKind =
  | 'none'
  | 'city_skyline'
  | 'sunset_ridge'
  | 'beach_ocean'
  | 'mountain_peaks'
  | 'snow_alpine'
  | 'desert_mesa'
  | 'forest_pines'
  | 'rain_courtyard';

export type ShowroomWeatherParticleKind = 'none' | 'rain' | 'snow';

export interface CarShowroomBackgroundSelection {
  id: ShowroomBackgroundId;
  customHex: number;
}

export interface ShowroomBackgroundStorageState {
  scope: ShowroomBackgroundScope;
  global: CarShowroomBackgroundSelection;
  perCar: Partial<Record<CarId, CarShowroomBackgroundSelection>>;
}

export interface ShowroomBackgroundSpec {
  id: ShowroomBackgroundId;
  label: string;
  shortLabel: string;
  description: string;
  environmentKind: ShowroomEnvironmentKind;
  floorKind: ShowroomFloorKind;
  outdoorScenery: ShowroomOutdoorSceneryKind;
  particles: ShowroomWeatherParticleKind;
  sceneBgHex: number;
  skyTopHex: number;
  skyHorizonHex: number;
  groundHex: number;
  fogColorHex: number;
  fogDensity: number;
  floorColorHex: number;
  floorRoughness: number;
  floorMetalness: number;
  floorEnvIntensity: number;
  wallColorHex: number;
  trimColorHex: number;
  accentGlowHex: number;
  secondaryGlowHex: number;
  plinthBaseHex: number;
  plinthDeckHex: number;
  keyLightHex: number;
  keyIntensity: number;
  rimLeftHex: number;
  rimLeftIntensity: number;
  rimRightHex: number;
  rimRightIntensity: number;
  fillHex: number;
  fillIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  spotMultiplier: number;
  beamOpacityMultiplier: number;
  nightFactor: number;
  isBrightExterior: boolean;
  sunDirection: [number, number, number];
}

export const SHOWROOM_BACKGROUNDS: readonly ShowroomBackgroundId[] = [
  'modern_garage',
  'luxury_garage',
  'dark_garage',
  'neon_garage',
  'night_city_garage',
  'sunset_garage',
  'racing_garage',
  'industrial_garage',
  'beach_garage',
  'mountain_garage',
  'snow_garage',
  'desert_garage',
  'forest_garage',
  'rain_garage',
  'studio_background',
  'custom_background',
];

export const DEFAULT_SHOWROOM_BACKGROUND_ID: ShowroomBackgroundId = 'studio_background';
export const DEFAULT_CUSTOM_SHOWROOM_BG_HEX = 0x1e3a5f;
export const SHOWROOM_BG_STORAGE_KEY = 'clutchcraft_xr_showroom_bg_v1';

export const SHOWROOM_BACKGROUND_SPECS: Record<ShowroomBackgroundId, ShowroomBackgroundSpec> = {
  modern_garage: {
    id: 'modern_garage',
    label: 'Modern garage',
    shortLabel: 'Modern',
    description: 'Minimalist concrete gallery with linear skylight bays',
    environmentKind: 'architectural_bay',
    floorKind: 'concrete',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x1e2530,
    skyTopHex: 0x334155,
    skyHorizonHex: 0x64748b,
    groundHex: 0x1e293b,
    fogColorHex: 0x263140,
    fogDensity: 0.011,
    floorColorHex: 0x475569,
    floorRoughness: 0.34,
    floorMetalness: 0.24,
    floorEnvIntensity: 0.88,
    wallColorHex: 0x334155,
    trimColorHex: 0x94a3b8,
    accentGlowHex: 0xe2e8f0,
    secondaryGlowHex: 0xbae6fd,
    plinthBaseHex: 0x1e293b,
    plinthDeckHex: 0x334155,
    keyLightHex: 0xf8fafc,
    keyIntensity: 2.25,
    rimLeftHex: 0xf1f5f9,
    rimLeftIntensity: 6.4,
    rimRightHex: 0x93c5fd,
    rimRightIntensity: 5.2,
    fillHex: 0xf8fafc,
    fillIntensity: 4.2,
    hemiSkyHex: 0xe2e8f0,
    hemiGroundHex: 0x334155,
    hemiIntensity: 0.65,
    spotMultiplier: 0.92,
    beamOpacityMultiplier: 0.65,
    nightFactor: 0.22,
    isBrightExterior: false,
    sunDirection: [0.35, 0.85, 0.42],
  },
  luxury_garage: {
    id: 'luxury_garage',
    label: 'Luxury garage',
    shortLabel: 'Luxury',
    description: 'Marble gallery with champagne brass columns & warm cove glow',
    environmentKind: 'architectural_bay',
    floorKind: 'marble',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x1a1411,
    skyTopHex: 0x362a21,
    skyHorizonHex: 0x5c4534,
    groundHex: 0x181310,
    fogColorHex: 0x211914,
    fogDensity: 0.012,
    floorColorHex: 0x2a2320,
    floorRoughness: 0.22,
    floorMetalness: 0.32,
    floorEnvIntensity: 1.05,
    wallColorHex: 0x2c221d,
    trimColorHex: 0xd4a459,
    accentGlowHex: 0xfde68a,
    secondaryGlowHex: 0xf59e0b,
    plinthBaseHex: 0x1c1714,
    plinthDeckHex: 0x29211d,
    keyLightHex: 0xfff3db,
    keyIntensity: 2.15,
    rimLeftHex: 0xfde68a,
    rimLeftIntensity: 6.6,
    rimRightHex: 0xfdba74,
    rimRightIntensity: 5.0,
    fillHex: 0xfef3c7,
    fillIntensity: 3.8,
    hemiSkyHex: 0xfde68a,
    hemiGroundHex: 0x2b211a,
    hemiIntensity: 0.55,
    spotMultiplier: 1.02,
    beamOpacityMultiplier: 0.88,
    nightFactor: 0.35,
    isBrightExterior: false,
    sunDirection: [-0.3, 0.82, 0.48],
  },
  dark_garage: {
    id: 'dark_garage',
    label: 'Dark garage',
    shortLabel: 'Dark',
    description: 'Stealth matte-obsidian vault with crisp contour lighting',
    environmentKind: 'architectural_bay',
    floorKind: 'obsidian',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x05070c,
    skyTopHex: 0x0a0f18,
    skyHorizonHex: 0x131b2b,
    groundHex: 0x04060a,
    fogColorHex: 0x060910,
    fogDensity: 0.017,
    floorColorHex: 0x0d121c,
    floorRoughness: 0.42,
    floorMetalness: 0.3,
    floorEnvIntensity: 0.55,
    wallColorHex: 0x0b1019,
    trimColorHex: 0x334155,
    accentGlowHex: 0x94a3b8,
    secondaryGlowHex: 0x475569,
    plinthBaseHex: 0x080b12,
    plinthDeckHex: 0x111827,
    keyLightHex: 0xe2e8f0,
    keyIntensity: 1.9,
    rimLeftHex: 0xcbd5e1,
    rimLeftIntensity: 7.4,
    rimRightHex: 0x64748b,
    rimRightIntensity: 5.8,
    fillHex: 0x94a3b8,
    fillIntensity: 2.3,
    hemiSkyHex: 0x334155,
    hemiGroundHex: 0x05070c,
    hemiIntensity: 0.28,
    spotMultiplier: 1.25,
    beamOpacityMultiplier: 1.15,
    nightFactor: 0.85,
    isBrightExterior: false,
    sunDirection: [0.22, 0.9, -0.36],
  },
  neon_garage: {
    id: 'neon_garage',
    label: 'Neon garage',
    shortLabel: 'Neon',
    description: 'Glossy dark resin floor with twin electric cyan & magenta tubes',
    environmentKind: 'architectural_bay',
    floorKind: 'wet_resin',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x070616,
    skyTopHex: 0x100b2c,
    skyHorizonHex: 0x1b1144,
    groundHex: 0x060412,
    fogColorHex: 0x0b0820,
    fogDensity: 0.015,
    floorColorHex: 0x0e1022,
    floorRoughness: 0.14,
    floorMetalness: 0.55,
    floorEnvIntensity: 1.35,
    wallColorHex: 0x121028,
    trimColorHex: 0x22d3ee,
    accentGlowHex: 0x22d3ee,
    secondaryGlowHex: 0xe879f9,
    plinthBaseHex: 0x0b0d1e,
    plinthDeckHex: 0x161936,
    keyLightHex: 0xe0f2fe,
    keyIntensity: 1.75,
    rimLeftHex: 0x22d3ee,
    rimLeftIntensity: 9.2,
    rimRightHex: 0xe879f9,
    rimRightIntensity: 8.6,
    fillHex: 0xa5f3fc,
    fillIntensity: 3.1,
    hemiSkyHex: 0x38bdf8,
    hemiGroundHex: 0x3b0764,
    hemiIntensity: 0.55,
    spotMultiplier: 0.95,
    beamOpacityMultiplier: 1.05,
    nightFactor: 0.92,
    isBrightExterior: false,
    sunDirection: [-0.45, 0.72, 0.52],
  },
  night_city_garage: {
    id: 'night_city_garage',
    label: 'Night city garage',
    shortLabel: 'Night City',
    description: 'Penthouse glass terrace overlooking a lit urban skyline',
    environmentKind: 'open_terrace',
    floorKind: 'concrete',
    outdoorScenery: 'city_skyline',
    particles: 'none',
    sceneBgHex: 0x081124,
    skyTopHex: 0x050a18,
    skyHorizonHex: 0x1b2f58,
    groundHex: 0x090d16,
    fogColorHex: 0x101c36,
    fogDensity: 0.013,
    floorColorHex: 0x1a2234,
    floorRoughness: 0.34,
    floorMetalness: 0.32,
    floorEnvIntensity: 0.95,
    wallColorHex: 0x162033,
    trimColorHex: 0x64748b,
    accentGlowHex: 0x60a5fa,
    secondaryGlowHex: 0xf59e0b,
    plinthBaseHex: 0x0e1525,
    plinthDeckHex: 0x1a243a,
    keyLightHex: 0xdbeafe,
    keyIntensity: 1.85,
    rimLeftHex: 0x60a5fa,
    rimLeftIntensity: 7.4,
    rimRightHex: 0xf59e0b,
    rimRightIntensity: 6.2,
    fillHex: 0xbfdbfe,
    fillIntensity: 3.0,
    hemiSkyHex: 0x3b82f6,
    hemiGroundHex: 0x111827,
    hemiIntensity: 0.58,
    spotMultiplier: 1.08,
    beamOpacityMultiplier: 1.0,
    nightFactor: 0.95,
    isBrightExterior: false,
    sunDirection: [-0.36, 0.48, -0.8],
  },
  sunset_garage: {
    id: 'sunset_garage',
    label: 'Sunset garage',
    shortLabel: 'Sunset',
    description: 'Open coastal overlook drenched in golden-hour amber light',
    environmentKind: 'open_terrace',
    floorKind: 'coastal_deck',
    outdoorScenery: 'sunset_ridge',
    particles: 'none',
    sceneBgHex: 0x452130,
    skyTopHex: 0x1d3461,
    skyHorizonHex: 0xf58b4c,
    groundHex: 0x2f2533,
    fogColorHex: 0xc26c52,
    fogDensity: 0.011,
    floorColorHex: 0x423338,
    floorRoughness: 0.4,
    floorMetalness: 0.22,
    floorEnvIntensity: 0.96,
    wallColorHex: 0x3b2a32,
    trimColorHex: 0xf59e0b,
    accentGlowHex: 0xfb923c,
    secondaryGlowHex: 0xf472b6,
    plinthBaseHex: 0x261d24,
    plinthDeckHex: 0x382830,
    keyLightHex: 0xffc68a,
    keyIntensity: 2.35,
    rimLeftHex: 0xfdba74,
    rimLeftIntensity: 7.8,
    rimRightHex: 0xf472b6,
    rimRightIntensity: 5.4,
    fillHex: 0xfed7aa,
    fillIntensity: 3.8,
    hemiSkyHex: 0xf59e6c,
    hemiGroundHex: 0x33202e,
    hemiIntensity: 0.72,
    spotMultiplier: 0.85,
    beamOpacityMultiplier: 0.62,
    nightFactor: 0.24,
    isBrightExterior: true,
    sunDirection: [-0.32, 0.18, -0.92],
  },
  racing_garage: {
    id: 'racing_garage',
    label: 'Racing garage',
    shortLabel: 'Racing',
    description: 'Motorsport paddock pit bay with checkered curbing & floodlights',
    environmentKind: 'racing_paddock',
    floorKind: 'paddock_asphalt',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x18202c,
    skyTopHex: 0x243247,
    skyHorizonHex: 0x475569,
    groundHex: 0x161b24,
    fogColorHex: 0x1e293b,
    fogDensity: 0.011,
    floorColorHex: 0x272e3a,
    floorRoughness: 0.56,
    floorMetalness: 0.14,
    floorEnvIntensity: 0.76,
    wallColorHex: 0x252d3b,
    trimColorHex: 0xef4444,
    accentGlowHex: 0xef4444,
    secondaryGlowHex: 0xf8fafc,
    plinthBaseHex: 0x151a24,
    plinthDeckHex: 0x242c3b,
    keyLightHex: 0xf8fafc,
    keyIntensity: 2.4,
    rimLeftHex: 0xffffff,
    rimLeftIntensity: 6.8,
    rimRightHex: 0xf87171,
    rimRightIntensity: 5.4,
    fillHex: 0xe2e8f0,
    fillIntensity: 4.4,
    hemiSkyHex: 0xe2e8f0,
    hemiGroundHex: 0x1e293b,
    hemiIntensity: 0.68,
    spotMultiplier: 0.95,
    beamOpacityMultiplier: 0.7,
    nightFactor: 0.15,
    isBrightExterior: false,
    sunDirection: [0.42, 0.84, 0.35],
  },
  industrial_garage: {
    id: 'industrial_garage',
    label: 'Industrial garage',
    shortLabel: 'Industrial',
    description: 'Steel-truss warehouse loft with warm pendant lamps & raw concrete',
    environmentKind: 'industrial_loft',
    floorKind: 'industrial_slab',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x191716,
    skyTopHex: 0x26211d,
    skyHorizonHex: 0x423830,
    groundHex: 0x141210,
    fogColorHex: 0x211d19,
    fogDensity: 0.013,
    floorColorHex: 0x383430,
    floorRoughness: 0.64,
    floorMetalness: 0.12,
    floorEnvIntensity: 0.62,
    wallColorHex: 0x2b2521,
    trimColorHex: 0x78716c,
    accentGlowHex: 0xfbbf24,
    secondaryGlowHex: 0xf97316,
    plinthBaseHex: 0x1c1917,
    plinthDeckHex: 0x292524,
    keyLightHex: 0xfef3c7,
    keyIntensity: 2.1,
    rimLeftHex: 0xfbbf24,
    rimLeftIntensity: 6.4,
    rimRightHex: 0x94a3b8,
    rimRightIntensity: 4.8,
    fillHex: 0xfde68a,
    fillIntensity: 3.4,
    hemiSkyHex: 0xd6d3d1,
    hemiGroundHex: 0x292524,
    hemiIntensity: 0.56,
    spotMultiplier: 1.05,
    beamOpacityMultiplier: 0.92,
    nightFactor: 0.42,
    isBrightExterior: false,
    sunDirection: [0.48, 0.78, 0.38],
  },
  beach_garage: {
    id: 'beach_garage',
    label: 'Beach garage',
    shortLabel: 'Beach',
    description: 'Sunlit oceanfront pavilion with turquoise waves & sandy shoreline',
    environmentKind: 'open_terrace',
    floorKind: 'coastal_deck',
    outdoorScenery: 'beach_ocean',
    particles: 'none',
    sceneBgHex: 0x7bc9e3,
    skyTopHex: 0x1d70ad,
    skyHorizonHex: 0xc2eaf4,
    groundHex: 0x155e72,
    fogColorHex: 0xb7e4ee,
    fogDensity: 0.0085,
    floorColorHex: 0xc9b491,
    floorRoughness: 0.48,
    floorMetalness: 0.08,
    floorEnvIntensity: 0.85,
    wallColorHex: 0xd6c7ae,
    trimColorHex: 0x38bdf8,
    accentGlowHex: 0x7dd3fc,
    secondaryGlowHex: 0xfef08a,
    plinthBaseHex: 0x263242,
    plinthDeckHex: 0x334155,
    keyLightHex: 0xfff8e6,
    keyIntensity: 2.55,
    rimLeftHex: 0xe0f2fe,
    rimLeftIntensity: 5.5,
    rimRightHex: 0xfef08a,
    rimRightIntensity: 5.2,
    fillHex: 0xbae6fd,
    fillIntensity: 4.8,
    hemiSkyHex: 0xb6e6f5,
    hemiGroundHex: 0xb89f78,
    hemiIntensity: 0.95,
    spotMultiplier: 0.52,
    beamOpacityMultiplier: 0.25,
    nightFactor: 0.0,
    isBrightExterior: true,
    sunDirection: [0.58, 0.56, -0.59],
  },
  mountain_garage: {
    id: 'mountain_garage',
    label: 'Mountain garage',
    shortLabel: 'Mountain',
    description: 'High-altitude alpine overlook framed by granite ridges & sky',
    environmentKind: 'open_terrace',
    floorKind: 'snow_stone',
    outdoorScenery: 'mountain_peaks',
    particles: 'none',
    sceneBgHex: 0x7caad1,
    skyTopHex: 0x1e4f8a,
    skyHorizonHex: 0xb7d1e5,
    groundHex: 0x4c5258,
    fogColorHex: 0xaec6da,
    fogDensity: 0.009,
    floorColorHex: 0x525861,
    floorRoughness: 0.52,
    floorMetalness: 0.14,
    floorEnvIntensity: 0.8,
    wallColorHex: 0x3f4752,
    trimColorHex: 0x94a3b8,
    accentGlowHex: 0xbae6fd,
    secondaryGlowHex: 0xfef9c3,
    plinthBaseHex: 0x1e2530,
    plinthDeckHex: 0x2c3645,
    keyLightHex: 0xfff4de,
    keyIntensity: 2.5,
    rimLeftHex: 0xe0f2fe,
    rimLeftIntensity: 5.8,
    rimRightHex: 0xfef3c7,
    rimRightIntensity: 5.0,
    fillHex: 0xcbe2f5,
    fillIntensity: 4.6,
    hemiSkyHex: 0xa2c6e8,
    hemiGroundHex: 0x474e57,
    hemiIntensity: 0.9,
    spotMultiplier: 0.58,
    beamOpacityMultiplier: 0.3,
    nightFactor: 0.0,
    isBrightExterior: true,
    sunDirection: [0.48, 0.62, -0.62],
  },
  snow_garage: {
    id: 'snow_garage',
    label: 'Snow garage',
    shortLabel: 'Snow',
    description: 'Frosted winter chalet bay with gentle snowfall & glacial reflections',
    environmentKind: 'open_terrace',
    floorKind: 'snow_stone',
    outdoorScenery: 'snow_alpine',
    particles: 'snow',
    sceneBgHex: 0xa8c3dc,
    skyTopHex: 0x4876a8,
    skyHorizonHex: 0xd9e8f5,
    groundHex: 0xcbd8e6,
    fogColorHex: 0xcce0f0,
    fogDensity: 0.011,
    floorColorHex: 0xa9bacb,
    floorRoughness: 0.38,
    floorMetalness: 0.18,
    floorEnvIntensity: 0.95,
    wallColorHex: 0x64748b,
    trimColorHex: 0xe2e8f0,
    accentGlowHex: 0xe0f2fe,
    secondaryGlowHex: 0x93c5fd,
    plinthBaseHex: 0x1e293b,
    plinthDeckHex: 0x334155,
    keyLightHex: 0xf4f8ff,
    keyIntensity: 2.3,
    rimLeftHex: 0xe0f2fe,
    rimLeftIntensity: 6.0,
    rimRightHex: 0xbfdbfe,
    rimRightIntensity: 5.5,
    fillHex: 0xeff6ff,
    fillIntensity: 5.0,
    hemiSkyHex: 0xd2e7fa,
    hemiGroundHex: 0x9eb2c7,
    hemiIntensity: 1.0,
    spotMultiplier: 0.56,
    beamOpacityMultiplier: 0.35,
    nightFactor: 0.05,
    isBrightExterior: true,
    sunDirection: [0.36, 0.52, -0.78],
  },
  desert_garage: {
    id: 'desert_garage',
    label: 'Desert garage',
    shortLabel: 'Desert',
    description: 'Sun-baked sandstone terrace amid canyon mesas & warm dunes',
    environmentKind: 'open_terrace',
    floorKind: 'coastal_deck',
    outdoorScenery: 'desert_mesa',
    particles: 'none',
    sceneBgHex: 0xd9a875,
    skyTopHex: 0x226cb5,
    skyHorizonHex: 0xf4cfa3,
    groundHex: 0xa46d40,
    fogColorHex: 0xe2bc8d,
    fogDensity: 0.009,
    floorColorHex: 0xb88456,
    floorRoughness: 0.56,
    floorMetalness: 0.08,
    floorEnvIntensity: 0.82,
    wallColorHex: 0x8a5634,
    trimColorHex: 0xf59e0b,
    accentGlowHex: 0xfde68a,
    secondaryGlowHex: 0xfb923c,
    plinthBaseHex: 0x2b211a,
    plinthDeckHex: 0x3d2e23,
    keyLightHex: 0xffe8c2,
    keyIntensity: 2.65,
    rimLeftHex: 0xfde68a,
    rimLeftIntensity: 6.2,
    rimRightHex: 0xfdba74,
    rimRightIntensity: 5.4,
    fillHex: 0xffedd5,
    fillIntensity: 4.5,
    hemiSkyHex: 0x99d1ff,
    hemiGroundHex: 0xa46d40,
    hemiIntensity: 0.88,
    spotMultiplier: 0.5,
    beamOpacityMultiplier: 0.25,
    nightFactor: 0.0,
    isBrightExterior: true,
    sunDirection: [0.46, 0.64, -0.62],
  },
  forest_garage: {
    id: 'forest_garage',
    label: 'Forest garage',
    shortLabel: 'Forest',
    description: 'Timber-and-glass woodland pavilion ringed by pine silhouettes',
    environmentKind: 'open_terrace',
    floorKind: 'forest_slate',
    outdoorScenery: 'forest_pines',
    particles: 'none',
    sceneBgHex: 0x355046,
    skyTopHex: 0x1d4d4f,
    skyHorizonHex: 0x86a893,
    groundHex: 0x233827,
    fogColorHex: 0x5c7b6b,
    fogDensity: 0.012,
    floorColorHex: 0x33403a,
    floorRoughness: 0.5,
    floorMetalness: 0.14,
    floorEnvIntensity: 0.78,
    wallColorHex: 0x29362e,
    trimColorHex: 0x6ee7b7,
    accentGlowHex: 0xa7f3d0,
    secondaryGlowHex: 0xfef3c7,
    plinthBaseHex: 0x151e19,
    plinthDeckHex: 0x223029,
    keyLightHex: 0xecfdf5,
    keyIntensity: 2.15,
    rimLeftHex: 0x6ee7b7,
    rimLeftIntensity: 5.8,
    rimRightHex: 0xfef3c7,
    rimRightIntensity: 4.8,
    fillHex: 0xd1fae5,
    fillIntensity: 3.8,
    hemiSkyHex: 0x86efac,
    hemiGroundHex: 0x1e3322,
    hemiIntensity: 0.78,
    spotMultiplier: 0.72,
    beamOpacityMultiplier: 0.5,
    nightFactor: 0.14,
    isBrightExterior: false,
    sunDirection: [0.38, 0.68, -0.62],
  },
  rain_garage: {
    id: 'rain_garage',
    label: 'Rain garage',
    shortLabel: 'Rain',
    description: 'Storm-lit courtyard bay with glossy puddles & falling rain',
    environmentKind: 'open_terrace',
    floorKind: 'wet_resin',
    outdoorScenery: 'rain_courtyard',
    particles: 'rain',
    sceneBgHex: 0x141d2b,
    skyTopHex: 0x1a2639,
    skyHorizonHex: 0x3e526b,
    groundHex: 0x0f1724,
    fogColorHex: 0x243447,
    fogDensity: 0.016,
    floorColorHex: 0x17202e,
    floorRoughness: 0.12,
    floorMetalness: 0.58,
    floorEnvIntensity: 1.4,
    wallColorHex: 0x1e293b,
    trimColorHex: 0x38bdf8,
    accentGlowHex: 0x7dd3fc,
    secondaryGlowHex: 0x93c5fd,
    plinthBaseHex: 0x0d1420,
    plinthDeckHex: 0x192436,
    keyLightHex: 0xdbeafe,
    keyIntensity: 1.9,
    rimLeftHex: 0x7dd3fc,
    rimLeftIntensity: 7.4,
    rimRightHex: 0x60a5fa,
    rimRightIntensity: 6.2,
    fillHex: 0xbae6fd,
    fillIntensity: 3.4,
    hemiSkyHex: 0x64748b,
    hemiGroundHex: 0x0f172a,
    hemiIntensity: 0.58,
    spotMultiplier: 1.05,
    beamOpacityMultiplier: 1.1,
    nightFactor: 0.65,
    isBrightExterior: false,
    sunDirection: [-0.25, 0.75, -0.61],
  },
  studio_background: {
    id: 'studio_background',
    label: 'Studio background',
    shortLabel: 'Studio',
    description: 'Seamless obsidian cyclorama with softbox reflections',
    environmentKind: 'cyclorama',
    floorKind: 'obsidian',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x04060b,
    skyTopHex: 0x0b101b,
    skyHorizonHex: 0x111827,
    groundHex: 0x030408,
    fogColorHex: 0x05080f,
    fogDensity: 0.015,
    floorColorHex: 0x0c111b,
    floorRoughness: 0.58,
    floorMetalness: 0.22,
    floorEnvIntensity: 0.45,
    wallColorHex: 0x0a0e16,
    trimColorHex: 0x94a3b8,
    accentGlowHex: 0xe2e8f0,
    secondaryGlowHex: 0x93c5fd,
    plinthBaseHex: 0x0b1019,
    plinthDeckHex: 0x162033,
    keyLightHex: 0xf8fafc,
    keyIntensity: 2.1,
    rimLeftHex: 0xe2e8f0,
    rimLeftIntensity: 6.8,
    rimRightHex: 0x93c5fd,
    rimRightIntensity: 5.2,
    fillHex: 0xf1f5f9,
    fillIntensity: 3.4,
    hemiSkyHex: 0x1e293b,
    hemiGroundHex: 0x05070c,
    hemiIntensity: 0.35,
    spotMultiplier: 1.0,
    beamOpacityMultiplier: 1.0,
    nightFactor: 0.9,
    isBrightExterior: false,
    sunDirection: [0.3, 0.88, 0.36],
  },
  custom_background: {
    id: 'custom_background',
    label: 'Custom background',
    shortLabel: 'Custom',
    description: 'Custom-tinted cyclorama lighting & matched reflections',
    environmentKind: 'cyclorama',
    floorKind: 'obsidian',
    outdoorScenery: 'none',
    particles: 'none',
    sceneBgHex: 0x0f1d32,
    skyTopHex: 0x1e3a5f,
    skyHorizonHex: 0x2b507e,
    groundHex: 0x08101c,
    fogColorHex: 0x13243b,
    fogDensity: 0.014,
    floorColorHex: 0x142238,
    floorRoughness: 0.44,
    floorMetalness: 0.28,
    floorEnvIntensity: 0.78,
    wallColorHex: 0x1a304f,
    trimColorHex: 0x38bdf8,
    accentGlowHex: 0x38bdf8,
    secondaryGlowHex: 0xbae6fd,
    plinthBaseHex: 0x0c1422,
    plinthDeckHex: 0x18263d,
    keyLightHex: 0xf8fafc,
    keyIntensity: 2.15,
    rimLeftHex: 0x38bdf8,
    rimLeftIntensity: 7.4,
    rimRightHex: 0x93c5fd,
    rimRightIntensity: 5.6,
    fillHex: 0xe0f2fe,
    fillIntensity: 3.6,
    hemiSkyHex: 0x38bdf8,
    hemiGroundHex: 0x0b1322,
    hemiIntensity: 0.55,
    spotMultiplier: 1.0,
    beamOpacityMultiplier: 0.95,
    nightFactor: 0.65,
    isBrightExterior: false,
    sunDirection: [0.3, 0.88, 0.36],
  },
};

export function normalizeShowroomBackgroundId(val: unknown): ShowroomBackgroundId | null {
  if (typeof val === 'string' && (SHOWROOM_BACKGROUNDS as readonly string[]).includes(val)) {
    return val as ShowroomBackgroundId;
  }
  return null;
}

export function normalizeShowroomBackgroundScope(val: unknown): ShowroomBackgroundScope | null {
  if (val === 'garage' || val === 'car') return val;
  return null;
}

export function getDefaultShowroomBackgroundSelection(): CarShowroomBackgroundSelection {
  return {
    id: DEFAULT_SHOWROOM_BACKGROUND_ID,
    customHex: DEFAULT_CUSTOM_SHOWROOM_BG_HEX,
  };
}

export function showroomBackgroundsEqual(
  a: CarShowroomBackgroundSelection,
  b: CarShowroomBackgroundSelection
): boolean {
  return (
    a.id === b.id &&
    normalizePaintHex(a.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX) ===
      normalizePaintHex(b.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX)
  );
}

function scaleHexChannel(hex: number, factor: number, floorAdd = 0): number {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 0xff) * factor + floorAdd)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 0xff) * factor + floorAdd)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 0xff) * factor + floorAdd)));
  return (r << 16) | (g << 8) | b;
}

export function resolveShowroomBackgroundSpec(
  selection: CarShowroomBackgroundSelection | ShowroomBackgroundId
): ShowroomBackgroundSpec {
  const id = typeof selection === 'string' ? selection : selection.id;
  const base =
    SHOWROOM_BACKGROUND_SPECS[id] ?? SHOWROOM_BACKGROUND_SPECS[DEFAULT_SHOWROOM_BACKGROUND_ID];
  if (id !== 'custom_background') {
    return base;
  }
  const customHex =
    typeof selection === 'string'
      ? DEFAULT_CUSTOM_SHOWROOM_BG_HEX
      : normalizePaintHex(selection.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX);
  const hsl = paintHexToHsl(customHex);
  const brightFactor = hsl.l / 100;
  const accentHex = hslToPaintHex(hsl.h, Math.min(95, Math.max(45, hsl.s)), Math.min(72, Math.max(54, hsl.l + 14)));
  const secondaryHex = hslToPaintHex((hsl.h + 28) % 360, Math.min(90, Math.max(40, hsl.s)), 68);
  const wallHex = scaleHexChannel(customHex, 0.72, 6);
  const floorHex = scaleHexChannel(customHex, 0.45, 8);
  const fogHex = scaleHexChannel(customHex, 0.56, 6);
  const skyTopHex = scaleHexChannel(customHex, 0.65, 8);
  const skyHorizonHex = scaleHexChannel(customHex, 1.05, 14);
  return {
    ...base,
    sceneBgHex: fogHex,
    skyTopHex,
    skyHorizonHex,
    groundHex: scaleHexChannel(customHex, 0.25, 4),
    fogColorHex: fogHex,
    floorColorHex: floorHex,
    wallColorHex: wallHex,
    trimColorHex: accentHex,
    accentGlowHex: accentHex,
    secondaryGlowHex: secondaryHex,
    plinthBaseHex: scaleHexChannel(customHex, 0.28, 6),
    plinthDeckHex: scaleHexChannel(customHex, 0.42, 10),
    rimLeftHex: accentHex,
    rimRightHex: secondaryHex,
    hemiSkyHex: accentHex,
    hemiGroundHex: scaleHexChannel(customHex, 0.22, 4),
    nightFactor: Number(Math.max(0.15, Math.min(0.88, 0.9 - brightFactor * 0.7)).toFixed(2)),
    isBrightExterior: brightFactor > 0.62,
  };
}

export function formatShowroomBackgroundSummary(
  selection: CarShowroomBackgroundSelection
): string {
  const spec = SHOWROOM_BACKGROUND_SPECS[selection.id];
  if (selection.id === 'custom_background') {
    return `${spec.label} · ${paintHexToCss(selection.customHex).toUpperCase()}`;
  }
  return `${spec.label} · ${spec.description}`;
}

export function loadShowroomBackgroundState(
  storageOverride?: Pick<Storage, 'getItem'> | null
): ShowroomBackgroundStorageState {
  const fallback: ShowroomBackgroundStorageState = {
    scope: 'garage',
    global: getDefaultShowroomBackgroundSelection(),
    perCar: {},
  };
  const storage = getSafeStorage(storageOverride);
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(SHOWROOM_BG_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const scope = normalizeShowroomBackgroundScope(parsed.scope) ?? 'garage';
    const parseEntry = (entry: unknown): CarShowroomBackgroundSelection | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const id = normalizeShowroomBackgroundId(obj.id);
      if (!id) return null;
      return {
        id,
        customHex: normalizePaintHex(obj.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX),
      };
    };

    const global = parseEntry(parsed.global) ?? getDefaultShowroomBackgroundSelection();
    const perCar: Partial<Record<CarId, CarShowroomBackgroundSelection>> = {};
    if (parsed.perCar && typeof parsed.perCar === 'object') {
      for (const [key, val] of Object.entries(parsed.perCar as Record<string, unknown>)) {
        const item = parseEntry(val);
        if (item) perCar[key as CarId] = item;
      }
    }
    return {scope, global, perCar};
  } catch {
    return fallback;
  }
}

export function resolveShowroomBackgroundForCar(
  carId: CarId,
  state: ShowroomBackgroundStorageState
): CarShowroomBackgroundSelection {
  if (state.scope === 'car' && state.perCar[carId]) {
    return {...state.perCar[carId]!};
  }
  if (state.perCar[carId]) {
    return {...state.perCar[carId]!};
  }
  return {...state.global};
}

function writeShowroomBackgroundState(
  state: ShowroomBackgroundStorageState,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): void {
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
  if (!storage) return;
  try {
    storage.setItem(SHOWROOM_BG_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or sandbox failures
  }
}

export function saveShowroomBackgroundSelection(
  carId: CarId,
  selection: CarShowroomBackgroundSelection,
  scope: ShowroomBackgroundScope,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): ShowroomBackgroundStorageState {
  const normalized: CarShowroomBackgroundSelection = {
    id: normalizeShowroomBackgroundId(selection.id) ?? DEFAULT_SHOWROOM_BACKGROUND_ID,
    customHex: normalizePaintHex(selection.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX),
  };
  const current = loadShowroomBackgroundState(storageOverride);
  const next: ShowroomBackgroundStorageState = {
    scope,
    global: scope === 'garage' ? normalized : current.global,
    perCar: scope === 'garage' ? {} : {...current.perCar, [carId]: normalized},
  };
  writeShowroomBackgroundState(next, storageOverride);
  return next;
}

export function saveShowroomBackgroundScope(
  scope: ShowroomBackgroundScope,
  currentCarId: CarId,
  currentSelection: CarShowroomBackgroundSelection,
  storageOverride?: Pick<Storage, 'getItem' | 'setItem'> | null
): ShowroomBackgroundStorageState {
  const normalized: CarShowroomBackgroundSelection = {
    id: normalizeShowroomBackgroundId(currentSelection.id) ?? DEFAULT_SHOWROOM_BACKGROUND_ID,
    customHex: normalizePaintHex(currentSelection.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX),
  };
  const current = loadShowroomBackgroundState(storageOverride);
  const next: ShowroomBackgroundStorageState = {
    scope,
    global: scope === 'garage' ? normalized : current.global,
    perCar: scope === 'garage' ? {} : {...current.perCar, [currentCarId]: normalized},
  };
  writeShowroomBackgroundState(next, storageOverride);
  return next;
}




