# Agile Car Visual Sprint — Showroom Stage

## Sprint goal

Make the selected car read as the hero asset in the center showroom stage: clear body volume, polished but controlled paint reflections, readable glass, and consistent material response across showroom presets and supported graphics tiers.

## Product observation

The showroom already contains detailed procedural exterior geometry, custom paint finishes, wheel materials, a studio light rig, soft shadows, and environment-map caching. The default `studio_background` is a special case: it currently selects a generic neutral `RoomEnvironment`, while the other showroom presets use the project's tailored HDR showroom reflections. The dedicated HDR generator already creates softbox highlights, horizon rim strips, and floor bounce for a cyclorama.

## Sprint backlog

### P0 — Restore the intended hero-car reflections

**User story:** As a player browsing the garage, I want the car's curved paint, glass, chrome, and wheels to reflect the showroom lighting so the selected vehicle looks dimensional and premium.

**Implementation:** Route the default studio cyclorama through `createShowroomBackgroundEnvMap`, matching the existing path used by the other showroom presets. Keep the generic studio environment as a defensive fallback when no stage atmosphere is available.

**Acceptance criteria**
- The default studio preset uses its dedicated HDRI softbox, rim-strip, and ground-bounce lighting.
- Existing custom showroom backgrounds continue to use their own matching HDRI.
- Paint, glass, chrome, and wheel materials continue to use the shared Three.js scene environment.
- No geometry, handling, physics, customization, or driving-camera behavior is removed.

### P1 — Protect reflection quality from regression

**User story:** As a player, I want the default studio to keep enough HDR highlight and fill information for the bodywork to remain readable.

**Acceptance criteria**
- Automated HDR tests verify that the default cyclorama retains bright HDR highlights and non-zero fill.
- The full TypeScript test suite and production build pass in CI.
- Visual review checks dark, light, and metallic paint on representative hypercar, supercar, luxury, SUV, and hatchback bodies.

### P2 — Visual QA and performance review

- Compare the default studio and at least two alternate showroom environments.
- Check high and low graphics tiers, desktop and Android-sized viewports.
- Confirm there is no obvious highlight clipping, color cast, flicker, or reflection mismatch while rotating the turntable.
- Record a before/after screenshot set and a short device performance comparison before calling the sprint fully accepted.

## Scope boundaries

This sprint is limited to the showroom car's rendering and its environment reflections. It does not replace the procedural car models, import third-party vehicle assets, change physics, or redesign the garage UI.

## Definition of done

Code changes are reviewable in a focused pull request; automated checks pass; representative visual and device checks are recorded; no unrelated driving or UI regressions are introduced. Until the browser/device review is completed, visual acceptance remains pending.
