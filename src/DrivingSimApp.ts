import * as THREE from 'three';
import * as xb from 'xrblocks';
import {
  CAR_ORDER,
  CAR_PRESETS,
  DEFAULT_CAR_ID,
  SCENARIO_PRESETS,
  WEATHER_PRESETS,
} from './constants';
import {SessionAnalytics} from './sim/analytics';
import {
  clampDrivingSettings,
  detectMobileOrTabletDevice,
  loadDrivingSettings,
  resolveGraphicsConfig,
  saveDrivingSettings,
  type DrivingSettings,
  type GraphicsQuality,
  type ResolvedGraphicsConfig,
  type TouchHandedness,
  type TouchShifterMode,
  type TouchSteeringMode,
} from './sim/drivingSettings';
import {
  createClutchAssistTracker,
  resetClutchAssistTracker,
  stepClutchAssist,
} from './sim/clutchAssist';
import {getMaxForwardGear} from './sim/shifterLayouts';
import {computePortraitAwareDriverFovDeg} from './sim/touchLayout';
import {
  type DrivetrainStepExtraOptions,
  attemptIgnition,
  createInitialDrivetrainState,
  stepDrivetrain,
} from './sim/drivetrain';
import {
  clampHapticIntensityPercent,
  loadHapticIntensityPercent,
  saveHapticIntensityPercent,
} from './sim/hapticsConfig';
import {
  computeShiftFeedbackProfile,
  createShiftShakeState,
  type ShiftFeedbackParams,
  resetShiftShake,
  stepShiftShake,
  triggerShiftShake,
} from './sim/shiftFeedback';
import {
  createTutorialProgress,
  getActiveTutorialStep,
  getTutorialStepProgressInfo,
  updateTutorialProgress,
  type TutorialStepOutcome,
} from './sim/tutorial';
import {getCarAcousticSpec} from './sim/engineAcoustics';
import {
  DRIVE_MODE_PRESETS,
  getNextDriveMode,
  getVehicleTechProfile,
} from './sim/vehicleTech';
import {
  HANDLING_PRESETS,
  getNextHandlingPreset,
} from './sim/vehicleDynamics';
import {
  CAR_DESIGN_OPTION_LABELS,
  SHOWROOM_BACKGROUND_SPECS,
  designsEqual,
  getDefaultCarDesignSelection,
  getDefaultCarPaintSelection,
  getDefaultCarWheelSelection,
  loadAllCarDesignSelections,
  loadAllCarPaintSelections,
  loadAllCarWheelSelections,
  loadShowroomBackgroundState,
  resolveShowroomBackgroundForCar,
  saveCarDesignSelection,
  saveCarPaintSelection,
  saveCarWheelSelection,
  saveShowroomBackgroundScope,
  saveShowroomBackgroundSelection,
  type CarBodyDesignSelection,
  type CarDesignOption,
  type CarDesignSide,
  type CarPaintSelection,
  type CarShowroomBackgroundSelection,
  type CarWheelSelection,
  type ShowroomBackgroundScope,
  type ShowroomBackgroundStorageState,
} from './sim/carCustomization';
import {getCarInteriorSpec} from './world/cockpitSpecs';
import {AudioEngine} from './systems/AudioEngine';
import {
  DisplayManager,
  type DisplayViewportSnapshot,
} from './systems/DisplayManager';
import {HapticsManager} from './systems/HapticsManager';
import {InputManager} from './systems/InputManager';
import type {
  BackgroundId,
  CarId,
  CarPreset,
  ControlInputs,
  DriveModeId,
  DrivetrainState,
  GameState,
  Gear,
  HandlingPresetId,
  RaceDifficulty,
  RaceModeId,
  RaceOpponentClass,
  RaceProgressionState,
  RaceRewardSummary,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
  TimeOfDayId,
  WeatherId,
} from './types';
import {OverlayUI} from './ui/OverlayUI';
import type {OpeningSplash} from './ui/OpeningSplash';
import {CockpitRig} from './world/CockpitRig';
import {PlayerCarRig} from './world/PlayerCarRig';
import {RoadWorld} from './world/RoadWorld';
import {ShowroomCarStage} from './world/ShowroomCarStage';
import {
  DRIVING_CAMERA_POV_LABELS,
  type DrivingCameraPov,
  type ExteriorChaseCameraInput,
  type ExteriorChaseCameraPose,
  getNextDrivingCameraPov,
  isExteriorCameraPov,
  isValidDrivingCameraPov,
  loadDrivingCameraPov,
  saveDrivingCameraPov,
  solveExteriorChaseCameraPoseInto,
} from './world/cameraViews';
import {
  BACKGROUND_PRESETS,
  SCENARIO_DEFAULT_BACKGROUNDS,
} from './world/backgrounds';
import {TIME_OF_DAY_ORDER, TIME_OF_DAY_PRESETS} from './world/sunSystem';
import {
  createShowroomBackgroundEnvMap,
  createSkyEnvironmentMap,
  createStudioCycloramaEnvMap,
  getDetectedWebGLRendererName,
} from './world/materials';
import {
  DEFAULT_RACE_TRACK_ID,
  RACE_TRACK_PRESETS,
} from './world/raceTracks';
import {
  DEFAULT_RACE_DIFFICULTY,
  DEFAULT_RACE_MODE_ID,
  RACE_DIFFICULTY_SPECS,
  buildTournamentTrackSequence,
  getRaceModeSpec,
  isValidRaceDifficulty,
  isValidRaceModeId,
  loadRaceProgression,
  recordRaceOutcome,
  saveRaceProgression,
} from './world/raceModes';
import {
  DEFAULT_TRAFFIC_COUNT,
  MAX_TRAFFIC_VEHICLES,
  clampTrafficVehicleCount,
} from './world/trafficFlow';
import {
  DEFAULT_SHOWROOM_ZOOM,
  clampShowroomZoomFactor,
  getShowroomCameraPose,
  solveShowroomCameraFrame,
  type ShowroomCameraPreset,
} from './world/showroomCamera';
import {
  AdaptiveGraphicsController,
  resolveAdaptiveResourceFloor,
  EnvironmentMapCache,
  RollingPerfTracker,
  buildPerformanceMonitorSnapshot,
} from './world/performanceLod';
import {SimPostProcessing, canUseHdrBloom, computeBloomProfile} from './world/postProcessing';
import {FixedTimestepClock} from './sim/fixedTimestep';
import {shouldStartSoftwareRenderLoop} from './sim/softwareRenderLoop';

const WEATHER_ORDER: WeatherId[] = ['clear', 'rain', 'snow', 'fog'];
const DRIVER_EYE_POS = new THREE.Vector3(0, 1.21, 0.30);
const SHOWROOM_EYE_POS = new THREE.Vector3(0.0, 2.04, 8.20);
const SHOWROOM_LOOK_AT = new THREE.Vector3(0.0, 0.38, -4.35);

export class DrivingSimApp extends xb.Script {
  private gameState: GameState = 'title';
  private carId: CarId = DEFAULT_CAR_ID;
  private scenarioId: ScenarioId = 'tutorial';
  private raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private raceOpponentClass: RaceOpponentClass = 'mixed';
  private raceModeId: RaceModeId = DEFAULT_RACE_MODE_ID;
  private raceDifficulty: RaceDifficulty = DEFAULT_RACE_DIFFICULTY;
  private raceProgression: RaceProgressionState = loadRaceProgression();
  private lastRaceReward: RaceRewardSummary | null = null;
  private activeSeriesRound = 1;
  private activeSeriesPoints = 0;
  private activeTournamentTracks: RaceTrackId[] = buildTournamentTrackSequence(DEFAULT_RACE_TRACK_ID);
  private raceLapsOverride: number | undefined = undefined;
  private weatherId: WeatherId = 'clear';
  private backgroundId: BackgroundId = 'alpine_day';
  private timeOfDayId: TimeOfDayId = 'auto';
  private backgroundLockedByUser = false;
  private trafficVehicleCount = DEFAULT_TRAFFIC_COUNT;
  private hapticsIntensityPct = loadHapticIntensityPercent();
  private drivingSettings: DrivingSettings = loadDrivingSettings();
  private driveMode: DriveModeId = getVehicleTechProfile(DEFAULT_CAR_ID).defaultDriveMode;
  private handlingPreset: HandlingPresetId = 'baseline';
  private tcsEnabled = true;
  private autoRevMatchEnabled = false;

  private drivetrain: DrivetrainState = createInitialDrivetrainState(
    false,
    CAR_PRESETS[DEFAULT_CAR_ID]
  );
  private clutchAssistTracker = createClutchAssistTracker(0);
  private tutorialProgress = createTutorialProgress();
  private analytics = new SessionAnalytics();
  private audio = new AudioEngine();
  private haptics = new HapticsManager({
    getXrSession: () =>
      (
        xb.core?.renderer?.xr as unknown as {
          getSession?: () => XRSession | null;
        }
      )?.getSession?.(),
  });
  private input!: InputManager;
  private cockpit!: CockpitRig;
  private playerCarRig!: PlayerCarRig;
  private showroomStage!: ShowroomCarStage;
  private world!: RoadWorld;
  private ui!: OverlayUI;
  private displayManager!: DisplayManager;

  private envCache = new EnvironmentMapCache<THREE.Texture>(10);
  private postProcessing: SimPostProcessing | null = null;
  private bloomActive = false;
  private perfTracker = new RollingPerfTracker(60);
  private readonly fixedTimestepClock = new FixedTimestepClock(1 / 60, 5, 0.25);
  private readonly _cameraPrevPosition = new THREE.Vector3();
  private readonly _cameraCurrentPosition = new THREE.Vector3();
  private readonly _cameraPrevQuaternion = new THREE.Quaternion();
  private readonly _cameraCurrentQuaternion = new THREE.Quaternion();
  private cameraInterpolationReady = false;
  private adaptiveController: AdaptiveGraphicsController | null = null;
  private activeGfxConfig: ResolvedGraphicsConfig | null = null;
  private lastPerfFrameMs = 0;
  private lastPerfPublishMs = 0;
  private lastAdaptiveEvalMs = 0;
  private adaptiveDownscaleNotified = false;
  private criticalModeNotified = false;
  private initialLoadTimeMs: number | null = null;
  private readonly _stepInputsScratch: ControlInputs = {
    throttle: 0,
    brake: 0,
    clutchDepressed: 0,
    steer: 0,
    requestedGear: 0,
    handbrake: false,
    turnSignal: 'none',
  };
  private readonly _physicsInputsScratch: ControlInputs = {
    throttle: 0,
    brake: 0,
    clutchDepressed: 0,
    steer: 0,
    requestedGear: 0,
    handbrake: false,
    turnSignal: 'none',
  };
  private readonly _displayInputsScratch: ControlInputs = {
    throttle: 0,
    brake: 0,
    clutchDepressed: 0,
    steer: 0,
    requestedGear: 0,
    handbrake: false,
    turnSignal: 'none',
  };
  private readonly _drivetrainOptsScratch: DrivetrainStepExtraOptions = {
    driveMode: 'sport',
    handlingPreset: 'baseline',
    tcsEnabled: true,
    autoRevMatchEnabled: false,
    driftSpeedScrubForceN: 0,
    surfaceGripMultiplier: 1,
    tireGripMultiplier: 1,
    rollingResistanceMultiplier: 1,
  };
  private readonly tutorialOutcomeScratch: TutorialStepOutcome = {
    advanced: false,
    justCompletedTutorial: false,
    biteHoldSuccessTriggered: false,
  };
  private readonly shiftFeedbackParamsScratch: ShiftFeedbackParams = {
    fromGear: 0,
    toGear: 0,
    rpm: 0,
    idleRpm: 0,
    redlineRpm: 1,
    engineRunning: false,
    shiftQuality: 'none',
  };
  private lastBloomIsShowroom: boolean | null = null;
  private lastBloomNightFactor = Number.NaN;
  private lastBloomWeatherId: WeatherId | null = null;
  private lastBloomFogBlend = Number.NaN;
  private lastBloomTier: ResolvedGraphicsConfig['tier'] | null = null;
  private lastBloomIsSoftwareGl: boolean | null = null;
  private cachedHudOverallScore = 100;
  private isSoftwareGl = false;
  private alertTimerSec = 0;
  private prevStalled = false;
  private prevRaceFinished = false;
  private prevRaceLightsLit = 0;
  private prevRaceStarted = false;
  private prevGear: Gear = 0;
  private shiftShake = createShiftShakeState();
  private cameraInitialized = false;
  private cameraMode: 'title' | 'driver' | 'exterior' | null = null;
  private cameraPov: DrivingCameraPov = loadDrivingCameraPov();
  private chaseLagYawRad = 0;
  private lastSteerForChase = 0;
  private readonly _chaseCamPos = new THREE.Vector3();
  private readonly _chaseCamLook = new THREE.Vector3();
  private readonly chaseCameraInputScratch: ExteriorChaseCameraInput = {
    pov: 'chase',
    carLengthM: 4.6,
    carWidthM: 1.95,
    carHeightM: 1.25,
    aspect: 16 / 9,
    speedNorm: 0,
    chaseLagYawRad: 0,
    orbitYawRad: 0,
    orbitPitchRad: 0,
  };
  private readonly chaseCameraPoseScratch: ExteriorChaseCameraPose = {
    position: [0, 0, 0],
    lookAt: [0, 0, 0],
    fovDeg: 62,
  };
  private baseCameraFov = 60;
  private titleWaitTime = 0;
  private userHonkTimer = 0;
  private showroomPreset: ShowroomCameraPreset = 'hero';
  private showroomZoomFactor = DEFAULT_SHOWROOM_ZOOM;
  private showroomTargetPos = SHOWROOM_EYE_POS.clone();
  private showroomTargetLook = SHOWROOM_LOOK_AT.clone();
  private showroomLookAtCurrent = SHOWROOM_LOOK_AT.clone();
  private showroomTargetFov = 38;
  private simulatorCleared = false;
  private softwareLoopActive = false;
  private softwareFrameTimer: number | null = null;
  private isDisposed = false;
  private driverLookYaw = 0;
  private driverLookPitch = 0;
  private rearCabinGlanceActive = false;
  private isDriverDragging = false;
  private activeLookPointerId: number | null = null;
  private driverDragLastX = 0;
  private driverDragLastY = 0;
  private driverLookCanvas: HTMLCanvasElement | null = null;
  private readonly _tmpLookDir = new THREE.Vector3();
  private readonly _tmpLookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private savedCarDesigns: Partial<Record<CarId, CarBodyDesignSelection>> =
    loadAllCarDesignSelections();
  private previewCarDesign: CarBodyDesignSelection = getDefaultCarDesignSelection(
    CAR_PRESETS[DEFAULT_CAR_ID]
  );
  private savedCarPaints: Partial<Record<CarId, CarPaintSelection>> =
    loadAllCarPaintSelections();
  private previewCarPaint: CarPaintSelection = getDefaultCarPaintSelection(
    CAR_PRESETS[DEFAULT_CAR_ID]
  );
  private savedCarWheels: Partial<Record<CarId, CarWheelSelection>> =
    loadAllCarWheelSelections();
  private previewCarWheels: CarWheelSelection = getDefaultCarWheelSelection(
    CAR_PRESETS[DEFAULT_CAR_ID]
  );
  private showroomBgState: ShowroomBackgroundStorageState =
    loadShowroomBackgroundState();
  private paintThumbSyncTimer: number | null = null;
  private wheelThumbSyncTimer: number | null = null;
  private transitionEpoch = 0;
  private openingSplash?: OpeningSplash;

