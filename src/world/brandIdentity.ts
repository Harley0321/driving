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
    origin: 'Turin Atelier',
    tagline: 'Mechanical Horology & Sculpted Carbon',
    emblemKind: 'trident_prism',
    primaryHex: '#f59e0b',
    accentHex: '#ef4444',
    emblemInnerSvg:
      '<polygon points="16,3 27,9 24,25 16,29 8,25 5,9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16,6 L16,25 M10,11 L16,17 L22,11 M12,21 L16,25 L20,21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  nordmark: {
    id: 'nordmark',
    name: 'Nordmark Dynamics',
    shortName: 'Nordmark',
    origin: 'Gothenburg',
    tagline: 'High-Speed Aero & Featherweight Carbon',
    emblemKind: 'orbital_ring',
    primaryHex: '#38bdf8',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="24 6"/><polygon points="16,5 18.6,13.4 27,16 18.6,18.6 16,27 13.4,18.6 5,16 13.4,13.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  alsatia: {
    id: 'alsatia',
    name: 'Alsatia Motors',
    shortName: 'Alsatia',
    origin: 'Strasbourg',
    tagline: 'Artisanal Grand Touring & Sculpted Velocity',
    emblemKind: 'arc_crest',
    primaryHex: '#d4a373',
    accentHex: '#60a5fa',
    emblemInnerSvg:
      '<path d="M7,24 C7,12 11,6 16,6 C21,6 25,12 25,24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11,24 C11,15 13.2,11 16,11 C18.8,11 21,15 21,24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="16" y1="6" x2="16" y2="26" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="24" r="2.1" fill="currentColor"/>',
  },
  ferroviere: {
    id: 'ferroviere',
    name: 'Ferroviere Squadra',
    shortName: 'Ferroviere',
    origin: 'Bologna',
    tagline: 'Angular Stealth Aero & High-Rev Fury',
    emblemKind: 'hex_bolt',
    primaryHex: '#84cc16',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<polygon points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="18,7 11,16 17,16 14,25 21,15 15,15" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  kesslerwerk: {
    id: 'kesslerwerk',
    name: 'Kesslerwerk',
    shortName: 'Kesslerwerk',
    origin: 'Swabia',
    tagline: 'Precision Flat-Plane & Boxer Track Dynamics',
    emblemKind: 'crest_bar',
    primaryHex: '#22c55e',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<path d="M6,6 H26 V18 C26,23.5 16,28.5 16,28.5 C16,28.5 6,23.5 6,18 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><line x1="7" y1="15" x2="25" y2="15" stroke="currentColor" stroke-width="1.7"/><path d="M16,6 V27 M10,10 H14 V13 H10 Z M18,18 H22 V21 H18 Z" stroke="currentColor" stroke-width="1.4" fill="currentColor" fill-opacity="0.28"/>',
  },
  britannia: {
    id: 'britannia',
    name: 'Britannia Works',
    shortName: 'Britannia',
    origin: 'Oxfordshire',
    tagline: 'Ground-Effect Carbon & Active Downforce',
    emblemKind: 'twin_wing',
    primaryHex: '#10b981',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<path d="M3,12 L13,15 L16,9 L19,15 L29,12 L25,20 L16,18 L7,20 Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,18 20,23 16,27 12,23" fill="currentColor"/>',
  },
  aureon: {
    id: 'aureon',
    name: 'Aureon Coachworks',
    shortName: 'Aureon',
    origin: 'Sussex',
    tagline: 'Whisper-Quiet Architectural Coachbuilding',
    emblemKind: 'monolith_crest',
    primaryHex: '#e2e8f0',
    accentHex: '#38bdf8',
    emblemInnerSvg:
      '<rect x="6" y="5" width="20" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11,9 V23 M16,7 V25 M21,9 V23" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><polygon points="16,12 19.5,16 16,20 12.5,16" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.2"/>',
  },
  eisenhart: {
    id: 'eisenhart',
    name: 'Eisenhart Motors',
    shortName: 'Eisenhart',
    origin: 'Munich',
    tagline: 'Forged Twin-Turbo Grand Touring & V8 Thunder',
    emblemKind: 'split_chevron',
    primaryHex: '#60a5fa',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<polygon points="10,4 22,4 28,10 28,22 22,28 10,28 4,22 4,10" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9,11 L15,16 L9,21 M23,11 L17,16 L23,21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  kurogane: {
    id: 'kurogane',
    name: 'Kurogane Works',
    shortName: 'Kurogane',
    origin: 'Tokyo',
    tagline: 'High-RPM Acoustic Precision & Composite Craft',
    emblemKind: 'katana_tri',
    primaryHex: '#38bdf8',
    accentHex: '#e2e8f0',
    emblemInnerSvg:
      '<circle cx="16" cy="16" r="11.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16,5.5 C19,11 19,14 16,16 C10,16 8,19 6.5,22 M25.5,22 C20,21 17.5,19 16,16 C19,12 22.5,11 26,11.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/>',
  },
  caldera: {
    id: 'caldera',
    name: 'Caldera Motors',
    shortName: 'Caldera',
    origin: 'Detroit & Austin',
    tagline: 'Twin-Turbo Velocity & Flat-Plane Track Muscle',
    emblemKind: 'caldera_delta',
    primaryHex: '#ef4444',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<polygon points="16,4 28,25 16,20 4,25" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="10,21 16,11 22,21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
};

export const CAR_BRAND_MAP: Record<CarId, BrandId> = {
  alsatia_lumiere: 'alsatia',
  veltari_canto: 'veltari',
  nordmark_fenris: 'nordmark',
  alsatia_souverain: 'alsatia',
  ferroviere_etna: 'ferroviere',
  britannia_aether: 'britannia',
  nordmark_kronos: 'nordmark',
  veltari_solaris: 'veltari',
  britannia_vortex: 'britannia',
  kessler_apex9: 'kesslerwerk',
  caldera_taipan: 'caldera',
  veltari_ardente: 'veltari',
  britannia_albion: 'britannia',
  kessler_renn6: 'kesslerwerk',
  kessler_falke: 'kesslerwerk',
  kurogane_raijin: 'kurogane',
  ferroviere_lampo: 'ferroviere',
  caldera_canyon: 'caldera',
  caldera_riptide: 'caldera',
  eisenhart_sturm: 'eisenhart',
  veltari_scatto: 'veltari',
  aureon_sovereign: 'aureon',
  aureon_nocturne: 'aureon',
  aureon_bastion: 'aureon',
  eisenhart_archon: 'eisenhart',
  eisenhart_colossus: 'eisenhart',
  aureon_regent: 'aureon',
  aureon_citadel: 'aureon',
  aureon_consort: 'aureon',
  britannia_halberd: 'britannia',
  veltari_serena: 'veltari',
  kessler_kontinent: 'kesslerwerk',
  eisenhart_greif: 'eisenhart',
  kurogane_akira: 'kurogane',
};

export function getBrandIdentity(brandId: BrandId): BrandIdentity {
  return BRAND_IDENTITIES[brandId];
}

export function getBrandForCar(carId: CarId): BrandIdentity {
  return BRAND_IDENTITIES[CAR_BRAND_MAP[carId] ?? 'alsatia'];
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
