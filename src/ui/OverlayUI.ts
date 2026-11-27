import {
  CAR_ORDER,
  CAR_PRESETS,
  DEFAULT_CAR,
  GEAR_LABELS,
  SCENARIO_PRESETS,
  WEATHER_PRESETS,
} from '../constants';
import {
  createGearIndicatorAlertTracker,
  evaluateGearIndicatorAlert,
  resetGearIndicatorAlertTracker,
} from '../sim/gearIndicatorAlert';
import type {ConnectedGamepadInfo} from '../systems/InputManager';
import type {
  BackgroundId,
  CarId,
  CarPreset,
  ControlInputs,
  DrivetrainState,
  GameState,
  Gear,
  RaceOpponentClass,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
  SessionReport,
  TutorialStep,
  WeatherId,
  WheelCalibration,
} from '../types';
import {BACKGROUND_ORDER, BACKGROUND_PRESETS} from '../world/backgrounds';
import {
  DEFAULT_RACE_TRACK_ID,
  RACE_TRACK_ORDER,
  RACE_TRACK_PRESETS,
} from '../world/raceTracks';
import {
  DEFAULT_TRAFFIC_COUNT,
  MAX_TRAFFIC_VEHICLES,
  clampTrafficVehicleCount,
} from '../world/trafficFlow';
import {
  TRACK_MAP_VIEWBOX_HEIGHT,
  TRACK_MAP_VIEWBOX_WIDTH,
  buildTrackOutlineSvgPath,
  computeTrackMapViewBox,
  formatTrackMapViewBox,
  getTrackStartLineSegment,
  sampleTrackCircuitPoint,
  type TrackMapSnapshot,
  type TrackMapZoomMode,
} from '../world/trackMap';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface OverlayActions {
  onStartDriving: () => void;
  onEnterVR: () => void;
  onSelectCar: (id: CarId) => void;
  onSelectScenario: (id: ScenarioId) => void;
  onSelectRaceTrack: (id: RaceTrackId) => void;
  onSelectRaceOpponentClass: (cls: RaceOpponentClass) => void;
  onSelectWeather: (id: WeatherId) => void;
  onSelectBackground: (id: BackgroundId) => void;
  onResetAutoSky: () => void;
  onTrafficDensityChange: (count: number) => void;
  onRotateShowroom: (deltaRad: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onEndSession: () => void;
  onReturnToTitle: () => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onIgnition: () => void;
  onHandbrakeToggle: () => void;
  onToggleSignal: (side: 'left' | 'right') => void;
  onHorn: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onSetGear: (gear: Gear) => void;
  onPrecisionClutchInput: (clutchDepressed: number | null) => void;
  onOpenCalibration: () => void;
  onSaveCalibration: (cal: WheelCalibration) => void;
  onResetCalibration: () => WheelCalibration;
  getCalibration: () => WheelCalibration;
  listGamepads: () => ConnectedGamepadInfo[];
  onResetTutorialStep: () => void;
}

export class OverlayUI {
  private root: HTMLElement;
  private actions: OverlayActions;

  // Title showroom refs
  private titleCarButtons = new Map<CarId, HTMLButtonElement>();
  private titleScenarioButtons = new Map<ScenarioId, HTMLButtonElement>();
  private titleRaceTrackButtons = new Map<RaceTrackId, HTMLButtonElement>();
  private titleRaceClassButtons = new Map<RaceOpponentClass, HTMLButtonElement>();
  private titleWeatherButtons = new Map<WeatherId, HTMLButtonElement>();
  private titleBackgroundButtons = new Map<BackgroundId, HTMLButtonElement>();
  private raceConfigPanelEl!: HTMLElement;
  private configColEl!: HTMLElement;
  private garageSearchEl!: HTMLInputElement;
  private garageSearchClearBtn!: HTMLButtonElement;
  private garageCountEl!: HTMLElement;
  private garageEmptyEl!: HTMLElement;
  private bgSyncBtnEl!: HTMLButtonElement;
  private activeGarageFilter: 'all' | 'Hypercar' | 'Supercar' | 'Luxury' = 'all';
  private hasInitializedCarScroll = false;

  // Selected vehicle spotlight refs
  private spotAccentEl!: HTMLElement;
  private spotPreviewEl!: HTMLElement;
  private spotCategoryEl!: HTMLElement;
  private spotNameEl!: HTMLElement;
  private spotSummaryEl!: HTMLElement;
  private spotPowerEl!: HTMLElement;
  private spotTorqueEl!: HTMLElement;
  private spotZeroToHundredEl!: HTMLElement;
  private spotTopSpeedEl!: HTMLElement;

  // HUD quick-switch & settings drawer refs
  private hudScenarioButtons = new Map<ScenarioId, HTMLButtonElement>();
  private hudWeatherButtons = new Map<WeatherId, HTMLButtonElement>();
  private hudCarSelectEl!: HTMLSelectElement;
  private hudBgSelectEl!: HTMLSelectElement;
  private hudBgSyncBtnEl!: HTMLButtonElement;
  private hudRaceSettingsEl!: HTMLElement;
  private hudRaceTrackSelectEl!: HTMLSelectElement;
  private hudRaceClassSelectEl!: HTMLSelectElement;
  private hudTrafficRowEl!: HTMLElement;
  private hudContextPillEl!: HTMLElement;
  private currentScenarioId: ScenarioId = 'tutorial';
  private currentRaceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private currentRaceOpponentClass: RaceOpponentClass = 'mixed';
  private currentWeatherId: WeatherId = 'clear';
  private hudTrafficSlider!: HTMLInputElement;
  private hudTrafficValEl!: HTMLElement;
  private hudWorldDrawerEl!: HTMLElement;
  private hudWorldToggleBtn!: HTMLButtonElement;
  private worldDrawerOpen = false;
  private hudEl!: HTMLElement;
  private hudBottomDockEl!: HTMLElement;
  private hudControlsToggleBtn!: HTMLButtonElement;
  private controlsDockOpen = false;
  private vrButtonTitle!: HTMLButtonElement;
  private vrButtonHud!: HTMLButtonElement;

  // Live HUD refs (updated at ~25Hz without innerHTML rebuilds)
  private hudSpeedEl!: HTMLElement;
  private hudSpeedLimitEl!: HTMLElement;
  private hudGearEl!: HTMLElement;
  private gearAlertTracker = createGearIndicatorAlertTracker();
  private hudShiftArrowEl!: HTMLElement;
  private hudRpmEl!: HTMLElement;
  private hudRpmEcoBandEl!: HTMLElement;
  private hudRpmRedBandEl!: HTMLElement;
  private hudRpmFillEl!: HTMLElement;
  private hudFuelEl!: HTMLElement;
  private hudGradeEl!: HTMLElement;
  private hudDistEl!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private hudAssistEl!: HTMLElement;
  private hudShiftStatusEl!: HTMLElement;
  private hudStep1El!: HTMLElement;
  private hudStep2El!: HTMLElement;
  private hudStep3El!: HTMLElement;
  private hudGateButtons = new Map<Gear, HTMLButtonElement>();
  private hudHoldClutchBtn!: HTMLButtonElement;
  private clutchHoldActive = false;
  private hudClutchSlider!: HTMLInputElement;
  private hudClutchPadEl!: HTMLElement;
  private hudBrakePadEl!: HTMLElement;
  private hudThrottlePadEl!: HTMLElement;
  private hudClutchPctEl!: HTMLElement;
  private hudBrakePctEl!: HTMLElement;
  private hudThrottlePctEl!: HTMLElement;
  private hudClutchStateEl!: HTMLElement;
  private hudIgnitionBtn!: HTMLButtonElement;
  private hudHandbrakeBtn!: HTMLButtonElement;
  private hudSignalLeftBtn!: HTMLButtonElement;
  private hudSignalRightBtn!: HTMLButtonElement;
  private hudMuteBtn!: HTMLButtonElement;
  private hudAlertBannerEl!: HTMLElement;

  // Overhead track minimap refs
  private hudMapContainerEl!: HTMLElement;
  private hudMapSvgEl!: SVGSVGElement;
  private hudMapProgressEl!: HTMLElement;
  private hudMapZoomBtnEl!: HTMLButtonElement;
  private hudMapTrackShoulderEl!: SVGPathElement;
  private hudMapTrackRoadEl!: SVGPathElement;
  private hudMapTrackCenterEl!: SVGPathElement;
  private hudMapStartLineEl!: SVGLineElement;
  private hudMapSignalsGroupEl!: SVGGElement;
  private hudMapTrafficGroupEl!: SVGGElement;
  private hudMapPlayerEl!: SVGGElement;
  private hudMapPlayerChevronEl!: SVGPolygonElement;
  private hudMapPlayerHaloEl!: SVGCircleElement;
  private mapSignalNodes: SVGElement[] = [];
  private mapTrafficNodes: SVGCircleElement[] = [];
  private renderedMapKey: string | null = null;
  private renderedMapScenario: ScenarioId = 'tutorial';
  private renderedMapTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private mapZoomMode: TrackMapZoomMode = 'full';
  private lastTrackMapSnapshot: TrackMapSnapshot | null = null;

  // Tutorial banner refs
  private tutorialBoxEl!: HTMLElement;
  private tutorialStepLabelEl!: HTMLElement;
  private tutorialMetricEl!: HTMLElement;
  private tutorialTitleEl!: HTMLElement;
  private tutorialInstructionEl!: HTMLElement;
  private tutorialHintEl!: HTMLElement;
  private tutorialProgressFillEl!: HTMLElement;

  // Race telemetry banner refs
  private raceBannerEl!: HTMLElement;
  private raceLightEls: HTMLElement[] = [];
  private raceCountdownBadgeEl!: HTMLElement;
  private raceTrackNameEl!: HTMLElement;
  private raceClassPillEl!: HTMLElement;
  private racePosEl!: HTMLElement;
  private raceLapEl!: HTMLElement;
  private raceLapTimeEl!: HTMLElement;
  private raceBestLapEl!: HTMLElement;
  private raceCornerNameEl!: HTMLElement;
  private raceCornerAdvEl!: HTMLElement;

  // Modals
  private pauseEl!: HTMLElement;
  private reportEl!: HTMLElement;
  private calibrationEl!: HTMLElement;
  private calLiveGamepadsEl!: HTMLElement;
  private calPollTimer: number | null = null;
  private activeCalibrationDraft: WheelCalibration;

  private lastHudUpdateMs = 0;

  constructor(container: HTMLElement, actions: OverlayActions) {
    this.root = container;
    this.actions = actions;
    this.activeCalibrationDraft = actions.getCalibration();
    this.buildDom();
    this.setGameState('title');
  }

  private buildDom(): void {
    this.root.innerHTML = '';

    // =========================================================================
    // 1. SPATIAL SHOWROOM LAUNCHER (Title State)
    // =========================================================================
    const titleScreen = document.createElement('section');
    titleScreen.className = 'cc-title-screen';
    titleScreen.setAttribute('aria-label', 'ClutchCraft XR Showroom');

    const titleShell = document.createElement('div');
    titleShell.className = 'cc-title-shell';

    // Top 3-zone showroom bar
    const topBar = document.createElement('header');
    topBar.className = 'cc-topbar';
    topBar.innerHTML = `
      <div class="cc-brand">
        <svg class="cc-logo-svg" viewBox="0 0 64 64" width="34" height="34" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="14" fill="#09101d" stroke="#38bdf8" stroke-width="2.5"/>
          <path d="M20 20v24M32 20v24M44 20v13M20 32h24" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="20" cy="20" r="3.2" fill="#10b981"/>
          <circle cx="32" cy="20" r="3.2" fill="#38bdf8"/>
          <circle cx="44" cy="20" r="3.2" fill="#38bdf8"/>
          <circle cx="44" cy="44" r="3.2" fill="#f59e0b"/>
        </svg>
        <span class="cc-brand-wordmark">ClutchCraft <span class="cc-accent">XR</span></span>
      </div>
      <nav class="cc-topbar-nav" aria-label="Showroom sections">
        <a href="#cc-garage-section">Garage</a>
        <a href="#cc-scenario-section">Scenarios</a>
        <a href="#cc-env-section">Environment</a>
        <a href="#cc-controls-section">Controls</a>
      </nav>
      <div class="cc-topbar-cta">
        <button type="button" class="cc-btn cc-btn-primary" data-start="true">Start Driving</button>
      </div>
    `;
    topBar
      .querySelector('[data-start="true"]')!
      .addEventListener('click', () => this.actions.onStartDriving());

    const navLinks = Array.from(
      topBar.querySelectorAll<HTMLAnchorElement>('.cc-topbar-nav a')
    );
    let highlightTimer: number | null = null;
    navLinks.forEach((link) => {
      link.addEventListener('click', (ev) => {
        ev.preventDefault();
        const targetId = link.getAttribute('href')?.replace(/^#/, '');
        if (!targetId) return;
        const targetEl = document.getElementById(targetId);
        if (!targetEl) return;
        navLinks.forEach((l) => l.classList.toggle('is-active', l === link));
        targetEl.scrollIntoView({behavior: 'smooth', block: 'nearest'});
        document
          .querySelectorAll('.is-nav-highlight')
          .forEach((el) => el.classList.remove('is-nav-highlight'));
        targetEl.classList.add('is-nav-highlight');
        if (highlightTimer !== null) window.clearTimeout(highlightTimer);
        highlightTimer = window.setTimeout(() => {
          targetEl.classList.remove('is-nav-highlight');
          highlightTimer = null;
        }, 1200);
      });
    });

    titleShell.appendChild(topBar);

    const showroomSplit = document.createElement('div');
    showroomSplit.className = 'cc-showroom-split';

    // LEFT COLUMN: 30-CAR GARAGE BROWSER
    const garageCol = document.createElement('div');
    garageCol.className = 'cc-showroom-garage';
    garageCol.id = 'cc-garage-section';

    const hyperCount = CAR_ORDER.filter(
      (id) => CAR_PRESETS[id].category === 'Hypercar'
    ).length;
    const superCount = CAR_ORDER.filter(
      (id) => CAR_PRESETS[id].category === 'Supercar'
    ).length;
    const luxuryCount = CAR_ORDER.filter(
      (id) => CAR_PRESETS[id].category === 'Luxury'
    ).length;

    const garageHead = document.createElement('div');
    garageHead.className = 'cc-garage-head';

    const garageHeading = document.createElement('div');
    garageHeading.className = 'cc-garage-title-group';
    garageHeading.innerHTML = `
      <div class="cc-garage-title-row">
        <h1 class="cc-showroom-title">Select Vehicle</h1>
        <span class="cc-garage-count" data-ref="garageCount">${CAR_ORDER.length} / ${CAR_ORDER.length}</span>
      </div>
      <p class="cc-showroom-sub">${CAR_ORDER.length} manual-transmission hypercars, supercars &amp; luxury grand tourers</p>
    `;
    this.garageCountEl = garageHeading.querySelector('[data-ref="garageCount"]')!;

    const filterGroup = document.createElement('div');
    filterGroup.className = 'cc-segmented';
    filterGroup.setAttribute('role', 'group');
    filterGroup.setAttribute('aria-label', 'Filter garage by category');

    type GarageFilter = 'all' | 'Hypercar' | 'Supercar' | 'Luxury';
    const filterButtons = new Map<GarageFilter, HTMLButtonElement>();
    const filterDefs: Array<{key: GarageFilter; label: string}> = [
      {key: 'all', label: `All (${CAR_ORDER.length})`},
      {key: 'Hypercar', label: `Hypercars (${hyperCount})`},
      {key: 'Supercar', label: `Supercars (${superCount})`},
      {key: 'Luxury', label: `Luxury (${luxuryCount})`},
    ];

    const applyGarageFilters = () => {
      const query = this.garageSearchEl.value.trim().toLowerCase();
      this.garageSearchClearBtn.hidden = query.length === 0;
      let visibleCount = 0;
      for (const [k, fbtn] of filterButtons.entries()) {
        const active = k === this.activeGarageFilter;
        fbtn.classList.toggle('is-active', active);
        fbtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      for (const [id, cbtn] of this.titleCarButtons.entries()) {
        const car = CAR_PRESETS[id];
        const catMatch =
          this.activeGarageFilter === 'all' ||
          car.category === this.activeGarageFilter;
        const textMatch =
          query.length === 0 ||
          car.name.toLowerCase().includes(query) ||
          car.shortName.toLowerCase().includes(query) ||
          car.engineLabel.toLowerCase().includes(query) ||
          car.category.toLowerCase().includes(query);
        const match = catMatch && textMatch;
        cbtn.hidden = !match;
        if (match) visibleCount++;
      }
      this.garageCountEl.textContent = `${visibleCount} / ${CAR_ORDER.length}`;
      this.garageEmptyEl.hidden = visibleCount > 0;
    };

    const resetGarageFilters = () => {
      this.activeGarageFilter = 'all';
      this.garageSearchEl.value = '';
      applyGarageFilters();
    };

    filterDefs.forEach(({key, label}) => {
      const fbtn = document.createElement('button');
      fbtn.type = 'button';
      fbtn.className = `cc-seg-btn${key === 'all' ? ' is-active' : ''}`;
      fbtn.textContent = label;
      fbtn.setAttribute('aria-pressed', key === 'all' ? 'true' : 'false');
      fbtn.addEventListener('click', () => {
        this.activeGarageFilter = key;
        applyGarageFilters();
      });
      filterGroup.appendChild(fbtn);
      filterButtons.set(key, fbtn);
    });

    const toolbarRow = document.createElement('div');
    toolbarRow.className = 'cc-garage-toolbar';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'cc-garage-search-wrap';

    this.garageSearchEl = document.createElement('input');
    this.garageSearchEl.type = 'text';
    this.garageSearchEl.className = 'cc-garage-search';
    this.garageSearchEl.placeholder = 'Search model or engine (e.g. V12, Porsche, Rolls)...';
    this.garageSearchEl.setAttribute('aria-label', 'Search vehicles');
    this.garageSearchEl.addEventListener('input', applyGarageFilters);
    this.garageSearchEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && this.garageSearchEl.value.length > 0) {
        ev.preventDefault();
        ev.stopPropagation();
        this.garageSearchEl.value = '';
        applyGarageFilters();
      }
    });

    this.garageSearchClearBtn = document.createElement('button');
    this.garageSearchClearBtn.type = 'button';
    this.garageSearchClearBtn.className = 'cc-search-clear-btn';
    this.garageSearchClearBtn.setAttribute('aria-label', 'Clear vehicle search');
    this.garageSearchClearBtn.textContent = '×';
    this.garageSearchClearBtn.hidden = true;
    this.garageSearchClearBtn.addEventListener('click', () => {
      this.garageSearchEl.value = '';
      applyGarageFilters();
      this.garageSearchEl.focus();
    });

    searchWrap.append(this.garageSearchEl, this.garageSearchClearBtn);
    toolbarRow.append(filterGroup, searchWrap);
    garageHead.append(garageHeading, toolbarRow);
    garageCol.appendChild(garageHead);

    const carGrid = document.createElement('div');
    carGrid.className = 'cc-garage-grid';
    carGrid.setAttribute('data-testid', 'garage-grid');
    CAR_ORDER.forEach((id) => {
      const car = CAR_PRESETS[id];
      const paintCss = `#${car.paintHex.toString(16).padStart(6, '0')}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-car-card';
      btn.dataset.car = id;
      btn.style.setProperty('--car-accent', car.accentHex);
      btn.innerHTML = `
        <div class="cc-car-top">
          <span class="cc-car-meta">${escapeHtml(car.category)} · ${car.powerHp} hp</span>
          <span class="cc-car-swatch" style="background:${paintCss}"></span>
        </div>
        <div class="cc-car-preview" aria-hidden="true">${buildCarProfileSvg(car)}</div>
        <div class="cc-car-name">${escapeHtml(car.shortName)}</div>
        <div class="cc-car-engine">${escapeHtml(car.engineLabel)}</div>
        <div class="cc-car-specs">${car.topSpeedKmh} km/h · 0–100 in ${car.zeroToHundredSec}s</div>
      `;
      btn.addEventListener('click', () => this.actions.onSelectCar(id));
      carGrid.appendChild(btn);
      this.titleCarButtons.set(id, btn);
    });
    garageCol.appendChild(carGrid);

    this.garageEmptyEl = document.createElement('div');
    this.garageEmptyEl.className = 'cc-garage-empty';
    this.garageEmptyEl.hidden = true;
    this.garageEmptyEl.innerHTML = `
      <p>No vehicles match your current filter.</p>
      <button type="button" class="cc-btn cc-btn-secondary cc-btn-sm" data-action="resetFilters">Show All ${CAR_ORDER.length} Vehicles</button>
    `;
    this.garageEmptyEl
      .querySelector('[data-action="resetFilters"]')!
      .addEventListener('click', resetGarageFilters);
    garageCol.appendChild(this.garageEmptyEl);

    // CENTER STAGE: TRANSPARENT 3D SHOWROOM VIEWPORT + BOTTOM SPOTLIGHT BAR
    const stageCol = document.createElement('div');
    stageCol.className = 'cc-showroom-stage';
    stageCol.setAttribute('data-testid', 'showroom-stage');

    const stageViewport = document.createElement('div');
    stageViewport.className = 'cc-stage-viewport';
    stageViewport.setAttribute('role', 'region');
    stageViewport.setAttribute('aria-label', 'Interactive 3D vehicle preview');
    stageViewport.innerHTML = `<span class="cc-stage-hint">Drag to rotate 360°</span>`;

    let draggingStage = false;
    let lastStageX = 0;
    stageViewport.addEventListener('pointerdown', (ev) => {
      draggingStage = true;
      lastStageX = ev.clientX;
      stageViewport.classList.add('is-dragging');
      stageViewport.setPointerCapture?.(ev.pointerId);
    });
    stageViewport.addEventListener('pointermove', (ev) => {
      if (!draggingStage) return;
      const dx = ev.clientX - lastStageX;
      lastStageX = ev.clientX;
      if (Math.abs(dx) > 0) {
        this.actions.onRotateShowroom(dx * 0.01);
      }
    });
    const endStageDrag = (ev: PointerEvent) => {
      if (!draggingStage) return;
      draggingStage = false;
      stageViewport.classList.remove('is-dragging');
      stageViewport.releasePointerCapture?.(ev.pointerId);
    };
    stageViewport.addEventListener('pointerup', endStageDrag);
    stageViewport.addEventListener('pointercancel', endStageDrag);

    // Selected Car Spotlight Card (anchored cleanly at bottom of center stage)
    const spotlight = document.createElement('div');
    spotlight.className = 'cc-car-spotlight';
    spotlight.innerHTML = `
      <div class="cc-spot-head">
        <div class="cc-spot-preview" data-ref="spotPreview" aria-hidden="true"></div>
        <div class="cc-spot-titles">
          <div class="cc-spot-cat-row">
            <span class="cc-spot-swatch" data-ref="spotAccent"></span>
            <span class="cc-spot-cat" data-ref="spotCategory">Hypercar · 6.0L Twin-Turbo V12</span>
          </div>
          <h2 class="cc-spot-name" data-ref="spotName">Pagani Utopia V12</h2>
        </div>
      </div>
      <p class="cc-spot-summary" data-ref="spotSummary"></p>
      <div class="cc-spot-metrics">
        <div class="cc-spot-stat"><span>Power</span><strong data-ref="spotPower">864 hp</strong></div>
        <div class="cc-spot-stat"><span>Torque</span><strong data-ref="spotTorque">920 Nm</strong></div>
        <div class="cc-spot-stat"><span>0–100</span><strong data-ref="spotZero">2.8 s</strong></div>
        <div class="cc-spot-stat"><span>Top Speed</span><strong data-ref="spotTop">375 km/h</strong></div>
      </div>
    `;
    this.spotPreviewEl = spotlight.querySelector('[data-ref="spotPreview"]')!;
    this.spotAccentEl = spotlight.querySelector('[data-ref="spotAccent"]')!;
    this.spotCategoryEl = spotlight.querySelector('[data-ref="spotCategory"]')!;
    this.spotNameEl = spotlight.querySelector('[data-ref="spotName"]')!;
    this.spotSummaryEl = spotlight.querySelector('[data-ref="spotSummary"]')!;
    this.spotPowerEl = spotlight.querySelector('[data-ref="spotPower"]')!;
    this.spotTorqueEl = spotlight.querySelector('[data-ref="spotTorque"]')!;
    this.spotZeroToHundredEl = spotlight.querySelector('[data-ref="spotZero"]')!;
    this.spotTopSpeedEl = spotlight.querySelector('[data-ref="spotTop"]')!;
    stageCol.append(stageViewport, spotlight);

    // RIGHT COLUMN: SCENARIO + ATMOSPHERE + WEATHER + ACTIONS
    const configCol = document.createElement('div');
    configCol.className = 'cc-showroom-config';
    this.configColEl = configCol;

    // Scenario Selector
    const scenSection = document.createElement('div');
    scenSection.className = 'cc-config-section';
    scenSection.id = 'cc-scenario-section';
    const scenLabel = document.createElement('div');
    scenLabel.className = 'cc-section-label';
    scenLabel.textContent = 'Training Scenario';
    scenSection.appendChild(scenLabel);

    const scenGrid = document.createElement('div');
    scenGrid.className = 'cc-scenario-grid';
    (Object.keys(SCENARIO_PRESETS) as ScenarioId[]).forEach((id) => {
      const preset = SCENARIO_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-choice-card';
      btn.dataset.scenario = id;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `
        <div class="cc-choice-head">
          <span class="cc-choice-title">${escapeHtml(preset.title)}</span>
          <span class="cc-choice-limit">${preset.speedLimitKmh} km/h</span>
        </div>
        <div class="cc-choice-sub">${escapeHtml(preset.subtitle)}</div>
        <div class="cc-choice-desc">${escapeHtml(preset.description)}</div>
      `;
      btn.addEventListener('click', () => this.actions.onSelectScenario(id));
      scenGrid.appendChild(btn);
      this.titleScenarioButtons.set(id, btn);
    });
    scenSection.appendChild(scenGrid);

    // 10 Real-World Race Circuits & AI Class Selector (shown when Race Circuit is active)
    this.raceConfigPanelEl = document.createElement('div');
    this.raceConfigPanelEl.className = 'cc-race-config-panel';
    this.raceConfigPanelEl.dataset.testid = 'race-config-panel';
    this.raceConfigPanelEl.hidden = true;

    const raceHead = document.createElement('div');
    raceHead.className = 'cc-section-head';
    raceHead.innerHTML = `
      <span class="cc-section-label">10 World Race Circuits</span>
      <span class="cc-garage-count">AI Grid · 8 Cars</span>
    `;

    const classBar = document.createElement('div');
    classBar.className = 'cc-segmented cc-race-class-bar';
    classBar.setAttribute('role', 'group');
    classBar.setAttribute('aria-label', 'AI opponent class');
    const classDefs: Array<{key: RaceOpponentClass; label: string}> = [
      {key: 'mixed', label: 'Mixed All'},
      {key: 'Hypercar', label: 'Hypercars'},
      {key: 'Supercar', label: 'Supercars'},
      {key: 'Luxury', label: 'Luxury GT'},
    ];
    classDefs.forEach(({key, label}) => {
      const cbtn = document.createElement('button');
      cbtn.type = 'button';
      cbtn.className = `cc-seg-btn${key === 'mixed' ? ' is-active' : ''}`;
      cbtn.dataset.raceClass = key;
      cbtn.textContent = label;
      cbtn.setAttribute('aria-pressed', key === 'mixed' ? 'true' : 'false');
      cbtn.addEventListener('click', () => this.actions.onSelectRaceOpponentClass(key));
      classBar.appendChild(cbtn);
      this.titleRaceClassButtons.set(key, cbtn);
    });

    const trackGrid = document.createElement('div');
    trackGrid.className = 'cc-race-track-grid';
    trackGrid.setAttribute('data-testid', 'race-track-grid');
    RACE_TRACK_ORDER.forEach((trackId, idx) => {
      const t = RACE_TRACK_PRESETS[trackId];
      const tbtn = document.createElement('button');
      tbtn.type = 'button';
      tbtn.className = 'cc-track-card';
      tbtn.dataset.track = trackId;
      tbtn.setAttribute('aria-pressed', 'false');
      tbtn.innerHTML = `
        <div class="cc-track-top">
          <span class="cc-track-rank">#${idx + 1}</span>
          <span class="cc-track-country">${escapeHtml(t.country)}</span>
        </div>
        <div class="cc-track-name">${escapeHtml(t.shortName)}</div>
        <div class="cc-track-stats">${t.realLengthKm.toFixed(2)} km · ${t.cornerCount}T · ${t.elevationGainM}m↑</div>
      `;
      tbtn.title = `${t.name} — ${t.famousCorners}`;
      tbtn.addEventListener('click', () => this.actions.onSelectRaceTrack(trackId));
      trackGrid.appendChild(tbtn);
      this.titleRaceTrackButtons.set(trackId, tbtn);
    });

    this.raceConfigPanelEl.append(raceHead, classBar, trackGrid);
    scenSection.appendChild(this.raceConfigPanelEl);
    configCol.appendChild(scenSection);

    // Environment & Weather Section
    const envSection = document.createElement('div');
    envSection.className = 'cc-config-section';
    envSection.id = 'cc-env-section';

    const bgHeadRow = document.createElement('div');
    bgHeadRow.className = 'cc-section-head';
    const bgLabel = document.createElement('div');
    bgLabel.className = 'cc-section-label';
    bgLabel.textContent = 'Environment & Sky';
    this.bgSyncBtnEl = document.createElement('button');
    this.bgSyncBtnEl.type = 'button';
    this.bgSyncBtnEl.className = 'cc-mini-btn cc-sync-sky-btn';
    this.bgSyncBtnEl.textContent = 'Sync to Scenario';
    this.bgSyncBtnEl.title = 'Restore scenario-matched sky & lighting';
    this.bgSyncBtnEl.hidden = true;
    this.bgSyncBtnEl.addEventListener('click', () => this.actions.onResetAutoSky());
    bgHeadRow.append(bgLabel, this.bgSyncBtnEl);
    envSection.appendChild(bgHeadRow);

    const bgRow = document.createElement('div');
    bgRow.className = 'cc-bg-row';
    bgRow.setAttribute('data-testid', 'background-grid');
    BACKGROUND_ORDER.forEach((id) => {
      const bg = BACKGROUND_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-bg-btn';
      btn.dataset.background = id;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `
        <span class="cc-bg-swatch" style="background:${bg.previewGradient}"></span>
        <span class="cc-bg-meta">
          <span class="cc-bg-name">${escapeHtml(bg.label)}</span>
          <span class="cc-bg-sub">${escapeHtml(bg.subtitle)}</span>
        </span>
      `;
      btn.addEventListener('click', () => this.actions.onSelectBackground(id));
      bgRow.appendChild(btn);
      this.titleBackgroundButtons.set(id, btn);
    });
    envSection.appendChild(bgRow);

    const weatherLabel = document.createElement('div');
    weatherLabel.className = 'cc-section-label';
    weatherLabel.textContent = 'Road Surface & Weather';
    envSection.appendChild(weatherLabel);

    const weatherRow = document.createElement('div');
    weatherRow.className = 'cc-weather-row';
    (Object.keys(WEATHER_PRESETS) as WeatherId[]).forEach((id) => {
      const w = WEATHER_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-weather-btn';
      btn.dataset.weather = id;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `
        <span class="cc-w-name">${escapeHtml(w.label)}</span>
        <span class="cc-w-grip">Grip ${Math.round(w.gripMultiplier * 100)}%</span>
      `;
      btn.addEventListener('click', () => this.actions.onSelectWeather(id));
      weatherRow.appendChild(btn);
      this.titleWeatherButtons.set(id, btn);
    });
    envSection.appendChild(weatherRow);
    configCol.appendChild(envSection);

    // Controls Legend & Secondary Actions
    const controlsFooter = document.createElement('div');
    controlsFooter.className = 'cc-config-footer';
    controlsFooter.id = 'cc-controls-section';

    const hintLine = document.createElement('p');
    hintLine.className = 'cc-controls-hint';
    hintLine.innerHTML =
      '<strong>Controls:</strong> <code>I</code> Ignition · <code>Shift</code>/<code>C</code> Clutch · <code>Q</code>/<code>Scroll</code> Bite · <code>U</code> Up · <code>1–6/E/R/V</code> Gears · <code>W/S</code> Gas/Brake · <code>A/D</code> Steer · <code>Z/X</code> Signal · <code>H</code> Horn';

    const secondaryActions = document.createElement('div');
    secondaryActions.className = 'cc-title-actions';

    const launchBtnSecondary = document.createElement('button');
    launchBtnSecondary.type = 'button';
    launchBtnSecondary.className = 'cc-btn cc-btn-primary cc-btn-launch';
    launchBtnSecondary.textContent = 'Enter Cockpit';
    launchBtnSecondary.addEventListener('click', () => this.actions.onStartDriving());

    const calBtn = document.createElement('button');
    calBtn.type = 'button';
    calBtn.className = 'cc-btn cc-btn-secondary';
    calBtn.textContent = 'Wheel & Pedals';
    calBtn.setAttribute('aria-label', 'Wheel & Pedals Setup');
    calBtn.addEventListener('click', () => this.actions.onOpenCalibration());

    this.vrButtonTitle = document.createElement('button');
    this.vrButtonTitle.type = 'button';
    this.vrButtonTitle.className = 'cc-btn cc-btn-vr';
    this.vrButtonTitle.textContent = 'Enter VR';
    this.vrButtonTitle.hidden = true;
    this.vrButtonTitle.addEventListener('click', () => this.actions.onEnterVR());

    secondaryActions.append(launchBtnSecondary, calBtn, this.vrButtonTitle);
    controlsFooter.append(hintLine, secondaryActions);
    configCol.appendChild(controlsFooter);

    showroomSplit.append(garageCol, stageCol, configCol);
    titleShell.appendChild(showroomSplit);
    titleScreen.appendChild(titleShell);
    this.root.appendChild(titleScreen);

    // =========================================================================
    // 2. PLAYING PERIMETER HUD (>=85% center viewport open to windshield)
    // =========================================================================
    const hud = document.createElement('div');
    hud.className = 'cc-hud';
    hud.dataset.controlsOpen = '0';
    this.hudEl = hud;

    // Top-left: Dedicated Driver Telemetry Cluster
    const topLeft = document.createElement('div');
    topLeft.className = 'cc-hud-topleft';
    const buildGroupOptions = (cat: 'Hypercar' | 'Supercar' | 'Luxury') =>
      CAR_ORDER.filter((id) => CAR_PRESETS[id].category === cat)
        .map((id) => {
          const c = CAR_PRESETS[id];
          return `<option value="${id}">${escapeHtml(c.shortName)} (${c.powerHp} hp)</option>`;
        })
        .join('');
    const carOptionsHtml = `
      <optgroup label="Hypercars (${hyperCount})">${buildGroupOptions('Hypercar')}</optgroup>
      <optgroup label="Supercars (${superCount})">${buildGroupOptions('Supercar')}</optgroup>
      <optgroup label="Luxury (${luxuryCount})">${buildGroupOptions('Luxury')}</optgroup>
    `;

    topLeft.innerHTML = `
      <div class="cc-telemetry-card">
        <div class="cc-car-select-row">
          <select class="cc-car-select" data-ref="carSelect" aria-label="Select vehicle">
            ${carOptionsHtml}
          </select>
          <div class="cc-hud-context-pill" data-ref="hudContextPill">Academy · Clear Day</div>
        </div>
        <div class="cc-speed-gear-row">
          <div class="cc-speed-block">
            <span class="cc-speed-val" data-ref="speed">0</span>
            <div class="cc-speed-meta">
              <span class="cc-speed-unit">km/h</span>
              <span class="cc-speed-limit" data-ref="limit">LIMIT 50</span>
            </div>
          </div>
          <div class="cc-gear-block">
            <span class="cc-gear-val" data-ref="gear">N</span>
            <span class="cc-shift-arrow" data-ref="shiftArrow"></span>
          </div>
        </div>
        <div class="cc-rpm-row">
          <div class="cc-rpm-head">
            <span>RPM <strong data-ref="rpm">0</strong></span>
            <span data-ref="fuel">0.0 L/100</span>
            <span data-ref="grade">0.0%</span>
          </div>
          <div class="cc-rpm-track">
            <div class="cc-rpm-eco-band" data-ref="rpmEco"></div>
            <div class="cc-rpm-red-band" data-ref="rpmRed"></div>
            <div class="cc-rpm-fill" data-ref="rpmFill"></div>
          </div>
        </div>
        <div class="cc-meta-row">
          <span>Dist <strong data-ref="dist">0.00 km</strong></span>
          <span class="cc-assist-status" data-ref="assistStatus">READY</span>
          <span>Score <strong data-ref="score">100</strong></span>
        </div>
      </div>
    `;
    hud.appendChild(topLeft);

    // Top-center: Sleek Academy Lesson Guide (visible in tutorial)
    this.tutorialBoxEl = document.createElement('div');
    this.tutorialBoxEl.className = 'cc-tutorial-banner';
    this.tutorialBoxEl.innerHTML = `
      <div class="cc-tut-head">
        <span class="cc-tut-step" data-ref="tutStep">Step 1 of 5</span>
        <strong class="cc-tut-title" data-ref="tutTitle">Start the Engine</strong>
        <span class="cc-tut-metric" data-ref="tutMetric">Waiting</span>
        <button type="button" class="cc-mini-btn" data-ref="tutReset">Restart</button>
      </div>
      <div class="cc-tut-progress"><div class="cc-tut-progress-fill" data-ref="tutProg"></div></div>
      <div class="cc-tut-inst" data-ref="tutInst"></div>
      <div class="cc-tut-hint" data-ref="tutHint"></div>
    `;
    hud.appendChild(this.tutorialBoxEl);

    // Top-center: Race Circuit Telemetry Banner (FIA 5-Light Start, Position, Lap & Corner Callout)
    this.raceBannerEl = document.createElement('div');
    this.raceBannerEl.className = 'cc-race-banner';
    this.raceBannerEl.setAttribute('data-testid', 'race-banner');
    this.raceBannerEl.hidden = true;
    this.raceBannerEl.innerHTML = `
      <div class="cc-race-head">
        <div class="cc-race-title-wrap">
          <span class="cc-race-track-name" data-ref="raceTrack">Spa-Francorchamps</span>
          <span class="cc-race-class-pill" data-ref="raceClassPill">Mixed Field</span>
        </div>
        <div class="cc-race-lights-wrap">
          <div class="cc-fia-lights" aria-label="FIA starting gantry lights">
            <span class="cc-fia-bulb"></span>
            <span class="cc-fia-bulb"></span>
            <span class="cc-fia-bulb"></span>
            <span class="cc-fia-bulb"></span>
            <span class="cc-fia-bulb"></span>
          </div>
          <span class="cc-race-status-badge" data-ref="raceCountdown">GRID READY</span>
        </div>
      </div>
      <div class="cc-race-metrics">
        <div class="cc-race-stat"><span>POS</span><strong data-ref="racePos">P9 / 9</strong></div>
        <div class="cc-race-stat"><span>LAP</span><strong data-ref="raceLap">1 / 3</strong></div>
        <div class="cc-race-stat"><span>TIME</span><strong data-ref="raceLapTime">0:00.0</strong></div>
        <div class="cc-race-stat"><span>BEST</span><strong data-ref="raceBestLap">--:--.-</strong></div>
      </div>
      <div class="cc-race-sector">
        <strong data-ref="raceCorner">La Source</strong>
        <span data-ref="raceCornerAdv">Hairpin · Heavy Braking</span>
      </div>
    `;
    this.raceLightEls = Array.from(this.raceBannerEl.querySelectorAll('.cc-fia-bulb'));
    this.raceCountdownBadgeEl = this.raceBannerEl.querySelector('[data-ref="raceCountdown"]')!;
    this.raceTrackNameEl = this.raceBannerEl.querySelector('[data-ref="raceTrack"]')!;
    this.raceClassPillEl = this.raceBannerEl.querySelector('[data-ref="raceClassPill"]')!;
    this.racePosEl = this.raceBannerEl.querySelector('[data-ref="racePos"]')!;
    this.raceLapEl = this.raceBannerEl.querySelector('[data-ref="raceLap"]')!;
    this.raceLapTimeEl = this.raceBannerEl.querySelector('[data-ref="raceLapTime"]')!;
    this.raceBestLapEl = this.raceBannerEl.querySelector('[data-ref="raceBestLap"]')!;
    this.raceCornerNameEl = this.raceBannerEl.querySelector('[data-ref="raceCorner"]')!;
    this.raceCornerAdvEl = this.raceBannerEl.querySelector('[data-ref="raceCornerAdv"]')!;
    hud.appendChild(this.raceBannerEl);

    // Top-right: Utility Bar + Live World & Traffic Control Card
    const topRightWrap = document.createElement('div');
    topRightWrap.className = 'cc-hud-topright-wrap';

    const topRight = document.createElement('div');
    topRight.className = 'cc-hud-topright';

    this.hudMuteBtn = document.createElement('button');
    this.hudMuteBtn.type = 'button';
    this.hudMuteBtn.className = 'cc-util-btn';
    this.hudMuteBtn.textContent = 'Audio On';
    this.hudMuteBtn.addEventListener('click', () => this.actions.onMuteToggle());

    const hudCalBtn = document.createElement('button');
    hudCalBtn.type = 'button';
    hudCalBtn.className = 'cc-util-btn';
    hudCalBtn.textContent = 'Wheel';
    hudCalBtn.addEventListener('click', () => this.actions.onOpenCalibration());

    this.vrButtonHud = document.createElement('button');
    this.vrButtonHud.type = 'button';
    this.vrButtonHud.className = 'cc-util-btn cc-util-vr';
    this.vrButtonHud.textContent = 'VR';
    this.vrButtonHud.hidden = true;
    this.vrButtonHud.addEventListener('click', () => this.actions.onEnterVR());

    this.hudWorldToggleBtn = document.createElement('button');
    this.hudWorldToggleBtn.type = 'button';
    this.hudWorldToggleBtn.className = 'cc-util-btn';
    this.hudWorldToggleBtn.textContent = 'Settings';
    this.hudWorldToggleBtn.setAttribute('aria-expanded', 'false');
    this.hudWorldToggleBtn.addEventListener('click', () => {
      this.worldDrawerOpen = !this.worldDrawerOpen;
      this.hudWorldDrawerEl.hidden = !this.worldDrawerOpen;
      this.hudWorldToggleBtn.classList.toggle('is-active', this.worldDrawerOpen);
      this.hudWorldToggleBtn.setAttribute(
        'aria-expanded',
        this.worldDrawerOpen ? 'true' : 'false'
      );
    });

    this.hudControlsToggleBtn = document.createElement('button');
    this.hudControlsToggleBtn.type = 'button';
    this.hudControlsToggleBtn.className = 'cc-util-btn';
    this.hudControlsToggleBtn.textContent = 'Controls';
    this.hudControlsToggleBtn.title = 'Toggle on-screen manual gearbox & pedal telemetry';
    this.hudControlsToggleBtn.setAttribute('aria-expanded', 'false');
    this.hudControlsToggleBtn.addEventListener('click', () => {
      this.controlsDockOpen = !this.controlsDockOpen;
      this.hudBottomDockEl.hidden = !this.controlsDockOpen;
      this.hudEl.dataset.controlsOpen = this.controlsDockOpen ? '1' : '0';
      this.hudControlsToggleBtn.classList.toggle('is-active', this.controlsDockOpen);
      this.hudControlsToggleBtn.setAttribute(
        'aria-expanded',
        this.controlsDockOpen ? 'true' : 'false'
      );
      this.hudControlsToggleBtn.blur();
    });

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'cc-util-btn';
    pauseBtn.textContent = 'Pause';
    pauseBtn.addEventListener('click', () => this.actions.onPauseToggle());

    const endBtn = document.createElement('button');
    endBtn.type = 'button';
    endBtn.className = 'cc-util-btn cc-util-accent';
    endBtn.textContent = 'End & Report';
    endBtn.addEventListener('click', () => this.actions.onEndSession());

    topRight.append(
      this.hudMuteBtn,
      hudCalBtn,
      this.vrButtonHud,
      this.hudControlsToggleBtn,
      this.hudWorldToggleBtn,
      pauseBtn,
      endBtn
    );

    // Compact Live Environment & Traffic Switcher Card (under top-right utility bar)
    const quickBar = document.createElement('div');
    quickBar.className = 'cc-quick-switchers';
    quickBar.hidden = !this.worldDrawerOpen;
    this.hudWorldDrawerEl = quickBar;

    const scenarioShortLabels: Record<ScenarioId, string> = {
      tutorial: 'Academy',
      city: 'City',
      hills: 'Hills',
      highway: 'Highway',
      race: 'Race',
    };
    const weatherShortLabels: Record<WeatherId, string> = {
      clear: 'Clear',
      rain: 'Rain',
      snow: 'Snow',
      fog: 'Fog',
    };

    const scenStrip = document.createElement('div');
    scenStrip.className = 'cc-quick-group cc-quick-group-5';
    (Object.keys(SCENARIO_PRESETS) as ScenarioId[]).forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-mini-btn';
      btn.textContent = scenarioShortLabels[id];
      btn.title = SCENARIO_PRESETS[id].title;
      btn.addEventListener('click', () => this.actions.onSelectScenario(id));
      scenStrip.appendChild(btn);
      this.hudScenarioButtons.set(id, btn);
    });

    const weatherStrip = document.createElement('div');
    weatherStrip.className = 'cc-quick-group';
    (Object.keys(WEATHER_PRESETS) as WeatherId[]).forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-mini-btn';
      btn.textContent = weatherShortLabels[id];
      btn.title = WEATHER_PRESETS[id].label;
      btn.addEventListener('click', () => this.actions.onSelectWeather(id));
      weatherStrip.appendChild(btn);
      this.hudWeatherButtons.set(id, btn);
    });

    const bgSelectRow = document.createElement('div');
    bgSelectRow.className = 'cc-bg-select-row';

    this.hudBgSelectEl = document.createElement('select');
    this.hudBgSelectEl.className = 'cc-bg-select';
    this.hudBgSelectEl.setAttribute('data-ref', 'bgSelect');
    this.hudBgSelectEl.setAttribute('aria-label', 'Select realistic background');
    this.hudBgSelectEl.innerHTML = BACKGROUND_ORDER.map((id) => {
      const bg = BACKGROUND_PRESETS[id];
      const shortSub = bg.subtitle.split('·')[0].trim();
      return `<option value="${id}">${escapeHtml(bg.label)} · ${escapeHtml(shortSub)}</option>`;
    }).join('');
    this.hudBgSelectEl.addEventListener('change', () => {
      this.actions.onSelectBackground(this.hudBgSelectEl.value as BackgroundId);
      this.hudBgSelectEl.blur();
    });

    this.hudBgSyncBtnEl = document.createElement('button');
    this.hudBgSyncBtnEl.type = 'button';
    this.hudBgSyncBtnEl.className = 'cc-mini-btn cc-sync-sky-btn';
    this.hudBgSyncBtnEl.textContent = 'Auto';
    this.hudBgSyncBtnEl.title = 'Restore scenario-matched sky & lighting';
    this.hudBgSyncBtnEl.hidden = true;
    this.hudBgSyncBtnEl.addEventListener('click', () => this.actions.onResetAutoSky());
    bgSelectRow.append(this.hudBgSelectEl, this.hudBgSyncBtnEl);

    const trafficRow = document.createElement('div');
    trafficRow.className = 'cc-traffic-slider-row';
    trafficRow.innerHTML = `
      <div class="cc-traffic-slider-head">
        <label class="cc-traffic-label" for="cc-traffic-density-slider">Traffic Density</label>
        <span class="cc-traffic-val" data-ref="trafficDensityVal">${DEFAULT_TRAFFIC_COUNT} cars · ${Math.round((DEFAULT_TRAFFIC_COUNT / MAX_TRAFFIC_VEHICLES) * 100)}%</span>
      </div>
      <input
        id="cc-traffic-density-slider"
        type="range"
        class="cc-traffic-range"
        min="0"
        max="${MAX_TRAFFIC_VEHICLES}"
        step="1"
        value="${DEFAULT_TRAFFIC_COUNT}"
        aria-label="Traffic density"
        data-ref="trafficDensitySlider"
      />
    `;
    this.hudTrafficSlider = trafficRow.querySelector(
      '[data-ref="trafficDensitySlider"]'
    )!;
    this.hudTrafficValEl = trafficRow.querySelector(
      '[data-ref="trafficDensityVal"]'
    )!;
    this.hudTrafficSlider.addEventListener('input', () => {
      const next = clampTrafficVehicleCount(
        Number(this.hudTrafficSlider.value),
        MAX_TRAFFIC_VEHICLES
      );
      this.setTrafficCount(next);
      this.actions.onTrafficDensityChange(next);
    });
    this.hudTrafficSlider.addEventListener('change', () => {
      this.hudTrafficSlider.blur();
    });

    const raceSettingsRow = document.createElement('div');
    raceSettingsRow.className = 'cc-race-settings-row';
    raceSettingsRow.hidden = true;
    const trackOptionsHtml = RACE_TRACK_ORDER.map((id, i) => {
      const t = RACE_TRACK_PRESETS[id];
      return `<option value="${id}">${i + 1}. ${escapeHtml(t.shortName)} (${t.country})</option>`;
    }).join('');
    raceSettingsRow.innerHTML = `
      <select class="cc-bg-select" data-ref="hudRaceTrackSelect" aria-label="Select race circuit">
        ${trackOptionsHtml}
      </select>
      <select class="cc-bg-select cc-race-class-select" data-ref="hudRaceClassSelect" aria-label="Select AI rival class">
        <option value="mixed">AI: Mixed All</option>
        <option value="Hypercar">AI: Hypercars</option>
        <option value="Supercar">AI: Supercars</option>
        <option value="Luxury">AI: Luxury GT</option>
      </select>
    `;
    this.hudRaceSettingsEl = raceSettingsRow;
    this.hudRaceTrackSelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceTrackSelect"]')!;
    this.hudRaceClassSelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceClassSelect"]')!;
    this.hudRaceTrackSelectEl.addEventListener('change', () => {
      this.actions.onSelectRaceTrack(this.hudRaceTrackSelectEl.value as RaceTrackId);
      this.hudRaceTrackSelectEl.blur();
    });
    this.hudRaceClassSelectEl.addEventListener('change', () => {
      this.actions.onSelectRaceOpponentClass(
        this.hudRaceClassSelectEl.value as RaceOpponentClass
      );
      this.hudRaceClassSelectEl.blur();
    });

    this.hudTrafficRowEl = trafficRow;
    quickBar.append(scenStrip, raceSettingsRow, weatherStrip, bgSelectRow, trafficRow);

    // Real-time Overhead Track Map (cc-map-container)
    this.hudMapContainerEl = document.createElement('div');
    this.hudMapContainerEl.className = 'cc-map-container';
    this.hudMapContainerEl.setAttribute('data-testid', 'cc-map-container');
    this.hudMapContainerEl.setAttribute('data-zoom', 'full');
    this.hudMapContainerEl.setAttribute('aria-label', 'Overhead track map');
    this.hudMapContainerEl.innerHTML = `
      <div class="cc-map-head">
        <div class="cc-map-head-left">
          <span class="cc-map-title">Track Map</span>
          <span class="cc-map-meta" data-ref="mapProgress">0 / 480 m</span>
        </div>
        <button
          type="button"
          class="cc-map-zoom-btn"
          data-ref="mapZoomBtn"
          data-mode="full"
          aria-pressed="false"
          aria-label="Toggle map zoom between Full Track and Vehicle Proximity"
          title="Switch to Vehicle Proximity view"
        >Full Track</button>
      </div>
      <svg
        class="cc-track-svg"
        viewBox="0 0 ${TRACK_MAP_VIEWBOX_WIDTH} ${TRACK_MAP_VIEWBOX_HEIGHT}"
        role="img"
        aria-label="Real-time overhead view of the driving track and vehicle location"
        data-ref="mapSvg"
      >
        <path class="cc-track-shoulder" data-ref="mapTrackShoulder" />
        <path class="cc-track-road" data-ref="mapTrackRoad" />
        <path class="cc-track-centerline" data-ref="mapTrackCenter" />
        <line class="cc-track-startline" data-ref="mapStartLine" />
        <g data-ref="mapSignals"></g>
        <g data-ref="mapTraffic"></g>
        <g class="cc-map-player" data-ref="mapPlayer" transform="translate(130 23) rotate(0)">
          <circle class="cc-map-player-halo" data-ref="mapPlayerHalo" r="8.5" />
          <polygon class="cc-map-player-chevron" data-ref="mapPlayerChevron" points="7,0 -4.8,-4.5 -2.4,0 -4.8,4.5" />
        </g>
      </svg>
    `;
    this.hudMapSvgEl = this.hudMapContainerEl.querySelector('[data-ref="mapSvg"]')!;
    this.hudMapProgressEl = this.hudMapContainerEl.querySelector('[data-ref="mapProgress"]')!;
    this.hudMapZoomBtnEl = this.hudMapContainerEl.querySelector('[data-ref="mapZoomBtn"]')!;
    this.hudMapTrackShoulderEl = this.hudMapContainerEl.querySelector('[data-ref="mapTrackShoulder"]')!;
    this.hudMapTrackRoadEl = this.hudMapContainerEl.querySelector('[data-ref="mapTrackRoad"]')!;
    this.hudMapTrackCenterEl = this.hudMapContainerEl.querySelector('[data-ref="mapTrackCenter"]')!;
    this.hudMapStartLineEl = this.hudMapContainerEl.querySelector('[data-ref="mapStartLine"]')!;
    this.hudMapSignalsGroupEl = this.hudMapContainerEl.querySelector('[data-ref="mapSignals"]')!;
    this.hudMapTrafficGroupEl = this.hudMapContainerEl.querySelector('[data-ref="mapTraffic"]')!;
    this.hudMapPlayerEl = this.hudMapContainerEl.querySelector('[data-ref="mapPlayer"]')!;
    this.hudMapPlayerHaloEl = this.hudMapContainerEl.querySelector('[data-ref="mapPlayerHalo"]')!;
    this.hudMapPlayerChevronEl = this.hudMapContainerEl.querySelector('[data-ref="mapPlayerChevron"]')!;

    this.hudMapZoomBtnEl.addEventListener('click', () => {
      this.mapZoomMode = this.mapZoomMode === 'full' ? 'proximity' : 'full';
      this.applyMapZoomState();
      this.hudMapZoomBtnEl.blur();
    });

    this.renderTrackMapGeometry('tutorial', DEFAULT_RACE_TRACK_ID);
    this.applyMapZoomState();

    topRightWrap.append(topRight, this.hudMapContainerEl, quickBar);
    hud.appendChild(topRightWrap);

    // Contextual Toast
    this.hudAlertBannerEl = document.createElement('div');
    this.hudAlertBannerEl.className = 'cc-alert-toast';
    this.hudAlertBannerEl.hidden = true;
    hud.appendChild(this.hudAlertBannerEl);

    // Bottom-center Tactile Cockpit Console (hidden by default to reveal full 3D cabin)
    const bottomDock = document.createElement('div');
    bottomDock.className = 'cc-hud-bottom';
    bottomDock.hidden = !this.controlsDockOpen;
    this.hudBottomDockEl = bottomDock;
    bottomDock.innerHTML = `
      <div class="cc-shift-guide">
        <div class="cc-shift-head">
          <span>Manual Gearbox</span>
          <span class="cc-shift-status" data-ref="shiftStatus">1. Hold Clutch</span>
        </div>
        <div class="cc-shift-steps">
          <div class="cc-step-pill" data-ref="step1"><strong>1</strong> Clutch <kbd>Shift</kbd></div>
          <div class="cc-step-pill" data-ref="step2"><strong>2</strong> Gate <kbd>1–6</kbd></div>
          <div class="cc-step-pill" data-ref="step3"><strong>3</strong> Bite + <kbd>W</kbd></div>
        </div>
        <div class="cc-hgate-row">
          <div class="cc-hgate" role="group" aria-label="Manual H-pattern gear shifter">
            <button type="button" class="cc-gate-btn" data-gear="1" title="1st Gear (1)">1</button>
            <button type="button" class="cc-gate-btn" data-gear="3" title="3rd Gear (3)">3</button>
            <button type="button" class="cc-gate-btn" data-gear="5" title="5th Gear (5)">5</button>
            <button type="button" class="cc-gate-btn cc-gate-neutral" data-gear="0" title="Neutral (0)">N</button>
            <button type="button" class="cc-gate-btn" data-gear="2" title="2nd Gear (2)">2</button>
            <button type="button" class="cc-gate-btn" data-gear="4" title="4th Gear (4)">4</button>
            <button type="button" class="cc-gate-btn" data-gear="6" title="6th Gear (6)">6</button>
            <button type="button" class="cc-gate-btn cc-gate-rev" data-gear="-1" title="Reverse (V)">R</button>
          </div>
          <button type="button" class="cc-mini-btn cc-clutch-hold-btn" data-ref="holdClutchBtn">Hold Clutch</button>
        </div>
      </div>

      <div class="cc-pedals-panel">
        <div class="cc-pedals-head">
          <span>Pedal Telemetry</span>
          <span class="cc-clutch-state" data-ref="clutchState">0% UP</span>
        </div>
        <div class="cc-pedals-visual" aria-label="Clutch, Brake, and Gas pedals">
          <div class="cc-pedal-unit cc-pedal-clutch-unit">
            <div class="cc-pedal-well">
              <div class="cc-pedal-arm"></div>
              <div class="cc-pedal-pad cc-pad-clutch" data-ref="padClutch">C</div>
            </div>
            <span class="cc-pedal-label">CLUTCH</span>
            <strong class="cc-pedal-pct" data-ref="pctClutch">0%</strong>
          </div>
          <div class="cc-pedal-unit">
            <div class="cc-pedal-well">
              <div class="cc-pedal-arm"></div>
              <div class="cc-pedal-pad cc-pad-brake" data-ref="padBrake">B</div>
            </div>
            <span class="cc-pedal-label">BRAKE</span>
            <strong class="cc-pedal-pct" data-ref="pctBrake">0%</strong>
          </div>
          <div class="cc-pedal-unit">
            <div class="cc-pedal-well">
              <div class="cc-pedal-arm"></div>
              <div class="cc-pedal-pad cc-pad-gas" data-ref="padThrottle">G</div>
            </div>
            <span class="cc-pedal-label">GAS</span>
            <strong class="cc-pedal-pct" data-ref="pctThrottle">0%</strong>
          </div>
        </div>
        <div class="cc-clutch-slider-row">
          <label for="cc-clutch-slider">Bite</label>
          <div class="cc-clutch-slider-wrap">
            <span class="cc-bite-window" title="Friction Bite Zone (28%–68%)"></span>
            <input id="cc-clutch-slider" type="range" min="0" max="100" value="0" step="1" data-ref="clutchSlider" aria-label="Clutch pedal position" />
          </div>
          <button type="button" class="cc-mini-btn" data-ref="releaseClutchBtn" title="Release clutch pedal">Up</button>
        </div>
      </div>

      <div class="cc-controls-col">
        <button type="button" class="cc-mini-btn cc-btn-ign" data-ref="ignBtn">Ignition [I]</button>
        <button type="button" class="cc-mini-btn" data-ref="parkBtn">Park [Space]</button>
        <button type="button" class="cc-mini-btn" data-ref="shiftDownBtn">Gear - [R]</button>
        <button type="button" class="cc-mini-btn" data-ref="shiftUpBtn">Gear + [E]</button>
        <div class="cc-sig-row">
          <button type="button" class="cc-mini-btn" data-ref="sigLeftBtn" title="Left Turn Signal (Z)">◀ [Z]</button>
          <button type="button" class="cc-mini-btn" data-ref="hornBtn" title="Horn (H)">Horn</button>
          <button type="button" class="cc-mini-btn" data-ref="sigRightBtn" title="Right Turn Signal (X)">[X] ▶</button>
        </div>
      </div>
    `;
    hud.appendChild(bottomDock);
    this.root.appendChild(hud);

    // Wire HUD element references
    this.hudCarSelectEl = hud.querySelector('[data-ref="carSelect"]')!;
    this.hudCarSelectEl.addEventListener('change', () => {
      this.actions.onSelectCar(this.hudCarSelectEl.value as CarId);
      this.hudCarSelectEl.blur();
    });
    this.hudSpeedEl = hud.querySelector('[data-ref="speed"]')!;
    this.hudSpeedLimitEl = hud.querySelector('[data-ref="limit"]')!;
    this.hudGearEl = hud.querySelector('[data-ref="gear"]')!;
    this.hudShiftArrowEl = hud.querySelector('[data-ref="shiftArrow"]')!;
    this.hudRpmEl = hud.querySelector('[data-ref="rpm"]')!;
    this.hudRpmEcoBandEl = hud.querySelector('[data-ref="rpmEco"]')!;
    this.hudRpmRedBandEl = hud.querySelector('[data-ref="rpmRed"]')!;
    this.hudRpmFillEl = hud.querySelector('[data-ref="rpmFill"]')!;
    this.hudFuelEl = hud.querySelector('[data-ref="fuel"]')!;
    this.hudGradeEl = hud.querySelector('[data-ref="grade"]')!;
    this.hudDistEl = hud.querySelector('[data-ref="dist"]')!;
    this.hudScoreEl = hud.querySelector('[data-ref="score"]')!;
    this.hudAssistEl = hud.querySelector('[data-ref="assistStatus"]')!;
    this.hudShiftStatusEl = hud.querySelector('[data-ref="shiftStatus"]')!;
    this.hudStep1El = hud.querySelector('[data-ref="step1"]')!;
    this.hudStep2El = hud.querySelector('[data-ref="step2"]')!;
    this.hudStep3El = hud.querySelector('[data-ref="step3"]')!;
    this.hudHoldClutchBtn = hud.querySelector('[data-ref="holdClutchBtn"]')!;
    this.hudClutchSlider = hud.querySelector('[data-ref="clutchSlider"]')!;
    this.hudClutchPadEl = hud.querySelector('[data-ref="padClutch"]')!;
    this.hudBrakePadEl = hud.querySelector('[data-ref="padBrake"]')!;
    this.hudThrottlePadEl = hud.querySelector('[data-ref="padThrottle"]')!;
    this.hudClutchPctEl = hud.querySelector('[data-ref="pctClutch"]')!;
    this.hudBrakePctEl = hud.querySelector('[data-ref="pctBrake"]')!;
    this.hudThrottlePctEl = hud.querySelector('[data-ref="pctThrottle"]')!;
    this.hudClutchStateEl = hud.querySelector('[data-ref="clutchState"]')!;
    this.hudIgnitionBtn = hud.querySelector('[data-ref="ignBtn"]')!;
    this.hudHandbrakeBtn = hud.querySelector('[data-ref="parkBtn"]')!;
    this.hudSignalLeftBtn = hud.querySelector('[data-ref="sigLeftBtn"]')!;
    this.hudSignalRightBtn = hud.querySelector('[data-ref="sigRightBtn"]')!;

    hud.querySelectorAll<HTMLButtonElement>('.cc-gate-btn').forEach((btn) => {
      const gearVal = Number(btn.dataset.gear) as Gear;
      this.hudGateButtons.set(gearVal, btn);
      btn.addEventListener('click', () => this.actions.onSetGear(gearVal));
    });

    this.hudHoldClutchBtn.addEventListener('click', () => {
      this.clutchHoldActive = !this.clutchHoldActive;
      this.actions.onPrecisionClutchInput(this.clutchHoldActive ? 1.0 : null);
    });

    this.hudClutchSlider.addEventListener('input', () => {
      const val = Number(this.hudClutchSlider.value) / 100;
      this.clutchHoldActive = val >= 0.95;
      this.actions.onPrecisionClutchInput(val <= 0.01 ? null : val);
    });
    hud
      .querySelector('[data-ref="releaseClutchBtn"]')!
      .addEventListener('click', () => {
        this.clutchHoldActive = false;
        this.hudClutchSlider.value = '0';
        this.actions.onPrecisionClutchInput(null);
      });

    this.hudContextPillEl = hud.querySelector('[data-ref="hudContextPill"]')!;
    this.tutorialStepLabelEl = this.tutorialBoxEl.querySelector('[data-ref="tutStep"]')!;
    this.tutorialMetricEl = this.tutorialBoxEl.querySelector('[data-ref="tutMetric"]')!;
    this.tutorialTitleEl = this.tutorialBoxEl.querySelector('[data-ref="tutTitle"]')!;
    this.tutorialInstructionEl = this.tutorialBoxEl.querySelector('[data-ref="tutInst"]')!;
    this.tutorialHintEl = this.tutorialBoxEl.querySelector('[data-ref="tutHint"]')!;
    this.tutorialProgressFillEl = this.tutorialBoxEl.querySelector('[data-ref="tutProg"]')!;
    this.tutorialBoxEl
      .querySelector('[data-ref="tutReset"]')!
      .addEventListener('click', () => this.actions.onResetTutorialStep());

    this.hudIgnitionBtn.addEventListener('click', () => this.actions.onIgnition());
    this.hudHandbrakeBtn.addEventListener('click', () =>
      this.actions.onHandbrakeToggle()
    );
    this.hudSignalLeftBtn.addEventListener('click', () =>
      this.actions.onToggleSignal('left')
    );
    this.hudSignalRightBtn.addEventListener('click', () =>
      this.actions.onToggleSignal('right')
    );
    hud
      .querySelector('[data-ref="hornBtn"]')!
      .addEventListener('click', () => this.actions.onHorn());
    hud
      .querySelector('[data-ref="shiftDownBtn"]')!
      .addEventListener('click', () => this.actions.onShiftDown());
    hud
      .querySelector('[data-ref="shiftUpBtn"]')!
      .addEventListener('click', () => this.actions.onShiftUp());

    // =========================================================================
    // 3. PAUSE MODAL
    // =========================================================================
    this.pauseEl = document.createElement('section');
    this.pauseEl.className = 'cc-modal cc-pause-modal';
    this.pauseEl.innerHTML = `
      <div class="cc-modal-card">
        <h2>Simulation Paused</h2>
        <p class="cc-modal-sub">Adjust hardware mapping, review your current run, or return to the showroom.</p>
        <div class="cc-modal-actions">
          <button type="button" class="cc-btn cc-btn-primary" data-action="resume">Resume Driving</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="cal">Wheel &amp; Pedals Setup</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="restart">Restart Scenario</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="end">Finish &amp; View Analytics</button>
          <button type="button" class="cc-btn cc-btn-ghost" data-action="title">Return to Showroom</button>
        </div>
      </div>
    `;
    this.pauseEl
      .querySelector('[data-action="resume"]')!
      .addEventListener('click', () => this.actions.onResume());
    this.pauseEl
      .querySelector('[data-action="cal"]')!
      .addEventListener('click', () => this.actions.onOpenCalibration());
    this.pauseEl
      .querySelector('[data-action="restart"]')!
      .addEventListener('click', () => this.actions.onRestart());
    this.pauseEl
      .querySelector('[data-action="end"]')!
      .addEventListener('click', () => this.actions.onEndSession());
    this.pauseEl
      .querySelector('[data-action="title"]')!
      .addEventListener('click', () => this.actions.onReturnToTitle());
    this.root.appendChild(this.pauseEl);

    // =========================================================================
    // 4. POST-SESSION ANALYTICS REPORT MODAL (gameover state)
    // =========================================================================
    this.reportEl = document.createElement('section');
    this.reportEl.className = 'cc-modal cc-report-modal';
    this.root.appendChild(this.reportEl);

    // =========================================================================
    // 5. STEERING WHEEL & PEDAL CALIBRATION MODAL
    // =========================================================================
    this.calibrationEl = document.createElement('section');
    this.calibrationEl.className = 'cc-modal cc-cal-modal';
    this.calibrationEl.hidden = true;
    this.root.appendChild(this.calibrationEl);
  }

  setGameState(state: GameState): void {
    document.body.dataset.state = state;
  }

  setVrSupported(supported: boolean): void {
    this.vrButtonTitle.hidden = !supported;
    this.vrButtonHud.hidden = !supported;
  }

  setSelectedCar(id: CarId): void {
    for (const [k, btn] of this.titleCarButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active && this.hasInitializedCarScroll && !btn.hidden) {
        btn.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      }
    }
    this.hasInitializedCarScroll = true;
    if (this.hudCarSelectEl) {
      this.hudCarSelectEl.value = id;
    }
    const car = CAR_PRESETS[id] ?? DEFAULT_CAR;
    if (this.spotNameEl) {
      this.spotAccentEl.style.background = `#${car.paintHex.toString(16).padStart(6, '0')}`;
      this.spotAccentEl.style.boxShadow = `0 0 14px ${car.accentHex}55`;
      if (this.spotPreviewEl) {
        this.spotPreviewEl.innerHTML = buildCarProfileSvg(car);
      }
      this.spotCategoryEl.textContent = `${car.category} · ${car.engineLabel}`;
      this.spotNameEl.textContent = car.name;
      this.spotSummaryEl.textContent = car.summary;
      this.spotPowerEl.textContent = `${car.powerHp} hp`;
      this.spotTorqueEl.textContent = `${car.peakTorqueNm} Nm`;
      this.spotZeroToHundredEl.textContent = `${car.zeroToHundredSec} s`;
      this.spotTopSpeedEl.textContent = `${car.topSpeedKmh} km/h`;
    }
    if (this.hudMapPlayerChevronEl && this.hudMapPlayerHaloEl) {
      this.hudMapPlayerChevronEl.style.fill = car.accentHex;
      this.hudMapPlayerHaloEl.style.fill = `${car.accentHex}38`;
      this.hudMapPlayerHaloEl.style.stroke = `${car.accentHex}99`;
    }
  }

  private refreshHudContextPill(): void {
    if (!this.hudContextPillEl) return;
    const scenarioNames: Record<ScenarioId, string> = {
      tutorial: 'Academy',
      city: 'Urban Grid',
      hills: 'Coastal Hills',
      highway: 'Highway',
      race: RACE_TRACK_PRESETS[this.currentRaceTrackId].shortName,
    };
    const weatherLabel = WEATHER_PRESETS[this.currentWeatherId]?.label ?? 'Clear Day';
    this.hudContextPillEl.textContent = `${scenarioNames[this.currentScenarioId]} · ${weatherLabel}`;
  }

  setSelectedScenario(id: ScenarioId): void {
    this.currentScenarioId = id;
    const isRace = id === 'race';
    if (this.configColEl) {
      this.configColEl.dataset.raceOpen = isRace ? '1' : '0';
    }
    if (this.raceConfigPanelEl) {
      this.raceConfigPanelEl.hidden = !isRace;
    }
    if (this.hudRaceSettingsEl) {
      this.hudRaceSettingsEl.hidden = !isRace;
    }
    if (this.hudTrafficRowEl) {
      this.hudTrafficRowEl.hidden = isRace;
    }
    for (const [k, btn] of this.titleScenarioButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (const [k, btn] of this.hudScenarioButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    this.hudSpeedLimitEl.dataset.race = isRace ? '1' : '0';
    this.hudSpeedLimitEl.textContent = isRace
      ? 'NO LIMIT'
      : `LIMIT ${SCENARIO_PRESETS[id].speedLimitKmh}`;
    this.refreshHudContextPill();
    this.renderTrackMapGeometry(id, this.currentRaceTrackId);
  }

  setSelectedRaceTrack(trackId: RaceTrackId): void {
    this.currentRaceTrackId = trackId;
    for (const [k, btn] of this.titleRaceTrackButtons.entries()) {
      const active = k === trackId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (this.hudRaceTrackSelectEl) {
      this.hudRaceTrackSelectEl.value = trackId;
    }
    this.refreshHudContextPill();
    this.renderTrackMapGeometry(this.currentScenarioId, trackId);
  }

  setSelectedRaceOpponentClass(cls: RaceOpponentClass): void {
    this.currentRaceOpponentClass = cls;
    for (const [k, btn] of this.titleRaceClassButtons.entries()) {
      const active = k === cls;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (this.hudRaceClassSelectEl) {
      this.hudRaceClassSelectEl.value = cls;
    }
  }

  setSelectedWeather(id: WeatherId): void {
    this.currentWeatherId = id;
    for (const [k, btn] of this.titleWeatherButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (const [k, btn] of this.hudWeatherButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    this.refreshHudContextPill();
  }

  setSelectedBackground(id: BackgroundId): void {
    for (const [k, btn] of this.titleBackgroundButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (this.hudBgSelectEl) {
      this.hudBgSelectEl.value = id;
    }
  }

  setBackgroundLocked(locked: boolean): void {
    if (this.bgSyncBtnEl) {
      this.bgSyncBtnEl.hidden = !locked;
    }
    if (this.hudBgSyncBtnEl) {
      this.hudBgSyncBtnEl.hidden = !locked;
    }
  }

  resetHudControls(): void {
    this.clutchHoldActive = false;
    if (this.hudClutchSlider) {
      this.hudClutchSlider.value = '0';
    }
    if (this.hudHoldClutchBtn) {
      this.hudHoldClutchBtn.classList.remove('is-active');
      this.hudHoldClutchBtn.textContent = 'Hold Clutch';
    }
    resetGearIndicatorAlertTracker(this.gearAlertTracker);
    if (this.hudGearEl) {
      this.hudGearEl.dataset.gearAlert = 'none';
      this.hudGearEl.dataset.gearTone = 'none';
      delete this.hudGearEl.dataset.shakePulse;
    }
    this.lastHudUpdateMs = 0;
  }

  isCalibrationOpen(): boolean {
    return Boolean(this.calibrationEl && !this.calibrationEl.hidden);
  }

  setTrafficCount(count: number): void {
    const clamped = clampTrafficVehicleCount(count, MAX_TRAFFIC_VEHICLES);
    const pct = Math.round((clamped / MAX_TRAFFIC_VEHICLES) * 100);
    if (this.hudTrafficSlider) {
      this.hudTrafficSlider.value = String(clamped);
      this.hudTrafficSlider.style.setProperty('--slider-pct', `${pct}%`);
    }
    if (this.hudTrafficValEl) {
      this.hudTrafficValEl.textContent =
        clamped === 0
          ? 'Off · 0 cars'
          : `${clamped} ${clamped === 1 ? 'car' : 'cars'} · ${pct}%`;
    }
  }

  setMuted(muted: boolean): void {
    this.hudMuteBtn.textContent = muted ? 'Audio Off' : 'Audio On';
  }

  showAlertToast(message: string, tone: 'info' | 'warn' | 'good' = 'info'): void {
    this.hudAlertBannerEl.textContent = message;
    this.hudAlertBannerEl.dataset.tone = tone;
    this.hudAlertBannerEl.hidden = !message;
  }

  updateHud(
    state: DrivetrainState,
    inputs: ControlInputs,
    scenarioId: ScenarioId,
    tutorialStep: TutorialStep | null,
    tutorialCompleted: boolean,
    liveOverallScore: number,
    hapticCue: string,
    car: CarPreset = DEFAULT_CAR,
    trackMap?: TrackMapSnapshot,
    tutorialProgressInfo?: {pct: number; detail: string},
    raceTelemetry?: RaceTelemetrySnapshot | null
  ): void {
    const now = performance.now();
    const gearAlert = evaluateGearIndicatorAlert(
      state,
      car,
      this.gearAlertTracker,
      now
    );
    if (gearAlert.shouldTriggerPulse) {
      this.hudGearEl.dataset.gearAlert = gearAlert.alertKind;
      this.hudGearEl.dataset.gearTone = gearAlert.tone;
      this.hudGearEl.dataset.shakePulse =
        this.gearAlertTracker.pulseSeq % 2 === 0 ? 'a' : 'b';
    }

    if (now - this.lastHudUpdateMs < 40) return; // ~25Hz crisp telemetry DOM update
    this.lastHudUpdateMs = now;

    this.hudSpeedEl.textContent = String(Math.round(state.speedKmh));
    this.hudGearEl.textContent = GEAR_LABELS[state.gear];
    this.hudGearEl.dataset.stalled = state.stalled ? '1' : '0';
    this.hudGearEl.dataset.gearAlert = gearAlert.alertKind;
    this.hudGearEl.dataset.gearTone = gearAlert.tone;
    if (!this.gearAlertTracker.pulseKind) {
      delete this.hudGearEl.dataset.shakePulse;
    }
    this.hudShiftArrowEl.textContent =
      state.shiftSuggestion === 'up'
        ? `▲${GEAR_LABELS[state.recommendedGear]}`
        : state.shiftSuggestion === 'down'
          ? `▼${GEAR_LABELS[state.recommendedGear]}`
          : '';

    this.hudRpmEl.textContent = String(Math.round(state.rpm));
    const rpmPct = Math.min(100, (state.rpm / car.maxRpm) * 100);
    const ecoLeft = (car.optimalRpmLow / car.maxRpm) * 100;
    const ecoWidth = ((car.optimalRpmHigh - car.optimalRpmLow) / car.maxRpm) * 100;
    const redLeft = ((car.redlineRpm - 300) / car.maxRpm) * 100;
    this.hudRpmEcoBandEl.style.left = `${ecoLeft.toFixed(1)}%`;
    this.hudRpmEcoBandEl.style.width = `${ecoWidth.toFixed(1)}%`;
    this.hudRpmRedBandEl.style.left = `${redLeft.toFixed(1)}%`;
    this.hudRpmRedBandEl.style.width = `${(100 - redLeft).toFixed(1)}%`;
    this.hudRpmFillEl.style.width = `${rpmPct.toFixed(1)}%`;
    this.hudRpmFillEl.dataset.zone =
      state.rpm > car.redlineRpm - 300
        ? 'red'
        : state.rpm >= car.optimalRpmLow && state.rpm <= car.optimalRpmHigh
          ? 'eco'
          : 'norm';

    this.hudFuelEl.textContent = `${state.fuelRateL100Km.toFixed(1)} L/100`;
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    this.hudGradeEl.textContent = `${gradePct}% grade`;
    this.hudDistEl.textContent = `${(state.distanceM / 1000).toFixed(2)} km`;
    this.hudScoreEl.textContent = String(liveOverallScore);

    if (state.absActive) {
      this.hudAssistEl.textContent = 'ABS';
      this.hudAssistEl.dataset.tone = 'warn';
    } else if (state.tractionSlip) {
      this.hudAssistEl.textContent = 'TCS SLIP';
      this.hudAssistEl.dataset.tone = 'warn';
    } else if (state.inBiteZone) {
      this.hudAssistEl.textContent = 'BITE ZONE';
      this.hudAssistEl.dataset.tone = 'good';
    } else {
      this.hudAssistEl.textContent = state.engineRunning ? 'ACTIVE' : 'STANDBY';
      this.hudAssistEl.dataset.tone = 'idle';
    }

    // Live Manual Gearbox step progression
    const clutchReady = inputs.clutchDepressed >= 0.65;
    const inGear = state.gear !== 0;
    const releasing = inGear && inputs.clutchDepressed > 0.05 && inputs.clutchDepressed < 0.65;

    this.hudStep1El.classList.toggle('is-done', clutchReady);
    this.hudStep1El.classList.toggle(
      'is-active',
      !clutchReady && (!inGear || state.shiftSuggestion !== 'ok')
    );
    this.hudStep2El.classList.toggle('is-active', clutchReady);
    this.hudStep3El.classList.toggle(
      'is-active',
      releasing || (inGear && !clutchReady && state.speedKmh < 5)
    );

    if (clutchReady) {
      this.hudShiftStatusEl.textContent = '2. Pick Gear';
      this.hudShiftStatusEl.dataset.phase = 'pick';
    } else if (releasing) {
      this.hudShiftStatusEl.textContent = '3. Lift Clutch + Gas';
      this.hudShiftStatusEl.dataset.phase = 'release';
    } else if (state.shiftSuggestion !== 'ok') {
      this.hudShiftStatusEl.textContent = `Shift ${state.shiftSuggestion === 'up' ? 'Up' : 'Down'} → ${GEAR_LABELS[state.recommendedGear]}`;
      this.hudShiftStatusEl.dataset.phase = 'suggest';
    } else {
      this.hudShiftStatusEl.textContent = `Gear ${GEAR_LABELS[state.gear]} · ${hapticCue === 'IDLE' ? 'Smooth' : hapticCue}`;
      this.hudShiftStatusEl.dataset.phase = 'idle';
    }

    const suggestedGear =
      state.engineRunning && state.gear === 0 && state.speedKmh < 3
        ? 1
        : state.shiftSuggestion !== 'ok'
          ? state.recommendedGear
          : null;

    for (const [gearVal, btn] of this.hudGateButtons.entries()) {
      btn.classList.toggle('is-current', gearVal === state.gear);
      btn.classList.toggle(
        'is-suggested',
        suggestedGear !== null && gearVal === suggestedGear && gearVal !== state.gear
      );
    }

    if (inputs.clutchDepressed < 0.05 && this.clutchHoldActive) {
      this.clutchHoldActive = false;
    }
    this.hudHoldClutchBtn.classList.toggle('is-active', clutchReady);
    this.hudHoldClutchBtn.textContent = clutchReady ? 'Release Clutch' : 'Hold Clutch';

    // Visual Clutch, Brake & Gas pedal animations + live readouts
    const cPct = Math.round(inputs.clutchDepressed * 100);
    const bPct = Math.round(inputs.brake * 100);
    const tPct = Math.round(inputs.throttle * 100);

    this.hudClutchPadEl.style.transform = `translateY(${(inputs.clutchDepressed * 12).toFixed(1)}px) scaleY(${(1 - inputs.clutchDepressed * 0.22).toFixed(3)})`;
    this.hudBrakePadEl.style.transform = `translateY(${(inputs.brake * 12).toFixed(1)}px) scaleY(${(1 - inputs.brake * 0.22).toFixed(3)})`;
    this.hudThrottlePadEl.style.transform = `translateY(${(inputs.throttle * 12).toFixed(1)}px) scaleY(${(1 - inputs.throttle * 0.22).toFixed(3)})`;

    this.hudClutchPadEl.dataset.active =
      inputs.clutchDepressed >= 0.65
        ? 'full'
        : inputs.clutchDepressed > 0.08
          ? 'half'
          : 'up';
    this.hudBrakePadEl.dataset.active = inputs.brake > 0.08 ? 'on' : 'off';
    this.hudThrottlePadEl.dataset.active = inputs.throttle > 0.08 ? 'on' : 'off';

    this.hudClutchPctEl.textContent = `${cPct}%`;
    this.hudBrakePctEl.textContent = `${bPct}%`;
    this.hudThrottlePctEl.textContent = `${tPct}%`;

    this.hudClutchStateEl.textContent =
      cPct >= 65 ? `${cPct}% Pressed` : cPct >= 10 ? `${cPct}% Bite` : '0% Up';
    this.hudClutchStateEl.dataset.state =
      cPct >= 65 ? 'full' : cPct >= 10 ? 'half' : 'up';

    if (document.activeElement !== this.hudClutchSlider) {
      this.hudClutchSlider.value = String(cPct);
    }

    this.hudIgnitionBtn.textContent = state.engineRunning
      ? 'Engine On [I]'
      : state.stalled
        ? 'Stalled [I]'
        : 'Ignition [I]';
    this.hudIgnitionBtn.dataset.running = state.engineRunning ? '1' : '0';
    this.hudHandbrakeBtn.textContent = inputs.handbrake
      ? 'Park ON [Space]'
      : 'Park Off [Space]';
    this.hudHandbrakeBtn.dataset.on = inputs.handbrake ? '1' : '0';

    const blinkOn = Math.floor(now / 360) % 2 === 0;
    this.hudSignalLeftBtn.classList.toggle(
      'is-signaling',
      inputs.turnSignal === 'left' && blinkOn
    );
    this.hudSignalLeftBtn.classList.toggle('is-active', inputs.turnSignal === 'left');
    this.hudSignalRightBtn.classList.toggle(
      'is-signaling',
      inputs.turnSignal === 'right' && blinkOn
    );
    this.hudSignalRightBtn.classList.toggle('is-active', inputs.turnSignal === 'right');

    // Tutorial banner & Race telemetry banner
    if (scenarioId === 'tutorial') {
      this.tutorialBoxEl.hidden = false;
      this.raceBannerEl.hidden = true;
      if (tutorialCompleted || !tutorialStep) {
        this.tutorialStepLabelEl.textContent = 'Academy Complete';
        this.tutorialTitleEl.textContent = 'Clutch Bite-Point Mastery Achieved';
        this.tutorialMetricEl.textContent = '5 / 5 Complete';
        this.tutorialInstructionEl.textContent =
          'Continue launching freely, or switch to City, Hills, Highway, or Race Circuit from Settings.';
        this.tutorialHintEl.textContent =
          'Select End & Report anytime to review smoothness, shifting, and safety metrics.';
        this.tutorialProgressFillEl.style.width = '100%';
      } else {
        this.tutorialStepLabelEl.textContent = `Step ${tutorialStep.stepNumber} of 5`;
        this.tutorialTitleEl.textContent = tutorialStep.title;
        this.tutorialMetricEl.textContent = tutorialProgressInfo?.detail ?? '';
        this.tutorialInstructionEl.textContent = tutorialStep.instruction;
        this.tutorialHintEl.textContent = tutorialStep.hint;
        const pct = tutorialProgressInfo?.pct ?? (tutorialStep.stepNumber / 5) * 100;
        this.tutorialProgressFillEl.style.width = `${Math.max(4, Math.min(100, pct)).toFixed(0)}%`;
      }
    } else if (scenarioId === 'race' && raceTelemetry) {
      this.tutorialBoxEl.hidden = true;
      this.raceBannerEl.hidden = false;
      this.raceTrackNameEl.textContent = raceTelemetry.trackName;
      const clsLabelMap: Record<RaceOpponentClass, string> = {
        mixed: 'Mixed Grid',
        Hypercar: 'Hypercar Class',
        Supercar: 'Supercar Class',
        Luxury: 'Luxury GT Class',
      };
      this.raceClassPillEl.textContent = clsLabelMap[raceTelemetry.opponentClass];
      for (let i = 0; i < this.raceLightEls.length; i++) {
        const bulb = this.raceLightEls[i];
        const isLit = raceTelemetry.countdownActive && i < raceTelemetry.lightsLit;
        const isGo = raceTelemetry.goBannerTimerSec > 0;
        bulb.classList.toggle('is-red', isLit);
        bulb.classList.toggle('is-go', isGo);
      }
      if (raceTelemetry.raceFinished) {
        this.raceCountdownBadgeEl.textContent = `CHECKERED · P${raceTelemetry.position}`;
        this.raceCountdownBadgeEl.dataset.tone = 'go';
      } else if (raceTelemetry.goBannerTimerSec > 0) {
        this.raceCountdownBadgeEl.textContent = 'LIGHTS OUT — GO!';
        this.raceCountdownBadgeEl.dataset.tone = 'go';
      } else if (raceTelemetry.countdownActive) {
        this.raceCountdownBadgeEl.textContent = `LIGHTS ${raceTelemetry.lightsLit}/5`;
        this.raceCountdownBadgeEl.dataset.tone = 'red';
      } else {
        this.raceCountdownBadgeEl.textContent = 'RACING';
        this.raceCountdownBadgeEl.dataset.tone = 'live';
      }
      this.racePosEl.textContent = `P${raceTelemetry.position} / ${raceTelemetry.totalRacers}`;
      this.raceLapEl.textContent = `${raceTelemetry.lap} / ${raceTelemetry.totalLaps}`;
      this.raceLapTimeEl.textContent = formatLapTime(raceTelemetry.lapTimeSec);
      this.raceBestLapEl.textContent =
        raceTelemetry.bestLapTimeSec !== null
          ? formatLapTime(raceTelemetry.bestLapTimeSec)
          : '--:--.-';
      this.raceCornerNameEl.textContent = raceTelemetry.nextCornerName;
      this.raceCornerAdvEl.textContent = raceTelemetry.nextCornerAdvisory;
    } else {
      this.tutorialBoxEl.hidden = true;
      this.raceBannerEl.hidden = true;
    }

    if (trackMap) {
      this.updateTrackMapOverlay(trackMap);
    }
  }

  public syncTrackMap(trackMap: TrackMapSnapshot): void {
    this.updateTrackMapOverlay(trackMap);
  }

  private renderTrackMapGeometry(
    scenarioId: ScenarioId,
    raceTrackId: RaceTrackId = this.currentRaceTrackId
  ): void {
    const mapKey = `${scenarioId}:${scenarioId === 'race' ? raceTrackId : ''}`;
    if (this.renderedMapKey === mapKey || !this.hudMapTrackRoadEl) return;
    this.renderedMapKey = mapKey;
    this.renderedMapScenario = scenarioId;
    this.renderedMapTrackId = raceTrackId;
    const d = buildTrackOutlineSvgPath(scenarioId, 96, raceTrackId);
    this.hudMapTrackShoulderEl.setAttribute('d', d);
    this.hudMapTrackRoadEl.setAttribute('d', d);
    this.hudMapTrackCenterEl.setAttribute('d', d);

    const startLine = getTrackStartLineSegment(scenarioId, raceTrackId);
    this.hudMapStartLineEl.setAttribute('x1', startLine.x1.toFixed(1));
    this.hudMapStartLineEl.setAttribute('y1', startLine.y1.toFixed(1));
    this.hudMapStartLineEl.setAttribute('x2', startLine.x2.toFixed(1));
    this.hudMapStartLineEl.setAttribute('y2', startLine.y2.toFixed(1));
  }

  private applyMapZoomState(): void {
    if (!this.hudMapZoomBtnEl || !this.hudMapContainerEl) return;
    const isProx = this.mapZoomMode === 'proximity';
    this.hudMapContainerEl.dataset.zoom = this.mapZoomMode;
    this.hudMapZoomBtnEl.dataset.mode = this.mapZoomMode;
    this.hudMapZoomBtnEl.classList.toggle('is-active', isProx);
    this.hudMapZoomBtnEl.setAttribute('aria-pressed', isProx ? 'true' : 'false');
    this.hudMapZoomBtnEl.textContent = isProx ? 'Vehicle Proximity' : 'Full Track';
    this.hudMapZoomBtnEl.title = isProx
      ? 'Switch to Full Track view'
      : 'Switch to Vehicle Proximity view';

    if (this.lastTrackMapSnapshot) {
      this.updateTrackMapOverlay(this.lastTrackMapSnapshot);
    } else if (this.hudMapSvgEl) {
      const fallbackPt = sampleTrackCircuitPoint(
        0,
        2.1,
        0,
        this.renderedMapScenario,
        undefined,
        this.renderedMapTrackId
      );
      this.hudMapSvgEl.setAttribute(
        'viewBox',
        formatTrackMapViewBox(computeTrackMapViewBox(this.mapZoomMode, fallbackPt))
      );
    }
  }

  private updateTrackMapOverlay(snapshot: TrackMapSnapshot): void {
    if (!this.hudMapPlayerEl) return;
    this.lastTrackMapSnapshot = snapshot;
    const trackId = snapshot.raceTrackId ?? this.currentRaceTrackId;
    this.renderTrackMapGeometry(snapshot.scenarioId, trackId);

    const isProx = this.mapZoomMode === 'proximity';
    const playerPt = sampleTrackCircuitPoint(
      snapshot.playerS,
      snapshot.playerLateral,
      snapshot.playerYaw,
      snapshot.scenarioId,
      snapshot.loopLengthM,
      trackId
    );

    if (this.hudMapSvgEl) {
      this.hudMapSvgEl.setAttribute(
        'viewBox',
        formatTrackMapViewBox(computeTrackMapViewBox(this.mapZoomMode, playerPt))
      );
    }

    const playerScale = isProx ? ' scale(0.56)' : '';
    this.hudMapPlayerEl.setAttribute(
      'transform',
      `translate(${playerPt.x.toFixed(1)} ${playerPt.y.toFixed(1)}) rotate(${playerPt.headingDeg.toFixed(1)})${playerScale}`
    );
    const lapLoopM = Math.max(1, Math.round(snapshot.loopLengthM));
    const normalizedS = ((snapshot.playerS % lapLoopM) + lapLoopM) % lapLoopM;
    const displayS = normalizedS >= lapLoopM - 2 ? 0 : Math.floor(normalizedS);
    this.hudMapProgressEl.textContent = `${displayS} / ${lapLoopM} m`;

    // Landmark markers: traffic signals & stop signs
    const landmarkTotal =
      snapshot.trafficSignals.length + snapshot.stopSignSList.length;
    while (this.mapSignalNodes.length < landmarkTotal) {
      const node = document.createElementNS(SVG_NS, 'circle');
      node.setAttribute('class', 'cc-map-landmark');
      this.hudMapSignalsGroupEl.appendChild(node);
      this.mapSignalNodes.push(node);
    }

    let sigCursor = 0;
    const signalRadius = isProx ? '1.6' : '2.8';
    const stopRadius = isProx ? '1.45' : '2.5';
    for (const sig of snapshot.trafficSignals) {
      const pt = sampleTrackCircuitPoint(
        sig.s,
        3.6,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId
      );
      const node = this.mapSignalNodes[sigCursor++];
      node.setAttribute('cx', pt.x.toFixed(1));
      node.setAttribute('cy', pt.y.toFixed(1));
      node.setAttribute('r', signalRadius);
      node.setAttribute(
        'fill',
        sig.state === 'red' ? '#ef4444' : sig.state === 'amber' ? '#f59e0b' : '#22c55e'
      );
      node.style.display = '';
    }
    for (const stopS of snapshot.stopSignSList) {
      const pt = sampleTrackCircuitPoint(
        stopS,
        3.6,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId
      );
      const node = this.mapSignalNodes[sigCursor++];
      node.setAttribute('cx', pt.x.toFixed(1));
      node.setAttribute('cy', pt.y.toFixed(1));
      node.setAttribute('r', stopRadius);
      node.setAttribute('fill', '#f97316');
      node.style.display = '';
    }
    for (let i = sigCursor; i < this.mapSignalNodes.length; i++) {
      this.mapSignalNodes[i].style.display = 'none';
    }

    // Nearby AI traffic or race competitor blips
    while (this.mapTrafficNodes.length < snapshot.trafficCars.length) {
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('class', 'cc-map-traffic-dot');
      this.hudMapTrafficGroupEl.appendChild(dot);
      this.mapTrafficNodes.push(dot);
    }
    const trafficRadius = isProx ? '1.45' : '2.4';
    for (let i = 0; i < snapshot.trafficCars.length; i++) {
      const tc = snapshot.trafficCars[i];
      const pt = sampleTrackCircuitPoint(
        tc.s,
        tc.laneX,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId
      );
      const dot = this.mapTrafficNodes[i];
      dot.setAttribute('cx', pt.x.toFixed(1));
      dot.setAttribute('cy', pt.y.toFixed(1));
      dot.setAttribute('r', trafficRadius);
      dot.setAttribute('data-dir', tc.direction > 0 ? 'fwd' : 'rev');
      if (tc.category) {
        dot.setAttribute('data-cat', tc.category);
      } else {
        dot.removeAttribute('data-cat');
      }
      dot.style.display = '';
    }
    for (let i = snapshot.trafficCars.length; i < this.mapTrafficNodes.length; i++) {
      this.mapTrafficNodes[i].style.display = 'none';
    }
  }

  renderReport(report: SessionReport): void {
    const scenarioName = SCENARIO_PRESETS[report.scenarioId].title;
    const weatherName = WEATHER_PRESETS[report.weatherId].label;

    const meter = (label: string, score: number) => `
      <div class="cc-report-meter">
        <div class="cc-rm-head"><span>${label}</span><strong>${score}/100</strong></div>
        <div class="cc-rm-track"><div class="cc-rm-fill" style="width:${score}%"></div></div>
      </div>
    `;

    const tipsHtml = report.coachingTips
      .map((tip) => `<li>${escapeHtml(tip)}</li>`)
      .join('');

    const eventsHtml =
      report.recentEvents.length > 0
        ? report.recentEvents
            .slice(0, 7)
            .map(
              (ev) =>
                `<li><span class="cc-ev-time">${ev.timestampSec.toFixed(1)}s</span> <span>${escapeHtml(ev.detail)}</span></li>`
            )
            .join('')
        : '<li>No major incidents recorded.</li>';

    const raceSummaryHtml =
      report.raceTrackName
        ? `
          <div class="cc-report-race-summary" data-testid="report-race-summary">
            <div class="cc-stat"><span>Circuit</span><strong>${escapeHtml(report.raceTrackName)}</strong></div>
            <div class="cc-stat"><span>Finish Position</span><strong>P${report.racePosition ?? '-'} / ${report.raceTotalCars ?? '-'}</strong></div>
            <div class="cc-stat"><span>Laps Completed</span><strong>${report.raceLapsCompleted ?? 0}</strong></div>
            <div class="cc-stat"><span>Best Lap</span><strong>${report.raceBestLapSec ? formatLapTime(report.raceBestLapSec) : '--:--.-'}</strong></div>
          </div>
        `
        : '';

    this.reportEl.innerHTML = `
      <div class="cc-modal-card cc-report-card">
        <div class="cc-report-header">
          <div>
            <div class="cc-report-meta">${escapeHtml(report.carName)} · ${escapeHtml(scenarioName)} · ${escapeHtml(weatherName)}</div>
            <h2>Driving Performance Debrief</h2>
          </div>
          <div class="cc-grade-badge" data-grade="${report.grade}">
            <span class="cc-grade-letter">${report.grade}</span>
            <span class="cc-grade-score">${report.overallScore} pts</span>
          </div>
        </div>

        ${raceSummaryHtml}

        <div class="cc-report-meters">
          ${meter('Clutch Smoothness', report.clutchSmoothnessScore)}
          ${meter('Shift Quality', report.shiftQualityScore)}
          ${meter('Eco Efficiency', report.ecoEfficiencyScore)}
          ${meter('Traffic Safety', report.trafficSafetyScore)}
        </div>

        <div class="cc-stats-grid">
          <div class="cc-stat"><span>Duration</span><strong>${report.durationSec}s</strong></div>
          <div class="cc-stat"><span>Distance</span><strong>${report.distanceKm.toFixed(2)} km</strong></div>
          <div class="cc-stat"><span>Total Shifts</span><strong>${report.totalShifts} (${report.perfectShifts} perfect)</strong></div>
          <div class="cc-stat"><span>Stalls / Grinds</span><strong>${report.stalls} / ${report.grinds}</strong></div>
          <div class="cc-stat"><span>ABS / Signals / Stops</span><strong>${report.absEvents} / ${report.redLightViolations} / ${report.stopSignViolations}</strong></div>
          <div class="cc-stat"><span>Avg Fuel / Max Speed</span><strong>${report.avgFuelL100Km.toFixed(1)} L/100 · ${report.maxSpeedKmh} km/h</strong></div>
        </div>

        <div class="cc-report-columns">
          <div class="cc-report-box">
            <h3>Coaching Feedback</h3>
            <ul>${tipsHtml}</ul>
          </div>
          <div class="cc-report-box">
            <h3>Session Telemetry Events</h3>
            <ul class="cc-events-list">${eventsHtml}</ul>
          </div>
        </div>

        <div class="cc-modal-actions cc-report-actions">
          <button type="button" class="cc-btn cc-btn-primary" data-start="true" data-action="again">Drive Again</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="title">Return to Showroom</button>
        </div>
      </div>
    `;

    this.reportEl
      .querySelector('[data-action="again"]')!
      .addEventListener('click', () => this.actions.onRestart());
    this.reportEl
      .querySelector('[data-action="title"]')!
      .addEventListener('click', () => this.actions.onReturnToTitle());
  }

  openCalibrationModal(): void {
    this.activeCalibrationDraft = this.actions.getCalibration();
    const cal = this.activeCalibrationDraft;
    this.calibrationEl.hidden = false;

    const axisField = (
      id: string,
      label: string,
      axisVal: number,
      invKey?: keyof WheelCalibration,
      invVal?: boolean
    ) => `
      <label class="cc-cal-field">
        <span>${label}</span>
        <div class="cc-cal-inputs">
          <input type="number" min="0" max="15" value="${axisVal}" data-cal-num="${id}" />
          ${
            invKey
              ? `<label class="cc-cal-check"><input type="checkbox" ${invVal ? 'checked' : ''} data-cal-bool="${invKey}"/> Invert</label>`
              : ''
          }
        </div>
      </label>
    `;

    this.calibrationEl.innerHTML = `
      <div class="cc-modal-card cc-cal-card">
        <h2>Steering Wheel &amp; Pedals Calibration</h2>
        <p class="cc-modal-sub">Connect a USB/Bluetooth wheel (Logitech G29/G923, Thrustmaster, or gamepad) and verify live axis mappings.</p>
        <div class="cc-cal-live" data-ref="calLive">Detecting controllers...</div>

        <div class="cc-cal-grid">
          ${axisField('steerAxis', 'Steer Axis', cal.steerAxis)}
          ${axisField('clutchAxis', 'Clutch Pedal Axis', cal.clutchAxis, 'clutchInverted', cal.clutchInverted)}
          ${axisField('brakeAxis', 'Brake Pedal Axis', cal.brakeAxis, 'brakeInverted', cal.brakeInverted)}
          ${axisField('throttleAxis', 'Throttle Pedal Axis', cal.throttleAxis, 'throttleInverted', cal.throttleInverted)}
          ${axisField('shiftUpButton', 'Paddle Shift + Btn', cal.shiftUpButton)}
          ${axisField('shiftDownButton', 'Paddle Shift - Btn', cal.shiftDownButton)}
          ${axisField('ignitionButton', 'Ignition Btn', cal.ignitionButton)}
          ${axisField('handbrakeButton', 'Handbrake Btn', cal.handbrakeButton)}
        </div>

        <div class="cc-modal-actions cc-report-actions">
          <button type="button" class="cc-btn cc-btn-primary" data-cal="save">Save &amp; Close</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-cal="reset">Reset Defaults</button>
          <button type="button" class="cc-btn cc-btn-ghost" data-cal="close">Cancel</button>
        </div>
      </div>
    `;

    this.calLiveGamepadsEl = this.calibrationEl.querySelector('[data-ref="calLive"]')!;

    const readInputs = (): WheelCalibration => {
      const next = {...this.activeCalibrationDraft};
      this.calibrationEl
        .querySelectorAll<HTMLInputElement>('[data-cal-num]')
        .forEach((el) => {
          const key = el.dataset.calNum as keyof WheelCalibration;
          (next as Record<string, unknown>)[key] = Number(el.value) || 0;
        });
      this.calibrationEl
        .querySelectorAll<HTMLInputElement>('[data-cal-bool]')
        .forEach((el) => {
          const key = el.dataset.calBool as keyof WheelCalibration;
          (next as Record<string, unknown>)[key] = el.checked;
        });
      return next;
    };

    this.calibrationEl
      .querySelector('[data-cal="save"]')!
      .addEventListener('click', () => {
        this.actions.onSaveCalibration(readInputs());
        this.closeCalibrationModal();
      });
    this.calibrationEl
      .querySelector('[data-cal="reset"]')!
      .addEventListener('click', () => {
        this.activeCalibrationDraft = this.actions.onResetCalibration();
        this.openCalibrationModal();
      });
    this.calibrationEl
      .querySelector('[data-cal="close"]')!
      .addEventListener('click', () => this.closeCalibrationModal());

    this.stopCalPolling();
    const poll = () => {
      const pads = this.actions.listGamepads();
      if (pads.length === 0) {
        this.calLiveGamepadsEl.textContent =
          'No gamepad or steering wheel detected yet — press a pedal or turn the wheel to wake browser Gamepad API.';
      } else {
        this.calLiveGamepadsEl.innerHTML = pads
          .map((p) => {
            const axes = p.axes
              .slice(0, 6)
              .map((v, i) => `A${i}:${v.toFixed(2)}`)
              .join(' ');
            return `<div><strong>#${p.index} ${escapeHtml(p.id)}</strong><br/><code>${axes}</code></div>`;
          })
          .join('');
      }
    };
    poll();
    this.calPollTimer = window.setInterval(poll, 120);
  }

  closeCalibrationModal(): void {
    this.calibrationEl.hidden = true;
    this.stopCalPolling();
  }

  private stopCalPolling(): void {
    if (this.calPollTimer !== null) {
      window.clearInterval(this.calPollTimer);
      this.calPollTimer = null;
    }
  }

  dispose(): void {
    this.stopCalPolling();
  }
}

const SVG_WINGED_IDS = new Set<CarId>([
  'koenigsegg',
  'valkyrie',
  'gt3rs',
  'huracan_sto',
  'amg_gt_black',
  'ford_gt',
  'venom_f5',
]);

const SVG_SALOON_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'maybach_s680',
  'bentley_flying_spur',
  'porsche_panamera',
]);

const SVG_COUPE_IDS = new Set<CarId>([
  'bentley_continental',
  'aston_db12',
  'ferrari_roma',
  'bmw_m8',
  'lexus_lc500',
]);

function buildCarProfileSvg(car: CarPreset): string {
  const paint = `#${car.paintHex.toString(16).padStart(6, '0')}`;
  const accent = car.accentHex;
  const gradId = `ccPaint_${car.id}`;
  const isSaloon = SVG_SALOON_IDS.has(car.id);
  const isCoupe = SVG_COUPE_IDS.has(car.id);
  const hasWing = SVG_WINGED_IDS.has(car.id);

  // Silhouette coordinates inside 180 x 62 viewBox (car faces right)
  let bodyPath = '';
  let glassPath = '';
  let wingPath = '';
  let fx = 138;
  let rx = 42;
  let wy = 47;
  let wr = 11.2;

  if (isSaloon) {
    // Long-wheelbase luxury saloon with upright grille & notchback trunk
    fx = 141;
    rx = 39;
    wy = 46;
    wr = 11.4;
    bodyPath =
      'M16,44 L14,32 C14,27 20,25 32,24 L54,14 C65,11 102,11 116,15 L140,24 C157,25 166,28 167,36 L167,44 L154,45 C154,34 128,34 128,45 L52,45 C52,34 26,34 26,45 Z';
    glassPath =
      'M50,24 L61,15 L112,15 L133,24 Z';
  } else if (isCoupe) {
    // Sculpted GT coupe with long hood & fastback roofline
    fx = 139;
    rx = 41;
    wy = 46.5;
    wr = 11.2;
    bodyPath =
      'M16,44 L15,35 C16,28 24,25 36,24 L57,15 C70,12 99,13 114,20 L141,25 C157,26 165,30 166,38 L166,44 L152,45 C152,34 126,34 126,45 L54,45 C54,34 28,34 28,45 Z';
    glassPath =
      'M52,24 L63,16 L108,16 L128,24 Z';
  } else {
    // Low-slung mid-engine supercar / hypercar wedge
    fx = 137;
    rx = 42;
    wy = 47;
    wr = 11.2;
    bodyPath =
      'M15,44 L16,35 C18,29 24,26 37,25 L62,15 C76,12 103,13 117,21 L143,26 C158,28 166,32 167,39 L166,44 L150,45 C150,34 124,34 124,45 L55,45 C55,34 29,34 29,45 Z';
    glassPath =
      'M59,24 L69,16 L106,16 L124,24 Z';
    if (hasWing) {
      wingPath =
        '<path d="M16,25 L26,25 L24,18 L12,17 L13,20 L21,21 Z" fill="#0f172a" stroke="rgba(226,232,240,0.5)" stroke-width="0.9"/>';
    }
  }

  const drawWheel = (cx: number) => `
    <g transform="translate(${cx}, ${wy})">
      <circle r="${wr}" fill="#0b111c" stroke="#1e293b" stroke-width="1.2"/>
      <circle r="${wr * 0.68}" fill="#cbd5e1" fill-opacity="0.16" stroke="#94a3b8" stroke-width="1.2"/>
      <path d="M-3,1 A4.5,4.5 0 0 1 1,-4" stroke="${accent}" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <circle r="2.2" fill="#e2e8f0"/>
    </g>
  `;

  return `
    <svg class="cc-car-svg" viewBox="0 0 180 62" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="12" x2="170" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${paint}" stop-opacity="0.95"/>
          <stop offset="48%" stop-color="#ffffff" stop-opacity="0.22"/>
          <stop offset="50%" stop-color="${paint}" stop-opacity="1"/>
          <stop offset="100%" stop-color="${paint}" stop-opacity="0.82"/>
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="56" rx="74" ry="3.5" fill="#020617" fill-opacity="0.72"/>
      <ellipse cx="90" cy="55.5" rx="60" ry="1.8" fill="${accent}" fill-opacity="0.28"/>
      ${wingPath}
      <path d="${bodyPath}" fill="url(#${gradId})" stroke="rgba(255,255,255,0.28)" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="${glassPath}" fill="#091323" fill-opacity="0.88" stroke="rgba(148,163,184,0.4)" stroke-width="0.9"/>
      <path d="M35,34 L145,35" stroke="rgba(255,255,255,0.22)" stroke-width="0.9" stroke-linecap="round"/>
      <rect x="155" y="31" width="9" height="3.2" rx="1.5" fill="#f8fafc" fill-opacity="0.92"/>
      <rect x="15" y="29" width="7" height="3.2" rx="1.4" fill="#ef4444" fill-opacity="0.92"/>
      ${drawWheel(rx)}
      ${drawWheel(fx)}
    </svg>
  `.trim();
}

function formatLapTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
