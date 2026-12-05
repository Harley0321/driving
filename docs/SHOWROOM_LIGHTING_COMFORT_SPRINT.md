# Agile Showroom Lighting Comfort Sprint

## Goal
Reduce the showroom's harsh brightness, glare, and high-contrast hotspots while keeping vehicle paint, glass, wheels, and body contours readable.

## Changes
- Reduced category-based overhead spotlight intensity from 17–19 to 8–9.
- Reduced volumetric beam opacity from 0.27–0.30 to 0.11–0.13.
- Reduced studio rim, fill, hemisphere, key, and wheel-fill contributions.
- Reduced softbox emissive intensity so the fixture reads as a diffuser rather than a bright white panel.
- Reduced floor light-pool brightness and tier-specific rear rim overrides.
- Preserved background color themes, car materials, reflections, shadows, and geometry.

## Acceptance criteria
- Automated lighting profile tests enforce the new lower spotlight and beam ranges for every showroom vehicle.
- Existing showroom geometry and customization tests continue to pass.
- TypeScript and production builds must pass before merge.
- Final comfort and color judgement still requires visual validation on an actual Android device at the target graphics tiers.
