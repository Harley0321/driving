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
  | `terrain-${HighDetailTerrainKind}`\n  | `terrain-${HighDetailTerrainKind}-normal`\n  | `terrain-${HighDetailTerrainKind}-roughness`
  | 'surface-asphalt-albedo'\n  | 'surface-asphalt-normal'\n  | 'surface-asphalt-roughness'\n  | 'surface-asphalt-height'
  | 'surface-rock-albedo'
  | 'surface-rock-height'\n  | 'surface-rock-normal'\n  | 'surface-rock-roughness';

/**
 * Maps a source-controlled texture ID to its build-generated public asset.
 * The generated PNGs are copied into dist and packaged into the Android APK.
 */
export function getBundledVisualTexturePath(id: BundledVisualTextureId): string {
  return `/assets/visuals/${id}-2k.png`;
}

/**
 * High-resolution texture residency is reserved for capable GPUs.
 * Low/medium tiers and software renderers keep using their current procedural maps.
 */
export function shouldUseBundledVisualTextures(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): boolean {
  return !isSoftwareGl && (tier === 'high' || tier === 'ultra');
}

/**
 * City façade textures follow the same GPU policy as the 2K terrain pack:
 * only capable hardware-rendered tiers allocate 2K urban surfaces.
 */
export function getUrbanFacadeTextureResolution(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): 512 | 1024 {
  return shouldUseBundledVisualTextures(tier, isSoftwareGl) ? 1024 : 512;
}
