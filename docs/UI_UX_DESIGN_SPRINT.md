# UI/UX Design Sprint — ClutchCraft XR

**Sprint:** 2026-12-05  
**Branch:** `agile/ui-ux-design-sprint-2026-12-05`  
**Status:** Design baseline and backlog prepared; implementation and user validation are next.

## Sprint goal

Make ClutchCraft XR easier to learn and operate on a phone or desktop without weakening its manual-driving simulation, VR, wheel, telemetry, showroom, or customization features.

## Product and interface audit

The current interface is already a substantial custom UI rather than a blank redesign:
- The showroom has a three-column garage / vehicle stage / setup layout, category filters, search, vehicle specs, and customization.
- Narrow layouts switch to four mobile showroom tabs and a persistent launch bar.
- The driving HUD includes telemetry, touch cockpit controls, camera/focus actions, settings drawers, map, and performance information.
- The visual language uses a dark automotive dashboard, cyan accents, display/mono typography, safe-area variables, keyboard focus outlines, reduced-motion rules, and many 44px touch targets.

The main UX risk is therefore **complexity and discoverability**, not lack of features. A large number of controls and configuration choices can overwhelm first-time drivers, especially on compact screens.

## Target journeys

### 1. First-time driver
1. Understand what the simulator does.
2. Pick a recommended vehicle and beginner lesson.
3. Learn clutch bite point, shifting, throttle, and braking.
4. Get clear feedback after each action.
5. Retry or progress without needing to search through settings.

**Success:** a new player can begin the tutorial without configuring advanced options first.

### 2. Returning mobile driver
1. Resume quickly.
2. See the selected car and driving mode.
3. Reach the core touch controls with both hands.
4. Pause, change camera, or recover from a stall without obscuring the road.

**Success:** common driving actions are reachable in one or two taps and remain usable in portrait/landscape layouts.

### 3. Advanced driver
1. Find detailed drivetrain, assist, handling, graphics, wheel, and telemetry options.
2. Understand the impact of a setting before changing it.
3. Save a preferred setup and restore defaults.

**Success:** advanced controls remain available without dominating the beginner path.

## Experience principles

1. **Progressive disclosure:** beginner path first; advanced tuning behind clearly named sections.
2. **One primary action per state:** make Start / Continue / Resume visually dominant; demote secondary actions.
3. **Driving-first HUD:** telemetry and touch controls must not cover critical road visibility or one another.
4. **Consistent language:** use the same names for clutch, shifter, assist, camera, and drive modes across tutorial, HUD, and settings.
5. **Visible state:** selected tabs, active assists, gear, input state, pause, and saved/unsaved setup should be unmistakable.
6. **Forgiving recovery:** stall, invalid shift, missed lesson, disconnect, and graphics-context loss need clear next actions.
7. **Touch and accessibility by default:** large targets, readable contrast, keyboard focus, reduced motion, safe-area spacing, and no hover-only essential actions.

## Prioritized product backlog

### P0 — First-session clarity
- [ ] Add a concise first-run choice: **Learn to drive** or **Free drive**; keep race and advanced setup discoverable but secondary.
- [ ] Add a compact setup summary before launch: car, scenario, control method, and difficulty.
- [ ] Make tutorial progress and the next action persistently obvious.
- [ ] Add a repeatable restart/retry action at lesson failure and completion states.

**Acceptance:** a first-time user can start the tutorial in at most three deliberate decisions after the title screen; no advanced configuration is required.

### P0 — Mobile driving ergonomics
- [ ] Validate touch-control reach zones on 320px, 360px, 390px, and 430px-wide screens.
- [ ] Check portrait and landscape safe areas, browser chrome, and bottom launch/HUD overlays.
- [ ] Ensure steering, throttle, brake, clutch, and shifter do not overlap; verify left/right handedness settings.
- [ ] Ensure modal, toast, tutorial, and race banners never cover the critical control area.

**Acceptance:** all essential driving inputs are visible, distinct, and reachable without accidental neighboring input on the supported viewport matrix.

### P1 — HUD hierarchy and cognitive load
- [ ] Define default, minimal, and expanded HUD priorities.
- [ ] Keep speed, gear, RPM, warnings, and lesson instruction visually distinct.
- [ ] Group secondary telemetry and tuning controls into labelled expandable areas.
- [ ] Verify warning severity is communicated by icon/text as well as color.

**Acceptance:** a driver can identify speed, current gear, and the next tutorial instruction at a glance during a stationary usability test.

### P1 — Settings and customization
- [ ] Group settings by task: Controls, Driving assists, Vehicle, World, Graphics & audio.
- [ ] Explain technical settings with short plain-language helper text and reset affordances.
- [ ] Show saved/unsaved state and provide a clear restore-default action.
- [ ] Keep vehicle customization preview, selected value, and applied value visually distinct.

**Acceptance:** users can find steering sensitivity and graphics quality without guessing which settings tab contains them.

### P2 — Polish and accessibility
- [ ] Audit contrast for muted text, disabled controls, selected states, and warning colors.
- [ ] Check keyboard-only navigation and focus order in showroom, HUD, dialogs, and settings.
- [ ] Check screen-reader labels and live announcements for gear, tutorial progress, and important errors.
- [ ] Test reduced motion and browser zoom/text scaling.
- [ ] Standardize spacing, typography, button heights, and icon labels in a documented design token sheet.

## Proposed information architecture

- **Home / Showroom:** Garage, Stage, World, Setup; one primary Start Driving action.
- **Driving:** Road-first HUD, essential vehicle telemetry, touch cockpit, contextual lesson guidance.
- **Pause:** Resume, Restart, Controls, Settings, Return to showroom.
- **Settings:** Controls; Driving assists; Vehicle; World; Graphics & audio.
- **Results:** Outcome, key performance feedback, retry, continue, return.

This is a proposal for validation, not a mandate to remove existing screens or capabilities.

## Usability test plan

Recruit 5–8 people who have not used the current interface:
- 2 mobile beginners (touch only)
- 2 mobile users familiar with racing games
- 1–2 desktop/gamepad users
- 1–2 advanced sim/wheel users

Ask each person to:
1. Find and start the beginner tutorial.
2. Identify clutch, brake, and throttle.
3. Complete or retry the first lesson.
4. Pause and resume.
5. Change camera view.
6. Find steering sensitivity and graphics quality.
7. Return to the showroom and select another car.

Record task completion, time, wrong taps, help requests, perceived confidence (1–5), and device/viewport. Do not treat preference comments alone as proof of usability.

## Definition of done

- A backlog item has a user problem, acceptance criteria, and an owner.
- Design changes are reviewed against desktop and mobile viewport examples.
- Existing driving, showroom, VR, wheel, and customization flows are not regressed.
- Automated tests and production build pass.
- Touch flows are tested on real Android hardware; keyboard and screen-reader checks are documented.
- No claim of usability improvement is made until task-based testing supports it.

## Sprint execution sequence

1. **Discover:** baseline audit and first-session walkthrough.
2. **Define:** prioritize P0 journeys and acceptance criteria.
3. **Design:** wireframe the first-run choice, mobile driving HUD, and pause/settings hierarchy.
4. **Build:** implement one vertical slice at a time behind existing state boundaries.
5. **Validate:** automated regression plus task-based mobile usability tests.
6. **Review:** keep, revise, or revert based on observed results; then pull the next backlog item.

## Out of scope for this design sprint

No driving physics changes, vehicle balance changes, feature removals, or wholesale visual rebrand. The aim is to improve clarity and usability around the existing simulator.
