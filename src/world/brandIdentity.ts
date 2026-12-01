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
    origin: 'Malmo Studio',
    tagline: 'High-Speed Aero & Featherweight Carbon',
    emblemKind: 'orbital_ring',
    primaryHex: '#38bdf8',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="24 6"/><polygon points="16,5 18.6,13.4 27,16 18.6,18.6 16,27 13.4,18.6 5,16 13.4,13.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  bellerive: {
    id: 'bellerive',
    name: 'Bellerive Motors',
    shortName: 'Bellerive',
    origin: 'Geneva House',
    tagline: 'Artisanal Grand Touring & Sculpted Velocity',
    emblemKind: 'arc_crest',
    primaryHex: '#d4a373',
    accentHex: '#60a5fa',
    emblemInnerSvg:
      '<path d="M7,24 C7,12 11,6 16,6 C21,6 25,12 25,24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11,24 C11,15 13.2,11 16,11 C18.8,11 21,15 21,24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="16" y1="6" x2="16" y2="26" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="24" r="2.1" fill="currentColor"/>',
  },
  zondria: {
    id: 'zondria',
    name: 'Zondria Corse',
    shortName: 'Zondria',
    origin: 'Como Lab',
    tagline: 'Angular Stealth Aero & High-Rev Fury',
    emblemKind: 'hex_bolt',
    primaryHex: '#84cc16',
    accentHex: '#f97316',
    emblemInnerSvg:
      '<polygon points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="18,7 11,16 17,16 14,25 21,15 15,15" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  halden: {
    id: 'halden',
    name: 'Halden Precision',
    shortName: 'Halden',
    origin: 'Salzburg Works',
    tagline: 'Precision Flat-Plane & Track Dynamics',
    emblemKind: 'crest_bar',
    primaryHex: '#22c55e',
    accentHex: '#f59e0b',
    emblemInnerSvg:
      '<polygon points="16,3 27,8 24,22 16,29 8,22 5,8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9,12 L16,7 L23,12 M10,18 L22,13 M10,22 L22,17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  hartwell: {
    id: 'hartwell',
    name: 'Hartwell Dynamics',
    shortName: 'Hartwell',
    origin: 'Bath Studio',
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
    origin: 'Wessex House',
    tagline: 'Whisper-Quiet Architectural Coachbuilding',
    emblemKind: 'monolith_crest',
    primaryHex: '#e2e8f0',
    accentHex: '#38bdf8',
    emblemInnerSvg:
      '<polygon points="10,4 22,4 27,10 27,22 22,28 10,28 5,22 5,10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="9" y1="11" x2="23" y2="11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="9" y1="21" x2="23" y2="21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polygon points="16,9 21,16 16,23 11,16" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  },
  eisenhart: {
    id: 'eisenhart',
    name: 'Eisenhart Motors',
    shortName: 'Eisenhart',
    origin: 'Frankfurt Works',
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
    origin: 'Yokohama Lab',
    tagline: 'High-RPM Acoustic Precision & Composite Craft',
    emblemKind: 'katana_tri',
    primaryHex: '#38bdf8',
    accentHex: '#e2e8f0',
    emblemInnerSvg:
      '<polygon points="16,4 27,10 27,22 16,28 5,22 5,10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9,21 L23,11 M11,11 L15,15 M17,17 L21,21" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="16" r="2.2" fill="currentColor"/>',
  },
  caldera: {
    id: 'caldera',
    name: 'Caldera Motors',
    shortName: 'Caldera',
    origin: 'Sonora Lab',
    tagline: 'Twin-Turbo Velocity & Flat-Plane Track Muscle',
    emblemKind: 'caldera_delta',
    primaryHex: '#ef4444',
    accentHex: '#fb923c',
    emblemInnerSvg:
      '<polygon points="16,4 28,25 16,20 4,25" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="10,21 16,11 22,21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
};

export const CAR_BRAND_MAP: Record<CarId, BrandId> = {
  bellerive_lumiere: 'bellerive',
  veltari_canto: 'veltari',
  nordmark_fenris: 'nordmark',
  bellerive_souverain: 'bellerive',
  zondria_etna: 'zondria',
  hartwell_aether: 'hartwell',
  nordmark_kronos: 'nordmark',
  veltari_stellare: 'veltari',
  hartwell_vortex: 'hartwell',
  halden_apex9: 'halden',
  caldera_taipan: 'caldera',
  veltari_ardente: 'veltari',
  hartwell_albion: 'hartwell',
  halden_corsa6: 'halden',
  halden_saker: 'halden',
  kurogane_raijin: 'kurogane',
  zondria_lampo: 'zondria',
  caldera_strike: 'caldera',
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
  hartwell_halberd: 'hartwell',
  veltari_bellagio: 'veltari',
  halden_meridian: 'halden',
  eisenhart_greif: 'eisenhart',
  kurogane_akira: 'kurogane',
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
