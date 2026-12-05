# ClutchCraft XR

ClutchCraft XR is a browser-based 3D manual-transmission driving simulator built with TypeScript, Three.js, XRBlocks, and Vite. The Android package is produced through Capacitor.

## Requirements

- Node.js 22 or newer
- npm
- Android Studio and Android SDK for local Android packaging
- Java 21 for the Android Gradle build

## Run locally

```bash
npm install
npm run dev
```

Vite serves the development app on port 3000 by default.

## Validate and build

```bash
npm run lint
npm run build
```

The production build runs mobile asset optimization, strict TypeScript checking, and Vite bundling. The repository's CI workflow also executes the TypeScript tests under `src/**/*.test.ts` using Node's test runner through `tsx`.

## Android APK

The repository includes a GitHub Actions workflow at `.github/workflows/build-apk.yml`. It builds the web app, synchronizes the Capacitor Android project, and assembles a debug APK. Download the latest APK from the repository's GitHub Releases page.

For local Android builds, install the Android SDK and Java 21, build the web app, then initialize/sync the Capacitor Android project and run Gradle from the generated `android` directory.

GitHub Releases are the only large APK binary store; generated APKs are not committed to Git or retained as Actions artifacts. The production build also generates a bundled 1K biome/road/rock texture pack for High and Ultra hardware-rendered graphics tiers; see [the visual asset sprint](docs/HIGH_QUALITY_VISUAL_ASSET_SPRINT.md). The city environment also uses a four-depth, graphics-tiered skyline and 1K urban façade canvases on capable GPUs; see [the cinematic world visual sprint](docs/CINEMATIC_WORLD_VISUAL_SPRINT.md). Race circuits also use cached curvature sampling and lower-cost mobile road shading updates; see [the race circuit stability sprint](docs/RACE_CIRCUIT_STABILITY_SPRINT.md). The release workflow publishes a single APK up to 1,000,000,000 bytes (1 GB decimal); larger builds are split into checksummed parts that can be reassembled with `scripts/package-apk-release.mjs`. Ultra also bundles tier-gated 4K terrain and asphalt albedo maps while keeping lower graphics tiers on 2K/procedural assets. See [the APK distribution capacity sprint](docs/APK_DISTRIBUTION_CAPACITY_SPRINT.md) for limits and instructions.

## Main source areas

- `src/DrivingSimApp.ts` — application orchestration and runtime state
- `src/sim/` — drivetrain, clutch assistance, settings, analytics, and simulation logic
- `src/systems/` — audio, display, haptics, and input managers
- `src/world/` — vehicle, cockpit, road, environment, camera, and rendering systems
- `src/ui/` — opening splash and game interface
- `scripts/optimize-mobile-assets.mjs` — mobile model/texture asset optimization

## Development workflow

Work on feature branches, keep changes focused, and require the CI and Android build workflows to pass before merging to `main`. See [the Agile repair sprint](docs/AGILE_REPAIR_SPRINT.md) for the current validation priorities.
