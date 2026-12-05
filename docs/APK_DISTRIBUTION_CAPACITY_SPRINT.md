# Agile APK Size and Mobile Asset Optimization Sprint

## Sprint goal

Keep the final installable Android APK at or below **100 MB (100,000,000 bytes)** while preserving all cars, tracks, UI, driving systems, audio behavior, customization, and gameplay features.

## Baseline inventory

- At sprint start, the `latest-apk` GitHub Release contained a 16,845,472-byte APK (about 16.1 MiB / 16.85 MB), already below both the 100 MB target and the 200 MB fallback ceiling.
- The tracked source tree contained 170 files totaling about 7.16 MB.
- There are no standalone MP3, OGG, WAV, GLB, GLTF, FBX, or animation-clip files in the source tree.
- Vehicle engine audio is synthesized by the existing TypeScript/Web Audio systems. Cars, track scenery, and much of the world geometry are procedural TypeScript, not media files that can be compressed independently.
- The current authored raster image pack includes a 1024x1536 brand image and a separate screenshot. The screenshot was not removed because this sprint did not establish a complete static-reference audit for every runtime code path.
- The procedural 1K biome and surface maps are generated from source at build time and are currently encoded as lossless PNG with maximum zlib compression. They are retained losslessly to avoid introducing artifacts into albedo and height data.

## Optimizations

1. Preserve the original 1024x1536 brand artwork in the source repository, then generate:
   - A full-resolution 1024x1536 JPEG social-preview image using quality 92 and 4:4:4 chroma sampling.
   - A 512x512 lossless PNG app icon that preserves the full artwork on a matching dark background instead of cropping it.
2. Point HTML social metadata, browser icons, and the mobile web manifest at the generated variants.
3. Remove the 2.6 MB original master image from the production `dist/` after Vite copies assets. The master remains in source control as the reproducible input to the optimization step.
4. Keep the existing Draco geometry and KTX2/Basis ETC1S optimization path for future GLB/GLTF assets. There were no authored model files to convert in this inventory.
5. Add a 100,000,000-byte packaging gate. Builds above 100 MB fail before release upload rather than silently exceeding the budget.
6. Keep generated visual and brand variants out of Git history; they are recreated deterministically during development/build.

## What is intentionally unchanged

- All vehicle identities, definitions, body geometry, wheels, interiors, and customizations.
- Every circuit, race mode, checkpoint, traffic, AI, physics, and progression system.
- UI screens, controls, responsive layouts, and the opening/loading screen.
- Procedural synthesized engine audio and other audio behaviors.
- Existing high/medium/low graphics tiers, texture detail, showroom PBR, and world rendering.

No features or gameplay assets were deleted to reach a file-size target. No artificial filler data is added.

## Build pipeline

- `npm run optimize:assets` generates the existing visual texture pack, compresses optional authored model files where present, and creates optimized brand artwork.
- `npm run build` runs asset generation, the strict TypeScript check, the Vite production build, and the source-art removal/asset verification step.
- CI and Android build runners install ImageMagick for reproducible image conversion.
- The Android workflow compiles the debug APK and runs `scripts/package-apk-release.mjs prepare`.
- The package step publishes a single installable `ClutchCraft-XR.apk` and SHA-256 files only when the APK is at or below 100,000,000 bytes.

## Acceptance criteria

- [ ] APK size is at or below 100,000,000 bytes.
- [ ] All tests, strict TypeScript checks, production build, and Android debug APK compilation pass.
- [ ] One directly installable APK is packaged with SHA-256 verification files.
- [ ] The source brand master is excluded from the APK while optimized derivatives are present.
- [ ] Cars, circuits, UI, controls, physics, progression, and audio behavior remain available.
- [ ] Physical Android phone/tablet checks cover launch, showroom, races, audio, portrait, and landscape.

## Device verification limitation

A successful CI build and APK size check establish packaging and compile correctness; they do not prove frame rate, thermal stability, memory stability, touch latency, or crash-free operation on every Android phone/tablet. Those require real-device tests. This repository's Android workflow currently produces a debug APK; store distribution requires a properly signed release build or Android App Bundle.
