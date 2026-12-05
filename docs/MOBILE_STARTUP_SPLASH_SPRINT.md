# Mobile Opening Screen Startup Sprint

## Goal
Remove the blank/white cold-start interval on Android phones and tablets. Show ClutchCraft XR branding before the WebView game bundle initializes, then retain the in-app loading screen until the title menu is ready.

## Root causes addressed
- The static HTML splash started with an empty wordmark and JavaScript cleared it before its letter reveal.
- A 4.6-second timeout could dismiss the splash before slow initialization finished.
- The Android build forced `sensorLandscape`, preventing portrait startup.
- The native Android launch window showed only a solid background, without the game emblem or full app name.

## Implementation
- Added lightweight native vector emblem and wordmark resources; the Android build copies them into the generated Capacitor app.
- Configured Android 12+ system splash emblem, dark background and branding image, plus the same branded layer-list for earlier Android versions.
- Set the generated Activity content root and WebView background to the splash dark color before WebView content loads, preventing an opaque default white WebView surface during handoff.
- Changed Android orientation to `fullSensor` for portrait and landscape on phones and tablets.
- Rendered the complete app name, logo mark, initial progress bar and loading status directly in `index.html` with critical inline styles, before JavaScript and the full CSS bundle.
- Kept the title visible during startup rather than clearing it for a delayed letter animation.
- Reduced the minimum branded hold to 850 ms. The 4.6-second threshold now only changes the status message and cannot hide the screen.
- The splash exits only when the game initialization code signals that the title menu and display lifecycle are ready.
- Initialization errors retain the brand and show a recovery message instead of forcing the progress bar to 100% and hiding the screen.

## Acceptance checks
- [x] Initial HTML contains the visible ClutchCraft XR wordmark, car emblem, progress bar and live status text.
- [x] The initial title does not depend on JavaScript or a remote font download.
- [x] A slow-start threshold cannot force-hide the loading screen.
- [x] Normal splash completion is tied to the game initialization readiness signal.
- [x] Native Android splash resources include both the emblem and full app name.
- [x] Native Activity and WebView fallback surfaces use the same dark branded color.
- [x] Android manifest permits portrait and landscape rotation.
- [ ] Physical cold-launch verification on a phone and a tablet, in both orientations.
- [ ] Verify pre-Android 12 and Android 12+ devices.
- [ ] Confirm device memory, frame pacing and thermal behavior; CI does not replace device profiling.

## Agile validation
Run focused OpeningSplash tests, the full TypeScript unit suite, strict TypeScript checking, Vite production build and Android debug APK packaging. Treat real-device startup timing and orientation checks as release QA, not as automated passes.
