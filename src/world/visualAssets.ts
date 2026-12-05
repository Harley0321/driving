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
  | 'surface-asphalt-height'
  | 'surface-rock-albedo'
  | 'surface-rock-height';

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
 * City façade textures use a separate resolution policy:
 * capable hardware-rendered tiers allocate 1K urban surfaces, while other tiers use 512px.
 */
export function getUrbanFacadeTextureResolution(
  tier: ResolvedGraphicsTier,
  isSoftwareGl: boolean
): 512 | 1024 {
  return shouldUseBundledVisualTextures(tier, isSoftwareGl) ? 1024 : 512;
}
