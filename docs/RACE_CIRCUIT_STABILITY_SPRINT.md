# Race Circuit Stability & Performance Sprint

## Goal
Reduce repeat CPU work in the 10 circuit layouts and keep the curved road, berm and terrain ribbon shading stable on mobile without changing lap rules, vehicle physics, collision response, track dimensions, or high-detail road materials.

## Changes
- Added a 2m per-circuit curvature lookup with linear interpolation. AI corner-braking probes and curved-road integration now reuse the same precomputed table instead of repeatedly scanning corner descriptors and evaluating trigonometric curves.
- Increased the curved-road lookup refresh travel threshold from 2m to 8m. The lookup itself remains sampled at 2m intervals and is rebased into the current player frame, so the road is not rebuilt from scratch as frequently while driving.
- Reduced mobile race ribbon normal refreshes from every 3 frames to every 4 frames. Road/terrain vertex positions still update every frame; the expensive finite-difference normals are refreshed slightly less often.

## Regression coverage
- Validate sampled curvature against the analytical curve across all 10 tracks, including negative progress and multiple lap seams.
- Keep the existing all-track geometry, race-mode, AI braking, collision and multi-lap simulation test suite.

## Acceptance
- TypeScript and all unit tests pass in CI.
- Production and Android APK workflows succeed.
- Device validation remains required for actual frame pacing, thermal stability and memory behavior on the target Android phone; CI cannot establish those measurements.
