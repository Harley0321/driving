import type {ResolvedGraphicsTier} from '../sim/drivingSettings';

export type HighDetailTerrainKind =
  | 'grass'
  | 'mountain'
  | 'beach_sand'
  | 'snow'
  | 'desert'
  | 'coastal'
  | 'urban';

export type BundledVisualTextureId =
  | `terrain-${HighDetailTerrainKind}`
  | `terrain-${HighDetailTerrainKind}-normal`
  | `terrain-${HighDetailTerrainKind}-roughness`
  | 'surface-asphalt-albedo'
  | 'surface-asphalt-normal'
  | 'surface-asphalt-roughness'
  | 'surface-asphalt-height'
  | 'surface-rock-albedo'
  | 'surface-rock-height'
  | 'surface-rock-normal'
  | 'surface-rock-roughness';

/**
 * Maps a source-controlled texture ID to its build-generated public asset.
 * High uses 2K PBR maps; Ultra selects 4K albedo for the active biome and asphalt
 * while retaining 2K normal/roughness/height maps to control GPU memory.
 */
export function getBundledVisualTexturePath(
  id: BundledVisualTextureId,
  tier: ResolvedGraphicsTier = 'high'
): string {
  const isTerrainAlbedo =
    id.startsWith('terrain-') && !id.endsWith('-normal') && !id.endsWith('-roughness');
  const useUltraAlbedo =
    tier === 'ultra' && (isTerrainAlbedo || id === 'surface-asphalt-albedo');
  const resolution = useUltraAlbedo ? '4k' : '2k';
  const extension = id.endsWith('-normal') ? 'jpg' : 'png';
  return `/assets/visuals/${id}-${resolution}.${extension}`;
}

/**
 * High-resolution PBR texture residency is reserved for capable GPUs.
 * Low/medium tiers and software renderers keep using their existing procedural maps.
 */
export function shouldUseBundledVisualTextures(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): boolean {
  return !isSoftwareGl && (tier === 'high' || tier === 'ultra');
}

/**
 * The showroom is a static inspection scene, so mid-tier mobile devices can afford
 * the bundled 1K/2K vehicle PBR maps without paying that memory cost during races.
 * Ultra alone selects the larger 4K paint/carbon/tire maps.
 */
export function shouldUseBundledShowroomTextures(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): boolean {
  return !isSoftwareGl && tier !== 'low';
}

/**
 * City façade textures use a separate resolution policy: 1K on High/Ultra
 * hardware tiers and 512px on lower tiers or software renderers.
 */
export function getUrbanFacadeTextureResolution(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): 512 | 1024 {
  return shouldUseBundledVisualTextures(tier, isSoftwareGl) ? 1024 : 512;
}


export type ShowroomPbrSurface =
  | 'carbon'
  | 'forged-carbon'
  | 'tire'
  | 'rotor'
  | 'leather'
  | 'brushed-aluminum'
  | 'floor'
  | 'turntable';

export type ShowroomDetailTextureId =
  | 'showroom-paint-normal'
  | `showroom-${ShowroomPbrSurface}-${'albedo' | 'normal' | 'roughness'}`;

/**
 * Vehicle showcase maps are loaded only on High/Ultra hardware tiers.
 * High uses 1K supporting maps and 2K exposed carbon/paint detail. Ultra uses
 * 2K supporting maps plus 4K paint, carbon, and tire albedo; Ultra tire tread also uses a dedicated 4K normal map.
 */
export function getBundledShowroomTexturePath(
  id: ShowroomDetailTextureId,
  tier: ResolvedGraphicsTier
): string {
  let resolution: '1k' | '2k' | '4k';
  switch (id) {
    case 'showroom-paint-normal':
    case 'showroom-carbon-albedo':
    case 'showroom-forged-carbon-albedo':
      resolution = tier === 'ultra' ? '4k' : '2k';
      break;
    case 'showroom-tire-albedo':
      resolution = tier === 'ultra' ? '4k' : '1k';
      break;
    case 'showroom-tire-normal':
      resolution = tier === 'ultra' ? '4k' : '1k';
      break;
    case 'showroom-carbon-normal':
    case 'showroom-carbon-roughness':
    case 'showroom-forged-carbon-normal':
    case 'showroom-forged-carbon-roughness':
      resolution = '2k';
      break;
    default:
      resolution = tier === 'ultra' ? '2k' : '1k';
      break;
  }
  const extension = id.endsWith('-albedo') || id.endsWith('-normal') ? 'jpg' : 'png';
  return `/assets/visuals/${id}-${resolution}.${extension}`;
}
