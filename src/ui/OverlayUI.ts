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
  evaluateGearEngagementPulse,
  evaluateGearIndicatorAlert,
  resetGearIndicatorAlertTracker,
} from '../sim/gearIndicatorAlert';
import {
  DEFAULT_DRIVING_SETTINGS,
  GRAPHICS_QUALITY_LABELS,
  GRAPHICS_QUALITY_ORDER,
  clampDrivingSettings,
  type DrivingSettings,
  type GraphicsQuality,
  type TouchHandedness,
  type TouchShifterMode,
  type TouchSteeringMode,
} from '../sim/drivingSettings';
import {getCarShifterLayout} from '../sim/shifterLayouts';
import {
  DEFAULT_HAPTIC_INTENSITY_PCT,
  clampHapticIntensityPercent,
  formatHapticHudBadge,
  formatHapticIntensityLabel,
} from '../sim/hapticsConfig';
import {buildLapTimerViewModel, formatLapTime} from '../sim/lapTimer';
import {
  classifyTireCondition,
  classifyTireTemperature,
} from '../sim/tireWear';
import {DRIVE_MODE_PRESETS, getVehicleTechProfile} from '../sim/vehicleTech';
import {HANDLING_PRESETS} from '../sim/vehicleDynamics';
import {formatScaleXRatio} from '../sim/touchLayout';
import type {DisplayViewportSnapshot} from '../systems/DisplayManager';
import type {ConnectedGamepadInfo} from '../systems/InputManager';
import {
  CarThumbnailRenderer,
  buildSpecSyncedCarSvg,
} from '../world/CarThumbnailRenderer';
import {
  computeCarDesignSignature,
  getShowroomSpecForCar,
  type ShowroomOpenPanelsState,
  type ShowroomPanelKey,
} from '../world/ShowroomCarStage';
import type {
  BackgroundId,
  CarId,
  CarPreset,
  ControlInputs,
  DrivetrainState,
  GameState,
  Gear,
  RaceDifficulty,
  RaceModeIconId,
  RaceModeId,
  RaceOpponentClass,
  RaceProgressionState,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
  SessionReport,
  TimeOfDayId,
  TutorialStep,
  WeatherId,
  WheelCalibration,
} from '../types';
import {BACKGROUND_ORDER, BACKGROUND_PRESETS} from '../world/backgrounds';
import {getCarInteriorSpec} from '../world/cockpitSpecs';
import {TIME_OF_DAY_ORDER, TIME_OF_DAY_PRESETS} from '../world/sunSystem';
import {
  DEFAULT_RACE_TRACK_ID,
  RACE_TRACK_ORDER,
  RACE_TRACK_PRESETS,
  formatRaceTrackStats,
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
  computeTrackMapTransform,
  formatTrackMapViewBox,
  getTrackStartLineSegment,
  sampleTrackCircuitPoint,
  type TrackMapOrientationMode,
  type TrackMapSnapshot,
  type TrackMapZoomMode,
} from '../world/trackMap';
import type {PerformanceMonitorSnapshot} from '../world/performanceLod';
import type {ShowroomCameraPreset} from '../world/showroomCamera';
import {getRaceEnvironmentSpec} from '../world/raceEnvironments';
import {
  DEFAULT_RACE_DIFFICULTY,
  DEFAULT_RACE_MODE_ID,
  RACE_DIFFICULTIES,
  RACE_DIFFICULTY_SPECS,
  RACE_MODE_ORDER,
  RACE_MODE_SPECS,
  createDefaultRaceProgression,
  getBestLapKey,
  getBestModeTrackKey,
  getRaceModeSpec,
} from '../world/raceModes';
import type {HGateContext} from '../sim/hGateShifter';
import {
  CAR_DESIGN_OPTIONS,
  CAR_DESIGN_OPTION_LABELS,
  CAR_DESIGN_OPTION_TAGLINES,
  CAR_PAINT_FINISHES,
  CAR_PAINT_FINISH_SPECS,
  DEFAULT_CUSTOM_SHOWROOM_BG_HEX,
  RIM_COLOR_PRESETS,
  RIM_COLOR_SPECS,
  RIM_SIZES,
  RIM_SIZE_SPECS,
  SHOWROOM_BACKGROUNDS,
  SHOWROOM_BACKGROUND_SPECS,
  TIRE_TYPES,
  TIRE_TYPE_SPECS,
  WHEEL_STYLES,
  WHEEL_STYLE_SPECS,
  designsEqual,
  formatPaintSelectionLabel,
  formatShowroomBackgroundSummary,
  formatWheelSelectionSummary,
  getDefaultCarDesignSelection,
  getDefaultCarPaintSelection,
  getDefaultCarWheelSelection,
  hslToPaintHex,
  loadShowroomBackgroundState,
  normalizePaintHex,
  paintHexToCss,
  paintHexToHsl,
  resolveShowroomBackgroundForCar,
  type CarBodyDesignSelection,
  type CarDesignOption,
  type CarDesignSide,
  type CarPaintFinish,
  type CarPaintSelection,
  type CarShowroomBackgroundSelection,
  type CarWheelSelection,
  type RimColorPresetId,
  type RimSizeId,
  type ShowroomBackgroundId,
  type ShowroomBackgroundScope,
  type ShowroomBackgroundStorageState,
  type TireTypeId,
  type WheelStyleId,
} from '../sim/carCustomization';
import {
  buildDesignOptionPreviewSvg,
  buildShowroomBackgroundPreviewSvg,
  buildWheelStylePreviewSvg,
} from './carDesignPreviews';
import {renderLapTelemetryCharts} from './LapTelemetryChart';
import {HGateShifterWidget, TouchDriverCockpit} from './TouchCockpit';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface OverlayActions {
  onStartDriving: () => void;
  onEnterVR: () => void;
  onSelectCar: (id: CarId) => void;
  onSelectScenario: (id: ScenarioId) => void;
  onSelectRaceTrack: (id: RaceTrackId) => void;
  onSelectRaceOpponentClass: (cls: RaceOpponentClass) => void;
  onSelectRaceMode: (modeId: RaceModeId) => void;
  onSelectRaceDifficulty: (difficulty: RaceDifficulty) => void;
  onAdvanceRaceSeries: () => void;
  onSelectWeather: (id: WeatherId) => void;
  onSelectBackground: (id: BackgroundId) => void;
  onSelectTimeOfDay: (id: TimeOfDayId) => void;
  onResetAutoSky: () => void;
  onTrafficDensityChange: (count: number) => void;
  onHapticsIntensityChange: (pct: number) => void;
  onRotateShowroom: (deltaRad: number, inertiaVelRadS?: number) => void;
  onZoomShowroom?: (value: number, mode?: 'multiply' | 'set') => number;
  onToggleShowroomPanel?: (panel: ShowroomPanelKey) => boolean;
  onPreviewShowroomEngine?: () => number;
  onStepCar?: (delta: -1 | 1) => void;
  onSelectShowroomView: (preset: ShowroomCameraPreset) => void;
  onToggleShowroomSpin: () => boolean;
  onToggleShowroomBeams: () => boolean;
  onResume: () => void;
  onRestart: () => void;
  onRespawnTrack?: () => void;
  onEndSession: () => void;
  onReturnToTitle: () => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onMusicToggle?: () => void;
  onPlayUiSound?: (kind?: 'tap' | 'confirm' | 'toggle') => void;
  onIgnition: () => void;
  onHandbrakeToggle: () => void;
  onToggleSignal: (side: 'left' | 'right') => void;
  onHorn: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onSetGear: (gear: Gear) => void;
  onPrecisionClutchInput: (clutchDepressed: number | null) => void;
  onTouchSteer: (steer: number | null) => void;
  onTouchThrottle: (val: number | null) => void;
  onTouchBrake: (val: number | null) => void;
  onTouchClutch: (val: number | null) => void;
  onShifterGrind: (reason: 'clutch' | 'direction' | 'overspeed') => void;
  onOpenCalibration: () => void;
  onSaveCalibration: (cal: WheelCalibration) => void;
  onResetCalibration: () => WheelCalibration;
  getCalibration: () => WheelCalibration;
  listGamepads: () => ConnectedGamepadInfo[];
  onResetTutorialStep: () => void;
  onCycleDriveMode: () => void;
  onToggleTcs: () => void;
  onToggleAutoRevMatch: () => void;
  onCycleHandlingPreset: () => void;
  onToggleCabinGlance: () => void;
  onDrivingSettingsChange: (settings: DrivingSettings) => void;
  onPreviewCarDesignOption?: (side: CarDesignSide, option: CarDesignOption) => void;
  onApplyCarDesign?: () => void;
  getCarDesignSelection?: (id: CarId) => CarBodyDesignSelection;
  onSelectCarPaint?: (paint: CarPaintSelection) => void;
  getCarPaintSelection?: (id: CarId) => CarPaintSelection;
  onSelectCarWheels?: (wheels: CarWheelSelection) => void;
  getCarWheelSelection?: (id: CarId) => CarWheelSelection;
  onSelectShowroomBackground?: (selection: CarShowroomBackgroundSelection) => void;
  onSelectShowroomBackgroundScope?: (scope: ShowroomBackgroundScope) => void;
  getShowroomBackgroundState?: () => ShowroomBackgroundStorageState;
  onRequestImmersiveLandscape?: () => void;
  onToggleFullscreen?: () => void;
  onDismissPortraitPrompt?: () => void;
}

export class OverlayUI {
  private root: HTMLElement;
  private actions: OverlayActions;

  // Title showroom refs
  private titleCarButtons = new Map<CarId, HTMLButtonElement>();
  private titleCarPreviews = new Map<CarId, HTMLElement>();
  private titleCarRenderedSigs = new Map<CarId, string>();
  private spotPreviewRenderedSig = '';
  private thumbnailRenderer: CarThumbnailRenderer | null = null;
  private thumbnailQueue: CarId[] = [];
  private thumbnailRafId: number | null = null;
  private thumbnailObserver: IntersectionObserver | null = null;
  private titleScenarioButtons = new Map<ScenarioId, HTMLButtonElement>();
  private titleRaceTrackButtons = new Map<RaceTrackId, HTMLButtonElement>();
  private titleRaceClassButtons = new Map<RaceOpponentClass, HTMLButtonElement>();
  private titleRaceModeButtons = new Map<RaceModeId, HTMLButtonElement>();
  private titleRaceDifficultyButtons = new Map<RaceDifficulty, HTMLButtonElement>();
  private raceModeBriefEl!: HTMLElement;
  private raceCareerBarEl!: HTMLElement;
  private raceClassBarEl!: HTMLElement;
  private titleWeatherButtons = new Map<WeatherId, HTMLButtonElement>();
  private titleBackgroundButtons = new Map<BackgroundId, HTMLButtonElement>();
  private titleTimeButtons = new Map<TimeOfDayId, HTMLButtonElement>();
  private titleSolarReadoutEl!: HTMLElement;
  private raceConfigPanelEl!: HTMLElement;
  private configColEl!: HTMLElement;
  private garageSearchEl!: HTMLInputElement;
  private garageSearchClearBtn!: HTMLButtonElement;
  private garageCountEl!: HTMLElement;
  private garageEmptyEl!: HTMLElement;
  private bgSyncBtnEl!: HTMLButtonElement;
  private activeGarageFilter: 'all' | 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM' = 'all';
  private hasInitializedCarScroll = false;
  private showroomViewButtons = new Map<ShowroomCameraPreset, HTMLButtonElement>();
  private showroomPanelButtons = new Map<ShowroomPanelKey, HTMLButtonElement>();
  private showroomZoomResetBtn!: HTMLButtonElement;
  private showroomRevBtn!: HTMLButtonElement;
  private showroomSpinBtn!: HTMLButtonElement;
  private showroomBeamsBtn!: HTMLButtonElement;
  private stagePrevBtn!: HTMLButtonElement;
  private stageNextBtn!: HTMLButtonElement;
  private currentCarId: CarId = DEFAULT_CAR.id;
  private titleScreenEl!: HTMLElement;
  private mobileShowroomTabsEl!: HTMLElement;
  private mobileShowroomTabButtons = new Map<
    'stage' | 'garage' | 'world' | 'setup',
    HTMLButtonElement
  >();
  private mobileLaunchBarEl!: HTMLElement;
  private mobileStartCarEl!: HTMLElement;
  private mobileVrBtn!: HTMLButtonElement;
  private hudFocusBtn!: HTMLButtonElement;
  private hudFocusLabelEl!: HTMLElement;
  private hudCabinGlanceBtn!: HTMLButtonElement;
  private hudFullscreenBtn!: HTMLButtonElement;
  private hudFullscreenLabelEl!: HTMLElement;
  private hudDrawerFullscreenBtn!: HTMLButtonElement;
  private pauseFullscreenBtn!: HTMLButtonElement;
  private rotateGuardEl!: HTMLElement;
  private pauseFocusBtn!: HTMLButtonElement;
  private pauseTouchBtn!: HTMLButtonElement;
  private pauseClutchBtn!: HTMLButtonElement;
  private pauseHandBtn!: HTMLButtonElement;
  private pauseShifterBtn!: HTMLButtonElement;
  private pauseSteerBtn!: HTMLButtonElement;
  private hudMinimalFocus = false;
  private cabinGlanceActive = false;
  private touchModeUserOverride: boolean | null = null;
  private mapVisibleUserOverride: boolean | null = null;

  // Selected vehicle spotlight refs
  private spotAccentEl!: HTMLElement;
  private spotPreviewEl!: HTMLElement;
  private spotCategoryEl!: HTMLElement;
  private spotIndexEl!: HTMLElement;
  private spotNameEl!: HTMLElement;
  private spotSummaryEl!: HTMLElement;
  private spotPowerEl!: HTMLElement;
  private spotTorqueEl!: HTMLElement;
  private spotZeroToHundredEl!: HTMLElement;
  private spotTopSpeedEl!: HTMLElement;
  private spotSelectBtn!: HTMLButtonElement;
  private spotTechRowEl!: HTMLElement;
  private customizerDockEl!: HTMLElement;
  private customizerBodyEl!: HTMLElement;
  private customizerCollapseBtn!: HTMLButtonElement;
  private customizerCollapsed = false;
  private customizerTabButtons = new Map<
    'paint' | 'wheels' | 'design' | 'background',
    HTMLButtonElement
  >();
  private activeCustomizerTab: 'paint' | 'wheels' | 'design' | 'background' = 'paint';
  private paintCardEl!: HTMLElement;
  private paintFinishButtons = new Map<CarPaintFinish, HTMLButtonElement>();
  private customColorBoxEl!: HTMLElement;
  private paintHueSliderEl!: HTMLInputElement;
  private paintLightSliderEl!: HTMLInputElement;
  private paintNativeInputEl!: HTMLInputElement;
  private paintHexBadgeEl!: HTMLElement;
  private paintPreviewSwatchEl!: HTMLElement;
  private paintStatusEl!: HTMLElement;
  private paintSavedHintEl!: HTMLElement;
  private previewCarPaint: CarPaintSelection = getDefaultCarPaintSelection(DEFAULT_CAR);
  private savedCarPaint: CarPaintSelection = getDefaultCarPaintSelection(DEFAULT_CAR);
  private customHueDeg = 210;
  private customSatPct = 82;
  private customLightPct = 50;
  private wheelCardEl!: HTMLElement;
  private wheelStyleButtons = new Map<WheelStyleId, HTMLButtonElement>();
  private rimColorPresetButtons = new Map<
    Exclude<RimColorPresetId, 'custom'>,
    HTMLButtonElement
  >();
  private rimCustomPickerWrapEl!: HTMLLabelElement;
  private rimNativeInputEl!: HTMLInputElement;
  private rimHexBadgeEl!: HTMLElement;
  private tireTypeButtons = new Map<TireTypeId, HTMLButtonElement>();
  private rimSizeButtons = new Map<RimSizeId, HTMLButtonElement>();
  private wheelStatusEl!: HTMLElement;
  private wheelSavedHintEl!: HTMLElement;
  private previewCarWheels: CarWheelSelection = getDefaultCarWheelSelection(DEFAULT_CAR);
  private savedCarWheels: CarWheelSelection = getDefaultCarWheelSelection(DEFAULT_CAR);
  private wheelPreviewCarId: CarId | null = null;
  private wheelPreviewRimHex = -1;
  private showroomBgCardEl!: HTMLElement;
  private showroomBgButtons = new Map<ShowroomBackgroundId, HTMLButtonElement>();
  private showroomBgScopeButtons = new Map<ShowroomBackgroundScope, HTMLButtonElement>();
  private showroomBgCustomBarEl!: HTMLElement;
  private showroomBgNativeInputEl!: HTMLInputElement;
  private showroomBgHexBadgeEl!: HTMLElement;
  private showroomBgPresetChipButtons: Array<{hex: number; btn: HTMLButtonElement}> = [];
  private showroomBgStatusEl!: HTMLElement;
  private showroomBgSavedHintEl!: HTMLElement;
  private showroomBgState: ShowroomBackgroundStorageState = loadShowroomBackgroundState();
  private showroomBgCustomSvgHex = -1;
  private bodyDesignCardEl!: HTMLElement;
  private bodyDesignStatusEl!: HTMLElement;
  private bodyDesignSavedHintEl!: HTMLElement;
  private applyDesignBtn!: HTMLButtonElement;
  private frontDesignOptionButtons = new Map<CarDesignOption, HTMLButtonElement>();
  private rearDesignOptionButtons = new Map<CarDesignOption, HTMLButtonElement>();
  private previewCarDesign: CarBodyDesignSelection = getDefaultCarDesignSelection(DEFAULT_CAR);
  private savedCarDesign: CarBodyDesignSelection = getDefaultCarDesignSelection(DEFAULT_CAR);
  private designPreviewCarId: CarId | null = null;
  private designPreviewPaintHex = DEFAULT_CAR.paintHex;

  // HUD quick-switch & settings drawer refs
  private hudScenarioButtons = new Map<ScenarioId, HTMLButtonElement>();
  private hudWeatherButtons = new Map<WeatherId, HTMLButtonElement>();
  private hudTimeButtons = new Map<TimeOfDayId, HTMLButtonElement>();
  private hudSolarReadoutEl!: HTMLElement;
  private hudCarSelectEl!: HTMLSelectElement;
  private hudBgSelectEl!: HTMLSelectElement;
  private hudBgSyncBtnEl!: HTMLButtonElement;
  private hudRaceSettingsEl!: HTMLElement;
  private hudRaceModeSelectEl!: HTMLSelectElement;
  private hudRaceDifficultySelectEl!: HTMLSelectElement;
  private hudRaceTrackSelectEl!: HTMLSelectElement;
  private hudRaceClassSelectEl!: HTMLSelectElement;
  private hudTrafficRowEl!: HTMLElement;
  private hudContextPillEl!: HTMLElement;
  private currentScenarioId: ScenarioId = 'tutorial';
  private currentRaceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private currentRaceOpponentClass: RaceOpponentClass = 'mixed';
  private currentRaceModeId: RaceModeId = DEFAULT_RACE_MODE_ID;
  private currentRaceDifficulty: RaceDifficulty = DEFAULT_RACE_DIFFICULTY;
  private currentRaceProgression: RaceProgressionState = createDefaultRaceProgression();
  private currentWeatherId: WeatherId = 'clear';
  private currentTimeOfDayId: TimeOfDayId = 'auto';
  private currentSolarClockLabel = '09:15';
  private currentSunKelvin = 4850;
  private hudTrafficSlider!: HTMLInputElement;
  private hudTrafficValEl!: HTMLElement;
  private titleHapticsSlider!: HTMLInputElement;
  private titleHapticsValEl!: HTMLElement;
  private hudHapticsSlider!: HTMLInputElement;
  private hudHapticsValEl!: HTMLElement;
  private hudHapticsPillEl!: HTMLElement;
  private currentHapticsIntensityPct = DEFAULT_HAPTIC_INTENSITY_PCT;
  private currentDrivingSettings: DrivingSettings = {...DEFAULT_DRIVING_SETTINGS};
  private titleSteerSensSlider!: HTMLInputElement;
  private titleSteerSensValEl!: HTMLElement;
  private titleGripSlider!: HTMLInputElement;
  private titleGripValEl!: HTMLElement;
  private titleDriftSlider!: HTMLInputElement;
  private titleDriftValEl!: HTMLElement;
  private titleGfxButtons = new Map<GraphicsQuality, HTMLButtonElement>();
  private titleAdaptiveGfxBtn!: HTMLButtonElement;
  private titleMusicBtn!: HTMLButtonElement;
  private hudDrawerMusicBtn!: HTMLButtonElement;
  private pauseMusicBtn!: HTMLButtonElement;
  private titleClutchManualBtn!: HTMLButtonElement;
  private titleClutchAssistBtn!: HTMLButtonElement;
  private titleHandRightBtn!: HTMLButtonElement;
  private titleHandLeftBtn!: HTMLButtonElement;
  private titleShifterGateBtn!: HTMLButtonElement;
  private titleShifterSwipeBtn!: HTMLButtonElement;
  private titleSteerWheelBtn!: HTMLButtonElement;
  private titleSteerButtonsBtn!: HTMLButtonElement;
  private hudSteerSensSlider!: HTMLInputElement;
  private hudSteerSensValEl!: HTMLElement;
  private hudGripSlider!: HTMLInputElement;
  private hudGripValEl!: HTMLElement;
  private hudDriftSlider!: HTMLInputElement;
  private hudDriftValEl!: HTMLElement;
  private hudGfxButtons = new Map<GraphicsQuality, HTMLButtonElement>();
  private hudAdaptiveGfxBtn!: HTMLButtonElement;
  private hudClutchManualBtn!: HTMLButtonElement;
  private hudClutchAssistBtn!: HTMLButtonElement;
  private hudHandRightBtn!: HTMLButtonElement;
  private hudHandLeftBtn!: HTMLButtonElement;
  private hudShifterGateBtn!: HTMLButtonElement;
  private hudShifterSwipeBtn!: HTMLButtonElement;
  private hudSteerWheelBtn!: HTMLButtonElement;
  private hudSteerButtonsBtn!: HTMLButtonElement;
  private hudDomCache = new Map<string, string>();
  private lastTrackMapUpdateMs = 0;
  private hudElemPropCache = new WeakMap<Element, Record<string, string>>();
  private hudWorldDrawerEl!: HTMLElement;
  private hudWorldToggleBtn!: HTMLButtonElement;
  private hudMapToggleBtn!: HTMLButtonElement;
  private hudPerfToggleBtn!: HTMLButtonElement;
  private perfMonitorOpen = true;
  private hudPerfMonitorEl!: HTMLElement;
  private hudPerfFpsEl!: HTMLElement;
  private hudPerfFrameMsEl!: HTMLElement;
  private hudPerfMemoryEl!: HTMLElement;
  private hudPerfLoadEl!: HTMLElement;
  private hudPerfQualityEl!: HTMLElement;
  private hudPerfReductionsEl!: HTMLElement;
  private quickSettingsTabButtons = new Map<
    'world' | 'drive' | 'touch' | 'system',
    HTMLButtonElement
  >();
  private activeSettingsTab: 'world' | 'drive' | 'touch' | 'system' = 'world';
  private worldDrawerOpen = false;
  private mapVisible = true;
  private hudEl!: HTMLElement;
  private hudBottomDockEl!: HTMLElement;
  private hudControlsToggleBtn!: HTMLButtonElement;
  private controlsDockOpen = false;
  private hudTouchToggleBtn!: HTMLButtonElement;
  private touchCockpitMode = false;
  private lastRpmBandCarId: string | null = null;
  private hudDrawerDriveModeBtn!: HTMLButtonElement;
  private hudDrawerTcsBtn!: HTMLButtonElement;
  private hudDrawerRevMatchBtn!: HTMLButtonElement;
  private hudDrawerHandlingBtn!: HTMLButtonElement;
  private hudDrawerCleanHudBtn!: HTMLButtonElement;
  private hudDrawerCabinGlanceBtn!: HTMLButtonElement;
  private hudDrawerTouchBtn!: HTMLButtonElement;
  private hudDrawerMuteBtn!: HTMLButtonElement;
  private touchDriverCockpit!: TouchDriverCockpit;
  private dockHGateShifter!: HGateShifterWidget;
  private latestShifterContext: HGateContext = {
    clutchDepressed: 0,
    engineRunning: false,
    rpm: 0,
    speedMs: 0,
    car: DEFAULT_CAR,
    nowMs: 0,
  };
  private shifterContextOut: HGateContext = {
    clutchDepressed: 0,
    engineRunning: false,
    rpm: 0,
    speedMs: 0,
    car: DEFAULT_CAR,
    nowMs: 0,
  };
  private instantClutchDepressed: number | null = null;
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
  private hudTireRowEl!: HTMLElement;
  private hudTireStatusEl!: HTMLElement;
  private hudTirePctEl!: HTMLElement;
  private hudTireTrackEl!: HTMLElement;
  private hudTireFillEl!: HTMLElement;
  private hudTireTempCellEl!: HTMLElement;
  private hudTireTempStatusEl!: HTMLElement;
  private hudTireTempValEl!: HTMLElement;
  private hudTireTempTrackEl!: HTMLElement;
  private hudTireTempFillEl!: HTMLElement;
  private hudDistEl!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private hudAssistEl!: HTMLElement;
  private hudShiftStatusEl!: HTMLElement;
  private hudStep1El!: HTMLElement;
  private hudStep2El!: HTMLElement;
  private hudStep3El!: HTMLElement;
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
  private hudMuteLabelEl!: HTMLElement;
  private hudAlertBannerEl!: HTMLElement;
  private hudDriveModeBtn!: HTMLButtonElement;
  private hudTcsBtn!: HTMLButtonElement;
  private hudRevMatchBtn!: HTMLButtonElement;
  private hudHandlingBtn!: HTMLButtonElement;
  private hudTechPowerLabelEl!: HTMLElement;
  private hudTechPowerValEl!: HTMLElement;
  private hudTechAeroValEl!: HTMLElement;
  private hudTechBrakeValEl!: HTMLElement;
  private hudTechGForceValEl!: HTMLElement;
  private hudTechSlipValEl!: HTMLElement;
  private hudTechSurfaceValEl!: HTMLElement;

  // Overhead track minimap refs
  private hudMapContainerEl!: HTMLElement;
  private hudMapTitleEl!: HTMLElement;
  private hudMapSvgEl!: SVGSVGElement;
  private hudMapWorldGroupEl!: SVGGElement;
  private hudMapCompassNeedleEl!: HTMLElement;
  private hudMapProgressEl!: HTMLElement;
  private hudMapZoomBtnEl!: HTMLButtonElement;
  private hudMapOrientationBtnEl!: HTMLButtonElement;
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
  private mapOrientationMode: TrackMapOrientationMode = 'static';
  private lastTrackMapSnapshot: TrackMapSnapshot | null = null;

  // Tutorial banner refs
  private tutorialBoxEl!: HTMLElement;
  private tutorialStepLabelEl!: HTMLElement;
  private tutorialMetricEl!: HTMLElement;
  private tutorialTitleEl!: HTMLElement;
  private tutorialInstructionEl!: HTMLElement;
  private tutorialHintEl!: HTMLElement;
  private tutorialProgressFillEl!: HTMLElement;

  // Persistent circuit lap timer refs
  private lapTimerCardEl!: HTMLElement;
  private lapTimerLapEl!: HTMLElement;
  private lapTimerStatusEl!: HTMLElement;
  private lapTimerCurrentEl!: HTMLElement;
  private lapTimerPreviousEl!: HTMLElement;
  private lapTimerBestEl!: HTMLElement;
  private lapTimerDeltaEl!: HTMLElement;

  // Race telemetry banner refs
  private raceBannerEl!: HTMLElement;
  private raceLightEls: HTMLElement[] = [];
  private raceCountdownBadgeEl!: HTMLElement;
  private raceTrackNameEl!: HTMLElement;
  private raceClassPillEl!: HTMLElement;
  private raceMetricLabelEls: HTMLElement[] = [];
  private raceMetricValueEls: HTMLElement[] = [];
  private raceCornerNameEl!: HTMLElement;
  private raceCornerAdvEl!: HTMLElement;

  // Race Winner Celebration overlay refs
  private raceCelebrationEl!: HTMLElement;
  private raceCelebrationHeroEl!: HTMLElement;
  private raceCelebrationWinnerEl!: HTMLElement;
  private raceCelebrationSubEl!: HTMLElement;
  private raceCelebrationRewardsEl!: HTMLElement;
  private raceCelebrationPodiumEl!: HTMLElement;
  private raceCelebrationAdvanceBtn!: HTMLButtonElement;
  private celebrationDismissed = false;
  private renderedCelebrationKey: string | null = null;
  private renderedMapModeId: RaceModeId = DEFAULT_RACE_MODE_ID;

  // Modals
  private pauseEl!: HTMLElement;
  private reportEl!: HTMLElement;
  private calibrationEl!: HTMLElement;
  private transitionLoaderEl!: HTMLElement;
  private transitionTitleEl!: HTMLElement;
  private transitionSubEl!: HTMLElement;
  private transitionPctEl!: HTMLElement;
  private transitionFillEl!: HTMLElement;
  private calLiveGamepadsEl!: HTMLElement;
  private calPollTimer: number | null = null;
  private activeCalibrationDraft: WheelCalibration;

  private lastHudUpdateMs = 0;

  constructor(container: HTMLElement, actions: OverlayActions) {
    this.root = container;
    this.actions = actions;
    this.activeCalibrationDraft = actions.getCalibration();
    this.touchCockpitMode = OverlayUI.detectTouchDevice();
    this.mapVisible = !OverlayUI.isCompactViewport();
    this.buildDom();
    this.root.addEventListener(
      'click',
      (ev) => {
        const target = ev.target as HTMLElement | null;
        const btn = target?.closest('button');
        if (!btn) return;
        if (
          btn.closest(
            '.cc-touch-cockpit, .cc-shifter-card, [data-no-ui-click]'
          )
        ) {
          return;
        }
        const kind = btn.classList.contains('cc-btn-primary') ? 'confirm' : 'tap';
        this.actions.onPlayUiSound?.(kind);
      },
      {passive: true}
    );
    this.setTouchCockpitMode(this.touchCockpitMode);
    this.setGameState('title');
  }

