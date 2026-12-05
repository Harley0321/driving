# Showroom Car Visual Quality Sprint

## Scope
Dedicated physically based material maps for the car showroom and turntable. The pack contains surface detail for automotive paint clearcoat, carbon fibre, tires, brake rotors, leather interiors, brushed aluminum, the studio floor, and the turntable deck.

## Runtime tiers
- High: 2K paint-normal and carbon detail; supporting showroom surfaces use 1K maps.
- Ultra: 4K paint-normal and carbon albedo hero maps, with the same optimized supporting maps.
- Medium/Low and software rendering: retain the existing procedural materials and do not request the bundled showroom pack.

Showroom textures are loaded asynchronously when the showroom is active. They are disposed when the graphics tier changes or the showroom stage releases transient caches, so the additional textures do not remain resident during racing.

## Asset pipeline
`npm run optimize:assets` generates the showroom texture pack and converts albedo/normal images to high-quality 4:4:4 JPEG while preserving roughness maps as PNG. The Android build includes these generated files under `public/assets/visuals`.

## Validation
The Android CI build is the source of truth for the final APK size. The 100,000,000-byte target is a packaging goal, not a reason to add padding or unrelated files.
