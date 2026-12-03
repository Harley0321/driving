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