  private static detectTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const touchPoints = (navigator.maxTouchPoints ?? 0) > 0;
    return coarse || (touchPoints && window.innerWidth <= 1366);
  }

  private static isCompactViewport(): boolean {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 820 || window.innerHeight <= 520;
  }

  private getShifterContext = (): HGateContext => {
    const base = this.latestShifterContext;
    const rawClutch =
      this.instantClutchDepressed !== null
        ? Math.max(base.clutchDepressed, this.instantClutchDepressed)
        : base.clutchDepressed;
    const clutch = this.currentDrivingSettings.clutchAssist
      ? Math.max(rawClutch, 1.0)
      : rawClutch;
    const out = this.shifterContextOut;
    out.clutchDepressed = clutch;
    out.engineRunning = base.engineRunning;
    out.rpm = base.rpm;
    out.speedMs = base.speedMs;
    out.car = base.car;
    out.nowMs = performance.now();
    return out;
  };

  isShifterDragging(): boolean {
    return Boolean(
      this.touchDriverCockpit?.isShifterDragging() || this.dockHGateShifter?.isDragging()
    );
  }

  private buildDom(): void {
    this.root.innerHTML = '';

    // =========================================================================
    // 1. SPATIAL SHOWROOM LAUNCHER (Title State)
    // =========================================================================
    const titleScreen = document.createElement('section');
    titleScreen.className = 'cc-title-screen';
    titleScreen.setAttribute('aria-label', 'ClutchCraft XR Showroom');
    titleScreen.dataset.mobileTab = 'stage';
    this.titleScreenEl = titleScreen;

    const titleShell = document.createElement('div');
    titleShell.className = 'cc-title-shell';

    // Top 3-zone showroom bar
    const topBar = document.createElement('header');
    topBar.className = 'cc-topbar';
    topBar.innerHTML = `
      <div class="cc-brand">
        <span class="cc-brand-badge">
          <img
            class="cc-logo-img"
            src="/assets/aistudio/image_fd1cff11.png"
            alt="ClutchCraft XR"
            width="36"
            height="36"
            decoding="async"
          />
        </span>
        <span class="cc-brand-wordmark">ClutchCraft <span class="cc-accent">XR</span></span>
      </div>
      <nav class="cc-topbar-nav" aria-label="Showroom sections">
        <a href="#cc-garage-section">Garage</a>
        <a href="#cc-scenario-section">Scenarios</a>
        <a href="#cc-env-section">Environment</a>
        <a href="#cc-controls-section">Controls</a>
      </nav>
      <div class="cc-topbar-cta">
        <button type="button" class="cc-btn cc-btn-primary" data-start="true">
          <svg class="cc-btn-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Start Driving</span>
        </button>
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

    this.mobileShowroomTabsEl = document.createElement('nav');
    this.mobileShowroomTabsEl.className = 'cc-mobile-showroom-tabs';
    this.mobileShowroomTabsEl.setAttribute('role', 'tablist');
    this.mobileShowroomTabsEl.setAttribute('aria-label', 'Showroom sections');
    const mobileTabs: Array<{
      id: 'stage' | 'garage' | 'world' | 'setup';
      label: string;
    }> = [
      {id: 'stage', label: 'Stage'},
      {id: 'garage', label: 'Garage'},
      {id: 'world', label: 'World'},
      {id: 'setup', label: 'Setup'},
    ];
    mobileTabs.forEach(({id, label}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = `cc-mobile-tab-btn${id === 'stage' ? ' is-active' : ''}`;
      btn.dataset.mobileTabBtn = id;
      btn.dataset.testid = `mobile-tab-${id}`;
      btn.textContent = label;
      btn.setAttribute('aria-selected', id === 'stage' ? 'true' : 'false');
      btn.addEventListener('click', () => this.setMobileShowroomTab(id));
      this.mobileShowroomTabsEl.appendChild(btn);
      this.mobileShowroomTabButtons.set(id, btn);
    });
    titleShell.appendChild(this.mobileShowroomTabsEl);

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
    const jdmCount = CAR_ORDER.filter(
      (id) => CAR_PRESETS[id].category === 'JDM'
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
      <p class="cc-showroom-sub">${CAR_ORDER.length} manual hypercars, supercars, JDM legends &amp; luxury GTs</p>
    `;
    this.garageCountEl = garageHeading.querySelector('[data-ref="garageCount"]')!;

    const filterGroup = document.createElement('div');
    filterGroup.className = 'cc-segmented';
    filterGroup.setAttribute('role', 'group');
    filterGroup.setAttribute('aria-label', 'Filter garage by category');

    type GarageFilter = 'all' | 'Hypercar' | 'Supercar' | 'Luxury' | 'JDM';
    const filterButtons = new Map<GarageFilter, HTMLButtonElement>();
    const filterDefs: Array<{key: GarageFilter; label: string}> = [
      {key: 'all', label: `All (${CAR_ORDER.length})`},
      {key: 'Hypercar', label: `Hyper (${hyperCount})`},
      {key: 'Supercar', label: `Super (${superCount})`},
      {key: 'JDM', label: `JDM (${jdmCount})`},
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
    this.garageSearchEl.placeholder = 'Search model, brand or engine (e.g. V12, Asagiri, Drift, Boxer)...';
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
    if (typeof IntersectionObserver !== 'undefined') {
      this.thumbnailObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const targetId = (entry.target as HTMLElement).dataset.car as CarId | undefined;
            if (targetId) {
              this.enqueueCarThumbnail(targetId, true);
            }
          }
        },
        {root: null, rootMargin: '120px'}
      );
    }
    CAR_ORDER.forEach((id) => {
      const car = CAR_PRESETS[id];
      const design = this.actions.getCarDesignSelection?.(id);
      const spec = getShowroomSpecForCar(car, design);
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
        <div class="cc-car-preview" aria-hidden="true">${buildSpecSyncedCarSvg(car, spec)}</div>
        <div class="cc-car-name">${escapeHtml(car.shortName)}</div>
        <div class="cc-car-engine">${escapeHtml(car.engineLabel)}</div>
        <div class="cc-car-specs">${car.topSpeedKmh} km/h · 0–100 in ${car.zeroToHundredSec}s</div>
      `;
      btn.addEventListener('click', () => this.actions.onSelectCar(id));
      carGrid.appendChild(btn);
      this.titleCarButtons.set(id, btn);
      const previewEl = btn.querySelector('.cc-car-preview') as HTMLElement | null;
      if (previewEl) {
        this.titleCarPreviews.set(id, previewEl);
      }
      this.thumbnailObserver?.observe(btn);
    });
    garageCol.appendChild(carGrid);
    this.syncAllGarageThumbnails(false);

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

    // CENTER STAGE: [ Car name / stats / Select ] + 3D CAR + Swipe hint + [ Prev / Next ]
    const stageCol = document.createElement('div');
    stageCol.className = 'cc-showroom-stage';
    stageCol.setAttribute('data-testid', 'showroom-stage');

    // Top Car Info Header (Car name / stats / Select button)
    const spotlight = document.createElement('div');
    spotlight.className = 'cc-car-spotlight';
    spotlight.setAttribute('data-testid', 'stage-car-header');
    spotlight.innerHTML = `
      <div class="cc-spot-top">
        <div class="cc-spot-head">
          <div class="cc-spot-preview" data-ref="spotPreview" aria-hidden="true"></div>
          <div class="cc-spot-titles">
            <div class="cc-spot-cat-row">
              <span class="cc-spot-swatch" data-ref="spotAccent"></span>
              <span class="cc-spot-cat" data-ref="spotCategory">Luxury · 6.3L NA V12</span>
              <span class="cc-spot-sep" aria-hidden="true">·</span>
              <span class="cc-spot-index" data-ref="spotIndex">1 / ${CAR_ORDER.length}</span>
            </div>
            <h2 class="cc-spot-name" data-ref="spotName">Bellerive Lumiere V12</h2>
          </div>
        </div>
        <div class="cc-spot-metrics" data-testid="stage-car-stats">
          <div class="cc-spot-stat"><span>Power</span><strong data-ref="spotPower">815 hp</strong></div>
          <div class="cc-spot-stat"><span>Torque</span><strong data-ref="spotTorque">760 Nm</strong></div>
          <div class="cc-spot-stat"><span>0–100</span><strong data-ref="spotZero">2.9 s</strong></div>
          <div class="cc-spot-stat"><span>Top Speed</span><strong data-ref="spotTop">342 km/h</strong></div>
        </div>
        <button
          type="button"
          class="cc-btn cc-btn-primary cc-spot-select-btn"
          data-ref="spotSelectBtn"
          data-testid="stage-select-btn"
          aria-label="Select car and start driving"
        >
          <svg class="cc-btn-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Select</span>
        </button>
      </div>
      <p class="cc-spot-summary" data-ref="spotSummary"></p>
      <div class="cc-spot-tech-row" data-ref="spotTechRow" data-testid="spot-tech-row"></div>
    `;
    this.spotPreviewEl = spotlight.querySelector('[data-ref="spotPreview"]')!;
    this.spotAccentEl = spotlight.querySelector('[data-ref="spotAccent"]')!;
    this.spotCategoryEl = spotlight.querySelector('[data-ref="spotCategory"]')!;
    this.spotIndexEl = spotlight.querySelector('[data-ref="spotIndex"]')!;
    this.spotNameEl = spotlight.querySelector('[data-ref="spotName"]')!;
    this.spotSummaryEl = spotlight.querySelector('[data-ref="spotSummary"]')!;
    this.spotPowerEl = spotlight.querySelector('[data-ref="spotPower"]')!;
    this.spotTorqueEl = spotlight.querySelector('[data-ref="spotTorque"]')!;
    this.spotZeroToHundredEl = spotlight.querySelector('[data-ref="spotZero"]')!;
    this.spotTopSpeedEl = spotlight.querySelector('[data-ref="spotTop"]')!;
    this.spotSelectBtn = spotlight.querySelector('[data-ref="spotSelectBtn"]')!;
    this.spotTechRowEl = spotlight.querySelector('[data-ref="spotTechRow"]')!;
    this.spotSelectBtn.addEventListener('click', () => {
      this.actions.onSelectCar(this.currentCarId);
      this.actions.onStartDriving();
    });

    const stageViewport = document.createElement('div');
    stageViewport.className = 'cc-stage-viewport';
    stageViewport.setAttribute('role', 'region');
    stageViewport.setAttribute('aria-label', 'Interactive 3D vehicle preview');

    const stageToolbar = document.createElement('div');
    stageToolbar.className = 'cc-stage-toolbar';
    stageToolbar.setAttribute('role', 'toolbar');
    stageToolbar.setAttribute('aria-label', 'Showroom inspection camera & lighting');
    stageToolbar.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const viewPresets: Array<{preset: ShowroomCameraPreset; label: string}> = [
      {preset: 'hero', label: 'Front 3/4'},
      {preset: 'profile', label: 'Side Profile'},
      {preset: 'rear', label: 'Rear 3/4'},
      {preset: 'cabin', label: 'Cockpit'},
    ];
    for (const {preset, label} of viewPresets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-stage-pill' + (preset === 'hero' ? ' is-active' : '');
      btn.textContent = label;
      btn.dataset.viewPreset = preset;
      btn.setAttribute('aria-pressed', preset === 'hero' ? 'true' : 'false');
      btn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.actions.onSelectShowroomView(preset);
      });
      this.showroomViewButtons.set(preset, btn);
      stageToolbar.appendChild(btn);
    }

    const divider = document.createElement('span');
    divider.className = 'cc-stage-divider';
    divider.setAttribute('aria-hidden', 'true');
    stageToolbar.appendChild(divider);

    this.showroomSpinBtn = document.createElement('button');
    this.showroomSpinBtn.type = 'button';
    this.showroomSpinBtn.className = 'cc-stage-pill cc-spin-btn';
    this.showroomSpinBtn.textContent = '360° Spin';
    this.showroomSpinBtn.dataset.testid = 'showroom-spin-btn';
    this.showroomSpinBtn.setAttribute(
      'aria-label',
      'Toggle smooth 360-degree camera rotation around the vehicle'
    );
    this.showroomSpinBtn.setAttribute('aria-pressed', 'false');
    this.showroomSpinBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.showroomSpinBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const next = this.actions.onToggleShowroomSpin();
      this.setShowroomSpin(next);
    });
    stageToolbar.appendChild(this.showroomSpinBtn);

    this.showroomBeamsBtn = document.createElement('button');
    this.showroomBeamsBtn.type = 'button';
    this.showroomBeamsBtn.className = 'cc-stage-pill cc-beams-btn';
    this.showroomBeamsBtn.textContent = 'Beams: DRL';
    this.showroomBeamsBtn.dataset.testid = 'showroom-beams-btn';
    this.showroomBeamsBtn.setAttribute('aria-pressed', 'false');
    this.showroomBeamsBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.showroomBeamsBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const next = this.actions.onToggleShowroomBeams();
      this.setShowroomBeams(next);
    });
    stageToolbar.appendChild(this.showroomBeamsBtn);

    const panelDivider = document.createElement('span');
    panelDivider.className = 'cc-stage-divider';
    panelDivider.setAttribute('aria-hidden', 'true');
    stageToolbar.appendChild(panelDivider);

    const panelControls: Array<{panel: ShowroomPanelKey; label: string}> = [
      {panel: 'doors', label: 'Doors'},
      {panel: 'hood', label: 'Hood'},
      {panel: 'trunk', label: 'Trunk'},
    ];
    for (const {panel, label} of panelControls) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'cc-stage-pill cc-stage-panel-btn';
      pBtn.dataset.panel = panel;
      pBtn.dataset.testid = `showroom-panel-${panel}`;
      pBtn.textContent = label;
      pBtn.setAttribute('aria-pressed', 'false');
      pBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      pBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.actions.onToggleShowroomPanel?.(panel);
      });
      this.showroomPanelButtons.set(panel, pBtn);
      stageToolbar.appendChild(pBtn);
    }

    this.showroomRevBtn = document.createElement('button');
    this.showroomRevBtn.type = 'button';
    this.showroomRevBtn.className = 'cc-stage-pill cc-stage-rev-btn';
    this.showroomRevBtn.dataset.testid = 'showroom-rev-btn';
    this.showroomRevBtn.dataset.noUiClick = '1';
    this.showroomRevBtn.textContent = 'Rev Engine';
    this.showroomRevBtn.setAttribute('aria-label', 'Preview vehicle crank and engine exhaust sound');
    this.showroomRevBtn.setAttribute('aria-pressed', 'false');
    this.showroomRevBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.showroomRevBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.actions.onPreviewShowroomEngine?.();
    });
    stageToolbar.appendChild(this.showroomRevBtn);

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.type = 'button';
    zoomOutBtn.className = 'cc-stage-pill cc-stage-zoom-btn';
    zoomOutBtn.dataset.testid = 'showroom-zoom-out';
    zoomOutBtn.textContent = '−';
    zoomOutBtn.setAttribute('aria-label', 'Zoom out camera');
    zoomOutBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    zoomOutBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.actions.onZoomShowroom?.(1.14, 'multiply');
    });

    this.showroomZoomResetBtn = document.createElement('button');
    this.showroomZoomResetBtn.type = 'button';
    this.showroomZoomResetBtn.className = 'cc-stage-pill cc-stage-zoom-reset';
    this.showroomZoomResetBtn.dataset.testid = 'showroom-zoom-reset';
    this.showroomZoomResetBtn.textContent = '1.0×';
    this.showroomZoomResetBtn.setAttribute('aria-label', 'Reset showroom camera zoom');
    this.showroomZoomResetBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.showroomZoomResetBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.actions.onZoomShowroom?.(1.0, 'set');
    });

    const zoomInBtn = document.createElement('button');
    zoomInBtn.type = 'button';
    zoomInBtn.className = 'cc-stage-pill cc-stage-zoom-btn';
    zoomInBtn.dataset.testid = 'showroom-zoom-in';
    zoomInBtn.textContent = '+';
    zoomInBtn.setAttribute('aria-label', 'Zoom in camera');
    zoomInBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    zoomInBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.actions.onZoomShowroom?.(0.88, 'multiply');
    });

    stageToolbar.append(zoomOutBtn, this.showroomZoomResetBtn, zoomInBtn);

    // Compact Carousel Controls (placed inside slim customizer dock header to keep circular platform clear)
    this.stagePrevBtn = document.createElement('button');
    this.stagePrevBtn.type = 'button';
    this.stagePrevBtn.className = 'cc-stage-nav-btn cc-stage-prev-btn';
    this.stagePrevBtn.dataset.testid = 'stage-prev-car';
    this.stagePrevBtn.setAttribute('aria-label', 'Previous car');
    this.stagePrevBtn.title = 'Previous car';
    this.stagePrevBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
      <span class="cc-stage-nav-label">Prev</span>
    `;
    this.stagePrevBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.stagePrevBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.stepCar(-1);
    });

    this.stageNextBtn = document.createElement('button');
    this.stageNextBtn.type = 'button';
    this.stageNextBtn.className = 'cc-stage-nav-btn cc-stage-next-btn';
    this.stageNextBtn.dataset.testid = 'stage-next-car';
    this.stageNextBtn.setAttribute('aria-label', 'Next car');
    this.stageNextBtn.title = 'Next car';
    this.stageNextBtn.innerHTML = `
      <span class="cc-stage-nav-label">Next</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
    `;
    this.stageNextBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.stageNextBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.stepCar(1);
    });

    stageViewport.append(stageToolbar);

    const activeStagePointers = new Map<number, {x: number; y: number}>();
    let prevPinchDist = 0;
    let draggingStage = false;
    let lastStageX = 0;
    let lastStageTime = 0;
    let dragVelocityRadS = 0;
    const getPinchDistance = (): number => {
      if (activeStagePointers.size < 2) return 0;
      const pts = Array.from(activeStagePointers.values());
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };
    stageViewport.addEventListener('pointerdown', (ev) => {
      activeStagePointers.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
      stageViewport.setPointerCapture?.(ev.pointerId);
      if (activeStagePointers.size >= 2) {
        draggingStage = false;
        dragVelocityRadS = 0;
        prevPinchDist = getPinchDistance();
        stageViewport.classList.remove('is-dragging');
      } else {
        draggingStage = true;
        lastStageX = ev.clientX;
        lastStageTime = performance.now();
        dragVelocityRadS = 0;
        stageViewport.classList.add('is-dragging');
      }
    });
    stageViewport.addEventListener('pointermove', (ev) => {
      if (activeStagePointers.has(ev.pointerId)) {
        activeStagePointers.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
      }
      if (activeStagePointers.size >= 2) {
        const nextDist = getPinchDistance();
        if (prevPinchDist > 8 && nextDist > 8) {
          const zoomDelta = prevPinchDist / nextDist;
          this.actions.onZoomShowroom?.(zoomDelta, 'multiply');
        }
        prevPinchDist = nextDist;
        return;
      }
      if (!draggingStage) return;
      const now = performance.now();
      const dtSec = Math.max(0.004, (now - lastStageTime) / 1000);
      const dx = ev.clientX - lastStageX;
      lastStageX = ev.clientX;
      lastStageTime = now;
      if (Math.abs(dx) > 0) {
        const deltaRad = dx * 0.011;
        dragVelocityRadS = dragVelocityRadS * 0.45 + (deltaRad / dtSec) * 0.55;
        this.actions.onRotateShowroom(deltaRad, 0);
      }
    });
    const endStageDrag = (ev: PointerEvent) => {
      activeStagePointers.delete(ev.pointerId);
      stageViewport.releasePointerCapture?.(ev.pointerId);
      if (activeStagePointers.size < 2) {
        prevPinchDist = 0;
      }
      if (activeStagePointers.size === 1) {
        const remaining = Array.from(activeStagePointers.values())[0];
        lastStageX = remaining.x;
        lastStageTime = performance.now();
        dragVelocityRadS = 0;
        return;
      }
      if (!draggingStage) {
        stageViewport.classList.remove('is-dragging');
        return;
      }
      draggingStage = false;
      stageViewport.classList.remove('is-dragging');
      const staleMs = performance.now() - lastStageTime;
      const inertia = staleMs < 85 ? dragVelocityRadS : 0;
      if (Math.abs(inertia) > 0.14) {
        this.actions.onRotateShowroom(0, inertia);
      }
      dragVelocityRadS = 0;
    };
    stageViewport.addEventListener('pointerup', endStageDrag);
    stageViewport.addEventListener('pointercancel', endStageDrag);
    stageViewport.addEventListener(
      'wheel',
      (ev) => {
        if (Math.abs(ev.deltaY) < 0.5) return;
        ev.preventDefault();
        const factor = ev.deltaY > 0 ? 1.07 : 0.93;
        this.actions.onZoomShowroom?.(factor, 'multiply');
      },
      {passive: false}
    );

    const bodyDesignCard = document.createElement('div');
    bodyDesignCard.className = 'cc-body-design-card';
    bodyDesignCard.setAttribute('data-testid', 'car-body-design-panel');
    bodyDesignCard.setAttribute('role', 'region');
    bodyDesignCard.setAttribute('aria-label', 'Front and rear car design customization');
    bodyDesignCard.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const designMetaRow = document.createElement('div');
    designMetaRow.className = 'cc-body-design-meta';
    this.bodyDesignStatusEl = document.createElement('span');
    this.bodyDesignStatusEl.className = 'cc-body-design-status';
    this.bodyDesignStatusEl.dataset.ref = 'designStatus';
    this.bodyDesignSavedHintEl = document.createElement('span');
    this.bodyDesignSavedHintEl.className = 'cc-body-design-saved-hint';
    this.bodyDesignSavedHintEl.dataset.ref = 'designSavedHint';
    designMetaRow.append(this.bodyDesignStatusEl, this.bodyDesignSavedHintEl);

    const buildDesignGroup = (side: CarDesignSide, headingText: string) => {
      const groupEl = document.createElement('div');
      groupEl.className = 'cc-body-design-group';
      groupEl.dataset.side = side;

      const labelEl = document.createElement('div');
      labelEl.className = 'cc-body-design-label';
      labelEl.textContent = headingText;

      const rowEl = document.createElement('div');
      rowEl.className = 'cc-body-design-options';
      rowEl.setAttribute('role', 'radiogroup');
      rowEl.setAttribute('aria-label', headingText);

      const targetMap =
        side === 'front' ? this.frontDesignOptionButtons : this.rearDesignOptionButtons;

      for (const option of CAR_DESIGN_OPTIONS) {
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'cc-design-opt-btn';
        optBtn.dataset.side = side;
        optBtn.dataset.option = option;
        optBtn.dataset.testid = `design-${side}-${option}`;
        const label = CAR_DESIGN_OPTION_LABELS[option];
        const tagline = CAR_DESIGN_OPTION_TAGLINES[side][option];
        optBtn.title = `${label} ${side} — ${tagline}`;
        optBtn.setAttribute('role', 'radio');
        optBtn.setAttribute('aria-label', `${label} ${side} design: ${tagline}`);
        optBtn.setAttribute('aria-checked', 'false');
        optBtn.innerHTML = `
          <span class="cc-design-opt-preview" data-ref="optPreview" aria-hidden="true"></span>
          <span class="cc-design-opt-name">${escapeHtml(label)}</span>
        `;
        optBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        optBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.previewCarDesign = {...this.previewCarDesign, [side]: option};
          this.refreshCarDesignPanelUI();
          this.actions.onPreviewCarDesignOption?.(side, option);
        });
        targetMap.set(option, optBtn);
        rowEl.appendChild(optBtn);
      }

      groupEl.append(labelEl, rowEl);
      return groupEl;
    };

    const designGroupsWrap = document.createElement('div');
    designGroupsWrap.className = 'cc-body-design-groups';
    designGroupsWrap.append(
      buildDesignGroup('front', 'FRONT DESIGN'),
      buildDesignGroup('rear', 'REAR DESIGN')
    );

    const designFooter = document.createElement('div');
    designFooter.className = 'cc-body-design-footer';
    this.applyDesignBtn = document.createElement('button');
    this.applyDesignBtn.type = 'button';
    this.applyDesignBtn.className = 'cc-btn cc-btn-primary cc-apply-design-btn';
    this.applyDesignBtn.dataset.testid = 'apply-design-btn';
    this.applyDesignBtn.textContent = 'Apply Design';
    this.applyDesignBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.applyDesignBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.actions.onApplyCarDesign?.();
    });
    designFooter.append(designMetaRow, this.applyDesignBtn);

    bodyDesignCard.append(designGroupsWrap, designFooter);
    bodyDesignCard.hidden = true;
    this.bodyDesignCardEl = bodyDesignCard;

    // Ultra-compact Paint Color & Finish Panel (2 sleek rows so car & circle platform stay unobstructed)
    const paintCard = document.createElement('div');
    paintCard.className = 'cc-paint-card';
    paintCard.setAttribute('data-testid', 'car-paint-panel');
    paintCard.setAttribute('role', 'region');
    paintCard.setAttribute('aria-label', 'Custom paint color and finish customization');
    paintCard.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    this.customColorBoxEl = document.createElement('div');
    this.customColorBoxEl.className = 'cc-custom-color-box is-active';
    this.customColorBoxEl.dataset.testid = 'custom-color-box';

    const customLabel = document.createElement('span');
    customLabel.className = 'cc-custom-inline-label';
    customLabel.textContent = 'COLOR';

    const slidersWrap = document.createElement('div');
    slidersWrap.className = 'cc-custom-sliders';

    this.paintHueSliderEl = document.createElement('input');
    this.paintHueSliderEl.type = 'range';
    this.paintHueSliderEl.className = 'cc-paint-slider cc-paint-hue-slider';
    this.paintHueSliderEl.min = '0';
    this.paintHueSliderEl.max = '359';
    this.paintHueSliderEl.step = '1';
    this.paintHueSliderEl.value = '210';
    this.paintHueSliderEl.dataset.testid = 'paint-hue-slider';
    this.paintHueSliderEl.setAttribute('aria-label', 'Custom paint color hue slider');
    this.paintHueSliderEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    this.paintLightSliderEl = document.createElement('input');
    this.paintLightSliderEl.type = 'range';
    this.paintLightSliderEl.className = 'cc-paint-slider cc-paint-light-slider';
    this.paintLightSliderEl.min = '4';
    this.paintLightSliderEl.max = '96';
    this.paintLightSliderEl.step = '1';
    this.paintLightSliderEl.value = '50';
    this.paintLightSliderEl.dataset.testid = 'paint-light-slider';
    this.paintLightSliderEl.setAttribute('aria-label', 'Custom paint brightness slider');
    this.paintLightSliderEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const applyCustomSliders = () => {
      this.customHueDeg = Number(this.paintHueSliderEl.value) || 0;
      this.customLightPct = Math.max(4, Math.min(96, Number(this.paintLightSliderEl.value) || 50));
      if (this.customSatPct < 30) {
        this.customSatPct = 82;
      }
      const colorHex = hslToPaintHex(this.customHueDeg, this.customSatPct, this.customLightPct);
      this.previewCarPaint = {
        colorHex,
        finish: this.previewCarPaint.finish,
      };
      this.refreshCarPaintPanelUI();
      this.refreshCarDesignPanelUI();
      this.actions.onSelectCarPaint?.({...this.previewCarPaint});
    };

    this.paintHueSliderEl.addEventListener('input', (ev) => {
      ev.stopPropagation();
      applyCustomSliders();
    });
    this.paintLightSliderEl.addEventListener('input', (ev) => {
      ev.stopPropagation();
      applyCustomSliders();
    });

    slidersWrap.append(this.paintHueSliderEl, this.paintLightSliderEl);

    const pickerPair = document.createElement('div');
    pickerPair.className = 'cc-custom-picker-pair';

    this.paintNativeInputEl = document.createElement('input');
    this.paintNativeInputEl.type = 'color';
    this.paintNativeInputEl.className = 'cc-paint-native-input';
    this.paintNativeInputEl.dataset.testid = 'paint-color-input';
    this.paintNativeInputEl.setAttribute('aria-label', 'Fine-tune custom paint color');
    this.paintNativeInputEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.paintNativeInputEl.addEventListener('input', (ev) => {
      ev.stopPropagation();
      const colorHex = normalizePaintHex(
        this.paintNativeInputEl.value,
        this.previewCarPaint.colorHex
      );
      const hsl = paintHexToHsl(colorHex);
      this.customHueDeg = hsl.h;
      this.customSatPct = hsl.s;
      this.customLightPct = Math.max(4, Math.min(96, hsl.l));
      this.previewCarPaint = {
        colorHex,
        finish: this.previewCarPaint.finish,
      };
      this.refreshCarPaintPanelUI();
      this.refreshCarDesignPanelUI();
      this.actions.onSelectCarPaint?.({...this.previewCarPaint});
    });

    this.paintHexBadgeEl = document.createElement('span');
    this.paintHexBadgeEl.className = 'cc-paint-hex-badge';
    this.paintHexBadgeEl.dataset.testid = 'paint-hex-badge';
    this.paintHexBadgeEl.textContent = '#DBEAFE';

    this.paintPreviewSwatchEl = document.createElement('span');
    this.paintPreviewSwatchEl.className = 'cc-paint-preview-chip';
    this.paintPreviewSwatchEl.dataset.testid = 'paint-preview-swatch';
    this.paintPreviewSwatchEl.setAttribute('aria-hidden', 'true');

    pickerPair.append(this.paintPreviewSwatchEl, this.paintNativeInputEl, this.paintHexBadgeEl);

    this.customColorBoxEl.append(customLabel, slidersWrap, pickerPair);

    const finishRowWrap = document.createElement('div');
    finishRowWrap.className = 'cc-paint-finish-row';

    const finishRow = document.createElement('div');
    finishRow.className = 'cc-paint-finish-grid';
    finishRow.setAttribute('role', 'radiogroup');
    finishRow.setAttribute('aria-label', 'Paint finish');

    for (const finishId of CAR_PAINT_FINISHES) {
      const fSpec = CAR_PAINT_FINISH_SPECS[finishId];
      const fBtn = document.createElement('button');
      fBtn.type = 'button';
      fBtn.className = 'cc-paint-finish-btn';
      fBtn.dataset.finish = finishId;
      fBtn.dataset.testid = `paint-finish-${finishId}`;
      fBtn.title = `${fSpec.label} — ${fSpec.description}`;
      fBtn.setAttribute('role', 'radio');
      fBtn.setAttribute('aria-label', `${fSpec.label} paint finish: ${fSpec.description}`);
      fBtn.setAttribute('aria-checked', 'false');
      fBtn.textContent = fSpec.label;
      fBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      fBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.previewCarPaint = {...this.previewCarPaint, finish: finishId};
        this.refreshCarPaintPanelUI();
        this.actions.onSelectCarPaint?.({...this.previewCarPaint});
      });
      this.paintFinishButtons.set(finishId, fBtn);
      finishRow.appendChild(fBtn);
    }

    const paintMeta = document.createElement('div');
    paintMeta.className = 'cc-paint-inline-meta';
    this.paintStatusEl = document.createElement('span');
    this.paintStatusEl.className = 'cc-body-design-status';
    this.paintStatusEl.dataset.ref = 'paintStatus';
    this.paintSavedHintEl = document.createElement('span');
    this.paintSavedHintEl.className = 'cc-body-design-saved-hint';
    this.paintSavedHintEl.dataset.ref = 'paintSavedHint';
    paintMeta.append(this.paintStatusEl, this.paintSavedHintEl);

    finishRowWrap.append(finishRow, paintMeta);
    paintCard.append(this.customColorBoxEl, finishRowWrap);
    this.paintCardEl = paintCard;

    // Wheel & Rim Customization Panel (10 styles with SVG previews, 11 rim colors + custom picker, 6 tire types, 4 rim sizes)
    const wheelCard = document.createElement('div');
    wheelCard.className = 'cc-wheels-card';
    wheelCard.setAttribute('data-testid', 'car-wheel-panel');
    wheelCard.setAttribute('role', 'region');
    wheelCard.setAttribute('aria-label', 'Wheel, rim, tire, and size customization');
    wheelCard.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const applyWheelChange = (patch: Partial<CarWheelSelection>) => {
      const next: CarWheelSelection = {
        ...this.previewCarWheels,
        ...patch,
      };
      this.previewCarWheels = next;
      this.savedCarWheels = {...next};
      this.refreshCarWheelPanelUI();
      this.actions.onSelectCarWheels?.({...next});
    };

    const styleSection = document.createElement('div');
    styleSection.className = 'cc-wheel-section';
    const styleHead = document.createElement('div');
    styleHead.className = 'cc-wheel-section-head';
    styleHead.innerHTML = `<span class="cc-body-design-label">WHEEL STYLE</span><span class="cc-wheel-section-hint">Preview &amp; tap to apply</span>`;
    const styleGrid = document.createElement('div');
    styleGrid.className = 'cc-wheel-style-grid';
    styleGrid.setAttribute('role', 'radiogroup');
    styleGrid.setAttribute('aria-label', 'Wheel style');

    for (const styleId of WHEEL_STYLES) {
      const wSpec = WHEEL_STYLE_SPECS[styleId];
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'cc-wheel-opt-btn';
      wBtn.dataset.wheelStyle = styleId;
      wBtn.dataset.testid = `wheel-style-${styleId}`;
      wBtn.title = `${wSpec.label} Wheels — ${wSpec.description}`;
      wBtn.setAttribute('role', 'radio');
      wBtn.setAttribute('aria-label', `${wSpec.label} wheels: ${wSpec.description}`);
      wBtn.setAttribute('aria-checked', 'false');
      wBtn.innerHTML = `
        <span class="cc-wheel-opt-preview" data-ref="wheelPreview" aria-hidden="true"></span>
        <span class="cc-wheel-opt-name">${escapeHtml(wSpec.shortLabel)}</span>
      `;
      wBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      wBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        applyWheelChange({style: styleId});
      });
      this.wheelStyleButtons.set(styleId, wBtn);
      styleGrid.appendChild(wBtn);
    }
    styleSection.append(styleHead, styleGrid);

    const rimColorSection = document.createElement('div');
    rimColorSection.className = 'cc-wheel-section';
    const rimColorHead = document.createElement('div');
    rimColorHead.className = 'cc-wheel-section-head';
    const rimHeadLabel = document.createElement('span');
    rimHeadLabel.className = 'cc-body-design-label';
    rimHeadLabel.textContent = 'RIM COLOR';
    this.rimHexBadgeEl = document.createElement('span');
    this.rimHexBadgeEl.className = 'cc-paint-hex-badge cc-rim-hex-badge';
    this.rimHexBadgeEl.dataset.testid = 'rim-hex-badge';
    this.rimHexBadgeEl.textContent = '#DBE2EA';
    rimColorHead.append(rimHeadLabel, this.rimHexBadgeEl);

    const rimColorRow = document.createElement('div');
    rimColorRow.className = 'cc-rim-color-row';
    rimColorRow.setAttribute('role', 'radiogroup');
    rimColorRow.setAttribute('aria-label', 'Rim color');

    for (const colorId of RIM_COLOR_PRESETS) {
      const cSpec = RIM_COLOR_SPECS[colorId];
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.className = 'cc-rim-swatch-btn';
      cBtn.dataset.rimColor = colorId;
      cBtn.dataset.testid = `rim-color-${colorId}`;
      cBtn.title = `${cSpec.label} Rim`;
      cBtn.setAttribute('role', 'radio');
      cBtn.setAttribute('aria-label', `${cSpec.label} rim color`);
      cBtn.setAttribute('aria-checked', 'false');
      cBtn.innerHTML = `
        <span class="cc-rim-swatch-dot" style="background: ${escapeHtml(cSpec.swatchCss)}" aria-hidden="true"></span>
        <span class="cc-rim-swatch-label">${escapeHtml(cSpec.label)}</span>
      `;
      cBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      cBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        applyWheelChange({
          rimColorPreset: colorId,
          rimColorHex: cSpec.colorHex,
        });
      });
      this.rimColorPresetButtons.set(colorId, cBtn);
      rimColorRow.appendChild(cBtn);
    }

    this.rimCustomPickerWrapEl = document.createElement('label');
    this.rimCustomPickerWrapEl.className = 'cc-rim-custom-picker';
    this.rimCustomPickerWrapEl.dataset.testid = 'rim-color-custom';
    this.rimCustomPickerWrapEl.title = 'Custom rim color picker';
    this.rimCustomPickerWrapEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    this.rimNativeInputEl = document.createElement('input');
    this.rimNativeInputEl.type = 'color';
    this.rimNativeInputEl.className = 'cc-rim-native-input';
    this.rimNativeInputEl.dataset.testid = 'rim-color-input';
    this.rimNativeInputEl.setAttribute('aria-label', 'Custom rim color picker');
    this.rimNativeInputEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.rimNativeInputEl.addEventListener('input', (ev) => {
      ev.stopPropagation();
      const rimColorHex = normalizePaintHex(
        this.rimNativeInputEl.value,
        this.previewCarWheels.rimColorHex
      );
      applyWheelChange({
        rimColorPreset: 'custom',
        rimColorHex,
      });
    });

    const customPickerText = document.createElement('span');
    customPickerText.className = 'cc-rim-swatch-label';
    customPickerText.textContent = 'Custom';
    this.rimCustomPickerWrapEl.append(this.rimNativeInputEl, customPickerText);
    rimColorRow.appendChild(this.rimCustomPickerWrapEl);

    rimColorSection.append(rimColorHead, rimColorRow);

    const wheelSpecsGrid = document.createElement('div');
    wheelSpecsGrid.className = 'cc-wheel-specs-grid';

    const tireGroup = document.createElement('div');
    tireGroup.className = 'cc-wheel-section';
    const tireLabel = document.createElement('div');
    tireLabel.className = 'cc-body-design-label';
    tireLabel.textContent = 'TIRE TYPE';
    const tireRow = document.createElement('div');
    tireRow.className = 'cc-tire-type-grid';
    tireRow.setAttribute('role', 'radiogroup');
    tireRow.setAttribute('aria-label', 'Tire type');

    for (const tireId of TIRE_TYPES) {
      const tSpec = TIRE_TYPE_SPECS[tireId];
      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.className = 'cc-wheel-spec-btn';
      tBtn.dataset.tireType = tireId;
      tBtn.dataset.testid = `tire-type-${tireId}`;
      tBtn.title = `${tSpec.label} Tires — ${tSpec.description}`;
      tBtn.setAttribute('role', 'radio');
      tBtn.setAttribute('aria-label', `${tSpec.label} tires: ${tSpec.description}`);
      tBtn.setAttribute('aria-checked', 'false');
      tBtn.textContent = tSpec.shortLabel;
      tBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      tBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        applyWheelChange({tireType: tireId});
      });
      this.tireTypeButtons.set(tireId, tBtn);
      tireRow.appendChild(tBtn);
    }
    tireGroup.append(tireLabel, tireRow);

    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'cc-wheel-section';
    const sizeLabel = document.createElement('div');
    sizeLabel.className = 'cc-body-design-label';
    sizeLabel.textContent = 'RIM SIZE';
    const sizeRow = document.createElement('div');
    sizeRow.className = 'cc-rim-size-grid';
    sizeRow.setAttribute('role', 'radiogroup');
    sizeRow.setAttribute('aria-label', 'Rim size');

    for (const sizeId of RIM_SIZES) {
      const sSpec = RIM_SIZE_SPECS[sizeId];
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'cc-wheel-spec-btn cc-rim-size-btn';
      sBtn.dataset.rimSize = sizeId;
      sBtn.dataset.testid = `rim-size-${sizeId}`;
      sBtn.title = `${sSpec.label} (${sSpec.inchLabel})`;
      sBtn.setAttribute('role', 'radio');
      sBtn.setAttribute('aria-label', `${sSpec.label} rim size (${sSpec.inchLabel})`);
      sBtn.setAttribute('aria-checked', 'false');
      sBtn.innerHTML = `<span class="cc-rim-size-name">${escapeHtml(sSpec.label)}</span><span class="cc-rim-size-inch">${escapeHtml(sSpec.inchLabel)}</span>`;
      sBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      sBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        applyWheelChange({rimSize: sizeId});
      });
      this.rimSizeButtons.set(sizeId, sBtn);
      sizeRow.appendChild(sBtn);
    }
    sizeGroup.append(sizeLabel, sizeRow);

    wheelSpecsGrid.append(tireGroup, sizeGroup);

    const wheelFooter = document.createElement('div');
    wheelFooter.className = 'cc-wheels-footer';
    this.wheelStatusEl = document.createElement('span');
    this.wheelStatusEl.className = 'cc-body-design-status';
    this.wheelStatusEl.dataset.ref = 'wheelStatus';
    this.wheelSavedHintEl = document.createElement('span');
    this.wheelSavedHintEl.className = 'cc-body-design-saved-hint';
    this.wheelSavedHintEl.dataset.ref = 'wheelSavedHint';
    wheelFooter.append(this.wheelStatusEl, this.wheelSavedHintEl);

    wheelCard.append(styleSection, rimColorSection, wheelSpecsGrid, wheelFooter);
    wheelCard.hidden = true;
    this.wheelCardEl = wheelCard;

    // Showroom Garage Background Selector (16 distinct scenes + custom picker + whole-garage / per-car save scope)
    const showroomBgCard = document.createElement('div');
    showroomBgCard.className = 'cc-showroom-bg-card';
    showroomBgCard.setAttribute('data-testid', 'showroom-bg-panel');
    showroomBgCard.setAttribute('role', 'region');
    showroomBgCard.setAttribute('aria-label', 'Showroom garage background selector');
    showroomBgCard.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const bgHead = document.createElement('div');
    bgHead.className = 'cc-showroom-bg-head';
    const bgTitleEl = document.createElement('span');
    bgTitleEl.className = 'cc-body-design-label';
    bgTitleEl.textContent = 'SHOWROOM BACKGROUND';

    const bgScopeBar = document.createElement('div');
    bgScopeBar.className = 'cc-showroom-bg-scope-bar';
    bgScopeBar.setAttribute('role', 'radiogroup');
    bgScopeBar.setAttribute('aria-label', 'Save background for');

    for (const [scopeId, scopeLabel] of [
      ['garage', 'Whole Garage'],
      ['car', 'This Car'],
    ] as const) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'cc-showroom-bg-scope-btn';
      sBtn.dataset.bgScope = scopeId;
      sBtn.dataset.testid = `showroom-bg-scope-${scopeId}`;
      sBtn.setAttribute('role', 'radio');
      sBtn.setAttribute('aria-checked', scopeId === 'garage' ? 'true' : 'false');
      sBtn.textContent = scopeLabel;
      sBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      sBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.actions.onSelectShowroomBackgroundScope?.(scopeId);
      });
      this.showroomBgScopeButtons.set(scopeId, sBtn);
      bgScopeBar.appendChild(sBtn);
    }
    bgHead.append(bgTitleEl, bgScopeBar);

    const bgOptionsGrid = document.createElement('div');
    bgOptionsGrid.className = 'cc-showroom-bg-grid';
    bgOptionsGrid.setAttribute('role', 'radiogroup');
    bgOptionsGrid.setAttribute('aria-label', 'Showroom garage background');

    const getActiveCustomHex = (): number => {
      const active = resolveShowroomBackgroundForCar(this.currentCarId, this.showroomBgState);
      return normalizePaintHex(active.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX);
    };

    const emitShowroomBackground = (selection: CarShowroomBackgroundSelection) => {
      const normalized: CarShowroomBackgroundSelection = {
        id: selection.id,
        customHex: normalizePaintHex(selection.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX),
      };
      this.showroomBgState = {
        ...this.showroomBgState,
        global:
          this.showroomBgState.scope === 'garage'
            ? normalized
            : this.showroomBgState.global,
        perCar:
          this.showroomBgState.scope === 'car'
            ? {...this.showroomBgState.perCar, [this.currentCarId]: normalized}
            : {},
      };
      this.refreshShowroomBackgroundUI();
      this.actions.onSelectShowroomBackground?.(normalized);
    };

    for (const bgId of SHOWROOM_BACKGROUNDS) {
      const bSpec = SHOWROOM_BACKGROUND_SPECS[bgId];
      const bBtn = document.createElement('button');
      bBtn.type = 'button';
      bBtn.className = 'cc-showroom-bg-btn';
      bBtn.dataset.showroomBg = bgId;
      bBtn.dataset.testid = `showroom-bg-${bgId}`;
      bBtn.title = `${bSpec.label} — ${bSpec.description}`;
      bBtn.setAttribute('role', 'radio');
      bBtn.setAttribute('aria-label', `${bSpec.label}: ${bSpec.description}`);
      bBtn.setAttribute('aria-checked', 'false');
      bBtn.innerHTML = `
        <span class="cc-showroom-bg-preview" data-ref="bgPreview" aria-hidden="true">${buildShowroomBackgroundPreviewSvg(bgId)}</span>
        <span class="cc-showroom-bg-name">${escapeHtml(bSpec.shortLabel)}</span>
      `;
      bBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      bBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        emitShowroomBackground({
          id: bgId,
          customHex: getActiveCustomHex(),
        });
      });
      this.showroomBgButtons.set(bgId, bBtn);
      bgOptionsGrid.appendChild(bBtn);
    }

    // Custom background tint controls (quick ambient chips + native color picker)
    this.showroomBgCustomBarEl = document.createElement('div');
    this.showroomBgCustomBarEl.className = 'cc-showroom-bg-custom-bar';
    this.showroomBgCustomBarEl.dataset.testid = 'showroom-bg-custom-bar';
    this.showroomBgCustomBarEl.hidden = true;

    const bgCustomLabel = document.createElement('span');
    bgCustomLabel.className = 'cc-body-design-label';
    bgCustomLabel.textContent = 'CUSTOM TONE';

    const customChipsWrap = document.createElement('div');
    customChipsWrap.className = 'cc-showroom-bg-chips';
    for (const [label, hex] of [
      ['Midnight', 0x1e3a5f],
      ['Emerald', 0x134e4a],
      ['Ultraviolet', 0x3b1d5e],
      ['Amber', 0x6b3a16],
      ['Crimson', 0x5f1924],
      ['Slate', 0x283548],
    ] as const) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'cc-showroom-bg-chip';
      chip.title = `${label} studio tone`;
      chip.setAttribute('aria-label', `${label} custom background tone`);
      chip.style.background = paintHexToCss(hex);
      chip.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      chip.addEventListener('click', (ev) => {
        ev.stopPropagation();
        emitShowroomBackground({id: 'custom_background', customHex: hex});
      });
      this.showroomBgPresetChipButtons.push({hex, btn: chip});
      customChipsWrap.appendChild(chip);
    }

    const bgColorPickerLabel = document.createElement('label');
    bgColorPickerLabel.className = 'cc-showroom-bg-picker-wrap';
    bgColorPickerLabel.title = 'Choose custom garage background color';
    bgColorPickerLabel.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    this.showroomBgNativeInputEl = document.createElement('input');
    this.showroomBgNativeInputEl.type = 'color';
    this.showroomBgNativeInputEl.className = 'cc-showroom-bg-native-input';
    this.showroomBgNativeInputEl.dataset.testid = 'showroom-bg-color-input';
    this.showroomBgNativeInputEl.setAttribute('aria-label', 'Custom showroom background color');
    this.showroomBgNativeInputEl.value = paintHexToCss(DEFAULT_CUSTOM_SHOWROOM_BG_HEX);
    this.showroomBgNativeInputEl.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.showroomBgNativeInputEl.addEventListener('input', (ev) => {
      ev.stopPropagation();
      const customHex = normalizePaintHex(
        this.showroomBgNativeInputEl.value,
        getActiveCustomHex()
      );
      emitShowroomBackground({id: 'custom_background', customHex});
    });

    this.showroomBgHexBadgeEl = document.createElement('span');
    this.showroomBgHexBadgeEl.className = 'cc-paint-hex-badge cc-showroom-bg-hex-badge';
    this.showroomBgHexBadgeEl.dataset.testid = 'showroom-bg-hex-badge';
    this.showroomBgHexBadgeEl.textContent = paintHexToCss(DEFAULT_CUSTOM_SHOWROOM_BG_HEX).toUpperCase();

    bgColorPickerLabel.append(this.showroomBgNativeInputEl, this.showroomBgHexBadgeEl);
    this.showroomBgCustomBarEl.append(bgCustomLabel, customChipsWrap, bgColorPickerLabel);

    const bgFooter = document.createElement('div');
    bgFooter.className = 'cc-showroom-bg-footer';
    this.showroomBgStatusEl = document.createElement('span');
    this.showroomBgStatusEl.className = 'cc-body-design-status';
    this.showroomBgStatusEl.dataset.ref = 'showroomBgStatus';
    this.showroomBgSavedHintEl = document.createElement('span');
    this.showroomBgSavedHintEl.className = 'cc-body-design-saved-hint';
    this.showroomBgSavedHintEl.dataset.ref = 'showroomBgSavedHint';
    bgFooter.append(this.showroomBgStatusEl, this.showroomBgSavedHintEl);

    showroomBgCard.append(bgHead, bgOptionsGrid, this.showroomBgCustomBarEl, bgFooter);
    showroomBgCard.hidden = true;
    this.showroomBgCardEl = showroomBgCard;

    // Slim tabbed + collapsible customizer dock housing Prev/Next, Paint, Wheels, Design & Background
    const customizerDock = document.createElement('div');
    customizerDock.className = 'cc-stage-customizer-dock';
    customizerDock.dataset.testid = 'stage-customizer-dock';
    customizerDock.dataset.activeTab = 'paint';
    customizerDock.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const customizerHeader = document.createElement('div');
    customizerHeader.className = 'cc-customizer-header';
    customizerHeader.setAttribute('data-testid', 'stage-carousel-bar');

    const customizerTabs = document.createElement('div');
    customizerTabs.className = 'cc-customizer-tabs';
    customizerTabs.setAttribute('role', 'tablist');
    customizerTabs.setAttribute('aria-label', 'Vehicle customization sections');

    const customizerBody = document.createElement('div');
    customizerBody.className = 'cc-customizer-body';
    this.customizerBodyEl = customizerBody;

    this.customizerCollapseBtn = document.createElement('button');
    this.customizerCollapseBtn.type = 'button';
    this.customizerCollapseBtn.className = 'cc-customizer-collapse-btn';
    this.customizerCollapseBtn.dataset.testid = 'customizer-collapse-btn';
    this.customizerCollapseBtn.setAttribute('aria-expanded', 'true');
    this.customizerCollapseBtn.setAttribute('aria-label', 'Minimize customization controls');
    this.customizerCollapseBtn.title = 'Minimize or expand customization controls';
    this.customizerCollapseBtn.innerHTML = `<span data-ref="collapseText">Hide</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;

    const setCustomizerCollapsed = (collapsed: boolean) => {
      this.customizerCollapsed = collapsed;
      customizerDock.classList.toggle('is-collapsed', collapsed);
      this.customizerBodyEl.hidden = collapsed;
      this.customizerCollapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      const labelEl = this.customizerCollapseBtn.querySelector('[data-ref="collapseText"]');
      if (labelEl) {
        labelEl.textContent = collapsed ? 'Show' : 'Hide';
      }
    };

    this.customizerCollapseBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.customizerCollapseBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      setCustomizerCollapsed(!this.customizerCollapsed);
    });

    const setCustomizerTab = (tab: 'paint' | 'wheels' | 'design' | 'background') => {
      this.activeCustomizerTab = tab;
      customizerDock.dataset.activeTab = tab;
      this.paintCardEl.hidden = tab !== 'paint';
      this.wheelCardEl.hidden = tab !== 'wheels';
      this.bodyDesignCardEl.hidden = tab !== 'design';
      this.showroomBgCardEl.hidden = tab !== 'background';
      for (const [k, b] of this.customizerTabButtons.entries()) {
        const active = k === tab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      }
    };

    for (const [tabId, tabLabel] of [
      ['paint', 'Paint Color'],
      ['wheels', 'Wheels & Tires'],
      ['design', 'Front & Rear'],
      ['background', 'Background'],
    ] as const) {
      const tabBtn = document.createElement('button');
      tabBtn.type = 'button';
      tabBtn.className = 'cc-customizer-tab-btn' + (tabId === 'paint' ? ' is-active' : '');
      tabBtn.dataset.customizerTab = tabId;
      tabBtn.dataset.testid = `customizer-tab-${tabId}`;
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', tabId === 'paint' ? 'true' : 'false');
      tabBtn.textContent = tabLabel;
      tabBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      tabBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setCustomizerTab(tabId);
        if (this.customizerCollapsed) {
          setCustomizerCollapsed(false);
        }
      });
      this.customizerTabButtons.set(tabId, tabBtn);
      customizerTabs.appendChild(tabBtn);
    }

    customizerHeader.append(
      this.stagePrevBtn,
      customizerTabs,
      this.customizerCollapseBtn,
      this.stageNextBtn
    );
    customizerBody.append(paintCard, wheelCard, bodyDesignCard, showroomBgCard);
    customizerDock.append(customizerHeader, customizerBody);
    this.customizerDockEl = customizerDock;
    setCustomizerTab('paint');
    setCustomizerCollapsed(false);

    stageCol.append(spotlight, stageViewport, customizerDock);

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

    // 12 Race Competition Modes, Difficulty, Rules, Rewards & 10 Circuits
    this.raceConfigPanelEl = document.createElement('div');
    this.raceConfigPanelEl.className = 'cc-race-config-panel';
    this.raceConfigPanelEl.dataset.testid = 'race-config-panel';
    this.raceConfigPanelEl.hidden = true;

    const raceHead = document.createElement('div');
    raceHead.className = 'cc-section-head';
    raceHead.innerHTML = `
      <span class="cc-section-label">Race Competition</span>
      <span class="cc-race-career-summary" data-ref="raceCareerBar">0 Cr · 0 Wins · 0 Trophies</span>
    `;
    this.raceCareerBarEl = raceHead.querySelector('[data-ref="raceCareerBar"]')!;

    const diffSubMap: Record<RaceDifficulty, string> = {
      rookie: '1.0x Cr · Balanced AI',
      pro: '1.35x Cr · Fast Pack',
      legend: '1.8x Cr · Elite AI',
    };
    const diffBar = document.createElement('div');
    diffBar.className = 'cc-segmented cc-race-diff-bar';
    diffBar.setAttribute('role', 'group');
    diffBar.setAttribute('aria-label', 'Race difficulty');
    RACE_DIFFICULTIES.forEach((diff) => {
      const spec = RACE_DIFFICULTY_SPECS[diff];
      const dbtn = document.createElement('button');
      dbtn.type = 'button';
      dbtn.className = `cc-seg-btn cc-race-diff-btn${diff === DEFAULT_RACE_DIFFICULTY ? ' is-active' : ''}`;
      dbtn.dataset.raceDifficulty = diff;
      dbtn.innerHTML = `
        <span class="cc-diff-title">${escapeHtml(spec.label)}</span>
        <span class="cc-diff-sub">${escapeHtml(diffSubMap[diff])}</span>
      `;
      dbtn.setAttribute('aria-pressed', diff === DEFAULT_RACE_DIFFICULTY ? 'true' : 'false');
      dbtn.addEventListener('click', () => this.actions.onSelectRaceDifficulty(diff));
      diffBar.appendChild(dbtn);
      this.titleRaceDifficultyButtons.set(diff, dbtn);
    });

    const modeGrid = document.createElement('div');
    modeGrid.className = 'cc-race-mode-grid';
    modeGrid.setAttribute('data-testid', 'race-mode-grid');
    const defaultMult = RACE_DIFFICULTY_SPECS[DEFAULT_RACE_DIFFICULTY].rewardMultiplier;
    RACE_MODE_ORDER.forEach((modeId) => {
      const m = RACE_MODE_SPECS[modeId];
      const mbtn = document.createElement('button');
      mbtn.type = 'button';
      mbtn.className = `cc-mode-card${modeId === DEFAULT_RACE_MODE_ID ? ' is-active' : ''}`;
      mbtn.dataset.raceMode = modeId;
      mbtn.setAttribute('aria-pressed', modeId === DEFAULT_RACE_MODE_ID ? 'true' : 'false');
      const winCr = Math.round(m.winRewardCredits * defaultMult);
      mbtn.innerHTML = `
        <div class="cc-mode-card-head">
          <span class="cc-mode-card-icon" aria-hidden="true">${getRaceModeIconSvg(m.iconId)}</span>
          <div class="cc-mode-card-titlewrap">
            <div class="cc-mode-card-top">
              <span class="cc-mode-card-name">${escapeHtml(m.name)}</span>
              <span class="cc-mode-card-wins" data-ref="modeWins"></span>
            </div>
            <div class="cc-mode-card-desc">${escapeHtml(m.shortDesc)}</div>
          </div>
        </div>
        <div class="cc-mode-card-foot">
          <span class="cc-mode-card-meta">${escapeHtml(m.formatTag)}</span>
          <span class="cc-mode-card-reward" data-ref="modeReward">+${winCr} Cr${m.championTrophy ? ' 🏆' : ''}</span>
        </div>
      `;
      mbtn.title = `${m.name}: ${m.rules}`;
      mbtn.addEventListener('click', () => this.actions.onSelectRaceMode(modeId));
      modeGrid.appendChild(mbtn);
      this.titleRaceModeButtons.set(modeId, mbtn);
    });

    this.raceModeBriefEl = document.createElement('div');
    this.raceModeBriefEl.className = 'cc-race-mode-brief';
    this.raceModeBriefEl.setAttribute('data-testid', 'race-mode-brief');

    const classBar = document.createElement('div');
    classBar.className = 'cc-segmented cc-race-class-bar';
    classBar.setAttribute('role', 'group');
    classBar.setAttribute('aria-label', 'AI opponent class');
    this.raceClassBarEl = classBar;
    const classDefs: Array<{key: RaceOpponentClass; label: string}> = [
      {key: 'mixed', label: 'Mixed All'},
      {key: 'Hypercar', label: 'Hypercars'},
      {key: 'Supercar', label: 'Supercars'},
      {key: 'JDM', label: 'JDM Legends'},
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
      const stats = formatRaceTrackStats(t);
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
        <div class="cc-track-stats">
          <span class="cc-track-total-km">${escapeHtml(stats.totalLine)}</span>
          <span class="cc-track-detail">${escapeHtml(stats.detailLine)}</span>
        </div>
      `;
      const envSpec = getRaceEnvironmentSpec(trackId);
      tbtn.title = `${t.name} (${envSpec.locationLabel} · ${envSpec.landmarkLabel}) — ${stats.totalLine} — ${t.famousCorners}`;
      tbtn.addEventListener('click', () => this.actions.onSelectRaceTrack(trackId));
      trackGrid.appendChild(tbtn);
      this.titleRaceTrackButtons.set(trackId, tbtn);
    });

    this.raceConfigPanelEl.append(
      raceHead,
      diffBar,
      modeGrid,
      this.raceModeBriefEl,
      classBar,
      trackGrid
    );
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

    const timeHeadRow = document.createElement('div');
    timeHeadRow.className = 'cc-section-head';
    const timeLabel = document.createElement('div');
    timeLabel.className = 'cc-section-label';
    timeLabel.textContent = 'Time of Day · Sun';
    this.titleSolarReadoutEl = document.createElement('span');
    this.titleSolarReadoutEl.className = 'cc-solar-badge';
    this.titleSolarReadoutEl.setAttribute('data-ref', 'titleSolarReadout');
    this.titleSolarReadoutEl.textContent = '09:15 · 4850K';
    timeHeadRow.append(timeLabel, this.titleSolarReadoutEl);
    envSection.appendChild(timeHeadRow);

    const timeRow = document.createElement('div');
    timeRow.className = 'cc-time-row';
    timeRow.setAttribute('data-testid', 'title-time-row');
    TIME_OF_DAY_ORDER.forEach((id) => {
      const tod = TIME_OF_DAY_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-time-btn';
      btn.dataset.timeOfDay = id;
      btn.title = `${tod.label}${id === 'auto' ? '' : ` (${tod.clockLabel} · ${tod.kelvin}K)`}`;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `
        <span class="cc-time-swatch" style="background:${tod.previewGradient}"></span>
        <span class="cc-time-label">${escapeHtml(tod.shortLabel)}</span>
      `;
      btn.addEventListener('click', () => this.actions.onSelectTimeOfDay(id));
      timeRow.appendChild(btn);
      this.titleTimeButtons.set(id, btn);
    });
    envSection.appendChild(timeRow);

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
      '<strong>Controls:</strong> <code>I</code> Ignition · <code>Shift</code>/<code>C</code> Clutch · <code>Q</code>/<code>Scroll</code> Bite · <code>1–7/E/R/V</code> Gears · <code>W/S</code> Gas/Brake · <code>A/D</code> Steer · <code>M</code> Mode · <code>T</code> TCS · <code>G</code> Rev';

    const titleTuningCard = document.createElement('div');
    titleTuningCard.className = 'cc-tuning-card';
    titleTuningCard.setAttribute('data-testid', 'title-driving-tuning');
    titleTuningCard.innerHTML = `
      <div class="cc-tuning-head">
        <span class="cc-tuning-title">Handling, Assist &amp; Touch Setup</span>
        <button type="button" class="cc-mini-btn" data-testid="title-reset-tuning" data-ref="titleResetTuning" title="Reset steering, grip, drift, assist, and graphics quality to defaults">Reset</button>
      </div>
      <div class="cc-tuning-grid">
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-title-steer-sens">Steer Sens</label>
            <span class="cc-traffic-val" data-ref="titleSteerSensVal">100%</span>
          </div>
          <input id="cc-title-steer-sens" data-testid="title-steer-sens" data-ref="titleSteerSens" type="range" class="cc-traffic-range" min="0.50" max="2.00" step="0.05" value="1.00" aria-label="Steering sensitivity" />
        </div>
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-title-tire-grip">Tire Grip</label>
            <span class="cc-traffic-val" data-ref="titleGripVal">100%</span>
          </div>
          <input id="cc-title-tire-grip" data-testid="title-tire-grip" data-ref="titleGrip" type="range" class="cc-traffic-range" min="0.65" max="1.35" step="0.05" value="1.00" aria-label="Tire grip multiplier" />
        </div>
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-title-drift-strength">Drift</label>
            <span class="cc-traffic-val" data-ref="titleDriftVal">100%</span>
          </div>
          <input id="cc-title-drift-strength" data-testid="title-drift-strength" data-ref="titleDrift" type="range" class="cc-traffic-range" min="0.40" max="1.60" step="0.05" value="1.00" aria-label="Drift slip strength" />
        </div>
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-title-haptics-slider">Haptics</label>
            <span class="cc-traffic-val" data-ref="titleHapticsVal">${DEFAULT_HAPTIC_INTENSITY_PCT}%</span>
          </div>
          <input id="cc-title-haptics-slider" type="range" class="cc-traffic-range" min="0" max="100" step="5" value="${DEFAULT_HAPTIC_INTENSITY_PCT}" aria-label="Haptic feedback intensity for gear shifts and collisions" data-ref="titleHapticsSlider" />
        </div>
      </div>
      <div class="cc-gfx-row">
        <span class="cc-traffic-label">Graphics</span>
        <div class="cc-gfx-group" role="group" aria-label="Graphics quality preset" data-ref="titleGfxGroup"></div>
      </div>
      <div class="cc-assist-prefs-grid">
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Clutch</span>
          <div class="cc-seg-group" role="group" aria-label="Clutch assist mode">
            <button type="button" class="cc-mini-btn" data-testid="title-clutch-manual" data-ref="titleClutchManual" aria-pressed="true">Manual</button>
            <button type="button" class="cc-mini-btn" data-testid="title-clutch-assist" data-ref="titleClutchAssist" aria-pressed="false">Assist</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Handed</span>
          <div class="cc-seg-group" role="group" aria-label="Touch control handedness">
            <button type="button" class="cc-mini-btn" data-testid="title-hand-right" data-ref="titleHandRight" aria-pressed="true">Right</button>
            <button type="button" class="cc-mini-btn" data-testid="title-hand-left" data-ref="titleHandLeft" aria-pressed="false">Left</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Shifter</span>
          <div class="cc-seg-group" role="group" aria-label="Touch H-pattern shifter input style">
            <button type="button" class="cc-mini-btn" data-testid="title-shifter-gate" data-ref="titleShifterGate" aria-pressed="true" title="Direct drag and flick through the car's exact H-pattern">H-Drag</button>
            <button type="button" class="cc-mini-btn" data-testid="title-shifter-swipe" data-ref="titleShifterSwipe" aria-pressed="false" title="Swipe anywhere on the pad in all directions through the H-pattern">H-Swipe</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Steer</span>
          <div class="cc-seg-group" role="group" aria-label="Touch steering control style">
            <button type="button" class="cc-mini-btn" data-testid="title-steer-wheel" data-ref="titleSteerWheel" aria-pressed="true" title="Drag virtual steering wheel smoothly left or right">Wheel</button>
            <button type="button" class="cc-mini-btn" data-testid="title-steer-buttons" data-ref="titleSteerButtons" aria-pressed="false" title="Steer using large left and right thumb pads">Buttons</button>
          </div>
        </div>
      </div>
    `;

    this.titleSteerSensSlider = titleTuningCard.querySelector('[data-ref="titleSteerSens"]')!;
    this.titleSteerSensValEl = titleTuningCard.querySelector('[data-ref="titleSteerSensVal"]')!;
    this.titleGripSlider = titleTuningCard.querySelector('[data-ref="titleGrip"]')!;
    this.titleGripValEl = titleTuningCard.querySelector('[data-ref="titleGripVal"]')!;
    this.titleDriftSlider = titleTuningCard.querySelector('[data-ref="titleDrift"]')!;
    this.titleDriftValEl = titleTuningCard.querySelector('[data-ref="titleDriftVal"]')!;
    this.titleHapticsSlider = titleTuningCard.querySelector('[data-ref="titleHapticsSlider"]')!;
    this.titleHapticsValEl = titleTuningCard.querySelector('[data-ref="titleHapticsVal"]')!;
    this.titleClutchManualBtn = titleTuningCard.querySelector('[data-ref="titleClutchManual"]')!;
    this.titleClutchAssistBtn = titleTuningCard.querySelector('[data-ref="titleClutchAssist"]')!;
    this.titleHandRightBtn = titleTuningCard.querySelector('[data-ref="titleHandRight"]')!;
    this.titleHandLeftBtn = titleTuningCard.querySelector('[data-ref="titleHandLeft"]')!;
    this.titleShifterGateBtn = titleTuningCard.querySelector('[data-ref="titleShifterGate"]')!;
    this.titleShifterSwipeBtn = titleTuningCard.querySelector('[data-ref="titleShifterSwipe"]')!;
    this.titleSteerWheelBtn = titleTuningCard.querySelector('[data-ref="titleSteerWheel"]')!;
    this.titleSteerButtonsBtn = titleTuningCard.querySelector('[data-ref="titleSteerButtons"]')!;

    this.titleClutchManualBtn.addEventListener('click', () =>
      this.emitDrivingSettings({clutchAssist: false})
    );
    this.titleClutchAssistBtn.addEventListener('click', () =>
      this.emitDrivingSettings({clutchAssist: true})
    );
    this.titleHandRightBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchHandedness: 'right'})
    );
    this.titleHandLeftBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchHandedness: 'left'})
    );
    this.titleShifterGateBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchShifterMode: 'gate'})
    );
    this.titleShifterSwipeBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchShifterMode: 'swipe'})
    );
    this.titleSteerWheelBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchSteeringMode: 'wheel'})
    );
    this.titleSteerButtonsBtn.addEventListener('click', () =>
      this.emitDrivingSettings({touchSteeringMode: 'buttons'})
    );

    const titleGfxGroup = titleTuningCard.querySelector('[data-ref="titleGfxGroup"]')!;
    GRAPHICS_QUALITY_ORDER.forEach((q) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-mini-btn';
      btn.dataset.testid = `title-gfx-${q}`;
      btn.textContent =
        q === 'low'
          ? 'Low'
          : q === 'medium'
            ? 'Med'
            : GRAPHICS_QUALITY_LABELS[q];
      btn.title = GRAPHICS_QUALITY_LABELS[q];
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => this.emitDrivingSettings({graphicsQuality: q}));
      titleGfxGroup.appendChild(btn);
      this.titleGfxButtons.set(q, btn);
    });
    const titleAdaptiveBtn = document.createElement('button');
    titleAdaptiveBtn.type = 'button';
    titleAdaptiveBtn.className = 'cc-mini-btn is-active';
    titleAdaptiveBtn.dataset.testid = 'title-gfx-adaptive';
    titleAdaptiveBtn.textContent = 'Adaptive';
    titleAdaptiveBtn.title = 'Automatically adjust resolution, shadows, particles & view distance to hold 60 FPS';
    titleAdaptiveBtn.setAttribute('aria-pressed', 'true');
    titleAdaptiveBtn.addEventListener('click', () => {
      this.emitDrivingSettings({
        adaptiveGraphics: !this.currentDrivingSettings.adaptiveGraphics,
      });
    });
    titleGfxGroup.appendChild(titleAdaptiveBtn);
    this.titleAdaptiveGfxBtn = titleAdaptiveBtn;

    this.titleMusicBtn = document.createElement('button');
    this.titleMusicBtn.type = 'button';
    this.titleMusicBtn.className = 'cc-mini-btn is-active';
    this.titleMusicBtn.dataset.testid = 'title-music-btn';
    this.titleMusicBtn.dataset.noUiClick = '1';
    this.titleMusicBtn.textContent = 'Music: ON';
    this.titleMusicBtn.setAttribute('aria-pressed', 'true');
    this.titleMusicBtn.addEventListener('click', () => this.actions.onMusicToggle?.());
    titleGfxGroup.appendChild(this.titleMusicBtn);

    this.titleSteerSensSlider.addEventListener('input', () => {
      this.emitDrivingSettings({steeringSensitivity: Number(this.titleSteerSensSlider.value)});
    });
    this.titleGripSlider.addEventListener('input', () => {
      this.emitDrivingSettings({tireGripMultiplier: Number(this.titleGripSlider.value)});
    });
    this.titleDriftSlider.addEventListener('input', () => {
      this.emitDrivingSettings({driftStrength: Number(this.titleDriftSlider.value)});
    });
    this.titleHapticsSlider.addEventListener('input', () => {
      const next = clampHapticIntensityPercent(
        Number(this.titleHapticsSlider.value)
      );
      this.setHapticsIntensity(next);
      this.actions.onHapticsIntensityChange(next);
    });
    titleTuningCard.querySelector('[data-ref="titleResetTuning"]')!.addEventListener('click', () => {
      this.emitDrivingSettings({...DEFAULT_DRIVING_SETTINGS});
    });

    const secondaryActions = document.createElement('div');
    secondaryActions.className = 'cc-title-actions';

    const launchBtnSecondary = document.createElement('button');
    launchBtnSecondary.type = 'button';
    launchBtnSecondary.className = 'cc-btn cc-btn-primary cc-btn-launch';
    launchBtnSecondary.innerHTML = `<svg class="cc-btn-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>Enter Cockpit</span>`;
    launchBtnSecondary.addEventListener('click', () => this.actions.onStartDriving());

    const calBtn = document.createElement('button');
    calBtn.type = 'button';
    calBtn.className = 'cc-btn cc-btn-secondary';
    calBtn.innerHTML = `<svg class="cc-btn-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 14.5V21M3.5 10h6M14.5 10h6"/></svg><span>Wheel &amp; Pedals</span>`;
    calBtn.setAttribute('aria-label', 'Wheel & Pedals Setup');
    calBtn.addEventListener('click', () => this.actions.onOpenCalibration());

    this.vrButtonTitle = document.createElement('button');
    this.vrButtonTitle.type = 'button';
    this.vrButtonTitle.className = 'cc-btn cc-btn-vr';
    this.vrButtonTitle.textContent = 'Enter VR';
    this.vrButtonTitle.hidden = true;
    this.vrButtonTitle.addEventListener('click', () => this.actions.onEnterVR());

    secondaryActions.append(launchBtnSecondary, calBtn, this.vrButtonTitle);
    controlsFooter.append(hintLine, titleTuningCard, secondaryActions);
    configCol.appendChild(controlsFooter);

    showroomSplit.append(garageCol, stageCol, configCol);
    titleShell.appendChild(showroomSplit);

    this.mobileLaunchBarEl = document.createElement('div');
    this.mobileLaunchBarEl.className = 'cc-mobile-launch-bar';
    this.mobileLaunchBarEl.innerHTML = `
      <div class="cc-mobile-launch-meta">
        <span class="cc-mobile-launch-kicker">SELECTED</span>
        <strong class="cc-mobile-launch-car" data-ref="mobileStartCar">Bellerive Lumiere · 815 hp</strong>
      </div>
      <div class="cc-mobile-launch-actions">
        <button type="button" class="cc-btn cc-btn-secondary cc-mobile-cal-btn" data-ref="mobileCalBtn" aria-label="Wheel and Pedals Setup">Wheel</button>
        <button type="button" class="cc-btn cc-btn-vr cc-mobile-vr-btn" data-ref="mobileVrBtn" hidden>VR</button>
        <button type="button" class="cc-btn cc-btn-primary cc-mobile-start-btn" data-start="true" data-testid="mobile-start-btn">
          <svg class="cc-btn-ico" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Start Driving</span>
        </button>
      </div>
    `;
    this.mobileStartCarEl = this.mobileLaunchBarEl.querySelector('[data-ref="mobileStartCar"]')!;
    this.mobileVrBtn = this.mobileLaunchBarEl.querySelector('[data-ref="mobileVrBtn"]')!;
    this.mobileLaunchBarEl
      .querySelector('[data-ref="mobileCalBtn"]')!
      .addEventListener('click', () => this.actions.onOpenCalibration());
    this.mobileVrBtn.addEventListener('click', () => this.actions.onEnterVR());
    this.mobileLaunchBarEl
      .querySelector('[data-testid="mobile-start-btn"]')!
      .addEventListener('click', () => this.actions.onStartDriving());

    titleShell.appendChild(this.mobileLaunchBarEl);
    titleScreen.appendChild(titleShell);
    this.root.appendChild(titleScreen);

    // =========================================================================
    // 2. PLAYING PERIMETER HUD (>=85% center viewport open to windshield)
    // =========================================================================
    const hud = document.createElement('div');
    hud.className = 'cc-hud';
    hud.dataset.controlsOpen = '0';
    hud.dataset.touchCockpit = this.touchCockpitMode ? '1' : '0';
    hud.dataset.mapOpen = this.mapVisible ? '1' : '0';
    hud.dataset.focus = 'full';
    this.hudEl = hud;

    // Top-left: Dedicated Driver Telemetry Cluster
    const topLeft = document.createElement('div');
    topLeft.className = 'cc-hud-topleft';
    const buildGroupOptions = (cat: 'Hypercar' | 'Supercar' | 'JDM' | 'Luxury') =>
      CAR_ORDER.filter((id) => CAR_PRESETS[id].category === cat)
        .map((id) => {
          const c = CAR_PRESETS[id];
          return `<option value="${id}">${escapeHtml(c.shortName)} (${c.powerHp} hp)</option>`;
        })
        .join('');
    const carOptionsHtml = `
      <optgroup label="Hypercars (${hyperCount})">${buildGroupOptions('Hypercar')}</optgroup>
      <optgroup label="Supercars (${superCount})">${buildGroupOptions('Supercar')}</optgroup>
      <optgroup label="JDM Legends (${jdmCount})">${buildGroupOptions('JDM')}</optgroup>
      <optgroup label="Luxury (${luxuryCount})">${buildGroupOptions('Luxury')}</optgroup>
    `;

    topLeft.innerHTML = `
      <div class="cc-telemetry-card">
        <div class="cc-car-select-row">
          <select class="cc-car-select" data-ref="carSelect" aria-label="Select vehicle">
            ${carOptionsHtml}
          </select>
          <div class="cc-hud-context-row">
            <div class="cc-hud-context-pill" data-ref="hudContextPill">Academy · Clear Day</div>
            <div class="cc-hud-haptics-pill" data-ref="hudHapticsPill" data-muted="0" title="Gear shift &amp; collision haptic feedback intensity">Haptics ${DEFAULT_HAPTIC_INTENSITY_PCT}%</div>
          </div>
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
        <div class="cc-tire-grid">
          <div class="cc-tire-row" data-ref="tireRow" data-tone="good" data-testid="tire-condition">
            <div class="cc-tire-head">
              <span class="cc-tire-title">
                <svg class="cc-tire-icon" viewBox="0 0 20 20" width="12" height="12" aria-hidden="true">
                  <circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" stroke-width="2.4" />
                  <circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5" />
                  <path d="M10 2.5v2.6M10 14.9v2.6M2.5 10h2.6M14.9 10h2.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
                <span>TIRES</span>
              </span>
              <strong class="cc-tire-pct" data-ref="tirePct">100%</strong>
            </div>
            <div
              class="cc-tire-track"
              role="progressbar"
              aria-label="Tire condition"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow="100"
              data-ref="tireTrack"
            >
              <div class="cc-tire-fill" data-ref="tireFill"></div>
            </div>
            <div class="cc-tire-sub">
              <span class="cc-tire-sub-label">TREAD</span>
              <span class="cc-tire-status" data-ref="tireStatus">OPTIMAL</span>
            </div>
          </div>
          <div class="cc-tire-temp-cell" data-ref="tireTempCell" data-tone="cold" data-testid="tire-temperature">
            <div class="cc-tire-head">
              <span class="cc-tire-title">
                <svg class="cc-tire-temp-icon" viewBox="0 0 20 20" width="12" height="12" aria-hidden="true">
                  <path d="M10 2.5a2.2 2.2 0 0 0-2.2 2.2v6.6a3.7 3.7 0 1 0 4.4 0V4.7A2.2 2.2 0 0 0 10 2.5Z" fill="none" stroke="currentColor" stroke-width="1.7" />
                  <circle cx="10" cy="14.2" r="1.8" fill="currentColor" />
                  <path d="M10 8.5v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
                <span>TEMP</span>
              </span>
              <strong class="cc-tire-temp-val" data-ref="tireTempVal">32°C</strong>
            </div>
            <div
              class="cc-tire-temp-track"
              role="progressbar"
              aria-label="Tire temperature"
              aria-valuemin="15"
              aria-valuemax="135"
              aria-valuenow="32"
              data-ref="tireTempTrack"
            >
              <div class="cc-tire-temp-optimal-band" title="Optimal grip window: 55°C–95°C"></div>
              <div class="cc-tire-temp-fill" data-ref="tireTempFill"></div>
            </div>
            <div class="cc-tire-sub">
              <span class="cc-tire-sub-label">55–95°C</span>
              <span class="cc-tire-temp-status" data-ref="tireTempStatus">COLD</span>
            </div>
          </div>
        </div>
        <div class="cc-tech-controls" data-testid="hud-tech-controls">
          <button type="button" class="cc-tech-btn" data-ref="driveModeBtn" data-mode="sport" title="Cycle Drive Mode (M)">[M] SPORT</button>
          <button type="button" class="cc-tech-btn is-active" data-ref="tcsBtn" aria-pressed="true" title="Toggle Traction Control (T)">[T] TCS ON</button>
          <button type="button" class="cc-tech-btn" data-ref="revMatchBtn" aria-pressed="false" title="Toggle Auto Rev-Match Downshift Blip (G)">[G] REV OFF</button>
          <button type="button" class="cc-tech-btn" data-ref="handlingBtn" data-preset="baseline" title="Cycle Handling Setup (K)">[K] OEM</button>
        </div>
        <div class="cc-tech-strip" data-testid="hud-tech-strip">
          <div class="cc-tech-cell"><span data-ref="techPowerLabel">BOOST</span><strong data-ref="techPowerVal">+0.00 b</strong></div>
          <div class="cc-tech-cell"><span>AERO</span><strong data-ref="techAeroVal">STOWED</strong></div>
          <div class="cc-tech-cell"><span>BRAKES</span><strong data-ref="techBrakeVal">28°C</strong></div>
        </div>
        <div class="cc-tech-strip" data-testid="hud-dynamics-strip">
          <div class="cc-tech-cell"><span>G-FORCE</span><strong data-ref="techGForceVal">0.0G</strong></div>
          <div class="cc-tech-cell"><span>SLIP / DRIFT</span><strong data-ref="techSlipVal">0° GRIP</strong></div>
          <div class="cc-tech-cell"><span>SURFACE</span><strong data-ref="techSurfaceVal">ASPHALT</strong></div>
        </div>
        <div class="cc-meta-row">
          <span>Dist <strong data-ref="dist">0.00 km</strong></span>
          <span class="cc-assist-status" data-ref="assistStatus">READY</span>
          <span>Score <strong data-ref="score">100</strong></span>
        </div>
      </div>
      <div
        class="cc-lap-timer-card"
        data-ref="lapTimerCard"
        data-testid="lap-timer"
        role="region"
        aria-label="Circuit lap timer"
        hidden
      >
        <div class="cc-lap-timer-head">
          <div class="cc-lap-timer-title-wrap">
            <span class="cc-lap-timer-kicker">LAP TIMER</span>
            <span class="cc-lap-timer-lap" data-ref="lapTimerLap">Lap 1 / 3</span>
          </div>
          <div class="cc-lap-timer-badges">
            <span class="cc-lap-timer-delta" data-ref="lapTimerDelta" data-tone="none" data-best="0" hidden></span>
            <span class="cc-lap-timer-badge" data-ref="lapTimerStatus" data-tone="ready">GRID</span>
          </div>
        </div>
        <div class="cc-lap-timer-grid">
          <div class="cc-lap-timer-cell cc-lap-timer-cell-current">
            <span class="cc-lap-timer-label">Current</span>
            <strong class="cc-lap-timer-value" data-ref="lapTimerCurrent">0:00.0</strong>
          </div>
          <div class="cc-lap-timer-cell cc-lap-timer-cell-prev">
            <span class="cc-lap-timer-label">Previous</span>
            <strong class="cc-lap-timer-value" data-ref="lapTimerPrevious" data-is-best="0">--:--.-</strong>
          </div>
          <div class="cc-lap-timer-cell cc-lap-timer-cell-best">
            <span class="cc-lap-timer-label">Best</span>
            <strong class="cc-lap-timer-value" data-ref="lapTimerBest">--:--.-</strong>
          </div>
        </div>
      </div>
    `;
    this.lapTimerCardEl = topLeft.querySelector('[data-ref="lapTimerCard"]')!;
    this.lapTimerLapEl = topLeft.querySelector('[data-ref="lapTimerLap"]')!;
    this.lapTimerStatusEl = topLeft.querySelector('[data-ref="lapTimerStatus"]')!;
    this.lapTimerDeltaEl = topLeft.querySelector('[data-ref="lapTimerDelta"]')!;
    this.lapTimerCurrentEl = topLeft.querySelector('[data-ref="lapTimerCurrent"]')!;
    this.lapTimerPreviousEl = topLeft.querySelector('[data-ref="lapTimerPrevious"]')!;
    this.lapTimerBestEl = topLeft.querySelector('[data-ref="lapTimerBest"]')!;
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

    // Top-center: Race Circuit Telemetry Banner (5-Light Start, Position, Lap & Corner Callout)
    this.raceBannerEl = document.createElement('div');
    this.raceBannerEl.className = 'cc-race-banner';
    this.raceBannerEl.setAttribute('data-testid', 'race-banner');
    this.raceBannerEl.hidden = true;
    this.raceBannerEl.innerHTML = `
      <div class="cc-race-head">
        <div class="cc-race-title-wrap">
          <span class="cc-race-track-name" data-ref="raceTrack">${escapeHtml(RACE_TRACK_PRESETS[DEFAULT_RACE_TRACK_ID].shortName)}</span>
          <span class="cc-race-class-pill" data-ref="raceClassPill">Mixed Field</span>
        </div>
        <div class="cc-race-lights-wrap">
          <div class="cc-fia-lights" aria-label="Race starting gantry lights">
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
        <div class="cc-race-stat"><span data-ref="raceM0Lbl">POS</span><strong data-ref="raceM0Val">P9 / 9</strong></div>
        <div class="cc-race-stat"><span data-ref="raceM1Lbl">LAP</span><strong data-ref="raceM1Val">1/3 · 0:00.0</strong></div>
        <div class="cc-race-stat"><span data-ref="raceM2Lbl">SPEED</span><strong data-ref="raceM2Val">0 km/h</strong></div>
        <div class="cc-race-stat"><span data-ref="raceM3Lbl">DRIVERS</span><strong data-ref="raceM3Val">9 / 9</strong></div>
        <div class="cc-race-stat"><span data-ref="raceM4Lbl">DRIFT</span><strong data-ref="raceM4Val">0</strong></div>
        <div class="cc-race-stat"><span data-ref="raceM5Lbl">CHECKPTS</span><strong data-ref="raceM5Val">S1/3</strong></div>
      </div>
      <div class="cc-race-sector" data-testid="race-messages">
        <strong data-ref="raceCorner">Timberline Hairpin</strong>
        <span data-ref="raceCornerAdv">2nd Gear · Late Apex</span>
      </div>
    `;
    this.raceLightEls = Array.from(this.raceBannerEl.querySelectorAll('.cc-fia-bulb'));
    this.raceCountdownBadgeEl = this.raceBannerEl.querySelector('[data-ref="raceCountdown"]')!;
    this.raceTrackNameEl = this.raceBannerEl.querySelector('[data-ref="raceTrack"]')!;
    this.raceClassPillEl = this.raceBannerEl.querySelector('[data-ref="raceClassPill"]')!;
    this.raceMetricLabelEls = [0, 1, 2, 3, 4, 5].map(
      (i) => this.raceBannerEl.querySelector(`[data-ref="raceM${i}Lbl"]`)!
    );
    this.raceMetricValueEls = [0, 1, 2, 3, 4, 5].map(
      (i) => this.raceBannerEl.querySelector(`[data-ref="raceM${i}Val"]`)!
    );
    this.raceCornerNameEl = this.raceBannerEl.querySelector('[data-ref="raceCorner"]')!;
    this.raceCornerAdvEl = this.raceBannerEl.querySelector('[data-ref="raceCornerAdv"]')!;
    this.raceBannerEl.addEventListener('click', () => {
      if (this.hudEl.dataset.raceFinished === '1' && this.celebrationDismissed) {
        this.celebrationDismissed = false;
        this.raceCelebrationEl.hidden = false;
      }
    });
    hud.appendChild(this.raceBannerEl);

    // Race Winner, Round Advance & Failure Celebration Overlay
    this.raceCelebrationEl = document.createElement('div');
    this.raceCelebrationEl.className = 'cc-race-celebration';
    this.raceCelebrationEl.setAttribute('data-testid', 'race-celebration');
    this.raceCelebrationEl.setAttribute('role', 'region');
    this.raceCelebrationEl.setAttribute('aria-label', 'Race finish celebration');
    this.raceCelebrationEl.hidden = true;
    this.raceCelebrationEl.innerHTML = `
      <div class="cc-cel-head">
        <span class="cc-cel-badge" data-ref="celHero">CHECKERED FLAG · FINISH</span>
        <button type="button" class="cc-mini-btn" data-action="dismiss" aria-label="Hide celebration card">Hide</button>
      </div>
      <div class="cc-cel-winner-row">
        <div class="cc-cel-trophy" aria-hidden="true">🏆</div>
        <div>
          <div class="cc-cel-winner" data-ref="celWinner">1st Place Winner</div>
          <div class="cc-cel-sub" data-ref="celSub">Circuit · Total Time</div>
        </div>
      </div>
      <div class="cc-cel-rewards" data-ref="celRewards"></div>
      <div class="cc-cel-podium" data-ref="celPodium"></div>
      <div class="cc-cel-actions">
        <button type="button" class="cc-btn cc-btn-primary" data-action="advance" hidden>Next Round</button>
        <button type="button" class="cc-btn cc-btn-primary" data-action="report">Race Report</button>
        <button type="button" class="cc-btn cc-btn-secondary" data-action="restart">Race Again</button>
        <button type="button" class="cc-btn cc-btn-secondary" data-action="garage">Garage</button>
      </div>
    `;
    this.raceCelebrationHeroEl = this.raceCelebrationEl.querySelector('[data-ref="celHero"]')!;
    this.raceCelebrationWinnerEl = this.raceCelebrationEl.querySelector('[data-ref="celWinner"]')!;
    this.raceCelebrationSubEl = this.raceCelebrationEl.querySelector('[data-ref="celSub"]')!;
    this.raceCelebrationRewardsEl = this.raceCelebrationEl.querySelector('[data-ref="celRewards"]')!;
    this.raceCelebrationPodiumEl = this.raceCelebrationEl.querySelector('[data-ref="celPodium"]')!;
    this.raceCelebrationAdvanceBtn = this.raceCelebrationEl.querySelector('[data-action="advance"]')!;
    this.raceCelebrationAdvanceBtn.addEventListener('click', () => {
      this.celebrationDismissed = false;
      this.actions.onAdvanceRaceSeries();
    });
    this.raceCelebrationEl
      .querySelector('[data-action="report"]')!
      .addEventListener('click', () => this.actions.onEndSession());
    this.raceCelebrationEl
      .querySelector('[data-action="restart"]')!
      .addEventListener('click', () => this.actions.onRestart());
    this.raceCelebrationEl
      .querySelector('[data-action="garage"]')!
      .addEventListener('click', () => this.actions.onReturnToTitle());
    this.raceCelebrationEl
      .querySelector('[data-action="dismiss"]')!
      .addEventListener('click', () => {
        this.celebrationDismissed = true;
        this.raceCelebrationEl.hidden = true;
      });
    hud.appendChild(this.raceCelebrationEl);

    // Top-right: Utility Bar + Live World & Traffic Control Card
    const topRightWrap = document.createElement('div');
    topRightWrap.className = 'cc-hud-topright-wrap';

    const topRight = document.createElement('div');
    topRight.className = 'cc-hud-topright';

    this.hudMuteBtn = document.createElement('button');
    this.hudMuteBtn.type = 'button';
    this.hudMuteBtn.className = 'cc-util-btn cc-util-secondary cc-util-mobile-hide';
    this.hudMuteBtn.innerHTML = `<svg class="cc-btn-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-ref="lbl">Audio On</span>`;
    this.hudMuteLabelEl = this.hudMuteBtn.querySelector('[data-ref="lbl"]')!;
    this.hudMuteBtn.addEventListener('click', () => this.actions.onMuteToggle());

    const hudCalBtn = document.createElement('button');
    hudCalBtn.type = 'button';
    hudCalBtn.className = 'cc-util-btn cc-util-secondary cc-util-desktop-only';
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
    this.hudWorldToggleBtn.className = 'cc-util-btn cc-util-secondary';
    this.hudWorldToggleBtn.dataset.testid = 'hud-settings-btn';
    this.hudWorldToggleBtn.innerHTML = `<svg class="cc-btn-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>Settings</span>`;
    this.hudWorldToggleBtn.setAttribute('aria-expanded', 'false');
    this.hudWorldToggleBtn.addEventListener('click', () => {
      this.setWorldDrawerOpen(!this.worldDrawerOpen);
      this.hudWorldToggleBtn.blur();
    });

    this.hudControlsToggleBtn = document.createElement('button');
    this.hudControlsToggleBtn.type = 'button';
    this.hudControlsToggleBtn.className = 'cc-util-btn cc-util-secondary cc-util-mobile-hide';
    this.hudControlsToggleBtn.textContent = 'Controls';
    this.hudControlsToggleBtn.title = 'Toggle on-screen manual gearbox & pedal telemetry';
    this.hudControlsToggleBtn.setAttribute('aria-expanded', 'false');
    this.hudControlsToggleBtn.addEventListener('click', () => {
      this.controlsDockOpen = !this.controlsDockOpen;
      if (this.controlsDockOpen && this.touchCockpitMode) {
        this.setTouchCockpitMode(false);
      }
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
    pauseBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg><span>Pause</span>`;
    pauseBtn.addEventListener('click', () => this.actions.onPauseToggle());

    const endBtn = document.createElement('button');
    endBtn.type = 'button';
    endBtn.className = 'cc-util-btn cc-util-accent cc-util-mobile-hide';
    endBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg><span>End &amp; Report</span>`;
    endBtn.addEventListener('click', () => this.actions.onEndSession());

    this.hudFocusBtn = document.createElement('button');
    this.hudFocusBtn.type = 'button';
    this.hudFocusBtn.className = 'cc-util-btn cc-util-mobile-hide';
    this.hudFocusBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span data-ref="lbl">Clean HUD</span>`;
    this.hudFocusLabelEl = this.hudFocusBtn.querySelector('[data-ref="lbl"]')!;
    this.hudFocusBtn.dataset.testid = 'hud-focus-btn';
    this.hudFocusBtn.title = 'Minimize HUD overlays to showcase the 3D cockpit & windshield PHUD';
    this.hudFocusBtn.setAttribute('aria-pressed', 'false');
    this.hudFocusBtn.addEventListener('click', () => {
      this.setMinimalHud(!this.hudMinimalFocus);
      this.hudFocusBtn.blur();
    });

    this.hudTouchToggleBtn = document.createElement('button');
    this.hudTouchToggleBtn.type = 'button';
    this.hudTouchToggleBtn.className = 'cc-util-btn';
    this.hudTouchToggleBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg><span>Touch</span>`;
    this.hudTouchToggleBtn.dataset.testid = 'hud-touch-toggle-btn';
    this.hudTouchToggleBtn.title = 'Toggle mobile/tablet split-thumb driver cockpit & H-gate shifter';
    this.hudTouchToggleBtn.setAttribute('aria-pressed', this.touchCockpitMode ? 'true' : 'false');
    this.hudTouchToggleBtn.addEventListener('click', () => {
      this.setTouchCockpitMode(!this.touchCockpitMode, true);
      this.hudTouchToggleBtn.blur();
    });

    this.hudMapToggleBtn = document.createElement('button');
    this.hudMapToggleBtn.type = 'button';
    this.hudMapToggleBtn.className = 'cc-util-btn cc-util-secondary';
    this.hudMapToggleBtn.dataset.testid = 'hud-map-toggle-btn';
    this.hudMapToggleBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg><span>Map</span>`;
    this.hudMapToggleBtn.title = 'Show or hide overhead track minimap';
    this.hudMapToggleBtn.setAttribute('aria-pressed', this.mapVisible ? 'true' : 'false');
    this.hudMapToggleBtn.classList.toggle('is-active', this.mapVisible);
    this.hudMapToggleBtn.addEventListener('click', () => {
      this.setMapVisible(!this.mapVisible, true);
      this.hudMapToggleBtn.blur();
    });

    this.hudPerfToggleBtn = document.createElement('button');
    this.hudPerfToggleBtn.type = 'button';
    this.hudPerfToggleBtn.className = 'cc-util-btn cc-util-secondary';
    this.hudPerfToggleBtn.dataset.testid = 'hud-perf-btn';
    this.hudPerfToggleBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg><span>Perf</span>`;
    this.hudPerfToggleBtn.title =
      'Show or hide live FPS, memory usage, loading time, and graphics monitor';
    this.hudPerfToggleBtn.setAttribute('aria-pressed', this.perfMonitorOpen ? 'true' : 'false');
    this.hudPerfToggleBtn.classList.toggle('is-active', this.perfMonitorOpen);
    this.hudPerfToggleBtn.addEventListener('click', () => {
      this.setPerfMonitorOpen(!this.perfMonitorOpen);
      this.hudPerfToggleBtn.blur();
    });

    this.hudFullscreenBtn = document.createElement('button');
    this.hudFullscreenBtn.type = 'button';
    this.hudFullscreenBtn.className = 'cc-util-btn cc-util-secondary cc-util-fullscreen';
    this.hudFullscreenBtn.dataset.testid = 'hud-fullscreen-btn';
    this.hudFullscreenBtn.innerHTML = `<svg class="cc-btn-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg><span data-ref="lbl">Full</span>`;
    this.hudFullscreenLabelEl = this.hudFullscreenBtn.querySelector('[data-ref="lbl"]')!;
    this.hudFullscreenBtn.title = 'Toggle immersive fullscreen landscape mode';
    this.hudFullscreenBtn.setAttribute('aria-pressed', 'false');
    this.hudFullscreenBtn.addEventListener('click', () => {
      this.actions.onToggleFullscreen?.();
      this.hudFullscreenBtn.blur();
    });

    this.hudCabinGlanceBtn = document.createElement('button');
    this.hudCabinGlanceBtn.type = 'button';
    this.hudCabinGlanceBtn.className = 'cc-util-btn cc-util-secondary cc-util-mobile-hide';
    this.hudCabinGlanceBtn.textContent = '[B] Rear Cabin';
    this.hudCabinGlanceBtn.dataset.testid = 'hud-cabin-glance-btn';
    this.hudCabinGlanceBtn.title = 'Glance at the rear lounge / bulkhead ([B])';
    this.hudCabinGlanceBtn.setAttribute('aria-pressed', 'false');
    this.hudCabinGlanceBtn.addEventListener('click', () => {
      this.actions.onToggleCabinGlance();
      this.hudCabinGlanceBtn.blur();
    });

    topRight.append(
      this.hudMuteBtn,
      hudCalBtn,
      this.vrButtonHud,
      this.hudCabinGlanceBtn,
      this.hudFocusBtn,
      this.hudTouchToggleBtn,
      this.hudMapToggleBtn,
      this.hudPerfToggleBtn,
      this.hudFullscreenBtn,
      this.hudControlsToggleBtn,
      this.hudWorldToggleBtn,
      pauseBtn,
      endBtn
    );

    // Compact 4-Tab Live World, Driving, Touch & System Settings Drawer
    const quickBar = document.createElement('div');
    quickBar.className = 'cc-quick-switchers';
    quickBar.setAttribute('role', 'region');
    quickBar.setAttribute('aria-label', 'Settings panel');
    quickBar.dataset.settingsTab = this.activeSettingsTab;
    quickBar.dataset.open = this.worldDrawerOpen ? '1' : '0';
    quickBar.hidden = !this.worldDrawerOpen;
    this.hudWorldDrawerEl = quickBar;

    const quickHeader = document.createElement('div');
    quickHeader.className = 'cc-quick-drawer-head';
    quickHeader.innerHTML = `<span class="cc-traffic-label">Live Settings</span>`;
    const closeQuickBtn = document.createElement('button');
    closeQuickBtn.type = 'button';
    closeQuickBtn.className = 'cc-mini-btn cc-quick-close-btn';
    closeQuickBtn.dataset.testid = 'hud-settings-close';
    closeQuickBtn.setAttribute('aria-label', 'Close settings');
    closeQuickBtn.textContent = 'Done';
    closeQuickBtn.addEventListener('click', () => this.setWorldDrawerOpen(false));
    quickHeader.appendChild(closeQuickBtn);

    const settingsTabsBar = document.createElement('div');
    settingsTabsBar.className = 'cc-settings-tabs';
    settingsTabsBar.setAttribute('role', 'tablist');
    settingsTabsBar.setAttribute('aria-label', 'Settings categories');
    const settingsTabs: Array<{
      id: 'world' | 'drive' | 'touch' | 'system';
      label: string;
    }> = [
      {id: 'world', label: 'World'},
      {id: 'drive', label: 'Drive'},
      {id: 'touch', label: 'Touch'},
      {id: 'system', label: 'System'},
    ];
    settingsTabs.forEach(({id, label}) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = `cc-settings-tab-btn${id === this.activeSettingsTab ? ' is-active' : ''}`;
      btn.dataset.settingsTabBtn = id;
      btn.dataset.testid = `hud-settings-tab-${id}`;
      btn.textContent = label;
      btn.setAttribute('aria-selected', id === this.activeSettingsTab ? 'true' : 'false');
      btn.addEventListener('click', () => {
        this.setSettingsTab(id);
        btn.blur();
      });
      settingsTabsBar.appendChild(btn);
      this.quickSettingsTabButtons.set(id, btn);
    });
    quickBar.append(quickHeader, settingsTabsBar);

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

    const timeHudBlock = document.createElement('div');
    timeHudBlock.className = 'cc-time-hud-block';
    const timeHudHead = document.createElement('div');
    timeHudHead.className = 'cc-traffic-slider-head';
    const timeHudLabel = document.createElement('span');
    timeHudLabel.className = 'cc-traffic-label';
    timeHudLabel.textContent = 'Time of Day · Sun';
    this.hudSolarReadoutEl = document.createElement('span');
    this.hudSolarReadoutEl.className = 'cc-solar-badge';
    this.hudSolarReadoutEl.setAttribute('data-ref', 'hudSolarReadout');
    this.hudSolarReadoutEl.textContent = '09:15 · 4850K';
    timeHudHead.append(timeHudLabel, this.hudSolarReadoutEl);

    const timeStrip = document.createElement('div');
    timeStrip.className = 'cc-quick-group cc-quick-group-7';
    timeStrip.setAttribute('data-testid', 'hud-time-row');
    TIME_OF_DAY_ORDER.forEach((id) => {
      const tod = TIME_OF_DAY_PRESETS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-mini-btn cc-time-mini-btn';
      btn.dataset.timeOfDay = id;
      btn.textContent = tod.shortLabel;
      btn.title = `${tod.label}${id === 'auto' ? '' : ` (${tod.clockLabel} · ${tod.kelvin}K)`}`;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => this.actions.onSelectTimeOfDay(id));
      timeStrip.appendChild(btn);
      this.hudTimeButtons.set(id, btn);
    });
    timeHudBlock.append(timeHudHead, timeStrip);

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
    const modeOptionsHtml = RACE_MODE_ORDER.map((id) => {
      const m = RACE_MODE_SPECS[id];
      return `<option value="${id}">${escapeHtml(m.name)}</option>`;
    }).join('');
    const diffOptionsHtml = RACE_DIFFICULTIES.map((d) => {
      const ds = RACE_DIFFICULTY_SPECS[d];
      return `<option value="${d}">${escapeHtml(ds.label)} AI</option>`;
    }).join('');
    const trackOptionsHtml = RACE_TRACK_ORDER.map((id, i) => {
      const t = RACE_TRACK_PRESETS[id];
      return `<option value="${id}">${i + 1}. ${escapeHtml(t.shortName)} (${t.country})</option>`;
    }).join('');
    raceSettingsRow.innerHTML = `
      <select class="cc-bg-select" data-ref="hudRaceModeSelect" aria-label="Select race competition mode">
        ${modeOptionsHtml}
      </select>
      <select class="cc-bg-select" data-ref="hudRaceDifficultySelect" aria-label="Select race difficulty">
        ${diffOptionsHtml}
      </select>
      <select class="cc-bg-select" data-ref="hudRaceTrackSelect" aria-label="Select race circuit">
        ${trackOptionsHtml}
      </select>
      <select class="cc-bg-select cc-race-class-select" data-ref="hudRaceClassSelect" aria-label="Select AI rival class">
        <option value="mixed">AI: Mixed All</option>
        <option value="Hypercar">AI: Hypercars</option>
        <option value="Supercar">AI: Supercars</option>
        <option value="JDM">AI: JDM Legends</option>
        <option value="Luxury">AI: Luxury GT</option>
      </select>
    `;
    this.hudRaceSettingsEl = raceSettingsRow;
    this.hudRaceModeSelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceModeSelect"]')!;
    this.hudRaceDifficultySelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceDifficultySelect"]')!;
    this.hudRaceTrackSelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceTrackSelect"]')!;
    this.hudRaceClassSelectEl = raceSettingsRow.querySelector('[data-ref="hudRaceClassSelect"]')!;
    this.hudRaceModeSelectEl.addEventListener('change', () => {
      this.actions.onSelectRaceMode(this.hudRaceModeSelectEl.value as RaceModeId);
      this.hudRaceModeSelectEl.blur();
    });
    this.hudRaceDifficultySelectEl.addEventListener('change', () => {
      this.actions.onSelectRaceDifficulty(
        this.hudRaceDifficultySelectEl.value as RaceDifficulty
      );
      this.hudRaceDifficultySelectEl.blur();
    });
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

    const hapticsRow = document.createElement('div');
    hapticsRow.className = 'cc-haptics-slider-row';
    hapticsRow.innerHTML = `
      <div class="cc-traffic-slider-head">
        <label class="cc-traffic-label" for="cc-haptics-intensity-slider">Shift &amp; Touch Haptics</label>
        <span class="cc-traffic-val" data-ref="hapticsIntensityVal">${DEFAULT_HAPTIC_INTENSITY_PCT}%</span>
      </div>
      <input
        id="cc-haptics-intensity-slider"
        type="range"
        class="cc-traffic-range"
        min="0"
        max="100"
        step="5"
        value="${DEFAULT_HAPTIC_INTENSITY_PCT}"
        aria-label="Haptic feedback intensity for gear shifts and collisions"
        data-ref="hapticsIntensitySlider"
      />
    `;
    this.hudHapticsSlider = hapticsRow.querySelector(
      '[data-ref="hapticsIntensitySlider"]'
    )!;
    this.hudHapticsValEl = hapticsRow.querySelector(
      '[data-ref="hapticsIntensityVal"]'
    )!;
    this.hudHapticsSlider.addEventListener('input', () => {
      const next = clampHapticIntensityPercent(
        Number(this.hudHapticsSlider.value)
      );
      this.setHapticsIntensity(next);
      this.actions.onHapticsIntensityChange(next);
    });
    this.hudHapticsSlider.addEventListener('change', () => {
      this.hudHapticsSlider.blur();
    });

    const hudDriveSlidersBlock = document.createElement('div');
    hudDriveSlidersBlock.className = 'cc-hud-tuning-block';
    hudDriveSlidersBlock.setAttribute('data-testid', 'hud-driving-tuning');
    hudDriveSlidersBlock.innerHTML = `
      <div class="cc-tuning-head">
        <span class="cc-traffic-label">Handling &amp; Drift</span>
        <button type="button" class="cc-mini-btn" data-testid="hud-reset-tuning" data-ref="hudResetTuning">Reset</button>
      </div>
      <div class="cc-hud-tuning-sliders">
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-hud-steer-sens">Steer Sens</label>
            <span class="cc-traffic-val" data-ref="hudSteerSensVal">100%</span>
          </div>
          <input id="cc-hud-steer-sens" data-testid="hud-steer-sens" data-ref="hudSteerSens" type="range" class="cc-traffic-range" min="0.50" max="2.00" step="0.05" value="1.00" aria-label="Steering sensitivity" />
        </div>
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-hud-tire-grip">Tire Grip</label>
            <span class="cc-traffic-val" data-ref="hudGripVal">100%</span>
          </div>
          <input id="cc-hud-tire-grip" data-testid="hud-tire-grip" data-ref="hudGrip" type="range" class="cc-traffic-range" min="0.65" max="1.35" step="0.05" value="1.00" aria-label="Tire grip multiplier" />
        </div>
        <div class="cc-tuning-item">
          <div class="cc-traffic-slider-head">
            <label class="cc-traffic-label" for="cc-hud-drift-strength">Drift Strength</label>
            <span class="cc-traffic-val" data-ref="hudDriftVal">100%</span>
          </div>
          <input id="cc-hud-drift-strength" data-testid="hud-drift-strength" data-ref="hudDrift" type="range" class="cc-traffic-range" min="0.40" max="1.60" step="0.05" value="1.00" aria-label="Drift slip strength" />
        </div>
      </div>
    `;
    this.hudSteerSensSlider = hudDriveSlidersBlock.querySelector('[data-ref="hudSteerSens"]')!;
    this.hudSteerSensValEl = hudDriveSlidersBlock.querySelector('[data-ref="hudSteerSensVal"]')!;
    this.hudGripSlider = hudDriveSlidersBlock.querySelector('[data-ref="hudGrip"]')!;
    this.hudGripValEl = hudDriveSlidersBlock.querySelector('[data-ref="hudGripVal"]')!;
    this.hudDriftSlider = hudDriveSlidersBlock.querySelector('[data-ref="hudDrift"]')!;
    this.hudDriftValEl = hudDriveSlidersBlock.querySelector('[data-ref="hudDriftVal"]')!;

    this.hudSteerSensSlider.addEventListener('input', () => {
      this.emitDrivingSettings({steeringSensitivity: Number(this.hudSteerSensSlider.value)});
    });
    this.hudSteerSensSlider.addEventListener('change', () => this.hudSteerSensSlider.blur());
    this.hudGripSlider.addEventListener('input', () => {
      this.emitDrivingSettings({tireGripMultiplier: Number(this.hudGripSlider.value)});
    });
    this.hudGripSlider.addEventListener('change', () => this.hudGripSlider.blur());
    this.hudDriftSlider.addEventListener('input', () => {
      this.emitDrivingSettings({driftStrength: Number(this.hudDriftSlider.value)});
    });
    this.hudDriftSlider.addEventListener('change', () => this.hudDriftSlider.blur());
    hudDriveSlidersBlock.querySelector('[data-ref="hudResetTuning"]')!.addEventListener('click', () => {
      this.emitDrivingSettings({...DEFAULT_DRIVING_SETTINGS});
    });

    const hudTouchBlock = document.createElement('div');
    hudTouchBlock.className = 'cc-hud-tuning-block cc-hud-touch-block';
    hudTouchBlock.innerHTML = `
      <div class="cc-tuning-head">
        <span class="cc-traffic-label">Touch Ergonomics</span>
        <button type="button" class="cc-mini-btn" data-ref="drawerTouchCockpit" aria-pressed="${this.touchCockpitMode ? 'true' : 'false'}">${this.touchCockpitMode ? 'Touch: ON' : 'Touch: OFF'}</button>
      </div>
      <div class="cc-assist-prefs-grid cc-hud-assist-prefs">
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Steer</span>
          <div class="cc-seg-group" role="group" aria-label="Touch steering control style">
            <button type="button" class="cc-mini-btn" data-testid="hud-steer-wheel" data-ref="hudSteerWheel" aria-pressed="true">Wheel</button>
            <button type="button" class="cc-mini-btn" data-testid="hud-steer-buttons" data-ref="hudSteerButtons" aria-pressed="false">Buttons</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Handed</span>
          <div class="cc-seg-group" role="group" aria-label="Touch control handedness">
            <button type="button" class="cc-mini-btn" data-testid="hud-hand-right" data-ref="hudHandRight" aria-pressed="true">Right</button>
            <button type="button" class="cc-mini-btn" data-testid="hud-hand-left" data-ref="hudHandLeft" aria-pressed="false">Left</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Shifter</span>
          <div class="cc-seg-group" role="group" aria-label="Touch H-pattern shifter input style">
            <button type="button" class="cc-mini-btn" data-testid="hud-shifter-gate" data-ref="hudShifterGate" aria-pressed="true">H-Drag</button>
            <button type="button" class="cc-mini-btn" data-testid="hud-shifter-swipe" data-ref="hudShifterSwipe" aria-pressed="false">H-Swipe</button>
          </div>
        </div>
        <div class="cc-pref-pair">
          <span class="cc-traffic-label">Clutch</span>
          <div class="cc-seg-group" role="group" aria-label="Clutch assist mode">
            <button type="button" class="cc-mini-btn" data-testid="hud-clutch-manual" data-ref="hudClutchManual" aria-pressed="true">Manual</button>
            <button type="button" class="cc-mini-btn" data-testid="hud-clutch-assist" data-ref="hudClutchAssist" aria-pressed="false">Assist</button>
          </div>
        </div>
      </div>
    `;
    this.hudDrawerTouchBtn = hudTouchBlock.querySelector('[data-ref="drawerTouchCockpit"]')!;
    this.hudClutchManualBtn = hudTouchBlock.querySelector('[data-ref="hudClutchManual"]')!;
    this.hudClutchAssistBtn = hudTouchBlock.querySelector('[data-ref="hudClutchAssist"]')!;
    this.hudHandRightBtn = hudTouchBlock.querySelector('[data-ref="hudHandRight"]')!;
    this.hudHandLeftBtn = hudTouchBlock.querySelector('[data-ref="hudHandLeft"]')!;
    this.hudShifterGateBtn = hudTouchBlock.querySelector('[data-ref="hudShifterGate"]')!;
    this.hudShifterSwipeBtn = hudTouchBlock.querySelector('[data-ref="hudShifterSwipe"]')!;
    this.hudSteerWheelBtn = hudTouchBlock.querySelector('[data-ref="hudSteerWheel"]')!;
    this.hudSteerButtonsBtn = hudTouchBlock.querySelector('[data-ref="hudSteerButtons"]')!;

    this.hudDrawerTouchBtn.addEventListener('click', () => {
      this.setTouchCockpitMode(!this.touchCockpitMode, true);
      this.hudDrawerTouchBtn.blur();
    });
    this.hudClutchManualBtn.addEventListener('click', () => {
      this.emitDrivingSettings({clutchAssist: false});
      this.hudClutchManualBtn.blur();
    });
    this.hudClutchAssistBtn.addEventListener('click', () => {
      this.emitDrivingSettings({clutchAssist: true});
      this.hudClutchAssistBtn.blur();
    });
    this.hudHandRightBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchHandedness: 'right'});
      this.hudHandRightBtn.blur();
    });
    this.hudHandLeftBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchHandedness: 'left'});
      this.hudHandLeftBtn.blur();
    });
    this.hudShifterGateBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchShifterMode: 'gate'});
      this.hudShifterGateBtn.blur();
    });
    this.hudShifterSwipeBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchShifterMode: 'swipe'});
      this.hudShifterSwipeBtn.blur();
    });
    this.hudSteerWheelBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchSteeringMode: 'wheel'});
      this.hudSteerWheelBtn.blur();
    });
    this.hudSteerButtonsBtn.addEventListener('click', () => {
      this.emitDrivingSettings({touchSteeringMode: 'buttons'});
      this.hudSteerButtonsBtn.blur();
    });

    const driveAssistRow = document.createElement('div');
    driveAssistRow.className = 'cc-hud-cockpit-block';
    driveAssistRow.innerHTML = `
      <div class="cc-tuning-head">
        <span class="cc-traffic-label">Drivetrain &amp; Assists</span>
      </div>
      <div class="cc-drawer-actions-grid">
        <button type="button" class="cc-mini-btn" data-ref="drawerDriveMode">Mode: SPORT</button>
        <button type="button" class="cc-mini-btn is-active" data-ref="drawerTcs" aria-pressed="true">TCS: ON</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerRevMatch" aria-pressed="false">Rev-Match: OFF</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerHandling">Setup: OEM</button>
      </div>
    `;
    this.hudDrawerDriveModeBtn = driveAssistRow.querySelector('[data-ref="drawerDriveMode"]')!;
    this.hudDrawerTcsBtn = driveAssistRow.querySelector('[data-ref="drawerTcs"]')!;
    this.hudDrawerRevMatchBtn = driveAssistRow.querySelector('[data-ref="drawerRevMatch"]')!;
    this.hudDrawerHandlingBtn = driveAssistRow.querySelector('[data-ref="drawerHandling"]')!;

    this.hudDrawerDriveModeBtn.addEventListener('click', () => {
      this.actions.onCycleDriveMode();
      this.hudDrawerDriveModeBtn.blur();
    });
    this.hudDrawerTcsBtn.addEventListener('click', () => {
      this.actions.onToggleTcs();
      this.hudDrawerTcsBtn.blur();
    });
    this.hudDrawerRevMatchBtn.addEventListener('click', () => {
      this.actions.onToggleAutoRevMatch();
      this.hudDrawerRevMatchBtn.blur();
    });
    this.hudDrawerHandlingBtn.addEventListener('click', () => {
      this.actions.onCycleHandlingPreset();
      this.hudDrawerHandlingBtn.blur();
    });

    const systemBlock = document.createElement('div');
    systemBlock.className = 'cc-hud-cockpit-block cc-hud-system-block';
    systemBlock.innerHTML = `
      <div class="cc-tuning-head">
        <span class="cc-traffic-label">Graphics Quality</span>
      </div>
      <div class="cc-quick-group cc-gfx-group" role="group" aria-label="Graphics quality preset" data-ref="hudGfxGroup"></div>
      <div class="cc-tuning-head">
        <span class="cc-traffic-label">Display &amp; Session</span>
      </div>
      <div class="cc-drawer-actions-grid">
        <button type="button" class="cc-mini-btn" data-ref="drawerFullscreen" data-testid="drawer-fullscreen-btn" aria-pressed="false">Fullscreen: OFF</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerCleanHud" aria-pressed="false">Clean HUD</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerCabinGlance" aria-pressed="false">Rear Cabin</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerControlsDock" aria-pressed="false">Shifter Dock</button>
        <button type="button" class="cc-mini-btn is-active" data-ref="drawerMute" data-testid="drawer-mute-btn" data-no-ui-click="1" aria-pressed="true">Audio: ON</button>
        <button type="button" class="cc-mini-btn is-active" data-ref="drawerMusic" data-testid="drawer-music-btn" data-no-ui-click="1" aria-pressed="true">Music: ON</button>
        <button type="button" class="cc-mini-btn" data-ref="drawerWheelCal">Wheel Setup</button>
        <button type="button" class="cc-mini-btn cc-drawer-end-btn" data-ref="drawerEndSession" data-testid="drawer-end-btn">End &amp; Report</button>
      </div>
    `;
    const hudGfxGroup = systemBlock.querySelector('[data-ref="hudGfxGroup"]')!;
    GRAPHICS_QUALITY_ORDER.forEach((q) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-mini-btn';
      btn.dataset.testid = `hud-gfx-${q}`;
      btn.textContent =
        q === 'low'
          ? 'Low'
          : q === 'medium'
            ? 'Med'
            : GRAPHICS_QUALITY_LABELS[q];
      btn.title = GRAPHICS_QUALITY_LABELS[q];
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        this.emitDrivingSettings({graphicsQuality: q});
        btn.blur();
      });
      hudGfxGroup.appendChild(btn);
      this.hudGfxButtons.set(q, btn);
    });
    const hudAdaptiveBtn = document.createElement('button');
    hudAdaptiveBtn.type = 'button';
    hudAdaptiveBtn.className = 'cc-mini-btn is-active';
    hudAdaptiveBtn.dataset.testid = 'hud-gfx-adaptive';
    hudAdaptiveBtn.textContent = 'Adaptive';
    hudAdaptiveBtn.title = 'Automatically adjust resolution, shadows, particles & view distance to hold 60 FPS';
    hudAdaptiveBtn.setAttribute('aria-pressed', 'true');
    hudAdaptiveBtn.addEventListener('click', () => {
      this.emitDrivingSettings({
        adaptiveGraphics: !this.currentDrivingSettings.adaptiveGraphics,
      });
      hudAdaptiveBtn.blur();
    });
    hudGfxGroup.appendChild(hudAdaptiveBtn);
    this.hudAdaptiveGfxBtn = hudAdaptiveBtn;
    this.hudDrawerFullscreenBtn = systemBlock.querySelector('[data-ref="drawerFullscreen"]')!;
    this.hudDrawerCleanHudBtn = systemBlock.querySelector('[data-ref="drawerCleanHud"]')!;
    this.hudDrawerCabinGlanceBtn = systemBlock.querySelector('[data-ref="drawerCabinGlance"]')!;
    const drawerControlsDockBtn = systemBlock.querySelector<HTMLButtonElement>('[data-ref="drawerControlsDock"]')!;
    this.hudDrawerMuteBtn = systemBlock.querySelector('[data-ref="drawerMute"]')!;
    this.hudDrawerMusicBtn = systemBlock.querySelector('[data-ref="drawerMusic"]')!;
    const drawerWheelBtn = systemBlock.querySelector<HTMLButtonElement>('[data-ref="drawerWheelCal"]')!;
    const drawerEndBtn = systemBlock.querySelector<HTMLButtonElement>('[data-ref="drawerEndSession"]')!;

    this.hudDrawerFullscreenBtn.addEventListener('click', () => {
      this.actions.onToggleFullscreen?.();
      this.hudDrawerFullscreenBtn.blur();
    });
    this.hudDrawerCleanHudBtn.addEventListener('click', () => {
      this.setMinimalHud(!this.hudMinimalFocus);
      this.hudDrawerCleanHudBtn.blur();
    });
    this.hudDrawerCabinGlanceBtn.addEventListener('click', () => {
      this.actions.onToggleCabinGlance();
      this.hudDrawerCabinGlanceBtn.blur();
    });
    drawerControlsDockBtn.addEventListener('click', () => {
      this.hudControlsToggleBtn.click();
      drawerControlsDockBtn.classList.toggle('is-active', this.controlsDockOpen);
      drawerControlsDockBtn.setAttribute('aria-pressed', this.controlsDockOpen ? 'true' : 'false');
      drawerControlsDockBtn.blur();
    });
    this.hudDrawerMuteBtn.addEventListener('click', () => {
      this.actions.onMuteToggle();
      this.hudDrawerMuteBtn.blur();
    });
    this.hudDrawerMusicBtn.addEventListener('click', () => {
      this.actions.onMusicToggle?.();
      this.hudDrawerMusicBtn.blur();
    });
    drawerWheelBtn.addEventListener('click', () => {
      this.actions.onOpenCalibration();
      drawerWheelBtn.blur();
    });
    drawerEndBtn.addEventListener('click', () => {
      this.setWorldDrawerOpen(false);
      this.actions.onEndSession();
    });

    const worldTabPanel = document.createElement('div');
    worldTabPanel.className = 'cc-settings-tab-panel';
    worldTabPanel.dataset.tabPanel = 'world';
    this.hudTrafficRowEl = trafficRow;
    worldTabPanel.append(
      scenStrip,
      raceSettingsRow,
      weatherStrip,
      bgSelectRow,
      timeHudBlock,
      trafficRow
    );

    const driveTabPanel = document.createElement('div');
    driveTabPanel.className = 'cc-settings-tab-panel';
    driveTabPanel.dataset.tabPanel = 'drive';
    driveTabPanel.append(driveAssistRow, hudDriveSlidersBlock);

    const touchTabPanel = document.createElement('div');
    touchTabPanel.className = 'cc-settings-tab-panel';
    touchTabPanel.dataset.tabPanel = 'touch';
    touchTabPanel.append(hudTouchBlock, hapticsRow);

    const systemTabPanel = document.createElement('div');
    systemTabPanel.className = 'cc-settings-tab-panel';
    systemTabPanel.dataset.tabPanel = 'system';
    systemTabPanel.append(systemBlock);

    quickBar.append(worldTabPanel, driveTabPanel, touchTabPanel, systemTabPanel);

    // Real-time Overhead Track Map (cc-map-container)
    this.hudMapContainerEl = document.createElement('div');
    this.hudMapContainerEl.className = 'cc-map-container';
    this.hudMapContainerEl.setAttribute('data-testid', 'cc-map-container');
    this.hudMapContainerEl.setAttribute('data-zoom', 'full');
    this.hudMapContainerEl.setAttribute('data-orientation', 'static');
    this.hudMapContainerEl.setAttribute('aria-label', 'Overhead track map');
    this.hudMapContainerEl.innerHTML = `
      <div class="cc-map-head">
        <div class="cc-map-head-left">
          <span class="cc-map-title" data-ref="mapTitle">Track Map</span>
          <span class="cc-map-meta" data-ref="mapProgress">0 / 480 m</span>
        </div>
        <div class="cc-map-controls">
          <button
            type="button"
            class="cc-map-zoom-btn cc-map-orientation-btn"
            data-ref="mapOrientationBtn"
            data-orientation="static"
            aria-pressed="false"
            aria-label="Toggle track map orientation between Static (North-up) and Rotating (Driver-view)"
            title="Static (North-Up) — switch to Rotating (Driver-View)"
          >North-Up</button>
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
      </div>
      <div class="cc-map-svg-wrap">
        <svg
          class="cc-track-svg"
          viewBox="0 0 ${TRACK_MAP_VIEWBOX_WIDTH} ${TRACK_MAP_VIEWBOX_HEIGHT}"
          role="img"
          aria-label="Real-time overhead view of the driving track and vehicle location"
          data-ref="mapSvg"
        >
          <g data-ref="mapWorld">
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
          </g>
        </svg>
        <div class="cc-map-compass" data-ref="mapCompass" aria-hidden="true" title="North indicator">
          <div class="cc-map-compass-needle" data-ref="mapCompassNeedle">
            <span class="cc-map-compass-tip"></span>
          </div>
          <span class="cc-map-compass-n">N</span>
        </div>
      </div>
    `;
    this.hudMapTitleEl = this.hudMapContainerEl.querySelector('[data-ref="mapTitle"]')!;
    this.hudMapSvgEl = this.hudMapContainerEl.querySelector('[data-ref="mapSvg"]')!;
    this.hudMapWorldGroupEl = this.hudMapContainerEl.querySelector('[data-ref="mapWorld"]')!;
    this.hudMapCompassNeedleEl = this.hudMapContainerEl.querySelector('[data-ref="mapCompassNeedle"]')!;
    this.hudMapProgressEl = this.hudMapContainerEl.querySelector('[data-ref="mapProgress"]')!;
    this.hudMapOrientationBtnEl = this.hudMapContainerEl.querySelector('[data-ref="mapOrientationBtn"]')!;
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

    this.hudMapOrientationBtnEl.addEventListener('click', () => {
      this.mapOrientationMode =
        this.mapOrientationMode === 'static' ? 'rotating' : 'static';
      this.applyMapViewState();
      this.hudMapOrientationBtnEl.blur();
    });

    this.hudMapZoomBtnEl.addEventListener('click', () => {
      this.mapZoomMode = this.mapZoomMode === 'full' ? 'proximity' : 'full';
      this.applyMapViewState();
      this.hudMapZoomBtnEl.blur();
    });

    this.renderTrackMapGeometry('tutorial', DEFAULT_RACE_TRACK_ID);
    this.applyMapViewState();
    this.setMapVisible(this.mapVisible);

    // Compact Live Performance Monitor Card (FPS, Memory, Load Time, Quality & Adaptive Reductions)
    this.hudPerfMonitorEl = document.createElement('section');
    this.hudPerfMonitorEl.className = 'cc-perf-monitor';
    this.hudPerfMonitorEl.dataset.testid = 'hud-perf-monitor';
    this.hudPerfMonitorEl.setAttribute('aria-label', 'Performance monitor');
    this.hudPerfMonitorEl.innerHTML = `
      <div class="cc-perf-head">
        <span class="cc-perf-title">Performance</span>
        <span class="cc-perf-framems" data-ref="perfFrameMs">--</span>
        <button type="button" class="cc-perf-close" data-ref="perfClose" aria-label="Hide performance monitor">&times;</button>
      </div>
      <div class="cc-perf-grid">
        <div class="cc-perf-cell">
          <span class="cc-perf-label">FPS</span>
          <span class="cc-perf-val cc-perf-fps" data-ref="perfFps" data-tone="smooth">--</span>
        </div>
        <div class="cc-perf-cell">
          <span class="cc-perf-label">Memory</span>
          <span class="cc-perf-val" data-ref="perfMem">--</span>
        </div>
        <div class="cc-perf-cell">
          <span class="cc-perf-label">Load Time</span>
          <span class="cc-perf-val" data-ref="perfLoad">--</span>
        </div>
        <div class="cc-perf-cell">
          <span class="cc-perf-label">Quality</span>
          <span class="cc-perf-val cc-perf-qual" data-ref="perfQuality">--</span>
        </div>
      </div>
      <div class="cc-perf-foot" data-ref="perfReductions" data-reduced="0">Full preset quality</div>
    `;
    this.hudPerfFpsEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfFps"]')!;
    this.hudPerfFrameMsEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfFrameMs"]')!;
    this.hudPerfMemoryEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfMem"]')!;
    this.hudPerfLoadEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfLoad"]')!;
    this.hudPerfQualityEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfQuality"]')!;
    this.hudPerfReductionsEl = this.hudPerfMonitorEl.querySelector('[data-ref="perfReductions"]')!;
    this.hudPerfMonitorEl
      .querySelector('[data-ref="perfClose"]')!
      .addEventListener('click', () => this.setPerfMonitorOpen(false));
    this.setPerfMonitorOpen(this.perfMonitorOpen);

    topRightWrap.append(topRight, this.hudPerfMonitorEl, this.hudMapContainerEl, quickBar);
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
          <div class="cc-step-pill" data-ref="step2"><strong>2</strong> Gate <kbd>1–7</kbd></div>
          <div class="cc-step-pill" data-ref="step3"><strong>3</strong> Bite + <kbd>W</kbd></div>
        </div>
        <div class="cc-hgate-row" data-ref="dockHGateRow">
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

    this.dockHGateShifter = new HGateShifterWidget(
      {
        getContext: this.getShifterContext,
        onGearChange: (g) => this.actions.onSetGear(g),
        onGrind: (reason) => this.actions.onShifterGrind(reason),
        isHapticsEnabled: () => this.currentHapticsIntensityPct > 0,
        onInteractionModeChange: (gestureMode) =>
          this.emitDrivingSettings({
            touchShifterMode: gestureMode === 'swipe' ? 'swipe' : 'gate',
          }),
      },
      'dock'
    );
    const dockHGateRow = bottomDock.querySelector('[data-ref="dockHGateRow"]')!;
    dockHGateRow.insertBefore(this.dockHGateShifter.element, dockHGateRow.firstChild);

    this.touchDriverCockpit = new TouchDriverCockpit({
      getShifterContext: this.getShifterContext,
      onGearChange: (g) => this.actions.onSetGear(g),
      onGrind: (reason) => this.actions.onShifterGrind(reason),
      onTouchSteer: (steer) => this.actions.onTouchSteer(steer),
      onTouchClutch: (val) => {
        this.instantClutchDepressed = val;
        this.actions.onTouchClutch(val);
      },
      onTouchBrake: (val) => this.actions.onTouchBrake(val),
      onTouchThrottle: (val) => this.actions.onTouchThrottle(val),
      onIgnition: () => this.actions.onIgnition(),
      onHandbrakeToggle: () => this.actions.onHandbrakeToggle(),
      onHorn: () => this.actions.onHorn(),
      onClutchAssistToggle: () =>
        this.emitDrivingSettings({
          clutchAssist: !this.currentDrivingSettings.clutchAssist,
        }),
      onShifterModeChange: (mode) =>
        this.emitDrivingSettings({touchShifterMode: mode}),
      isHapticsEnabled: () => this.currentHapticsIntensityPct > 0,
    });
    hud.appendChild(this.touchDriverCockpit.element);

    // Portrait Rotate-to-Landscape Guard Overlay for touch phones & tablets during driving
    this.rotateGuardEl = document.createElement('div');
    this.rotateGuardEl.className = 'cc-rotate-guard';
    this.rotateGuardEl.dataset.testid = 'rotate-landscape-guard';
    this.rotateGuardEl.setAttribute('role', 'dialog');
    this.rotateGuardEl.setAttribute('aria-label', 'Rotate device to landscape');
    this.rotateGuardEl.innerHTML = `
      <div class="cc-rotate-card">
        <div class="cc-rotate-icon" aria-hidden="true">
          <svg width="56" height="40" viewBox="0 0 56 40" fill="none">
            <rect x="4" y="4" width="22" height="32" rx="4" stroke="#64748b" stroke-width="2" stroke-dasharray="3 2"/>
            <path d="M29 12c6 0 11 4.5 12 10.5" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M38 19.5l3 3.5 3.5-3" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="20" y="14" width="32" height="22" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
            <circle cx="48" cy="25" r="1.6" fill="#38bdf8"/>
          </svg>
        </div>
        <h3>Rotate to Landscape</h3>
        <p>Full-screen landscape gives full steering wheel, pedal, and H-gate shifter clearance.</p>
        <div class="cc-rotate-actions">
          <button type="button" class="cc-btn cc-btn-primary" data-ref="rotateLockBtn">Fullscreen Landscape</button>
          <button type="button" class="cc-btn cc-btn-ghost" data-ref="rotateDismissBtn">Continue in Portrait</button>
        </div>
      </div>
    `;
    this.rotateGuardEl
      .querySelector('[data-ref="rotateLockBtn"]')!
      .addEventListener('click', () => this.actions.onRequestImmersiveLandscape?.());
    this.rotateGuardEl
      .querySelector('[data-ref="rotateDismissBtn"]')!
      .addEventListener('click', () => this.actions.onDismissPortraitPrompt?.());
    hud.appendChild(this.rotateGuardEl);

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
    this.hudTireRowEl = hud.querySelector('[data-ref="tireRow"]')!;
    this.hudTireStatusEl = hud.querySelector('[data-ref="tireStatus"]')!;
    this.hudTirePctEl = hud.querySelector('[data-ref="tirePct"]')!;
    this.hudTireTrackEl = hud.querySelector('[data-ref="tireTrack"]')!;
    this.hudTireFillEl = hud.querySelector('[data-ref="tireFill"]')!;
    this.hudTireTempCellEl = hud.querySelector('[data-ref="tireTempCell"]')!;
    this.hudTireTempStatusEl = hud.querySelector('[data-ref="tireTempStatus"]')!;
    this.hudTireTempValEl = hud.querySelector('[data-ref="tireTempVal"]')!;
    this.hudTireTempTrackEl = hud.querySelector('[data-ref="tireTempTrack"]')!;
    this.hudTireTempFillEl = hud.querySelector('[data-ref="tireTempFill"]')!;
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
    this.hudDriveModeBtn = hud.querySelector('[data-ref="driveModeBtn"]')!;
    this.hudTcsBtn = hud.querySelector('[data-ref="tcsBtn"]')!;
    this.hudRevMatchBtn = hud.querySelector('[data-ref="revMatchBtn"]')!;
    this.hudHandlingBtn = hud.querySelector('[data-ref="handlingBtn"]')!;
    this.hudTechPowerLabelEl = hud.querySelector('[data-ref="techPowerLabel"]')!;
    this.hudTechPowerValEl = hud.querySelector('[data-ref="techPowerVal"]')!;
    this.hudTechAeroValEl = hud.querySelector('[data-ref="techAeroVal"]')!;
    this.hudTechBrakeValEl = hud.querySelector('[data-ref="techBrakeVal"]')!;
    this.hudTechGForceValEl = hud.querySelector('[data-ref="techGForceVal"]')!;
    this.hudTechSlipValEl = hud.querySelector('[data-ref="techSlipVal"]')!;
    this.hudTechSurfaceValEl = hud.querySelector('[data-ref="techSurfaceVal"]')!;

    this.hudDriveModeBtn.addEventListener('click', () => {
      this.actions.onCycleDriveMode();
      this.hudDriveModeBtn.blur();
    });
    this.hudTcsBtn.addEventListener('click', () => {
      this.actions.onToggleTcs();
      this.hudTcsBtn.blur();
    });
    this.hudRevMatchBtn.addEventListener('click', () => {
      this.actions.onToggleAutoRevMatch();
      this.hudRevMatchBtn.blur();
    });
    this.hudHandlingBtn.addEventListener('click', () => {
      this.actions.onCycleHandlingPreset();
      this.hudHandlingBtn.blur();
    });

    this.hudHoldClutchBtn.addEventListener('click', () => {
      this.clutchHoldActive = !this.clutchHoldActive;
      const val = this.clutchHoldActive ? 1.0 : null;
      this.instantClutchDepressed = val;
      this.actions.onPrecisionClutchInput(val);
    });

    this.hudClutchSlider.addEventListener('input', () => {
      const val = Number(this.hudClutchSlider.value) / 100;
      this.clutchHoldActive = val >= 0.95;
      const clamped = val <= 0.01 ? null : val;
      this.instantClutchDepressed = clamped;
      this.actions.onPrecisionClutchInput(clamped);
    });
    hud
      .querySelector('[data-ref="releaseClutchBtn"]')!
      .addEventListener('click', () => {
        this.clutchHoldActive = false;
        this.instantClutchDepressed = null;
        this.hudClutchSlider.value = '0';
        this.actions.onPrecisionClutchInput(null);
      });

    this.hudContextPillEl = hud.querySelector('[data-ref="hudContextPill"]')!;
    this.hudHapticsPillEl = hud.querySelector('[data-ref="hudHapticsPill"]')!;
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
        <p class="cc-modal-sub">Adjust HUD layout, touch controls, or hardware mapping, or review your current run.</p>
        <div class="cc-modal-actions">
          <button type="button" class="cc-btn cc-btn-primary" data-action="resume">Resume Driving</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="fullscreen" data-testid="pause-fullscreen-btn" aria-pressed="false">Fullscreen Landscape: Off</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="focus" data-testid="pause-focus-btn" aria-pressed="false">HUD Layout: Full (Switch to Clean HUD)</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="touch" data-testid="pause-touch-btn" aria-pressed="false">Touch Cockpit: Off</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="clutch" data-testid="pause-clutch-assist-btn" aria-pressed="false">Clutch Mode: Manual (Full Pedal)</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="hand" data-testid="pause-handedness-btn" aria-pressed="false">Touch Layout: Right-Handed</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="shifter" data-testid="pause-shifter-mode-btn" aria-pressed="false">H-Gate Style: Direct Drag + Flick</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="steer" data-testid="pause-steer-mode-btn" aria-pressed="false">Touch Steering: Virtual Wheel</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="music" data-testid="pause-music-btn" data-no-ui-click="1" aria-pressed="true">Background Music: On</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="cal">Wheel &amp; Pedals Setup</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="respawn" data-testid="pause-respawn-btn">Reset to Track Center</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="restart">Restart Scenario</button>
          <button type="button" class="cc-btn cc-btn-secondary" data-action="end">Finish &amp; View Analytics</button>
          <button type="button" class="cc-btn cc-btn-ghost" data-action="title">Return to Showroom</button>
        </div>
      </div>
    `;
    this.pauseFullscreenBtn = this.pauseEl.querySelector('[data-action="fullscreen"]')!;
    this.pauseFocusBtn = this.pauseEl.querySelector('[data-action="focus"]')!;
    this.pauseTouchBtn = this.pauseEl.querySelector('[data-action="touch"]')!;
    this.pauseClutchBtn = this.pauseEl.querySelector('[data-action="clutch"]')!;
    this.pauseHandBtn = this.pauseEl.querySelector('[data-action="hand"]')!;
    this.pauseShifterBtn = this.pauseEl.querySelector('[data-action="shifter"]')!;
    this.pauseSteerBtn = this.pauseEl.querySelector('[data-action="steer"]')!;
    this.pauseMusicBtn = this.pauseEl.querySelector('[data-action="music"]')!;
    this.pauseMusicBtn.addEventListener('click', () => this.actions.onMusicToggle?.());
    this.pauseEl
      .querySelector('[data-action="resume"]')!
      .addEventListener('click', () => this.actions.onResume());
    this.pauseFullscreenBtn.addEventListener('click', () => {
      this.actions.onToggleFullscreen?.();
    });
    this.pauseFocusBtn.addEventListener('click', () => {
      this.setMinimalHud(!this.hudMinimalFocus);
    });
    this.pauseTouchBtn.addEventListener('click', () => {
      this.setTouchCockpitMode(!this.touchCockpitMode, true);
    });
    this.pauseClutchBtn.addEventListener('click', () => {
      this.emitDrivingSettings({
        clutchAssist: !this.currentDrivingSettings.clutchAssist,
      });
    });
    this.pauseHandBtn.addEventListener('click', () => {
      const next: TouchHandedness =
        this.currentDrivingSettings.touchHandedness === 'right' ? 'left' : 'right';
      this.emitDrivingSettings({touchHandedness: next});
    });
    this.pauseShifterBtn.addEventListener('click', () => {
      const next: TouchShifterMode =
        this.currentDrivingSettings.touchShifterMode === 'gate' ? 'swipe' : 'gate';
      this.emitDrivingSettings({touchShifterMode: next});
    });
    this.pauseSteerBtn.addEventListener('click', () => {
      const next: TouchSteeringMode =
        this.currentDrivingSettings.touchSteeringMode === 'wheel' ? 'buttons' : 'wheel';
      this.emitDrivingSettings({touchSteeringMode: next});
    });
    this.pauseEl
      .querySelector('[data-action="cal"]')!
      .addEventListener('click', () => this.actions.onOpenCalibration());
    this.pauseEl
      .querySelector('[data-action="respawn"]')!
      .addEventListener('click', () => {
        this.actions.onRespawnTrack?.();
        this.actions.onResume();
      });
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

    // =========================================================================
    // 6. FAST STAGED TRANSITION LOADER (Scenario / Track / Showroom Switch)
    // =========================================================================
    this.transitionLoaderEl = document.createElement('section');
    this.transitionLoaderEl.className = 'cc-transition-loader';
    this.transitionLoaderEl.hidden = true;
    this.transitionLoaderEl.setAttribute('role', 'status');
    this.transitionLoaderEl.setAttribute('aria-live', 'polite');
    this.transitionLoaderEl.innerHTML = `
      <div class="cc-transition-card">
        <div class="cc-transition-head">
          <span class="cc-transition-title" data-ref="title">Preparing Session</span>
          <span class="cc-transition-pct" data-ref="pct">0%</span>
        </div>
        <p class="cc-transition-sub" data-ref="sub">Configuring drivetrain &amp; circuit...</p>
        <div class="cc-transition-bar-track">
          <div class="cc-transition-bar-fill" data-ref="fill"></div>
        </div>
      </div>
    `;
    this.transitionTitleEl = this.transitionLoaderEl.querySelector('[data-ref="title"]')!;
    this.transitionSubEl = this.transitionLoaderEl.querySelector('[data-ref="sub"]')!;
    this.transitionPctEl = this.transitionLoaderEl.querySelector('[data-ref="pct"]')!;
    this.transitionFillEl = this.transitionLoaderEl.querySelector('[data-ref="fill"]')!;
    this.root.appendChild(this.transitionLoaderEl);
  }

  showTransitionLoader(title: string, subtitle: string, progress01: number): void {
    if (!this.transitionLoaderEl) return;
    const pct = Math.max(0, Math.min(100, Math.round(progress01 * 100)));
    this.transitionTitleEl.textContent = title;
    this.transitionSubEl.textContent = subtitle;
    this.transitionPctEl.textContent = `${pct}%`;
    this.transitionFillEl.style.transform = `scaleX(${Math.max(0.06, pct / 100)})`;
    this.transitionLoaderEl.hidden = false;
  }

  hideTransitionLoader(): void {
    if (!this.transitionLoaderEl) return;
    this.transitionLoaderEl.hidden = true;
  }

  setMobileShowroomTab(tab: 'stage' | 'garage' | 'world' | 'setup'): void {
    if (this.titleScreenEl) {
      this.titleScreenEl.dataset.mobileTab = tab;
    }
    this.mobileShowroomTabButtons.forEach((btn, key) => {
      const active = key === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (tab === 'garage') {
      this.syncAllGarageThumbnails(true);
    }
  }

  setSettingsTab(tab: 'world' | 'drive' | 'touch' | 'system'): void {
    this.activeSettingsTab = tab;
    if (this.hudWorldDrawerEl) {
      this.hudWorldDrawerEl.dataset.settingsTab = tab;
    }
    this.quickSettingsTabButtons.forEach((btn, key) => {
      const active = key === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  setWorldDrawerOpen(open: boolean): void {
    this.worldDrawerOpen = open;
    if (this.hudWorldToggleBtn) {
      this.hudWorldToggleBtn.classList.toggle('is-active', open);
      this.hudWorldToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (!this.hudWorldDrawerEl) return;
    if (open) {
      this.hudWorldDrawerEl.hidden = false;
      this.hudWorldDrawerEl.dataset.open = '0';
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (this.worldDrawerOpen) {
            this.hudWorldDrawerEl.dataset.open = '1';
          }
        });
      } else {
        this.hudWorldDrawerEl.dataset.open = '1';
      }
    } else {
      this.hudWorldDrawerEl.dataset.open = '0';
      this.hudWorldDrawerEl.hidden = true;
    }
  }

  setGameState(state: GameState): void {
    document.body.dataset.state = state;
    if (state === 'playing') {
      if (this.thumbnailRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.thumbnailRafId);
        this.thumbnailRafId = null;
      }
      // Free the secondary offscreen WebGL context while actively racing (keeps rendered image cache intact)
      this.thumbnailRenderer?.releaseRenderer();
    }
  }

  isHudUpdateDue(nowMs = performance.now()): boolean {
    return nowMs - this.lastHudUpdateMs >= 40;
  }

  setVrSupported(supported: boolean): void {
    this.vrButtonTitle.hidden = !supported;
    this.vrButtonHud.hidden = !supported;
    if (this.mobileVrBtn) {
      this.mobileVrBtn.hidden = !supported;
    }
  }

  private stepCar(delta: -1 | 1): void {
    if (this.actions.onStepCar) {
      this.actions.onStepCar(delta);
      return;
    }
    const idx = CAR_ORDER.indexOf(this.currentCarId);
    const baseIdx = idx >= 0 ? idx : 0;
    const nextIdx = (baseIdx + delta + CAR_ORDER.length) % CAR_ORDER.length;
    this.actions.onSelectCar(CAR_ORDER[nextIdx]);
  }

  setSelectedCar(id: CarId): void {
    this.currentCarId = id;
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
    const carIndex = CAR_ORDER.indexOf(id);
    if (this.mobileStartCarEl) {
      this.mobileStartCarEl.textContent = `${car.shortName} · ${car.powerHp} hp`;
    }
    if (this.spotNameEl) {
      this.spotAccentEl.style.background = `#${car.paintHex.toString(16).padStart(6, '0')}`;
      this.spotAccentEl.style.boxShadow = `0 0 14px ${car.accentHex}55`;
      this.syncCarDesign(id, true);
      this.spotCategoryEl.textContent = `${car.category} · ${car.engineLabel}`;
      if (this.spotIndexEl) {
        this.spotIndexEl.textContent = `${(carIndex >= 0 ? carIndex : 0) + 1} / ${CAR_ORDER.length}`;
      }
      this.spotNameEl.textContent = car.name;
      this.spotSummaryEl.textContent = car.summary;
      this.spotPowerEl.textContent = `${car.powerHp} hp`;
      this.spotTorqueEl.textContent = `${car.peakTorqueNm} Nm`;
      this.spotZeroToHundredEl.textContent = `${car.zeroToHundredSec} s`;
      this.spotTopSpeedEl.textContent = `${car.topSpeedKmh} km/h`;
      if (this.spotSelectBtn) {
        this.spotSelectBtn.setAttribute(
          'aria-label',
          `Select ${car.shortName} and start driving`
        );
      }
      if (this.spotTechRowEl) {
        const tech = getVehicleTechProfile(car.id);
        const interiorSpec = getCarInteriorSpec(car);
        const shifterLayout = getCarShifterLayout(car.id);
        const powertrainMeta =
          tech.maxBoostBar > 0 && tech.hybridPeakKw > 0
            ? `${tech.maxBoostBar.toFixed(1)} bar + ${tech.hybridPeakKw} kW`
            : tech.maxBoostBar > 0
              ? `Twin-Turbo ${tech.maxBoostBar.toFixed(1)} bar`
              : tech.hybridPeakKw > 0
                ? `Hybrid +${tech.hybridPeakKw} kW`
                : 'Naturally Aspirated';
        this.spotTechRowEl.innerHTML = `
          <span class="cc-tech-pill ${tech.layout === 'AWD' ? 'is-awd' : ''}">${tech.layout}</span>
          <span class="cc-tech-pill is-gearbox" data-testid="spot-gearbox-pill" title="${escapeHtml(`${shifterLayout.badge} · R: ${shifterLayout.reverseLabel}`)}">${escapeHtml(shifterLayout.badge)}</span>
          <span class="cc-tech-pill is-cabin-${interiorSpec.cabinPhilosophy}" title="${escapeHtml(interiorSpec.philosophySummary)}">Cabin: ${escapeHtml(interiorSpec.philosophyBadge)}</span>
          <span class="cc-tech-pill">${escapeHtml(powertrainMeta)}</span>
          <span class="cc-tech-pill">${escapeHtml(tech.aeroLabel)}</span>
          <span class="cc-tech-pill">${escapeHtml(tech.brakeLabel)}</span>
          <span class="cc-tech-pill">${escapeHtml(tech.chassisBadge)}</span>
        `;
      }
    }
    if (this.hudMapPlayerChevronEl && this.hudMapPlayerHaloEl) {
      this.hudMapPlayerChevronEl.style.fill = car.accentHex;
      this.hudMapPlayerHaloEl.style.fill = `${car.accentHex}38`;
      this.hudMapPlayerHaloEl.style.stroke = `${car.accentHex}99`;
    }
    const carShifterLayout = getCarShifterLayout(car.id);
    this.dockHGateShifter?.setLayout(carShifterLayout);
    this.touchDriverCockpit?.setCar(car);
    this.setCabinGlance(this.cabinGlanceActive, car);
    const activePaint = this.actions.getCarPaintSelection?.(car.id) ?? getDefaultCarPaintSelection(car);
    const activeWheels = this.actions.getCarWheelSelection?.(car.id) ?? getDefaultCarWheelSelection(car);
    const activeBgState = this.actions.getShowroomBackgroundState?.() ?? this.showroomBgState;
    this.showroomBgState = activeBgState;
    this.syncCarCustomizationState(
      car.id,
      this.actions.getCarDesignSelection?.(car.id) ?? getDefaultCarDesignSelection(car),
      this.actions.getCarDesignSelection?.(car.id) ?? getDefaultCarDesignSelection(car),
      activePaint,
      activePaint,
      activeWheels,
      activeWheels
    );
    this.refreshShowroomBackgroundUI();
    this.refreshRaceModeBrief();
  }

  syncCarCustomizationState(
    carId: CarId,
    previewDesign: CarBodyDesignSelection,
    savedDesign: CarBodyDesignSelection,
    previewPaint?: CarPaintSelection,
    savedPaint?: CarPaintSelection,
    previewWheels?: CarWheelSelection,
    savedWheels?: CarWheelSelection
  ): void {
    if (carId !== this.currentCarId) return;
    const car = CAR_PRESETS[carId] ?? DEFAULT_CAR;
    const defaultPaint = getDefaultCarPaintSelection(car);
    const defaultWheels = getDefaultCarWheelSelection(car);
    this.previewCarDesign = {...previewDesign};
    this.savedCarDesign = {...savedDesign};
    this.previewCarPaint = previewPaint ? {...previewPaint} : {...defaultPaint};
    this.savedCarPaint = savedPaint ? {...savedPaint} : {...defaultPaint};
    this.previewCarWheels = previewWheels ? {...previewWheels} : {...defaultWheels};
    this.savedCarWheels = savedWheels ? {...savedWheels} : {...defaultWheels};
    const hsl = paintHexToHsl(this.previewCarPaint.colorHex);
    this.customHueDeg = hsl.h;
    this.customSatPct = hsl.s;
    this.customLightPct = Math.max(4, Math.min(96, hsl.l));
    this.refreshCarPaintPanelUI();
    this.refreshCarWheelPanelUI();
    this.refreshCarDesignPanelUI();
  }

  syncShowroomBackgroundState(
    carId: CarId,
    state: ShowroomBackgroundStorageState
  ): void {
    this.showroomBgState = {
      scope: state.scope,
      global: {...state.global},
      perCar: {...state.perCar},
    };
    if (carId === this.currentCarId) {
      this.refreshShowroomBackgroundUI();
    }
  }

  private refreshCarPaintPanelUI(): void {
    if (!this.paintCardEl) return;
    const car = CAR_PRESETS[this.currentCarId] ?? DEFAULT_CAR;
    const hexCss = paintHexToCss(this.previewCarPaint.colorHex);
    const hexUpper = hexCss.toUpperCase();
    const isFactoryStock =
      normalizePaintHex(this.previewCarPaint.colorHex) === normalizePaintHex(car.paintHex);

    if (this.customColorBoxEl) {
      this.customColorBoxEl.classList.add('is-active');
      this.customColorBoxEl.classList.toggle('is-customized', !isFactoryStock);
      this.customColorBoxEl.style.setProperty('--cc-custom-color', hexCss);
    }

    if (this.paintHueSliderEl) {
      this.paintHueSliderEl.value = String(this.customHueDeg);
    }
    if (this.paintLightSliderEl) {
      this.paintLightSliderEl.value = String(this.customLightPct);
      const midTone = paintHexToCss(hslToPaintHex(this.customHueDeg, Math.max(40, this.customSatPct), 50));
      this.paintLightSliderEl.style.setProperty('--cc-slider-hue-color', midTone);
    }
    if (this.paintNativeInputEl && this.paintNativeInputEl.value.toLowerCase() !== hexCss.toLowerCase()) {
      this.paintNativeInputEl.value = hexCss;
    }
    if (this.paintHexBadgeEl) {
      this.paintHexBadgeEl.textContent = hexUpper;
    }

    for (const finishId of CAR_PAINT_FINISHES) {
      const btn = this.paintFinishButtons.get(finishId);
      if (!btn) continue;
      const active = this.previewCarPaint.finish === finishId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    const finishLabel = CAR_PAINT_FINISH_SPECS[this.previewCarPaint.finish].label;
    const paintLabel = formatPaintSelectionLabel(this.previewCarPaint, car);

    if (this.paintPreviewSwatchEl) {
      this.paintPreviewSwatchEl.style.backgroundColor = hexCss;
      this.paintPreviewSwatchEl.dataset.finish = this.previewCarPaint.finish;
    }
    if (this.spotAccentEl) {
      this.spotAccentEl.style.background = hexCss;
      this.spotAccentEl.style.boxShadow = `0 0 14px ${hexCss}88`;
    }
    const cardBtn = this.titleCarButtons.get(car.id);
    const cardSwatch = cardBtn?.querySelector('.cc-car-swatch') as HTMLElement | null;
    if (cardSwatch) {
      cardSwatch.style.background = hexCss;
    }
    if (this.paintStatusEl) {
      this.paintStatusEl.textContent = `${paintLabel} · ${finishLabel}`;
    }
    if (this.paintSavedHintEl) {
      this.paintSavedHintEl.textContent = `Applied & saved for ${car.shortName}`;
      this.paintSavedHintEl.classList.remove('is-unsaved');
    }
  }

  private refreshCarDesignPanelUI(): void {
    if (!this.bodyDesignCardEl) return;
    const car = CAR_PRESETS[this.currentCarId] ?? DEFAULT_CAR;
    const activePaintHex = normalizePaintHex(this.previewCarPaint?.colorHex, car.paintHex);

    if (this.designPreviewCarId !== car.id || this.designPreviewPaintHex !== activePaintHex) {
      this.designPreviewCarId = car.id;
      this.designPreviewPaintHex = activePaintHex;
      for (const option of CAR_DESIGN_OPTIONS) {
        const fBtn = this.frontDesignOptionButtons.get(option);
        const fPrev = fBtn?.querySelector<HTMLElement>('[data-ref="optPreview"]');
        if (fPrev) fPrev.innerHTML = buildDesignOptionPreviewSvg(car, 'front', option, activePaintHex);

        const rBtn = this.rearDesignOptionButtons.get(option);
        const rPrev = rBtn?.querySelector<HTMLElement>('[data-ref="optPreview"]');
        if (rPrev) rPrev.innerHTML = buildDesignOptionPreviewSvg(car, 'rear', option, activePaintHex);
      }
    }

    for (const option of CAR_DESIGN_OPTIONS) {
      const fBtn = this.frontDesignOptionButtons.get(option);
      if (fBtn) {
        const active = this.previewCarDesign.front === option;
        fBtn.classList.toggle('is-active', active);
        fBtn.setAttribute('aria-checked', active ? 'true' : 'false');
      }
      const rBtn = this.rearDesignOptionButtons.get(option);
      if (rBtn) {
        const active = this.previewCarDesign.rear === option;
        rBtn.classList.toggle('is-active', active);
        rBtn.setAttribute('aria-checked', active ? 'true' : 'false');
      }
    }

    const fLabel = CAR_DESIGN_OPTION_LABELS[this.previewCarDesign.front];
    const rLabel = CAR_DESIGN_OPTION_LABELS[this.previewCarDesign.rear];
    const isSaved = designsEqual(this.previewCarDesign, this.savedCarDesign);

    if (this.bodyDesignStatusEl) {
      this.bodyDesignStatusEl.textContent = `${fLabel} Front · ${rLabel} Rear`;
    }
    if (this.bodyDesignSavedHintEl) {
      this.bodyDesignSavedHintEl.textContent = isSaved
        ? `Saved for ${car.shortName}`
        : 'Previewing · Tap Apply Design to save';
      this.bodyDesignSavedHintEl.classList.toggle('is-unsaved', !isSaved);
    }
    if (this.applyDesignBtn) {
      this.applyDesignBtn.classList.toggle('is-dirty', !isSaved);
      this.applyDesignBtn.setAttribute(
        'aria-label',
        `Apply ${fLabel} front and ${rLabel} rear design to ${car.shortName}`
      );
    }
  }

  private refreshCarWheelPanelUI(): void {
    if (!this.wheelCardEl) return;
    const car = CAR_PRESETS[this.currentCarId] ?? DEFAULT_CAR;
    const activeRimHex = normalizePaintHex(this.previewCarWheels.rimColorHex, 0xdbe2ea);
    const activeRimCss = paintHexToCss(activeRimHex);

    if (this.wheelPreviewCarId !== car.id || this.wheelPreviewRimHex !== activeRimHex) {
      this.wheelPreviewCarId = car.id;
      this.wheelPreviewRimHex = activeRimHex;
      for (const styleId of WHEEL_STYLES) {
        const wBtn = this.wheelStyleButtons.get(styleId);
        const prevEl = wBtn?.querySelector<HTMLElement>('[data-ref="wheelPreview"]');
        if (prevEl) {
          prevEl.innerHTML = buildWheelStylePreviewSvg(
            styleId,
            activeRimHex,
            car.accentHex || '#38bdf8'
          );
        }
      }
    }

    for (const styleId of WHEEL_STYLES) {
      const btn = this.wheelStyleButtons.get(styleId);
      if (!btn) continue;
      const active = this.previewCarWheels.style === styleId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    for (const colorId of RIM_COLOR_PRESETS) {
      const btn = this.rimColorPresetButtons.get(colorId);
      if (!btn) continue;
      const active = this.previewCarWheels.rimColorPreset === colorId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    if (this.rimCustomPickerWrapEl) {
      const isCustom = this.previewCarWheels.rimColorPreset === 'custom';
      this.rimCustomPickerWrapEl.classList.toggle('is-active', isCustom);
      this.rimCustomPickerWrapEl.style.setProperty('--cc-custom-rim', activeRimCss);
    }
    if (
      this.rimNativeInputEl &&
      this.rimNativeInputEl.value.toLowerCase() !== activeRimCss.toLowerCase()
    ) {
      this.rimNativeInputEl.value = activeRimCss;
    }
    if (this.rimHexBadgeEl) {
      const colorLabel =
        this.previewCarWheels.rimColorPreset === 'custom'
          ? `Custom ${activeRimCss.toUpperCase()}`
          : `${RIM_COLOR_SPECS[this.previewCarWheels.rimColorPreset].label} · ${activeRimCss.toUpperCase()}`;
      this.rimHexBadgeEl.textContent = colorLabel;
    }

    for (const tireId of TIRE_TYPES) {
      const btn = this.tireTypeButtons.get(tireId);
      if (!btn) continue;
      const active = this.previewCarWheels.tireType === tireId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    for (const sizeId of RIM_SIZES) {
      const btn = this.rimSizeButtons.get(sizeId);
      if (!btn) continue;
      const active = this.previewCarWheels.rimSize === sizeId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    if (this.wheelStatusEl) {
      this.wheelStatusEl.textContent = formatWheelSelectionSummary(this.previewCarWheels);
    }
    if (this.wheelSavedHintEl) {
      this.wheelSavedHintEl.textContent = `Applied & saved for ${car.shortName}`;
      this.wheelSavedHintEl.classList.remove('is-unsaved');
    }
  }

  private refreshShowroomBackgroundUI(): void {
    if (!this.showroomBgCardEl) return;
    const car = CAR_PRESETS[this.currentCarId] ?? DEFAULT_CAR;
    const active = resolveShowroomBackgroundForCar(this.currentCarId, this.showroomBgState);
    const activeHex = normalizePaintHex(active.customHex, DEFAULT_CUSTOM_SHOWROOM_BG_HEX);
    const hexCss = paintHexToCss(activeHex);

    if (this.showroomBgCustomSvgHex !== activeHex) {
      this.showroomBgCustomSvgHex = activeHex;
      const customBtn = this.showroomBgButtons.get('custom_background');
      const prevEl = customBtn?.querySelector<HTMLElement>('[data-ref="bgPreview"]');
      if (prevEl) {
        prevEl.innerHTML = buildShowroomBackgroundPreviewSvg('custom_background', activeHex);
      }
    }

    for (const bgId of SHOWROOM_BACKGROUNDS) {
      const btn = this.showroomBgButtons.get(bgId);
      if (!btn) continue;
      const isSelected = active.id === bgId;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    }

    for (const [scopeId, sBtn] of this.showroomBgScopeButtons.entries()) {
      const activeScope = this.showroomBgState.scope === scopeId;
      sBtn.classList.toggle('is-active', activeScope);
      sBtn.setAttribute('aria-checked', activeScope ? 'true' : 'false');
    }

    if (this.showroomBgCustomBarEl) {
      this.showroomBgCustomBarEl.hidden = active.id !== 'custom_background';
    }
    if (
      this.showroomBgNativeInputEl &&
      this.showroomBgNativeInputEl.value.toLowerCase() !== hexCss.toLowerCase()
    ) {
      this.showroomBgNativeInputEl.value = hexCss;
    }
    if (this.showroomBgHexBadgeEl) {
      this.showroomBgHexBadgeEl.textContent = hexCss.toUpperCase();
    }
    for (const chip of this.showroomBgPresetChipButtons) {
      chip.btn.classList.toggle(
        'is-active',
        active.id === 'custom_background' && chip.hex === activeHex
      );
    }

    if (this.showroomBgStatusEl) {
      this.showroomBgStatusEl.textContent = formatShowroomBackgroundSummary(active);
    }
    if (this.showroomBgSavedHintEl) {
      this.showroomBgSavedHintEl.textContent =
        this.showroomBgState.scope === 'car'
          ? `Saved for ${car.shortName}`
          : 'Saved for whole garage';
      this.showroomBgSavedHintEl.classList.remove('is-unsaved');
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
    const weatherShortNames: Record<WeatherId, string> = {
      clear: 'Clear',
      rain: 'Rain',
      snow: 'Snow',
      fog: 'Fog',
    };
    const weatherLabel =
      weatherShortNames[this.currentWeatherId] ??
      WEATHER_PRESETS[this.currentWeatherId]?.label ??
      'Clear';
    this.hudContextPillEl.textContent = `${scenarioNames[this.currentScenarioId]} · ${weatherLabel} · ${this.currentSolarClockLabel}`;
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
    if (this.lapTimerCardEl && !isRace) {
      this.lapTimerCardEl.hidden = true;
    }
    this.refreshHudContextPill();
    this.refreshRaceModeBrief();
    this.renderTrackMapGeometry(id, this.currentRaceTrackId, this.currentRaceModeId);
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
    this.refreshRaceModeBrief();
    this.renderTrackMapGeometry(this.currentScenarioId, trackId, this.currentRaceModeId);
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
    this.refreshRaceModeBrief();
  }

  setRaceCompetitionState(
    modeId: RaceModeId,
    difficulty: RaceDifficulty,
    progression: RaceProgressionState
  ): void {
    this.currentRaceModeId = modeId;
    this.currentRaceDifficulty = difficulty;
    this.currentRaceProgression = progression;

    const diffMult = (RACE_DIFFICULTY_SPECS[difficulty] ?? RACE_DIFFICULTY_SPECS.pro).rewardMultiplier;
    for (const [k, btn] of this.titleRaceModeButtons.entries()) {
      const active = k === modeId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      const winCount = progression.winsByMode?.[k] ?? 0;
      const winEl = btn.querySelector<HTMLElement>('[data-ref="modeWins"]');
      if (winEl) {
        winEl.textContent = winCount > 0 ? `${winCount}W` : '';
      }
      const rewardEl = btn.querySelector<HTMLElement>('[data-ref="modeReward"]');
      if (rewardEl) {
        const spec = RACE_MODE_SPECS[k];
        const winCr = Math.round(spec.winRewardCredits * diffMult);
        rewardEl.textContent = `+${winCr} Cr${spec.championTrophy ? ' 🏆' : ''}`;
      }
    }

    for (const [k, btn] of this.titleRaceDifficultyButtons.entries()) {
      const active = k === difficulty;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    if (this.hudRaceModeSelectEl) {
      this.hudRaceModeSelectEl.value = modeId;
    }
    if (this.hudRaceDifficultySelectEl) {
      this.hudRaceDifficultySelectEl.value = difficulty;
    }
    if (this.raceClassBarEl) {
      this.raceClassBarEl.hidden = modeId === 'time_attack';
    }
    if (this.raceCareerBarEl) {
      this.raceCareerBarEl.textContent = `${progression.credits} Cr · ${progression.winsTotal} Wins · ${progression.trophies} Trophies`;
    }

    this.refreshRaceModeBrief();
    this.renderTrackMapGeometry(this.currentScenarioId, this.currentRaceTrackId, modeId);
  }

  private refreshRaceModeBrief(): void {
    if (!this.raceModeBriefEl) return;
    const mode = getRaceModeSpec(this.currentRaceModeId);
    const diff = RACE_DIFFICULTY_SPECS[this.currentRaceDifficulty] ?? RACE_DIFFICULTY_SPECS.pro;
    const track = RACE_TRACK_PRESETS[this.currentRaceTrackId] ?? RACE_TRACK_PRESETS.spa;
    const car = CAR_PRESETS[this.currentCarId] ?? DEFAULT_CAR;
    const prog = this.currentRaceProgression;

    const winPayout = Math.round(mode.winRewardCredits * diff.rewardMultiplier);
    const basePayout = Math.round(mode.baseRewardCredits * diff.rewardMultiplier);

    const bestLapKey = getBestLapKey(track.id, car.id);
    const savedLap = prog.bestLapByTrackCar[bestLapKey];
    const modeTimeKey = getBestModeTrackKey(mode.id, track.id);
    const savedModeTime = prog.bestTimeByModeTrack[modeTimeKey];
    const savedDrift = prog.bestDriftScoreByTrack[track.id] ?? 0;

    let recordPill = '';
    if (mode.id === 'drift_king') {
      recordPill = `Track Drift PB: ${savedDrift > 0 ? `${savedDrift} pts` : 'None'}`;
    } else if (mode.id === 'speed_trap') {
      recordPill = `Best Radar: ${prog.bestSpeedTrapKmh > 0 ? `${prog.bestSpeedTrapKmh} km/h` : 'None'}`;
    } else if (mode.id === 'drag') {
      recordPill = `Best 600m: ${prog.bestDragTimeSec !== null ? formatLapTime(prog.bestDragTimeSec) : '--:--.-'}`;
    } else if (mode.id === 'time_attack' || mode.id === 'circuit') {
      recordPill = `${track.shortName} (${car.shortName}) PB: ${savedLap ? formatLapTime(savedLap) : '--:--.-'}`;
    } else if (mode.id === 'showdown_1v1') {
      recordPill = `Current Bracket: Round ${prog.showdownRound} / 3`;
    } else if (mode.id === 'tournament') {
      recordPill = prog.tournament.active
        ? `Series Active: Rd ${prog.tournament.round}/3 · ${prog.tournament.points} pts`
        : '3-Race Championship Ready';
    } else {
      recordPill = `Best ${mode.shortLabel}: ${savedModeTime ? formatLapTime(savedModeTime) : '--:--.-'}`;
    }

    const modeWins = prog.winsByMode[mode.id] ?? 0;
    const opponentsText =
      mode.gridOpponents === 0
        ? 'Solo Run'
        : mode.id === 'pursuit_escape'
          ? `${mode.gridOpponents} Pursuers`
          : `${mode.gridOpponents} AI Rivals`;

    this.raceModeBriefEl.innerHTML = `
      <div class="cc-rmb-top">
        <strong>${escapeHtml(mode.name)} · ${escapeHtml(track.shortName)}</strong>
        <span class="cc-rmb-tag">${escapeHtml(mode.lapsLabel)} · ${escapeHtml(opponentsText)}</span>
      </div>
      <div class="cc-rmb-rules">${escapeHtml(mode.rules)}</div>
      <div class="cc-rmb-meta">
        <span>Rewards: <strong>+${winPayout} Cr</strong> Win / +${basePayout} Finish${mode.championTrophy ? ' · Trophy' : ''}</span>
        <span>${escapeHtml(recordPill)} · ${modeWins} Wins</span>
      </div>
    `;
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

  setSelectedTimeOfDay(
    id: TimeOfDayId,
    solarInfo?: {solarClockLabel: string; sunKelvin: number}
  ): void {
    this.currentTimeOfDayId = id;
    const preset = TIME_OF_DAY_PRESETS[id] ?? TIME_OF_DAY_PRESETS.auto;
    this.currentSolarClockLabel =
      solarInfo?.solarClockLabel ??
      (id === 'auto' ? this.currentSolarClockLabel : preset.clockLabel);
    this.currentSunKelvin =
      solarInfo?.sunKelvin ?? (id === 'auto' ? this.currentSunKelvin : preset.kelvin);

    for (const [k, btn] of this.titleTimeButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (const [k, btn] of this.hudTimeButtons.entries()) {
      const active = k === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    const badgeText =
      id === 'auto'
        ? `${this.currentSolarClockLabel} · ${this.currentSunKelvin}K · Auto`
        : `${this.currentSolarClockLabel} · ${this.currentSunKelvin}K`;
    if (this.titleSolarReadoutEl) {
      this.titleSolarReadoutEl.textContent = badgeText;
    }
    if (this.hudSolarReadoutEl) {
      this.hudSolarReadoutEl.textContent = badgeText;
    }
    this.refreshHudContextPill();
  }

  setBackgroundLocked(locked: boolean): void {
    if (this.bgSyncBtnEl) {
      this.bgSyncBtnEl.hidden = !locked;
    }
    if (this.hudBgSyncBtnEl) {
      this.hudBgSyncBtnEl.hidden = !locked;
    }
  }

  setShowroomView(preset: ShowroomCameraPreset): void {
    for (const [k, btn] of this.showroomViewButtons.entries()) {
      const active = k === preset;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  setShowroomSpin(enabled: boolean): void {
    if (!this.showroomSpinBtn) return;
    this.showroomSpinBtn.classList.toggle('is-active', enabled);
    this.showroomSpinBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  setShowroomBeams(enabled: boolean): void {
    if (!this.showroomBeamsBtn) return;
    this.showroomBeamsBtn.classList.toggle('is-active', enabled);
    this.showroomBeamsBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    this.showroomBeamsBtn.textContent = enabled ? 'Beams: High' : 'Beams: DRL';
  }

  setShowroomZoom(zoomFactor: number): void {
    if (!this.showroomZoomResetBtn) return;
    const displayMul = zoomFactor > 0 ? 1 / zoomFactor : 1;
    const isDefault = Math.abs(zoomFactor - 1.0) <= 0.03;
    this.showroomZoomResetBtn.textContent = isDefault
      ? '1.0×'
      : `${displayMul.toFixed(1)}×`;
    this.showroomZoomResetBtn.classList.toggle('is-active', !isDefault);
  }

  setShowroomPanels(state: ShowroomOpenPanelsState): void {
    for (const [panel, btn] of this.showroomPanelButtons.entries()) {
      const open = Boolean(state[panel]);
      btn.classList.toggle('is-active', open);
      btn.setAttribute('aria-pressed', open ? 'true' : 'false');
    }
  }

  setShowroomEnginePreviewActive(active: boolean): void {
    if (!this.showroomRevBtn) return;
    this.showroomRevBtn.classList.toggle('is-active', active);
    this.showroomRevBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    this.showroomRevBtn.textContent = active ? 'Revving...' : 'Rev Engine';
  }

  setMinimalHud(minimal: boolean): void {
    this.hudMinimalFocus = minimal;
    if (this.hudEl) {
      this.hudEl.dataset.focus = minimal ? 'minimal' : 'full';
    }
    if (minimal) {
      this.setWorldDrawerOpen(false);
      this.controlsDockOpen = false;
      if (this.hudBottomDockEl) {
        this.hudBottomDockEl.hidden = true;
      }
      if (this.hudEl) {
        this.hudEl.dataset.controlsOpen = '0';
      }
      if (this.hudControlsToggleBtn) {
        this.hudControlsToggleBtn.classList.remove('is-active');
        this.hudControlsToggleBtn.setAttribute('aria-expanded', 'false');
      }
    }
    if (this.hudFocusBtn) {
      this.hudFocusBtn.classList.toggle('is-active', minimal);
      if (this.hudFocusLabelEl) {
        this.hudFocusLabelEl.textContent = minimal ? 'Full HUD' : 'Clean HUD';
      }
      this.hudFocusBtn.setAttribute('aria-pressed', minimal ? 'true' : 'false');
    }
    if (this.hudDrawerCleanHudBtn) {
      this.hudDrawerCleanHudBtn.classList.toggle('is-active', minimal);
      this.hudDrawerCleanHudBtn.setAttribute('aria-pressed', minimal ? 'true' : 'false');
      this.hudDrawerCleanHudBtn.textContent = minimal ? 'Full HUD' : 'Clean HUD';
    }
    if (this.pauseFocusBtn) {
      this.pauseFocusBtn.classList.toggle('is-active', minimal);
      this.pauseFocusBtn.setAttribute('aria-pressed', minimal ? 'true' : 'false');
      this.pauseFocusBtn.textContent = minimal
        ? 'HUD Layout: Clean HUD (Switch to Full)'
        : 'HUD Layout: Full (Switch to Clean HUD)';
    }
  }

  setMapVisible(visible: boolean, fromUser = false): void {
    if (fromUser) {
      this.mapVisibleUserOverride = visible;
    }
    this.mapVisible = visible;
    if (this.hudEl) {
      this.hudEl.dataset.mapOpen = visible ? '1' : '0';
    }
    if (this.hudMapToggleBtn) {
      this.hudMapToggleBtn.classList.toggle('is-active', visible);
      this.hudMapToggleBtn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    }
    if (visible && this.lastTrackMapSnapshot) {
      this.updateTrackMapOverlay(this.lastTrackMapSnapshot);
    }
  }

  setPerfMonitorOpen(open: boolean): void {
    this.perfMonitorOpen = open;
    if (this.hudEl) {
      this.hudEl.dataset.perfOpen = open ? '1' : '0';
    }
    if (this.hudPerfMonitorEl) {
      this.hudPerfMonitorEl.hidden = !open;
    }
    if (this.hudPerfToggleBtn) {
      this.hudPerfToggleBtn.classList.toggle('is-active', open);
      this.hudPerfToggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
    }
  }

  updatePerformanceMonitor(snap: PerformanceMonitorSnapshot): void {
    if (!this.hudPerfMonitorEl) return;
    const fpsText = snap.fps > 0 ? `${Math.round(snap.fps)} FPS` : '--';
    const frameText =
      snap.avgFrameMs > 0
        ? `${snap.avgFrameMs.toFixed(1)} ms · ${snap.drawCalls} DC`
        : `${snap.drawCalls} DC`;
    this.setTextCached('perfFps', this.hudPerfFpsEl, fpsText);
    this.setDatasetCached('perfFps', this.hudPerfFpsEl, 'tone', snap.fpsTone);
    this.setTextCached('perfFrameMs', this.hudPerfFrameMsEl, frameText);
    this.setTextCached('perfMem', this.hudPerfMemoryEl, snap.memoryLabel);
    this.setTextCached('perfLoad', this.hudPerfLoadEl, snap.loadTimeLabel);
    this.setTextCached('perfQuality', this.hudPerfQualityEl, snap.graphicsLabel);
    this.setTextCached('perfReductions', this.hudPerfReductionsEl, snap.reductionSummary);
    this.setDatasetCached(
      'perfReductions',
      this.hudPerfReductionsEl,
      'reduced',
      snap.criticalMode ? 'critical' : snap.reducedSubsystems.length > 0 ? '1' : '0'
    );
  }

  setCabinGlance(active: boolean, car: CarPreset = DEFAULT_CAR): void {
    this.cabinGlanceActive = active;
    const hasLounge = getCarInteriorSpec(car).hasRearLounge;
    const label = active
      ? '[B] Forward'
      : hasLounge
        ? '[B] Rear Lounge'
        : '[B] Rear Cabin';
    if (this.hudCabinGlanceBtn) {
      this.hudCabinGlanceBtn.textContent = label;
      this.hudCabinGlanceBtn.classList.toggle('is-active', active);
      this.hudCabinGlanceBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (this.hudDrawerCabinGlanceBtn) {
      this.hudDrawerCabinGlanceBtn.textContent = active
        ? 'Forward View'
        : hasLounge
          ? 'Rear Lounge'
          : 'Rear Cabin';
      this.hudDrawerCabinGlanceBtn.classList.toggle('is-active', active);
      this.hudDrawerCabinGlanceBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  setTouchCockpitMode(enabled: boolean, fromUser = false): void {
    if (fromUser) {
      this.touchModeUserOverride = enabled;
    }
    this.touchCockpitMode = enabled;
    if (enabled && this.controlsDockOpen) {
      this.controlsDockOpen = false;
      if (this.hudBottomDockEl) {
        this.hudBottomDockEl.hidden = true;
      }
      if (this.hudEl) {
        this.hudEl.dataset.controlsOpen = '0';
      }
      this.hudControlsToggleBtn?.classList.remove('is-active');
      this.hudControlsToggleBtn?.setAttribute('aria-expanded', 'false');
    }
    if (this.hudEl) {
      this.hudEl.dataset.touchCockpit = enabled ? '1' : '0';
    }
    if (this.hudTouchToggleBtn) {
      this.hudTouchToggleBtn.classList.toggle('is-active', enabled);
      this.hudTouchToggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
    if (this.hudDrawerTouchBtn) {
      this.hudDrawerTouchBtn.classList.toggle('is-active', enabled);
      this.hudDrawerTouchBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      this.hudDrawerTouchBtn.textContent = enabled ? 'Touch: ON' : 'Touch: OFF';
    }
    if (this.pauseTouchBtn) {
      this.pauseTouchBtn.classList.toggle('is-active', enabled);
      this.pauseTouchBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      this.pauseTouchBtn.textContent = enabled
        ? 'Touch Cockpit: On'
        : 'Touch Cockpit: Off';
    }
    this.touchDriverCockpit?.setVisible(enabled);
    if (enabled) {
      this.touchDriverCockpit?.refreshLayout();
    }
  }

  updateViewportLayout(snapshot: DisplayViewportSnapshot): void {
    const canToggleFullscreen = snapshot.fullscreenSupported || snapshot.isTouchDevice;
    if (this.hudFullscreenBtn) {
      this.hudFullscreenBtn.hidden = !canToggleFullscreen;
      this.hudFullscreenBtn.classList.toggle('is-active', snapshot.isFullscreen);
      this.hudFullscreenBtn.setAttribute('aria-pressed', snapshot.isFullscreen ? 'true' : 'false');
    }
    if (this.hudFullscreenLabelEl) {
      this.hudFullscreenLabelEl.textContent = snapshot.isFullscreen ? 'Exit' : 'Full';
    }
    if (this.hudDrawerFullscreenBtn) {
      this.hudDrawerFullscreenBtn.hidden = !canToggleFullscreen;
      this.hudDrawerFullscreenBtn.classList.toggle('is-active', snapshot.isFullscreen);
      this.hudDrawerFullscreenBtn.setAttribute(
        'aria-pressed',
        snapshot.isFullscreen ? 'true' : 'false'
      );
      this.hudDrawerFullscreenBtn.textContent = snapshot.isFullscreen
        ? 'Fullscreen: ON'
        : 'Fullscreen: OFF';
    }
    if (this.pauseFullscreenBtn) {
      this.pauseFullscreenBtn.hidden = !canToggleFullscreen;
      this.pauseFullscreenBtn.classList.toggle('is-active', snapshot.isFullscreen);
      this.pauseFullscreenBtn.setAttribute(
        'aria-pressed',
        snapshot.isFullscreen ? 'true' : 'false'
      );
      this.pauseFullscreenBtn.textContent = snapshot.isFullscreen
        ? 'Fullscreen Landscape: On (Exit)'
        : 'Fullscreen Landscape: Off';
    }

    if (this.touchModeUserOverride === null) {
      const autoTouch = snapshot.isTouchDevice;
      if (autoTouch !== this.touchCockpitMode) {
        this.setTouchCockpitMode(autoTouch, false);
      }
    }

    if (this.mapVisibleUserOverride === null) {
      const autoMap =
        snapshot.layout === 'desktop' ||
        snapshot.layout === 'tablet-landscape' ||
        (snapshot.layout === 'phone-landscape' && snapshot.width >= 760);
      if (autoMap !== this.mapVisible) {
        this.setMapVisible(autoMap, false);
      }
    }

    this.touchDriverCockpit?.refreshLayout();
    this.dockHGateShifter?.refreshLayout();
  }

  setRaceFinishedLock(locked: boolean): void {
    if (!this.hudEl) return;
    this.setDatasetCached('raceFin', this.hudEl, 'raceFinished', locked ? '1' : '0');
    if (locked) {
      this.celebrationDismissed = false;
      this.touchDriverCockpit?.reset();
      this.dockHGateShifter?.reset(0);
      this.controlsDockOpen = false;
      if (this.hudBottomDockEl) {
        this.hudBottomDockEl.hidden = true;
      }
      this.hudEl.dataset.controlsOpen = '0';
      this.hudControlsToggleBtn?.classList.remove('is-active');
      this.hudControlsToggleBtn?.setAttribute('aria-expanded', 'false');
    }
  }

  resetHudControls(): void {
    this.setRaceFinishedLock(false);
    this.clutchHoldActive = false;
    this.instantClutchDepressed = null;
    if (this.hudClutchSlider) {
      this.hudClutchSlider.value = '0';
    }
    if (this.hudHoldClutchBtn) {
      this.hudHoldClutchBtn.classList.remove('is-active');
      this.hudHoldClutchBtn.textContent = 'Hold Clutch';
    }
    this.dockHGateShifter?.reset(0);
    this.touchDriverCockpit?.reset();
    resetGearIndicatorAlertTracker(this.gearAlertTracker);
    if (this.hudGearEl) {
      this.hudGearEl.dataset.gearAlert = 'none';
      this.hudGearEl.dataset.gearTone = 'none';
      delete this.hudGearEl.dataset.shakePulse;
      delete this.hudGearEl.dataset.engagePulse;
    }
    if (this.lapTimerCardEl) {
      this.lapTimerCardEl.hidden = this.currentScenarioId !== 'race';
      this.lapTimerLapEl.textContent = 'Lap 1 / 3';
      this.lapTimerStatusEl.textContent = 'GRID';
      this.lapTimerStatusEl.dataset.tone = 'ready';
      this.lapTimerCurrentEl.textContent = '0:00.0';
      this.lapTimerPreviousEl.textContent = '--:--.-';
      this.lapTimerPreviousEl.dataset.isBest = '0';
      this.lapTimerBestEl.textContent = '--:--.-';
      this.lapTimerDeltaEl.hidden = true;
      this.lapTimerDeltaEl.textContent = '';
      this.lapTimerDeltaEl.dataset.tone = 'none';
      this.lapTimerDeltaEl.dataset.best = '0';
    }
    this.celebrationDismissed = false;
    this.renderedCelebrationKey = null;
    if (this.raceCelebrationEl) {
      this.raceCelebrationEl.hidden = true;
    }
    this.setCabinGlance(
      false,
      CAR_PRESETS[this.hudCarSelectEl?.value as CarId] ?? DEFAULT_CAR
    );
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

  setHapticsIntensity(pct: number): void {
    const clamped = clampHapticIntensityPercent(pct);
    this.currentHapticsIntensityPct = clamped;
    const label = formatHapticIntensityLabel(clamped);
    const badge = formatHapticHudBadge(clamped);
    if (this.hudHapticsSlider) {
      this.hudHapticsSlider.value = String(clamped);
      this.hudHapticsSlider.style.setProperty('--slider-pct', `${clamped}%`);
    }
    if (this.hudHapticsValEl) {
      this.hudHapticsValEl.textContent = label;
      this.hudHapticsValEl.dataset.muted = clamped === 0 ? '1' : '0';
    }
    if (this.titleHapticsSlider) {
      this.titleHapticsSlider.value = String(clamped);
      this.titleHapticsSlider.style.setProperty('--slider-pct', `${clamped}%`);
    }
    if (this.titleHapticsValEl) {
      this.titleHapticsValEl.textContent = label;
      this.titleHapticsValEl.dataset.muted = clamped === 0 ? '1' : '0';
    }
    if (this.hudHapticsPillEl) {
      this.hudHapticsPillEl.textContent = badge;
      this.hudHapticsPillEl.dataset.muted = clamped === 0 ? '1' : '0';
    }
  }

  private emitDrivingSettings(patch: Partial<DrivingSettings>): void {
    const next = clampDrivingSettings({
      ...this.currentDrivingSettings,
      ...patch,
    });
    this.setDrivingSettings(next);
    this.actions.onDrivingSettingsChange(next);
  }

  setDrivingSettings(settings: DrivingSettings): void {
    const clamped = clampDrivingSettings(settings);
    this.currentDrivingSettings = clamped;

    const sensLabel = `${Math.round(clamped.steeringSensitivity * 100)}%`;
    const gripLabel = `${Math.round(clamped.tireGripMultiplier * 100)}%`;
    const driftLabel = `${Math.round(clamped.driftStrength * 100)}%`;
    const sensStr = clamped.steeringSensitivity.toFixed(2);
    const gripStr = clamped.tireGripMultiplier.toFixed(2);
    const driftStr = clamped.driftStrength.toFixed(2);

    if (this.titleSteerSensSlider && document.activeElement !== this.titleSteerSensSlider) {
      this.titleSteerSensSlider.value = sensStr;
    }
    if (this.titleSteerSensValEl) this.titleSteerSensValEl.textContent = sensLabel;
    if (this.titleGripSlider && document.activeElement !== this.titleGripSlider) {
      this.titleGripSlider.value = gripStr;
    }
    if (this.titleGripValEl) this.titleGripValEl.textContent = gripLabel;
    if (this.titleDriftSlider && document.activeElement !== this.titleDriftSlider) {
      this.titleDriftSlider.value = driftStr;
    }
    if (this.titleDriftValEl) this.titleDriftValEl.textContent = driftLabel;

    if (this.hudSteerSensSlider && document.activeElement !== this.hudSteerSensSlider) {
      this.hudSteerSensSlider.value = sensStr;
    }
    if (this.hudSteerSensValEl) this.hudSteerSensValEl.textContent = sensLabel;
    if (this.hudGripSlider && document.activeElement !== this.hudGripSlider) {
      this.hudGripSlider.value = gripStr;
    }
    if (this.hudGripValEl) this.hudGripValEl.textContent = gripLabel;
    if (this.hudDriftSlider && document.activeElement !== this.hudDriftSlider) {
      this.hudDriftSlider.value = driftStr;
    }
    if (this.hudDriftValEl) this.hudDriftValEl.textContent = driftLabel;

    this.titleGfxButtons.forEach((btn, q) => {
      const active = q === clamped.graphicsQuality;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    this.hudGfxButtons.forEach((btn, q) => {
      const active = q === clamped.graphicsQuality;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (this.titleAdaptiveGfxBtn) {
      this.titleAdaptiveGfxBtn.classList.toggle('is-active', clamped.adaptiveGraphics);
      this.titleAdaptiveGfxBtn.setAttribute(
        'aria-pressed',
        clamped.adaptiveGraphics ? 'true' : 'false'
      );
    }
    if (this.hudAdaptiveGfxBtn) {
      this.hudAdaptiveGfxBtn.classList.toggle('is-active', clamped.adaptiveGraphics);
      this.hudAdaptiveGfxBtn.setAttribute(
        'aria-pressed',
        clamped.adaptiveGraphics ? 'true' : 'false'
      );
    }

    const syncTogglePair = (
      aBtn: HTMLButtonElement | undefined,
      bBtn: HTMLButtonElement | undefined,
      bActive: boolean
    ) => {
      if (aBtn) {
        aBtn.classList.toggle('is-active', !bActive);
        aBtn.setAttribute('aria-pressed', !bActive ? 'true' : 'false');
      }
      if (bBtn) {
        bBtn.classList.toggle('is-active', bActive);
        bBtn.setAttribute('aria-pressed', bActive ? 'true' : 'false');
      }
    };

    syncTogglePair(this.titleClutchManualBtn, this.titleClutchAssistBtn, clamped.clutchAssist);
    syncTogglePair(this.hudClutchManualBtn, this.hudClutchAssistBtn, clamped.clutchAssist);
    syncTogglePair(
      this.titleHandRightBtn,
      this.titleHandLeftBtn,
      clamped.touchHandedness === 'left'
    );
    syncTogglePair(
      this.hudHandRightBtn,
      this.hudHandLeftBtn,
      clamped.touchHandedness === 'left'
    );
    syncTogglePair(
      this.titleShifterGateBtn,
      this.titleShifterSwipeBtn,
      clamped.touchShifterMode === 'swipe'
    );
    syncTogglePair(
      this.hudShifterGateBtn,
      this.hudShifterSwipeBtn,
      clamped.touchShifterMode === 'swipe'
    );
    syncTogglePair(
      this.titleSteerWheelBtn,
      this.titleSteerButtonsBtn,
      clamped.touchSteeringMode === 'buttons'
    );
    syncTogglePair(
      this.hudSteerWheelBtn,
      this.hudSteerButtonsBtn,
      clamped.touchSteeringMode === 'buttons'
    );

    if (this.pauseClutchBtn) {
      this.pauseClutchBtn.classList.toggle('is-active', clamped.clutchAssist);
      this.pauseClutchBtn.setAttribute('aria-pressed', clamped.clutchAssist ? 'true' : 'false');
      this.pauseClutchBtn.textContent = clamped.clutchAssist
        ? 'Clutch Mode: Auto Assist'
        : 'Clutch Mode: Manual (Full Pedal)';
    }
    if (this.pauseHandBtn) {
      const isLeft = clamped.touchHandedness === 'left';
      this.pauseHandBtn.classList.toggle('is-active', isLeft);
      this.pauseHandBtn.setAttribute('aria-pressed', isLeft ? 'true' : 'false');
      this.pauseHandBtn.textContent = isLeft
        ? 'Touch Layout: Left-Handed'
        : 'Touch Layout: Right-Handed';
    }
    if (this.pauseShifterBtn) {
      const isSwipe = clamped.touchShifterMode === 'swipe';
      this.pauseShifterBtn.classList.toggle('is-active', isSwipe);
      this.pauseShifterBtn.setAttribute('aria-pressed', isSwipe ? 'true' : 'false');
      this.pauseShifterBtn.textContent = isSwipe
        ? 'H-Gate Style: Omni-Swipe (All Directions)'
        : 'H-Gate Style: Direct Drag + Flick';
    }
    if (this.pauseSteerBtn) {
      const isButtons = clamped.touchSteeringMode === 'buttons';
      this.pauseSteerBtn.classList.toggle('is-active', isButtons);
      this.pauseSteerBtn.setAttribute('aria-pressed', isButtons ? 'true' : 'false');
      this.pauseSteerBtn.textContent = isButtons
        ? 'Touch Steering: Left/Right Pads'
        : 'Touch Steering: Virtual Wheel';
    }

    if (this.dockHGateShifter) {
      this.dockHGateShifter.setClutchAssist(clamped.clutchAssist);
      this.dockHGateShifter.setInteractionMode(
        clamped.touchShifterMode === 'swipe' ? 'swipe' : 'drag',
        false
      );
    }

    if (this.touchDriverCockpit) {
      this.touchDriverCockpit.setSteeringSensitivity(clamped.steeringSensitivity);
      this.touchDriverCockpit.setHandedness(clamped.touchHandedness);
      this.touchDriverCockpit.setClutchAssist(clamped.clutchAssist);
      this.touchDriverCockpit.setShifterMode(clamped.touchShifterMode, false);
      this.touchDriverCockpit.setSteeringMode(clamped.touchSteeringMode);
    }
  }

  private setTextCached(key: string, el: HTMLElement | undefined | null, val: string): void {
    if (!el) return;
    if (this.hudDomCache.get(key) === val) return;
    this.hudDomCache.set(key, val);
    el.textContent = val;
  }

  private setDatasetCached(
    key: string,
    el: HTMLElement | undefined | null,
    attr: string,
    val: string
  ): void {
    if (!el) return;
    const cacheKey = `${key}:d:${attr}`;
    if (this.hudDomCache.get(cacheKey) === val) return;
    this.hudDomCache.set(cacheKey, val);
    el.dataset[attr] = val;
  }

  private setAttrCached(
    el: Element | undefined | null,
    attr: string,
    val: string | null
  ): void {
    if (!el) return;
    let map = this.hudElemPropCache.get(el);
    if (!map) {
      map = {};
      this.hudElemPropCache.set(el, map);
    }
    const cacheKey = `a:${attr}`;
    const serialized = val ?? '__REMOVE__';
    if (map[cacheKey] === serialized) return;
    map[cacheKey] = serialized;
    if (val === null) {
      el.removeAttribute(attr);
    } else {
      el.setAttribute(attr, val);
    }
  }

  private setClassCached(
    key: string,
    el: Element | undefined | null,
    cls: string,
    active: boolean
  ): void {
    if (!el) return;
    const cacheKey = `${key}:c:${cls}`;
    const v = active ? '1' : '0';
    if (this.hudDomCache.get(cacheKey) === v) return;
    this.hudDomCache.set(cacheKey, v);
    el.classList.toggle(cls, active);
  }

  private setTransformCached(
    key: string,
    el: HTMLElement | undefined | null,
    transform: string
  ): void {
    if (!el) return;
    const cacheKey = `${key}:tf`;
    if (this.hudDomCache.get(cacheKey) === transform) return;
    this.hudDomCache.set(cacheKey, transform);
    el.style.transform = transform;
  }

  private setScaleXBar(
    key: string,
    el: HTMLElement | undefined | null,
    ratio: number
  ): void {
    this.setTransformCached(key, el, formatScaleXRatio(ratio));
  }

  setMuted(muted: boolean): void {
    if (this.hudMuteLabelEl) {
      this.hudMuteLabelEl.textContent = muted ? 'Audio Off' : 'Audio On';
    }
    this.hudMuteBtn.classList.toggle('is-muted', muted);
    if (this.hudDrawerMuteBtn) {
      this.hudDrawerMuteBtn.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
      this.hudDrawerMuteBtn.classList.toggle('is-active', !muted);
      this.hudDrawerMuteBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
    }
  }

  setMusicEnabled(enabled: boolean): void {
    if (this.titleMusicBtn) {
      this.titleMusicBtn.textContent = enabled ? 'Music: ON' : 'Music: OFF';
      this.titleMusicBtn.classList.toggle('is-active', enabled);
      this.titleMusicBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
    if (this.hudDrawerMusicBtn) {
      this.hudDrawerMusicBtn.textContent = enabled ? 'Music: ON' : 'Music: OFF';
      this.hudDrawerMusicBtn.classList.toggle('is-active', enabled);
      this.hudDrawerMusicBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
    if (this.pauseMusicBtn) {
      this.pauseMusicBtn.textContent = `Background Music: ${enabled ? 'On' : 'Off'}`;
      this.pauseMusicBtn.classList.toggle('is-active', enabled);
      this.pauseMusicBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
  }

  syncVehicleTechControls(
    state: DrivetrainState,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const tech = getVehicleTechProfile(car.id);
    const modeLabel = DRIVE_MODE_PRESETS[state.driveMode].shortLabel;
    this.setTextCached('techDriveMode', this.hudDriveModeBtn, `[M] ${modeLabel}`);
    this.setDatasetCached('techDriveMode', this.hudDriveModeBtn, 'mode', state.driveMode);
    this.setTextCached('drawerDriveMode', this.hudDrawerDriveModeBtn, `Mode: ${modeLabel}`);

    const tcsText = state.tcsEnabled ? '[T] TCS ON' : '[T] TCS OFF';
    this.setTextCached('techTcs', this.hudTcsBtn, tcsText);
    this.setClassCached('techTcs', this.hudTcsBtn, 'is-active', state.tcsEnabled);
    this.setClassCached('techTcs', this.hudTcsBtn, 'is-intervening', state.tcsIntervening);
    this.setAttrCached(this.hudTcsBtn, 'aria-pressed', state.tcsEnabled ? 'true' : 'false');
    this.setTextCached('drawerTcs', this.hudDrawerTcsBtn, state.tcsEnabled ? 'TCS: ON' : 'TCS: OFF');
    this.setClassCached('drawerTcs', this.hudDrawerTcsBtn, 'is-active', state.tcsEnabled);
    this.setAttrCached(this.hudDrawerTcsBtn, 'aria-pressed', state.tcsEnabled ? 'true' : 'false');

    const revText = state.autoRevMatchEnabled ? '[G] REV ON' : '[G] REV OFF';
    this.setTextCached('techRev', this.hudRevMatchBtn, revText);
    this.setClassCached('techRev', this.hudRevMatchBtn, 'is-active', state.autoRevMatchEnabled);
    this.setClassCached('techRev', this.hudRevMatchBtn, 'is-blipping', state.revMatchBlipActive);
    this.setAttrCached(
      this.hudRevMatchBtn,
      'aria-pressed',
      state.autoRevMatchEnabled ? 'true' : 'false'
    );
    this.setTextCached(
      'drawerRev',
      this.hudDrawerRevMatchBtn,
      state.autoRevMatchEnabled ? 'Rev-Match: ON' : 'Rev-Match: OFF'
    );
    this.setClassCached(
      'drawerRev',
      this.hudDrawerRevMatchBtn,
      'is-active',
      state.autoRevMatchEnabled
    );
    this.setAttrCached(
      this.hudDrawerRevMatchBtn,
      'aria-pressed',
      state.autoRevMatchEnabled ? 'true' : 'false'
    );

    if (this.hudTechPowerLabelEl && this.hudTechPowerValEl) {
      let powerLbl = 'CHASSIS';
      let powerVal = tech.rearWheelSteerDeg > 0 ? `${tech.layout}·RWS` : `${tech.layout} NA`;
      if (tech.hybridPeakKw > 0 && tech.maxBoostBar > 0) {
        powerLbl = 'TT+HYB';
        powerVal = `+${state.boostBar.toFixed(1)}b · ${Math.round(state.batterySocPct)}%`;
      } else if (tech.maxBoostBar > 0) {
        powerLbl = 'BOOST';
        powerVal = `+${state.boostBar.toFixed(2)} b`;
      } else if (tech.hybridPeakKw > 0) {
        powerLbl = state.hybridPowerKw < -2 ? 'REGEN' : 'e-MOTOR';
        powerVal =
          state.hybridPowerKw < -2
            ? `${Math.round(Math.abs(state.hybridPowerKw))}kW · ${Math.round(state.batterySocPct)}%`
            : `+${Math.round(state.hybridPowerKw)}kW · ${Math.round(state.batterySocPct)}%`;
      }
      this.setTextCached('techPowerLbl', this.hudTechPowerLabelEl, powerLbl);
      this.setTextCached('techPowerVal', this.hudTechPowerValEl, powerVal);
    }

    if (this.hudTechAeroValEl) {
      const dfText =
        state.downforceKg >= 20 ? ` ${Math.round(state.downforceKg)}kg` : '';
      const shortAero =
        state.activeAeroMode === 'AIRBRAKE'
          ? 'AIRBRK'
          : state.activeAeroMode === 'GROUND_FAN'
            ? `FAN${dfText}`
            : state.activeAeroMode === 'DRS'
              ? 'DRS OPEN'
              : state.activeAeroMode === 'ACTIVE'
                ? `ACTV${dfText}`
                : 'STOWED';
      this.setTextCached('techAeroVal', this.hudTechAeroValEl, shortAero);
      this.setDatasetCached('techAero', this.hudTechAeroValEl, 'mode', state.activeAeroMode);
    }

    const presetId = state.handlingPreset ?? 'baseline';
    const preset = HANDLING_PRESETS[presetId];
    this.setTextCached('techHandling', this.hudHandlingBtn, `[K] ${preset.shortLabel}`);
    this.setDatasetCached('techHandling', this.hudHandlingBtn, 'preset', presetId);
    this.setTextCached('drawerHandling', this.hudDrawerHandlingBtn, `Setup: ${preset.shortLabel}`);

    if (this.hudTechBrakeValEl) {
      this.setTextCached('techBrakeVal', this.hudTechBrakeValEl, `${Math.round(state.brakeTempC)}°C`);
      const hotTone =
        state.brakeTempC > tech.brakeFadeTempC
          ? 'fade'
          : state.brakeTempC > 550
            ? 'warm'
            : 'cool';
      this.setDatasetCached('techBrake', this.hudTechBrakeValEl, 'hot', hotTone);
    }

    if (this.hudTechGForceValEl) {
      const latG = state.latG ?? 0;
      const longG = state.longG ?? 0;
      this.setTextCached(
        'techGForce',
        this.hudTechGForceValEl,
        `${Math.abs(latG).toFixed(1)}L ${longG >= 0 ? '+' : ''}${longG.toFixed(1)}G`
      );
    }

    if (this.hudTechSlipValEl) {
      const driftDeg = Math.round(Math.abs(state.driftAngleDeg ?? 0));
      const slipDeg = Math.round(state.slipAngleDeg ?? 0);
      const isDrifting = Boolean(state.isDrifting);
      const slipText = isDrifting
        ? `${driftDeg}° DRIFT`
        : slipDeg >= 4
          ? `${slipDeg}° SLIP`
          : '0° GRIP';
      const slipTone = isDrifting ? 'drift' : slipDeg >= 6 ? 'slip' : 'grip';
      this.setTextCached('techSlip', this.hudTechSlipValEl, slipText);
      this.setDatasetCached('techSlip', this.hudTechSlipValEl, 'drift', slipTone);
    }

    if (this.hudTechSurfaceValEl) {
      const surface = state.surfaceType ?? 'asphalt';
      const labels: Record<string, string> = {
        asphalt: 'ASPHALT',
        wet: 'WET',
        snow: 'SNOW',
        fog_damp: 'DAMP',
        kerb: 'KERB',
        shoulder: 'GRAVEL',
      };
      this.setTextCached('techSurface', this.hudTechSurfaceValEl, labels[surface] ?? 'ASPHALT');
      this.setDatasetCached('techSurface', this.hudTechSurfaceValEl, 'surface', surface);
    }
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
    // Always keep shifter context fresh and resolve clutch-triggered pending shifts immediately (zero 40ms wait)
    const ctx = this.latestShifterContext;
    ctx.clutchDepressed = inputs.clutchDepressed;
    ctx.engineRunning = state.engineRunning;
    ctx.rpm = state.rpm;
    ctx.speedMs = state.speedMs;
    ctx.car = car;
    ctx.nowMs = now;

    const shifterClutchReady =
      inputs.clutchDepressed >= 0.58 || this.currentDrivingSettings.clutchAssist;
    if (this.controlsDockOpen) {
      this.dockHGateShifter.retryPendingShiftInstant(state.gear, shifterClutchReady);
    }
    this.touchDriverCockpit.syncInstant(state, inputs);

    const gearAlert = evaluateGearIndicatorAlert(
      state,
      car,
      this.gearAlertTracker,
      now
    );
    const engagePulse = evaluateGearEngagementPulse(
      state.gear,
      this.gearAlertTracker,
      now
    );
    if (gearAlert.shouldTriggerPulse) {
      this.hudGearEl.dataset.gearAlert = gearAlert.alertKind;
      this.hudGearEl.dataset.gearTone = gearAlert.tone;
      this.hudGearEl.dataset.shakePulse =
        this.gearAlertTracker.pulseSeq % 2 === 0 ? 'a' : 'b';
    }
    if (engagePulse.shouldTrigger && engagePulse.variant) {
      this.hudGearEl.textContent = GEAR_LABELS[state.gear];
      this.hudGearEl.dataset.engagePulse = engagePulse.variant;
    }

    if (now - this.lastHudUpdateMs < 40) return; // ~25Hz crisp telemetry DOM update
    this.lastHudUpdateMs = now;

    this.setTextCached('speed', this.hudSpeedEl, String(Math.round(state.speedKmh)));
    this.setTextCached('gear', this.hudGearEl, GEAR_LABELS[state.gear]);
    this.setDatasetCached('gear', this.hudGearEl, 'stalled', state.stalled ? '1' : '0');
    this.setDatasetCached('gear', this.hudGearEl, 'gearAlert', gearAlert.alertKind);
    this.setDatasetCached('gear', this.hudGearEl, 'gearTone', gearAlert.tone);
    if (!this.gearAlertTracker.pulseKind) {
      if (this.hudGearEl.dataset.shakePulse !== undefined) {
        delete this.hudGearEl.dataset.shakePulse;
      }
    }
    if (engagePulse.active && engagePulse.variant) {
      this.setDatasetCached('gear', this.hudGearEl, 'engagePulse', engagePulse.variant);
    } else if (this.hudGearEl.dataset.engagePulse !== undefined) {
      this.hudDomCache.delete('gear:d:engagePulse');
      delete this.hudGearEl.dataset.engagePulse;
    }
    const shiftArrowStr =
      state.shiftSuggestion === 'up'
        ? `▲${GEAR_LABELS[state.recommendedGear]}`
        : state.shiftSuggestion === 'down'
          ? `▼${GEAR_LABELS[state.recommendedGear]}`
          : '';
    this.setTextCached('shiftArrow', this.hudShiftArrowEl, shiftArrowStr);

    this.setTextCached('rpm', this.hudRpmEl, String(Math.round(state.rpm)));
    if (this.lastRpmBandCarId !== car.id) {
      this.lastRpmBandCarId = car.id;
      const ecoLeft = (car.optimalRpmLow / car.maxRpm) * 100;
      const ecoWidth = ((car.optimalRpmHigh - car.optimalRpmLow) / car.maxRpm) * 100;
      const redLeft = ((car.redlineRpm - 300) / car.maxRpm) * 100;
      this.hudRpmEcoBandEl.style.left = `${ecoLeft.toFixed(1)}%`;
      this.hudRpmEcoBandEl.style.width = `${ecoWidth.toFixed(1)}%`;
      this.hudRpmRedBandEl.style.left = `${redLeft.toFixed(1)}%`;
      this.hudRpmRedBandEl.style.width = `${(100 - redLeft).toFixed(1)}%`;
    }
    const rpmRatio = Math.max(0, Math.min(1, state.rpm / Math.max(1000, car.maxRpm)));
    this.setScaleXBar('rpmFill', this.hudRpmFillEl, rpmRatio);
    const rpmZone =
      state.rpm > car.redlineRpm - 300
        ? 'red'
        : state.rpm >= car.optimalRpmLow && state.rpm <= car.optimalRpmHigh
          ? 'eco'
          : 'norm';
    this.setDatasetCached('rpmFill', this.hudRpmFillEl, 'zone', rpmZone);

    this.setTextCached('fuel', this.hudFuelEl, `${state.fuelRateL100Km.toFixed(1)} L/100`);
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    this.setTextCached('grade', this.hudGradeEl, `${gradePct}% grade`);

    const tireSummary = classifyTireCondition(state.tireConditionPct);
    this.setDatasetCached('tireRow', this.hudTireRowEl, 'tone', tireSummary.tone);
    this.setTextCached('tireStatus', this.hudTireStatusEl, tireSummary.statusLabel);
    this.setTextCached('tirePct', this.hudTirePctEl, `${tireSummary.pctRounded}%`);
    this.setScaleXBar('tireFill', this.hudTireFillEl, tireSummary.pct / 100);
    this.setAttrCached(this.hudTireTrackEl, 'aria-valuenow', String(tireSummary.pctRounded));

    const tireTempSummary = classifyTireTemperature(state.tireTempC);
    this.setDatasetCached('tireTempCell', this.hudTireTempCellEl, 'tone', tireTempSummary.tone);
    this.setTextCached('tireTempStatus', this.hudTireTempStatusEl, tireTempSummary.statusLabel);
    this.setTextCached('tireTempVal', this.hudTireTempValEl, `${tireTempSummary.tempRounded}°C`);
    this.setScaleXBar('tireTempFill', this.hudTireTempFillEl, tireTempSummary.barPct / 100);
    this.setAttrCached(
      this.hudTireTempTrackEl,
      'aria-valuenow',
      String(tireTempSummary.tempRounded)
    );

    this.setTextCached('dist', this.hudDistEl, `${(state.distanceM / 1000).toFixed(2)} km`);
    this.setTextCached('score', this.hudScoreEl, String(liveOverallScore));
    this.syncVehicleTechControls(state, car);

    let assistText = state.engineRunning ? 'ACTIVE' : 'STANDBY';
    let assistTone = 'idle';
    if (state.absActive) {
      assistText = 'ABS';
      assistTone = 'warn';
    } else if (state.isDrifting) {
      assistText = `DRIFT ${Math.round(Math.abs(state.driftAngleDeg ?? 0))}°`;
      assistTone = 'warn';
    } else if (state.revMatchBlipActive) {
      assistText = 'REV BLIP';
      assistTone = 'good';
    } else if (state.tcsIntervening) {
      assistText = 'TCS CUT';
      assistTone = 'warn';
    } else if (state.tractionSlip) {
      assistText = 'TRACTION SLIP';
      assistTone = 'warn';
    } else if (state.inBiteZone) {
      assistText = 'BITE ZONE';
      assistTone = 'good';
    }
    this.setTextCached('assistStatus', this.hudAssistEl, assistText);
    this.setDatasetCached('assistStatus', this.hudAssistEl, 'tone', assistTone);

    const clutchReady = inputs.clutchDepressed >= 0.65;
    const inGear = state.gear !== 0;
    const releasing = inGear && inputs.clutchDepressed > 0.05 && inputs.clutchDepressed < 0.65;

    const suggestedGear =
      state.engineRunning && state.gear === 0 && state.speedKmh < 3
        ? 1
        : state.shiftSuggestion !== 'ok'
          ? state.recommendedGear
          : null;

    if (this.controlsDockOpen) {
      this.setClassCached('step1Done', this.hudStep1El, 'is-done', clutchReady);
      this.setClassCached(
        'step1Act',
        this.hudStep1El,
        'is-active',
        !clutchReady && (!inGear || state.shiftSuggestion !== 'ok')
      );
      this.setClassCached('step2Act', this.hudStep2El, 'is-active', clutchReady);
      this.setClassCached(
        'step3Act',
        this.hudStep3El,
        'is-active',
        releasing || (inGear && !clutchReady && state.speedKmh < 5)
      );

      if (clutchReady) {
        this.setTextCached('shiftStatus', this.hudShiftStatusEl, '2. Pick Gear');
        this.setDatasetCached('shiftStatus', this.hudShiftStatusEl, 'phase', 'pick');
      } else if (releasing) {
        this.setTextCached('shiftStatus', this.hudShiftStatusEl, '3. Lift Clutch + Gas');
        this.setDatasetCached('shiftStatus', this.hudShiftStatusEl, 'phase', 'release');
      } else if (state.shiftSuggestion !== 'ok') {
        this.setTextCached(
          'shiftStatus',
          this.hudShiftStatusEl,
          `Shift ${state.shiftSuggestion === 'up' ? 'Up' : 'Down'} → ${GEAR_LABELS[state.recommendedGear]}`
        );
        this.setDatasetCached('shiftStatus', this.hudShiftStatusEl, 'phase', 'suggest');
      } else {
        this.setTextCached(
          'shiftStatus',
          this.hudShiftStatusEl,
          `Gear ${GEAR_LABELS[state.gear]} · ${hapticCue === 'IDLE' ? 'Smooth' : hapticCue}`
        );
        this.setDatasetCached('shiftStatus', this.hudShiftStatusEl, 'phase', 'idle');
      }

      this.dockHGateShifter.syncState(0.04, state.gear, suggestedGear, shifterClutchReady);

      if (inputs.clutchDepressed < 0.05 && this.clutchHoldActive) {
        this.clutchHoldActive = false;
      }
      this.setClassCached('holdClutch', this.hudHoldClutchBtn, 'is-active', clutchReady);
      this.setTextCached(
        'holdClutch',
        this.hudHoldClutchBtn,
        clutchReady ? 'Release Clutch' : 'Hold Clutch'
      );

      const cPct = Math.round(inputs.clutchDepressed * 100);
      const bPct = Math.round(inputs.brake * 100);
      const tPct = Math.round(inputs.throttle * 100);

      this.setTransformCached(
        'padClutch',
        this.hudClutchPadEl,
        `translate3d(0, ${(inputs.clutchDepressed * 12).toFixed(1)}px, 0) scaleY(${(1 - inputs.clutchDepressed * 0.22).toFixed(3)})`
      );
      this.setTransformCached(
        'padBrake',
        this.hudBrakePadEl,
        `translate3d(0, ${(inputs.brake * 12).toFixed(1)}px, 0) scaleY(${(1 - inputs.brake * 0.22).toFixed(3)})`
      );
      this.setTransformCached(
        'padThrottle',
        this.hudThrottlePadEl,
        `translate3d(0, ${(inputs.throttle * 12).toFixed(1)}px, 0) scaleY(${(1 - inputs.throttle * 0.22).toFixed(3)})`
      );

      this.setDatasetCached(
        'padClutch',
        this.hudClutchPadEl,
        'active',
        inputs.clutchDepressed >= 0.65
          ? 'full'
          : inputs.clutchDepressed > 0.08
            ? 'half'
            : 'up'
      );
      this.setDatasetCached('padBrake', this.hudBrakePadEl, 'active', inputs.brake > 0.08 ? 'on' : 'off');
      this.setDatasetCached(
        'padThrottle',
        this.hudThrottlePadEl,
        'active',
        inputs.throttle > 0.08 ? 'on' : 'off'
      );

      this.setTextCached('pctClutch', this.hudClutchPctEl, `${cPct}%`);
      this.setTextCached('pctBrake', this.hudBrakePctEl, `${bPct}%`);
      this.setTextCached('pctThrottle', this.hudThrottlePctEl, `${tPct}%`);

      this.setTextCached(
        'clutchState',
        this.hudClutchStateEl,
        cPct >= 65 ? `${cPct}% Pressed` : cPct >= 10 ? `${cPct}% Bite` : '0% Up'
      );
      this.setDatasetCached(
        'clutchState',
        this.hudClutchStateEl,
        'state',
        cPct >= 65 ? 'full' : cPct >= 10 ? 'half' : 'up'
      );

      if (document.activeElement !== this.hudClutchSlider && this.hudDomCache.get('clutchSlider') !== String(cPct)) {
        this.hudDomCache.set('clutchSlider', String(cPct));
        this.hudClutchSlider.value = String(cPct);
      }

      this.setTextCached(
        'dockIgn',
        this.hudIgnitionBtn,
        state.engineRunning ? 'Engine On [I]' : state.stalled ? 'Stalled [I]' : 'Ignition [I]'
      );
      this.setDatasetCached('dockIgn', this.hudIgnitionBtn, 'running', state.engineRunning ? '1' : '0');
      this.setTextCached(
        'dockPark',
        this.hudHandbrakeBtn,
        inputs.handbrake ? 'Park ON [Space]' : 'Park Off [Space]'
      );
      this.setDatasetCached('dockPark', this.hudHandbrakeBtn, 'on', inputs.handbrake ? '1' : '0');

      const blinkOn = Math.floor(now / 360) % 2 === 0;
      this.setClassCached(
        'sigLBlk',
        this.hudSignalLeftBtn,
        'is-signaling',
        inputs.turnSignal === 'left' && blinkOn
      );
      this.setClassCached('sigLAct', this.hudSignalLeftBtn, 'is-active', inputs.turnSignal === 'left');
      this.setClassCached(
        'sigRBlk',
        this.hudSignalRightBtn,
        'is-signaling',
        inputs.turnSignal === 'right' && blinkOn
      );
      this.setClassCached('sigRAct', this.hudSignalRightBtn, 'is-active', inputs.turnSignal === 'right');
    }

    this.touchDriverCockpit.update(0.04, state, inputs, suggestedGear, car);

    // Tutorial banner & Race telemetry banner
    if (scenarioId === 'tutorial') {
      this.tutorialBoxEl.hidden = false;
      this.raceBannerEl.hidden = true;
      if (tutorialCompleted || !tutorialStep) {
        this.setTextCached('tutStep', this.tutorialStepLabelEl, 'Academy Complete');
        this.setTextCached('tutTitle', this.tutorialTitleEl, 'Clutch Bite-Point Mastery Achieved');
        this.setTextCached('tutMetric', this.tutorialMetricEl, '5 / 5 Complete');
        this.setTextCached(
          'tutInst',
          this.tutorialInstructionEl,
          'Continue launching freely, or switch to City, Hills, Highway, or Race Circuit from Settings.'
        );
        this.setTextCached(
          'tutHint',
          this.tutorialHintEl,
          'Select End & Report anytime to review smoothness, shifting, and safety metrics.'
        );
        this.setScaleXBar('tutProg', this.tutorialProgressFillEl, 1);
      } else {
        this.setTextCached('tutStep', this.tutorialStepLabelEl, `Step ${tutorialStep.stepNumber} of 5`);
        this.setTextCached('tutTitle', this.tutorialTitleEl, tutorialStep.title);
        this.setTextCached('tutMetric', this.tutorialMetricEl, tutorialProgressInfo?.detail ?? '');
        this.setTextCached('tutInst', this.tutorialInstructionEl, tutorialStep.instruction);
        this.setTextCached('tutHint', this.tutorialHintEl, tutorialStep.hint);
        const pct = tutorialProgressInfo?.pct ?? (tutorialStep.stepNumber / 5) * 100;
        this.setScaleXBar('tutProg', this.tutorialProgressFillEl, Math.max(0.04, Math.min(1, pct / 100)));
      }
    } else if (scenarioId === 'race' && raceTelemetry) {
      this.tutorialBoxEl.hidden = true;
      this.raceBannerEl.hidden = false;
      this.setTextCached(
        'raceTrack',
        this.raceTrackNameEl,
        `${raceTelemetry.trackName} · ${getRaceModeSpec(raceTelemetry.modeId).shortLabel}`
      );
      const diffSpec = RACE_DIFFICULTY_SPECS[raceTelemetry.difficulty] ?? RACE_DIFFICULTY_SPECS.pro;
      const clsShortMap: Record<RaceOpponentClass, string> = {
        mixed: 'Mixed',
        Hypercar: 'Hypercar',
        Supercar: 'Supercar',
        Luxury: 'Luxury GT',
        JDM: 'JDM',
      };
      const classPillText =
        raceTelemetry.modeId === 'showdown_1v1' || raceTelemetry.modeId === 'tournament'
          ? `Rd ${raceTelemetry.seriesRound}/${raceTelemetry.seriesTotalRounds} · ${diffSpec.label}`
          : raceTelemetry.modeId === 'time_attack'
            ? `Solo · ${diffSpec.label}`
            : `${diffSpec.label} · ${clsShortMap[raceTelemetry.opponentClass]}`;
      this.setTextCached('raceClass', this.raceClassPillEl, classPillText);

      for (let i = 0; i < this.raceLightEls.length; i++) {
        const bulb = this.raceLightEls[i];
        const isLit = raceTelemetry.countdownActive && i < raceTelemetry.lightsLit;
        const isGo = raceTelemetry.goBannerTimerSec > 0;
        this.setClassCached(`raceLightR${i}`, bulb, 'is-red', isLit);
        this.setClassCached(`raceLightG${i}`, bulb, 'is-go', isGo);
      }

      if (raceTelemetry.raceFailed) {
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, 'FAILED');
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'red');
      } else if (raceTelemetry.raceFinished) {
        const finishLabel = raceTelemetry.seriesChampion
          ? 'CHAMPION'
          : raceTelemetry.seriesCanAdvance
            ? 'ADVANCE'
            : `FINISH P${raceTelemetry.position}`;
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, finishLabel);
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'go');
      } else if (raceTelemetry.goBannerTimerSec > 0) {
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, 'LIGHTS OUT — GO!');
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'go');
      } else if (raceTelemetry.countdownActive) {
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, `LIGHTS ${raceTelemetry.lightsLit}/5`);
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'red');
      } else if (raceTelemetry.modeId === 'pursuit_escape') {
        const pin = raceTelemetry.pursuitCapturePct;
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, pin >= 45 ? `PIN ${pin}%` : 'EVADE');
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', pin >= 45 ? 'red' : 'live');
      } else if (raceTelemetry.driftActive) {
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, `DRIFT ${raceTelemetry.driftCombo.toFixed(1)}x`);
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'go');
      } else {
        this.setTextCached('raceCd', this.raceCountdownBadgeEl, 'LIVE');
        this.setDatasetCached('raceCd', this.raceCountdownBadgeEl, 'tone', 'live');
      }

      this.setDatasetCached('raceFail', this.raceBannerEl, 'fail', raceTelemetry.raceFailed ? '1' : '0');

      const posStr =
        raceTelemetry.modeId === 'time_attack'
          ? 'SOLO'
          : `P${raceTelemetry.position}/${raceTelemetry.totalRacers}`;

      let lapOrTimerLbl = 'LAP';
      let lapOrTimerVal = `${raceTelemetry.lap}/${raceTelemetry.totalLaps} · ${formatLapTime(raceTelemetry.lapTimeSec)}`;
      if (
        raceTelemetry.modeId === 'checkpoint_rush' ||
        raceTelemetry.modeId === 'drift_king' ||
        raceTelemetry.modeId === 'pursuit_escape'
      ) {
        lapOrTimerLbl = raceTelemetry.modeId === 'pursuit_escape' ? 'ESCAPE' : 'TIMER';
        lapOrTimerVal = `${(raceTelemetry.timeRemainingSec ?? 0).toFixed(1)}s`;
      } else if (raceTelemetry.modeId === 'sprint' || raceTelemetry.modeId === 'drag') {
        lapOrTimerLbl = 'TIME';
        lapOrTimerVal = formatLapTime(raceTelemetry.totalRaceTimeSec);
      }

      const speedVal = `${Math.round(state.speedKmh)} km/h`;
      const driversVal = `${raceTelemetry.activeRacers}/${raceTelemetry.totalRacers}`;
      const totalDriftPts = raceTelemetry.driftScore + raceTelemetry.driftLivePoints;
      const driftLbl = raceTelemetry.driftActive
        ? `DRIFT ${raceTelemetry.driftCombo.toFixed(1)}x`
        : 'DRIFT';
      const driftVal = String(totalDriftPts);

      const cpLbl =
        raceTelemetry.modeId === 'speed_trap'
          ? 'TRAPS'
          : raceTelemetry.modeId === 'last_car_standing'
            ? 'KO CP'
            : 'CHECKPTS';
      const cpVal =
        raceTelemetry.totalCheckpoints > 0
          ? `${raceTelemetry.checkpointsCleared}/${raceTelemetry.totalCheckpoints}`
          : `S${raceTelemetry.sector ?? 1}/${raceTelemetry.totalSectors ?? 3}`;

      this.setTextCached('raceM0L', this.raceMetricLabelEls[0], 'POS');
      this.setTextCached('raceM0V', this.raceMetricValueEls[0], posStr);
      this.setTextCached('raceM1L', this.raceMetricLabelEls[1], lapOrTimerLbl);
      this.setTextCached('raceM1V', this.raceMetricValueEls[1], lapOrTimerVal);
      this.setTextCached('raceM2L', this.raceMetricLabelEls[2], 'SPEED');
      this.setTextCached('raceM2V', this.raceMetricValueEls[2], speedVal);
      this.setTextCached('raceM3L', this.raceMetricLabelEls[3], 'DRIVERS');
      this.setTextCached('raceM3V', this.raceMetricValueEls[3], driversVal);
      this.setTextCached('raceM4L', this.raceMetricLabelEls[4], driftLbl);
      this.setTextCached('raceM4V', this.raceMetricValueEls[4], driftVal);
      this.setTextCached('raceM5L', this.raceMetricLabelEls[5], cpLbl);
      this.setTextCached('raceM5V', this.raceMetricValueEls[5], cpVal);

      let modeMessageDetail = raceTelemetry.nextCornerAdvisory;
      if (raceTelemetry.modeId === 'pursuit_escape') {
        const nearest =
          raceTelemetry.nearestPursuerDistM !== null
            ? `${Math.round(raceTelemetry.nearestPursuerDistM)}m`
            : 'Clear';
        modeMessageDetail = `Pin ${raceTelemetry.pursuitCapturePct}% · Nearest ${nearest}`;
      } else if (raceTelemetry.modeId === 'speed_trap') {
        const peak = raceTelemetry.peakTrapSpeedKmh
          ? `${Math.round(raceTelemetry.peakTrapSpeedKmh)}`
          : '--';
        const lead = raceTelemetry.leaderTrapSpeedKmh
          ? `${Math.round(raceTelemetry.leaderTrapSpeedKmh)}`
          : '--';
        modeMessageDetail = `Peak ${peak} km/h · Lead ${lead} km/h`;
      } else if (raceTelemetry.modeId === 'drag') {
        const distM = Math.min(raceTelemetry.dragStripLengthM, Math.round(state.distanceM));
        const rt =
          raceTelemetry.dragReactionSec !== null
            ? `${raceTelemetry.dragReactionSec.toFixed(2)}s RT`
            : 'Wait Green';
        modeMessageDetail = `${distM}/${raceTelemetry.dragStripLengthM}m · ${rt} · +${raceTelemetry.dragShiftBonusCount} Shifts`;
      } else if (raceTelemetry.modeId === 'checkpoint_rush') {
        const nextStr =
          raceTelemetry.nextCheckpointDistM !== null
            ? `Next Gate ${raceTelemetry.nextCheckpointDistM}m`
            : 'Final Arch';
        modeMessageDetail = `${nextStr} · ${raceTelemetry.nextCornerAdvisory}`;
      } else if (raceTelemetry.modeId === 'sprint' && raceTelemetry.nextCheckpointDistM !== null) {
        modeMessageDetail = `Finish ${raceTelemetry.nextCheckpointDistM}m · ${raceTelemetry.nextCornerAdvisory}`;
      } else if (raceTelemetry.modeId === 'tournament') {
        modeMessageDetail = `Series ${raceTelemetry.seriesPoints} pts · ${raceTelemetry.nextCornerAdvisory}`;
      } else if (
        (raceTelemetry.modeId === 'time_attack' || raceTelemetry.modeId === 'circuit') &&
        raceTelemetry.bestLapTimeSec !== null
      ) {
        modeMessageDetail = `Best ${formatLapTime(raceTelemetry.bestLapTimeSec)} · ${raceTelemetry.nextCornerAdvisory}`;
      }

      if (raceTelemetry.recentCallout) {
        this.setDatasetCached('raceCallout', this.raceBannerEl, 'callout', '1');
        this.setTextCached('raceCornerN', this.raceCornerNameEl, raceTelemetry.recentCallout);
        this.setTextCached(
          'raceCornerA',
          this.raceCornerAdvEl,
          raceTelemetry.seriesAdvancementRule ?? modeMessageDetail
        );
      } else {
        this.setDatasetCached('raceCallout', this.raceBannerEl, 'callout', '0');
        this.setTextCached('raceCornerN', this.raceCornerNameEl, raceTelemetry.nextCornerName);
        this.setTextCached('raceCornerA', this.raceCornerAdvEl, modeMessageDetail);
      }

      this.setDatasetCached(
        'raceFin',
        this.hudEl,
        'raceFinished',
        raceTelemetry.raceFinished ? '1' : '0'
      );
      if (raceTelemetry.raceFinished && !this.celebrationDismissed) {
        const celKey = `${raceTelemetry.modeId}:${raceTelemetry.trackId}:${raceTelemetry.winnerName ?? ''}:${raceTelemetry.position}:${raceTelemetry.raceFailed ? 'F' : 'W'}:${raceTelemetry.totalRaceTimeSec.toFixed(1)}`;
        if (this.renderedCelebrationKey !== celKey) {
          this.renderedCelebrationKey = celKey;
          const winnerTone = raceTelemetry.raceFailed
            ? 'fail'
            : raceTelemetry.winnerIsPlayer || raceTelemetry.seriesCanAdvance || raceTelemetry.seriesChampion
              ? 'player'
              : 'ai';
          this.raceCelebrationEl.dataset.winner = winnerTone;

          const modeSpec = getRaceModeSpec(raceTelemetry.modeId);
          if (raceTelemetry.raceFailed) {
            this.raceCelebrationHeroEl.textContent = `${modeSpec.shortLabel.toUpperCase()} FAILED`;
            this.raceCelebrationWinnerEl.textContent =
              raceTelemetry.failReason ?? 'Challenge not completed.';
          } else if (raceTelemetry.seriesChampion) {
            this.raceCelebrationHeroEl.textContent = `${modeSpec.shortLabel.toUpperCase()} CHAMPION!`;
            this.raceCelebrationWinnerEl.textContent = `Trophy Unlocked · ${modeSpec.name} Winner!`;
          } else if (raceTelemetry.seriesCanAdvance) {
            this.raceCelebrationHeroEl.textContent = `ROUND ${raceTelemetry.seriesRound}/${raceTelemetry.seriesTotalRounds} CLEARED`;
            this.raceCelebrationWinnerEl.textContent = `Advance to Round ${raceTelemetry.seriesRound + 1}!`;
          } else if (raceTelemetry.winnerIsPlayer) {
            this.raceCelebrationHeroEl.textContent = `P1 VICTORY · ${modeSpec.shortLabel.toUpperCase()}`;
            this.raceCelebrationWinnerEl.textContent = `${raceTelemetry.winnerName ?? 'You'} Wins!`;
          } else {
            this.raceCelebrationHeroEl.textContent = `FINISHED P${raceTelemetry.position} · ${modeSpec.shortLabel.toUpperCase()}`;
            const winnerName = raceTelemetry.winnerName ?? 'Race Winner';
            const winnerCar = raceTelemetry.winnerCarName ?? '';
            this.raceCelebrationWinnerEl.textContent = `${winnerName} Wins${winnerCar ? ` · ${winnerCar}` : ''}`;
          }

          const envSpec = getRaceEnvironmentSpec(raceTelemetry.trackId);
          let subLine = `${raceTelemetry.trackName} (${envSpec.locationLabel}) · ${formatLapTime(raceTelemetry.totalRaceTimeSec)} total`;
          if (raceTelemetry.modeId === 'drift_king') {
            subLine = `${raceTelemetry.trackName} · Your Drift Score: ${raceTelemetry.driftScore} pts`;
          } else if (raceTelemetry.modeId === 'speed_trap') {
            subLine = `${raceTelemetry.trackName} · Final Trap: ${Math.round(raceTelemetry.finalTrapSpeedKmh ?? raceTelemetry.peakTrapSpeedKmh ?? 0)} km/h`;
          } else if (raceTelemetry.modeId === 'drag') {
            subLine = `${raceTelemetry.trackName} · ${raceTelemetry.dragLaunchGrade ?? 'Launch'} · +${raceTelemetry.dragShiftBonusCount} Clean Shifts`;
          }
          this.raceCelebrationSubEl.textContent = subLine;

          const rewardParts: string[] = [`+${raceTelemetry.rewardCredits} Cr`];
          if (raceTelemetry.trophyEarned) rewardParts.push('🏆 Trophy Earned');
          if (raceTelemetry.seriesChampion) rewardParts.push(`Series Pts: ${raceTelemetry.seriesPoints}`);
          else if (raceTelemetry.seriesCanAdvance && raceTelemetry.seriesAdvancementRule) {
            rewardParts.push(raceTelemetry.seriesAdvancementRule);
          }
          this.raceCelebrationRewardsEl.innerHTML = rewardParts
            .map((part) => `<span class="cc-cel-reward-chip">${escapeHtml(part)}</span>`)
            .join('');

          this.raceCelebrationAdvanceBtn.hidden = !raceTelemetry.seriesCanAdvance;
          if (raceTelemetry.seriesCanAdvance) {
            this.raceCelebrationAdvanceBtn.textContent = `Advance to Round ${raceTelemetry.seriesRound + 1}`;
          }

          const topRows = raceTelemetry.standings.slice(0, 3);
          const playerRow = raceTelemetry.standings.find((s) => s.isPlayer);
          const displayRows =
            playerRow && !topRows.some((s) => s.isPlayer)
              ? [...topRows, playerRow]
              : topRows;

          this.raceCelebrationPodiumEl.innerHTML = displayRows
            .map((entry, idx) => {
              const medal = entry.eliminated
                ? 'KO'
                : entry.position === 1
                  ? '1ST'
                  : entry.position === 2
                    ? '2ND'
                    : entry.position === 3
                      ? '3RD'
                      : `P${entry.position}`;
              const valueText =
                raceTelemetry.modeId === 'drift_king'
                  ? `${Math.round(entry.driftScore ?? 0)} pts`
                  : raceTelemetry.modeId === 'speed_trap'
                    ? `${Math.round(entry.finalTrapSpeedKmh ?? entry.peakTrapSpeedKmh ?? 0)} km/h`
                    : entry.eliminated
                      ? `KO #${entry.eliminatedOrder ?? '-'}`
                      : entry.position === 1
                        ? formatLapTime(entry.finishTimeSec)
                        : `+${entry.gapSec.toFixed(2)}s`;
              const cls = [
                'cc-cel-row',
                entry.position === 1 && !entry.eliminated ? 'is-winner' : '',
                entry.isPlayer ? 'is-player' : '',
                entry.eliminated ? 'is-elim' : '',
                idx === 3 ? 'is-player-split' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return `
                <div class="${cls}">
                  <span class="cc-cel-pos">${medal}</span>
                  <span class="cc-cel-driver">${escapeHtml(entry.racerName)}</span>
                  <span class="cc-cel-car">${escapeHtml(entry.carName)}</span>
                  <span class="cc-cel-time">${valueText}</span>
                </div>
              `;
            })
            .join('');
        }
        this.raceCelebrationEl.hidden = false;
      } else {
        this.raceCelebrationEl.hidden = true;
      }
    } else {
      this.setDatasetCached('raceFin', this.hudEl, 'raceFinished', '0');
      this.tutorialBoxEl.hidden = true;
      this.raceBannerEl.hidden = true;
      this.raceCelebrationEl.hidden = true;
    }

    const lapVm = buildLapTimerViewModel(
      scenarioId === 'race' ? raceTelemetry : null
    );
    this.lapTimerCardEl.hidden = !lapVm.visible;
    if (lapVm.visible) {
      this.setAttrCached(
        this.lapTimerCardEl,
        'aria-label',
        `${lapVm.trackName || 'Circuit'} lap timer`
      );
      this.setTextCached('lapTLap', this.lapTimerLapEl, lapVm.headerLabel);
      this.setTextCached('lapTSt', this.lapTimerStatusEl, lapVm.statusLabel);
      this.setDatasetCached('lapTSt', this.lapTimerStatusEl, 'tone', lapVm.statusTone);
      this.setTextCached('lapTCur', this.lapTimerCurrentEl, lapVm.currentFormatted);
      this.setTextCached('lapTPrev', this.lapTimerPreviousEl, lapVm.previousFormatted);
      this.setDatasetCached('lapTPrev', this.lapTimerPreviousEl, 'isBest', lapVm.isPreviousBest ? '1' : '0');
      this.setTextCached('lapTBest', this.lapTimerBestEl, lapVm.bestFormatted);
      this.lapTimerDeltaEl.hidden = !lapVm.deltaText;
      this.setTextCached('lapTDlt', this.lapTimerDeltaEl, lapVm.deltaText);
      this.setDatasetCached('lapTDlt', this.lapTimerDeltaEl, 'tone', lapVm.deltaTone);
      this.setDatasetCached('lapTDlt', this.lapTimerDeltaEl, 'best', lapVm.deltaTone === 'positive' ? '1' : '0');
    }

    if (trackMap && now - this.lastTrackMapUpdateMs >= 65) {
      this.lastTrackMapUpdateMs = now;
      this.updateTrackMapOverlay(trackMap);
    }
  }

  public syncTrackMap(trackMap: TrackMapSnapshot): void {
    this.lastTrackMapUpdateMs = performance.now();
    this.updateTrackMapOverlay(trackMap);
  }

  private renderTrackMapGeometry(
    scenarioId: ScenarioId,
    raceTrackId: RaceTrackId = this.currentRaceTrackId,
    raceModeId: RaceModeId = this.currentRaceModeId
  ): void {
    const modeKey = scenarioId === 'race' ? raceModeId : '';
    const mapKey = `${scenarioId}:${scenarioId === 'race' ? raceTrackId : ''}:${modeKey}`;
    if (this.renderedMapKey === mapKey || !this.hudMapTrackRoadEl) return;
    this.renderedMapKey = mapKey;
    this.renderedMapScenario = scenarioId;
    this.renderedMapTrackId = raceTrackId;
    this.renderedMapModeId = raceModeId;
    const trackTitle =
      scenarioId === 'race'
        ? RACE_TRACK_PRESETS[raceTrackId]?.shortName ?? 'Track Map'
        : 'Track Map';
    const mapTitle =
      scenarioId === 'race' && raceModeId === 'drag'
        ? `${trackTitle} Strip`
        : trackTitle;
    if (this.hudMapTitleEl) {
      this.setTextCached('mapTitle', this.hudMapTitleEl, mapTitle);
    }
    this.setAttrCached(
      this.hudMapSvgEl,
      'aria-label',
      scenarioId === 'race'
        ? `Real-time overhead view of ${mapTitle} and vehicle location`
        : 'Real-time overhead view of the driving track and vehicle location'
    );

    const d = buildTrackOutlineSvgPath(scenarioId, 96, raceTrackId, raceModeId);
    this.hudMapTrackShoulderEl.setAttribute('d', d);
    this.hudMapTrackRoadEl.setAttribute('d', d);
    this.hudMapTrackCenterEl.setAttribute('d', d);

    const startLine = getTrackStartLineSegment(scenarioId, raceTrackId, raceModeId);
    this.hudMapStartLineEl.setAttribute('x1', startLine.x1.toFixed(1));
    this.hudMapStartLineEl.setAttribute('y1', startLine.y1.toFixed(1));
    this.hudMapStartLineEl.setAttribute('x2', startLine.x2.toFixed(1));
    this.hudMapStartLineEl.setAttribute('y2', startLine.y2.toFixed(1));
  }

  private applyMapViewState(): void {
    if (!this.hudMapZoomBtnEl || !this.hudMapContainerEl) return;
    const isProx = this.mapZoomMode === 'proximity';
    const isRotating = this.mapOrientationMode === 'rotating';

    this.hudMapContainerEl.dataset.zoom = this.mapZoomMode;
    this.hudMapContainerEl.dataset.orientation = this.mapOrientationMode;

    this.hudMapZoomBtnEl.dataset.mode = this.mapZoomMode;
    this.hudMapZoomBtnEl.classList.toggle('is-active', isProx);
    this.hudMapZoomBtnEl.setAttribute('aria-pressed', isProx ? 'true' : 'false');
    this.hudMapZoomBtnEl.textContent = isProx ? 'Proximity' : 'Full Track';
    this.hudMapZoomBtnEl.title = isProx
      ? 'Switch to Full Track view'
      : 'Switch to Vehicle Proximity view';

    if (this.hudMapOrientationBtnEl) {
      this.hudMapOrientationBtnEl.dataset.orientation = this.mapOrientationMode;
      this.hudMapOrientationBtnEl.classList.toggle('is-active', isRotating);
      this.hudMapOrientationBtnEl.setAttribute(
        'aria-pressed',
        isRotating ? 'true' : 'false'
      );
      this.hudMapOrientationBtnEl.textContent = isRotating ? 'Driver-View' : 'North-Up';
      this.hudMapOrientationBtnEl.title = isRotating
        ? 'Rotating (Driver-View) — switch to Static (North-Up)'
        : 'Static (North-Up) — switch to Rotating (Driver-View)';
    }

    if (this.lastTrackMapSnapshot) {
      this.updateTrackMapOverlay(this.lastTrackMapSnapshot);
    } else if (this.hudMapSvgEl) {
      const fallbackPt = sampleTrackCircuitPoint(
        0,
        2.1,
        0,
        this.renderedMapScenario,
        undefined,
        this.renderedMapTrackId,
        this.renderedMapModeId
      );
      const transform = computeTrackMapTransform(
        this.mapZoomMode,
        this.mapOrientationMode,
        fallbackPt
      );
      this.setAttrCached(
        this.hudMapSvgEl,
        'viewBox',
        formatTrackMapViewBox(transform.viewBox)
      );
      this.setAttrCached(
        this.hudMapWorldGroupEl,
        'transform',
        transform.worldTransform || null
      );
      this.setTransformCached(
        'mapCompass',
        this.hudMapCompassNeedleEl,
        `rotate(${transform.compassRotationDeg.toFixed(1)}deg)`
      );
      if (this.hudMapPlayerEl) {
        const playerScale =
          Math.abs(transform.playerScale - 1) > 0.01
            ? ` scale(${transform.playerScale.toFixed(2)})`
            : '';
        this.setAttrCached(
          this.hudMapPlayerEl,
          'transform',
          `translate(${fallbackPt.x.toFixed(1)} ${fallbackPt.y.toFixed(1)}) rotate(${fallbackPt.headingDeg.toFixed(1)})${playerScale}`
        );
      }
    }
  }

  private updateTrackMapOverlay(snapshot: TrackMapSnapshot): void {
    this.lastTrackMapSnapshot = snapshot;
    if (!this.hudMapPlayerEl || !this.mapVisible) return;
    const trackId = snapshot.raceTrackId ?? this.currentRaceTrackId;
    const modeId = snapshot.raceModeId ?? this.currentRaceModeId;
    this.renderTrackMapGeometry(snapshot.scenarioId, trackId, modeId);

    const isProx = this.mapZoomMode === 'proximity';
    const playerPt = sampleTrackCircuitPoint(
      snapshot.playerS,
      snapshot.playerLateral,
      snapshot.playerYaw,
      snapshot.scenarioId,
      snapshot.loopLengthM,
      trackId,
      modeId
    );
    const transform = computeTrackMapTransform(
      this.mapZoomMode,
      this.mapOrientationMode,
      playerPt
    );

    this.setAttrCached(
      this.hudMapSvgEl,
      'viewBox',
      formatTrackMapViewBox(transform.viewBox)
    );
    this.setAttrCached(
      this.hudMapWorldGroupEl,
      'transform',
      transform.worldTransform || null
    );
    this.setTransformCached(
      'mapCompass',
      this.hudMapCompassNeedleEl,
      `rotate(${transform.compassRotationDeg.toFixed(1)}deg)`
    );

    const playerScale =
      Math.abs(transform.playerScale - 1) > 0.01
        ? ` scale(${transform.playerScale.toFixed(2)})`
        : '';
    this.setAttrCached(
      this.hudMapPlayerEl,
      'transform',
      `translate(${playerPt.x.toFixed(1)} ${playerPt.y.toFixed(1)}) rotate(${playerPt.headingDeg.toFixed(1)})${playerScale}`
    );
    const lapLoopM = Math.max(1, Math.round(snapshot.loopLengthM));
    const normalizedS = ((snapshot.playerS % lapLoopM) + lapLoopM) % lapLoopM;
    const displayS = normalizedS >= lapLoopM - 2 ? 0 : Math.floor(normalizedS);
    this.setTextCached('mapProgress', this.hudMapProgressEl, `${displayS} / ${lapLoopM} m`);

    // Landmark markers: traffic signals, stop signs, and race checkpoint/trap/KO gates
    const cpMarkers = snapshot.checkpointMarkers ?? [];
    const landmarkTotal =
      snapshot.trafficSignals.length + snapshot.stopSignSList.length + cpMarkers.length;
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
        trackId,
        modeId
      );
      const node = this.mapSignalNodes[sigCursor++];
      this.setAttrCached(node, 'cx', pt.x.toFixed(1));
      this.setAttrCached(node, 'cy', pt.y.toFixed(1));
      this.setAttrCached(node, 'r', signalRadius);
      this.setAttrCached(
        node,
        'fill',
        sig.state === 'red' ? '#ef4444' : sig.state === 'amber' ? '#f59e0b' : '#22c55e'
      );
      if (node.style.display !== '') node.style.display = '';
    }
    for (const stopS of snapshot.stopSignSList) {
      const pt = sampleTrackCircuitPoint(
        stopS,
        3.6,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId,
        modeId
      );
      const node = this.mapSignalNodes[sigCursor++];
      this.setAttrCached(node, 'cx', pt.x.toFixed(1));
      this.setAttrCached(node, 'cy', pt.y.toFixed(1));
      this.setAttrCached(node, 'r', stopRadius);
      this.setAttrCached(node, 'fill', '#f97316');
      if (node.style.display !== '') node.style.display = '';
    }
    for (const cp of cpMarkers) {
      const pt = sampleTrackCircuitPoint(
        cp.s,
        0,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId,
        modeId
      );
      const node = this.mapSignalNodes[sigCursor++];
      this.setAttrCached(node, 'cx', pt.x.toFixed(1));
      this.setAttrCached(node, 'cy', pt.y.toFixed(1));
      this.setAttrCached(node, 'r', cp.kind === 'finish' ? (isProx ? '2.2' : '3.8') : (isProx ? '1.8' : '3.1'));
      const cpFill = cp.cleared
        ? '#64748b'
        : cp.kind === 'speed_trap'
          ? '#f59e0b'
          : cp.kind === 'knockout'
            ? '#f97316'
            : cp.kind === 'drift'
              ? '#e879f9'
              : cp.kind === 'finish'
                ? '#10b981'
                : '#22d3ee';
      this.setAttrCached(node, 'fill', cpFill);
      if (node.style.display !== '') node.style.display = '';
    }
    for (let i = sigCursor; i < this.mapSignalNodes.length; i++) {
      if (this.mapSignalNodes[i].style.display !== 'none') {
        this.mapSignalNodes[i].style.display = 'none';
      }
    }

    // Nearby AI traffic or race competitor/pursuer blips
    while (this.mapTrafficNodes.length < snapshot.trafficCars.length) {
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('class', 'cc-map-traffic-dot');
      this.hudMapTrafficGroupEl.appendChild(dot);
      this.mapTrafficNodes.push(dot);
    }
    const trafficRadius = isProx ? '1.45' : '2.4';
    for (let i = 0; i < snapshot.trafficCars.length; i++) {
      const tc = snapshot.trafficCars[i];
      const dot = this.mapTrafficNodes[i];
      if (tc.eliminated) {
        if (dot.style.display !== 'none') dot.style.display = 'none';
        continue;
      }
      const pt = sampleTrackCircuitPoint(
        tc.s,
        tc.laneX,
        0,
        snapshot.scenarioId,
        snapshot.loopLengthM,
        trackId,
        modeId
      );
      this.setAttrCached(dot, 'cx', pt.x.toFixed(1));
      this.setAttrCached(dot, 'cy', pt.y.toFixed(1));
      this.setAttrCached(dot, 'r', tc.role === 'pursuer' ? (isProx ? '1.8' : '3.0') : trafficRadius);
      this.setAttrCached(dot, 'data-dir', tc.direction > 0 ? 'fwd' : 'rev');
      this.setAttrCached(dot, 'data-cat', tc.category || null);
      this.setAttrCached(dot, 'data-role', tc.role || null);
      if (dot.style.display !== '') dot.style.display = '';
    }
    for (let i = snapshot.trafficCars.length; i < this.mapTrafficNodes.length; i++) {
      if (this.mapTrafficNodes[i].style.display !== 'none') {
        this.mapTrafficNodes[i].style.display = 'none';
      }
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

    const standingsRows =
      report.raceStandings && report.raceStandings.length > 0
        ? report.raceStandings.filter((s, idx) => idx < 5 || s.isPlayer)
        : [];

    const standingsHtml =
      standingsRows.length > 0
        ? `
          <div class="cc-report-standings" data-testid="report-race-standings">
            <div class="cc-rs-title">Official Classification${report.raceModeName ? ` · ${escapeHtml(report.raceModeName)}` : ''}</div>
            <div class="cc-rs-rows">
              ${standingsRows
                .map((entry) => {
                  const valText =
                    report.raceModeId === 'drift_king'
                      ? `${Math.round(entry.driftScore ?? 0)} pts`
                      : report.raceModeId === 'speed_trap'
                        ? `${Math.round(entry.finalTrapSpeedKmh ?? entry.peakTrapSpeedKmh ?? 0)} km/h`
                        : entry.eliminated
                          ? `KO #${entry.eliminatedOrder ?? '-'}`
                          : entry.position === 1
                            ? formatLapTime(entry.finishTimeSec)
                            : `+${entry.gapSec.toFixed(2)}s`;
                  return `
                  <div class="cc-rs-row${entry.position === 1 && !entry.eliminated ? ' is-winner' : ''}${entry.isPlayer ? ' is-player' : ''}${entry.eliminated ? ' is-elim' : ''}">
                    <span class="cc-rs-pos">${entry.eliminated ? 'KO' : `P${entry.position}`}</span>
                    <span class="cc-rs-driver">${escapeHtml(entry.racerName)}</span>
                    <span class="cc-rs-car">${escapeHtml(entry.carName)}</span>
                    <span class="cc-rs-gap">${valText}</span>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        `
        : '';

    const winnerDisplay = report.raceFailed
      ? report.raceFailReason || 'Failed'
      : report.raceWinnerName
        ? `${report.raceWinnerName}${report.raceWinnerCarName ? ` · ${report.raceWinnerCarName}` : ''}`
        : 'In Progress';

    const modeExtraCell =
      report.raceModeId === 'drift_king'
        ? `<div class="cc-stat"><span>Drift Score</span><strong>${report.raceDriftScore ?? 0} pts</strong></div>`
        : report.raceModeId === 'speed_trap'
          ? `<div class="cc-stat"><span>Peak Trap Speed</span><strong>${report.racePeakTrapSpeedKmh ?? 0} km/h</strong></div>`
          : report.raceModeId === 'drag'
            ? `<div class="cc-stat"><span>Drag Launch</span><strong>${report.raceDragReactionSec !== null && report.raceDragReactionSec !== undefined ? `${report.raceDragReactionSec.toFixed(2)}s RT` : report.raceDragLaunchGrade ?? 'Recorded'}</strong></div>`
            : report.raceModeId === 'tournament' || report.raceModeId === 'showdown_1v1'
              ? `<div class="cc-stat"><span>Series Progress</span><strong>Rd ${report.raceSeriesRound ?? 1}/${report.raceSeriesTotalRounds ?? 3}${report.raceSeriesPoints ? ` · ${report.raceSeriesPoints} pts` : ''}</strong></div>`
              : `<div class="cc-stat"><span>Best Lap</span><strong>${report.raceBestLapSec ? formatLapTime(report.raceBestLapSec) : '--:--.-'}</strong></div>`;

    const outcomeLabel = report.raceFailed
      ? 'FAILED'
      : report.raceSeriesChampion
        ? 'SERIES CHAMPION'
        : report.raceWinnerIsPlayer
          ? 'P1 VICTORY'
          : `P${report.racePosition ?? '-'} / ${report.raceTotalCars ?? '-'}`;

    const raceSummaryHtml =
      report.raceTrackName
        ? `
          <div class="cc-report-race-summary" data-testid="report-race-summary">
            <div class="cc-stat"><span>Event</span><strong>${escapeHtml(report.raceModeName ?? 'Circuit Race')} · ${escapeHtml(report.raceTrackName)}</strong></div>
            <div class="cc-stat"><span>Outcome (${escapeHtml((report.raceDifficulty ?? 'pro').toUpperCase())})</span><strong>${escapeHtml(outcomeLabel)}</strong></div>
            <div class="cc-stat"><span>${report.raceFailed ? 'Status' : 'Winner (P1)'}</span><strong>${escapeHtml(winnerDisplay)}</strong></div>
            ${modeExtraCell}
            <div class="cc-stat"><span>Rewards</span><strong>+${report.raceRewardsCredits ?? 0} Cr${report.raceTrophyEarned ? ' · 🏆 Trophy' : ''}${report.raceIsNewRecord ? ' · PB!' : ''}</strong></div>
          </div>
          ${standingsHtml}
        `
        : '';

    this.reportEl.innerHTML = `
      <div class="cc-modal-card cc-report-card">
        <div class="cc-report-header">
          <div>
            <div class="cc-report-meta">${escapeHtml(report.carName)} · ${escapeHtml(scenarioName)}${report.raceTrackName ? ` · ${escapeHtml(report.raceTrackName)}` : ''}${report.raceModeName ? ` (${escapeHtml(report.raceModeName)})` : ''} · ${escapeHtml(weatherName)}</div>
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

        <div class="cc-lap-charts-host" data-testid="d3-lap-charts"></div>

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

    const chartHost = this.reportEl.querySelector<HTMLElement>('[data-testid="d3-lap-charts"]');
    if (chartHost) {
      renderLapTelemetryCharts(chartHost, report.lapTelemetry ?? []);
    }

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

  private getThumbnailRenderer(): CarThumbnailRenderer {
    if (!this.thumbnailRenderer) {
      this.thumbnailRenderer = new CarThumbnailRenderer();
    }
    return this.thumbnailRenderer;
  }

  private renderThumbnailIntoEl(
    el: HTMLElement,
    car: CarPreset,
    dataUrl: string | null,
    spec?: ReturnType<typeof getShowroomSpecForCar>,
    customPaint?: Partial<CarPaintSelection>,
    customWheels?: Partial<CarWheelSelection>
  ): void {
    if (dataUrl) {
      const existing = el.querySelector('img.cc-car-img') as HTMLImageElement | null;
      if (existing) {
        if (existing.src !== dataUrl) existing.src = dataUrl;
      } else {
        const img = document.createElement('img');
        img.className = 'cc-car-img';
        img.src = dataUrl;
        img.alt = '';
        img.draggable = false;
        el.replaceChildren(img);
      }
      return;
    }
    el.innerHTML = buildSpecSyncedCarSvg(
      car,
      spec ?? getShowroomSpecForCar(car),
      customPaint,
      customWheels
    );
  }

  private enqueueCarThumbnail(id: CarId, prioritize = false): void {
    const car = CAR_PRESETS[id];
    if (!car) return;
    const design = this.actions.getCarDesignSelection?.(id);
    const paint = this.actions.getCarPaintSelection?.(id);
    const wheels = this.actions.getCarWheelSelection?.(id);
    const sig = computeCarDesignSignature(
      car,
      getShowroomSpecForCar(car, design, wheels),
      paint,
      wheels
    );
    if (this.titleCarRenderedSigs.get(id) === sig) return;

    const existingIdx = this.thumbnailQueue.indexOf(id);
    if (existingIdx !== -1) {
      if (!prioritize || existingIdx === 0) return;
      this.thumbnailQueue.splice(existingIdx, 1);
    }
    if (prioritize) {
      this.thumbnailQueue.unshift(id);
    } else {
      this.thumbnailQueue.push(id);
    }
    this.scheduleThumbnailFlush();
  }

  private scheduleThumbnailFlush(): void {
    if (this.thumbnailRafId !== null || this.thumbnailQueue.length === 0) return;
    if (typeof requestAnimationFrame === 'undefined') return;
    this.thumbnailRafId = requestAnimationFrame(() => {
      this.thumbnailRafId = null;
      const nextId = this.thumbnailQueue.shift();
      if (nextId) {
        this.syncCarDesign(nextId, true);
      }
      if (this.thumbnailQueue.length > 0) {
        this.scheduleThumbnailFlush();
      }
    });
  }

  /**
   * Synchronizes a vehicle's garage card (picture, specs) and stage spotlight
   * preview with its latest 3D design, custom paint, and wheel specification.
   */
  syncCarDesign(
    id: CarId,
    renderImmediately = true,
    customDesignOverride?: CarBodyDesignSelection,
    customPaintOverride?: CarPaintSelection,
    customWheelsOverride?: CarWheelSelection
  ): void {
    const car = CAR_PRESETS[id];
    if (!car) return;
    const customDesign = customDesignOverride ?? this.actions.getCarDesignSelection?.(id);
    const customPaint = customPaintOverride ?? this.actions.getCarPaintSelection?.(id);
    const customWheels = customWheelsOverride ?? this.actions.getCarWheelSelection?.(id);
    const spec = getShowroomSpecForCar(car, customDesign, customWheels);
    const sig = computeCarDesignSignature(car, spec, customPaint, customWheels);
    const paintCss = paintHexToCss(normalizePaintHex(customPaint?.colorHex, car.paintHex));

    const btn = this.titleCarButtons.get(id);
    if (btn) {
      btn.style.setProperty('--car-accent', car.accentHex);
      const swatchEl = btn.querySelector('.cc-car-swatch') as HTMLElement | null;
      if (swatchEl) swatchEl.style.background = paintCss;
      const metaEl = btn.querySelector('.cc-car-meta');
      if (metaEl) metaEl.textContent = `${car.category} · ${car.powerHp} hp`;
      const nameEl = btn.querySelector('.cc-car-name');
      if (nameEl) nameEl.textContent = car.shortName;
      const engEl = btn.querySelector('.cc-car-engine');
      if (engEl) engEl.textContent = car.engineLabel;
      const specsEl = btn.querySelector('.cc-car-specs');
      if (specsEl) specsEl.textContent = `${car.topSpeedKmh} km/h · 0–100 in ${car.zeroToHundredSec}s`;
    }

    const renderer = this.getThumbnailRenderer();
    const cardPreviewEl = this.titleCarPreviews.get(id);
    const cachedUrl = renderer.getCachedIfValid(car, customDesign, customPaint, customWheels);
    if (this.titleCarRenderedSigs.get(id) !== sig) {
      renderer.invalidate(id);
      const dataUrl = renderImmediately
        ? renderer.renderCar(car, customDesign, customPaint, customWheels)
        : cachedUrl;
      if (cardPreviewEl) {
        this.renderThumbnailIntoEl(cardPreviewEl, car, dataUrl, spec, customPaint, customWheels);
      }
      if (dataUrl) {
        this.titleCarRenderedSigs.set(id, sig);
      } else if (renderImmediately) {
        // Fallback SVG was rendered because WebGL thumbnailing is unavailable
        this.titleCarRenderedSigs.set(id, sig);
      } else {
        this.enqueueCarThumbnail(id, id === this.currentCarId);
      }
    }

    if (id === this.currentCarId && this.spotPreviewEl && this.spotPreviewRenderedSig !== sig) {
      const spotUrl =
        renderer.getCachedIfValid(car, customDesign, customPaint, customWheels) ??
        (renderImmediately ? renderer.renderCar(car, customDesign, customPaint, customWheels) : null);
      this.renderThumbnailIntoEl(this.spotPreviewEl, car, spotUrl, spec, customPaint, customWheels);
      this.spotPreviewRenderedSig = sig;
    }
  }

  /**
   * Re-checks all 44 garage cards against their latest 3D design, paint & wheel signatures and
   * updates any card whose modified customization has not yet been rendered.
   */
  syncAllGarageThumbnails(prioritizeVisible = false): void {
    const activeCar = this.currentCarId;
    this.syncCarDesign(activeCar, true);
    for (const id of CAR_ORDER) {
      if (id === activeCar) continue;
      const car = CAR_PRESETS[id];
      const design = this.actions.getCarDesignSelection?.(id);
      const paint = this.actions.getCarPaintSelection?.(id);
      const wheels = this.actions.getCarWheelSelection?.(id);
      const spec = getShowroomSpecForCar(car, design, wheels);
      const sig = computeCarDesignSignature(car, spec, paint, wheels);
      if (this.titleCarRenderedSigs.get(id) !== sig) {
        const previewEl = this.titleCarPreviews.get(id);
        const cached =
          this.thumbnailRenderer?.getCachedIfValid(car, design, paint, wheels) ?? null;
        if (previewEl) {
          this.renderThumbnailIntoEl(previewEl, car, cached, spec, paint, wheels);
        }
        if (cached) {
          this.titleCarRenderedSigs.set(id, sig);
        } else {
          this.enqueueCarThumbnail(id, prioritizeVisible);
        }
      }
    }
  }

  dispose(): void {
    this.stopCalPolling();
    if (this.thumbnailRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.thumbnailRafId);
      this.thumbnailRafId = null;
    }
    this.thumbnailObserver?.disconnect();
    this.thumbnailObserver = null;
    this.thumbnailRenderer?.dispose();
    this.thumbnailRenderer = null;
    this.dockHGateShifter?.dispose();
    this.touchDriverCockpit?.dispose();
  }
}

function getRaceModeIconSvg(iconId: RaceModeIconId): string {
  switch (iconId) {
    case 'last_car_standing':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>`;
    case 'speed_trap':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5a8.5 8.5 0 1 1 15 0"/><path d="M12 14l4.2-4.2"/><circle cx="12" cy="14" r="1.5"/></svg>`;
    case 'checkpoint_rush':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.8"/><path d="M9.5 3h5"/></svg>`;
    case 'showdown_1v1':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5l5 5-10 10H4.5v-5l10-10z"/><path d="M4.5 4.5l5 5"/><path d="M14.5 14.5l5 5"/></svg>`;
    case 'drift_king':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17c4-6 10-8 16-8"/><path d="M4 20c4-4.5 9-6 14-6"/><path d="M16 5l4 4-4 4"/></svg>`;
    case 'pursuit_escape':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V11a5 5 0 0 1 10 0v5"/><path d="M5 16h14v3H5z"/><path d="M12 2v2"/><path d="M4.8 6l1.4 1.4"/><path d="M19.2 6l-1.4 1.4"/></svg>`;
    case 'time_attack':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>`;
    case 'circuit':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20V5"/><path d="M6 6c3-1.5 5 1.5 8 0s4 1 4 1v7s-1-1.5-4 0-5-1.5-8 0"/></svg>`;
    case 'sprint':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h14"/><path d="M13 6l6 6-6 6"/><path d="M4 7h6"/><path d="M4 17h6"/></svg>`;
    case 'drag':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3L5 14h6l-1 7 9-11h-6l0-7z"/></svg>`;
    case 'elimination':
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M9 9l6 6"/><path d="M15 9l-6 6"/></svg>`;
    case 'tournament':
    default:
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3"/><path d="M17 6h3v2a3 3 0 0 1-3 3"/><path d="M12 14v4"/><path d="M8 20h8"/></svg>`;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
