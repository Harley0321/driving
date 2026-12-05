# Agile Car Detail Sprint — Showroom Vehicle

## Sprint goal

Make the large hero car feel more like a finished automotive product by improving material consistency and adding close-up tire/brake details that remain inexpensive on mobile GPUs.

## Baseline observations

- The showroom uses physical paint and glass materials, while the thumbnail renderer creates its own corresponding materials.
- The live showroom initially scaled configured paint environment reflections to 88%; later paint previews and the thumbnail renderer used the full configured intensity. This made the initial hero car subtly flatter than its preview.
- Tire profiles already vary by compound, but the tire mesh had no dedicated molded bead / rim-protector ribs.
- Brake rotors already had detailed radial textures, but the cross-drilled ports were visual texture marks rather than open geometry.

## Sprint backlog and implementation

### P0 — Consistent hero-car materials

**User story:** As a player, I want the selected car to look as rich as the garage preview, without the appearance changing when I first edit its paint.

**Implementation**
- Use the configured paint-finish environment intensity for the initial hero-car material, matching live paint previews and thumbnails.
- Raise showroom glazing reflection intensity to the same level already used by the thumbnail renderer.
- Align thumbnail brake-rotor roughness, metalness, and environment intensity with the live showroom rotor material.

**Acceptance criteria**
- Initial paint and subsequent paint previews use the same `getCarPaintFinishSpec(...).envMapIntensity` value.
- Showroom glass uses the intended studio reflection strength.
- Thumbnail/live rotor material settings match.

### P1 — Visible tire and brake detail

**User story:** As a player inspecting a vehicle, I want the wheels to show believable molded tire edges and ventilated brake hardware.

**Implementation**
- Add two shallow circumferential sidewall details to both sides of each tire: a shoulder rib and a rim-protector bead.
- Merge the ribs into the existing tire geometry, retaining the same mesh and material.
- Change rotor faces to annular geometry with sixteen open drill/cooling ports per face; keep the existing machined rotor texture and rotor material.

**Acceptance criteria**
- The 44-vehicle geometry test verifies the new sidewall detail exists on every generated front tire.
- A dedicated geometry test verifies that rotor drill ports are openings, not texture-only dots.
- Tire outer dimensions, wheel fitment, brake placement, vehicle physics, and driving behavior are unchanged.
- Tire detail is merged into the existing tire mesh; no extra tire draw calls are introduced.

### P2 — Visual acceptance and panel-definition review

- Compare the same car in the default studio and at least two alternative showroom environments.
- Inspect glossy, matte, metallic, and pearl finishes on dark and light body colors.
- Inspect rotor visibility through the existing wheel designs and verify no face flicker or unwanted see-through outside the drill ports.
- Review existing hood/fender/door breaklines and articulated panel clearances across hypercar, coupe, sedan, SUV, and hatchback profiles before introducing any generalized seam geometry.
- Check high and low graphics tiers on desktop and Android-sized devices; record frame-time and memory impact.

### P0 — Dedicated cockpit PBR material path

- Split the showroom-only seat/dashboard/steering/console geometry out of the exterior carbon/trim mesh.
- Apply a dedicated physical leather material with sRGB albedo, linear normal and roughness maps, clearcoat and studio reflections.
- Keep the race/traffic geometry path combined to avoid adding cockpit draw calls to every moving vehicle.
- Preserve cockpit visibility in generated car thumbnails with a lightweight dark interior fallback.

### P1 — Zoom-aware hero material LOD

- Keep the existing 256px body normal and 256px leather maps as the standard showroom tier.
- Prewarm 512px paint-clearcoat and leather PBR maps, plus 512px tire/rotor maps when browser canvas support is available, during showroom car preparation.
- At close inspection zoom (0.82 or closer), use the 512px material maps on High/Ultra hardware rendering.
- At normal/far zoom, Medium/Low tiers and software rendering, restore the standard maps.
- Reuse the prewarmed maps while rotating/zooming; do not generate textures inside the render/update loop.
- Release high-resolution and seat-map caches when leaving the showroom; retain the existing four-car geometry LRU bound.

### Regression coverage

- Verify the showroom build returns a dedicated cockpit mesh while the race/traffic build keeps its combined trim geometry.
- Verify 256px standard and 512px close-up leather maps, zoom transitions, and tier fallback.
- Verify thumbnails still include the cockpit and all geometry/material caches dispose cleanly.

## Scope boundaries

This sprint does not change vehicle dimensions, tire grip, brake physics, gear ratios, driving camera, or the existing procedural car archetypes. It does not add external models or texture downloads. Generic dark seam lines are deliberately not overlaid on every car; panel gaps must follow each vehicle's actual sculpted surface before they are introduced.

## Definition of done

The focused PR is reviewable, automated checks pass, and representative browser/device visual checks show no visible geometry defects or unacceptable performance regression. Physical Android visual acceptance remains pending until tested on a device.
