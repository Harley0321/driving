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
 * The generated 2K maps are copied into dist; normal maps are stored as high-quality JPEGs to reduce mobile package size.
 */
export function getBundledVisualTexturePath(id: BundledVisualTextureId): string {
  const extension = id.endsWith('-normal') ? 'jpg' : 'png';
  return `/assets/visuals/${id}-2k.${extension}`;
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
 * City façade textures use a separate resolution policy: 1K on High/Ultra
 * hardware tiers and 512px on lower tiers or software renderers.
 */
export function getUrbanFacadeTextureResolution(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): 512 | 1024 {
  return shouldUseBundledVisualTextures(tier, isSoftwareGl) ? 1024 : 512;
}
