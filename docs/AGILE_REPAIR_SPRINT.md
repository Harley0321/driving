# Agile Repair Sprint — 2026-12-04

## Sprint goal

Improve startup resilience and make the existing ClutchCraft XR project easier to build, validate, and maintain without changing its TypeScript/Three.js/XRBlocks/Capacitor architecture.

## Baseline observed

- The repository is a TypeScript 3D driving simulator using Three.js, XRBlocks, and Vite; Capacitor is used for Android packaging.
- There are existing simulation and world unit tests under `src/`.
- CI and Android APK workflows are already present.
- The latest observed CI run on `main` completed successfully.
- The latest observed Android APK workflow on `main` completed successfully.
- GitHub currently reports zero open issues for this repository.

## Completed in this sprint branch

- [x] Catch rejected XRBlocks initialization promises.
- [x] Log the underlying startup error and show a useful recovery message on the opening screen instead of leaving an unexplained loading state.
- [x] Add a root README with local setup, build, Android artifact, and source-layout guidance.
- [x] Record the sprint baseline and regression acceptance gates.

## Prioritized backlog

### P0 — Startup and release blockers

- [ ] Re-run CI on this branch and fix any TypeScript or production-build regression.
- [ ] Re-run the Android APK workflow and verify the artifact is uploaded.
- [ ] Test first launch and reload on a physical Android device, including WebGL fallback behavior.
- [ ] Verify the startup error path with a deliberately rejected initialization in a controlled test.

### P1 — Simulation correctness

- [ ] Run the complete `src/**/*.test.ts` suite and review failures, flaky assumptions, and missing edge cases.
- [ ] Add regression cases for clutch/gear transitions, reverse lockout, overspeed shifts, braking on low-grip surfaces, and save/settings recovery.
- [ ] Validate the 44 vehicle presets against their declared engine and gearbox limits.

### P1 — Mobile performance and compatibility

- [ ] Profile representative low-, mid-, and high-tier Android devices.
- [ ] Measure frame time, memory, thermal throttling, and load time during sustained driving.
- [ ] Verify touch controls, orientation, safe areas, audio unlock, and lifecycle pause/resume.
- [ ] Confirm optimized model and texture decoder assets load correctly in the packaged APK.

### P2 — UX and maintainability

- [ ] Add a repeatable manual smoke-test checklist for title, showroom, tutorial, free drive, racing, pause, and settings.
- [ ] Add automated coverage for application startup and storage failures where practical.
- [ ] Keep architecture and feature documentation synchronized with shipped behavior.

## Definition of done

A repair is complete only when:
1. The defect has a reproducible description and an acceptance test.
2. The smallest safe fix is implemented on a feature branch.
3. TypeScript checks and all relevant unit tests pass.
4. The production Vite build succeeds.
5. Android packaging succeeds for Android-impacting changes.
6. The change is reviewed and merged only after the required checks pass.

## Important limitation

A green CI run proves that the automated checks passed; it does not prove that every gameplay path works on every Android device. Physical-device and manual gameplay validation remain release gates.
