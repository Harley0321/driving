# Mobile & Tablet Regression Matrix

## Execution rules
Run the automated suite and Android packaging on every release candidate. Record device model, OS version, GPU, graphics tier, build SHA, test date, and result for each manual pass. A row marked **Not run** is a release validation task, not a passing test.

## Automated coverage already present
- [x] TypeScript strict check and Vite production build in CI
- [x] Race flow coverage for all 12 race modes, countdown, lap progression, finish, standings, and reward outcomes
- [x] Geometry, closure, elevation, and curvature seam checks for all 10 race circuits
- [x] Car paint/body/wheel/tire/rim-size and 16 garage background selection/save cases
- [x] Driving settings and mobile GPU-tier budget tests
- [ ] Automated DOM-level interaction coverage for every OverlayUI panel and modal
- [ ] Automated end-to-end Android UI navigation for each menu/garage workflow

## Launch, title, and navigation
- [ ] Cold install → native logo/name → web opening screen → title menu (no blank/white hang)
- [ ] Repeat on phones and tablets in portrait and landscape, including Android 12+ splash and older Android launch window
- [ ] Force-stop and relaunch; verify the opening screen stays visible until the menu is ready and shows a message on initialization failure
- [ ] Navigate every top-level menu, drawer, settings page, modal, confirmation, and back/close action
- [ ] Rapidly open/close panels; confirm there are no duplicate listeners, stuck overlays, or blocked touches
- [ ] Verify UI scaling and clipping at phone and tablet landscape resolutions, including safe gesture insets

## Garage and customization
- [ ] Select every car; verify preview, specs, thumbnail, and selected-car identity remain synchronized
- [ ] Change body front and rear designs independently; leave and re-enter garage
- [ ] Change paint color and each finish (glossy, matte, metallic, pearl, satin); verify preview and reload persistence
- [ ] Change all 10 wheel styles, 11 rim presets plus custom color, 6 tire types, and 4 rim sizes
- [ ] Change each of the 16 showroom backgrounds in garage-wide and per-car scope; switch cars and verify scope
- [ ] Rapidly switch cars while thumbnail/material previews are updating; verify no stale preview overwrites

## Driving, physics, and controls
- [ ] Tutorial, free drive, city, hills, and highway sessions: start, steer, accelerate, brake, clutch, shift, handbrake, reverse, respawn, pause, resume, and exit
- [ ] Touch wheel and touch-button steering; right/left handed layouts; gate and swipe shifters
- [ ] Multi-touch throttle + brake + clutch + steering simultaneously; test pointer cancel and app focus loss
- [ ] Keyboard and supported gamepad/wheel input, disconnected/reconnected devices, and invalid gear boundaries
- [ ] Verify steering returns to neutral, pedals release, and no input remains stuck after app background/foreground
- [ ] Validate reverse direction locks, redline/overspeed shifts, clutch stall recovery, low-grip braking, tire wear, and drift transitions

## Race modes and tracks
- [ ] All 12 modes: Last Car Standing, Speed Trap, Checkpoint Rush, Showdown 1v1, Drift King, Pursuit Escape, Time Attack, Circuit, Sprint, Drag, Elimination, Tournament
- [ ] All 10 tracks: Spa, Nürburgring, Le Mans, Suzuka, Bathurst, Interlagos, Laguna Seca, Monza, Silverstone, COTA
- [ ] For each applicable mode/track combination: countdown, checkpoint/lap seam, finish/fail, standings, rewards, and retry
- [ ] Tournament / Showdown: win, lose, advance, final, restart, and relaunch with saved progress
- [ ] Confirm no duplicate finish awards when the finish update is repeated; confirm race progression survives app restart

## Save data, lifecycle, and mobile performance
- [ ] Corrupt or remove local storage values; verify defaults load without crash or false toggles
- [ ] Exercise storage quota/private browsing failures; confirm gameplay continues and save failure is visible where required
- [ ] Background/resume, lock/unlock, incoming call/notification, orientation change, and fullscreen exit
- [ ] WebGL context lost/restored; verify direct-render fallback and no permanent black screen
- [ ] Verify audio unlock/resume, haptics, and wake-lock behavior through pause/resume
- [ ] Profile sustained driving on low-, mid-, and high-tier phones and tablets: frame-time percentiles, memory, GPU load, temperature, thermal throttling, and battery drain
- [ ] Repeat a 20-minute session on target phone and tablet; record freezes, frame spikes, touch latency, crashes, and memory growth

## Current manual test status
**Not run in this automation environment.** Physical-device playthrough and UI automation are still required before claiming zero known mobile defects.
