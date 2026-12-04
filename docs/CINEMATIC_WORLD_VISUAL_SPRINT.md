# Agile Cinematic World Visual Sprint

## Product direction

Use the environmental richness, lighting, depth, material response, and environmental variety seen in top-tier open-world driving games as a visual-quality benchmark. All locations, buildings, textures, visual identities, and assets remain original to ClutchCraft XR; this sprint does not copy proprietary maps, characters, artwork, or other protected game assets.

## Sprint goal

Make city driving feel like it takes place inside a larger, layered metropolitan environment, while preserving graphics-tier controls and mobile-friendly draw-call batching.

## Delivered in this sprint

### Four-depth skyline

- Replaced the single distant city skyline band with four deterministic rings: near, middle, outer, and distant.
- The complete layout contains more than 200 varied tower placements across four original silhouette variants.
- Forward and rear road corridors remain open so buildings do not close over the driving route.
- Towers vary in distance, height, width, depth, silhouette, and warm/cool night-window accent.
- The skyline remains grouped into the same eight instanced mesh batches (four geometry variants x two material buckets). More skyline detail does not mean one draw call per tower.

### Graphics-tier skyline LOD

- Low: near ring.
- Medium: near + middle rings.
- High: near + middle + outer rings.
- Ultra: all four depth rings.
- Software rendering remains on the lowest skyline tier.

### High-resolution city architecture materials

- Architectural façade and storefront texture generators now support native 1K canvases for capable High/Ultra hardware-rendered tiers.
- Low/Medium and software rendering use the existing 512px texture canvases.
- Existing day/night window emissive textures and architectural palette switching are preserved.
- Previous-resolution GPU textures are disposed before rebuilding the new tier's façade textures.

## User story

As a driver, I want the skyline and surrounding city to feel deep, layered, and visually varied as I travel, while the game selects a manageable amount of scenery for my device.

## Acceptance criteria

1. Skyline layout is deterministic and leaves the forward/rear road corridor clear.
2. At least four distinct depth layers are generated.
3. Low/Medium/High/Ultra tiers use one/two/three/four layers respectively.
4. Skyline towers are grouped into the existing eight InstancedMesh batches rather than creating a separate draw call for each building.
5. High/Ultra hardware tiers use 1K building/storefront textures; Low/Medium/software tiers use 512px.
6. Texture resolution changes dispose previous cached textures and do not leave both tiers resident.
7. TypeScript test suite, production build, and Android APK workflow pass.
8. A representative Android device review checks city visual quality, frame pacing, GPU memory, thermal behavior, and scenery pop-in.

## Performance and validation notes

The extra skyline geometry is GPU-instanced and tier-limited. The 1K façades are generated as runtime canvas textures only on high/ultra hardware-rendered tiers. Automated checks can validate deterministic layout, tier-selection policy, type safety, and Android packaging, but they do not prove real-device frame rate or thermals.

Physical visual/performance acceptance remains pending until tested on target Android hardware.