  constructor(isSoftwareGl: boolean, openingSplash?: OpeningSplash) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.openingSplash = openingSplash;
    this.name = 'ClutchCraft XR App';
  }

  init(): void {
    const renderer = xb.core.renderer;
    const scene = xb.core.scene;
    const camera = xb.core.camera;

    const initialGfx = resolveGraphicsConfig(this.drivingSettings.graphicsQuality, {
      isSoftwareGl: this.isSoftwareGl,
      gpuRenderer: getDetectedWebGLRendererName(),
    });

    // 1. Renderer & PBR studio lighting configuration (ACES Filmic + HDR Bloom)
    if (renderer instanceof THREE.WebGLRenderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.setPixelRatio(initialGfx.dprCap);
      renderer.shadowMap.enabled = initialGfx.shadowsEnabled;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const supportsHdrBloom = canUseHdrBloom(
        renderer.capabilities.isWebGL2,
        renderer.extensions.has('EXT_color_buffer_float')
      );
      if (!this.isSoftwareGl && supportsHdrBloom) {
        const initBloom = computeBloomProfile({
          isShowroom: true,
          nightFactor: 0,
          weatherId: this.weatherId,
          fogBlend: 0.08,
          tier: initialGfx.tier,
          isSoftwareGl: this.isSoftwareGl,
        });
        this.bloomActive = initBloom.enabled;
        try {
          this.postProcessing = new SimPostProcessing(renderer, scene, camera, initBloom);
          xb.core.renderSceneOverride = (activeRenderer, activeScene, activeCamera) => {
            if (
              activeRenderer instanceof THREE.WebGLRenderer &&
              !activeRenderer.xr?.isPresenting &&
              this.postProcessing &&
              this.bloomActive
            ) {
              try {
                this.postProcessing.render(activeScene, activeCamera);
              } catch (error) {
                // A device-specific post-processing failure must never blank the showroom or driving scene.
                console.warn(
                  '[ClutchCraft XR] Bloom disabled after a renderer error; falling back to direct rendering.',
                  error
                );
                this.bloomActive = false;
                this.postProcessing.dispose();
                this.postProcessing = null;
                activeRenderer.setRenderTarget(null);
                activeRenderer.render(activeScene, activeCamera);
              }
            } else {
              activeRenderer.render(activeScene, activeCamera);
            }
          };
        } catch (error) {
          // Some mobile GPUs cannot allocate the HDR target used by bloom. Keep the
          // normal WebGL renderer active so the showroom and vehicle meshes still render.
          console.warn(
            '[ClutchCraft XR] Bloom is unavailable on this device; using direct rendering.',
            error
          );
          this.postProcessing?.dispose();
          this.postProcessing = null;
          this.bloomActive = false;
        }
      }

      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.showToast('3D graphics context paused — restoring viewport...', 'warn');
      });
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        const supportsHdrBloom = canUseHdrBloom(
          renderer.capabilities.isWebGL2,
          renderer.extensions.has('EXT_color_buffer_float')
        );
        if (!this.isSoftwareGl && supportsHdrBloom) {
          this.postProcessing?.dispose();
          this.postProcessing = null;
          this.bloomActive = false;
          const activeTier = this.activeGfxConfig?.tier ?? initialGfx.tier;
          const restoredProfile = computeBloomProfile({
            isShowroom: this.gameState === 'title',
            nightFactor: 0,
            weatherId: this.weatherId,
            fogBlend: 0.08,
            tier: activeTier,
            isSoftwareGl: this.isSoftwareGl,
          });
          try {
            this.postProcessing = new SimPostProcessing(
              renderer,
              scene,
              camera,
              restoredProfile
            );
            this.syncBloomProfile();
          } catch (error) {
            // Context recovery must also tolerate GPUs without the HDR render target.
            console.warn(
              '[ClutchCraft XR] Bloom could not be restored; keeping direct rendering enabled.',
              error
            );
            this.postProcessing?.dispose();
            this.postProcessing = null;
            this.bloomActive = false;
          }
        }
        this.refreshEnvironmentMap();
        this.showToast('3D graphics context restored.', 'good');
      });
    }

    // 2. Anchor driver head view inside cabin
    camera.position.copy(DRIVER_EYE_POS);
    camera.lookAt(0.02, 0.78, -3.5);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 76;
      camera.near = Math.min(camera.near, 0.12);
      camera.far = Math.max(camera.far, 450);
      camera.updateProjectionMatrix();
      this.baseCameraFov = camera.fov;
    }
    this.cameraInitialized = true;

    // 3. Instantiate subsystems
    this.input = new InputManager();
    this.input.onIgnitionToggle = () => this.handleIgnition();
    this.input.onHorn = () => {
      this.audio.unlock();
      this.audio.playHorn();
      this.userHonkTimer = 0.65;
    };
    this.input.onCycleDriveMode = () => this.cycleDriveMode();
    this.input.onToggleTcs = () => this.toggleTcs();
    this.input.onToggleAutoRevMatch = () => this.toggleAutoRevMatch();
    this.input.onCycleHandlingPreset = () => this.cycleHandlingPreset();
    this.input.onRespawnTrack = () => this.respawnPlayerOnTrack();
    this.input.onInvalidGear = (attemptedGear, maxForwardGear) => {
      const car = CAR_PRESETS[this.carId];
      this.audio.unlock();
      this.audio.playGearGrind();
      this.haptics.triggerImpulse('grind');
      this.showToast(
        `${car.name} has a ${maxForwardGear}-speed gearbox — Gear ${attemptedGear} does not exist!`,
        'warn'
      );
    };

    this.cockpit = new CockpitRig({
      onIgnitionClick: () => this.handleIgnition(),
      onShiftUp: () => this.input.shiftUp(),
      onShiftDown: () => this.input.shiftDown(),
      onCycleWeather: () => this.cycleWeather(),
      onCycleCar: () => this.cycleCar(),
      onWheelSteerOverride: (steer) => this.input.setXrWheelSteer(steer),
    });
    this.cockpit.visible = false;
    this.add(this.cockpit);

    this.playerCarRig = new PlayerCarRig(this.isSoftwareGl);
    this.playerCarRig.visible = false;
    this.add(this.playerCarRig);

    this.showroomStage = new ShowroomCarStage(this.isSoftwareGl);
    this.add(this.showroomStage);

    const rawMaxAnisotropy =
      renderer instanceof THREE.WebGLRenderer
        ? (renderer.capabilities.getMaxAnisotropy?.() ?? 4)
        : 4;
    const maxAnisotropy = Math.min(rawMaxAnisotropy, initialGfx.maxAnisotropyCap);
    this.world = new RoadWorld(
      {
        onRedLightViolation: () => {
          if (this.gameState !== 'playing') return;
          this.analytics.recordRedLightViolation();
          this.haptics.triggerImpulse('shock');
          this.showToast('Red light violation! Stop behind the white line.', 'warn');
        },
        onStopSignViolation: () => {
          if (this.gameState !== 'playing') return;
          this.analytics.recordStopSignViolation();
          this.haptics.triggerImpulse('shock');
          this.showToast('STOP sign violation! Come to a complete halt before crossing.', 'warn');
        },
        onTrafficHonk: (ev) => {
          if (this.gameState !== 'playing') return;
          this.audio.playTrafficHorn({
            distanceM: ev.distanceM,
            pan: ev.pan,
            pitchFactor: ev.pitchFactor,
            cadence: ev.cadence,
            cabinIsolation: getCarAcousticSpec(this.getActiveCar().id).cabinIsolation,
          });
          if (ev.reason === 'lane_obstruction') {
            this.analytics.recordLaneObstruction(ev.vehicleName);
          }
          if (ev.showToast) {
            const msg =
              ev.reason === 'lane_obstruction'
                ? `${ev.vehicleName} honked — clear the lane or move forward.`
                : ev.reason === 'wrong_way_evade'
                  ? `${ev.vehicleName} honked — oncoming lane! Return to the right lane.`
                  : ev.reason === 'cutoff_brake'
                    ? `${ev.vehicleName} honked — give safe space before merging!`
                    : 'Nearby traffic honked — give safe space and obey lane flow!';
            this.showToast(msg, 'warn');
          }
        },
        onCollision: (detail) => {
          if (this.gameState !== 'playing') return;
          this.analytics.recordCollision();
          const retain = detail?.speedRetainFactor ?? 0.25;
          const severity = detail?.severity ?? 'traffic';
          this.haptics.triggerImpulse(severity === 'scrape' ? 'shift' : 'collision');
          this.drivetrain.speedMs *= retain;
          const who = detail?.opponentName ?? (this.scenarioId === 'race' ? 'Rival car' : 'Traffic');
          const msg =
            severity === 'scrape'
              ? `Wheel-to-wheel contact with ${who} — hold your racing line.`
              : severity === 'bump'
                ? `Bumper contact with ${who} — watch braking zones.`
                : 'Traffic contact! Maintain safe following distance.';
          this.showToast(msg, 'warn');
        },
      },
      maxAnisotropy,
      true,
      this.isSoftwareGl
    );
    this.add(this.world);
    this.world.attachToScene(scene);
    this.openingSplash?.setProgress(0.5);

    // 4. Mount 2D Game Shell & HUD
    const shell = document.getElementById('app-shell') ?? document.body;
    this.ui = new OverlayUI(shell, {
      onStartDriving: () => this.startSession(),
      onEnterVR: () => this.enterVR(),
      onSelectCar: (id) => this.selectCar(id),
      onSelectScenario: (id) => this.selectScenario(id),
      onSelectRaceTrack: (id) => this.selectRaceTrack(id),
      onSelectRaceOpponentClass: (cls) => this.selectRaceOpponentClass(cls),
      onSelectRaceMode: (modeId) => this.selectRaceMode(modeId),
      onSelectRaceDifficulty: (diff) => this.selectRaceDifficulty(diff),
      onAdvanceRaceSeries: () => this.advanceRaceSeries(),
      onSelectWeather: (id) => this.selectWeather(id),
      onSelectBackground: (id) => this.selectBackground(id, true),
      onSelectTimeOfDay: (id) => this.selectTimeOfDay(id),
      onResetAutoSky: () => this.resetAutoSky(),
      onTrafficDensityChange: (count) => this.setTrafficDensity(count),
      onHapticsIntensityChange: (pct) => this.setHapticsIntensity(pct),
      onRotateShowroom: (deltaRad, inertiaVelRadS = 0) =>
        this.showroomStage.rotateBy(deltaRad, inertiaVelRadS),
      onZoomShowroom: (value, mode = 'multiply') => this.adjustShowroomZoom(value, mode),
      onStepCar: (delta) => this.cycleCar(delta),
      onResume: () => this.resumeSession(),
      onRestart: () => this.startSession(),
      onRespawnTrack: () => this.respawnPlayerOnTrack(),
      onEndSession: () => this.finishSession(),
      onReturnToTitle: () => this.returnToTitle(),
      onPauseToggle: () => this.togglePause(),
      onMuteToggle: () => this.toggleMute(),
      onMusicToggle: () => this.toggleMusic(),
      onPlayUiSound: (kind = 'tap') => this.audio.playUiSound(kind),
      onIgnition: () => this.handleIgnition(),
      onHandbrakeToggle: () => this.input.toggleHandbrake(),
      onToggleSignal: (side: 'left' | 'right') => this.input.toggleTurnSignal(side),
      onHorn: () => this.input.onHorn?.(),
      onShiftUp: () => {
        this.audio.unlock();
        this.input.shiftUp();
      },
      onShiftDown: () => {
        this.audio.unlock();
        this.input.shiftDown();
      },
      onSetGear: (g: Gear) => {
        this.audio.unlock();
        this.input.setGear(g);
      },
      onPrecisionClutchInput: (val) => this.input.setPrecisionClutch(val),
      onTouchSteer: (steer) => this.input.setTouchSteer(steer),
      onTouchThrottle: (val) => this.input.setTouchThrottle(val),
      onTouchBrake: (val) => this.input.setTouchBrake(val),
      onTouchClutch: (val) => this.input.setTouchClutch(val),
      onShifterGrind: (reason) => this.handleShifterGrind(reason),
      onOpenCalibration: () => this.ui.openCalibrationModal(),
      onSaveCalibration: (cal) => this.input.saveCalibration(cal),
      onResetCalibration: () => this.input.resetCalibration(),
      getCalibration: () => this.input.getCalibration(),
      listGamepads: () => this.input.listConnectedGamepads(),
      onResetTutorialStep: () => {
        this.resetSessionState();
        this.showToast('Tutorial Academy reset to Step 1.', 'info');
      },
      onCycleDriveMode: () => this.cycleDriveMode(),
      onToggleTcs: () => this.toggleTcs(),
      onToggleAutoRevMatch: () => this.toggleAutoRevMatch(),
      onCycleHandlingPreset: () => this.cycleHandlingPreset(),
      onToggleCabinGlance: () => this.toggleRearCabinGlance(),
      onCycleCameraPov: () => this.cycleCameraPov(),
      onSelectCameraPov: (pov) => this.setCameraPov(pov, true),
      onDrivingSettingsChange: (next) => this.setDrivingSettings(next, true),
      onPreviewCarDesignOption: (side, option) => this.previewCarDesignOption(side, option),
      onApplyCarDesign: () => this.applyCarDesignSelection(),
      getCarDesignSelection: (id) => this.getSavedDesignForCar(id),
      onSelectCarPaint: (paint) => this.selectCarPaintSelection(paint),
      getCarPaintSelection: (id) => this.getSavedPaintForCar(id),
      onSelectCarWheels: (wheels) => this.selectCarWheelSelection(wheels),
      getCarWheelSelection: (id) => this.getSavedWheelsForCar(id),
      onSelectShowroomBackground: (bg) => this.selectShowroomBackground(bg),
      onSelectShowroomBackgroundScope: (scope) => this.selectShowroomBackgroundScope(scope),
      getShowroomBackgroundState: () => this.showroomBgState,
      onRequestImmersiveLandscape: () => {
        void this.displayManager?.enterImmersiveLandscape();
      },
      onToggleFullscreen: () => {
        void this.displayManager?.toggleFullscreen();
      },
      onDismissPortraitPrompt: () => {
        this.displayManager?.dismissPortraitPrompt();
      },
    });

    this.displayManager = new DisplayManager({
      onViewportChange: (snapshot) => this.handleViewportChange(snapshot),
      onVisibilityChange: (hidden) => this.handleVisibilityChange(hidden),
    });
    this.openingSplash?.setProgress(0.74);

    const params = new URLSearchParams(window.location.search);
    const urlScenario = params.get('scenario') as ScenarioId | null;
    if (urlScenario && SCENARIO_PRESETS[urlScenario]) {
      this.scenarioId = urlScenario;
    }
    const urlCar = params.get('car') as CarId | null;
    if (urlCar && CAR_PRESETS[urlCar]) {
      this.carId = urlCar;
      this.driveMode = getVehicleTechProfile(urlCar).defaultDriveMode;
    }
    const urlTrack = params.get('track') as RaceTrackId | null;
    if (urlTrack && RACE_TRACK_PRESETS[urlTrack]) {
      this.raceTrackId = urlTrack;
      this.activeTournamentTracks = buildTournamentTrackSequence(urlTrack);
    }
    const urlRaceMode = params.get('raceMode');
    if (isValidRaceModeId(urlRaceMode)) {
      this.raceModeId = urlRaceMode;
    }
    this.syncSeriesStateFromProgression(!urlTrack);
    const urlDifficulty = params.get('difficulty');
    if (isValidRaceDifficulty(urlDifficulty)) {
      this.raceDifficulty = urlDifficulty;
    }
    const urlRaceLapsRaw = params.get('raceLaps');
    if (urlRaceLapsRaw) {
      const parsedLaps = Number(urlRaceLapsRaw);
      if (Number.isFinite(parsedLaps) && parsedLaps >= 1) {
        this.raceLapsOverride = Math.max(1, Math.min(10, Math.round(parsedLaps)));
      }
    }
    if (urlScenario || urlTrack || urlCar) {
      this.backgroundId = this.getScenarioMatchedBackground(this.scenarioId);
      this.analytics.setContext(this.scenarioId, this.weatherId, this.carId);
    }
    const urlBackground = params.get('background') as BackgroundId | null;
    if (urlBackground && BACKGROUND_PRESETS[urlBackground]) {
      this.backgroundId = urlBackground;
      this.backgroundLockedByUser = true;
    }
    const urlWeather = params.get('weather') as WeatherId | null;
    if (urlWeather && WEATHER_PRESETS[urlWeather]) {
      this.weatherId = urlWeather;
      this.analytics.setContext(this.scenarioId, this.weatherId, this.carId);
    }
    const urlTime = params.get('timeOfDay') as TimeOfDayId | null;
    if (urlTime && TIME_OF_DAY_ORDER.includes(urlTime)) {
      this.timeOfDayId = urlTime;
    }

    this.input.setMaxForwardGear(getMaxForwardGear(this.carId));
    this.previewCarDesign = {...this.getSavedDesignForCar(this.carId)};
    this.previewCarPaint = {...this.getSavedPaintForCar(this.carId)};
    this.previewCarWheels = {...this.getSavedWheelsForCar(this.carId)};
    this.cockpit.applyCar(this.getActiveCar(), this.previewCarPaint);
    this.showroomStage.applyCar(
      this.getActiveCar(),
      this.previewCarDesign,
      this.previewCarPaint,
      this.previewCarWheels
    );
    this.world.setVehicleTechState(this.carId, this.driveMode);
    this.world.setShowroomMode(true);
    this.syncWorldRaceConfig();
    this.world.applyScenario(this.scenarioId);
    this.world.applyWeather(this.weatherId);
    this.world.applyBackground(this.backgroundId);
    this.world.applyTimeOfDay(this.timeOfDayId);
    this.world.setTrafficVehicleCount(this.trafficVehicleCount);
    this.applyActiveShowroomBackground(false);
    this.refreshEnvironmentMap();
    this.haptics.setIntensityPercent(this.hapticsIntensityPct);
    this.ui.setSelectedCar(this.carId);
    this.ui.syncCarCustomizationState(
      this.carId,
      this.previewCarDesign,
      this.getSavedDesignForCar(this.carId),
      this.previewCarPaint,
      this.getSavedPaintForCar(this.carId),
      this.previewCarWheels,
      this.getSavedWheelsForCar(this.carId)
    );
    this.ui.setSelectedScenario(this.scenarioId);
    this.ui.setSelectedRaceTrack(this.raceTrackId);
    this.ui.setSelectedRaceOpponentClass(this.raceOpponentClass);
    this.ui.setRaceCompetitionState(
      this.raceModeId,
      this.raceDifficulty,
      this.raceProgression
    );
    this.ui.setSelectedWeather(this.weatherId);
    this.ui.setSelectedBackground(this.backgroundId);
    this.ui.setSelectedTimeOfDay(this.timeOfDayId, this.world.getActiveAtmosphere());
    this.ui.setBackgroundLocked(this.backgroundLockedByUser);
    this.ui.setTrafficCount(this.trafficVehicleCount);
    this.ui.setHapticsIntensity(this.hapticsIntensityPct);
    this.applyShowroomView('hero');
    this.ui.setMusicEnabled(this.audio.isMusicEnabled());
    const urlTouch = params.get('touch');
    if (urlTouch === '1') {
      this.ui.setTouchCockpitMode(true, true);
    } else if (urlTouch === '0') {
      this.ui.setTouchCockpitMode(false, true);
    }
    const urlHud = params.get('hud');
    if (params.get('cleanHud') === '1' || urlHud === 'clean' || urlHud === 'minimal') {
      this.ui.setMinimalHud(true);
    }
    const urlPov = params.get('pov');
    if (isValidDrivingCameraPov(urlPov)) {
      this.cameraPov = urlPov;
    }
    this.ui.setCameraPov(this.cameraPov, this.getActiveCar());
    this.checkVrSupport();

    window.addEventListener('keydown', this.handleGlobalKeyDown, {capture: true});
    window.addEventListener('pointerdown', this.handleFirstGesture, {passive: true});
    window.addEventListener('touchstart', this.handleFirstGesture, {passive: true});
    window.addEventListener('keydown', this.handleFirstGesture, {passive: true});
    document.addEventListener('visibilitychange', this.handleVisibilityAudioResume);
    window.addEventListener('pagehide', this.handlePageHideSuspend);
    window.addEventListener('pageshow', this.handleVisibilityAudioResume);
    if (renderer instanceof THREE.WebGLRenderer) {
      this.driverLookCanvas = renderer.domElement;
      this.driverLookCanvas.addEventListener('pointerdown', this.handleDriverLookStart);
      window.addEventListener('pointermove', this.handleDriverLookMove);
      window.addEventListener('pointerup', this.handleDriverLookEnd);
      window.addEventListener('pointercancel', this.handleDriverLookEnd);
      this.driverLookCanvas.addEventListener('dblclick', this.handleDriverLookReset);
    }

    const urlQuality = params.get('quality') as GraphicsQuality | null;
    const urlClutchAssist = params.get('clutchAssist');
    const urlHandedness = params.get('handedness') as TouchHandedness | null;
    const urlShifter = params.get('shifter') as TouchShifterMode | null;
    const urlSteerMode = params.get('steerMode') as TouchSteeringMode | null;
    const nextSettings: DrivingSettings = {...this.drivingSettings};
    if (
      urlQuality === 'auto' ||
      urlQuality === 'low' ||
      urlQuality === 'medium' ||
      urlQuality === 'high' ||
      urlQuality === 'ultra'
    ) {
      nextSettings.graphicsQuality = urlQuality;
    }
    if (urlClutchAssist === '1' || urlClutchAssist === '0') {
      nextSettings.clutchAssist = urlClutchAssist === '1';
    }
    if (urlHandedness === 'left' || urlHandedness === 'right') {
      nextSettings.touchHandedness = urlHandedness;
    }
    if (urlShifter === 'gate' || urlShifter === 'swipe') {
      nextSettings.touchShifterMode = urlShifter;
    }
    if (urlSteerMode === 'wheel' || urlSteerMode === 'buttons') {
      nextSettings.touchSteeringMode = urlSteerMode;
    }
    this.drivingSettings = clampDrivingSettings(nextSettings);
    this.setDrivingSettings(this.drivingSettings, false);
    this.handleViewportChange(this.displayManager.getSnapshot());
    this.openingSplash?.setProgress(0.92);

    if (!this.isSoftwareGl && renderer instanceof THREE.WebGLRenderer) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // non-fatal pre-warm fallback
      }
    }

    const urlPerf = params.get('perf');
    if (urlPerf === '0') {
      this.ui.setPerfMonitorOpen(false);
    } else if (urlPerf === '1') {
      this.ui.setPerfMonitorOpen(true);
    }

    if (this.initialLoadTimeMs === null) {
      this.initialLoadTimeMs = Math.max(1, Math.round(performance.now()));
    }

    this.openingSplash?.onFinish(() => {
      const musicEnabled = this.audio.syncMusicPreferenceFromStorage();
      this.ui.setMusicEnabled(musicEnabled);
    });

    // Only finish the opening screen after the title menu and core display
    // lifecycle have been initialized above.
    this.openingSplash?.complete();

    // Support ?autostart=1 for automated testing or instant launch
    if (params.get('autostart') === '1') {
      this.startSession(true);
      const urlTireRaw = params.get('tireCondition');
      if (urlTireRaw !== null) {
        const parsedTire = Number(urlTireRaw);
        if (Number.isFinite(parsedTire)) {
          this.drivetrain.tireConditionPct = Math.max(0, Math.min(100, parsedTire));
        }
      }
      const urlTireTempRaw = params.get('tireTemp');
      if (urlTireTempRaw !== null) {
        const parsedTemp = Number(urlTireTempRaw);
        if (Number.isFinite(parsedTemp)) {
          this.drivetrain.tireTempC = Math.max(0, Math.min(150, parsedTemp));
        }
      }
      const urlLookYaw = params.get('lookYaw');
      if (urlLookYaw !== null) {
        const parsedYaw = Number(urlLookYaw);
        if (Number.isFinite(parsedYaw)) {
          this.driverLookYaw = THREE.MathUtils.clamp(parsedYaw, -Math.PI, Math.PI);
        }
      }
      const urlLookPitch = params.get('lookPitch');
      if (urlLookPitch !== null) {
        const parsedPitch = Number(urlLookPitch);
        if (Number.isFinite(parsedPitch)) {
          this.driverLookPitch = THREE.MathUtils.clamp(parsedPitch, -0.95, 0.85);
        }
      }
      if (urlLookYaw !== null || urlLookPitch !== null) {
        this.syncRearCabinGlanceState();
        this.lockDriverCamera();
      }
    }
  }

  onSimulatorStarted(): void {
    this.lockDriverCamera();
    this.clearSimulatorRoom();
  }

  private handleFirstGesture = (): void => {
    this.audio.unlock();
    this.audio.preloadCar(this.getActiveCar());
  };

  private handleVisibilityAudioResume = (): void => {
    if (document.visibilityState === 'hidden') {
      this.audio.suspendForBackground();
    } else if (document.visibilityState === 'visible') {
      this.audio.resumeFromBackground(!this.audio.isMuted());
      if (this.gameState === 'playing') {
        this.audio.unlock();
        void this.displayManager?.ensureWakeLock();
      }
    }
  };

  private handlePageHideSuspend = (): void => {
    this.audio.suspendForBackground();
  };

  private handleVisibilityChange(hidden: boolean): void {
    if (hidden) {
      this.lastPerfFrameMs = 0;
      this.audio.suspendForBackground();
    } else {
      this.lastPerfFrameMs = performance.now();
      this.audio.resumeFromBackground(!this.audio.isMuted());
      if (this.gameState === 'playing') {
        this.audio.unlock();
      }
    }
  }

  private handleViewportChange(snapshot: DisplayViewportSnapshot): void {
    const renderer = xb.core?.renderer;
    const camera = xb.core?.camera;
    const isXr = Boolean(renderer?.xr?.isPresenting);

    if (!isXr) {
      if (renderer instanceof THREE.WebGLRenderer) {
        const dprCap = this.activeGfxConfig?.dprCap ?? 1.5;
        const effectiveDpr = Math.min(window.devicePixelRatio || 1, dprCap);
        renderer.setPixelRatio(effectiveDpr);
        renderer.setSize(snapshot.width, snapshot.height, false);
        this.postProcessing?.resize(snapshot.width, snapshot.height, effectiveDpr);
      }
      if (camera instanceof THREE.PerspectiveCamera && snapshot.height > 0) {
        const nextAspect = snapshot.width / snapshot.height;
        if (Math.abs(camera.aspect - nextAspect) > 0.002) {
          camera.aspect = nextAspect;
          camera.updateProjectionMatrix();
        }
      }
    }

    this.ui?.updateViewportLayout(snapshot);
    if (this.cameraInitialized) {
      this.lockDriverCamera(0.016);
    }
  }

  private handleDriverLookStart = (ev: PointerEvent): void => {
    if (this.gameState !== 'playing' || xb.core?.renderer?.xr?.isPresenting) return;
    if (ev.button !== 0 && ev.button !== 2) return;
    if (this.isDriverDragging && this.activeLookPointerId !== null) return;
    this.isDriverDragging = true;
    this.activeLookPointerId = ev.pointerId;
    this.driverDragLastX = ev.clientX;
    this.driverDragLastY = ev.clientY;
  };

  private handleDriverLookMove = (ev: PointerEvent): void => {
    if (!this.isDriverDragging || this.gameState !== 'playing') return;
    if (this.activeLookPointerId !== null && ev.pointerId !== this.activeLookPointerId) {
      return;
    }
    const dx = ev.clientX - this.driverDragLastX;
    const dy = ev.clientY - this.driverDragLastY;
    this.driverDragLastX = ev.clientX;
    this.driverDragLastY = ev.clientY;
    this.driverLookYaw = THREE.MathUtils.clamp(
      this.driverLookYaw - dx * 0.0042,
      -Math.PI,
      Math.PI
    );
    this.driverLookPitch = THREE.MathUtils.clamp(
      this.driverLookPitch - dy * 0.0036,
      -0.95,
      0.85
    );
    this.syncRearCabinGlanceState();
  };

  private handleDriverLookEnd = (ev?: PointerEvent): void => {
    if (
      ev &&
      this.activeLookPointerId !== null &&
      ev.pointerId !== this.activeLookPointerId
    ) {
      return;
    }
    this.isDriverDragging = false;
    this.activeLookPointerId = null;
  };

  private handleDriverLookReset = (): void => {
    if (this.gameState !== 'playing') return;
    this.driverLookYaw = 0;
    this.driverLookPitch = 0;
    this.rearCabinGlanceActive = false;
    this.ui?.setCabinGlance(false, this.getActiveCar());
  };

  private syncRearCabinGlanceState(): void {
    const isRear = Math.abs(this.driverLookYaw) > Math.PI * 0.55;
    if (isRear !== this.rearCabinGlanceActive) {
      this.rearCabinGlanceActive = isRear;
      this.ui?.setCabinGlance(isRear, this.getActiveCar());
    }
  }

  private syncActiveDrivingRigVisibility(): void {
    const inSession = this.gameState === 'playing' || this.gameState === 'paused';
    const isXr = Boolean(xb.core?.renderer?.xr?.isPresenting);
    const useExterior = inSession && !isXr && isExteriorCameraPov(this.cameraPov);
    if (useExterior) {
      this.playerCarRig.applyCar(
        this.getActiveCar(),
        this.previewCarDesign,
        this.previewCarPaint,
        this.previewCarWheels
      );
      this.playerCarRig.visible = true;
      this.cockpit.visible = false;
      this.world.setExteriorCameraActive(true);
    } else {
      this.playerCarRig.visible = false;
      this.cockpit.visible = inSession;
      this.world.setExteriorCameraActive(false);
    }
  }

  private setCameraPov(
    pov: DrivingCameraPov,
    persist = true,
    showToastMsg = true
  ): void {
    if (!isValidDrivingCameraPov(pov)) return;
    this.cameraPov = persist ? saveDrivingCameraPov(pov) : pov;
    this.driverLookYaw = 0;
    this.driverLookPitch = 0;
    this.chaseLagYawRad = 0;
    this.rearCabinGlanceActive = false;
    const car = this.getActiveCar();
    this.ui?.setCameraPov(this.cameraPov, car);
    this.ui?.setCabinGlance(false, car);
    this.syncActiveDrivingRigVisibility();
    this.lockDriverCamera(0.016, true);
    if (showToastMsg && (this.gameState === 'playing' || this.gameState === 'paused')) {
      const label = DRIVING_CAMERA_POV_LABELS[this.cameraPov];
      const msg =
        this.cameraPov === 'cockpit'
          ? `Camera POV: ${label} — inside driver cabin.`
          : `Camera POV: ${label} — exterior view of your ${car.shortName} (drag to orbit, [F] to switch).`;
      this.showToast(msg, 'info');
    }
  }

  private cycleCameraPov(): void {
    const next = getNextDrivingCameraPov(this.cameraPov);
    this.setCameraPov(next, true, true);
  }

  private toggleRearCabinGlance(): void {
    if (this.gameState !== 'playing') return;
    const car = this.getActiveCar();
    const isExterior = isExteriorCameraPov(this.cameraPov);
    this.rearCabinGlanceActive = !this.rearCabinGlanceActive;
    if (this.rearCabinGlanceActive) {
      this.driverLookYaw = isExterior ? Math.PI : Math.PI * 0.94;
      this.driverLookPitch = isExterior ? 0.04 : -0.06;
    } else {
      this.driverLookYaw = 0;
      this.driverLookPitch = 0;
    }
    this.ui?.setCabinGlance(this.rearCabinGlanceActive, car);
    this.lockDriverCamera(0.016, isExterior);
    if (this.rearCabinGlanceActive) {
      const label = isExterior
        ? 'Rear Look-Back'
        : getCarInteriorSpec(car).hasRearLounge
          ? 'Rear Lounge'
          : 'Rear Cabin';
      this.showToast(`${label} view — press [B] or double-click canvas to face forward.`, 'info');
    } else {
      this.showToast(isExterior ? 'Forward chase view.' : 'Forward driver view.', 'info');
    }
  }

  private clearSimulatorRoom(): void {
    const coreAny = xb.core as unknown as {
      scene?: {
        environmentRoot?: THREE.Group;
        clearEnvironment?: () => void;
      };
      simulator?: {
        simulatorScene?: {
          environmentRoot?: THREE.Group;
          clearEnvironment?: () => void;
        };
      };
    } | null;

    let cleared = false;
    const simScene = coreAny?.simulator?.simulatorScene;
    if (simScene?.environmentRoot?.visible) {
      simScene.environmentRoot.visible = false;
      simScene.clearEnvironment?.();
      cleared = true;
    }
    if (coreAny?.scene?.environmentRoot?.visible) {
      coreAny.scene.environmentRoot.visible = false;
      coreAny.scene.clearEnvironment?.();
      cleared = true;
    }
    if (cleared) {
      this.simulatorCleared = true;
      this.world.applyBackground(this.backgroundId);
      this.world.applyWeather(this.weatherId);
      this.refreshEnvironmentMap();
    }
  }

  onXRSessionStarted(): void {
    this.checkVrSupport();
    this.syncActiveDrivingRigVisibility();
  }

  private checkVrSupport(): void {
    const supported = Boolean(xb.core.webXRSessionManager?.isXRSupported?.());
    this.ui?.setVrSupported(supported);
  }

  private enterVR(): void {
    this.audio.unlock();
    xb.core.webXRSessionManager?.startSession?.();
  }

  private handleGlobalKeyDown = (event: KeyboardEvent): void => {
    if (this.ui?.isCalibrationOpen()) {
      if (event.code === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.ui.closeCalibrationModal();
      }
      return;
    }

    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (this.gameState === 'playing') {
        event.preventDefault();
        event.stopPropagation();
        this.togglePause();
        return;
      }
      if (this.gameState === 'paused') {
        event.preventDefault();
        event.stopPropagation();
        this.resumeSession();
        return;
      }
    }

    if (event.code === 'KeyB' && !event.repeat && this.gameState === 'playing') {
      const target = event.target as HTMLElement | null;
      if (
        !target ||
        (target.tagName !== 'INPUT' &&
          target.tagName !== 'SELECT' &&
          target.tagName !== 'TEXTAREA')
      ) {
        event.preventDefault();
        this.toggleRearCabinGlance();
        return;
      }
    }

    if (event.code === 'KeyF' && !event.repeat && this.gameState === 'playing') {
      const target = event.target as HTMLElement | null;
      if (
        !target ||
        (target.tagName !== 'INPUT' &&
          target.tagName !== 'SELECT' &&
          target.tagName !== 'TEXTAREA')
      ) {
        event.preventDefault();
        this.cycleCameraPov();
        return;
      }
    }

    if (this.gameState !== 'title') return;
    const target = event.target as HTMLElement | null;
    const isInput =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA');
    if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight') && !isInput) {
      event.preventDefault();
      this.cycleCar(event.code === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      if (
        target &&
        (isInput || target.tagName === 'BUTTON' || target.tagName === 'A')
      ) {
        return;
      }
      event.preventDefault();
      this.startSession();
    }
  };

  private getSavedDesignForCar(id: CarId): CarBodyDesignSelection {
    const saved = this.savedCarDesigns[id];
    if (saved) return {...saved};
    const car = CAR_PRESETS[id] ?? CAR_PRESETS[DEFAULT_CAR_ID];
    return getDefaultCarDesignSelection(car);
  }

  private getSavedPaintForCar(id: CarId): CarPaintSelection {
    const saved = this.savedCarPaints[id];
    if (saved) return {...saved};
    const car = CAR_PRESETS[id] ?? CAR_PRESETS[DEFAULT_CAR_ID];
    return getDefaultCarPaintSelection(car);
  }

  private getSavedWheelsForCar(id: CarId): CarWheelSelection {
    const saved = this.savedCarWheels[id];
    if (saved) return {...saved};
    const car = CAR_PRESETS[id] ?? CAR_PRESETS[DEFAULT_CAR_ID];
    return getDefaultCarWheelSelection(car);
  }

  private previewCarDesignOption(side: CarDesignSide, option: CarDesignOption): void {
    const car = this.getActiveCar();
    this.previewCarDesign = {...this.previewCarDesign, [side]: option};
    this.showroomStage.applyCar(
      car,
      this.previewCarDesign,
      this.previewCarPaint,
      this.previewCarWheels
    );
    this.ui.syncCarCustomizationState(
      car.id,
      this.previewCarDesign,
      this.getSavedDesignForCar(car.id),
      this.previewCarPaint,
      this.getSavedPaintForCar(car.id),
      this.previewCarWheels,
      this.getSavedWheelsForCar(car.id)
    );
    if (this.gameState === 'title') {
      this.applyShowroomView(side === 'front' ? 'hero' : 'rear');
      if (side === 'front') {
        this.showroomStage.setTurntableTarget(Math.PI - 0.58, false);
      }
    }
    this.haptics.triggerImpulse('click');
  }

  private applyCarDesignSelection(): void {
    const car = this.getActiveCar();
    const saved = saveCarDesignSelection(car, this.previewCarDesign);
    this.savedCarDesigns[car.id] = saved;
    this.previewCarDesign = {...saved};
    this.showroomStage.applyCar(car, saved, this.previewCarPaint, this.previewCarWheels);
    this.ui.syncCarCustomizationState(
      car.id,
      saved,
      saved,
      this.previewCarPaint,
      this.getSavedPaintForCar(car.id),
      this.previewCarWheels,
      this.getSavedWheelsForCar(car.id)
    );
    this.ui.syncCarDesign(
      car.id,
      true,
      saved,
      this.previewCarPaint,
      this.previewCarWheels
    );
    this.haptics.triggerImpulse('shift');
    const frontLabel = CAR_DESIGN_OPTION_LABELS[saved.front];
    const rearLabel = CAR_DESIGN_OPTION_LABELS[saved.rear];
    this.showToast(
      `Saved ${car.shortName} design: ${frontLabel} Front · ${rearLabel} Rear.`,
      'good'
    );
  }

  private selectCarPaintSelection(paint: CarPaintSelection): void {
    const car = this.getActiveCar();
    const saved = saveCarPaintSelection(car, paint);
    this.savedCarPaints[car.id] = saved;
    this.previewCarPaint = {...saved};
    this.showroomStage.setPaintPreview(car, saved, false);
    this.cockpit.applyPaintOnly(car, saved);
    this.ui.syncCarCustomizationState(
      car.id,
      this.previewCarDesign,
      this.getSavedDesignForCar(car.id),
      saved,
      saved,
      this.previewCarWheels,
      this.getSavedWheelsForCar(car.id)
    );
    if (this.paintThumbSyncTimer !== null) {
      window.clearTimeout(this.paintThumbSyncTimer);
    }
    const targetCarId = car.id;
    const targetDesign = {...this.previewCarDesign};
    const targetPaint = {...saved};
    const targetWheels = {...this.previewCarWheels};
    this.paintThumbSyncTimer = window.setTimeout(() => {
      this.paintThumbSyncTimer = null;
      this.ui?.syncCarDesign(targetCarId, true, targetDesign, targetPaint, targetWheels);
    }, 110);
  }

  private selectCarWheelSelection(wheels: CarWheelSelection): void {
    const car = this.getActiveCar();
    const prev = this.previewCarWheels;
    const saved = saveCarWheelSelection(car, wheels);
    this.savedCarWheels[car.id] = saved;
    this.previewCarWheels = {...saved};
    const geoChanged =
      prev.style !== saved.style ||
      prev.tireType !== saved.tireType ||
      prev.rimSize !== saved.rimSize;
    if (geoChanged) {
      this.showroomStage.applyCar(car, this.previewCarDesign, this.previewCarPaint, saved);
    } else {
      this.showroomStage.setWheelMaterialPreview(
        car,
        undefined,
        saved
      );
    }
    this.ui.syncCarCustomizationState(
      car.id,
      this.previewCarDesign,
      this.getSavedDesignForCar(car.id),
      this.previewCarPaint,
      this.getSavedPaintForCar(car.id),
      saved,
      saved
    );
    if (this.gameState === 'title' && this.showroomPreset === 'cabin') {
      this.applyShowroomView('profile');
    }
    if (this.wheelThumbSyncTimer !== null) {
      window.clearTimeout(this.wheelThumbSyncTimer);
    }
    const targetCarId = car.id;
    const targetDesign = {...this.previewCarDesign};
    const targetPaint = {...this.previewCarPaint};
    const targetWheels = {...saved};
    this.wheelThumbSyncTimer = window.setTimeout(() => {
      this.wheelThumbSyncTimer = null;
      this.ui?.syncCarDesign(targetCarId, true, targetDesign, targetPaint, targetWheels);
    }, 110);
  }

  private applyActiveShowroomBackground(refreshEnv = true): void {
    const selection = resolveShowroomBackgroundForCar(this.carId, this.showroomBgState);
    const aniso = this.activeGfxConfig?.maxAnisotropyCap ?? 4;
    this.showroomStage?.setShowroomBackground(selection, aniso);
    this.ui?.syncShowroomBackgroundState(this.carId, this.showroomBgState);
    if (refreshEnv && this.gameState === 'title') {
      this.refreshEnvironmentMap();
    }
  }

  private selectShowroomBackground(selection: CarShowroomBackgroundSelection): void {
    this.showroomBgState = saveShowroomBackgroundSelection(
      this.carId,
      selection,
      this.showroomBgState.scope
    );
    this.applyActiveShowroomBackground(true);
  }

  private selectShowroomBackgroundScope(scope: ShowroomBackgroundScope): void {
    const active = resolveShowroomBackgroundForCar(this.carId, this.showroomBgState);
    this.showroomBgState = saveShowroomBackgroundScope(scope, this.carId, active);
    this.applyActiveShowroomBackground(false);
    const car = this.getActiveCar();
    const spec = SHOWROOM_BACKGROUND_SPECS[active.id];
    this.showToast(
      scope === 'car'
        ? `${spec.label} saved specifically for ${car.shortName}.`
        : `${spec.label} applied to the whole garage.`,
      'info'
    );
  }

  private getActiveCar(): CarPreset {
    return CAR_PRESETS[this.carId];
  }

  private selectCar(id: CarId): void {
    const car = CAR_PRESETS[id];
    if (!car) return;
    this.carId = id;
    this.driveMode = getVehicleTechProfile(id).defaultDriveMode;
    this.world.setVehicleTechState(id, this.driveMode);
    this.input.setMaxForwardGear(getMaxForwardGear(car.id));
    const savedDesign = this.getSavedDesignForCar(id);
    const savedPaint = this.getSavedPaintForCar(id);
    const savedWheels = this.getSavedWheelsForCar(id);
    this.previewCarDesign = {...savedDesign};
    this.previewCarPaint = {...savedPaint};
    this.previewCarWheels = {...savedWheels};
    this.ui.setSelectedCar(id);
    this.cockpit.applyCar(car, savedPaint);
    if (this.playerCarRig?.visible) {
      this.playerCarRig.applyCar(
        car,
        this.previewCarDesign,
        this.previewCarPaint,
        this.previewCarWheels
      );
    }
    this.showroomStage.applyCar(
      car,
      this.previewCarDesign,
      this.previewCarPaint,
      this.previewCarWheels
    );
    this.ui.syncCarDesign(id, true, savedDesign, savedPaint, savedWheels);
    this.ui.syncCarCustomizationState(
      id,
      this.previewCarDesign,
      savedDesign,
      this.previewCarPaint,
      savedPaint,
      this.previewCarWheels,
      savedWheels
    );
    this.applyActiveShowroomBackground(this.gameState === 'title');
    this.audio.preloadCar(car);
    this.analytics.setContext(this.scenarioId, this.weatherId, id);
    if (this.gameState === 'title') {
      this.applyShowroomView(this.showroomPreset);
      this.syncWorldRaceConfig();
      this.ui.setRaceCompetitionState(this.raceModeId, this.raceDifficulty, this.raceProgression);
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
    }
    if (this.gameState === 'playing' || this.gameState === 'paused') {
      const prevDistanceM = this.drivetrain.distanceM;
      const keepRunning =
        this.scenarioId !== 'tutorial' || this.tutorialProgress.stepIndex >= 1;
      this.drivetrain = createInitialDrivetrainState(keepRunning, car);
      this.drivetrain.driveMode = this.driveMode;
      this.drivetrain.handlingPreset = this.handlingPreset;
      this.drivetrain.tcsEnabled = this.tcsEnabled;
      this.drivetrain.autoRevMatchEnabled = this.autoRevMatchEnabled;
      this.drivetrain.distanceM = prevDistanceM;
      this.prevStalled = false;
      this.prevGear = this.drivetrain.gear;
      resetClutchAssistTracker(this.clutchAssistTracker, this.drivetrain.gear);
      resetShiftShake(this.shiftShake);
      this.rearCabinGlanceActive = false;
      this.driverLookYaw = 0;
      this.driverLookPitch = 0;
      this.input.resetControls();
      this.ui.resetHudControls();
      this.ui.setCabinGlance(false, car);
      this.ui.syncVehicleTechControls(this.drivetrain, car);
      if (Math.abs(this.world.currentGradeRad) > 0.025) {
        this.input.setHandbrake(true);
      }
      if (this.gameState === 'playing') {
        const tech = getVehicleTechProfile(id);
        this.showToast(
          `Switched to ${car.name} (${tech.layout} · ${DRIVE_MODE_PRESETS[this.driveMode].shortLabel} · ${car.powerHp} hp).`,
          'good'
        );
      }
    }
  }

  private cycleCar(delta: -1 | 1 = 1): void {
    const idx = CAR_ORDER.indexOf(this.carId);
    const baseIdx = idx >= 0 ? idx : 0;
    const next = CAR_ORDER[(baseIdx + delta + CAR_ORDER.length) % CAR_ORDER.length];
    this.selectCar(next);
  }

  private cycleDriveMode(): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.driveMode = getNextDriveMode(this.driveMode);
    this.drivetrain.driveMode = this.driveMode;
    const car = this.getActiveCar();
    this.world.setVehicleTechState(car.id, this.driveMode);
    this.ui.syncVehicleTechControls(this.drivetrain, car);
    this.haptics.triggerImpulse('shift');
    const modeLabel = DRIVE_MODE_PRESETS[this.driveMode].label;
    const desc =
      this.driveMode === 'track'
        ? 'Sharp throttle, active aero bias, relaxed TCS slip.'
        : this.driveMode === 'comfort'
          ? 'Smooth throttle map, peak hybrid regen & stability.'
          : 'Balanced boost, aero & steering response.';
    this.showToast(`Drive Mode: ${modeLabel} — ${desc}`, 'info');
  }

  private toggleTcs(): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.tcsEnabled = !this.tcsEnabled;
    this.drivetrain.tcsEnabled = this.tcsEnabled;
    this.ui.syncVehicleTechControls(this.drivetrain, this.getActiveCar());
    this.showToast(
      this.tcsEnabled
        ? 'Traction Control (TCS) Enabled — wheelspin modulated.'
        : 'Traction Control (TCS) OFF — raw wheel torque!',
      this.tcsEnabled ? 'good' : 'warn'
    );
  }

  private toggleAutoRevMatch(): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.autoRevMatchEnabled = !this.autoRevMatchEnabled;
    this.drivetrain.autoRevMatchEnabled = this.autoRevMatchEnabled;
    this.ui.syncVehicleTechControls(this.drivetrain, this.getActiveCar());
    this.showToast(
      this.autoRevMatchEnabled
        ? 'Auto Rev-Match ON — throttle automatically blips on downshifts.'
        : 'Auto Rev-Match OFF — manual heel-and-toe control.',
      'info'
    );
  }

  private cycleHandlingPreset(): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.handlingPreset = getNextHandlingPreset(this.handlingPreset);
    this.drivetrain.handlingPreset = this.handlingPreset;
    this.world.setHandlingPreset(this.handlingPreset);
    this.ui.syncVehicleTechControls(this.drivetrain, this.getActiveCar());
    this.haptics.triggerImpulse('shift');
    const profile = HANDLING_PRESETS[this.handlingPreset];
    this.showToast(`Handling: ${profile.label} — ${profile.description}`, 'info');
  }

  private getScenarioMatchedBackground(id: ScenarioId): BackgroundId {
    if (id === 'race') {
      return RACE_TRACK_PRESETS[this.raceTrackId].defaultBackgroundId;
    }
    return SCENARIO_DEFAULT_BACKGROUNDS[id];
  }

  private selectScenario(id: ScenarioId): void {
    this.scenarioId = id;
    this.ui.setSelectedScenario(id);
    this.analytics.setContext(id, this.weatherId, this.carId);
    if (!this.backgroundLockedByUser) {
      this.backgroundId = this.getScenarioMatchedBackground(id);
      this.ui.setSelectedBackground(this.backgroundId);
      if (this.gameState === 'title') {
        this.world.setEnvironmentConfig(this.backgroundId, this.timeOfDayId, this.weatherId, false);
      }
    }
    if (this.gameState === 'title') {
      this.syncWorldRaceConfig(false);
      this.world.applyScenario(id);
      this.refreshEnvironmentMap();
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
      return;
    }
    if (this.gameState === 'playing' || this.gameState === 'paused') {
      this.resetSessionState();
      if (this.gameState === 'paused') {
        this.resumeSession();
      }
      if (id !== 'tutorial') {
        attemptIgnition(this.drivetrain, 1.0, true, this.getActiveCar());
      }
      const label =
        id === 'race'
          ? `${getRaceModeSpec(this.raceModeId).name} · ${RACE_TRACK_PRESETS[this.raceTrackId].shortName}`
          : SCENARIO_PRESETS[id].title;
      this.showToast(`Loaded ${label}.`, 'info');
    }
  }

  private getActiveRaceModeOptions() {
    const modeSpec = getRaceModeSpec(this.raceModeId);
    return {
      modeId: this.raceModeId,
      difficulty: this.raceDifficulty,
      seriesRound: modeSpec.isSeries ? this.activeSeriesRound : 1,
      seriesTotalRounds: modeSpec.totalRounds ?? 1,
      seriesPoints: this.raceModeId === 'tournament' ? this.activeSeriesPoints : 0,
    };
  }

  private syncWorldRaceConfig(applyNow = true): void {
    this.world.setRaceConfig(
      this.raceTrackId,
      this.raceOpponentClass,
      this.carId,
      this.raceLapsOverride,
      this.getActiveRaceModeOptions(),
      applyNow
    );
  }

  private syncSeriesStateFromProgression(applyTournamentTrack = false): void {
    if (this.raceModeId === 'showdown_1v1') {
      this.activeSeriesRound = Math.max(1, Math.min(3, this.raceProgression.showdownRound || 1));
      this.activeSeriesPoints = 0;
      return;
    }
    if (this.raceModeId === 'tournament') {
      const tourn = this.raceProgression.tournament;
      if (tourn.active) {
        this.activeSeriesRound = Math.max(1, Math.min(3, tourn.round || 1));
        this.activeSeriesPoints = Math.max(0, tourn.points || 0);
        this.activeTournamentTracks =
          tourn.trackOrder?.length === 3
            ? [...tourn.trackOrder]
            : buildTournamentTrackSequence(this.raceTrackId);
        if (applyTournamentTrack) {
          const roundTrack = this.activeTournamentTracks[this.activeSeriesRound - 1];
          if (roundTrack && RACE_TRACK_PRESETS[roundTrack]) {
            this.raceTrackId = roundTrack;
            this.ui?.setSelectedRaceTrack(roundTrack);
            if (!this.backgroundLockedByUser && this.scenarioId === 'race') {
              this.backgroundId = RACE_TRACK_PRESETS[roundTrack].defaultBackgroundId;
              this.ui?.setSelectedBackground(this.backgroundId);
            }
          }
        }
      } else {
        this.activeSeriesRound = 1;
        this.activeSeriesPoints = 0;
        this.activeTournamentTracks = buildTournamentTrackSequence(this.raceTrackId);
      }
      return;
    }
    this.activeSeriesRound = 1;
    this.activeSeriesPoints = 0;
  }

  private selectRaceMode(modeId: RaceModeId): void {
    if (!isValidRaceModeId(modeId)) return;
    this.raceModeId = modeId;
    this.syncSeriesStateFromProgression(true);
    this.ui.setRaceCompetitionState(this.raceModeId, this.raceDifficulty, this.raceProgression);
    const activePlay = this.gameState === 'playing' || this.gameState === 'paused';
    this.syncWorldRaceConfig(!activePlay);
    if (activePlay) {
      this.resetSessionState();
      if (this.gameState === 'paused') {
        this.resumeSession();
      }
      attemptIgnition(this.drivetrain, 1.0, true, this.getActiveCar());
      this.showToast(`${getRaceModeSpec(modeId).name} ready!`, 'info');
    } else {
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
    }
  }

  private selectRaceDifficulty(difficulty: RaceDifficulty): void {
    if (!isValidRaceDifficulty(difficulty)) return;
    this.raceDifficulty = difficulty;
    this.ui.setRaceCompetitionState(this.raceModeId, this.raceDifficulty, this.raceProgression);
    const activePlay = this.gameState === 'playing' || this.gameState === 'paused';
    this.syncWorldRaceConfig(!activePlay);
    if (activePlay) {
      this.resetSessionState();
      if (this.gameState === 'paused') {
        this.resumeSession();
      }
      attemptIgnition(this.drivetrain, 1.0, true, this.getActiveCar());
      this.showToast(`Difficulty set to ${RACE_DIFFICULTY_SPECS[difficulty].label}.`, 'info');
    } else {
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
    }
  }

  private advanceRaceSeries(): void {
    const modeSpec = getRaceModeSpec(this.raceModeId);
    if (!modeSpec.isSeries) {
      this.startSession();
      return;
    }
    const snap = this.world.getRaceSnapshot();
    const totalRnds = modeSpec.totalRounds ?? 3;
    const nextRound = Math.min(totalRnds, (snap?.seriesRound ?? this.activeSeriesRound) + 1);
    this.activeSeriesRound = nextRound;
    this.activeSeriesPoints = snap?.seriesPoints ?? this.activeSeriesPoints;
    if (this.raceModeId === 'tournament') {
      const nextTrack = this.activeTournamentTracks[nextRound - 1] ?? this.raceTrackId;
      this.raceTrackId = nextTrack;
      this.ui.setSelectedRaceTrack(nextTrack);
      if (!this.backgroundLockedByUser) {
        this.backgroundId = RACE_TRACK_PRESETS[nextTrack].defaultBackgroundId;
        this.ui.setSelectedBackground(this.backgroundId);
      }
    }
    this.ui.setRaceCompetitionState(
      this.raceModeId,
      this.raceDifficulty,
      this.raceProgression
    );
    this.startSession(
      false,
      true,
      `${modeSpec.name} · Round ${this.activeSeriesRound} of ${totalRnds}!`
    );
  }

  private selectRaceTrack(trackId: RaceTrackId): void {
    if (!RACE_TRACK_PRESETS[trackId]) return;
    this.raceTrackId = trackId;
    const nextOrder = buildTournamentTrackSequence(trackId);
    if (this.raceModeId === 'tournament') {
      const scheduledTrack =
        this.raceProgression.tournament.trackOrder[this.activeSeriesRound - 1];
      if (this.raceProgression.tournament.active && trackId !== scheduledTrack) {
        this.raceProgression.tournament = {
          active: false,
          round: 1,
          totalRounds: 3,
          points: 0,
          trackOrder: nextOrder,
        };
        saveRaceProgression(this.raceProgression);
      }
      if (this.raceProgression.tournament.active) {
        this.activeSeriesRound = Math.max(1, Math.min(3, this.raceProgression.tournament.round || 1));
        this.activeSeriesPoints = Math.max(0, this.raceProgression.tournament.points || 0);
        this.activeTournamentTracks =
          this.raceProgression.tournament.trackOrder?.length === 3
            ? [...this.raceProgression.tournament.trackOrder]
            : nextOrder;
      } else {
        this.activeSeriesRound = 1;
        this.activeSeriesPoints = 0;
        this.activeTournamentTracks = nextOrder;
      }
    } else if (!this.raceProgression.tournament.active) {
      this.activeTournamentTracks = nextOrder;
    }
    this.ui.setSelectedRaceTrack(trackId);
    const activePlay = this.gameState === 'playing' || this.gameState === 'paused';
    if (!this.backgroundLockedByUser && this.scenarioId === 'race') {
      this.backgroundId = RACE_TRACK_PRESETS[trackId].defaultBackgroundId;
      this.ui.setSelectedBackground(this.backgroundId);
      if (!activePlay) {
        this.world.setEnvironmentConfig(this.backgroundId, this.timeOfDayId, this.weatherId, false);
      }
    }
    this.ui.setRaceCompetitionState(this.raceModeId, this.raceDifficulty, this.raceProgression);
    this.syncWorldRaceConfig(!activePlay);
    if (activePlay) {
      this.resetSessionState();
      if (this.gameState === 'paused') {
        this.resumeSession();
      }
      attemptIgnition(this.drivetrain, 1.0, true, this.getActiveCar());
      const preset = RACE_TRACK_PRESETS[trackId];
      this.showToast(
        `${preset.shortName} (${preset.realLengthKm.toFixed(2)} km) — Grid lined up!`,
        'info'
      );
    } else {
      if (!this.backgroundLockedByUser && this.scenarioId === 'race') {
        this.refreshEnvironmentMap();
      }
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
    }
  }

  private selectRaceOpponentClass(cls: RaceOpponentClass): void {
    this.raceOpponentClass = cls;
    this.ui.setSelectedRaceOpponentClass(cls);
    const activePlay = this.gameState === 'playing' || this.gameState === 'paused';
    this.syncWorldRaceConfig(!activePlay);
    if (activePlay) {
      this.resetSessionState();
      if (this.gameState === 'paused') {
        this.resumeSession();
      }
      attemptIgnition(this.drivetrain, 1.0, true, this.getActiveCar());
      const clsLabel = cls === 'mixed' ? 'Mixed Grid (All Classes)' : cls;
      this.showToast(`AI Grid set to ${clsLabel} rivals.`, 'info');
    } else {
      this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
    }
  }

  private selectWeather(id: WeatherId): void {
    this.weatherId = id;
    this.ui.setSelectedWeather(id);
    this.world.applyWeather(id);
    this.ui.setSelectedTimeOfDay(this.timeOfDayId, this.world.getActiveAtmosphere());
    this.refreshEnvironmentMap();
    this.analytics.setContext(this.scenarioId, this.weatherId, this.carId);
    if (this.gameState === 'playing') {
      this.showToast(WEATHER_PRESETS[id].advisory, 'info');
    }
  }

  private selectBackground(id: BackgroundId, userInitiated = false): void {
    if (!BACKGROUND_PRESETS[id]) return;
    if (userInitiated) {
      this.backgroundLockedByUser = true;
      this.ui.setBackgroundLocked(true);
    }
    this.backgroundId = id;
    this.ui.setSelectedBackground(id);
    this.world.applyBackground(id);
    this.ui.setSelectedTimeOfDay(this.timeOfDayId, this.world.getActiveAtmosphere());
    this.refreshEnvironmentMap();
    if (this.gameState === 'playing') {
      const preset = BACKGROUND_PRESETS[id];
      this.showToast(`Environment: ${preset.label} (${preset.subtitle})`, 'info');
    }
  }

  private selectTimeOfDay(id: TimeOfDayId): void {
    if (!TIME_OF_DAY_PRESETS[id]) return;
    this.timeOfDayId = id;
    this.world.applyTimeOfDay(id);
    const atm = this.world.getActiveAtmosphere();
    this.ui.setSelectedTimeOfDay(id, atm);
    this.refreshEnvironmentMap();
    if (this.gameState === 'playing') {
      const preset = TIME_OF_DAY_PRESETS[id];
      this.showToast(
        id === 'auto'
          ? `Sun synced to biome (${atm.solarClockLabel} · ${atm.sunKelvin}K)`
          : `Sun: ${preset.label} · ${atm.solarClockLabel} (${atm.sunKelvin}K)`,
        'info'
      );
    }
  }

  private resetAutoSky(): void {
    this.backgroundLockedByUser = false;
    this.ui.setBackgroundLocked(false);
    this.timeOfDayId = 'auto';
    this.world.applyTimeOfDay('auto');
    this.selectBackground(this.getScenarioMatchedBackground(this.scenarioId), false);
    if (this.gameState === 'playing') {
      this.showToast('Sky & solar cycle synced to training scenario.', 'info');
    }
  }

  private setTrafficDensity(count: number): void {
    const next = clampTrafficVehicleCount(count, MAX_TRAFFIC_VEHICLES);
    this.trafficVehicleCount = next;
    this.world.setTrafficVehicleCount(next);
    this.ui.setTrafficCount(next);
  }

  private setHapticsIntensity(pct: number): void {
    const next = saveHapticIntensityPercent(clampHapticIntensityPercent(pct));
    this.hapticsIntensityPct = next;
    this.haptics.setIntensityPercent(next);
    this.ui.setHapticsIntensity(next);
  }

  private copyInputs(dst: ControlInputs, src: ControlInputs): ControlInputs {
    dst.throttle = src.throttle;
    dst.brake = src.brake;
    dst.clutchDepressed = src.clutchDepressed;
    dst.steer = src.steer;
    dst.requestedGear = src.requestedGear;
    dst.handbrake = src.handbrake;
    dst.turnSignal = src.turnSignal;
    return dst;
  }

  private applyResolvedGraphicsConfig(
    gfx: ResolvedGraphicsConfig,
    isRuntimeAdaptation = false
  ): void {
    const prev = this.activeGfxConfig;
    this.activeGfxConfig = gfx;
    const renderer = xb.core?.renderer;
    const scene = xb.core?.scene;
    if (renderer instanceof THREE.WebGLRenderer) {
      if (!prev || Math.abs(prev.dprCap - gfx.dprCap) > 0.005) {
        const nativeDpr =
          typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const effectiveDpr = Math.min(nativeDpr, gfx.dprCap);
        renderer.setPixelRatio(effectiveDpr);
        const snap = this.displayManager?.getSnapshot();
        if (snap) {
          this.postProcessing?.resize(snap.width, snap.height, effectiveDpr);
        }
      }
      if (renderer.shadowMap.enabled !== gfx.shadowsEnabled) {
        renderer.shadowMap.enabled = gfx.shadowsEnabled;
        renderer.shadowMap.needsUpdate = true;
      } else if (!isRuntimeAdaptation) {
        renderer.shadowMap.needsUpdate = true;
      }
    }
    this.syncBloomProfile();
    if (scene && 'environmentIntensity' in scene) {
      (scene as THREE.Scene).environmentIntensity = gfx.reflectionScale;
    }

    if (!isRuntimeAdaptation || this.gameState === 'title') {
      this.showroomStage?.setGraphicsProfile(gfx.tier);
    }
    this.playerCarRig?.setGraphicsProfile(gfx.tier);
    this.world?.applyGraphicsConfig(gfx, isRuntimeAdaptation);
    this.cockpit?.setRedrawIntervalMs(gfx.dashRedrawIntervalMs);
    if (!isRuntimeAdaptation || (prev && prev.maxAnisotropyCap !== gfx.maxAnisotropyCap)) {
      this.cockpit?.setMaxAnisotropy(gfx.maxAnisotropyCap);
    }
    this.cockpit?.setGraphicsProfile(
      gfx.cockpitLightBudget,
      gfx.cockpitDetailShadows,
      gfx.reflectionScale
    );
  }

  private syncBloomProfile(): void {
    const isShowroom = this.gameState === 'title';
    const atm = !isShowroom ? this.world?.getActiveAtmosphere() : undefined;
    const stageAtm = isShowroom ? this.showroomStage?.getActiveSceneAtmosphere() : undefined;
    const nightFactor = isShowroom
      ? (stageAtm?.spec.nightFactor ?? 0)
      : (atm?.nightFactor ?? 0);
    const fogBlend = atm?.fogBlend ?? 0.08;
    const tier = this.activeGfxConfig?.tier ?? 'high';
    if (
      this.lastBloomIsShowroom === isShowroom &&
      Math.abs(this.lastBloomNightFactor - nightFactor) < 0.001 &&
      this.lastBloomWeatherId === this.weatherId &&
      Math.abs(this.lastBloomFogBlend - fogBlend) < 0.001 &&
      this.lastBloomTier === tier &&
      this.lastBloomIsSoftwareGl === this.isSoftwareGl
    ) {
      return;
    }
    this.lastBloomIsShowroom = isShowroom;
    this.lastBloomNightFactor = nightFactor;
    this.lastBloomWeatherId = this.weatherId;
    this.lastBloomFogBlend = fogBlend;
    this.lastBloomTier = tier;
    this.lastBloomIsSoftwareGl = this.isSoftwareGl;
    const profile = computeBloomProfile({
      isShowroom,
      nightFactor,
      weatherId: this.weatherId,
      fogBlend,
      tier,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.bloomActive = profile.enabled;
    this.postProcessing?.setProfile(profile);
  }

  private setDrivingSettings(next: DrivingSettings, persist = true): void {
    let clamped = persist
      ? saveDrivingSettings(next)
      : clampDrivingSettings(next);

    // Mobile Ultra always keeps adaptive frame-time protection enabled. This
    // prevents a saved "adaptive off" preference from locking the Mali-G57 class
    // phone into a GPU-heavy preset when traffic, weather or heat increases load.
    if (detectMobileOrTabletDevice() && clamped.graphicsQuality === 'ultra' && !clamped.adaptiveGraphics) {
      clamped = {...clamped, adaptiveGraphics: true};
      if (persist) saveDrivingSettings(clamped);
    }
    this.drivingSettings = clamped;

    const baseGfx = resolveGraphicsConfig(clamped.graphicsQuality, {
      isSoftwareGl: this.isSoftwareGl,
      gpuRenderer: getDetectedWebGLRendererName(),
    });
    if (!this.adaptiveController) {
      this.adaptiveController = new AdaptiveGraphicsController(
        baseGfx,
        clamped.adaptiveGraphics
      );
    } else {
      this.adaptiveController.setBaseline(baseGfx, clamped.adaptiveGraphics);
    }
    this.perfTracker.reset();
    this.lastPerfFrameMs = 0;
    this.lastAdaptiveEvalMs = 0;
    this.adaptiveDownscaleNotified = false;
    this.criticalModeNotified = false;
    this.applyResolvedGraphicsConfig(
      this.adaptiveController.getCurrentConfig(),
      false
    );

    this.world?.setPhysicsTuning(
      clamped.tireGripMultiplier,
      clamped.driftStrength,
      clamped.steeringSensitivity
    );
    this.input?.setSteeringSensitivity(clamped.steeringSensitivity);
    this.ui?.setDrivingSettings(clamped);
  }

  private scheduleSoftwarePacedLoop(): void {
    const renderer = xb.core?.renderer;
    if (
      !shouldStartSoftwareRenderLoop({
        isSoftwareGl: this.isSoftwareGl,
        loopActive: this.softwareLoopActive,
        isDisposed: this.isDisposed,
        rendererAvailable: renderer instanceof THREE.WebGLRenderer,
        xrPresenting: Boolean(renderer?.xr?.isPresenting),
      })
    ) {
      return;
    }
    // Set this only after checking the renderer. An early init race used to
    // leave the flag stuck true and permanently prevent a later retry.
    if (!(renderer instanceof THREE.WebGLRenderer)) return;
    this.softwareLoopActive = true;
    renderer.setAnimationLoop(null);

    const afterDraw = (cb: () => void) => {
      if (this.isDisposed) return;
      let gl: WebGL2RenderingContext;
      let sync: WebGLSync | null = null;
      try {
        gl = renderer.getContext() as WebGL2RenderingContext;
        sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? null;
        gl.flush?.();
      } catch {
        // Context loss or a driver without fence support must not kill the
        // software-paced loop; use a conservative timer until GL recovers.
        this.softwareFrameTimer = window.setTimeout(cb, 80);
        return;
      }
      if (!sync) {
        this.softwareFrameTimer = window.setTimeout(cb, 80);
        return;
      }
      const fence = sync;
      const pollStartedMs = performance.now();
      const releaseSync = () => {
        try {
          gl.deleteSync(fence);
        } catch {
          // The context may have been lost while the fence was pending.
        }
      };
      const poll = () => {
        if (this.isDisposed) {
          releaseSync();
          return;
        }
        let state: number;
        try {
          state = gl.getSyncParameter(fence, gl.SYNC_STATUS) as number;
        } catch {
          releaseSync();
          this.softwareFrameTimer = window.setTimeout(cb, 80);
          return;
        }
        if (state === gl.UNSIGNALED && performance.now() - pollStartedMs < 200) {
          this.softwareFrameTimer = window.setTimeout(poll, 5);
        } else {
          releaseSync();
          this.softwareFrameTimer = window.setTimeout(cb, 80);
        }
      };
      this.softwareFrameTimer = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.isDisposed) return;
      requestAnimationFrame((now) => {
        if (this.isDisposed) return;
        const coreAny = xb.core as unknown as {
          update?: (time: number, frame?: XRFrame) => void;
        };
        try {
          coreAny.update?.(now);
        } finally {
          afterDraw(tick);
        }
      });
    };

    afterDraw(tick);
  }

  private refreshEnvironmentMap(): void {
    const renderer = xb.core?.renderer;
    const scene = xb.core?.scene;
    const isShowroom = this.gameState === 'title';

    if (isShowroom) {
      const stageAtm = this.showroomStage?.getActiveSceneAtmosphere();
      if (stageAtm) {
        this.showroomStage?.setShadowContext(
          stageAtm.spec.nightFactor,
          true,
          stageAtm.spec.keyLightHex
        );
        if (scene) {
          if (scene.background instanceof THREE.Color) {
            scene.background.setHex(stageAtm.spec.sceneBgHex);
          } else {
            scene.background = new THREE.Color(stageAtm.spec.sceneBgHex);
          }
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.setHex(stageAtm.spec.fogColorHex);
            scene.fog.density = stageAtm.spec.fogDensity;
          } else {
            scene.fog = new THREE.FogExp2(
              stageAtm.spec.fogColorHex,
              stageAtm.spec.fogDensity
            );
          }
        }
        if (!(renderer instanceof THREE.WebGLRenderer) || !scene) return;
        const cacheKey = `showroom:${stageAtm.envCacheKey}`;
        const cached = this.envCache.get(cacheKey);
        if (cached) {
          scene.environment = cached;
          return;
        }
        // The default cyclorama has a dedicated HDRI too: use its studio softbox,
        // rim-strip, and floor-bounce reflections just like every other showroom preset.
        const nextEnv = createShowroomBackgroundEnvMap(renderer, scene, stageAtm.spec);
        if (nextEnv) {
          this.envCache.set(cacheKey, nextEnv);
        }
        return;
      }
    }

    const atm = this.world.getActiveAtmosphere();
    this.showroomStage?.setShadowContext(
      atm.nightFactor,
      isShowroom,
      atm.sunHex
    );
    if (!(renderer instanceof THREE.WebGLRenderer) || !scene) return;

    const cacheKey = isShowroom
      ? 'studio'
      : `${atm.zenithHex}_${atm.horizonHex}_${atm.groundHex}_${atm.sunHex}_${atm.nightFactor.toFixed(2)}`;
    const cached = this.envCache.get(cacheKey);
    if (cached) {
      scene.environment = cached;
      return;
    }

    const nextEnv = isShowroom
      ? createStudioCycloramaEnvMap(renderer, scene)
      : createSkyEnvironmentMap(
          renderer,
          scene,
          atm.zenithHex,
          atm.horizonHex,
          atm.groundHex,
          atm.sunHex,
          atm.nightFactor
        );
    if (nextEnv) {
      this.envCache.set(cacheKey, nextEnv);
    }
  }

  private cycleWeather(): void {
    const idx = WEATHER_ORDER.indexOf(this.weatherId);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    this.selectWeather(next);
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === 'undefined' || document.hidden) {
        window.setTimeout(resolve, 16);
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      requestAnimationFrame(done);
      window.setTimeout(done, 40);
    });
  }

  private commitPendingDesignIfModified(): void {
    const car = this.getActiveCar();
    const saved = this.getSavedDesignForCar(car.id);
    if (!designsEqual(this.previewCarDesign, saved)) {
      const committed = saveCarDesignSelection(car, this.previewCarDesign);
      this.savedCarDesigns[car.id] = committed;
      this.previewCarDesign = {...committed};
      this.ui?.syncCarDesign(
        car.id,
        true,
        committed,
        this.previewCarPaint,
        this.previewCarWheels
      );
    }
  }

  private startSession(
    fromAutostart = false,
    preserveSeries = false,
    customToast?: string
  ): void {
    if (!preserveSeries) {
      this.syncSeriesStateFromProgression(true);
    }
    this.lastRaceReward = null;
    if (!fromAutostart || navigator.userActivation?.hasBeenActive) {
      this.audio.unlock();
    }
    this.audio.stopShowroomEnginePreview();
    this.commitPendingDesignIfModified();

    if (fromAutostart) {
      this.finishStartSessionSync(true, customToast);
      return;
    }
    void this.runStagedStartSession(customToast);
  }

  private async runStagedStartSession(customToast?: string): Promise<void> {
    const epoch = ++this.transitionEpoch;
    const car = this.getActiveCar();
    const scenarioLabel =
      this.scenarioId === 'race'
        ? `${RACE_TRACK_PRESETS[this.raceTrackId].shortName} · ${getRaceModeSpec(this.raceModeId).name}`
        : SCENARIO_PRESETS[this.scenarioId].title;

    this.ui?.showTransitionLoader(
      car.shortName,
      `Unloading showroom & preparing ${scenarioLabel}...`,
      0.24
    );
    await this.yieldFrame();
    if (epoch !== this.transitionEpoch || this.isDisposed) return;

    this.showroomStage.visible = false;
    this.showroomStage.releaseTransientCaches();
    this.ui?.showTransitionLoader(
      car.shortName,
      `Building ${scenarioLabel} & cockpit...`,
      0.58
    );
    await this.yieldFrame();
    if (epoch !== this.transitionEpoch || this.isDisposed) return;

    this.resetSessionState(true);
    this.ui?.showTransitionLoader(car.shortName, 'Syncing audio & telemetry...', 0.9);
    await this.yieldFrame();
    if (epoch !== this.transitionEpoch || this.isDisposed) return;

    this.finalizeStartSessionPostReset(false, customToast);
    this.ui?.hideTransitionLoader();
  }

  private finishStartSessionSync(fromAutostart: boolean, customToast?: string): void {
    ++this.transitionEpoch;
    this.showroomStage.visible = false;
    this.showroomStage.releaseTransientCaches();
    this.resetSessionState(true);
    this.finalizeStartSessionPostReset(fromAutostart, customToast);
    this.ui?.hideTransitionLoader();
  }

  private finalizeStartSessionPostReset(
    fromAutostart: boolean,
    customToast?: string
  ): void {
    this.perfTracker.reset();
    this.lastPerfFrameMs = 0;
    this.gameState = 'playing';
    this.ui.setGameState('playing');
    this.displayManager?.setGameState('playing');
    if (!fromAutostart && this.displayManager?.getSnapshot().isTouchDevice) {
      void this.displayManager.enterImmersiveLandscape();
    }
    this.syncActiveDrivingRigVisibility();
    const activeAtm = this.world.getActiveAtmosphere();
    this.showroomStage.setShadowContext(activeAtm.nightFactor, false, activeAtm.sunHex);
    this.input.setActive(true);
    this.lockDriverCamera(0.016, true);

    const car = this.getActiveCar();
    this.audio.preloadCar(car);
    if (this.scenarioId !== 'tutorial') {
      attemptIgnition(this.drivetrain, 1.0, true, car);
      const raceToast =
        customToast ??
        (this.scenarioId === 'race'
          ? `${getRaceModeSpec(this.raceModeId).name} · ${RACE_TRACK_PRESETS[this.raceTrackId].shortName}: ${getRaceModeSpec(this.raceModeId).rules}`
          : `${car.shortName}: ${WEATHER_PRESETS[this.weatherId].advisory}`);
      this.showToast(raceToast, customToast ? 'good' : 'info');
    } else {
      this.showToast(
        customToast ??
          `${car.shortName} ready — Hold Clutch (Shift/C) or verify N, then press Ignition [I].`,
        customToast ? 'good' : 'info'
      );
    }
  }

  private resetSessionState(exitShowroom = false): void {
    this.perfTracker.reset();
    this.lastPerfFrameMs = 0;
    const engineStartsRunning = false;
    const car = this.getActiveCar();
    this.driveMode = getVehicleTechProfile(car.id).defaultDriveMode;
    this.drivetrain = createInitialDrivetrainState(engineStartsRunning, car);
    this.drivetrain.driveMode = this.driveMode;
    this.drivetrain.handlingPreset = this.handlingPreset;
    this.drivetrain.tcsEnabled = this.tcsEnabled;
    this.drivetrain.autoRevMatchEnabled = this.autoRevMatchEnabled;
    this.prevStalled = false;
    this.prevRaceFinished = false;
    this.prevRaceLightsLit = 0;
    this.prevRaceStarted = false;
    this.lastRaceReward = null;
    this.prevGear = this.drivetrain.gear;
    resetClutchAssistTracker(this.clutchAssistTracker, this.drivetrain.gear);
    resetShiftShake(this.shiftShake);
    this.rearCabinGlanceActive = false;
    this.isDriverDragging = false;
    this.activeLookPointerId = null;
    this.driverLookYaw = 0;
    this.driverLookPitch = 0;
    this.input.setMaxForwardGear(getMaxForwardGear(car.id));
    this.input.setDrivingLocked(false);
    this.input.resetControls();
    this.ui?.setRaceFinishedLock(false);
    this.ui?.resetHudControls();
    this.ui?.setCabinGlance(false, car);
    this.ui?.syncVehicleTechControls(this.drivetrain, car);
    this.tutorialProgress = createTutorialProgress();
    this.analytics.reset(this.scenarioId, this.weatherId, this.carId);
    if (exitShowroom) {
      this.world.setShowroomMode(false, true);
    }
    this.world.setVehicleTechState(car.id, this.driveMode);
    this.world.setHandlingPreset(this.handlingPreset);
    this.syncWorldRaceConfig(false);
    this.world.setEnvironmentConfig(this.backgroundId, this.timeOfDayId, this.weatherId, false);
    this.world.applyScenario(this.scenarioId);
    this.refreshEnvironmentMap();
    this.ui.setSelectedTimeOfDay(this.timeOfDayId, this.world.getActiveAtmosphere());
    this.cockpit.applyCar(car, this.getSavedPaintForCar(car.id));
    this.ui.syncTrackMap(this.world.getTrackMapSnapshot());
  }

  private togglePause(): void {
    if (this.gameState === 'playing') {
      this.gameState = 'paused';
      this.ui.setGameState('paused');
      this.displayManager?.setGameState('paused');
      this.input.setActive(false);
    } else if (this.gameState === 'paused') {
      this.resumeSession();
    }
  }

  private resumeSession(): void {
    if (this.gameState !== 'paused') return;
    this.audio.unlock();
    this.perfTracker.reset();
    this.lastPerfFrameMs = 0;
    this.gameState = 'playing';
    this.ui.setGameState('playing');
    this.displayManager?.setGameState('playing');
    if (this.displayManager?.getSnapshot().isTouchDevice) {
      void this.displayManager.enterImmersiveLandscape();
    }
    this.input.setActive(true);
  }

  private respawnPlayerOnTrack(): void {
    if (this.gameState !== 'playing' && this.gameState !== 'paused') return;
    if (this.world.isRaceFinished()) return;
    this.world.respawnOnTrack();
    this.drivetrain.speedMs = Math.max(0, Math.min(this.drivetrain.speedMs, 18));
    this.driverLookYaw = 0;
    this.driverLookPitch = 0;
    this.showToast('Vehicle centered cleanly back onto the track.', 'info');
  }

  private finishSession(): void {
    if (this.scenarioId === 'race') {
      const snap = this.world.getRaceSnapshot();
      if (snap) {
        if (snap.raceFinished && !this.lastRaceReward) {
          this.lastRaceReward = recordRaceOutcome(this.raceProgression, snap, this.carId);
          this.ui.setRaceCompetitionState(
            this.raceModeId,
            this.raceDifficulty,
            this.raceProgression
          );
        }
        this.analytics.setRaceSummary({
          trackName: snap.trackName,
          modeId: snap.modeId,
          modeName: snap.modeName,
          difficulty: snap.difficulty,
          position: snap.position,
          totalCars: snap.totalRacers,
          bestLapSec: snap.bestLapTimeSec,
          lapsCompleted:
            snap.raceFinished && !snap.raceFailed
              ? snap.totalLaps
              : Math.max(0, snap.lap - 1),
          winnerName: snap.winnerName,
          winnerCarName: snap.winnerCarName,
          winnerIsPlayer: snap.winnerIsPlayer,
          raceFailed: snap.raceFailed,
          failReason: snap.failReason,
          totalRaceTimeSec: snap.totalRaceTimeSec,
          standings: snap.standings,
          rewardsCredits: this.lastRaceReward?.creditsEarned ?? snap.rewardCredits,
          trophyEarned: this.lastRaceReward?.trophyEarned ?? snap.trophyEarned,
          isNewRecord: Boolean(
            this.lastRaceReward &&
              (this.lastRaceReward.isNewBestTime ||
                this.lastRaceReward.isNewBestDrift ||
                this.lastRaceReward.isNewBestSpeed)
          ),
          driftScore: snap.modeId === 'drift_king' ? snap.driftScore : undefined,
          peakTrapSpeedKmh: snap.peakTrapSpeedKmh ?? undefined,
          dragReactionSec: snap.dragReactionSec,
          dragLaunchGrade: snap.dragLaunchGrade,
          seriesRound: snap.seriesRound,
          seriesTotalRounds: snap.seriesTotalRounds,
          seriesPoints: snap.seriesPoints,
          seriesChampion: snap.seriesChampion,
        });
      }
    }
    const report = this.analytics.buildReport(this.drivetrain.distanceM);
    this.ui.renderReport(report);
    this.gameState = 'gameover';
    this.ui.setGameState('gameover');
    this.displayManager?.setGameState('gameover');
    this.input.setActive(false);
  }

  private applyShowroomView(preset: ShowroomCameraPreset): void {
    this.showroomPreset = preset;
    this.showroomZoomFactor = DEFAULT_SHOWROOM_ZOOM;
    this.ui?.setShowroomZoom(DEFAULT_SHOWROOM_ZOOM);
    this.showroomStage?.setInspectionZoom(DEFAULT_SHOWROOM_ZOOM);
    const pose = getShowroomCameraPose(preset, this.getActiveCar());
    this.showroomTargetPos.set(pose.position[0], pose.position[1], pose.position[2]);
    this.showroomTargetLook.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
    this.showroomTargetFov = pose.fovDeg;
    this.showroomStage.setTurntableTarget(pose.turntableAngleRad, pose.autoRotate);
  }

  private adjustShowroomZoom(
    value: number,
    mode: 'multiply' | 'set' = 'multiply'
  ): number {
    const raw = mode === 'set' ? value : this.showroomZoomFactor * value;
    this.showroomZoomFactor = clampShowroomZoomFactor(raw, this.showroomPreset);
    this.showroomStage?.setInspectionZoom(this.showroomZoomFactor);
    this.ui?.setShowroomZoom(this.showroomZoomFactor);
    return this.showroomZoomFactor;
  }

  private returnToTitle(): void {
    void this.runStagedReturnToTitle();
  }

  private async runStagedReturnToTitle(): Promise<void> {
    const epoch = ++this.transitionEpoch;
    const car = this.getActiveCar();
    this.ui?.showTransitionLoader(
      'Garage Showroom',
      'Releasing track assets & loading vehicle stage...',
      0.32
    );
    this.input.setActive(false);
    await this.yieldFrame();
    if (epoch !== this.transitionEpoch || this.isDisposed) return;

    this.gameState = 'title';
    this.ui.setGameState('title');
    this.displayManager?.setGameState('title');
    this.cockpit.visible = false;
    this.playerCarRig.visible = false;
    this.world.setExteriorCameraActive(false);
    this.world.setShowroomMode(true);
    this.syncSeriesStateFromProgression(true);
    this.resetSessionState();

    this.ui?.showTransitionLoader(
      'Garage Showroom',
      `Preparing ${car.shortName} studio stage...`,
      0.74
    );
    await this.yieldFrame();
    if (epoch !== this.transitionEpoch || this.isDisposed) return;

    this.showroomStage.visible = true;
    this.applyActiveShowroomBackground(true);
    const savedDesign = this.getSavedDesignForCar(this.carId);
    const savedPaint = this.getSavedPaintForCar(this.carId);
    const savedWheels = this.getSavedWheelsForCar(this.carId);
    this.previewCarDesign = {...savedDesign};
    this.previewCarPaint = {...savedPaint};
    this.previewCarWheels = {...savedWheels};
    this.showroomStage.applyCar(
      car,
      this.previewCarDesign,
      this.previewCarPaint,
      this.previewCarWheels
    );
    this.ui?.syncCarCustomizationState(
      this.carId,
      this.previewCarDesign,
      savedDesign,
      this.previewCarPaint,
      savedPaint,
      this.previewCarWheels,
      savedWheels
    );
    this.applyShowroomView('hero');
    this.ui?.syncAllGarageThumbnails(true);
    this.lockDriverCamera();
    this.ui?.hideTransitionLoader();
  }

  private toggleMute(): void {
    this.audio.unlock();
    const nextMuted = !this.audio.isMuted();
    this.audio.setMuted(nextMuted);
    this.ui.setMuted(nextMuted);
  }

  private toggleMusic(): void {
    this.audio.unlock();
    const nextMusic = !this.audio.isMusicEnabled();
    this.audio.setMusicEnabled(nextMusic);
    this.audio.playUiSound('toggle');
    this.ui.setMusicEnabled(nextMusic);
  }

  private handleIgnition(): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.audio.unlock();
    const car = this.getActiveCar();
    const inputs = this.input.sample(0.016, this.drivetrain.speedKmh, car.topSpeedKmh);
    const res = attemptIgnition(this.drivetrain, inputs.clutchDepressed, false, car);
    if (res.reason === 'started') {
      this.audio.playStarterCrank(car);
      this.haptics.triggerImpulse('shift');
      this.showToast('Engine started! Hold Clutch and shift to 1st, then release through bite zone.', 'good');
    } else if (res.reason === 'clutch_required') {
      this.audio.playStarterCrank(car);
      this.haptics.triggerImpulse('shock');
      this.showToast('Hold Clutch (Shift/C) or select Neutral [0] to crank!', 'warn');
    } else if (res.reason === 'turned_off') {
      this.audio.playEngineStop(car);
      this.haptics.triggerImpulse('shift');
      this.showToast('Ignition switched off.', 'info');
    }
  }

  private handleShifterGrind(reason: 'clutch' | 'direction' | 'overspeed'): void {
    if (this.gameState !== 'playing' || this.world.isRaceFinished()) return;
    this.audio.unlock();
    this.audio.playGearGrind();
    const car = this.getActiveCar();
    const grindProfile = computeShiftFeedbackProfile({
      fromGear: this.drivetrain.gear,
      toGear: this.drivetrain.gear,
      rpm: this.drivetrain.rpm,
      idleRpm: car.idleRpm,
      redlineRpm: car.redlineRpm,
      engineRunning: this.drivetrain.engineRunning,
      shiftQuality: 'grind',
      carId: car.id,
    });
    if (grindProfile) {
      this.haptics.triggerShiftFeedback(grindProfile.haptic);
      triggerShiftShake(this.shiftShake, grindProfile.shake);
      this.cockpit.triggerShiftKick(grindProfile.rpmIntensity, 'grind');
    } else {
      this.haptics.triggerImpulse('stall');
    }
    if (reason === 'direction') {
      this.showToast(
        'Slow below 5 km/h before switching between forward gears and Reverse!',
        'warn'
      );
    } else if (reason === 'overspeed') {
      this.showToast(
        'Too fast for that gear — slow down first to avoid over-rev!',
        'warn'
      );
    } else {
      this.showToast(
        'Hold the Clutch pedal down before pushing the shifter into gear!',
        'warn'
      );
    }
  }

  private showToast(
    msg: string,
    tone: 'info' | 'warn' | 'good' = 'info'
  ): void {
    this.alertTimerSec = 3.2;
    this.ui.showAlertToast(msg, tone);
  }

  private lockDriverCamera(dt = 0.016, snap = false): void {
    if (!xb.core?.renderer?.xr?.isPresenting) {
      const cam = xb.core.camera;
      if (this.gameState === 'title') {
        const damp = 1 - Math.exp(-6.5 * dt);
        const enteringTitle = this.cameraMode !== 'title';
        if (enteringTitle) {
          cam.position.copy(this.showroomTargetPos);
          this.showroomLookAtCurrent.copy(this.showroomTargetLook);
          this.cameraMode = 'title';
          this.cameraInitialized = true;
        } else {
          cam.position.lerp(this.showroomTargetPos, damp);
          this.showroomLookAtCurrent.lerp(this.showroomTargetLook, damp);
        }
        const aspect =
          cam instanceof THREE.PerspectiveCamera && cam.aspect > 0 ? cam.aspect : 1.6;
        const deviceLayout = this.displayManager?.getSnapshot().layout;
        const isMobileStage =
          aspect < 0.95 ||
          deviceLayout === 'phone-portrait' ||
          deviceLayout === 'phone-landscape' ||
          deviceLayout === 'tablet-portrait' ||
          (typeof window !== 'undefined' &&
            (window.innerWidth <= 960 || window.innerHeight <= 540));
        const framed = solveShowroomCameraFrame({
          position: [
            this.showroomTargetPos.x,
            this.showroomTargetPos.y,
            this.showroomTargetPos.z,
          ],
          lookAt: [
            this.showroomLookAtCurrent.x,
            this.showroomLookAtCurrent.y,
            this.showroomLookAtCurrent.z,
          ],
          fovDeg: this.showroomTargetFov,
          aspect,
          carLengthM: this.getActiveCar().lengthM,
          preset: this.showroomPreset,
          mobileLayout: isMobileStage,
          zoomFactor: this.showroomZoomFactor,
        });
        if (isMobileStage || Math.abs(this.showroomZoomFactor - 1.0) > 0.002) {
          cam.position.set(framed.position[0], framed.position[1], framed.position[2]);
        }
        this._tmpLookDir.set(framed.lookAt[0], framed.lookAt[1], framed.lookAt[2]);
        cam.lookAt(this._tmpLookDir);
        if (cam instanceof THREE.PerspectiveCamera) {
          const framedFov = framed.fovDeg;
          if (enteringTitle || aspect < 0.95) {
            if (Math.abs(cam.fov - framedFov) > 0.05) {
              cam.fov = framedFov;
              cam.updateProjectionMatrix();
            }
          } else if (Math.abs(cam.fov - framedFov) > 0.05) {
            cam.fov += (framedFov - cam.fov) * damp;
            cam.updateProjectionMatrix();
          }
        }
        return;
      }

      const car = this.getActiveCar();
      const topSpeed = car.topSpeedKmh;
      const speedNorm = Math.min(1, this.drivetrain.speedKmh / topSpeed);
      const shakeX = this.gameState === 'playing' ? this.shiftShake.offsetX : 0;
      const shakeY = this.gameState === 'playing' ? this.shiftShake.offsetY : 0;
      const shakeZ = this.gameState === 'playing' ? this.shiftShake.offsetZ : 0;
      const shakeFov =
        this.gameState === 'playing' ? this.shiftShake.currentFovKickDeg : 0;

      const pov = this.cameraPov;
      if (pov === 'chase' || pov === 'far_chase') {
        const aspect =
          cam instanceof THREE.PerspectiveCamera && cam.aspect > 0 ? cam.aspect : 16 / 9;
        const driftRad = THREE.MathUtils.clamp(
          (this.drivetrain.driftAngleDeg * Math.PI) / 180,
          -0.48,
          0.48
        );
        const targetLag =
          this.gameState === 'playing'
            ? -this.lastSteerForChase * 0.085 * Math.min(1, speedNorm * 2.2 + 0.15) -
              driftRad * 0.34
            : 0;
        const lagBlend = snap ? 1 : 1 - Math.exp(-7.5 * dt);
        this.chaseLagYawRad += (targetLag - this.chaseLagYawRad) * lagBlend;

        const chaseInput = this.chaseCameraInputScratch;
        chaseInput.pov = pov;
        chaseInput.carLengthM = car.lengthM;
        chaseInput.carWidthM = car.widthM;
        chaseInput.carHeightM = car.heightM;
        chaseInput.aspect = aspect;
        chaseInput.speedNorm = this.gameState === 'playing' ? speedNorm : 0;
        chaseInput.chaseLagYawRad = this.chaseLagYawRad;
        chaseInput.orbitYawRad = this.driverLookYaw;
        chaseInput.orbitPitchRad = this.driverLookPitch;
        const pose = solveExteriorChaseCameraPoseInto(this.chaseCameraPoseScratch, chaseInput);

        this._chaseCamPos.set(
          pose.position[0] + shakeX * 1.4,
          pose.position[1] + shakeY * 1.4,
          pose.position[2] + shakeZ * 1.4
        );
        this._chaseCamLook.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);

        const enteringExterior = !this.cameraInitialized || this.cameraMode !== 'exterior' || snap;
        if (enteringExterior) {
          cam.position.copy(this._chaseCamPos);
          this.cameraInitialized = true;
          this.cameraMode = 'exterior';
        } else {
          const camDamp = 1 - Math.exp(-16 * dt);
          cam.position.lerp(this._chaseCamPos, camDamp);
        }
        cam.lookAt(this._chaseCamLook);
        if (cam instanceof THREE.PerspectiveCamera) {
          const targetFov = pose.fovDeg + shakeFov * 0.7;
          if (enteringExterior) {
            cam.fov = targetFov;
            cam.updateProjectionMatrix();
          } else if (Math.abs(cam.fov - targetFov) > 0.05) {
            cam.fov += (targetFov - cam.fov) * 0.14;
            cam.updateProjectionMatrix();
          }
        }
        return;
      }

      const jitter =
        this.gameState === 'playing' && this.drivetrain.speedKmh > 170
          ? (Math.sin(performance.now() * 0.09) * 0.0022) *
            Math.min(1, (this.drivetrain.speedKmh - 170) / 200)
          : 0;

      cam.position.set(
        DRIVER_EYE_POS.x + jitter * 0.5 + shakeX,
        DRIVER_EYE_POS.y + jitter + shakeY,
        DRIVER_EYE_POS.z + shakeZ
      );
      if (cam instanceof THREE.PerspectiveCamera) {
        const effectiveBaseFov = computePortraitAwareDriverFovDeg(
          this.baseCameraFov,
          cam.aspect
        );
        const targetFov =
          this.gameState === 'playing'
            ? effectiveBaseFov + Math.pow(speedNorm, 1.15) * 9 + shakeFov
            : effectiveBaseFov;
        if (Math.abs(cam.fov - targetFov) > 0.05) {
          cam.fov += (targetFov - cam.fov) * 0.14;
          cam.updateProjectionMatrix();
        }
      }
      if (!this.cameraInitialized || this.cameraMode !== 'driver') {
        this.driverLookYaw = 0;
        this.driverLookPitch = 0;
        this.cameraInitialized = true;
        this.cameraMode = 'driver';
      }
      this._tmpLookDir
        .set(0.02, 0.78, -3.5)
        .sub(DRIVER_EYE_POS)
        .normalize();
      const basePitch = Math.asin(this._tmpLookDir.y);
      const baseYaw = Math.atan2(-this._tmpLookDir.x, -this._tmpLookDir.z);
      this._tmpLookEuler.set(
        THREE.MathUtils.clamp(basePitch + this.driverLookPitch, -1.15, 1.05),
        baseYaw + this.driverLookYaw,
        0,
        'YXZ'
      );
      cam.quaternion.setFromEuler(this._tmpLookEuler);
    }
  }

  update(): void {
    if (typeof document !== 'undefined' && document.hidden && !xb.core?.renderer?.xr?.isPresenting) {
      this.lastPerfFrameMs = 0;
      this.fixedTimestepClock.reset();
      this.cameraInterpolationReady = false;
      return;
    }
    const frameNow = performance.now();
    if (this.lastPerfFrameMs > 0) {
      const frameMs = frameNow - this.lastPerfFrameMs;
      // Track the visible showroom/title scene as well as live driving. Otherwise
      // Ultra can stutter in the mobile showroom before adaptive graphics ever starts.
      if (this.gameState !== 'paused') {
        this.perfTracker.recordFrame(frameMs);
      }
    }
    this.lastPerfFrameMs = frameNow;
    if (
      this.gameState !== 'paused' &&
      this.adaptiveController &&
      frameNow - this.lastAdaptiveEvalMs >= 450
    ) {
      this.lastAdaptiveEvalMs = frameNow;
      const prevLevel = this.adaptiveController.getLevel();
      const prevCritical = this.adaptiveController.isCriticalMode();
      const navHints = navigator as Navigator & {deviceMemory?: number};
      const heapHints = (performance as Performance & {
        memory?: {usedJSHeapSize?: number; jsHeapSizeLimit?: number};
      }).memory;
      const decision = this.adaptiveController.evaluate(
        this.perfTracker.getSnapshot(),
        frameNow,
        resolveAdaptiveResourceFloor({
          deviceMemoryGb: navHints.deviceMemory,
          hardwareConcurrency: navHints.hardwareConcurrency,
          jsHeapUsedMb:
            typeof heapHints?.usedJSHeapSize === 'number'
              ? heapHints.usedJSHeapSize / (1024 * 1024)
              : null,
          jsHeapLimitMb:
            typeof heapHints?.jsHeapSizeLimit === 'number'
              ? heapHints.jsHeapSizeLimit / (1024 * 1024)
              : null,
        })
      );
      if (decision.changed) {
        this.perfTracker.reset();
        this.applyResolvedGraphicsConfig(decision.config, true);
        if (decision.criticalMode && !prevCritical && !this.criticalModeNotified) {
          this.criticalModeNotified = true;
          this.showToast(
            'Smoothness Safe Mode active: reduced shadows, reflections, particles, draw distance & textures.',
            'warn'
          );
        } else if (
          decision.level > prevLevel &&
          decision.level >= 2 &&
          !this.adaptiveDownscaleNotified
        ) {
          this.adaptiveDownscaleNotified = true;
          this.showToast(
            'Adaptive graphics reduced detail to keep frame rate smooth — you can also pick Low or Medium in Settings.',
            'info'
          );
        }
      }
    }
    if (frameNow - this.lastPerfPublishMs >= 200) {
      this.lastPerfPublishMs = frameNow;
      const snap = this.perfTracker.getSnapshot();
      const renderer = xb.core?.renderer;
      const isWebGl = renderer instanceof THREE.WebGLRenderer;
      const perfMem = (
        performance as Performance & {
          memory?: {
            usedJSHeapSize?: number;
            jsHeapSizeLimit?: number;
          };
        }
      ).memory;
      const jsHeapUsedMb =
        typeof perfMem?.usedJSHeapSize === 'number'
          ? Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1))
          : null;
      const jsHeapLimitMb =
        typeof perfMem?.jsHeapSizeLimit === 'number'
          ? Number((perfMem.jsHeapSizeLimit / (1024 * 1024)).toFixed(1))
          : null;
      const dpr = isWebGl ? renderer.getPixelRatio() : 1;
      const baseCfg =
        this.adaptiveController?.getBaseConfig() ??
        this.activeGfxConfig ??
        resolveGraphicsConfig(this.drivingSettings.graphicsQuality, {
          isSoftwareGl: this.isSoftwareGl,
          gpuRenderer: getDetectedWebGLRendererName(),
        });
      const activeCfg = this.activeGfxConfig ?? baseCfg;
      const monitorSnap = buildPerformanceMonitorSnapshot({
        perf: snap,
        baseConfig: baseCfg,
        activeConfig: activeCfg,
        adaptiveLevel: this.adaptiveController?.getLevel() ?? 0,
        criticalMode: this.adaptiveController?.isCriticalMode() ?? false,
        dpr,
        loadTimeMs: this.initialLoadTimeMs,
        jsHeapUsedMb,
        jsHeapLimitMb,
        textures: isWebGl ? renderer.info.memory.textures : 0,
        geometries: isWebGl ? renderer.info.memory.geometries : 0,
        drawCalls: isWebGl ? renderer.info.render.calls : 0,
      });
      this.ui?.updatePerformanceMonitor(monitorSnap);
      (window as unknown as {__CLUTCHCRAFT_PERF__?: unknown}).__CLUTCHCRAFT_PERF__ = {
        ...snap,
        ...monitorSnap,
        tier: activeCfg.tier,
        gameState: this.gameState,
        scenario: this.scenarioId,
        render: isWebGl
          ? {
              calls: renderer.info.render.calls,
              triangles: renderer.info.render.triangles,
            }
          : null,
        memory: isWebGl
          ? {
              geometries: renderer.info.memory.geometries,
              textures: renderer.info.memory.textures,
              jsHeapUsedMb,
              jsHeapLimitMb,
            }
          : null,
      };
    }

    if (this.isSoftwareGl && !this.softwareLoopActive) {
      window.setTimeout(() => this.scheduleSoftwarePacedLoop(), 0);
    }
    const dt = this.fixedTimestepClock.stepSeconds;
    const frameDelta = xb.getDeltaTime();
    const timing = this.fixedTimestepClock.advance(
      Number.isFinite(frameDelta) && frameDelta > 0 ? frameDelta : dt
    );
    const subSteps = timing.steps;
    const totalDt = subSteps * dt;

    stepShiftShake(this.shiftShake, totalDt);
    if (this.gameState !== 'playing') {
      this.cameraInterpolationReady = false;
      this.lockDriverCamera(totalDt);
    } else {
      const camera = xb.core.camera;
      if (!this.cameraInterpolationReady) {
        this._cameraPrevPosition.copy(camera.position);
        this._cameraCurrentPosition.copy(camera.position);
        this._cameraPrevQuaternion.copy(camera.quaternion);
        this._cameraCurrentQuaternion.copy(camera.quaternion);
        this.cameraInterpolationReady = true;
      }
      if (subSteps === 0) {
        camera.position.lerpVectors(
          this._cameraPrevPosition,
          this._cameraCurrentPosition,
          timing.alpha
        );
        camera.quaternion.slerpQuaternions(
          this._cameraPrevQuaternion,
          this._cameraCurrentQuaternion,
          timing.alpha
        );
        return;
      }
    }
    if (!this.simulatorCleared) {
      this.clearSimulatorRoom();
    }

    if (this.alertTimerSec > 0) {
      this.alertTimerSec -= totalDt;
      if (this.alertTimerSec <= 0) {
        this.ui.showAlertToast('');
      }
    }

    const car = this.getActiveCar();

    if (this.gameState !== 'playing') {
      // Only animate active showroom stage on title; avoid redundant road world updates while paused/in-showroom
      this.titleWaitTime += totalDt;
      if (this.gameState === 'title') {
        if (totalDt > 0) this.showroomStage.update(totalDt);
      }
      if (totalDt > 0 && (this.cockpit.visible || this.playerCarRig.visible)) {
        const idleInputs = this.input.sample(totalDt, 0, car.topSpeedKmh);
        const activeAtm = this.world.getActiveAtmosphere();
        if (this.cockpit.visible) {
          this.cockpit.updateCockpit(
            totalDt,
            this.drivetrain,
            idleInputs,
            this.weatherId,
            this.scenarioId,
            getActiveTutorialStep(this.tutorialProgress),
            'IDLE',
            car,
            activeAtm.headlightIntensity,
            activeAtm,
            this.world.getActiveBackgroundId()
          );
        }
        if (this.playerCarRig.visible) {
          this.playerCarRig.update(
            totalDt,
            this.drivetrain,
            idleInputs,
            this.weatherId,
            activeAtm,
            this.world.getActiveBackgroundId()
          );
        }
      }
      this.syncBloomProfile();
      this.audio.update(totalDt, this.drivetrain, 0, this.weatherId, 'none', false, car);
      this.audio.updateAiVehicles(totalDt, [], car, false);
      return;
    }

    const weather = WEATHER_PRESETS[this.weatherId];
    let inputs = this.input.sample(dt, this.drivetrain.speedKmh, car.topSpeedKmh);
    let lastEffectiveClutch = inputs.clutchDepressed;
    let lastAppliedInputs = inputs;
    let forceFinishHud = false;

    for (let step = 0; step < subSteps; step++) {
      if (step > 0) {
        inputs = this.input.sample(dt, this.drivetrain.speedKmh, car.topSpeedKmh);
      }

      // 2. Step realistic manual drivetrain physics (hold launch brake on race grid until lights out,
      // and apply progressive auto-brake to a complete halt once the race finishes)
      const surfaceMods = this.world.getSurfaceModifiers();
      const isRaceCountdown = this.world.isRaceCountdownActive();
      const isRaceFinished = this.world.isRaceFinished();
      const stepInputs =
        isRaceCountdown || isRaceFinished
          ? this.copyInputs(this._stepInputsScratch, inputs)
          : inputs;
      if (isRaceCountdown) {
        stepInputs.brake = 1;
        stepInputs.handbrake = true;
      } else if (isRaceFinished) {
        stepInputs.throttle = 0;
        stepInputs.steer = 0;
        stepInputs.turnSignal = 'none';
        stepInputs.clutchDepressed = 1.0;
        const absSpdMs = Math.abs(this.drivetrain.speedMs);
        if (absSpdMs > 3.5) {
          stepInputs.brake = 0.78;
          stepInputs.handbrake = false;
          stepInputs.requestedGear = this.drivetrain.gear;
        } else if (absSpdMs > 0.35) {
          stepInputs.brake = 1.0;
          stepInputs.handbrake = true;
          stepInputs.requestedGear = this.drivetrain.gear;
        } else {
          stepInputs.brake = 1.0;
          stepInputs.handbrake = true;
          stepInputs.requestedGear = 0;
        }
      }
      lastAppliedInputs = stepInputs;

      const assistedClutch = isRaceFinished
        ? 0
        : stepClutchAssist(
            this.clutchAssistTracker,
            {
              enabled: this.drivingSettings.clutchAssist,
              engineRunning: this.drivetrain.engineRunning,
              currentGear: this.drivetrain.gear,
              requestedGear: stepInputs.requestedGear,
              speedKmh: this.drivetrain.speedKmh,
              rpm: this.drivetrain.rpm,
              idleRpm: car.idleRpm,
              throttle: stepInputs.throttle,
              brake: stepInputs.brake,
              isShifterDragging: this.ui.isShifterDragging(),
            },
            dt
          );
      const effectiveClutch = Math.max(stepInputs.clutchDepressed, assistedClutch);
      lastEffectiveClutch = effectiveClutch;
      const physicsInputs =
        effectiveClutch !== stepInputs.clutchDepressed
          ? this.copyInputs(this._physicsInputsScratch, stepInputs)
          : stepInputs;
      if (physicsInputs === this._physicsInputsScratch) {
        physicsInputs.clutchDepressed = effectiveClutch;
      }
      const stepGradeRad =
        isRaceCountdown || isRaceFinished ? 0 : this.world.currentGradeRad;
      const opts = this._drivetrainOptsScratch;
      opts.driveMode = this.driveMode;
      opts.handlingPreset = this.handlingPreset;
      opts.tcsEnabled = this.tcsEnabled;
      opts.autoRevMatchEnabled = this.autoRevMatchEnabled;
      opts.driftSpeedScrubForceN = surfaceMods.driftSpeedScrubForceN;
      opts.surfaceGripMultiplier = surfaceMods.surfaceGripMultiplier;
      opts.tireGripMultiplier = this.drivingSettings.tireGripMultiplier;
      opts.rollingResistanceMultiplier = surfaceMods.rollingResistanceMultiplier;
      stepDrivetrain(
        this.drivetrain,
        physicsInputs,
        weather,
        stepGradeRad,
        dt,
        car,
        opts
      );
      if (isRaceCountdown || (isRaceFinished && Math.abs(this.drivetrain.speedMs) <= 0.35)) {
        this.drivetrain.speedMs = 0;
        this.drivetrain.speedKmh = 0;
      }
      stepInputs.requestedGear = physicsInputs.requestedGear;
      // Sync requestedGear back if a grind rejected engagement
      if (!isRaceFinished && stepInputs.requestedGear !== this.input.getRequestedGear()) {
        this.input.setGear(stepInputs.requestedGear);
      }

      // 3. Emit RPM-scaled shift audio, haptic vibration, and subtle screen-shake on gear transitions
      if (!isRaceFinished) {
        const shiftParams = this.shiftFeedbackParamsScratch;
        shiftParams.fromGear = this.prevGear;
        shiftParams.toGear = this.drivetrain.gear;
        shiftParams.rpm = this.drivetrain.rpm;
        shiftParams.idleRpm = car.idleRpm;
        shiftParams.redlineRpm = car.redlineRpm;
        shiftParams.engineRunning = this.drivetrain.engineRunning;
        shiftParams.shiftQuality = this.drivetrain.lastShiftQuality;
        shiftParams.carId = car.id;
        const shiftFeedback = computeShiftFeedbackProfile(shiftParams);
        if (shiftFeedback) {
          if (this.drivetrain.lastShiftQuality === 'grind') {
            this.audio.playGearGrind();
            if (this.drivetrain.lastShiftBlockReason === 'direction') {
              this.showToast(
                'Slow below 5 km/h before switching between forward gears and Reverse!',
                'warn'
              );
            } else if (this.drivetrain.lastShiftBlockReason === 'overspeed') {
              this.showToast(
                'Too fast for that gear — slow down first to avoid over-rev!',
                'warn'
              );
            } else {
              this.showToast(
                'Hold Clutch [Shift/C] or click "Hold Clutch" first before shifting gear!',
                'warn'
              );
            }
          } else {
            this.audio.playGearChange(car, {
              fromGear: this.prevGear,
              toGear: this.drivetrain.gear,
              rpm: this.drivetrain.rpm,
              throttle: stepInputs.throttle,
              shiftQuality: this.drivetrain.lastShiftQuality,
              revMatchBlipActive: this.drivetrain.revMatchBlipActive,
              speedKmh: this.drivetrain.speedKmh,
            });
          }

          this.haptics.triggerShiftFeedback(shiftFeedback.haptic);
          triggerShiftShake(this.shiftShake, shiftFeedback.shake);
          this.cockpit.triggerShiftKick(
            shiftFeedback.rpmIntensity,
            this.drivetrain.lastShiftQuality
          );
        }

        if (this.drivetrain.stalled && !this.prevStalled) {
          this.audio.playStall();
          this.haptics.triggerImpulse('stall');
          this.showToast(
            'Engine stalled! Hold Clutch (Shift/C) or shift to N, then press Ignition [I].',
            'warn'
          );
        }
      }
      this.prevGear = this.drivetrain.gear;
      this.prevStalled = this.drivetrain.stalled;

      // 4. Advance VR Bite-Point Academy tutorial if active
      if (this.scenarioId === 'tutorial') {
        const outcome = updateTutorialProgress(
          this.tutorialProgress,
          this.drivetrain,
          dt,
          this.tutorialOutcomeScratch
        );
        if (outcome.biteHoldSuccessTriggered) {
          this.analytics.recordBiteHoldSuccess();
          this.haptics.triggerImpulse('shift');
        }
        if (outcome.justCompletedTutorial) {
          this.showToast(
            'Academy Complete! Great clutch bite-point mastery.',
            'good'
          );
        } else if (outcome.advanced) {
          const nextStep = getActiveTutorialStep(this.tutorialProgress);
          if (nextStep) {
            this.showToast(`Step ${nextStep.stepNumber}: ${nextStep.title}`, 'good');
          }
        }
      }

      // 5. Update analytics & world progression using scalar race lap getter
      if (!isRaceFinished) {
        const activeLap = this.world.getRaceLapNumber();
        this.analytics.update(dt, this.drivetrain, stepInputs, activeLap);
      }

      if (this.userHonkTimer > 0) {
        this.userHonkTimer = isRaceFinished ? 0 : Math.max(0, this.userHonkTimer - dt);
      }

      this.world.updateWorld(
        dt,
        this.drivetrain.speedMs,
        stepInputs.steer,
        true,
        stepInputs.brake > 0.1 || stepInputs.handbrake,
        stepInputs.turnSignal,
        !isRaceFinished && this.userHonkTimer > 0,
        this.drivetrain,
        stepInputs,
        this.handlingPreset
      );

      if (this.scenarioId === 'race') {
        const lightsLit = this.world.getRaceLightsLit();
        const raceStarted = this.world.hasRaceStarted();
        if (!raceStarted && lightsLit > 0 && lightsLit > this.prevRaceLightsLit) {
          this.audio.unlock();
          this.audio.playRaceCountdownTone(lightsLit, false);
        } else if (raceStarted && !this.prevRaceStarted) {
          this.audio.unlock();
          this.audio.playRaceCountdownTone(5, true);
          this.haptics.triggerImpulse('shift');
        }
        this.prevRaceLightsLit = lightsLit;
        this.prevRaceStarted = raceStarted;
      }

      if (this.world.isRaceFinished() && !this.prevRaceFinished) {
        const finishSnap = this.world.getRaceSnapshot();
        if (finishSnap) {
          this.prevRaceFinished = true;
          this.input.setDrivingLocked(true);
          this.userHonkTimer = 0;
          this.ui.setRaceFinishedLock(true);
          forceFinishHud = true;
          lastAppliedInputs = this.copyInputs(this._stepInputsScratch, stepInputs);
          lastAppliedInputs.throttle = 0;
          lastAppliedInputs.steer = 0;
          lastAppliedInputs.turnSignal = 'none';
          lastAppliedInputs.brake = Math.abs(this.drivetrain.speedMs) > 3.5 ? 0.78 : 1.0;
          lastAppliedInputs.handbrake = Math.abs(this.drivetrain.speedMs) <= 3.5;

          this.lastRaceReward = recordRaceOutcome(
            this.raceProgression,
            finishSnap,
            this.carId
          );
          this.ui.setRaceCompetitionState(
            this.raceModeId,
            this.raceDifficulty,
            this.raceProgression
          );
          this.audio.unlock();
          this.audio.playRaceCelebrationFanfare(
            !finishSnap.raceFailed && finishSnap.winnerIsPlayer
          );
          this.haptics.triggerImpulse('shift');
          const rw = this.lastRaceReward;
          const msg = finishSnap.raceFailed
            ? `${finishSnap.modeName}: ${finishSnap.failReason ?? 'Race failed'} (+${rw.creditsEarned} Cr)`
            : finishSnap.seriesChampion
              ? `SERIES CHAMPION! +${rw.creditsEarned} Cr & Trophy!`
              : finishSnap.seriesCanAdvance
                ? `ROUND ${finishSnap.seriesRound} CLEARED! Advance to Round ${finishSnap.seriesRound + 1} (+${rw.creditsEarned} Cr)`
                : finishSnap.winnerIsPlayer
                  ? `VICTORY! ${finishSnap.modeName} Winner (+${rw.creditsEarned} Cr)`
                  : `FINISH P${finishSnap.position}! Winner: ${finishSnap.winnerName ?? 'Rival'} (+${rw.creditsEarned} Cr)`;
          this.showToast(
            msg,
            finishSnap.raceFailed
              ? 'warn'
              : finishSnap.winnerIsPlayer || finishSnap.seriesCanAdvance
                ? 'good'
                : 'info'
          );
        }
      }

      // Advance the render camera from the previous fixed simulation pose to the
      // current pose. Rendering then blends between them using the accumulator alpha.
      this._cameraPrevPosition.copy(this._cameraCurrentPosition);
      this._cameraPrevQuaternion.copy(this._cameraCurrentQuaternion);
      // Restore the last fixed-step pose before advancing camera damping again;
      // the displayed camera may currently be between simulation states.
      xb.core.camera.position.copy(this._cameraCurrentPosition);
      xb.core.camera.quaternion.copy(this._cameraCurrentQuaternion);
      this.lockDriverCamera(dt);
      this._cameraCurrentPosition.copy(xb.core.camera.position);
      this._cameraCurrentQuaternion.copy(xb.core.camera.quaternion);
    }

    xb.core.camera.position.lerpVectors(
      this._cameraPrevPosition,
      this._cameraCurrentPosition,
      timing.alpha
    );
    xb.core.camera.quaternion.slerpQuaternions(
      this._cameraPrevQuaternion,
      this._cameraCurrentQuaternion,
      timing.alpha
    );

    this.haptics.updateContinuous(this.drivetrain);
    this.audio.update(
      totalDt,
      this.drivetrain,
      lastAppliedInputs.throttle,
      this.weatherId,
      lastAppliedInputs.turnSignal,
      true,
      car
    );
    this.audio.updateAiVehicles(
      totalDt,
      this.world.getNearbyAiAudioSnapshots(),
      car,
      true
    );

    let displayInputs = lastAppliedInputs;
    if (lastEffectiveClutch > lastAppliedInputs.clutchDepressed) {
      displayInputs = this.copyInputs(this._displayInputsScratch, lastAppliedInputs);
      displayInputs.clutchDepressed = lastEffectiveClutch;
    }

    this.lastSteerForChase = displayInputs.steer;
    const activeStep = getActiveTutorialStep(this.tutorialProgress);
    const activeAtm = this.world.getActiveAtmosphere();
    if (this.cockpit.visible) {
      this.cockpit.updateCockpit(
        totalDt,
        this.drivetrain,
        displayInputs,
        this.weatherId,
        this.scenarioId,
        activeStep,
        this.haptics.activeCue,
        car,
        activeAtm.headlightIntensity,
        activeAtm,
        this.world.getActiveBackgroundId()
      );
    }
    this.syncBloomProfile();
    if (this.playerCarRig.visible) {
      this.playerCarRig.update(
        totalDt,
        this.drivetrain,
        displayInputs,
        this.weatherId,
        activeAtm,
        this.world.getActiveBackgroundId()
      );
    }

    const hudDue = forceFinishHud || this.ui.isHudUpdateDue(frameNow);
    if (hudDue) {
      this.cachedHudOverallScore = this.analytics.getLiveScores().overallScore;
    }
    const tutorialStepInfo =
      hudDue && this.scenarioId === 'tutorial'
        ? getTutorialStepProgressInfo(this.tutorialProgress, this.drivetrain)
        : undefined;
    const trackMapSnap = hudDue ? this.world.getTrackMapSnapshot() : undefined;
    let raceSnap =
      hudDue && this.scenarioId === 'race' ? this.world.getRaceSnapshot() : null;
    if (raceSnap && this.lastRaceReward) {
      raceSnap.rewardCredits = this.lastRaceReward.creditsEarned;
      raceSnap.trophyEarned = this.lastRaceReward.trophyEarned;
      raceSnap.isNewRecord =
        this.lastRaceReward.isNewBestTime ||
        this.lastRaceReward.isNewBestDrift ||
        this.lastRaceReward.isNewBestSpeed;
    }
    this.ui.updateHud(
      this.drivetrain,
      displayInputs,
      this.scenarioId,
      activeStep,
      this.tutorialProgress.completed,
      this.cachedHudOverallScore,
      this.haptics.activeCue,
      car,
      trackMapSnap,
      tutorialStepInfo,
      raceSnap
    );
  }

  dispose(): void {
    this.isDisposed = true;
    if (this.paintThumbSyncTimer !== null) {
      window.clearTimeout(this.paintThumbSyncTimer);
      this.paintThumbSyncTimer = null;
    }
    if (this.wheelThumbSyncTimer !== null) {
      window.clearTimeout(this.wheelThumbSyncTimer);
      this.wheelThumbSyncTimer = null;
    }
    if (this.softwareFrameTimer !== null) {
      window.clearTimeout(this.softwareFrameTimer);
      this.softwareFrameTimer = null;
    }
    window.removeEventListener('keydown', this.handleGlobalKeyDown, {
      capture: true,
    });
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    window.removeEventListener('touchstart', this.handleFirstGesture);
    window.removeEventListener('keydown', this.handleFirstGesture);
    document.removeEventListener('visibilitychange', this.handleVisibilityAudioResume);
    window.removeEventListener('pagehide', this.handlePageHideSuspend);
    window.removeEventListener('pageshow', this.handleVisibilityAudioResume);
    if (this.driverLookCanvas) {
      this.driverLookCanvas.removeEventListener('pointerdown', this.handleDriverLookStart);
      this.driverLookCanvas.removeEventListener('dblclick', this.handleDriverLookReset);
      this.driverLookCanvas = null;
    }
    window.removeEventListener('pointermove', this.handleDriverLookMove);
    window.removeEventListener('pointerup', this.handleDriverLookEnd);
    window.removeEventListener('pointercancel', this.handleDriverLookEnd);
    this.displayManager?.dispose();
    this.input?.dispose();
    this.audio?.dispose();
    this.cockpit?.dispose();
    this.playerCarRig?.dispose();
    this.showroomStage?.dispose();
    this.world?.dispose();
    this.ui?.dispose();
    this.openingSplash?.dispose();
    this.envCache.dispose();
    if (xb.core) {
      xb.core.renderSceneOverride = undefined;
    }
    this.postProcessing?.dispose();
    this.postProcessing = null;
  }
}
