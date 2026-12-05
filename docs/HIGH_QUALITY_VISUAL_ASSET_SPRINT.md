# Agile High-Quality Visual Asset Sprint

## Sprint goal

Increase real Android game content to improve terrain, road, and trackside-background surface detail while protecting frame time and GPU memory on mobile devices.

## What is being added

The build now generates a bundled 1K texture pack under `public/assets/visuals/`:

- Seven tileable biome albedo maps: grass, mountain rock, beach sand, snow, desert sand, coastal scrub, and urban ground
- A 1K asphalt height map for finer road-surface relief
- A 1K rock albedo map and a 1K rock height map for cliffs and boulders

These are actual image assets included in the Android package. They are not padding, dummy files, or a download-only placeholder.

## Runtime quality policy

- High and Ultra tiers with hardware WebGL stream the high-resolution texture for the active biome, plus road and rock detail.
- Only the active biome textures are promoted to GPU memory; inactive environments retain their generated PNGs in the APK but are not uploaded to the GPU until needed.
- Low and Medium tiers and software-rendered devices keep the existing procedural texture path.
- Existing lane markings, dynamic sky, wet-road shader, weather, lighting, vehicle geometry, physics, and adaptive graphics behavior remain intact.
- If an asset fails to load, the corresponding procedural texture remains in place. A device that drops to a lower tier releases the bundled high-resolution textures and returns to its fallback materials.
- Texture mipmaps and anisotropic filtering are enabled for close and oblique viewing angles.

## User story

As a player on a capable Android device, I want clearer roads, terrain, rocks, and biome backgrounds while the simulator continues to adapt its graphics quality to available hardware.

## Acceptance criteria

1. The production build generates all 10 PNG files deterministically and Vite includes them in `dist`, then in the APK.
2. High/Ultra hardware-rendered tiers load the active biome and PBR detail maps.
3. Medium/Low and software rendering retain the existing fallback path and do not request the high-detail maps.
4. Switching biome, quality tier, or disposing the world does not retain unused GPU textures.
5. Lane paint and road markings remain on the original road albedo map.
6. TypeScript tests and production build pass; Android APK build and release packaging pass.
7. Representative Android device review verifies visual quality, frame pacing, memory use, texture pop-in, and heat over a sustained session.

## Performance acceptance still required

Automated checks verify asset generation, type safety, and build packaging. They do not prove 60 FPS on every Android device. Real-device measurements remain necessary for frame-time, GPU texture residency, thermal behavior, and visual artifact acceptance.

## Definition of done

The PR is reviewable, CI and the APK workflow pass, the generated texture assets are present in the Android package, and a device review records no unacceptable frame pacing or memory regression. Physical Android visual/performance acceptance remains pending until tested on hardware.


## PBR texture expansion

The Android build now generates 2K terrain albedo, tangent-space normal, and roughness maps for grass, mountain, beach sand, snow, desert, coastal, and urban biomes. Asphalt receives dedicated albedo, normal, roughness, and height maps; rock receives albedo, normal, roughness, and height maps.

Normal maps are converted to high-quality 4:4:4 JPEG after generation to reduce APK size while retaining 2K detail. The runtime only requests the active biome/mound/beach set and the road/rock surface maps when a High or Ultra hardware-rendered tier is active. Low/Medium tiers and software renderers retain the existing procedural material maps. The build should be evaluated on actual supported Android hardware before raising texture residency or adding further 4K maps.


## Ultra 4K world albedo expansion

The Android build now also generates eight 4K, tileable albedo maps with additional fine-noise detail: grass, mountain, beach sand, snow, desert, coastal scrub, urban ground, and asphalt. These are source-generated visual assets, not filler files.

- Ultra on hardware WebGL uses 4K albedo only for the active terrain/mound and asphalt.
- High remains on the existing 2K albedos.
- Normal, roughness, and height maps stay at 2K to limit texture memory.
- Low/Medium and software-rendered devices continue using their procedural fallbacks.
- Changing High/Ultra quality disposes the previous texture tier; stale in-flight loads are discarded and missing 4K files fall back to the existing procedural/2K material path.

The larger install package is the cost of carrying true Ultra detail locally. It is not a promise of higher frame rate: device-side memory, thermal, and sustained frame-pacing checks are still required.
