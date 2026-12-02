import type {BrandEmblemKind, BrandId, CarId} from '../types';

export interface BrandIdentity {
  id: BrandId;
  name: string;
  shortName: string;
  origin: string;
  tagline: string;
  emblemKind: BrandEmblemKind;
  primaryHex: string;
  accentHex: string;
  /** Inner SVG paths/primitives rendered inside a 32x32 centered coordinate viewBox */
  emblemInnerSvg: string;
}

export const BRAND_IDENTITIES: Record<BrandId, BrandIdentity> = {
  veltari: {
    id: 'veltari',
    name: 'Veltari Atelier',
    shortName: 'Veltari',
    origin: 'Lombardy Studio',
    tagline: 'Mechanical Horology & Kinetic Sculpture',
    emblemKind: 'solen_crest',
    primaryHex: '#f59e0b',
    accentHex: '#ef4444',
    emblemInnerSvg:
      '<polygon points="16,3 27,9 24,25 16,29 8,25 5,9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10,12 L16,7 L22,12 L16,17 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10,20 L16,25 L22,20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  nordmark: {
    id: 'nordmark',
    name: 'Nordmark Dynamics',
    shortName: 'Nordmark',
    origin: 'Malmo Studio',
    tagline: 'Polar Aero & Featherweight Carbon',
    emblemKind: 'boreal_compass',
    primaryHex: '#38bdf8',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<circle cx="16" cy="16" r="11.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="22 5"/><polygon points="16,5 19,13 27,16 19,19 16,27 13,19 5,16 13,13" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  bellerive: {
    id: 'bellerive',
    name: 'Bellerive Coachworks',
    shortName: 'Bellerive',
    origin: 'Geneva House',
    tagline: 'Artisanal Grand Touring & Watchmaker Engineering',
    emblemKind: 'arch_spire',
    primaryHex: '#d4a373',
    accentHex: '#60a5fa',
    emblemInnerSvg:
      '<path d="M7,24 C7,12 11,6 16,6 C21,6 25,12 25,24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11,24 C11,15 13.2,11 16,11 C18.8,11 21,15 21,24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="16" y1="6" x2="16" y2="26" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="24" r="2.2" fill="currentColor"/>',
  },
  valcaro: {
    id: 'valcaro',
    name: 'Valcaro Engineering',
    shortName: 'Valcaro',
    origin: 'Bergamo Lab',
    tagline: 'Faceted Aero & High-Rev Precision',
    emblemKind: 'prism_bolt',
    primaryHex: '#84cc16',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<polygon points="16,3 27,16 16,29 5,16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="18,7 11,16 17,16 14,25 21,15 15,15" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  tauern: {
    id: 'tauern',
    name: 'Tauern Motorsport',
    shortName: 'Tauern',
    origin: 'Salzburg Works',
    tagline: 'Alpine Flat-Plane & Track Dynamics',
    emblemKind: 'tauern_chevron',
    primaryHex: '#22c55e',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<polygon points="16,3 27,9 24,23 16,29 8,23 5,9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9,14 L16,8 L23,14 M10,20 L16,14 L22,20" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="16" cy="23.5" r="1.8" fill="currentColor"/>',
  },
  morven: {
    id: 'morven',
    name: 'Morven Composite',
    shortName: 'Morven',
    origin: 'Bristol Studio',
    tagline: 'Ground-Effect Carbon & Active Downforce',
    emblemKind: 'morven_pinion',
    primaryHex: '#10b981',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<path d="M4,11 L13,15 L16,8 L19,15 L28,11 L24,20 L16,17 L8,20 Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,18 20,23 16,28 12,23" fill="currentColor"/>',
  },
  margrave: {
    id: 'margrave',
    name: 'Margrave Bespoke',
    shortName: 'Margrave',
    origin: 'Cotswolds House',
    tagline: 'Whisper-Quiet Architectural Coachbuilding',
    emblemKind: 'monolith_crest',
    primaryHex: '#e2e8f0',
    accentHex: '#38bdf8',
    emblemInnerSvg:
      '<polygon points="10,4 22,4 27,10 27,22 22,28 10,28 5,22 5,10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="9" y1="11" x2="23" y2="11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="9" y1="21" x2="23" y2="21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polygon points="16,9 21,16 16,23 11,16" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  eisenhart: {
    id: 'eisenhart',
    name: 'Eisenhart Werke',
    shortName: 'Eisenhart',
    origin: 'Frankfurt Works',
    tagline: 'Forged Twin-Turbo Grand Touring & V8 Precision',
    emblemKind: 'winged_octa',
    primaryHex: '#60a5fa',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<polygon points="10,4 22,4 28,10 28,22 22,28 10,28 4,22 4,10" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9,11 L15,16 L9,21 M23,11 L17,16 L23,21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  kurogane: {
    id: 'kurogane',
    name: 'Kurogane Giken',
    shortName: 'Kurogane',
    origin: 'Yokohama Lab',
    tagline: 'High-RPM Acoustic Precision & Composite Craft',
    emblemKind: 'kurogane_lattice',
    primaryHex: '#38bdf8',
    accentHex: '#e2e8f0',
    emblemInnerSvg:
      '<polygon points="16,4 27,10 27,22 16,28 5,22 5,10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9,21 L23,11 M11,11 L15,15 M17,17 L21,21" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/>',
  },
  caldera: {
    id: 'caldera',
    name: 'Caldera Racing',
    shortName: 'Caldera',
    origin: 'Sonora Lab',
    tagline: 'Twin-Turbo Velocity & Flat-Plane Track Muscle',
    emblemKind: 'caldera_delta',
    primaryHex: '#ef4444',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<polygon points="16,4 28,25 16,20 4,25" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="10,21 16,11 22,21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  asagiri: {
    id: 'asagiri',
    name: 'Asagiri Motors',
    shortName: 'Asagiri',
    origin: 'Nagoya Works',
    tagline: 'Featherweight Touge Balance & Drift Chassis Craft',
    emblemKind: 'asagiri_torii',
    primaryHex: '#ef4444',
    accentHex: '#f8fafc',
    emblemInnerSvg:
      '<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8,11 L24,11 M10,15.5 L22,15.5 M12.5,11 L12.5,24 M19.5,11 L19.5,24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>',
  },
  tatsumi: {
    id: 'tatsumi',
    name: 'Tatsumi Engineering',
    shortName: 'Tatsumi',
    origin: 'Osaka Foundry',
    tagline: 'Boosted Inline Precision & All-Tarmac Engineering',
    emblemKind: 'tatsumi_crest',
    primaryHex: '#14b8a6',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<polygon points="16,3 27,10 23,26 9,26 5,10" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,8 22,18 16,23 10,18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="16" cy="15.5" r="1.8" fill="currentColor"/>',
  },
  hoshino: {
    id: 'hoshino',
    name: 'Hoshino Craft',
    shortName: 'Hoshino',
    origin: 'Sapporo Rally Lab',
    tagline: 'All-Wheel Gravel & Alpine Boxer Telemetry',
    emblemKind: 'hoshino_star',
    primaryHex: '#38bdf8',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<rect x="5" y="7" width="22" height="18" rx="6" fill="none" stroke="currentColor" stroke-width="1.7"/><polygon points="16,9.5 18,14 22.5,16 18,18 16,22.5 14,18 9.5,16 14,14" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="22.5" cy="11.5" r="1.4" fill="currentColor"/>',
  },
  shiden: {
    id: 'shiden',
    name: 'Shiden Dynamics',
    shortName: 'Shiden',
    origin: 'Tokyo Bay Studio',
    tagline: 'High-RPM Rotary & Screaming Twin-Cam Sprint',
    emblemKind: 'shiden_bolt',
    primaryHex: '#facc15',
    accentHex: '#ef4444',
    emblemInnerSvg:
      '<polygon points="16,4 27,22 5,22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16,8 L12,17 L17,17 L15,26 L21,15 L15.5,15 Z" fill="currentColor"/>',
  },
};

export const CAR_BRAND_MAP: Record<CarId, BrandId> = {
  bellerive_lumiere: 'bellerive',
  veltari_solen: 'veltari',
  nordmark_skagen: 'nordmark',
  bellerive_couronne: 'bellerive',
  valcaro_breva: 'valcaro',
  morven_stratum: 'morven',
  nordmark_kalmar: 'nordmark',
  veltari_astrale: 'veltari',
  morven_cairn: 'morven',
  tauern_grat9: 'tauern',
  caldera_mojave: 'caldera',
  veltari_rubino: 'veltari',
  morven_severn: 'morven',
  tauern_karst6: 'tauern',
  tauern_kamm: 'tauern',
  kurogane_raijin: 'kurogane',
  valcaro_saetta: 'valcaro',
  caldera_redrock: 'caldera',
  caldera_riptide: 'caldera',
  eisenhart_sturm: 'eisenhart',
  veltari_svelto: 'veltari',
  margrave_palladian: 'margrave',
  margrave_nocturne: 'margrave',
  margrave_bastion: 'margrave',
  eisenhart_archon: 'eisenhart',
  eisenhart_colossus: 'eisenhart',
  margrave_belgravia: 'margrave',
  margrave_savile: 'margrave',
  margrave_henley: 'margrave',
  morven_cambria: 'morven',
  veltari_lario: 'veltari',
  tauern_brenner: 'tauern',
  eisenhart_greif: 'eisenhart',
  kurogane_akira: 'kurogane',
  asagiri_hakone_lt: 'asagiri',
  tatsumi_suisei_r: 'tatsumi',
  shiden_kaze_r2: 'shiden',
  asagiri_hayate_drift: 'asagiri',
  kurogane_raiju_awd: 'kurogane',
  hoshino_arashi_b4: 'hoshino',
  tatsumi_rekka_rs: 'tatsumi',
  shiden_hibiki_cs: 'shiden',
  hoshino_kurokaze_4w: 'hoshino',
  tatsumi_sora_m: 'tatsumi',
};

export function getBrandIdentity(brandId: BrandId): BrandIdentity {
  return BRAND_IDENTITIES[brandId];
}

export function getBrandForCar(carId: CarId): BrandIdentity {
  return BRAND_IDENTITIES[CAR_BRAND_MAP[carId] ?? 'bellerive'];
}

export function buildBrandLogoSvg(
  brandOrCarId: BrandId | CarId,
  options: {size?: number; color?: string; className?: string} = {}
): string {
  const brand =
    brandOrCarId in BRAND_IDENTITIES
      ? BRAND_IDENTITIES[brandOrCarId as BrandId]
      : getBrandForCar(brandOrCarId as CarId);
  const size = options.size ?? 20;
  const color = options.color ?? brand.primaryHex;
  const cls = options.className ? ` class="${options.className}"` : '';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" style="color:${color}" aria-hidden="true">${brand.emblemInnerSvg}</svg>`;
}
