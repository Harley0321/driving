import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CAR_PRESETS, DEFAULT_CAR_ID, SCENARIO_PRESETS, WEATHER_PRESETS} from '../constants';
import type {ResolvedGraphicsConfig} from '../sim/drivingSettings';
import {clamp} from '../sim/drivetrain';
import {computeRoadSteerKinematics} from '../sim/speedSteering';
import {getVehicleTechProfile} from '../sim/vehicleTech';
import {
  createInitialVehicleDynamicsState,
  resolveBarrierInteraction,
  resolveTrackSurface,
  stepVehicleDynamics,
  type VehicleDynamicsState,
} from '../sim/vehicleDynamics';
import {
  estimateAiVehicleEngineState,
  getAcousticSpecForCar,
  resolveCarEngineSoundType,
} from '../sim/engineAcoustics';
import type {
  AiAudioVehicleSnapshot,
  BackgroundId,
  BackgroundPreset,
  CarId,
  CarPreset,
  ControlInputs,
  DriveModeId,
  DrivetrainState,
  HandlingPresetId,
  RaceOpponentClass,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
  TimeOfDayId,
  WeatherId,
} from '../types';
import {
  BACKGROUND_PRESETS,
  computeEffectiveAtmosphere,
  computeRidgeColor,
  computeRidgeHeight,
  type EffectiveAtmosphere,
} from './backgrounds';
import {
  createArchitecturalFacadeTexture,
  createBarkBumpTexture,
  createBarkTexture,
  createBuildingFacadeTexture,
  createCheckeredLineTexture,
  createContactShadowTexture,
  createFoliageTexture,
  createGravelShoulderTexture,
  createHeadlightPoolTexture,
  createHighwayGantryTexture,
  createLandmarkBannerTexture,
  createLicensePlateTexture,
  createOceanShaderMaterial,
  createOceanWaterTexture,
  createRaceRoadTexture,
  createRoadStopTextTexture,
  createRoadTexture,
  createRockBumpTexture,
  createRockTexture,
  createRoofGravelTexture,
  createSidewalkTexture,
  createSkyDomeShaderMaterial,
  createStartGantryTexture,
  createStopSignTexture,
  createStorefrontTexture,
  createTerrainBumpTexture,
  createTerrainTexture,
  type ArchitecturalFacadePalette,
} from './materials';
import {
  BIOME_PROP_BOUNDS,
  buildCraggyCliffGeometry,
  buildDesertAgaveGeometry,
  buildIceCrystalClusterGeometry,
  buildNaturalBoulderGeometry,
  buildSoftDuneMoundGeometry,
  computeBiomePropPlacements,
  evaluateBiomeBermHeight,
  resolveBiomeSceneryProfile,
  resolveSafeBiomePropLateralDist,
  type BiomeBermMode,
  type BiomePropClearanceSpec,
  type BiomePropPlacement,
  type BiomeSceneryProfile,
} from './biomeScenery';
import {
  BUILDING_ARCHETYPE_ORDER,
  buildBuildingArchetype,
  buildSkylineTowerGeometry,
  computeSkylineLighting,
  getBuildingArchetypeForPlot,
  type BuildingArchetypeBundle,
  type BuildingFacadeKind,
} from './buildings';
import {
  buildGrassClumpGeometry,
  buildWildflowerClumpGeometry,
  computeGrassPlacements,
  evaluateVergeGroundOffset,
  getGrassPalette,
  type GrassPlacement,
} from './grass';
import {
  DEFAULT_RACE_TRACK_ID,
  evaluateRaceTrackCurvature,
  evaluateRaceTrackElevation,
} from './raceTracks';
import {
  getRaceEnvironmentSpec,
  getRaceTreeSpecies,
  resolveRaceBackgroundPreset,
  resolveRaceBushFoliageHex,
  resolveRaceTreeFoliageHex,
  shouldShowRaceStreetlamps,
  type RaceEnvironmentSpec,
} from './raceEnvironments';
import {
  DEFAULT_RACE_GRID_COUNT,
  RACE_ROAD_HALF_WIDTH_M,
  buildRaceTelemetrySnapshot,
  createRaceState,
  stepRaceFlow,
  type RaceState,
} from './raceFlow';
import {getShowroomSpecForCar} from './ShowroomCarStage';
import {
  TRAFFIC_CAR_FLEET,
  buildTrafficCarGeometries,
  buildWheelArchetype,
  computeTrafficLightingLevels,
  computeWheelMountHalfTrack,
  getAxleWheelDimensions,
  type TrafficBodyGeometrySet,
  type TrafficCarSpec,
} from './trafficCars';
import {
  DEFAULT_TRAFFIC_COUNT,
  MAX_TRAFFIC_VEHICLES,
  STOP_SIGN_POSITIONS,
  TRAFFIC_LOOP_LENGTH_M,
  clampTrafficVehicleCount,
  createInitialTrafficAgents,
  evaluatePlayerStopSignCompliance,
  signedWrappedDelta,
  stepTrafficFlow,
  wrapLoopS,
  type PlayerStopSignTracker,
  type TrafficAgentState,
  type TrafficHornCadence,
  type TrafficReactionReason,
} from './trafficFlow';
import {
  buildAllTreeArchetypes,
  buildBushArchetypes,
  computeTreeWindSway,
  getFoliageSeasonTint,
  getTreeSpeciesForBiome,
  type BushArchetype,
  type TreeArchetype,
  type TreeSpecies,
} from './trees';
import type {TrackMapSnapshot} from './trackMap';
import {computeSunShadowLightConfig} from './shadowLighting';
import {evaluateObjectLod, nextFastRandom} from './performanceLod';

const LOOP_LENGTH_M = TRAFFIC_LOOP_LENGTH_M;
const ROAD_HALF_WIDTH = 4.2;
const LANE_OFFSET = 2.1;
const NUM_RAIN_PARTICLES = 420;
const NUM_SNOW_PARTICLES = 480;
const NUM_CONFETTI_PARTICLES = 240;
const NUM_SPARK_PARTICLES = 48;
const NUM_TIRE_SMOKE_PUFFS = 72;
const NUM_SKIDMARK_SEGMENTS = 96;
const RIDGE_SEGMENTS = 96;
const GRASS_CORRIDOR_M = 80;
const GRASS_BEHIND_M = 16;
const BIOME_PROP_CORRIDOR_M = 160;
const BIOME_PROP_BEHIND_M = 28;
const CLIFF_CLEARANCE: BiomePropClearanceSpec = {
  bounds: BIOME_PROP_BOUNDS.cliff,
  minInnerEdgeFromRoadM: 5.2,
  minRaceInnerEdgeFromRoadM: 12.8,
};
const BOULDER_CLEARANCE: BiomePropClearanceSpec = {
  bounds: BIOME_PROP_BOUNDS.boulder,
  minInnerEdgeFromRoadM: 2.1,
  minRaceInnerEdgeFromRoadM: 3.4,
};
const MOUND_CLEARANCE: BiomePropClearanceSpec = {
  bounds: BIOME_PROP_BOUNDS.mound,
  minInnerEdgeFromRoadM: 3.4,
  minRaceInnerEdgeFromRoadM: 12.6,
};
const ICE_CLEARANCE: BiomePropClearanceSpec = {
  bounds: BIOME_PROP_BOUNDS.ice,
  minInnerEdgeFromRoadM: 1.9,
  minRaceInnerEdgeFromRoadM: 3.2,
};
const AGAVE_CLEARANCE: BiomePropClearanceSpec = {
  bounds: BIOME_PROP_BOUNDS.agave,
  minInnerEdgeFromRoadM: 1.8,
  minRaceInnerEdgeFromRoadM: 3.0,
};
const ALL_TREE_SPECIES: TreeSpecies[] = [
  'pine',
  'broadleaf',
  'palm',
  'desert',
  'snow_pine',
  'winter_bare',
  'saguaro',
];

interface TrafficCar {
  group: THREE.Group;
  spec: TrafficCarSpec;
  agent: TrafficAgentState;
  bodyMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  headMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  leftSigMat: THREE.MeshStandardMaterial;
  rightSigMat: THREE.MeshStandardMaterial;
  headlightPool: THREE.Mesh;
  wheels: THREE.Group[];
  detailMeshes: THREE.Object3D[];
  shadowCasters: THREE.Mesh[];
  secondaryShadowCasters: THREE.Mesh[];
  wheelRadius: number;
  prevLaneX: number;
  collisionCooldown: number;
}

interface TrafficSignal {
  group: THREE.Group;
  s: number;
  redMat: THREE.MeshBasicMaterial;
  amberMat: THREE.MeshBasicMaterial;
  greenMat: THREE.MeshBasicMaterial;
  phaseOffset: number;
  state: 'green' | 'amber' | 'red';
  violatedThisCycle: boolean;
}

interface StopSignObj {
  group: THREE.Group;
  tracker: PlayerStopSignTracker;
}

export interface TrafficHonkEvent {
  reason: TrafficReactionReason;
  cadence: TrafficHornCadence;
  vehicleName: string;
  distanceM: number;
  pan: number;
  pitchFactor: number;
  showToast: boolean;
}

export interface WorldCallbacks {
  onRedLightViolation: () => void;
  onStopSignViolation?: () => void;
  onTrafficHonk?: (event: TrafficHonkEvent) => void;
  onCollision: () => void;
}

const _dummy = new THREE.Object3D();

export class RoadWorld extends THREE.Group {
  private worldPivot = new THREE.Group();
  private worldRoot = new THREE.Group();
  private horizonGroup = new THREE.Group();
  private weatherGroup = new THREE.Group();

  private scenarioId: ScenarioId = 'tutorial';
  private weatherId: WeatherId = 'clear';
  private backgroundId: BackgroundId = 'alpine_day';
  private timeOfDayId: TimeOfDayId = 'auto';
  private raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private raceOpponentClass: RaceOpponentClass = 'mixed';
  private playerCarId: CarId = DEFAULT_CAR_ID;
  private activeDriveMode: DriveModeId = getVehicleTechProfile(DEFAULT_CAR_ID).defaultDriveMode;
  private handlingPreset: HandlingPresetId = 'baseline';
  private speedSensitiveSteeringEnabled = true;
  private steeringSensitivity = 1.0;
  private tireGripMultiplier = 1.0;
  private driftStrength = 1.0;
  private vehicleDyn: VehicleDynamicsState = createInitialVehicleDynamicsState();
  private raceLapsOverride: number | undefined = undefined;
  private raceState: RaceState = createRaceState(
    DEFAULT_RACE_TRACK_ID,
    'mixed',
    DEFAULT_CAR_ID,
    DEFAULT_RACE_GRID_COUNT
  );
  private trafficVehicleCount = DEFAULT_TRAFFIC_COUNT;
  private activeAtmosphere: EffectiveAtmosphere = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.alpine_day,
    WEATHER_PRESETS.clear
  );
  private callbacks: WorldCallbacks;

  // Player world pose along corridor
  public carS = 0;
  public carLateral = LANE_OFFSET;
  public carYaw = 0;
  public currentGradeRad = 0;

  // Materials & textures
  private roadMat!: THREE.MeshStandardMaterial;
  private terrainMat!: THREE.MeshStandardMaterial;
  private roadTex2Lane!: THREE.CanvasTexture;
  private roadTex3Lane!: THREE.CanvasTexture;
  private roadTexRace!: THREE.CanvasTexture;
  private raceKerbTextures = new Map<string, THREE.CanvasTexture>();
  private raceKerbAnisotropy = 4;
  private startGantryTex!: THREE.CanvasTexture;
  private checkeredTex!: THREE.CanvasTexture;
  private grassTex!: THREE.CanvasTexture;
  private mountainTex!: THREE.CanvasTexture;
  private beachSandTex!: THREE.CanvasTexture;
  private snowTex!: THREE.CanvasTexture;
  private desertTex!: THREE.CanvasTexture;
  private coastalTex!: THREE.CanvasTexture;
  private urbanTex!: THREE.CanvasTexture;
  private rockTex!: THREE.CanvasTexture;
  private rockBumpTex!: THREE.CanvasTexture;
  private terrainBumpTex!: THREE.CanvasTexture;
  private gravelShoulderTex!: THREE.CanvasTexture;
  private sidewalkTex!: THREE.CanvasTexture;
  private roofGravelTex!: THREE.CanvasTexture;
  private facadeDayTex!: THREE.CanvasTexture;
  private facadeNightTex!: THREE.CanvasTexture;
  private facadeDayTextures!: Record<BuildingFacadeKind, THREE.CanvasTexture>;
  private facadeNightTextures!: Record<BuildingFacadeKind, THREE.CanvasTexture>;
  private storefrontDayTex!: THREE.CanvasTexture;
  private storefrontNightTex!: THREE.CanvasTexture;
  private oceanTex!: THREE.CanvasTexture;
  private gantryTex!: THREE.CanvasTexture;
  private contactShadowTex!: THREE.CanvasTexture;
  private licensePlateTex!: THREE.CanvasTexture;
  private headlightPoolTex!: THREE.CanvasTexture;
  private stopSignTex!: THREE.CanvasTexture;
  private roadStopTextTex!: THREE.CanvasTexture;

  private shoulderMat!: THREE.MeshStandardMaterial;
  private beachSandMat!: THREE.MeshStandardMaterial;
  private sidewalkMat!: THREE.MeshStandardMaterial;
  private curbMat!: THREE.MeshStandardMaterial;
  private trafficGlassMat!: THREE.Material;
  private bldgFacadeMats!: Record<BuildingFacadeKind, THREE.MeshStandardMaterial>;
  private bldgStorefrontMat!: THREE.MeshStandardMaterial;
  private bldgTrimMat!: THREE.MeshStandardMaterial;
  private bldgRoofMat!: THREE.MeshStandardMaterial;
  private bldgArchetypes!: Map<string, BuildingArchetypeBundle>;
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private oceanMat!: THREE.MeshStandardMaterial;
  private oceanShaderMat!: THREE.ShaderMaterial;
  private cliffMat!: THREE.MeshStandardMaterial;
  private boulderMat!: THREE.MeshStandardMaterial;
  private moundMat!: THREE.MeshStandardMaterial;
  private iceMat!: THREE.MeshStandardMaterial;
  private agaveMat!: THREE.MeshStandardMaterial;
  private headlightPoolMat!: THREE.MeshBasicMaterial;
  private trafficHeadlightBase = 0.6;
  private trafficIdleBrakeEmissive = 0.28;
  private trafficActiveBrakeEmissive = 2.8;
  private barkTextures!: Record<TreeSpecies, THREE.CanvasTexture>;
  private barkBumpTextures!: Record<TreeSpecies, THREE.CanvasTexture>;
  private foliageTextures!: Record<TreeSpecies, THREE.CanvasTexture>;
  private sakuraTex!: THREE.CanvasTexture;
  private bushTex!: THREE.CanvasTexture;
  private barkMaterials!: Record<TreeSpecies, THREE.MeshStandardMaterial>;
  private foliageMaterials!: Record<TreeSpecies, THREE.MeshStandardMaterial>;
  private bushMat!: THREE.MeshStandardMaterial;
  private treeShadowMat!: THREE.MeshBasicMaterial;
  private treeArchetypes!: Record<TreeSpecies, TreeArchetype[]>;
  private bushArchetypes!: BushArchetype[];

  // Instanced 3D grass, wildflowers & biome scenery pools
  private grassInstancedMesh!: THREE.InstancedMesh;
  private flowerInstancedMesh!: THREE.InstancedMesh;
  private grassMat!: THREE.MeshStandardMaterial;
  private flowerMat!: THREE.MeshStandardMaterial;
  private grassPlacements: GrassPlacement[] = [];
  private flowerPlacements: GrassPlacement[] = [];
  private cliffInstancedMesh!: THREE.InstancedMesh;
  private cliffPlacements: BiomePropPlacement[] = [];
  private boulderInstancedMesh!: THREE.InstancedMesh;
  private boulderPlacements: BiomePropPlacement[] = [];
  private moundInstancedMesh!: THREE.InstancedMesh;
  private moundPlacements: BiomePropPlacement[] = [];
  private iceInstancedMesh!: THREE.InstancedMesh;
  private icePlacements: BiomePropPlacement[] = [];
  private agaveInstancedMesh!: THREE.InstancedMesh;
  private agavePlacements: BiomePropPlacement[] = [];

  // Road, terrain & horizon scenery
  private roadSegments: THREE.Mesh[] = [];
  private terrainSegments: THREE.Mesh[] = [];
  private bermGeoByMode!: Record<BiomeBermMode, {left: THREE.BufferGeometry; right: THREE.BufferGeometry}>;
  private activeBiomeProfile!: BiomeSceneryProfile;
  private activeBermModeLeft: BiomeBermMode = 'grass_hills';
  private activeBermModeRight: BiomeBermMode = 'grass_hills';
  private biomePropsDirty = true;
  private lastBiomePropsUpdateS = Number.NaN;
  private vergeSegments: Array<{
    group: THREE.Group;
    leftShoulder: THREE.Mesh;
    rightShoulder: THREE.Mesh;
    leftBerm: THREE.Mesh;
    rightBerm: THREE.Mesh;
    leftSidewalk: THREE.Group;
    rightSidewalk: THREE.Group;
  }> = [];
  private segmentLength = 20;
  private trafficCars: TrafficCar[] = [];
  private trafficSignals: TrafficSignal[] = [];
  private stopSigns: StopSignObj[] = [];
  private propGroups: THREE.Group[] = [];
  private treeInstances: Array<{
    group: THREE.Group;
    barkMesh: THREE.Mesh;
    foliageMesh: THREE.Mesh;
    groundShadow: THREE.Mesh;
    species: TreeSpecies;
    variant: number;
    index: number;
    side: number;
    swayPhase: number;
    isDeep: boolean;
    isCityBuildingRow: boolean;
    isPrimary: boolean;
    baseVisible: boolean;
    ruralPos: THREE.Vector3;
    ruralScale: number;
    urbanPlanter?: THREE.Group;
  }> = [];
  private bushInstances: Array<{
    mesh: THREE.Mesh;
    side: number;
    isCityBuildingRow: boolean;
    baseVisible: boolean;
    ruralPos: THREE.Vector3;
    urbanPos?: THREE.Vector3;
    urbanPlanter?: THREE.Group;
  }> = [];
  private highwayGantries: THREE.Group[] = [];
  private tutorialMarkersGroup = new THREE.Group();
  private raceGridGroup = new THREE.Group();
  private raceStartGantry = new THREE.Group();
  private raceCheckeredLine!: THREE.Mesh;
  private raceLightMats: THREE.MeshBasicMaterial[] = [];
  private raceCars: Array<{
    group: THREE.Group;
    car: CarPreset;
    spec: TrafficCarSpec;
    bodyMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    headMat: THREE.MeshStandardMaterial;
    brakeMat: THREE.MeshStandardMaterial;
    headlightPool: THREE.Mesh;
    wheels: THREE.Group[];
    detailMeshes: THREE.Object3D[];
    shadowCasters: THREE.Mesh[];
    secondaryShadowCasters: THREE.Mesh[];
    wheelRadius: number;
    prevLaneX: number;
    collisionCooldown: number;
  }> = [];
  private raceGeoCache = new Map<
    CarId,
    {
      geoSet: TrafficBodyGeometrySet;
      frontWheelGeos: ReturnType<typeof buildWheelArchetype>;
      rearWheelGeos: ReturnType<typeof buildWheelArchetype>;
      mergedPlates: THREE.BufferGeometry | null;
      mergedRotors: THREE.BufferGeometry | null;
      mergedCalipers: THREE.BufferGeometry | null;
    }
  >();
  private raceSharedMats!: {
    glassMat: THREE.Material;
    trimMat: THREE.Material;
    chromeMat: THREE.Material;
    tireMat: THREE.Material;
    rimMat: THREE.Material;
    rotorMat: THREE.Material;
    plateMat: THREE.Material;
    shadowMat: THREE.Material;
    shadowGeo: THREE.BufferGeometry;
    poolGeo: THREE.BufferGeometry;
    basePlateGeo: THREE.BufferGeometry;
  };

  // Horizon backdrop meshes
  private skyShaderMat!: THREE.ShaderMaterial;
  private innerRidgeGeo!: THREE.BufferGeometry;
  private outerRidgeGeo!: THREE.BufferGeometry;
  private innerRidgeMesh!: THREE.Mesh;
  private outerRidgeMesh!: THREE.Mesh;
  private skylineGroup = new THREE.Group();
  private skylineTowerMats: THREE.MeshStandardMaterial[] = [];
  private oceanMesh!: THREE.Mesh;

  // Race trackside landmarks & victory celebration
  private raceLandmarkGroup = new THREE.Group();
  private raceLandmarks: Array<{
    group: THREE.Group;
    s: number;
    lat: number;
    spinTarget?: THREE.Object3D;
    spinSpeed?: number;
  }> = [];
  private raceLandmarkBuiltTrackId: RaceTrackId | null = null;
  private raceLandmarkGeos: THREE.BufferGeometry[] = [];
  private raceLandmarkMats: THREE.Material[] = [];
  private raceLandmarkTexs: THREE.Texture[] = [];

  private raceCelebrationGroup = new THREE.Group();
  private confettiMesh!: THREE.InstancedMesh;
  private sparkMesh!: THREE.InstancedMesh;
  private confettiState = new Float32Array(NUM_CONFETTI_PARTICLES * 6);
  private sparkState = new Float32Array(NUM_SPARK_PARTICLES * 5);
  private celebrationClock = 0;

  // Weather particle instanced meshes
  private rainMesh!: THREE.InstancedMesh;
  private snowMesh!: THREE.InstancedMesh;
  private rainOffsets: Float32Array = new Float32Array(NUM_RAIN_PARTICLES * 3);
  private snowOffsets: Float32Array = new Float32Array(NUM_SNOW_PARTICLES * 4);

  // Tire slip VFX (smoke/spray/dust puffs + persistent world skidmark ribbons)
  private tireSmokeMesh!: THREE.InstancedMesh;
  private tireSmokeMat!: THREE.MeshBasicMaterial;
  private tireSmokeState = new Float32Array(NUM_TIRE_SMOKE_PUFFS * 6); // x, y, z, vx, vy, ageFrac
  private tireSmokeCursor = 0;
  private tireSmokeEmitAcc = 0;
  private skidMarkMesh!: THREE.InstancedMesh;
  private skidMarkMat!: THREE.MeshBasicMaterial;
  private skidMarks: Array<{s: number; lat: number; yaw: number; opacity: number}> = [];
  private skidMarkCursor = 0;
  private lastSkidSampleS = -999;

  // Lighting
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private sceneRef: THREE.Scene | null = null;
  private signalClock = 0;
  private skyClock = 0;
  private trafficHonkToastCooldown = 0;
  private trafficHonkAudioCooldown = 0;
  private showroomMode = false;

  private softwareGl = false;
  private shadowsEnabled = true;
  private shadowMapResolution = 0;
  private shadowMapSizeOverride: number | undefined = undefined;
  private activeGraphicsTier: ResolvedGraphicsConfig['tier'] = 'high';
  private shadowDistanceM = 54;
  private propLodDistanceM = 95;
  private trafficLodDistanceM = 92;
  private farCullDistanceM = 260;
  private trafficUseClearcoat = true;
  private trafficShowHeadlightPools = false;
  private foliageMatrixDirty = true;
  private lastGrassUpdateS = Number.NaN;
  private lastAnisotropyCap = 0;
  private envSwayThrottleFrames = 1;
  private frameCounter = 0;
  private fastRandState = 0x13579bdf;
  private activeTrafficScratch: TrafficCar[] = [];
  private activeAgentsScratch: TrafficAgentState[] = [];
  private stopZonesScratch: Array<{s: number}> = [];
  private aiAudioScratch: AiAudioVehicleSnapshot[] = [];
  private aiPrevSpeeds = new Map<string, number>();
  private lastPlayerSpeedMs = 0;
  private tireVfxWasActive = false;
  private raceLutBaseS = Number.NaN;
  private raceLutTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private readonly RACE_LUT_MIN_S = -96;
  private readonly RACE_LUT_MAX_S = 400;
  private readonly RACE_LUT_STEP = 2;
  private readonly raceLutX = new Float32Array(249);
  private readonly raceLutZ = new Float32Array(249);
  private readonly raceLutYaw = new Float32Array(249);
  private readonly _raceFrameTmp = {x: 0, z: 0, yaw: 0};
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(
    callbacks: WorldCallbacks,
    maxAnisotropy = 4,
    shadowsEnabled = true,
    isSoftwareGl = false
  ) {
    super();
    this.callbacks = callbacks;
    this.shadowsEnabled = shadowsEnabled;
    this.softwareGl = isSoftwareGl;
    this.name = 'Driving World';

    this.worldPivot.rotation.order = 'YXZ';
    this.add(this.worldPivot);
    this.worldPivot.add(this.horizonGroup);
    this.worldPivot.add(this.worldRoot);
    this.add(this.weatherGroup);

    this.initTexturesAndMaterials(maxAnisotropy);
    this.initLights(shadowsEnabled);
    this.buildSkyAndHorizonBackdrops();
    this.buildRoadAndTerrain();
    this.buildTutorialMarkers();
    this.buildTrafficSignals();
    this.buildStopSigns();
    this.buildHighwayGantries();
    this.buildRaceStartGantry();
    this.buildSceneryProps();
    this.buildBiomeSceneryPools();
    this.buildTrafficCars();
    this.initRaceSharedResources();
    this.buildWeatherParticles();
    this.buildTireVfx();
    this.buildRaceCelebration();
    this.raceLandmarkGroup.name = 'Race Trackside Landmarks';
    this.worldRoot.add(this.raceLandmarkGroup);

    this.applyScenario('tutorial');
    this.applyEnvironmentState();
  }

  attachToScene(scene: THREE.Scene): void {
    this.sceneRef = scene;
    this.applyEnvironmentState();
  }

  getBackgroundId(): BackgroundId {
    return this.backgroundId;
  }

  getActiveAtmosphere(): EffectiveAtmosphere {
    return this.activeAtmosphere;
  }

  getRaceTrackId(): RaceTrackId {
    return this.raceTrackId;
  }

  getRaceOpponentClass(): RaceOpponentClass {
    return this.raceOpponentClass;
  }

  getRaceSnapshot(): RaceTelemetrySnapshot | null {
    if (this.scenarioId !== 'race') return null;
    return buildRaceTelemetrySnapshot(this.raceState, this.carS);
  }

  getNearbyAiAudioSnapshots(maxDistanceM = 135): readonly AiAudioVehicleSnapshot[] {
    const out = this.aiAudioScratch;
    out.length = 0;
    if (this.showroomMode) return out;

    const isRace = this.scenarioId === 'race';
    if (isRace) {
      const loopLen = this.raceState.loopLengthM;
      const wrappedS = wrapLoopS(this.carS, loopLen);
      const inCountdown = this.raceState.countdownSec > 0;
      const opps = this.raceState.opponents;
      for (let i = 0; i < opps.length; i++) {
        const agent = opps[i];
        const relS = signedWrappedDelta(agent.s, wrappedS, loopLen);
        const relLateralM = agent.laneX - this.carLateral;
        const dist = Math.hypot(relS, relLateralM);
        if (dist > maxDistanceM) continue;

        const id = `race_${agent.id}`;
        const prevSpd = this.aiPrevSpeeds.get(id) ?? agent.currentSpeedMs;
        const accelerating =
          inCountdown ||
          (!agent.braking && agent.currentSpeedMs > prevSpd + 0.015);
        this.aiPrevSpeeds.set(id, agent.currentSpeedMs);

        const car = agent.car;
        const engineType = resolveCarEngineSoundType(car);
        const spec = getAcousticSpecForCar(car);
        const est = estimateAiVehicleEngineState({
          speedMs: agent.currentSpeedMs,
          accelerating,
          braking: agent.braking,
          idleRpm: car.idleRpm,
          redlineRpm: car.redlineRpm,
          maxRpm: car.maxRpm,
          engineType,
          car,
        });
        const rpm =
          inCountdown && engineType !== 'electric'
            ? Math.min(car.redlineRpm * 0.72, car.idleRpm + 1350 + (i % 3) * 280)
            : est.rpm;
        const throttle = inCountdown ? 0.36 : est.throttle;
        const radialSpeedMs =
          dist > 0.5
            ? ((agent.currentSpeedMs - this.lastPlayerSpeedMs) * relS) / dist
            : 0;

        out.push({
          id,
          engineType,
          engineLabel: car.engineLabel,
          cylinders: spec.cylinders,
          isTurbocharged: spec.isTurbocharged,
          isHybrid: spec.hybridWhineBase > 0,
          powerHp: car.powerHp,
          peakTorqueNm: car.peakTorqueNm,
          idleRpm: car.idleRpm,
          redlineRpm: car.redlineRpm,
          maxRpm: car.maxRpm,
          rpm,
          throttle,
          speedMs: agent.currentSpeedMs,
          relS,
          relLateralM,
          distanceM: dist,
          radialSpeedMs,
          engineRunning: true,
        });
      }
      return out;
    }

    const scenarioRules = SCENARIO_PRESETS[this.scenarioId];
    if (!scenarioRules.hasTraffic || this.trafficVehicleCount <= 0) {
      return out;
    }

    const wrappedS = wrapLoopS(this.carS, LOOP_LENGTH_M);
    const limit = Math.min(this.trafficVehicleCount, this.trafficCars.length);
    for (let i = 0; i < limit; i++) {
      const tc = this.trafficCars[i];
      const agent = tc.agent;
      const relS = signedWrappedDelta(agent.s, wrappedS, LOOP_LENGTH_M);
      const relLateralM = agent.laneX - this.carLateral;
      const dist = Math.hypot(relS, relLateralM);
      if (dist > maxDistanceM) continue;

      const id = `traffic_${agent.id}`;
      const prevSpd = this.aiPrevSpeeds.get(id) ?? agent.currentSpeedMs;
      const accelerating = !agent.braking && agent.currentSpeedMs > prevSpd + 0.012;
      this.aiPrevSpeeds.set(id, agent.currentSpeedMs);

      const s = tc.spec;
      const est = estimateAiVehicleEngineState({
        speedMs: agent.currentSpeedMs,
        accelerating,
        braking: agent.braking,
        idleRpm: s.idleRpm,
        redlineRpm: s.redlineRpm,
        maxRpm: Math.round(s.redlineRpm * 1.08),
        engineType: s.engineType,
      });
      const aiVelS = agent.direction * agent.currentSpeedMs;
      const radialSpeedMs =
        dist > 0.5 ? ((aiVelS - this.lastPlayerSpeedMs) * relS) / dist : 0;

      out.push({
        id,
        engineType: s.engineType,
        engineLabel: s.engineLabel,
        cylinders: s.cylinders,
        isTurbocharged: s.isTurbocharged,
        isHybrid: false,
        powerHp: s.powerHp,
        peakTorqueNm: s.peakTorqueNm,
        idleRpm: s.idleRpm,
        redlineRpm: s.redlineRpm,
        maxRpm: Math.round(s.redlineRpm * 1.08),
        rpm: est.rpm,
        throttle: est.throttle,
        speedMs: agent.currentSpeedMs,
        relS,
        relLateralM,
        distanceM: dist,
        radialSpeedMs,
        engineRunning: true,
      });
    }
    return out;
  }

  setRaceConfig(
    trackId: RaceTrackId,
    opponentClass: RaceOpponentClass,
    playerCarId: CarId = this.playerCarId,
    totalLapsOverride?: number
  ): void {
    this.raceTrackId = trackId;
    this.raceOpponentClass = opponentClass;
    this.playerCarId = playerCarId;
    if (totalLapsOverride !== undefined) {
      this.raceLapsOverride = totalLapsOverride;
    }
    if (this.scenarioId === 'race') {
      this.applyScenario('race');
    }
  }

  getTrackMapSnapshot(): TrackMapSnapshot {
    const scenarioRules = SCENARIO_PRESETS[this.scenarioId];
    if (this.scenarioId === 'race') {
      const wrappedS = wrapLoopS(this.carS, this.raceState.loopLengthM);
      return {
        scenarioId: 'race',
        raceTrackId: this.raceTrackId,
        loopLengthM: this.raceState.loopLengthM,
        playerS: wrappedS,
        playerLateral: this.carLateral,
        playerYaw: this.carYaw,
        trafficSignals: [],
        stopSignSList: [],
        trafficCars: this.raceState.opponents.map((ai) => ({
          s: ai.s,
          laneX: ai.laneX,
          direction: 1 as const,
          category: ai.car.category,
        })),
      };
    }

    const wrappedS = wrapLoopS(this.carS, LOOP_LENGTH_M);
    const activeCarCount =
      !this.showroomMode && scenarioRules.hasTraffic ? this.trafficVehicleCount : 0;

    return {
      scenarioId: this.scenarioId,
      loopLengthM: LOOP_LENGTH_M,
      playerS: wrappedS,
      playerLateral: this.carLateral,
      playerYaw: this.carYaw,
      trafficSignals: scenarioRules.hasTrafficLights
        ? this.trafficSignals.map((sig) => ({s: sig.s, state: sig.state}))
        : [],
      stopSignSList: scenarioRules.hasStopSigns
        ? this.stopSigns.map((stop) => stop.tracker.s)
        : [],
      trafficCars:
        activeCarCount > 0
          ? this.trafficCars.slice(0, activeCarCount).map((car) => ({
              s: car.agent.s,
              laneX: car.agent.laneX,
              direction: car.agent.direction,
            }))
          : [],
    };
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private initTexturesAndMaterials(maxAnisotropy: number): void {
    this.raceKerbAnisotropy = maxAnisotropy;
    this.roadTex2Lane = createRoadTexture(2, maxAnisotropy);
    this.roadTex3Lane = createRoadTexture(3, maxAnisotropy);
    this.roadTexRace = createRaceRoadTexture(maxAnisotropy);
    this.raceKerbTextures.set('#dc2626:#f8fafc', this.roadTexRace);
    this.startGantryTex = createStartGantryTexture(maxAnisotropy);
    this.checkeredTex = createCheckeredLineTexture();
    this.grassTex = createTerrainTexture('grass', maxAnisotropy);
    this.mountainTex = createTerrainTexture('mountain', maxAnisotropy);
    this.beachSandTex = createTerrainTexture('beach_sand', maxAnisotropy);
    this.snowTex = createTerrainTexture('snow', maxAnisotropy);
    this.desertTex = createTerrainTexture('desert', maxAnisotropy);
    this.coastalTex = createTerrainTexture('coastal', maxAnisotropy);
    this.urbanTex = createTerrainTexture('urban', maxAnisotropy);
    this.rockTex = createRockTexture(maxAnisotropy);
    this.rockBumpTex = createRockBumpTexture(maxAnisotropy);
    this.terrainBumpTex = createTerrainBumpTexture(maxAnisotropy);
    this.gravelShoulderTex = createGravelShoulderTexture(maxAnisotropy);
    this.sidewalkTex = createSidewalkTexture(maxAnisotropy);
    this.roofGravelTex = createRoofGravelTexture(maxAnisotropy);
    this.facadeDayTex = createBuildingFacadeTexture(false, maxAnisotropy);
    this.facadeNightTex = createBuildingFacadeTexture(true, maxAnisotropy);
    this.storefrontDayTex = createStorefrontTexture(false, maxAnisotropy);
    this.storefrontNightTex = createStorefrontTexture(true, maxAnisotropy);

    const facadePalettes: BuildingFacadeKind[] = [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ];
    this.facadeDayTextures = {} as Record<BuildingFacadeKind, THREE.CanvasTexture>;
    this.facadeNightTextures = {} as Record<BuildingFacadeKind, THREE.CanvasTexture>;
    this.bldgFacadeMats = {} as Record<BuildingFacadeKind, THREE.MeshStandardMaterial>;
    for (const pal of facadePalettes) {
      this.facadeDayTextures[pal] = createArchitecturalFacadeTexture(
        pal as ArchitecturalFacadePalette,
        false,
        maxAnisotropy
      );
      this.facadeNightTextures[pal] = createArchitecturalFacadeTexture(
        pal as ArchitecturalFacadePalette,
        true,
        maxAnisotropy
      );
      this.bldgFacadeMats[pal] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.facadeDayTextures[pal],
          emissive: new THREE.Color(pal === 'curtain_wall' ? 0xcbd5e1 : 0xffd28a),
          emissiveMap: this.facadeNightTextures[pal],
          emissiveIntensity: 0.0,
          roughness: pal === 'curtain_wall' ? 0.24 : 0.72,
          metalness: pal === 'curtain_wall' ? 0.62 : 0.08,
        })
      );
    }

    this.oceanTex = createOceanWaterTexture(maxAnisotropy);
    this.gantryTex = createHighwayGantryTexture(maxAnisotropy);
    this.contactShadowTex = createContactShadowTexture();
    this.licensePlateTex = createLicensePlateTexture();
    this.headlightPoolTex = createHeadlightPoolTexture();
    this.stopSignTex = createStopSignTexture();
    this.roadStopTextTex = createRoadStopTextTexture();

    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.roadTex2Lane,
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    this.terrainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.grassTex,
        bumpMap: this.terrainBumpTex,
        bumpScale: 0.14,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    this.shoulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.gravelShoulderTex,
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    this.beachSandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.beachSandTex,
        bumpMap: this.terrainBumpTex,
        bumpScale: 0.09,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    this.sidewalkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.sidewalkTex,
        roughness: 0.84,
        metalness: 0.04,
      })
    );
    this.curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7a828c,
        roughness: 0.86,
        metalness: 0.05,
      })
    );
    this.bldgStorefrontMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.storefrontDayTex,
        emissive: new THREE.Color(0xfde68a),
        emissiveMap: this.storefrontNightTex,
        emissiveIntensity: 0.0,
        roughness: 0.28,
        metalness: 0.45,
      })
    );
    this.bldgTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb9b4aa,
        roughness: 0.72,
        metalness: 0.14,
      })
    );
    this.bldgRoofMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.roofGravelTex,
        roughness: 0.94,
        metalness: 0.04,
      })
    );
    this.bldgArchetypes = new Map<string, BuildingArchetypeBundle>();
    for (const archId of BUILDING_ARCHETYPE_ORDER) {
      for (const variant of [0, 1]) {
        const b = buildBuildingArchetype(archId, variant);
        this.trackGeo(b.facadeGeo);
        this.trackGeo(b.storefrontGeo);
        this.trackGeo(b.trimGeo);
        this.trackGeo(b.roofGeo);
        this.bldgArchetypes.set(`${archId}:${variant}`, b);
      }
    }

    this.lampBulbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: new THREE.Color(0xfde68a),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    this.oceanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.oceanTex,
        roughness: 0.22,
        metalness: 0.52,
      })
    );
    this.oceanShaderMat = this.trackMat(createOceanShaderMaterial());
    this.cliffMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.rockTex,
        bumpMap: this.rockBumpTex,
        bumpScale: 0.26,
        vertexColors: true,
        roughness: 0.93,
        metalness: 0.04,
      })
    );
    this.boulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.rockTex,
        bumpMap: this.rockBumpTex,
        bumpScale: 0.2,
        vertexColors: true,
        roughness: 0.91,
        metalness: 0.03,
      })
    );
    this.moundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.desertTex,
        bumpMap: this.terrainBumpTex,
        bumpScale: 0.14,
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.01,
      })
    );
    this.iceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6f8ff,
        emissive: new THREE.Color(0x0d4f73),
        emissiveIntensity: 0.18,
        vertexColors: true,
        roughness: 0.16,
        metalness: 0.18,
      })
    );
    this.agaveMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    this.headlightPoolMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.headlightPoolTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      })
    );

    const speciesList: TreeSpecies[] = ALL_TREE_SPECIES;
    this.barkTextures = {} as Record<TreeSpecies, THREE.CanvasTexture>;
    this.barkBumpTextures = {} as Record<TreeSpecies, THREE.CanvasTexture>;
    this.foliageTextures = {} as Record<TreeSpecies, THREE.CanvasTexture>;
    this.barkMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;
    this.foliageMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;

    for (const sp of speciesList) {
      this.barkTextures[sp] = createBarkTexture(sp, maxAnisotropy);
      this.barkBumpTextures[sp] = createBarkBumpTexture(sp, maxAnisotropy);
      this.foliageTextures[sp] = createFoliageTexture(sp, maxAnisotropy);

      this.barkMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.barkTextures[sp],
          bumpMap: this.barkBumpTextures[sp],
          bumpScale: 0.08,
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.0,
        })
      );
      this.foliageMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.foliageTextures[sp],
          alphaTest: 0.28,
          side: THREE.DoubleSide,
          vertexColors: true,
          roughness: 0.82,
          metalness: 0.0,
        })
      );
    }

    this.sakuraTex = createFoliageTexture('sakura', maxAnisotropy);
    this.bushTex = createFoliageTexture('bush', maxAnisotropy);
    this.bushMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.bushTex,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
        vertexColors: true,
        roughness: 0.85,
        metalness: 0.0,
      })
    );
    this.bushArchetypes = buildBushArchetypes();
    for (const b of this.bushArchetypes) {
      this.trackGeo(b.foliageGeo);
    }

    this.treeShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.28,
      })
    );

    this.treeArchetypes = buildAllTreeArchetypes();
    for (const sp of speciesList) {
      for (const arch of this.treeArchetypes[sp]) {
        this.trackGeo(arch.barkGeo);
        this.trackGeo(arch.foliageGeo);
        this.trackGeo(arch.barkLodGeo);
        this.trackGeo(arch.foliageLodGeo);
      }
    }

    // Instanced 3D roadside grass tufts & meadow wildflowers (80m wrapping corridor divides 480m evenly)
    const grassCount = this.softwareGl ? 580 : 1200;
    const flowerCount = this.softwareGl ? 100 : 260;
    this.grassPlacements = computeGrassPlacements(grassCount, GRASS_CORRIDOR_M, 1.52, 11.0);
    this.flowerPlacements = computeGrassPlacements(flowerCount, GRASS_CORRIDOR_M, 1.85, 10.0);

    const grassGeo = this.trackGeo(buildGrassClumpGeometry());
    this.grassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x79a64c,
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.78,
        metalness: 0.02,
      })
    );
    this.grassInstancedMesh = new THREE.InstancedMesh(
      grassGeo,
      this.grassMat,
      this.grassPlacements.length
    );
    this.grassInstancedMesh.frustumCulled = false;
    this.grassInstancedMesh.receiveShadow = true;
    this.grassInstancedMesh.xb = {pointerEvents: 'none'};

    const grassCol = new THREE.Color();
    for (let i = 0; i < this.grassPlacements.length; i++) {
      const p = this.grassPlacements[i];
      grassCol.setRGB(p.shade, p.shade * (0.96 + (i % 5) * 0.02), p.shade * 0.9);
      this.grassInstancedMesh.setColorAt(i, grassCol);
    }
    if (this.grassInstancedMesh.instanceColor) {
      this.grassInstancedMesh.instanceColor.needsUpdate = true;
    }
    this.worldRoot.add(this.grassInstancedMesh);

    const flowerGeo = this.trackGeo(buildWildflowerClumpGeometry());
    this.flowerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.82,
      })
    );
    this.flowerInstancedMesh = new THREE.InstancedMesh(
      flowerGeo,
      this.flowerMat,
      this.flowerPlacements.length
    );
    this.flowerInstancedMesh.frustumCulled = false;
    this.flowerInstancedMesh.receiveShadow = true;
    this.flowerInstancedMesh.xb = {pointerEvents: 'none'};
    this.worldRoot.add(this.flowerInstancedMesh);
  }

  private initLights(shadowsEnabled: boolean): void {
    this.hemiLight = new THREE.HemisphereLight(0x9dd1ff, 0x3b4d38, 1.4);
    this.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 2.75);
    this.sunLight.target.position.set(0, 0, -22);
    this.add(this.sunLight, this.sunLight.target);

    if (shadowsEnabled) {
      const cfg = computeSunShadowLightConfig({
        backgroundId: this.backgroundId,
        weatherId: this.weatherId,
        nightFactor: 0,
        isShowroomMode: this.showroomMode,
        isSoftwareGl: this.softwareGl,
      });
      this.sunLight.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
      this.sunLight.castShadow = cfg.castShadow;
      this.sunLight.shadow.mapSize.set(cfg.mapSize, cfg.mapSize);
      this.shadowMapResolution = cfg.mapSize;
      this.sunLight.shadow.camera.near = cfg.near;
      this.sunLight.shadow.camera.far = cfg.far;
      this.sunLight.shadow.camera.left = -cfg.frustumHalfWidth;
      this.sunLight.shadow.camera.right = cfg.frustumHalfWidth;
      this.sunLight.shadow.camera.top = cfg.frustumHalfHeight;
      this.sunLight.shadow.camera.bottom = -cfg.frustumHalfHeight;
      this.sunLight.shadow.camera.updateProjectionMatrix();
      this.sunLight.shadow.radius = cfg.shadowRadius;
      this.sunLight.shadow.bias = cfg.bias;
      this.sunLight.shadow.normalBias = cfg.normalBias;
    }
  }

  private buildSkyAndHorizonBackdrops(): void {
    // 1. Physically inspired GLSL sky dome (Rayleigh gradient, Mie sun, clouds, stars)
    this.skyShaderMat = this.trackMat(createSkyDomeShaderMaterial());
    const skyDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(285, 36, 20)),
      this.skyShaderMat
    );
    skyDome.xb = {pointerEvents: 'none'};
    skyDome.renderOrder = -10;
    this.horizonGroup.add(skyDome);

    // 2. Two-tier 360-degree mountain / mesa / cliff ridge rings
    const ridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: this.rockBumpTex,
        bumpScale: 0.35,
        roughness: 0.94,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );

    this.innerRidgeGeo = this.createRidgeGeometry();
    this.outerRidgeGeo = this.createRidgeGeometry();
    this.innerRidgeMesh = new THREE.Mesh(this.innerRidgeGeo, ridgeMat);
    this.outerRidgeMesh = new THREE.Mesh(this.outerRidgeGeo, ridgeMat);
    this.innerRidgeMesh.xb = {pointerEvents: 'none'};
    this.outerRidgeMesh.xb = {pointerEvents: 'none'};
    this.horizonGroup.add(this.outerRidgeMesh, this.innerRidgeMesh);

    // 3. Distant city skyline silhouette ring (varied stepped towers; 2 shared materials to minimize shader clones)
    this.skylineGroup.name = 'Distant Skyline';
    const skylineGeos = [0, 1, 2, 3].map((v) =>
      this.trackGeo(buildSkylineTowerGeometry(v))
    );
    const skylineCoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.facadeDayTex,
        emissive: new THREE.Color(0x93c5fd),
        emissiveMap: this.facadeNightTex,
        emissiveIntensity: 0.0,
        roughness: 0.35,
        metalness: 0.48,
      })
    );
    const skylineWarmMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.facadeDayTex,
        emissive: new THREE.Color(0xfbbf24),
        emissiveMap: this.facadeNightTex,
        emissiveIntensity: 0.0,
        roughness: 0.35,
        metalness: 0.48,
      })
    );
    this.skylineTowerMats.push(skylineCoolMat, skylineWarmMat);

    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      // Keep a clear corridor opening straight ahead/behind on the road axis
      if (Math.abs(Math.cos(angle)) > 0.96) continue;
      const dist = 148 + (i % 4) * 11;
      const h = 18 + ((i * 19) % 7) * 7.8;
      const w = 7.5 + (i % 3) * 3.5;

      const mat = i % 3 === 0 ? skylineCoolMat : skylineWarmMat;
      const tower = new THREE.Mesh(skylineGeos[i % skylineGeos.length], mat);
      tower.scale.set(w, h, w);
      tower.position.set(
        Math.sin(angle) * dist,
        -2.5,
        -Math.cos(angle) * dist
      );
      tower.rotation.y = -angle;
      tower.xb = {pointerEvents: 'none'};
      this.skylineGroup.add(tower);
    }
    this.horizonGroup.add(this.skylineGroup);

    // 4. Shimmering animated coastal ocean plane along right horizon (visible in Coastal Pacific)
    const oceanGeo = this.trackGeo(
      new THREE.PlaneGeometry(
        250,
        480,
        this.softwareGl ? 18 : 40,
        this.softwareGl ? 24 : 56
      )
    );
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanShaderMat);
    this.oceanMesh.position.set(134, -0.46, 0);
    this.oceanMesh.receiveShadow = false;
    this.oceanMesh.xb = {pointerEvents: 'none'};
    this.oceanMesh.visible = false;
    this.horizonGroup.add(this.oceanMesh);
  }

  private createRidgeGeometry(): THREE.BufferGeometry {
    const vertsPerStep = 2; // bottom, top peak
    const count = (RIDGE_SEGMENTS + 1) * vertsPerStep;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const indices: number[] = [];

    for (let i = 0; i < RIDGE_SEGMENTS; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  private getEffectiveBackgroundPreset(): {
    bg: BackgroundPreset;
    raceEnv: RaceEnvironmentSpec | null;
  } {
    if (this.scenarioId !== 'race') {
      return {bg: BACKGROUND_PRESETS[this.backgroundId], raceEnv: null};
    }
    return resolveRaceBackgroundPreset(
      BACKGROUND_PRESETS,
      this.backgroundId,
      this.raceTrackId
    );
  }

  private getRaceRoadTextureForTrack(trackId: RaceTrackId): THREE.CanvasTexture {
    const env = getRaceEnvironmentSpec(trackId);
    const key = `${env.kerbPrimaryHex}:${env.kerbSecondaryHex}`;
    let tex = this.raceKerbTextures.get(key);
    if (!tex) {
      tex = createRaceRoadTexture(
        this.raceKerbAnisotropy,
        env.kerbPrimaryHex,
        env.kerbSecondaryHex
      );
      this.raceKerbTextures.set(key, tex);
    }
    return tex;
  }

  private updateRidgeMesh(
    geo: THREE.BufferGeometry,
    radius: number,
    tier: 'inner' | 'outer'
  ): void {
    const {bg, raceEnv} = this.getEffectiveBackgroundPreset();
    const snowy = this.weatherId === 'snow';
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('color') as THREE.BufferAttribute;

    let maxH = 1;
    const heights = new Float32Array(RIDGE_SEGMENTS + 1);
    for (let i = 0; i <= RIDGE_SEGMENTS; i++) {
      const angle = (i / RIDGE_SEGMENTS) * Math.PI * 2;
      const h = computeRidgeHeight(angle, bg.horizonMode, tier);
      heights[i] = h;
      if (h > maxH) maxH = h;
    }

    for (let i = 0; i <= RIDGE_SEGMENTS; i++) {
      const angle = (i / RIDGE_SEGMENTS) * Math.PI * 2;
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius;
      const h = heights[i];

      // Base vertex just below ground horizon
      pos.setXYZ(i * 2, x, -4, z);
      // Peak vertex
      pos.setXYZ(i * 2 + 1, x, h - 2.5, z);

      let br: number;
      let bgC: number;
      let bb: number;
      let pr: number;
      let pg: number;
      let pb: number;
      if (raceEnv && !snowy) {
        const peakT = h / maxH;
        const [r0, g0, b0] = raceEnv.ridgeBaseRgb;
        const [r1, g1, b1] = raceEnv.ridgePeakRgb;
        br = r0;
        bgC = g0;
        bb = b0;
        pr = r0 + (r1 - r0) * peakT;
        pg = g0 + (g1 - g0) * peakT;
        pb = b0 + (b1 - b0) * peakT;
      } else {
        [br, bgC, bb] = computeRidgeColor(0.05, bg.horizonMode, snowy);
        [pr, pg, pb] = computeRidgeColor(h / maxH, bg.horizonMode, snowy);
      }
      col.setXYZ(i * 2, br, bgC, bb);
      col.setXYZ(i * 2 + 1, pr, pg, pb);
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  }

  public roadHeightAt(s: number): number {
    if (this.scenarioId === 'race') {
      return evaluateRaceTrackElevation(s, this.raceTrackId);
    }
    if (this.scenarioId === 'hills') {
      const phase = (s / LOOP_LENGTH_M) * Math.PI * 2;
      return Math.sin(phase * 2) * 3.8 + Math.cos(phase) * 2.2;
    }
    if (this.scenarioId === 'tutorial') {
      const wrapped = ((s % LOOP_LENGTH_M) + LOOP_LENGTH_M) % LOOP_LENGTH_M;
      if (wrapped > 140 && wrapped < 260) {
        const t = ((wrapped - 140) / 120) * Math.PI;
        return Math.sin(t) * 2.1;
      }
      return 0;
    }
    return 0;
  }

  public roadGradeAt(s: number): number {
    const ds = 0.5;
    const h0 = this.roadHeightAt(s - ds);
    const h1 = this.roadHeightAt(s + ds);
    return Math.atan2(h1 - h0, ds * 2);
  }

  private buildRoadAndTerrain(): void {
    const count = LOOP_LENGTH_M / this.segmentLength;
    const roadGeo = this.trackGeo(
      new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, this.segmentLength, 1, 1)
    );
    roadGeo.rotateX(-Math.PI / 2);

    const terrainGeo = this.trackGeo(
      new THREE.PlaneGeometry(180, this.segmentLength, 1, 1)
    );
    terrainGeo.rotateX(-Math.PI / 2);
    const terrUv = terrainGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < terrUv.count; i++) {
      terrUv.setXY(i, terrUv.getX(i) * (180 / 6.5), terrUv.getY(i) * (this.segmentLength / 6.5));
    }

    // Roadside gravel shoulder strip (1.6m wide)
    const shoulderGeo = this.trackGeo(
      new THREE.PlaneGeometry(1.6, this.segmentLength, 1, 1)
    );
    shoulderGeo.rotateX(-Math.PI / 2);

    // Sculpted roadside berms for all 6 biome cross-sections (periodic in Z so 20m segments stitch seamlessly)
    const buildBermGeo = (mode: BiomeBermMode, side: -1 | 1): THREE.BufferGeometry => {
      const geo = this.trackGeo(
        new THREE.PlaneGeometry(16, this.segmentLength, 8, 4)
      );
      geo.rotateX(-Math.PI / 2);
      geo.translate(side * 8, 0, 0);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (16 / 6.5), uv.getY(i) * (this.segmentLength / 6.5));
      }
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const localX = Math.abs(pos.getX(v));
        const localZ = pos.getZ(v);
        const zPhase = (localZ + this.segmentLength * 0.5) / this.segmentLength;
        const yOff = evaluateBiomeBermHeight(
          ROAD_HALF_WIDTH + 1.45 + localX,
          ROAD_HALF_WIDTH,
          mode,
          zPhase
        );
        pos.setY(v, yOff);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const bermModes: BiomeBermMode[] = [
      'grass_hills',
      'mountain_cliff',
      'coastal_left_bluff',
      'coastal_right_beach',
      'snow_drifts',
      'desert_dunes',
    ];
    this.bermGeoByMode = {} as Record<
      BiomeBermMode,
      {left: THREE.BufferGeometry; right: THREE.BufferGeometry}
    >;
    for (const mode of bermModes) {
      this.bermGeoByMode[mode] = {
        left: buildBermGeo(mode, -1),
        right: buildBermGeo(mode, 1),
      };
    }

    // Raised concrete urban sidewalk + granite curb
    const sidewalkDeckGeo = this.trackGeo(
      new THREE.BoxGeometry(6.4, 0.14, this.segmentLength)
    );
    const curbGeo = this.trackGeo(
      new THREE.BoxGeometry(0.22, 0.16, this.segmentLength)
    );

    for (let i = 0; i < count; i++) {
      const seg = new THREE.Mesh(roadGeo, this.roadMat);
      seg.receiveShadow = true;
      seg.xb = {pointerEvents: 'none'};
      this.worldRoot.add(seg);
      this.roadSegments.push(seg);

      const terr = new THREE.Mesh(terrainGeo, this.terrainMat);
      terr.receiveShadow = true;
      terr.xb = {pointerEvents: 'none'};
      this.worldRoot.add(terr);
      this.terrainSegments.push(terr);

      const vergeGroup = new THREE.Group();
      vergeGroup.xb = {pointerEvents: 'none'};

      const leftShoulder = new THREE.Mesh(shoulderGeo, this.shoulderMat);
      leftShoulder.position.set(-(ROAD_HALF_WIDTH + 0.8), 0.012, 0);
      leftShoulder.receiveShadow = true;
      leftShoulder.xb = {pointerEvents: 'none'};

      const rightShoulder = new THREE.Mesh(shoulderGeo, this.shoulderMat);
      rightShoulder.position.set(ROAD_HALF_WIDTH + 0.8, 0.012, 0);
      rightShoulder.receiveShadow = true;
      rightShoulder.xb = {pointerEvents: 'none'};

      const leftBerm = new THREE.Mesh(this.bermGeoByMode.grass_hills.left, this.terrainMat);
      leftBerm.position.set(-(ROAD_HALF_WIDTH + 1.55), 0.01, 0);
      leftBerm.receiveShadow = true;
      leftBerm.xb = {pointerEvents: 'none'};

      const rightBerm = new THREE.Mesh(this.bermGeoByMode.grass_hills.right, this.terrainMat);
      rightBerm.position.set(ROAD_HALF_WIDTH + 1.55, 0.01, 0);
      rightBerm.receiveShadow = true;
      rightBerm.xb = {pointerEvents: 'none'};

      const leftSidewalk = new THREE.Group();
      const lDeck = new THREE.Mesh(sidewalkDeckGeo, this.sidewalkMat);
      lDeck.position.set(-(ROAD_HALF_WIDTH + 3.2), 0.07, 0);
      lDeck.receiveShadow = true;
      const lCurb = new THREE.Mesh(curbGeo, this.curbMat);
      lCurb.position.set(-(ROAD_HALF_WIDTH + 0.08), 0.075, 0);
      lCurb.castShadow = false;
      lCurb.receiveShadow = true;
      leftSidewalk.add(lDeck, lCurb);
      leftSidewalk.visible = false;

      const rightSidewalk = new THREE.Group();
      const rDeck = new THREE.Mesh(sidewalkDeckGeo, this.sidewalkMat);
      rDeck.position.set(ROAD_HALF_WIDTH + 3.2, 0.07, 0);
      rDeck.receiveShadow = true;
      const rCurb = new THREE.Mesh(curbGeo, this.curbMat);
      rCurb.position.set(ROAD_HALF_WIDTH + 0.08, 0.075, 0);
      rCurb.castShadow = false;
      rCurb.receiveShadow = true;
      rightSidewalk.add(rDeck, rCurb);
      rightSidewalk.visible = false;

      vergeGroup.add(
        leftShoulder,
        rightShoulder,
        leftBerm,
        rightBerm,
        leftSidewalk,
        rightSidewalk
      );
      this.worldRoot.add(vergeGroup);
      this.vergeSegments.push({
        group: vergeGroup,
        leftShoulder,
        rightShoulder,
        leftBerm,
        rightBerm,
        leftSidewalk,
        rightSidewalk,
      });
    }
  }

  private buildTutorialMarkers(): void {
    this.tutorialMarkersGroup.name = 'Tutorial Markers';
    this.worldRoot.add(this.tutorialMarkersGroup);

    const lineMat = this.trackMat(
      new THREE.MeshBasicMaterial({color: 0x34d399})
    );
    const coneMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0xf97316, roughness: 0.45})
    );
    const signPostMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x64748b, metalness: 0.7, roughness: 0.3})
    );

    const distances = [35, 90, 160, 240];
    for (const d of distances) {
      const strip = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(3.4, 1.2)),
        lineMat
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(LANE_OFFSET, 0.04, -d);
      this.tutorialMarkersGroup.add(strip);

      for (const side of [-1, 1]) {
        const cone = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.24, 0.68, 12)),
          coneMat
        );
        cone.position.set(LANE_OFFSET + side * 1.95, 0.34, -d);
        cone.castShadow = true;
        cone.receiveShadow = true;
        this.tutorialMarkersGroup.add(cone);
      }

      const pole = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8)),
        signPostMat
      );
      pole.position.set(ROAD_HALF_WIDTH + 0.8, 1.1, -d);
      pole.castShadow = true;
      pole.receiveShadow = true;
      this.tutorialMarkersGroup.add(pole);
    }
  }

  private buildTrafficSignals(): void {
    const poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.75,
        roughness: 0.35,
      })
    );
    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.6})
    );
    const stopLineMat = this.trackMat(
      new THREE.MeshBasicMaterial({color: 0xf8fafc})
    );

    const signalPositions = [130, 290, 430];
    signalPositions.forEach((s, idx) => {
      const group = new THREE.Group();
      group.position.set(0, 0, -s);

      const post = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 10)),
        poleMat
      );
      post.position.set(ROAD_HALF_WIDTH + 0.7, 2.7, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.6, 0.16, 0.16)),
        poleMat
      );
      arm.position.set(ROAD_HALF_WIDTH - 2.5, 5.2, 0);
      arm.castShadow = true;
      arm.receiveShadow = true;
      group.add(arm);

      const box = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.48, 1.25, 0.36)),
        housingMat
      );
      box.position.set(LANE_OFFSET, 4.9, 0);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);

      const redMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x331111}));
      const amberMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x332200}));
      const greenMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x22c55e}));

      const lampGeo = this.trackGeo(new THREE.CircleGeometry(0.14, 16));
      const redLamp = new THREE.Mesh(lampGeo, redMat);
      redLamp.position.set(LANE_OFFSET, 5.28, 0.19);
      const amberLamp = new THREE.Mesh(lampGeo, amberMat);
      amberLamp.position.set(LANE_OFFSET, 4.9, 0.19);
      const greenLamp = new THREE.Mesh(lampGeo, greenMat);
      greenLamp.position.set(LANE_OFFSET, 4.52, 0.19);
      group.add(redLamp, amberLamp, greenLamp);

      const stopLine = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(ROAD_HALF_WIDTH - 0.3, 0.45)),
        stopLineMat
      );
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(LANE_OFFSET, 0.035, 6);
      group.add(stopLine);

      for (let c = -3; c <= 3; c++) {
        const stripe = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.52, 2.6)),
          stopLineMat
        );
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(c * 1.05, 0.035, 2.5);
        group.add(stripe);
      }

      this.worldRoot.add(group);
      this.trafficSignals.push({
        group,
        s,
        redMat,
        amberMat,
        greenMat,
        phaseOffset: idx * 7.5,
        state: 'green',
        violatedThisCycle: false,
      });
    });
  }

  private buildStopSigns(): void {
    const postMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.78,
        roughness: 0.3,
      })
    );
    const signBackMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.5,
        roughness: 0.4,
      })
    );
    const signFaceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.stopSignTex,
        alphaTest: 0.45,
        roughness: 0.35,
        side: THREE.FrontSide,
      })
    );
    const stopBarMat = this.trackMat(
      new THREE.MeshBasicMaterial({color: 0xf8fafc})
    );
    const stopTextMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.roadStopTextTex,
        transparent: true,
        depthWrite: false,
      })
    );

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 3.0, 8));
    const faceGeo = this.trackGeo(new THREE.PlaneGeometry(0.96, 0.96));
    const backGeo = this.trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 8));
    backGeo.rotateX(Math.PI / 2);
    const barGeo = this.trackGeo(new THREE.PlaneGeometry(ROAD_HALF_WIDTH - 0.35, 0.44));
    barGeo.rotateX(-Math.PI / 2);
    const stencilGeo = this.trackGeo(new THREE.PlaneGeometry(2.3, 1.35));
    stencilGeo.rotateX(-Math.PI / 2);

    for (const s of STOP_SIGN_POSITIONS) {
      const group = new THREE.Group();
      group.position.set(0, 0, -s);

      // Right-lane STOP sign facing incoming +s traffic (+Z normal)
      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(ROAD_HALF_WIDTH + 0.65, 1.5, 5.5);
      rightPost.castShadow = true;
      rightPost.receiveShadow = true;
      const rightPlateBack = new THREE.Mesh(backGeo, signBackMat);
      rightPlateBack.position.set(ROAD_HALF_WIDTH + 0.65, 2.55, 5.52);
      rightPlateBack.castShadow = true;
      const rightFace = new THREE.Mesh(faceGeo, signFaceMat);
      rightFace.position.set(ROAD_HALF_WIDTH + 0.65, 2.55, 5.545);

      const rightBar = new THREE.Mesh(barGeo, stopBarMat);
      rightBar.position.set(LANE_OFFSET, 0.036, 5.5);
      const rightStencil = new THREE.Mesh(stencilGeo, stopTextMat);
      rightStencil.position.set(LANE_OFFSET, 0.037, 7.3);

      // Oncoming-lane STOP sign facing -s traffic (-Z normal)
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(-(ROAD_HALF_WIDTH + 0.65), 1.5, -5.5);
      leftPost.castShadow = true;
      leftPost.receiveShadow = true;
      const leftPlateBack = new THREE.Mesh(backGeo, signBackMat);
      leftPlateBack.position.set(-(ROAD_HALF_WIDTH + 0.65), 2.55, -5.52);
      leftPlateBack.castShadow = true;
      const leftFace = new THREE.Mesh(faceGeo, signFaceMat);
      leftFace.rotation.y = Math.PI;
      leftFace.position.set(-(ROAD_HALF_WIDTH + 0.65), 2.55, -5.545);

      const leftBar = new THREE.Mesh(barGeo, stopBarMat);
      leftBar.position.set(-LANE_OFFSET, 0.036, -5.5);
      const leftStencil = new THREE.Mesh(stencilGeo, stopTextMat);
      leftStencil.rotation.y = Math.PI;
      leftStencil.position.set(-LANE_OFFSET, 0.037, -7.3);

      group.add(
        rightPost,
        rightPlateBack,
        rightFace,
        rightBar,
        rightStencil,
        leftPost,
        leftPlateBack,
        leftFace,
        leftBar,
        leftStencil
      );
      this.worldRoot.add(group);
      this.stopSigns.push({
        group,
        tracker: {
          s,
          enteredApproach: false,
          stoppedInZone: false,
          violatedThisPass: false,
        },
      });
    }
  }

  private buildHighwayGantries(): void {
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.78,
        roughness: 0.32,
      })
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.gantryTex,
        emissive: new THREE.Color(0x064e3b),
        emissiveMap: this.gantryTex,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      })
    );

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 6.2, 8));
    const trussGeo = this.trackGeo(new THREE.BoxGeometry(11.6, 0.36, 0.36));
    const boardGeo = this.trackGeo(new THREE.BoxGeometry(6.8, 1.75, 0.18));

    for (const z of [140, 360]) {
      const gantry = new THREE.Group();
      gantry.position.set(0, 0, -z);
      gantry.userData.baseZ = z;

      const leftPost = new THREE.Mesh(postGeo, steelMat);
      leftPost.position.set(-ROAD_HALF_WIDTH - 1.3, 3.1, 0);
      leftPost.castShadow = true;
      leftPost.receiveShadow = true;
      const rightPost = new THREE.Mesh(postGeo, steelMat);
      rightPost.position.set(ROAD_HALF_WIDTH + 1.3, 3.1, 0);
      rightPost.castShadow = true;
      rightPost.receiveShadow = true;
      const truss = new THREE.Mesh(trussGeo, steelMat);
      truss.position.set(0, 6.0, 0);
      truss.castShadow = true;
      truss.receiveShadow = true;
      const board = new THREE.Mesh(boardGeo, signMat);
      board.position.set(0, 5.4, 0.22);
      board.castShadow = true;
      board.receiveShadow = true;

      gantry.add(leftPost, rightPost, truss, board);
      this.worldRoot.add(gantry);
      this.highwayGantries.push(gantry);
    }
  }

  private buildRaceStartGantry(): void {
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.82,
        roughness: 0.28,
      })
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.startGantryTex,
        emissive: new THREE.Color(0x0f172a),
        emissiveMap: this.startGantryTex,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      })
    );

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 6.4, 8));
    const trussGeo = this.trackGeo(new THREE.BoxGeometry(15.2, 0.42, 0.42));
    const boardGeo = this.trackGeo(new THREE.BoxGeometry(8.8, 1.85, 0.22));
    const podGeo = this.trackGeo(new THREE.BoxGeometry(4.2, 0.72, 0.28));
    const podHousingMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x090d14, roughness: 0.6})
    );
    const lightGeo = this.trackGeo(new THREE.CircleGeometry(0.21, 16));

    const leftPost = new THREE.Mesh(postGeo, steelMat);
    leftPost.position.set(-RACE_ROAD_HALF_WIDTH_M - 0.9, 3.2, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;
    const rightPost = new THREE.Mesh(postGeo, steelMat);
    rightPost.position.set(RACE_ROAD_HALF_WIDTH_M + 0.9, 3.2, 0);
    rightPost.castShadow = true;
    rightPost.receiveShadow = true;
    const truss = new THREE.Mesh(trussGeo, steelMat);
    truss.position.set(0, 6.1, 0);
    truss.castShadow = true;
    truss.receiveShadow = true;
    const board = new THREE.Mesh(boardGeo, signMat);
    board.position.set(0, 5.45, 0.26);
    board.castShadow = true;
    board.receiveShadow = true;

    const lightBar = new THREE.Mesh(podGeo, podHousingMat);
    lightBar.position.set(0, 4.1, 0.24);
    lightBar.castShadow = true;
    lightBar.receiveShadow = true;

    this.raceLightMats = [];
    for (let i = 0; i < 5; i++) {
      const mat = this.trackMat(new THREE.MeshBasicMaterial({color: 0xef4444}));
      const bulb = new THREE.Mesh(lightGeo, mat);
      bulb.position.set((i - 2) * 0.78, 4.1, 0.39);
      this.raceLightMats.push(mat);
      this.raceStartGantry.add(bulb);
    }

    this.raceStartGantry.add(leftPost, rightPost, truss, board, lightBar);
    this.raceStartGantry.visible = false;
    this.worldRoot.add(this.raceStartGantry);

    const checkeredMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.checkeredTex,
        roughness: 0.75,
      })
    );
    const checkeredGeo = this.trackGeo(
      new THREE.PlaneGeometry(RACE_ROAD_HALF_WIDTH_M * 1.9, 1.45)
    );
    checkeredGeo.rotateX(-Math.PI / 2);
    this.raceCheckeredLine = new THREE.Mesh(checkeredGeo, checkeredMat);
    this.raceCheckeredLine.position.set(0, 0.04, 0);
    this.raceCheckeredLine.receiveShadow = true;
    this.raceCheckeredLine.visible = false;
    this.worldRoot.add(this.raceCheckeredLine);

    this.raceGridGroup.name = 'AI Race Grid';
    this.raceGridGroup.visible = false;
    this.worldRoot.add(this.raceGridGroup);
  }

  private initRaceSharedResources(): void {
    this.raceSharedMats = {
      glassMat: this.trackMat(
        this.softwareGl
          ? new THREE.MeshStandardMaterial({
              color: 0x0a1322,
              roughness: 0.08,
              metalness: 0.55,
            })
          : new THREE.MeshPhysicalMaterial({
              color: 0x0a1322,
              roughness: 0.06,
              metalness: 0.25,
              clearcoat: 1.0,
              clearcoatRoughness: 0.05,
            })
      ),
      trimMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161b22,
          roughness: 0.72,
          metalness: 0.22,
        })
      ),
      chromeMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.9,
          roughness: 0.16,
        })
      ),
      tireMat: this.trackMat(
        new THREE.MeshStandardMaterial({color: 0x14171c, roughness: 0.88})
      ),
      rimMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          metalness: 0.86,
          roughness: 0.2,
        })
      ),
      rotorMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x64748b,
          metalness: 0.78,
          roughness: 0.38,
        })
      ),
      plateMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: this.licensePlateTex,
          roughness: 0.45,
        })
      ),
      shadowMat: this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.44,
        })
      ),
      shadowGeo: this.trackGeo(new THREE.PlaneGeometry(1, 1)).rotateX(-Math.PI / 2),
      poolGeo: this.trackGeo(new THREE.PlaneGeometry(3.2, 8.2)).rotateX(-Math.PI / 2),
      basePlateGeo: this.trackGeo(new THREE.PlaneGeometry(0.46, 0.15)),
    };
  }

  private getOrBuildRaceCarGeos(car: CarPreset) {
    const existing = this.raceGeoCache.get(car.id);
    if (existing) return existing;

    const spec = getShowroomSpecForCar(car);
    const geoSet = buildTrafficCarGeometries(spec);
    this.trackGeo(geoSet.bodyGeo);
    this.trackGeo(geoSet.glassGeo);
    this.trackGeo(geoSet.trimGeo);
    this.trackGeo(geoSet.chromeGeo);
    this.trackGeo(geoSet.headlightGeo);
    this.trackGeo(geoSet.taillightGeo);
    this.trackGeo(geoSet.leftSignalGeo);
    this.trackGeo(geoSet.rightSignalGeo);

    const frontDim = getAxleWheelDimensions(spec, 'front');
    const rearDim = getAxleWheelDimensions(spec, 'rear');
    const frontWheelGeos = buildWheelArchetype(frontDim.radiusM, frontDim.widthM, spec.wheelStyle);
    const rearWheelGeos = buildWheelArchetype(rearDim.radiusM, rearDim.widthM, spec.wheelStyle);
    this.trackGeo(frontWheelGeos.tireGeo);
    this.trackGeo(frontWheelGeos.rimGeo);
    this.trackGeo(rearWheelGeos.tireGeo);
    this.trackGeo(rearWheelGeos.rimGeo);

    const plateY = spec.style === 'supercar' ? 0.36 : 0.45;
    const rearPlateG = this.raceSharedMats.basePlateGeo
      .clone()
      .translate(0, plateY, spec.lengthM * 0.5 + 0.015);
    const frontPlateG = this.raceSharedMats.basePlateGeo
      .clone()
      .rotateY(Math.PI)
      .translate(0, plateY - 0.05, -spec.lengthM * 0.5 - 0.015);
    const mergedPlates = mergeGeometries([rearPlateG, frontPlateG], false);
    rearPlateG.dispose();
    frontPlateG.dispose();
    if (mergedPlates) this.trackGeo(mergedPlates);

    const rotorParts: THREE.BufferGeometry[] = [];
    const caliperParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      for (const axle of ['front', 'rear'] as const) {
        const axleZ = axle === 'front' ? spec.frontAxleZ : spec.rearAxleZ;
        const wheelDim = axle === 'front' ? frontDim : rearDim;
        const wheelGeos = axle === 'front' ? frontWheelGeos : rearWheelGeos;
        const trackHalf = computeWheelMountHalfTrack(spec, axle);
        rotorParts.push(
          wheelGeos.brakeGeo
            .clone()
            .translate(
              side * (trackHalf - wheelDim.widthM * 0.14),
              wheelDim.radiusM,
              axleZ
            )
        );
        const calG = wheelGeos.caliperGeo.clone();
        if (axle === 'rear') calG.rotateX(-Math.PI * 0.35);
        calG.translate(
          side * (trackHalf - wheelDim.widthM * 0.06),
          wheelDim.radiusM,
          axleZ
        );
        caliperParts.push(calG);
      }
    }
    frontWheelGeos.brakeGeo.dispose();
    frontWheelGeos.caliperGeo.dispose();
    rearWheelGeos.brakeGeo.dispose();
    rearWheelGeos.caliperGeo.dispose();
    const mergedRotors = mergeGeometries(rotorParts, false);
    const mergedCalipers = mergeGeometries(caliperParts, false);
    rotorParts.forEach((g) => g.dispose());
    caliperParts.forEach((g) => g.dispose());
    if (mergedRotors) this.trackGeo(mergedRotors);
    if (mergedCalipers) this.trackGeo(mergedCalipers);

    const bundle = {geoSet, frontWheelGeos, rearWheelGeos, mergedPlates, mergedRotors, mergedCalipers};
    this.raceGeoCache.set(car.id, bundle);
    return bundle;
  }

  private rebuildRaceGrid(): void {
    // Clear existing race car wrappers & dispose per-car materials only (geometries are cached)
    for (const entry of this.raceCars) {
      entry.group.removeFromParent();
      entry.headMat.dispose();
      entry.brakeMat.dispose();
    }
    this.raceCars = [];

    const mats = this.raceSharedMats;
    for (const opponent of this.raceState.opponents) {
      const car = opponent.car;
      const spec = getShowroomSpecForCar(car);
      const cached = this.getOrBuildRaceCarGeos(car);

      const group = new THREE.Group();
      const bodyMat = this.trackMat(
        this.softwareGl
          ? new THREE.MeshStandardMaterial({
              color: car.paintHex,
              roughness: 0.18,
              metalness: 0.52,
            })
          : new THREE.MeshPhysicalMaterial({
              color: car.paintHex,
              roughness: 0.2,
              metalness: 0.48,
              clearcoat: this.trafficUseClearcoat ? 0.95 : 0,
              clearcoatRoughness: 0.08,
            })
      );
      const caliperMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.caliperHex,
          roughness: 0.35,
          metalness: 0.4,
        })
      );
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: new THREE.Color(0xfff4d6),
        emissiveIntensity: this.trafficHeadlightBase,
        roughness: 0.15,
      });
      const brakeMat = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: this.trafficIdleBrakeEmissive,
        roughness: 0.2,
      });

      const shadow = new THREE.Mesh(mats.shadowGeo, mats.shadowMat);
      shadow.scale.set(spec.widthM + 0.65, 1, spec.lengthM + 0.6);
      shadow.position.y = 0.035;
      group.add(shadow);

      const headlightPool = new THREE.Mesh(mats.poolGeo, this.headlightPoolMat);
      headlightPool.position.set(0, 0.04, -spec.lengthM * 0.5 - 3.9);
      headlightPool.visible = this.headlightPoolMat.opacity > 0.02;
      group.add(headlightPool);

      const detailMeshes: THREE.Object3D[] = [];
      const shadowCasters: THREE.Mesh[] = [];
      const secondaryShadowCasters: THREE.Mesh[] = [];

      const rBodyMesh = new THREE.Mesh(cached.geoSet.bodyGeo, bodyMat);
      rBodyMesh.castShadow = true;
      rBodyMesh.receiveShadow = true;
      const rGlassMesh = new THREE.Mesh(cached.geoSet.glassGeo, mats.glassMat);
      rGlassMesh.castShadow = true;
      rGlassMesh.receiveShadow = true;
      const rTrimMesh = new THREE.Mesh(cached.geoSet.trimGeo, mats.trimMat);
      rTrimMesh.castShadow = true;
      rTrimMesh.receiveShadow = true;
      const rChromeMesh = new THREE.Mesh(cached.geoSet.chromeGeo, mats.chromeMat);
      rChromeMesh.castShadow = true;
      rChromeMesh.receiveShadow = true;
      detailMeshes.push(rChromeMesh);
      shadowCasters.push(rBodyMesh, rGlassMesh, rTrimMesh);
      secondaryShadowCasters.push(rChromeMesh);

      group.add(
        rBodyMesh,
        rGlassMesh,
        rTrimMesh,
        rChromeMesh,
        new THREE.Mesh(cached.geoSet.headlightGeo, headMat),
        new THREE.Mesh(cached.geoSet.taillightGeo, brakeMat)
      );
      if (cached.mergedPlates) {
        const plateMesh = new THREE.Mesh(cached.mergedPlates, mats.plateMat);
        detailMeshes.push(plateMesh);
        group.add(plateMesh);
      }

      const wheels: THREE.Group[] = [];
      for (const side of [-1, 1]) {
        for (const axle of ['front', 'rear'] as const) {
          const axleZ = axle === 'front' ? spec.frontAxleZ : spec.rearAxleZ;
          const wheelDim = getAxleWheelDimensions(spec, axle);
          const wheelGeos = axle === 'front' ? cached.frontWheelGeos : cached.rearWheelGeos;
          const trackHalf = computeWheelMountHalfTrack(spec, axle);
          const wg = new THREE.Group();
          wg.position.set(side * trackHalf, wheelDim.radiusM, axleZ);
          const tire = new THREE.Mesh(wheelGeos.tireGeo, mats.tireMat);
          tire.castShadow = true;
          tire.receiveShadow = true;
          const rim = new THREE.Mesh(wheelGeos.rimGeo, mats.rimMat);
          rim.position.x = side * 0.015;
          rim.castShadow = true;
          rim.receiveShadow = true;
          secondaryShadowCasters.push(tire, rim);
          wg.add(tire, rim);
          group.add(wg);
          wheels.push(wg);
        }
      }
      if (cached.mergedRotors) {
        const rotorMesh = new THREE.Mesh(cached.mergedRotors, mats.rotorMat);
        detailMeshes.push(rotorMesh);
        group.add(rotorMesh);
      }
      if (cached.mergedCalipers) {
        const calMesh = new THREE.Mesh(cached.mergedCalipers, caliperMat);
        detailMeshes.push(calMesh);
        group.add(calMesh);
      }

      this.raceGridGroup.add(group);
      this.raceCars.push({
        group,
        car,
        spec,
        bodyMat,
        headMat,
        brakeMat,
        headlightPool,
        wheels,
        detailMeshes,
        shadowCasters,
        secondaryShadowCasters,
        wheelRadius: spec.wheelRadiusM,
        prevLaneX: opponent.laneX,
        collisionCooldown: 0,
      });
    }
  }

  private buildRaceCurveLut(baseS: number): void {
    if (this.raceLutBaseS === baseS && this.raceLutTrackId === this.raceTrackId) {
      return;
    }
    this.raceLutBaseS = baseS;
    this.raceLutTrackId = this.raceTrackId;
    const zeroIdx = Math.round((0 - this.RACE_LUT_MIN_S) / this.RACE_LUT_STEP); // 48
    this.raceLutX[zeroIdx] = 0;
    this.raceLutZ[zeroIdx] = 0;
    this.raceLutYaw[zeroIdx] = 0;

    const ds = this.RACE_LUT_STEP;
    let x = 0;
    let z = 0;
    let yaw = 0;
    for (let i = zeroIdx + 1; i < this.raceLutX.length; i++) {
      const sPrev = (i - 1 - zeroIdx) * ds;
      const curv = evaluateRaceTrackCurvature(baseS + sPrev + ds * 0.5, this.raceTrackId);
      const dYaw = curv * ds;
      const midYaw = yaw + dYaw * 0.5;
      x += Math.sin(midYaw) * ds;
      z -= Math.cos(midYaw) * ds;
      yaw += dYaw;
      this.raceLutX[i] = x;
      this.raceLutZ[i] = z;
      this.raceLutYaw[i] = yaw;
    }

    x = 0;
    z = 0;
    yaw = 0;
    for (let i = zeroIdx - 1; i >= 0; i--) {
      const sPrev = (i + 1 - zeroIdx) * ds;
      const curv = evaluateRaceTrackCurvature(baseS + sPrev - ds * 0.5, this.raceTrackId);
      const dYaw = -curv * ds;
      const midYaw = yaw + dYaw * 0.5;
      x -= Math.sin(midYaw) * ds;
      z += Math.cos(midYaw) * ds;
      yaw += dYaw;
      this.raceLutX[i] = x;
      this.raceLutZ[i] = z;
      this.raceLutYaw[i] = yaw;
    }
  }

  private evaluateRaceCurveFrame(
    relS: number,
    baseS: number
  ): {x: number; z: number; yaw: number} {
    if (
      this.raceLutBaseS === baseS &&
      this.raceLutTrackId === this.raceTrackId &&
      relS >= this.RACE_LUT_MIN_S &&
      relS <= this.RACE_LUT_MAX_S
    ) {
      const fIdx = (relS - this.RACE_LUT_MIN_S) / this.RACE_LUT_STEP;
      const i0 = Math.min(this.raceLutX.length - 2, Math.max(0, Math.floor(fIdx)));
      const t = fIdx - i0;
      const i1 = i0 + 1;
      this._raceFrameTmp.x = this.raceLutX[i0] + (this.raceLutX[i1] - this.raceLutX[i0]) * t;
      this._raceFrameTmp.z = this.raceLutZ[i0] + (this.raceLutZ[i1] - this.raceLutZ[i0]) * t;
      this._raceFrameTmp.yaw =
        this.raceLutYaw[i0] + (this.raceLutYaw[i1] - this.raceLutYaw[i0]) * t;
      return this._raceFrameTmp;
    }

    const step = 10;
    const dir = relS >= 0 ? 1 : -1;
    let remaining = Math.abs(relS);
    let s = 0;
    let x = 0;
    let z = 0;
    let yaw = 0;

    while (remaining > 1e-4) {
      const ds = Math.min(step, remaining);
      const midS = baseS + dir * (s + ds * 0.5);
      const curv = evaluateRaceTrackCurvature(midS, this.raceTrackId);
      const dYaw = dir * curv * ds;
      const midYaw = yaw + dYaw * 0.5;
      x += dir * Math.sin(midYaw) * ds;
      z -= dir * Math.cos(midYaw) * ds;
      yaw += dYaw;
      s += ds;
      remaining -= ds;
    }

    return {x, z, yaw};
  }

  private createRealisticTreeInstance(
    index: number,
    side: number,
    isDeep: boolean,
    isCityBuildingRow: boolean,
    isPrimary: boolean,
    ruralPos: THREE.Vector3,
    shadowGeo: THREE.BufferGeometry,
    urbanPlanter?: THREE.Group
  ): THREE.Group {
    const group = new THREE.Group();
    const species = getTreeSpeciesForBiome(this.backgroundId, index, side, this.weatherId);
    const variant = (index + (isDeep ? 1 : 0)) % 2;
    const arch = this.treeArchetypes[species][variant];

    const castTreeShadow = !isDeep || !this.softwareGl;
    const barkMesh = new THREE.Mesh(arch.barkGeo, this.barkMaterials[species]);
    barkMesh.castShadow = castTreeShadow;
    barkMesh.receiveShadow = true;
    barkMesh.xb = {pointerEvents: 'none'};

    const foliageMesh = new THREE.Mesh(
      arch.foliageGeo,
      this.foliageMaterials[species]
    );
    foliageMesh.castShadow = castTreeShadow;
    foliageMesh.receiveShadow = true;
    foliageMesh.xb = {pointerEvents: 'none'};

    const groundShadow = new THREE.Mesh(shadowGeo, this.treeShadowMat);
    groundShadow.position.y = 0.035;
    groundShadow.xb = {pointerEvents: 'none'};

    group.add(groundShadow, barkMesh, foliageMesh);

    const scaleBase = isDeep
      ? 1.15 + ((index * 17 + (side > 0 ? 5 : 2)) % 6) * 0.07
      : 0.84 + ((index * 13 + (side > 0 ? 3 : 1)) % 7) * 0.055;
    group.scale.setScalar(scaleBase);
    group.position.copy(ruralPos);
    group.rotation.y = (index * 1.93 + side * 0.77 + (isDeep ? 2.1 : 0)) % (Math.PI * 2);

    this.treeInstances.push({
      group,
      barkMesh,
      foliageMesh,
      groundShadow,
      species,
      variant,
      index,
      side,
      swayPhase: index * 1.37 + (isDeep ? 0.9 : 0) + (side > 0 ? 2.4 : 0),
      isDeep,
      isCityBuildingRow,
      isPrimary,
      baseVisible: true,
      ruralPos: ruralPos.clone(),
      ruralScale: scaleBase,
      urbanPlanter,
    });
    return group;
  }

  private buildSceneryProps(): void {
    const boulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x9c5b37, roughness: 0.92})
    );
    const guardrailMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.75,
        roughness: 0.38,
      })
    );
    const reflectorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.45,
      })
    );
    const lampPoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x475569, metalness: 0.8, roughness: 0.3})
    );
    const planterRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x767e88, roughness: 0.82, metalness: 0.06})
    );
    const planterSoilMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x3a2d22, roughness: 0.95})
    );

    const treeShadowGeo = this.trackGeo(new THREE.PlaneGeometry(3.4, 3.4));
    treeShadowGeo.rotateX(-Math.PI / 2);
    const treePitRimGeo = this.trackGeo(new THREE.BoxGeometry(1.56, 0.14, 1.56));
    const treePitSoilGeo = this.trackGeo(new THREE.BoxGeometry(1.32, 0.16, 1.32));
    const shrubBoxRimGeo = this.trackGeo(new THREE.BoxGeometry(1.34, 0.24, 1.34));
    const shrubBoxSoilGeo = this.trackGeo(new THREE.BoxGeometry(1.12, 0.26, 1.12));
    const boulderGeo = this.trackGeo(new THREE.DodecahedronGeometry(1.35, 0));
    const railBeamGeo = new THREE.BoxGeometry(0.12, 0.24, 24);
    const railPostGeo = new THREE.BoxGeometry(0.1, 0.72, 0.1);
    const reflectorGeo = new THREE.BoxGeometry(0.14, 0.14, 0.08);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8);
    const armGeo = new THREE.BoxGeometry(1.2, 0.08, 0.08);
    const bulbGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 0.12, 0.26));

    const mergedRailSteelBySide = new Map<number, THREE.BufferGeometry>();
    const mergedRailReflBySide = new Map<number, THREE.BufferGeometry>();
    const mergedLampPoleBySide = new Map<number, THREE.BufferGeometry>();
    for (const sSide of [-1, 1]) {
      const rX = -sSide * 2.55;
      const beam = railBeamGeo.clone().translate(rX, 0.62, 0);
      const postA = railPostGeo.clone().translate(rX, 0.36, -6);
      const postB = railPostGeo.clone().translate(rX, 0.36, 6);
      const mergedSteel = mergeGeometries([beam, postA, postB], false);
      beam.dispose();
      postA.dispose();
      postB.dispose();
      if (mergedSteel) {
        this.trackGeo(mergedSteel);
        mergedRailSteelBySide.set(sSide, mergedSteel);
      }

      const reflA = reflectorGeo.clone().translate(rX - sSide * 0.06, 0.68, -6);
      const reflB = reflectorGeo.clone().translate(rX - sSide * 0.06, 0.68, 6);
      const mergedRefl = mergeGeometries([reflA, reflB], false);
      reflA.dispose();
      reflB.dispose();
      if (mergedRefl) {
        this.trackGeo(mergedRefl);
        mergedRailReflBySide.set(sSide, mergedRefl);
      }

      const polePart = poleGeo.clone().translate(-sSide * 2.0, 2.7, 0);
      const armPart = armGeo.clone().translate(-sSide * 1.45, 5.36, 0);
      const mergedPole = mergeGeometries([polePart, armPart], false);
      polePart.dispose();
      armPart.dispose();
      if (mergedPole) {
        this.trackGeo(mergedPole);
        mergedLampPoleBySide.set(sSide, mergedPole);
      }
    }
    railBeamGeo.dispose();
    railPostGeo.dispose();
    reflectorGeo.dispose();
    poleGeo.dispose();
    armGeo.dispose();

    let treeCounter = 0;
    let plotCounter = 0;
    for (let z = 12; z < LOOP_LENGTH_M; z += 24) {
      for (const side of [-1, 1]) {
        const prop = new THREE.Group();
        const xBase = side * (ROAD_HALF_WIDTH + 3.2);
        prop.position.set(xBase, 0, -z);
        prop.userData.baseZ = z;
        prop.userData.side = side;
        const isCityBuildingRow = z % 48 === 12 || (z + (side > 0 ? 24 : 0)) % 96 === 36;
        prop.userData.isCityBuilding = isCityBuildingRow;

        // Roadside steel guardrail & reflective delineators (merged static sub-meshes)
        const railGroup = new THREE.Group();
        const railSteelGeo = mergedRailSteelBySide.get(side);
        if (railSteelGeo) {
          const railSteelMesh = new THREE.Mesh(railSteelGeo, guardrailMat);
          railSteelMesh.castShadow = true;
          railSteelMesh.receiveShadow = true;
          railSteelMesh.xb = {pointerEvents: 'none'};
          prop.userData.railSteelMesh = railSteelMesh;
          railGroup.add(railSteelMesh);
        }
        const railReflGeo = mergedRailReflBySide.get(side);
        if (railReflGeo) {
          const railReflMesh = new THREE.Mesh(railReflGeo, reflectorMat);
          railReflMesh.xb = {pointerEvents: 'none'};
          prop.userData.railReflMesh = railReflMesh;
          railGroup.add(railReflMesh);
        }
        prop.userData.guardrailGroup = railGroup;
        prop.add(railGroup);

        // Streetlamp (merged post+arm + emissive bulb)
        const lampGroup = new THREE.Group();
        const lampPoleGeo = mergedLampPoleBySide.get(side);
        if (lampPoleGeo) {
          const lampPoleMesh = new THREE.Mesh(lampPoleGeo, lampPoleMat);
          lampPoleMesh.castShadow = true;
          lampPoleMesh.receiveShadow = true;
          lampPoleMesh.xb = {pointerEvents: 'none'};
          prop.userData.lampPoleMesh = lampPoleMesh;
          lampGroup.add(lampPoleMesh);
        }
        const bulb = new THREE.Mesh(bulbGeo, this.lampBulbMat);
        bulb.position.set(-side * 1.15, 5.28, 0);
        bulb.xb = {pointerEvents: 'none'};
        lampGroup.add(bulb);
        prop.userData.lampGroup = lampGroup;
        prop.add(lampGroup);

        // Natural multi-depth tree grove + roadside shrubbery + urban sidewalk tree pits
        const treeIdx = treeCounter++;
        const lateralJitter = ((treeIdx * 7) % 5) * 0.42;
        const primaryZ = side > 0 ? 4.8 : 2.9;
        const primaryRuralX = side * (1.85 + lateralJitter);
        const primaryRuralY = evaluateVergeGroundOffset(
          Math.abs(xBase + primaryRuralX),
          ROAD_HALF_WIDTH,
          false,
          false
        );

        const treePit = new THREE.Group();
        treePit.position.set(-side * 0.85, 0.14, primaryZ);
        const pitRim = new THREE.Mesh(treePitRimGeo, planterRimMat);
        pitRim.position.y = 0.04;
        pitRim.castShadow = false;
        pitRim.receiveShadow = true;
        const pitSoil = new THREE.Mesh(treePitSoilGeo, planterSoilMat);
        pitSoil.position.y = 0.045;
        pitSoil.receiveShadow = true;
        treePit.add(pitRim, pitSoil);
        treePit.visible = false;
        prop.add(treePit);

        const primaryTree = this.createRealisticTreeInstance(
          treeIdx,
          side,
          false,
          isCityBuildingRow,
          true,
          new THREE.Vector3(primaryRuralX, primaryRuralY, primaryZ),
          treeShadowGeo,
          treePit
        );
        prop.add(primaryTree);

        // Secondary grove companion tree for natural woodland clustering (non-urban)
        if (treeIdx % 3 !== 1) {
          const groveX = side * (4.6 + ((treeIdx * 5) % 4) * 0.9);
          const groveY = evaluateVergeGroundOffset(
            Math.abs(xBase + groveX),
            ROAD_HALF_WIDTH,
            false,
            false
          );
          const groveTree = this.createRealisticTreeInstance(
            treeIdx + 19,
            side,
            true,
            true, // hide when city buildings occupy block
            false,
            new THREE.Vector3(groveX, groveY, side > 0 ? -1.4 : 8.2),
            treeShadowGeo
          );
          prop.add(groveTree);
        }

        const deepX = side * (9.2 + ((treeIdx * 11) % 6) * 1.3);
        const deepY = evaluateVergeGroundOffset(
          Math.abs(xBase + deepX),
          ROAD_HALF_WIDTH,
          false,
          false
        );
        const deepTree = this.createRealisticTreeInstance(
          treeIdx + 41,
          side,
          true,
          isCityBuildingRow,
          false,
          new THREE.Vector3(deepX, deepY, side > 0 ? -6.2 : -4.4),
          treeShadowGeo
        );
        prop.add(deepTree);

        // Lush roadside shrubs & understory bushes (grounded on berm in rural, sidewalk planters in urban)
        for (let b = 0; b < 2; b++) {
          const bushArch = this.bushArchetypes[(treeIdx + b) % this.bushArchetypes.length];
          const bushMesh = new THREE.Mesh(bushArch.foliageGeo, this.bushMat);
          bushMesh.xb = {pointerEvents: 'none'};
          bushMesh.castShadow = true;
          bushMesh.receiveShadow = true;
          const bScale = 0.72 + ((treeIdx * 3 + b * 7) % 5) * 0.13;
          bushMesh.scale.setScalar(bScale);
          bushMesh.rotation.y = ((treeIdx + b) * 1.7) % (Math.PI * 2);

          const rx = side * (b === 0 ? 1.05 + (treeIdx % 3) * 0.35 : 4.2 + (treeIdx % 4) * 0.5);
          const rz = b === 0 ? (side > 0 ? -4.2 : 6.8) : (side > 0 ? 8.6 : -6.2);
          const ry = evaluateVergeGroundOffset(
            Math.abs(xBase + rx),
            ROAD_HALF_WIDTH,
            false,
            false
          );
          const ruralPos = new THREE.Vector3(rx, ry, rz);
          bushMesh.position.copy(ruralPos);
          prop.add(bushMesh);

          let urbanPlanter: THREE.Group | undefined;
          let urbanPos: THREE.Vector3 | undefined;
          if (b === 0) {
            const boxX = -side * 0.85;
            urbanPlanter = new THREE.Group();
            urbanPlanter.position.set(boxX, 0.14, rz);
            const boxRim = new THREE.Mesh(shrubBoxRimGeo, planterRimMat);
            boxRim.position.y = 0.12;
            boxRim.castShadow = false;
            boxRim.receiveShadow = true;
            const boxSoil = new THREE.Mesh(shrubBoxSoilGeo, planterSoilMat);
            boxSoil.position.y = 0.12;
            boxSoil.receiveShadow = true;
            urbanPlanter.add(boxRim, boxSoil);
            urbanPlanter.visible = false;
            prop.add(urbanPlanter);
            urbanPos = new THREE.Vector3(boxX, 0.28, rz);
          }

          this.bushInstances.push({
            mesh: bushMesh,
            side,
            isCityBuildingRow: b === 1 || isCityBuildingRow,
            baseVisible: true,
            ruralPos,
            urbanPos,
            urbanPlanter,
          });
        }

        // Desert sandstone boulders (for Desert Canyon mode)
        const rock = new THREE.Mesh(boulderGeo, boulderMat);
        rock.scale.set(1.2, 0.8 + (z % 3) * 0.35, 1.4);
        rock.position.set(side * 2.6, 0.65, 5.2);
        rock.rotation.y = (z + side) * 0.6;
        rock.castShadow = true;
        rock.receiveShadow = true;
        rock.visible = false;
        prop.userData.boulderMesh = rock;
        prop.userData.boulderVisible = false;
        prop.add(rock);

        // Multi-part architectural building grounded cleanly behind the urban sidewalk
        if (isCityBuildingRow) {
          const plotIdx = plotCounter++;
          const archId = getBuildingArchetypeForPlot(plotIdx, side);
          const variant = (plotIdx + (side > 0 ? 1 : 0)) % 2;
          const bundle = this.bldgArchetypes.get(`${archId}:${variant}`)!;

          const bldg = new THREE.Group();
          bldg.xb = {pointerEvents: 'none'};

          const facadeMesh = new THREE.Mesh(
            bundle.facadeGeo,
            this.bldgFacadeMats[bundle.facadeKind]
          );
          const storeMesh = new THREE.Mesh(
            bundle.storefrontGeo,
            this.bldgStorefrontMat
          );
          const trimMesh = new THREE.Mesh(bundle.trimGeo, this.bldgTrimMat);
          const roofMesh = new THREE.Mesh(bundle.roofGeo, this.bldgRoofMat);
          facadeMesh.castShadow = true;
          facadeMesh.receiveShadow = true;
          storeMesh.castShadow = true;
          storeMesh.receiveShadow = true;
          trimMesh.castShadow = true;
          trimMesh.receiveShadow = true;
          roofMesh.castShadow = true;
          roofMesh.receiveShadow = true;
          facadeMesh.xb = {pointerEvents: 'none'};
          storeMesh.xb = {pointerEvents: 'none'};
          trimMesh.xb = {pointerEvents: 'none'};
          roofMesh.xb = {pointerEvents: 'none'};

          bldg.add(facadeMesh, storeMesh, trimMesh, roofMesh);
          // Street-facing front of building archetypes is local -X:
          // On right side (+1), keep rotY = 0 (-X points toward road); on left side (-1), rotate Math.PI.
          bldg.rotation.y = side > 0 ? 0 : Math.PI;
          bldg.position.set(side * (3.25 + bundle.widthX * 0.5), 0.1, 0);
          prop.userData.buildingGroup = bldg;
          prop.userData.facadeMesh = facadeMesh;
          prop.userData.storeMesh = storeMesh;
          prop.userData.trimMesh = trimMesh;
          prop.userData.roofMesh = roofMesh;
          prop.userData.bldgVisible = false;
          prop.add(bldg);
        }

        this.worldRoot.add(prop);
        this.propGroups.push(prop);
      }
    }
  }

  private buildBiomeSceneryPools(): void {
    const initPool = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      placements: BiomePropPlacement[],
      castShadow: boolean
    ): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(this.trackGeo(geo), mat, placements.length);
      mesh.frustumCulled = false;
      mesh.castShadow = castShadow && this.shadowsEnabled;
      mesh.receiveShadow = true;
      mesh.visible = false;
      mesh.xb = {pointerEvents: 'none'};
      const col = new THREE.Color();
      for (let i = 0; i < placements.length; i++) {
        const tf = placements[i].tintFactor;
        col.setRGB(tf, tf * 0.99, tf * 0.97);
        mesh.setColorAt(i, col);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.worldRoot.add(mesh);
      return mesh;
    };

    const sw = this.softwareGl;
    this.cliffPlacements = computeBiomePropPlacements(
      101,
      sw ? 22 : 36,
      BIOME_PROP_CORRIDOR_M,
      13.0,
      25.5,
      0.88,
      1.48,
      'both',
      CLIFF_CLEARANCE
    );
    this.cliffInstancedMesh = initPool(
      buildCraggyCliffGeometry(),
      this.cliffMat,
      this.cliffPlacements,
      true
    );

    this.boulderPlacements = computeBiomePropPlacements(
      202,
      sw ? 36 : 64,
      BIOME_PROP_CORRIDOR_M,
      2.1,
      14.5,
      0.72,
      1.62,
      'both',
      BOULDER_CLEARANCE
    );
    this.boulderInstancedMesh = initPool(
      buildNaturalBoulderGeometry(),
      this.boulderMat,
      this.boulderPlacements,
      true
    );

    this.moundPlacements = computeBiomePropPlacements(
      303,
      sw ? 26 : 44,
      BIOME_PROP_CORRIDOR_M,
      9.5,
      23.5,
      0.9,
      1.55,
      'both',
      MOUND_CLEARANCE
    );
    this.moundInstancedMesh = initPool(
      buildSoftDuneMoundGeometry(),
      this.moundMat,
      this.moundPlacements,
      false
    );

    this.icePlacements = computeBiomePropPlacements(
      404,
      sw ? 26 : 44,
      BIOME_PROP_CORRIDOR_M,
      2.0,
      10.5,
      0.95,
      1.7,
      'both',
      ICE_CLEARANCE
    );
    this.iceInstancedMesh = initPool(
      buildIceCrystalClusterGeometry(),
      this.iceMat,
      this.icePlacements,
      true
    );

    this.agavePlacements = computeBiomePropPlacements(
      505,
      sw ? 42 : 76,
      BIOME_PROP_CORRIDOR_M,
      1.8,
      11.5,
      0.95,
      1.55,
      'both',
      AGAVE_CLEARANCE
    );
    this.agaveInstancedMesh = initPool(
      buildDesertAgaveGeometry(),
      this.agaveMat,
      this.agavePlacements,
      false
    );
  }

  private updateBiomeInstancedPool(
    mesh: THREE.InstancedMesh,
    placements: BiomePropPlacement[],
    wrappedS: number,
    activeRoadHalfWidth: number,
    isRace: boolean,
    isCoastal: boolean,
    skipRightInCoastal: boolean,
    maxRightLatCoastalM: number,
    sinkOffsetM: number,
    clearance?: BiomePropClearanceSpec
  ): void {
    if (!mesh.visible || placements.length === 0) return;
    const maxAheadM = Math.min(BIOME_PROP_CORRIDOR_M - BIOME_PROP_BEHIND_M, this.farCullDistanceM);
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const rel =
        (((p.relS - wrappedS + BIOME_PROP_BEHIND_M) % BIOME_PROP_CORRIDOR_M) +
          BIOME_PROP_CORRIDOR_M) %
          BIOME_PROP_CORRIDOR_M -
        BIOME_PROP_BEHIND_M;
      const safeLateralDist = resolveSafeBiomePropLateralDist(p, isRace, clearance);
      const coastalHidden =
        isCoastal && p.side > 0 && (skipRightInCoastal || safeLateralDist > maxRightLatCoastalM);
      if (coastalHidden || rel < -20 || rel > maxAheadM) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const worldS = wrappedS + rel;
      const absLat = activeRoadHalfWidth + safeLateralDist;
      const bermMode = p.side < 0 ? this.activeBermModeLeft : this.activeBermModeRight;
      const zPhase =
        (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
        this.segmentLength;
      const bermY = evaluateBiomeBermHeight(absLat, activeRoadHalfWidth, bermMode, zPhase);
      const h = this.roadHeightAt(worldS) + bermY - sinkOffsetM;
      const lat = p.side * absLat;

      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
        _dummy.position.set(
          frame.x + lat * Math.cos(frame.yaw),
          h,
          -wrappedS + frame.z + lat * Math.sin(frame.yaw)
        );
        _dummy.rotation.set(p.pitch, -frame.yaw + p.yaw, p.roll);
      } else {
        _dummy.position.set(lat, h, -worldS);
        _dummy.rotation.set(p.pitch, p.yaw, p.roll);
      }
      _dummy.scale.set(p.scaleX, p.scaleY, p.scaleZ);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private buildTrafficCars(): void {
    const glassMat = this.trackMat(
      this.softwareGl
        ? new THREE.MeshStandardMaterial({
            color: 0x0a1322,
            roughness: 0.08,
            metalness: 0.55,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x0a1322,
            roughness: 0.06,
            metalness: 0.25,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
          })
    );
    this.trafficGlassMat = glassMat;
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b22,
        roughness: 0.72,
        metalness: 0.22,
      })
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.9,
        roughness: 0.16,
      })
    );
    const tireMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x14171c, roughness: 0.88})
    );
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.86,
        roughness: 0.2,
      })
    );
    const rotorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.78,
        roughness: 0.38,
      })
    );
    const plateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.licensePlateTex,
        roughness: 0.45,
      })
    );
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.44,
      })
    );

    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    shadowGeo.rotateX(-Math.PI / 2);
    const basePlateGeo = new THREE.PlaneGeometry(0.46, 0.15);
    const poolGeo = this.trackGeo(new THREE.PlaneGeometry(3.2, 8.2));
    poolGeo.rotateX(-Math.PI / 2);

    const initialAgents = createInitialTrafficAgents(MAX_TRAFFIC_VEHICLES);
    const altPaints = [
      0xf1f5f9, 0x0f766e, 0x7c3aed, 0xb91c1c,
      0x1d4ed8, 0xd97706, 0x334155, 0x047857,
    ];
    const archetypeCache: Array<{
      geoSet: ReturnType<typeof buildTrafficCarGeometries>;
      wheelGeos: ReturnType<typeof buildWheelArchetype>;
      mergedPlates: THREE.BufferGeometry | null;
      mergedRotors: THREE.BufferGeometry | null;
      mergedCalipers: THREE.BufferGeometry | null;
    }> = [];

    for (let i = 0; i < MAX_TRAFFIC_VEHICLES; i++) {
      const archetypeIdx = i % TRAFFIC_CAR_FLEET.length;
      const spec = TRAFFIC_CAR_FLEET[archetypeIdx];

      if (!archetypeCache[archetypeIdx]) {
        const geoSet = buildTrafficCarGeometries(spec);
        this.trackGeo(geoSet.bodyGeo);
        this.trackGeo(geoSet.glassGeo);
        this.trackGeo(geoSet.trimGeo);
        this.trackGeo(geoSet.chromeGeo);
        this.trackGeo(geoSet.headlightGeo);
        this.trackGeo(geoSet.taillightGeo);
        this.trackGeo(geoSet.leftSignalGeo);
        this.trackGeo(geoSet.rightSignalGeo);

        const wheelGeos = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM, spec.wheelStyle);
        this.trackGeo(wheelGeos.tireGeo);
        this.trackGeo(wheelGeos.rimGeo);

        const plateY = spec.style === 'suv' ? 0.54 : spec.style === 'supercar' ? 0.36 : 0.45;
        const rearPlateG = basePlateGeo.clone().translate(0, plateY, spec.lengthM * 0.5 + 0.015);
        const frontPlateG = basePlateGeo
          .clone()
          .rotateY(Math.PI)
          .translate(0, plateY - 0.05, -spec.lengthM * 0.5 - 0.015);
        const mergedPlates = mergeGeometries([rearPlateG, frontPlateG], false);
        rearPlateG.dispose();
        frontPlateG.dispose();
        if (mergedPlates) this.trackGeo(mergedPlates);

        const rotorParts: THREE.BufferGeometry[] = [];
        const caliperParts: THREE.BufferGeometry[] = [];
        const trackHalf = spec.widthM * 0.5 - spec.wheelWidthM * 0.45;
        for (const side of [-1, 1]) {
          for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
            rotorParts.push(
              wheelGeos.brakeGeo
                .clone()
                .translate(
                  side * (trackHalf - spec.wheelWidthM * 0.16),
                  spec.wheelRadiusM,
                  axleZ
                )
            );
            const calG = wheelGeos.caliperGeo.clone();
            if (axleZ > 0) calG.rotateX(-Math.PI * 0.35);
            calG.translate(
              side * (trackHalf - spec.wheelWidthM * 0.08),
              spec.wheelRadiusM,
              axleZ
            );
            caliperParts.push(calG);
          }
        }
        wheelGeos.brakeGeo.dispose();
        wheelGeos.caliperGeo.dispose();
        const mergedRotors = mergeGeometries(rotorParts, false);
        const mergedCalipers = mergeGeometries(caliperParts, false);
        rotorParts.forEach((g) => g.dispose());
        caliperParts.forEach((g) => g.dispose());
        if (mergedRotors) this.trackGeo(mergedRotors);
        if (mergedCalipers) this.trackGeo(mergedCalipers);

        archetypeCache[archetypeIdx] = {
          geoSet,
          wheelGeos,
          mergedPlates,
          mergedRotors,
          mergedCalipers,
        };
      }

      const cached = archetypeCache[archetypeIdx];
      const {geoSet, wheelGeos, mergedPlates, mergedRotors, mergedCalipers} = cached;
      const paintHex =
        i < TRAFFIC_CAR_FLEET.length ? spec.paintHex : altPaints[i % altPaints.length];

      const group = new THREE.Group();
      const bodyMat = this.trackMat(
        this.softwareGl
          ? new THREE.MeshStandardMaterial({
              color: paintHex,
              roughness: 0.18,
              metalness: 0.52,
            })
          : new THREE.MeshPhysicalMaterial({
              color: paintHex,
              roughness: 0.22,
              metalness: 0.45,
              clearcoat: this.trafficUseClearcoat ? 0.94 : 0,
              clearcoatRoughness: 0.08,
            })
      );
      const caliperMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.caliperHex,
          roughness: 0.35,
          metalness: 0.4,
        })
      );
      const headMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: new THREE.Color(0xfff4d6),
          emissiveIntensity: 0.6,
          roughness: 0.15,
        })
      );
      const brakeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          emissive: new THREE.Color(0xef4444),
          emissiveIntensity: 0.3,
          roughness: 0.2,
        })
      );
      const leftSigMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x451a03,
          emissive: new THREE.Color(0xf59e0b),
          emissiveIntensity: 0.0,
          roughness: 0.22,
        })
      );
      const rightSigMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x451a03,
          emissive: new THREE.Color(0xf59e0b),
          emissiveIntensity: 0.0,
          roughness: 0.22,
        })
      );

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.scale.set(spec.widthM + 0.65, 1, spec.lengthM + 0.6);
      shadow.position.y = 0.035;
      group.add(shadow);

      const headlightPool = new THREE.Mesh(poolGeo, this.headlightPoolMat);
      headlightPool.position.set(0, 0.04, -spec.lengthM * 0.5 - 3.9);
      headlightPool.visible = false;
      group.add(headlightPool);

      const detailMeshes: THREE.Object3D[] = [];
      const shadowCasters: THREE.Mesh[] = [];
      const secondaryShadowCasters: THREE.Mesh[] = [];

      const bodyMesh = new THREE.Mesh(geoSet.bodyGeo, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      const glassMesh = new THREE.Mesh(geoSet.glassGeo, glassMat);
      glassMesh.castShadow = true;
      glassMesh.receiveShadow = true;
      const trimMesh = new THREE.Mesh(geoSet.trimGeo, trimMat);
      trimMesh.castShadow = true;
      trimMesh.receiveShadow = true;
      const chromeMesh = new THREE.Mesh(geoSet.chromeGeo, chromeMat);
      chromeMesh.castShadow = true;
      chromeMesh.receiveShadow = true;
      detailMeshes.push(chromeMesh);
      shadowCasters.push(bodyMesh, glassMesh, trimMesh);
      secondaryShadowCasters.push(chromeMesh);

      const headMesh = new THREE.Mesh(geoSet.headlightGeo, headMat);
      const tailMesh = new THREE.Mesh(geoSet.taillightGeo, brakeMat);
      const leftSigMesh = new THREE.Mesh(geoSet.leftSignalGeo, leftSigMat);
      const rightSigMesh = new THREE.Mesh(geoSet.rightSignalGeo, rightSigMat);
      group.add(
        bodyMesh,
        glassMesh,
        trimMesh,
        chromeMesh,
        headMesh,
        tailMesh,
        leftSigMesh,
        rightSigMesh
      );

      if (mergedPlates) {
        const plateMesh = new THREE.Mesh(mergedPlates, plateMat);
        detailMeshes.push(plateMesh);
        group.add(plateMesh);
      }

      const wheels: THREE.Group[] = [];
      const trackHalf = spec.widthM * 0.5 - spec.wheelWidthM * 0.45;
      for (const side of [-1, 1]) {
        for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
          const wheelSpinGroup = new THREE.Group();
          wheelSpinGroup.position.set(side * trackHalf, spec.wheelRadiusM, axleZ);

          const tire = new THREE.Mesh(wheelGeos.tireGeo, tireMat);
          tire.castShadow = true;
          tire.receiveShadow = true;
          const rim = new THREE.Mesh(wheelGeos.rimGeo, rimMat);
          rim.position.x = side * 0.015;
          rim.castShadow = true;
          rim.receiveShadow = true;
          secondaryShadowCasters.push(tire, rim);
          wheelSpinGroup.add(tire, rim);
          group.add(wheelSpinGroup);
          wheels.push(wheelSpinGroup);
        }
      }
      if (mergedRotors) {
        const rotorMesh = new THREE.Mesh(mergedRotors, rotorMat);
        detailMeshes.push(rotorMesh);
        group.add(rotorMesh);
      }
      if (mergedCalipers) {
        const calMesh = new THREE.Mesh(mergedCalipers, caliperMat);
        detailMeshes.push(calMesh);
        group.add(calMesh);
      }

      const agent = initialAgents[i];
      if (agent.direction === -1) {
        group.rotation.y = Math.PI;
      }
      group.visible =
        SCENARIO_PRESETS[this.scenarioId].hasTraffic && i < this.trafficVehicleCount;

      this.worldRoot.add(group);
      this.trafficCars.push({
        group,
        spec,
        agent,
        bodyMat,
        headMat,
        brakeMat,
        leftSigMat,
        rightSigMat,
        headlightPool,
        wheels,
        detailMeshes,
        shadowCasters,
        secondaryShadowCasters,
        wheelRadius: spec.wheelRadiusM,
        prevLaneX: agent.laneX,
        collisionCooldown: 0,
      });
    }

    basePlateGeo.dispose();
  }

  private buildWeatherParticles(): void {
    const rainGeo = this.trackGeo(new THREE.BoxGeometry(0.015, 0.45, 0.015));
    const rainMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xcbe4ff,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );
    this.rainMesh = new THREE.InstancedMesh(
      rainGeo,
      rainMat,
      NUM_RAIN_PARTICLES
    );
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < NUM_RAIN_PARTICLES; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 24;
      this.rainOffsets[i * 3 + 1] = Math.random() * 10;
      this.rainOffsets[i * 3 + 2] = -24 + Math.random() * 26;
    }
    this.weatherGroup.add(this.rainMesh);

    const snowGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.04, 0));
    const snowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.snowMesh = new THREE.InstancedMesh(
      snowGeo,
      snowMat,
      NUM_SNOW_PARTICLES
    );
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    for (let i = 0; i < NUM_SNOW_PARTICLES; i++) {
      this.snowOffsets[i * 4] = (Math.random() - 0.5) * 26;
      this.snowOffsets[i * 4 + 1] = Math.random() * 10;
      this.snowOffsets[i * 4 + 2] = -26 + Math.random() * 28;
      this.snowOffsets[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    this.weatherGroup.add(this.snowMesh);
  }

  private buildTireVfx(): void {
    const puffGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
    this.tireSmokeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    this.tireSmokeMesh = new THREE.InstancedMesh(
      puffGeo,
      this.tireSmokeMat,
      NUM_TIRE_SMOKE_PUFFS
    );
    this.tireSmokeMesh.frustumCulled = false;
    this.tireSmokeMesh.xb = {pointerEvents: 'none'};
    this.tireSmokeMesh.visible = false;
    this.weatherGroup.add(this.tireSmokeMesh);

    const skidGeo = this.trackGeo(new THREE.PlaneGeometry(0.24, 1.05));
    skidGeo.rotateX(-Math.PI / 2);
    this.skidMarkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.skidMarkMesh = new THREE.InstancedMesh(
      skidGeo,
      this.skidMarkMat,
      NUM_SKIDMARK_SEGMENTS
    );
    this.skidMarkMesh.frustumCulled = false;
    this.skidMarkMesh.xb = {pointerEvents: 'none'};
    this.skidMarkMesh.visible = false;
    for (let i = 0; i < NUM_SKIDMARK_SEGMENTS; i++) {
      this.skidMarks.push({s: 0, lat: 0, yaw: 0, opacity: 0});
    }
    this.worldRoot.add(this.skidMarkMesh);
    this.resetTireVfx();
  }

  private resetTireVfx(): void {
    this.tireSmokeCursor = 0;
    this.tireSmokeEmitAcc = 0;
    for (let i = 0; i < NUM_TIRE_SMOKE_PUFFS; i++) {
      this.tireSmokeState[i * 6 + 5] = 0;
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.tireSmokeMesh?.setMatrixAt(i, _dummy.matrix);
    }
    if (this.tireSmokeMesh) {
      this.tireSmokeMesh.instanceMatrix.needsUpdate = true;
      this.tireSmokeMesh.visible = false;
    }

    this.skidMarkCursor = 0;
    this.lastSkidSampleS = -999;
    for (let i = 0; i < this.skidMarks.length; i++) {
      this.skidMarks[i].opacity = 0;
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.skidMarkMesh?.setMatrixAt(i, _dummy.matrix);
    }
    if (this.skidMarkMesh) {
      this.skidMarkMesh.instanceMatrix.needsUpdate = true;
      this.skidMarkMesh.visible = false;
    }
  }

  private buildRaceCelebration(): void {
    const confettiGeo = this.trackGeo(new THREE.PlaneGeometry(0.18, 0.1));
    const confettiMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
      })
    );
    this.confettiMesh = new THREE.InstancedMesh(
      confettiGeo,
      confettiMat,
      NUM_CONFETTI_PARTICLES
    );
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.xb = {pointerEvents: 'none'};

    const confettiColors = [0xfacc15, 0x38bdf8, 0x10b981, 0xf43f5e, 0xf97316, 0xffffff];
    const col = new THREE.Color();
    for (let i = 0; i < NUM_CONFETTI_PARTICLES; i++) {
      const idx = i * 6;
      this.confettiState[idx] = (Math.random() - 0.5) * 18; // x
      this.confettiState[idx + 1] = 1.5 + Math.random() * 8.5; // y
      this.confettiState[idx + 2] = -2.5 - Math.random() * 17; // z
      this.confettiState[idx + 3] = 2.0 + Math.random() * 2.4; // fallSpeed
      this.confettiState[idx + 4] = Math.random() * Math.PI * 2; // phase
      this.confettiState[idx + 5] = (Math.random() - 0.5) * 1.4; // driftX
      col.setHex(confettiColors[i % confettiColors.length]);
      this.confettiMesh.setColorAt(i, col);
    }
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }

    const sparkGeo = this.trackGeo(new THREE.OctahedronGeometry(0.095, 0));
    const sparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.94,
      })
    );
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, NUM_SPARK_PARTICLES);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.xb = {pointerEvents: 'none'};

    for (let i = 0; i < NUM_SPARK_PARTICLES; i++) {
      const idx = i * 5;
      const side = i % 2 === 0 ? -1 : 1;
      this.sparkState[idx] = side * (7.2 + Math.random() * 2.4); // x
      this.sparkState[idx + 1] = Math.random() * 5.2; // y
      this.sparkState[idx + 2] = -7 - Math.random() * 10; // z
      this.sparkState[idx + 3] = 4.5 + Math.random() * 4.5; // riseSpeed
      this.sparkState[idx + 4] = Math.random() * Math.PI * 2; // phase
    }

    this.raceCelebrationGroup.name = 'Race Finish Celebration';
    this.raceCelebrationGroup.add(this.confettiMesh, this.sparkMesh);
    this.raceCelebrationGroup.visible = false;
    this.weatherGroup.add(this.raceCelebrationGroup);
  }

  private clearRaceLandmarks(): void {
    for (const item of this.raceLandmarks) {
      item.group.removeFromParent();
    }
    this.raceLandmarks = [];
    for (const g of this.raceLandmarkGeos) g.dispose();
    for (const m of this.raceLandmarkMats) m.dispose();
    for (const t of this.raceLandmarkTexs) t.dispose();
    this.raceLandmarkGeos = [];
    this.raceLandmarkMats = [];
    this.raceLandmarkTexs = [];
    this.raceLandmarkBuiltTrackId = null;
  }

  private trackLmGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.raceLandmarkGeos.push(g);
    return g;
  }

  private trackLmMat<T extends THREE.Material>(m: T): T {
    this.raceLandmarkMats.push(m);
    return m;
  }

  private trackLmTex<T extends THREE.Texture>(t: T): T {
    this.raceLandmarkTexs.push(t);
    return t;
  }

  private rebuildRaceLandmarks(trackId: RaceTrackId): void {
    if (this.raceLandmarkBuiltTrackId === trackId && this.raceLandmarks.length > 0) {
      return;
    }
    this.clearRaceLandmarks();
    this.raceLandmarkBuiltTrackId = trackId;
    const env = getRaceEnvironmentSpec(trackId);

    const concreteMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({color: 0xcbd5e1, roughness: 0.78, metalness: 0.08})
    );
    const steelMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.4, metalness: 0.72})
    );
    const roofStandMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.35, metalness: 0.45})
    );
    const seatBlueMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({color: 0x1e40af, roughness: 0.75})
    );
    const accentRedMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.45, metalness: 0.25})
    );
    const glassTowerMat = this.trackLmMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 0.28,
        roughness: 0.15,
        metalness: 0.68,
      })
    );

    const addGrandstand = (s: number, lat: number, headline: string, sub: string, bgHex: string, accentHex: string) => {
      const stand = new THREE.Group();
      const base = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(8, 3.2, 30)), concreteMat);
      base.position.set(0, 1.6, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      const tier1 = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(5.5, 1.8, 28)), seatBlueMat);
      tier1.position.set(lat > 0 ? 1.0 : -1.0, 3.8, 0);
      const canopy = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(9.5, 0.35, 31)), roofStandMat);
      canopy.position.set(0, 7.6, 0);
      canopy.rotation.z = lat > 0 ? 0.12 : -0.12;
      canopy.castShadow = true;
      const p1 = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(0.4, 7.6, 0.4)), steelMat);
      p1.position.set(lat > 0 ? 3.5 : -3.5, 3.8, -13);
      const p2 = p1.clone();
      p2.position.z = 13;

      const bannerTex = this.trackLmTex(
        createLandmarkBannerTexture(headline, sub, bgHex, '#f8fafc', accentHex)
      );
      const bannerMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({map: bannerTex, roughness: 0.4})
      );
      const fascia = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(0.3, 1.7, 24)), bannerMat);
      fascia.position.set(lat > 0 ? -4.1 : 4.1, 2.7, 0);

      stand.add(base, tier1, canopy, p1, p2, fascia);
      this.raceLandmarkGroup.add(stand);
      this.raceLandmarks.push({group: stand, s, lat});
    };

    const addOverheadArchBridge = (
      s: number,
      headline: string,
      sub: string,
      bgHex: string,
      accentHex: string,
      tireBridge: boolean
    ) => {
      const bridge = new THREE.Group();
      const postGeo = this.trackLmGeo(new THREE.BoxGeometry(1.1, 6.8, 1.4));
      const pLeft = new THREE.Mesh(postGeo, tireBridge ? steelMat : concreteMat);
      pLeft.position.set(-7.8, 3.4, 0);
      pLeft.castShadow = true;
      const pRight = new THREE.Mesh(postGeo, tireBridge ? steelMat : concreteMat);
      pRight.position.set(7.8, 3.4, 0);
      pRight.castShadow = true;

      if (tireBridge) {
        const archMesh = new THREE.Mesh(
          this.trackLmGeo(new THREE.TorusGeometry(8.1, 1.25, 10, 28, Math.PI)),
          this.trackLmMat(new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.65}))
        );
        archMesh.position.set(0, 4.6, 0);
        archMesh.castShadow = true;
        bridge.add(archMesh);
      }

      const deck = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(16.8, 1.7, 2.1)), steelMat);
      deck.position.set(0, 6.5, 0);
      deck.castShadow = true;

      const bannerTex = this.trackLmTex(
        createLandmarkBannerTexture(headline, sub, bgHex, '#f8fafc', accentHex)
      );
      const signMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({map: bannerTex, roughness: 0.4})
      );
      const sign = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(12.2, 2.3, 0.22)), signMat);
      sign.position.set(0, 6.6, 1.18);

      bridge.add(pLeft, pRight, deck, sign);
      this.raceLandmarkGroup.add(bridge);
      this.raceLandmarks.push({group: bridge, s, lat: 0});
    };

    // Always include signature pit/circuit grandstand near the start straight
    addGrandstand(
      46,
      -14.5,
      env.locationLabel.split(',')[0].toUpperCase(),
      env.landmarkLabel.slice(0, 34),
      '#0f172a',
      env.kerbPrimaryHex
    );

    if (env.landmarkId === 'suzuka_ferris_wheel') {
      const wheelSite = new THREE.Group();
      const legGeo = this.trackLmGeo(new THREE.CylinderGeometry(0.45, 0.75, 22, 8));
      const legL = new THREE.Mesh(legGeo, steelMat);
      legL.position.set(-4.5, 10.5, 0);
      legL.rotation.z = -0.22;
      const legR = new THREE.Mesh(legGeo, steelMat);
      legR.position.set(4.5, 10.5, 0);
      legR.rotation.z = 0.22;

      const wheelRotor = new THREE.Group();
      wheelRotor.position.set(0, 20.5, 0);
      const rimMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: new THREE.Color(0xf472b6),
          emissiveIntensity: 0.5,
          roughness: 0.3,
        })
      );
      const rim = new THREE.Mesh(this.trackLmGeo(new THREE.TorusGeometry(13.5, 0.42, 8, 36)), rimMat);
      const innerRim = new THREE.Mesh(
        this.trackLmGeo(new THREE.TorusGeometry(9.0, 0.24, 6, 28)),
        accentRedMat
      );
      wheelRotor.add(rim, innerRim);

      const baseSpokeGeo = new THREE.CylinderGeometry(0.11, 0.11, 27, 6);
      const spokeParts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 8; i++) {
        spokeParts.push(baseSpokeGeo.clone().rotateZ((i / 8) * Math.PI));
      }
      baseSpokeGeo.dispose();
      const mergedSpokesGeo = mergeGeometries(spokeParts, false);
      spokeParts.forEach((g) => g.dispose());
      if (mergedSpokesGeo) {
        this.trackLmGeo(mergedSpokesGeo);
        wheelRotor.add(new THREE.Mesh(mergedSpokesGeo, steelMat));
      }

      const gondolaGeo = this.trackLmGeo(new THREE.BoxGeometry(1.15, 1.35, 1.15));
      const gondolaColors = [0xef4444, 0x38bdf8, 0xfacc15, 0xec4899, 0x10b981];
      const gondolaMats = gondolaColors.map((c) =>
        this.trackLmMat(
          new THREE.MeshStandardMaterial({
            color: c,
            roughness: 0.35,
          })
        )
      );
      for (let g = 0; g < 16; g++) {
        const angle = (g / 16) * Math.PI * 2;
        const pod = new THREE.Mesh(
          gondolaGeo,
          gondolaMats[g % gondolaMats.length]
        );
        pod.position.set(Math.cos(angle) * 13.5, Math.sin(angle) * 13.5, 0);
        wheelRotor.add(pod);
      }
      wheelSite.rotation.y = Math.PI * 0.36;
      wheelSite.add(legL, legR, wheelRotor);
      this.raceLandmarkGroup.add(wheelSite);
      this.raceLandmarks.push({
        group: wheelSite,
        s: 96,
        lat: 24,
        spinTarget: wheelRotor,
        spinSpeed: 0.28,
      });
    } else if (env.landmarkId === 'cota_observation_spire') {
      const spire = new THREE.Group();
      const shaft = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(1.1, 2.3, 42, 12)),
        concreteMat
      );
      shaft.position.y = 21;
      shaft.castShadow = true;
      const deck = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(6.2, 4.2, 2.2, 16)),
        glassTowerMat
      );
      deck.position.y = 33.5;
      const veilMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: new THREE.Color(0x991b1b),
          emissiveIntensity: 0.25,
          roughness: 0.32,
          side: THREE.DoubleSide,
        })
      );
      const spireRib = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(0.65, 45, 5.2)), veilMat);
      spireRib.position.set(-1.1, 24.5, 0);
      spireRib.rotation.z = -0.14;
      const beacon = new THREE.Mesh(
        this.trackLmGeo(new THREE.SphereGeometry(0.65, 10, 8)),
        this.trackLmMat(new THREE.MeshBasicMaterial({color: 0xfef08a}))
      );
      beacon.position.set(-4.3, 46.5, 0);
      spire.add(shaft, deck, spireRib, beacon);
      this.raceLandmarkGroup.add(spire);
      this.raceLandmarks.push({group: spire, s: 102, lat: 21});
    } else if (env.landmarkId === 'lemans_dunlop_bridge') {
      addOverheadArchBridge(88, 'LE MANS · SARTHE', 'DUNLOP CHICANE ARCH', '#0f172a', '#facc15', true);
    } else if (env.landmarkId === 'laguna_corkscrew_crest') {
      addOverheadArchBridge(90, 'LAGUNA SECA', 'MONTEREY CORKSCREW CREST', '#7c2d12', '#f8fafc', false);
    } else if (env.landmarkId === 'nurburgring_eifel_castle') {
      const castle = new THREE.Group();
      const stoneMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0x78716c, roughness: 0.92})
      );
      const slateMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.78})
      );
      const hill = new THREE.Mesh(this.trackLmGeo(new THREE.ConeGeometry(16, 11, 10)), stoneMat);
      hill.position.y = 5.5;
      const wall = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(12, 6, 12)), stoneMat);
      wall.position.y = 12;
      const keep = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(2.6, 3.0, 14, 12)),
        stoneMat
      );
      keep.position.set(0, 17, 0);
      const roof = new THREE.Mesh(this.trackLmGeo(new THREE.ConeGeometry(3.2, 5.2, 12)), slateMat);
      roof.position.set(0, 26.2, 0);
      castle.add(hill, wall, keep, roof);
      this.raceLandmarkGroup.add(castle);
      this.raceLandmarks.push({group: castle, s: 105, lat: -27});
    } else if (env.landmarkId === 'spa_ardenne_tower') {
      const tower = new THREE.Group();
      const core = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(5.5, 22, 6.5)), concreteMat);
      core.position.y = 11;
      core.castShadow = true;
      const cab = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(7.2, 4.2, 7.8)), glassTowerMat);
      cab.position.y = 20;
      const bandTex = this.trackLmTex(
        createLandmarkBannerTexture('SPA-FRANCORCHAMPS', 'EAU ROUGE · ARDENNES', '#111827', '#facc15', '#dc2626')
      );
      const band = new THREE.Mesh(
        this.trackLmGeo(new THREE.BoxGeometry(5.8, 2.2, 6.8)),
        this.trackLmMat(new THREE.MeshStandardMaterial({map: bandTex, roughness: 0.45}))
      );
      band.position.y = 14.5;
      tower.add(core, cab, band);
      this.raceLandmarkGroup.add(tower);
      this.raceLandmarks.push({group: tower, s: 94, lat: 16.5});
    } else if (env.landmarkId === 'bathurst_panorama_sign') {
      const signGroup = new THREE.Group();
      const ochreHill = new THREE.Mesh(
        this.trackLmGeo(new THREE.ConeGeometry(18, 9.5, 9)),
        this.trackLmMat(new THREE.MeshStandardMaterial({color: 0x8a6d43, roughness: 0.94}))
      );
      ochreHill.position.y = 4.5;
      const boardTex = this.trackLmTex(
        createLandmarkBannerTexture('MOUNT PANORAMA', 'BATHURST · NSW AUSTRALIA', '#f8fafc', '#0f172a', '#dc2626')
      );
      const board = new THREE.Mesh(
        this.trackLmGeo(new THREE.BoxGeometry(22, 5.2, 0.8)),
        this.trackLmMat(new THREE.MeshStandardMaterial({map: boardTex, roughness: 0.5}))
      );
      board.position.set(0, 10.5, 3);
      board.rotation.x = -0.22;
      signGroup.rotation.y = -0.35;
      signGroup.add(ochreHill, board);
      this.raceLandmarkGroup.add(signGroup);
      this.raceLandmarks.push({group: signGroup, s: 108, lat: 24});
    } else if (env.landmarkId === 'interlagos_sao_paulo_lake') {
      addOverheadArchBridge(96, 'INTERLAGOS · SÃO PAULO', 'AUTÓDROMO JOSÉ CARLOS PACE', '#064e3b', '#facc15', false);
    } else if (env.landmarkId === 'monza_royal_grandstand') {
      addOverheadArchBridge(92, 'AUTODROMO DI MONZA', 'TEMPIO DELLA VELOCITÀ', '#14532d', '#dc2626', false);
    } else if (env.landmarkId === 'silverstone_airfield_tower') {
      const airfield = new THREE.Group();
      const brickMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0xd6d3d1, roughness: 0.78})
      );
      const ctrl = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(6.5, 13, 6.5)), brickMat);
      ctrl.position.set(0, 6.5, 0);
      const cab = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(7.8, 3.2, 7.8)), glassTowerMat);
      cab.position.set(0, 14.5, 0);
      const hangar = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(8.5, 8.5, 22, 16, 1, false, 0, Math.PI)),
        steelMat
      );
      hangar.rotation.z = Math.PI * 0.5;
      hangar.rotation.y = Math.PI * 0.5;
      hangar.position.set(11, 0, 0);
      airfield.add(ctrl, cab, hangar);
      this.raceLandmarkGroup.add(airfield);
      this.raceLandmarks.push({group: airfield, s: 98, lat: 18});
    }
  }

  applyScenario(scenarioId: ScenarioId): void {
    this.scenarioId = scenarioId;
    const preset = SCENARIO_PRESETS[scenarioId];
    const isRace = scenarioId === 'race';

    this.roadMat.map = isRace
      ? this.getRaceRoadTextureForTrack(this.raceTrackId)
      : scenarioId === 'highway'
        ? this.roadTex3Lane
        : this.roadTex2Lane;
    this.roadMat.needsUpdate = true;

    const roadScaleX = isRace ? RACE_ROAD_HALF_WIDTH_M / ROAD_HALF_WIDTH : 1;
    for (const seg of this.roadSegments) {
      seg.scale.x = roadScaleX;
    }
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    for (const v of this.vergeSegments) {
      const shiftDelta = activeRoadHalfWidth - ROAD_HALF_WIDTH;
      v.leftShoulder.position.x = -(ROAD_HALF_WIDTH + 0.8 + shiftDelta);
      v.rightShoulder.position.x = ROAD_HALF_WIDTH + 0.8 + shiftDelta;
      v.leftBerm.position.x = -(ROAD_HALF_WIDTH + 1.55 + shiftDelta);
      v.rightBerm.position.x = ROAD_HALF_WIDTH + 1.55 + shiftDelta;
      v.leftSidewalk.position.x = -shiftDelta;
      v.rightSidewalk.position.x = shiftDelta;
    }
    for (const prop of this.propGroups) {
      const side = prop.userData.side as number;
      prop.position.x = side * (activeRoadHalfWidth + 3.2);
    }

    this.tutorialMarkersGroup.visible = !this.showroomMode && scenarioId === 'tutorial';
    this.raceGridGroup.visible = !this.showroomMode && isRace;
    this.raceStartGantry.visible = !this.showroomMode && isRace;
    this.raceCheckeredLine.visible = !this.showroomMode && isRace;
    this.raceLandmarkGroup.visible = !this.showroomMode && isRace;
    this.raceCelebrationGroup.visible = false;
    this.celebrationClock = 0;

    for (const sig of this.trafficSignals) {
      sig.group.visible = !this.showroomMode && preset.hasTrafficLights;
      sig.violatedThisCycle = false;
    }
    for (const stop of this.stopSigns) {
      stop.group.visible = !this.showroomMode && preset.hasStopSigns;
      stop.tracker.enteredApproach = false;
      stop.tracker.stoppedInZone = false;
      stop.tracker.violatedThisPass = false;
    }

    const freshAgents = createInitialTrafficAgents(this.trafficCars.length);
    this.trafficCars.forEach((car, i) => {
      car.group.visible =
        !this.showroomMode &&
        !isRace &&
        preset.hasTraffic &&
        i < this.trafficVehicleCount;
      car.agent = freshAgents[i];
      car.prevLaneX = freshAgents[i].laneX;
      car.collisionCooldown = 0;
      car.leftSigMat.emissiveIntensity = 0;
      car.rightSigMat.emissiveIntensity = 0;
    });
    for (const g of this.highwayGantries) {
      g.visible = !this.showroomMode && scenarioId === 'highway';
    }

    if (isRace) {
      this.raceState = createRaceState(
        this.raceTrackId,
        this.raceOpponentClass,
        this.playerCarId,
        DEFAULT_RACE_GRID_COUNT,
        this.raceLapsOverride
      );
      this.rebuildRaceGrid();
      this.rebuildRaceLandmarks(this.raceTrackId);
    }

    this.carS = 0;
    this.carLateral = isRace ? 0 : LANE_OFFSET;
    this.carYaw = 0;
    this.currentGradeRad = 0;
    this.raceLutBaseS = Number.NaN;
    this.foliageMatrixDirty = true;
    this.lastGrassUpdateS = Number.NaN;
    const car = CAR_PRESETS[this.playerCarId];
    this.vehicleDyn = createInitialVehicleDynamicsState(car);
    this.resetTireVfx();

    this.applyEnvironmentState();
  }

  setVehicleTechState(carId: CarId, driveMode: DriveModeId): void {
    this.playerCarId = carId;
    this.activeDriveMode = driveMode;
  }

  setHandlingPreset(preset: HandlingPresetId): void {
    this.handlingPreset = preset;
  }

  setPhysicsTuning(
    tireGripMultiplier: number,
    driftStrength: number,
    steeringSensitivity: number
  ): void {
    this.tireGripMultiplier = clamp(tireGripMultiplier, 0.65, 1.35);
    this.driftStrength = clamp(driftStrength, 0.4, 1.6);
    this.steeringSensitivity = clamp(steeringSensitivity, 0.5, 2.0);
  }

  private updateTextureAnisotropy(cap: number): void {
    const clamped = Math.max(1, Math.min(8, Math.round(cap)));
    if (clamped === this.lastAnisotropyCap) return;
    this.lastAnisotropyCap = clamped;
    this.raceKerbAnisotropy = clamped;

    const applyCap = (tex: THREE.Texture | undefined) => {
      if (!tex || tex.anisotropy === clamped) return;
      tex.anisotropy = clamped;
      tex.needsUpdate = true;
    };

    applyCap(this.roadTex2Lane);
    applyCap(this.roadTex3Lane);
    applyCap(this.roadTexRace);
    for (const tex of this.raceKerbTextures.values()) applyCap(tex);
    applyCap(this.startGantryTex);
    applyCap(this.grassTex);
    applyCap(this.snowTex);
    applyCap(this.desertTex);
    applyCap(this.coastalTex);
    applyCap(this.urbanTex);
    applyCap(this.terrainBumpTex);
    applyCap(this.gravelShoulderTex);
    applyCap(this.sidewalkTex);
    applyCap(this.roofGravelTex);
    applyCap(this.facadeDayTex);
    applyCap(this.facadeNightTex);
    applyCap(this.storefrontDayTex);
    applyCap(this.storefrontNightTex);
    for (const pal of [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ] as BuildingFacadeKind[]) {
      applyCap(this.facadeDayTextures?.[pal]);
      applyCap(this.facadeNightTextures?.[pal]);
    }
    applyCap(this.oceanTex);
    applyCap(this.gantryTex);
    applyCap(this.sakuraTex);
    applyCap(this.bushTex);
    for (const sp of ['pine', 'broadleaf', 'palm', 'desert'] as TreeSpecies[]) {
      applyCap(this.barkTextures?.[sp]);
      applyCap(this.barkBumpTextures?.[sp]);
      applyCap(this.foliageTextures?.[sp]);
    }
  }

  applyGraphicsConfig(cfg: ResolvedGraphicsConfig): void {
    this.activeGraphicsTier = cfg.tier;
    this.shadowsEnabled = cfg.shadowsEnabled;
    this.shadowMapSizeOverride = cfg.shadowsEnabled ? cfg.shadowMapSize : 0;
    this.shadowDistanceM = cfg.shadowDistanceM;
    this.propLodDistanceM = cfg.propLodDistanceM;
    this.trafficLodDistanceM = cfg.trafficLodDistanceM;
    this.farCullDistanceM = cfg.farCullDistanceM;
    this.trafficUseClearcoat = cfg.trafficUseClearcoat;
    this.envSwayThrottleFrames = Math.max(1, cfg.envSwayThrottleFrames);
    this.foliageMatrixDirty = true;

    this.updateTextureAnisotropy(cfg.maxAnisotropyCap);

    if (this.skyShaderMat?.uniforms?.uCloudOctaves) {
      this.skyShaderMat.uniforms.uCloudOctaves.value = cfg.skyCloudOctaves;
    }

    if (this.grassInstancedMesh) {
      const targetGrass =
        cfg.grassCount <= 0 ? 0 : Math.min(this.grassPlacements.length, cfg.grassCount);
      this.grassInstancedMesh.count = targetGrass;
      this.grassInstancedMesh.receiveShadow = cfg.tier === 'high' && cfg.shadowsEnabled;
    }
    if (this.flowerInstancedMesh) {
      const targetFlowers =
        cfg.flowerCount <= 0 ? 0 : Math.min(this.flowerPlacements.length, cfg.flowerCount);
      this.flowerInstancedMesh.count = targetFlowers;
      this.flowerInstancedMesh.receiveShadow = false;
    }
    if (this.rainMesh) {
      this.rainMesh.count = Math.max(
        1,
        Math.round(NUM_RAIN_PARTICLES * clamp(cfg.weatherParticleRatio, 0.2, 1))
      );
    }
    if (this.snowMesh) {
      this.snowMesh.count = Math.max(
        1,
        Math.round(NUM_SNOW_PARTICLES * clamp(cfg.weatherParticleRatio, 0.2, 1))
      );
    }
    if (this.terrainMat) {
      const nextBump = cfg.enableBumpMaps ? this.terrainBumpTex : null;
      const bumpChanged = this.terrainMat.bumpMap !== nextBump;
      this.terrainMat.bumpMap = nextBump;
      this.terrainMat.bumpScale = cfg.enableBumpMaps ? 0.14 : 0;
      if (bumpChanged) this.terrainMat.needsUpdate = true;
    }
    if (this.barkMaterials) {
      for (const sp of ['pine', 'broadleaf', 'palm', 'desert'] as TreeSpecies[]) {
        const mat = this.barkMaterials[sp];
        if (!mat) continue;
        const nextBump = cfg.enableBumpMaps ? this.barkBumpTextures[sp] : null;
        const bumpChanged = mat.bumpMap !== nextBump;
        mat.bumpMap = nextBump;
        mat.bumpScale = cfg.enableBumpMaps ? 0.08 : 0;
        if (bumpChanged) mat.needsUpdate = true;
      }
    }
    for (const inst of this.treeInstances) {
      const castShadow = cfg.shadowsEnabled && (!inst.isDeep || cfg.tier === 'high');
      inst.barkMesh.castShadow = castShadow;
      inst.foliageMesh.castShadow = castShadow;
      inst.barkMesh.receiveShadow = cfg.shadowsEnabled && cfg.tier === 'high';
      inst.foliageMesh.receiveShadow = cfg.shadowsEnabled && cfg.tier === 'high';
    }
    const wantClearcoat = cfg.trafficUseClearcoat ? 0.94 : 0;
    const toggleClearcoat = (mat: THREE.Material | undefined, val: number) => {
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        const had = mat.clearcoat > 0.01;
        const want = val > 0.01;
        mat.clearcoat = val;
        if (had !== want) mat.needsUpdate = true;
      }
    };
    toggleClearcoat(this.trafficGlassMat, cfg.trafficUseClearcoat ? 1.0 : 0);
    toggleClearcoat(this.raceSharedMats?.glassMat, cfg.trafficUseClearcoat ? 1.0 : 0);
    for (const car of this.trafficCars) {
      toggleClearcoat(car.bodyMat, wantClearcoat);
    }
    for (const rc of this.raceCars) {
      toggleClearcoat(rc.bodyMat, cfg.trafficUseClearcoat ? 0.95 : 0);
    }
    const {bg} = this.getEffectiveBackgroundPreset();
    this.updateSunShadowConfig(this.activeAtmosphere, bg.id);
  }

  getSurfaceModifiers(): {
    surfaceGripMultiplier: number;
    rollingResistanceMultiplier: number;
    driftSpeedScrubForceN: number;
  } {
    const isRace = this.scenarioId === 'race';
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    const surface = resolveTrackSurface({
      weatherId: this.weatherId,
      carLateral: this.carLateral,
      roadHalfWidth: activeRoadHalfWidth,
      isRace,
    });
    return {
      surfaceGripMultiplier: surface.gripMultiplier * this.tireGripMultiplier,
      rollingResistanceMultiplier: surface.rollingResistanceMultiplier,
      driftSpeedScrubForceN: this.vehicleDyn.driftSpeedScrubForceN,
    };
  }

  setSpeedSensitiveSteering(enabled: boolean): void {
    this.speedSensitiveSteeringEnabled = enabled;
  }

  setShowroomMode(enabled: boolean): void {
    this.showroomMode = enabled;
    const preset = SCENARIO_PRESETS[this.scenarioId];
    const isRace = this.scenarioId === 'race';
    this.worldPivot.visible = !enabled;
    this.weatherGroup.visible = !enabled;
    this.tutorialMarkersGroup.visible = !enabled && this.scenarioId === 'tutorial';
    this.raceGridGroup.visible = !enabled && isRace;
    this.raceStartGantry.visible = !enabled && isRace;
    this.raceCheckeredLine.visible = !enabled && isRace;
    this.raceLandmarkGroup.visible = !enabled && isRace;
    if (enabled || !isRace || !this.raceState.raceFinished) {
      this.raceCelebrationGroup.visible = false;
    }
    for (const sig of this.trafficSignals) {
      sig.group.visible = !enabled && preset.hasTrafficLights;
    }
    for (const stop of this.stopSigns) {
      stop.group.visible = !enabled && preset.hasStopSigns;
    }
    for (const g of this.highwayGantries) {
      g.visible = !enabled && this.scenarioId === 'highway';
    }
    for (let i = 0; i < this.trafficCars.length; i++) {
      this.trafficCars[i].group.visible =
        !enabled && !isRace && preset.hasTraffic && i < this.trafficVehicleCount;
    }
    this.applyEnvironmentState();
  }

  getTrafficVehicleCount(): number {
    return this.trafficVehicleCount;
  }

  setTrafficVehicleCount(count: number): void {
    const prevCount = this.trafficVehicleCount;
    const nextCount = clampTrafficVehicleCount(count, this.trafficCars.length);
    this.trafficVehicleCount = nextCount;
    const hasTraffic = SCENARIO_PRESETS[this.scenarioId].hasTraffic;
    const wrappedS = wrapLoopS(this.carS);

    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      const active = !this.showroomMode && hasTraffic && i < nextCount;
      car.group.visible = active;

      if (active && i >= prevCount) {
        // Relocate newly enabled cars safely ahead if they would spawn right on the player
        if (Math.abs(signedWrappedDelta(car.agent.s, wrappedS)) < 18) {
          car.agent.s = wrapLoopS(wrappedS + 34 + (i % 8) * 28);
        }
        car.agent.currentSpeedMs = Math.max(4, Math.min(car.agent.currentSpeedMs, 10));
        car.agent.braking = false;
        car.agent.emergencyBraking = false;
        car.agent.signalIntent = 'none';
        car.agent.flashBeamTimerSec = 0;
        car.agent.hazardTimerSec = 0;
        car.agent.justHonked = false;
        car.agent.obstructionTimerSec = 0;
        car.agent.hornCount = 0;
        car.agent.hornCadence = 'tap';
        car.agent.reactionCooldownSec = 1.5;
        car.prevLaneX = car.agent.laneX;
        car.collisionCooldown = 1.5;
      }
    }
  }

  applyWeather(weatherId: WeatherId): void {
    this.weatherId = weatherId;
    this.applyEnvironmentState();
  }

  applyBackground(backgroundId: BackgroundId): void {
    this.backgroundId = backgroundId;
    this.applyEnvironmentState();
  }

  applyTimeOfDay(timeOfDayId: TimeOfDayId): void {
    this.timeOfDayId = timeOfDayId;
    this.applyEnvironmentState();
  }

  private applyEnvironmentState(): void {
    const {bg, raceEnv} = this.getEffectiveBackgroundPreset();
    const weather = WEATHER_PRESETS[this.weatherId];
    const atm = computeEffectiveAtmosphere(bg, weather, this.timeOfDayId);
    this.activeAtmosphere = atm;

    const showBuildings =
      !raceEnv && (this.scenarioId === 'city' || bg.horizonMode === 'skyline');
    const profile = resolveBiomeSceneryProfile({
      background: bg,
      weatherId: this.weatherId,
      isUrbanBuildings: showBuildings,
      raceEnv,
    });
    this.activeBiomeProfile = profile;
    this.biomePropsDirty = true;

    // 1. Road, shoulder & biome terrain textures
    if (this.scenarioId === 'race') {
      this.roadMat.map = this.getRaceRoadTextureForTrack(this.raceTrackId);
    }
    this.roadMat.color.setHex(profile.roadTintHex);
    this.roadMat.roughness = weather.roadRoughness;
    this.roadMat.metalness = this.weatherId === 'rain' ? 0.28 : 0.06;
    this.roadMat.needsUpdate = true;

    this.shoulderMat.color.setHex(profile.shoulderTintHex);
    this.shoulderMat.roughness = profile.shoulderRoughness;
    this.shoulderMat.needsUpdate = true;

    switch (profile.terrainKind) {
      case 'snow':
        this.terrainMat.map = this.snowTex;
        break;
      case 'desert':
        this.terrainMat.map = this.desertTex;
        break;
      case 'coastal':
        this.terrainMat.map = this.coastalTex;
        break;
      case 'mountain':
        this.terrainMat.map = this.mountainTex;
        break;
      case 'urban':
        this.terrainMat.map = this.urbanTex;
        break;
      case 'grass':
      default:
        this.terrainMat.map = this.grassTex;
        break;
    }
    this.terrainMat.needsUpdate = true;

    // 2. Lights, shadow projection & atmospheric fog
    this.worldPivot.visible = !this.showroomMode;
    this.weatherGroup.visible = !this.showroomMode;
    this.sunLight.color.setHex(atm.sunHex);
    this.sunLight.intensity = this.showroomMode ? 0 : atm.sunIntensity;
    this.updateSunShadowConfig(atm, bg.id);
    this.hemiLight.color.setHex(this.showroomMode ? 0x1e293b : atm.hemiSkyHex);
    this.hemiLight.groundColor.setHex(this.showroomMode ? 0x05070c : atm.hemiGroundHex);
    this.hemiLight.intensity = this.showroomMode ? 0.08 : atm.ambientIntensity;

    // 3. GLSL Sky Dome uniforms
    this.skyShaderMat.uniforms.uZenithColor.value.setHex(atm.zenithHex);
    this.skyShaderMat.uniforms.uHorizonColor.value.setHex(atm.horizonHex);
    this.skyShaderMat.uniforms.uGroundColor.value.setHex(atm.groundHex);
    this.skyShaderMat.uniforms.uSunColor.value.setHex(atm.sunHex);
    this.skyShaderMat.uniforms.uCloudColor.value.setHex(atm.cloudHex);
    this.skyShaderMat.uniforms.uFogColor.value.setHex(atm.fogColorHex);
    this.skyShaderMat.uniforms.uSunDir.value
      .set(atm.sunDirection[0], atm.sunDirection[1], atm.sunDirection[2])
      .normalize();
    this.skyShaderMat.uniforms.uSunIntensity.value = atm.sunIntensity;
    this.skyShaderMat.uniforms.uCloudDensity.value = atm.cloudDensity;
    this.skyShaderMat.uniforms.uNightFactor.value = atm.nightFactor;
    this.skyShaderMat.uniforms.uFogBlend.value = atm.fogBlend;

    // 4. 360-degree distant mountains / mesas / animated coastal ocean / city skyline
    this.updateRidgeMesh(this.innerRidgeGeo, 184, 'inner');
    this.updateRidgeMesh(this.outerRidgeGeo, 232, 'outer');

    const showSkyline = raceEnv
      ? raceEnv.showSkyline
      : bg.horizonMode === 'skyline' || this.scenarioId === 'city';
    this.skylineGroup.visible = showSkyline;
    const skylineLight = computeSkylineLighting(atm.nightFactor, bg.id);
    const desiredSkylineMap = skylineLight.litNight ? this.facadeNightTex : this.facadeDayTex;
    for (const mat of this.skylineTowerMats) {
      const mapChanged = mat.map !== desiredSkylineMap;
      mat.map = desiredSkylineMap;
      mat.emissiveIntensity = skylineLight.emissiveIntensity;
      if (mapChanged) mat.needsUpdate = true;
    }

    const isCoastal = profile.isCoastal;
    this.oceanMesh.visible = profile.showOcean && !showBuildings;
    const waterTintHex =
      this.weatherId === 'rain' || this.weatherId === 'fog'
        ? 0x6b8e9b
        : raceEnv && raceEnv.showLake
          ? raceEnv.lakeColorHex
          : 0xffffff;
    this.oceanShaderMat.uniforms.uZenithColor.value.setHex(atm.zenithHex);
    this.oceanShaderMat.uniforms.uHorizonColor.value.setHex(atm.horizonHex);
    this.oceanShaderMat.uniforms.uFogColor.value.setHex(atm.fogColorHex);
    this.oceanShaderMat.uniforms.uFogDensity.value = atm.fogDensity;
    this.oceanShaderMat.uniforms.uSunDir.value
      .set(atm.sunDirection[0], atm.sunDirection[1], atm.sunDirection[2])
      .normalize();
    this.oceanShaderMat.uniforms.uSunColor.value.setHex(atm.sunHex);
    this.oceanShaderMat.uniforms.uSunIntensity.value = atm.sunIntensity;
    this.oceanShaderMat.uniforms.uWaterTint.value.setHex(waterTintHex);
    this.oceanShaderMat.uniforms.uWeatherRoughness.value =
      this.weatherId === 'rain' ? 0.85 : this.weatherId === 'fog' ? 0.38 : 0.24;
    this.oceanShaderMat.uniforms.uShorelineX.value =
      (this.scenarioId === 'race' ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH) + 6.5;

    // 5. Roadside berms, buildings, sidewalks, biome trees, bushes, rocks, dunes, ice & streetlamp glow
    const useLitFacade = atm.nightFactor > 0.16 || atm.streetlampGlow >= 0.5;
    const facadeEmissive =
      atm.nightFactor > 0.35 ? 0.9 : atm.streetlampGlow >= 0.5 ? 0.34 : 0.0;
    this.lampBulbMat.emissiveIntensity = 0.2 + atm.streetlampGlow * 2.2;

    for (const pal of [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ] as BuildingFacadeKind[]) {
      const mat = this.bldgFacadeMats[pal];
      mat.map = useLitFacade ? this.facadeNightTextures[pal] : this.facadeDayTextures[pal];
      mat.emissiveIntensity = facadeEmissive;
      mat.needsUpdate = true;
    }
    this.bldgStorefrontMat.map = useLitFacade ? this.storefrontNightTex : this.storefrontDayTex;
    this.bldgStorefrontMat.emissiveIntensity = useLitFacade ? facadeEmissive * 1.05 : 0.0;
    this.bldgStorefrontMat.needsUpdate = true;

    const leftBermMode: BiomeBermMode = profile.isSnowy
      ? 'snow_drifts'
      : profile.isDesert
        ? 'desert_dunes'
        : profile.isCoastal
          ? 'coastal_left_bluff'
          : profile.isMountain
            ? 'mountain_cliff'
            : 'grass_hills';
    const rightBermMode: BiomeBermMode = profile.isCoastal
      ? 'coastal_right_beach'
      : leftBermMode;
    this.activeBermModeLeft = leftBermMode;
    this.activeBermModeRight = rightBermMode;

    const leftBermGeo = this.bermGeoByMode[leftBermMode].left;
    const rightBermGeo = this.bermGeoByMode[rightBermMode].right;
    const rightBermMat = profile.isCoastal ? this.beachSandMat : this.terrainMat;

    for (const v of this.vergeSegments) {
      v.leftShoulder.visible = !showBuildings;
      v.rightShoulder.visible = !showBuildings;
      v.leftBerm.visible = !showBuildings;
      v.rightBerm.visible = !showBuildings;
      if (v.leftBerm.geometry !== leftBermGeo) v.leftBerm.geometry = leftBermGeo;
      if (v.rightBerm.geometry !== rightBermGeo) v.rightBerm.geometry = rightBermGeo;
      if (v.rightBerm.material !== rightBermMat) v.rightBerm.material = rightBermMat;
      v.leftSidewalk.visible = showBuildings;
      v.rightSidewalk.visible = showBuildings && !isCoastal;
    }

    // Strict grass & wildflower rules (0 instances in Snow and Desert!)
    const grassPalette = getGrassPalette(bg.id, this.weatherId, showBuildings);
    this.grassInstancedMesh.visible = profile.showGrassClumps && grassPalette.visible;
    this.grassInstancedMesh.count = this.grassInstancedMesh.visible
      ? Math.round(this.grassPlacements.length * profile.grassDensityScale)
      : 0;
    this.flowerInstancedMesh.visible = profile.showWildflowers && grassPalette.visible;
    this.flowerInstancedMesh.count = this.flowerInstancedMesh.visible
      ? this.flowerPlacements.length
      : 0;

    const keepRaceTint = raceEnv && !profile.isSnowy && bg.id === raceEnv.backgroundId;
    this.grassMat.color.setHex(keepRaceTint ? raceEnv.grassTintHex : grassPalette.bladeTint);
    this.flowerMat.color.setHex(keepRaceTint ? raceEnv.flowerTintHex : grassPalette.flowerTint);

    const seasonFoliageTint = getFoliageSeasonTint(bg.id, this.weatherId);
    const useSakuraTex = keepRaceTint && raceEnv?.trackId === 'suzuka';
    const desiredBroadleafMap = useSakuraTex
      ? this.sakuraTex
      : this.foliageTextures.broadleaf;
    if (this.foliageMaterials.broadleaf.map !== desiredBroadleafMap) {
      this.foliageMaterials.broadleaf.map = desiredBroadleafMap;
      this.foliageMaterials.broadleaf.needsUpdate = true;
    }
    for (const sp of ALL_TREE_SPECIES) {
      const tint = keepRaceTint
        ? resolveRaceTreeFoliageHex(raceEnv, sp, this.weatherId, seasonFoliageTint)
        : seasonFoliageTint;
      this.foliageMaterials[sp].color.setHex(tint);
    }
    this.bushMat.color.setHex(
      keepRaceTint
        ? resolveRaceBushFoliageHex(raceEnv, this.weatherId, seasonFoliageTint)
        : seasonFoliageTint
    );

    this.foliageMatrixDirty = true;
    const activeRoadHalfWidth =
      this.scenarioId === 'race' ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    for (const inst of this.treeInstances) {
      const blockedByOcean = isCoastal && inst.side > 0;
      const blockedByBuilding =
        showBuildings && inst.isCityBuildingRow && !inst.isPrimary;
      const densityHash = ((inst.index * 13 + (inst.side > 0 ? 5 : 1)) % 100) / 100;
      const blockedByDensity =
        !showBuildings && densityHash >= profile.treeDensityScale;
      const visible = !blockedByOcean && !blockedByBuilding && !blockedByDensity;
      inst.baseVisible = visible;
      inst.group.visible = visible;
      if (inst.urbanPlanter) {
        inst.urbanPlanter.visible = visible && showBuildings && inst.isPrimary;
      }
      if (!visible) continue;

      if (showBuildings && inst.isPrimary) {
        inst.group.position.set(-inst.side * 0.85, 0.14, inst.ruralPos.z);
        inst.group.scale.setScalar(inst.ruralScale * 0.72);
      } else {
        const parentProp = inst.group.parent;
        const baseZ = (parentProp?.userData?.baseZ as number | undefined) ?? 0;
        const worldS = baseZ - inst.ruralPos.z;
        const absWorldLat = Math.abs(
          inst.side * (activeRoadHalfWidth + 3.2) + inst.ruralPos.x
        );
        const bermMode = inst.side < 0 ? leftBermMode : rightBermMode;
        const zPhase =
          (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
          this.segmentLength;
        const groundY = evaluateBiomeBermHeight(
          absWorldLat,
          activeRoadHalfWidth,
          bermMode,
          zPhase
        );
        inst.group.position.set(inst.ruralPos.x, groundY, inst.ruralPos.z);
        inst.group.scale.setScalar(inst.ruralScale);
      }

      const species = keepRaceTint
        ? getRaceTreeSpecies(raceEnv.trackId, inst.index, inst.side)
        : getTreeSpeciesForBiome(bg.id, inst.index, inst.side, this.weatherId);
      const variant = (inst.index + (inst.isDeep ? 1 : 0)) % 2;
      inst.species = species;
      inst.variant = variant;
      const arch = this.treeArchetypes[species][variant];
      if (inst.barkMesh.geometry !== arch.barkGeo) {
        inst.barkMesh.geometry = arch.barkGeo;
      }
      if (inst.foliageMesh.geometry !== arch.foliageGeo) {
        inst.foliageMesh.geometry = arch.foliageGeo;
      }
      inst.barkMesh.material = this.barkMaterials[species];
      inst.foliageMesh.material = this.foliageMaterials[species];
    }

    for (const bush of this.bushInstances) {
      const blockedByBiome = !profile.showLeafyBushes;
      const blockedByOcean = isCoastal && bush.side > 0;
      const blockedByUrban = showBuildings && !bush.urbanPos;
      const visible = !blockedByBiome && !blockedByOcean && !blockedByUrban;
      bush.baseVisible = visible;
      bush.mesh.visible = visible;
      if (bush.urbanPlanter) {
        bush.urbanPlanter.visible = visible && showBuildings;
      }
      if (visible) {
        if (showBuildings && bush.urbanPos) {
          bush.mesh.position.copy(bush.urbanPos);
        } else {
          const parentProp = bush.mesh.parent;
          const baseZ = (parentProp?.userData?.baseZ as number | undefined) ?? 0;
          const worldS = baseZ - bush.ruralPos.z;
          const absWorldLat = Math.abs(
            bush.side * (activeRoadHalfWidth + 3.2) + bush.ruralPos.x
          );
          const bermMode = bush.side < 0 ? leftBermMode : rightBermMode;
          const zPhase =
            (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
            this.segmentLength;
          const groundY = evaluateBiomeBermHeight(
            absWorldLat,
            activeRoadHalfWidth,
            bermMode,
            zPhase
          );
          bush.mesh.position.set(bush.ruralPos.x, groundY, bush.ruralPos.z);
        }
      }
    }

    // Biome instanced scenery pools (cliffs, natural boulders, dunes/snowdrifts, ice crystals, desert agaves)
    this.cliffMat.color.setHex(profile.cliffTintHex);
    this.boulderMat.color.setHex(profile.boulderTintHex);
    const moundTex = profile.showSnowDrifts
      ? this.snowTex
      : profile.showSandDunes
        ? this.desertTex
        : this.grassTex;
    if (this.moundMat.map !== moundTex) {
      this.moundMat.map = moundTex;
      this.moundMat.needsUpdate = true;
    }
    this.moundMat.color.setHex(
      profile.showSnowDrifts ? 0xf6faff : profile.showSandDunes ? 0xf2dac1 : 0xd0e6bc
    );

    this.cliffInstancedMesh.visible = !showBuildings && profile.showMountainCliffs;
    this.boulderInstancedMesh.visible = !showBuildings && profile.showBoulders;
    this.moundInstancedMesh.visible =
      !showBuildings && (profile.showSnowDrifts || profile.showSandDunes || profile.showRollingHills);
    this.iceInstancedMesh.visible = !showBuildings && profile.showIceCrystals;
    this.agaveInstancedMesh.visible = !showBuildings && profile.showDesertCacti;

    const showLamps = shouldShowRaceStreetlamps(
      Boolean(raceEnv),
      atm.nightFactor,
      this.weatherId
    );
    for (const prop of this.propGroups) {
      const side = prop.userData.side as number;
      const boulder = prop.userData.boulderMesh as THREE.Mesh | undefined;
      const bldg = prop.userData.buildingGroup as THREE.Group | undefined;
      const railGroup = prop.userData.guardrailGroup as THREE.Group | undefined;
      const lampGroup = prop.userData.lampGroup as THREE.Group | undefined;

      prop.userData.railVisible = !showBuildings;
      prop.userData.lampVisible = showLamps;
      prop.userData.boulderVisible = false;
      const bldgVis = showBuildings && !(isCoastal && side > 0);
      prop.userData.bldgVisible = bldgVis;

      if (railGroup) {
        railGroup.visible = !showBuildings;
      }
      if (lampGroup) {
        lampGroup.visible = showLamps;
      }
      if (boulder) {
        boulder.visible = false;
      }
      if (bldg) {
        bldg.visible = bldgVis;
      }
    }

    // 6. Traffic vehicle headlights & road pools + weather particles
    const trafficLights = computeTrafficLightingLevels(
      atm.nightFactor,
      this.weatherId,
      atm.nightFactor > 0.08 && atm.streetlampGlow > 0.45
    );
    this.trafficHeadlightBase = trafficLights.headlightEmissive;
    this.trafficIdleBrakeEmissive = trafficLights.taillightIdleEmissive;
    this.trafficActiveBrakeEmissive = trafficLights.taillightBrakeEmissive;
    this.headlightPoolMat.opacity = trafficLights.headlightPoolOpacity;
    const showPools = trafficLights.headlightPoolOpacity > 0.02;
    this.trafficShowHeadlightPools = showPools;
    for (const car of this.trafficCars) {
      car.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      car.headlightPool.visible = showPools;
    }
    for (const rc of this.raceCars) {
      rc.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      rc.headlightPool.visible = showPools;
    }

    this.rainMesh.visible = !this.showroomMode && this.weatherId === 'rain';
    this.snowMesh.visible = !this.showroomMode && this.weatherId === 'snow';

    if (this.sceneRef) {
      if (this.showroomMode) {
        this.sceneRef.background = new THREE.Color(0x04060b);
        this.sceneRef.fog = new THREE.FogExp2(0x05080f, 0.015);
      } else {
        this.sceneRef.background = new THREE.Color(atm.horizonHex);
        this.sceneRef.fog = new THREE.FogExp2(atm.fogColorHex, atm.fogDensity);
      }
    }
  }

  private updateSunShadowConfig(atm: EffectiveAtmosphere, bgId: BackgroundId = this.backgroundId): void {
    const cfg = computeSunShadowLightConfig({
      backgroundId: bgId,
      weatherId: this.weatherId,
      nightFactor: atm.nightFactor,
      sunDirection: atm.sunDirection,
      solarElevationDeg: atm.solarElevationDeg,
      isShowroomMode: this.showroomMode,
      isSoftwareGl: this.softwareGl || this.activeGraphicsTier !== 'high',
      shadowMapSizeOverride: this.shadowMapSizeOverride,
      shadowDistanceM: this.shadowDistanceM,
    });

    this.sunLight.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    this.sunLight.target.position.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    this.sunLight.target.updateMatrixWorld();

    if (!this.shadowsEnabled || cfg.mapSize <= 0) {
      this.sunLight.castShadow = false;
      return;
    }

    this.sunLight.castShadow = cfg.castShadow;
    if (cfg.mapSize !== this.shadowMapResolution) {
      this.sunLight.shadow.mapSize.set(cfg.mapSize, cfg.mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
      this.shadowMapResolution = cfg.mapSize;
    }
    this.sunLight.shadow.camera.near = cfg.near;
    this.sunLight.shadow.camera.far = cfg.far;
    this.sunLight.shadow.camera.left = -cfg.frustumHalfWidth;
    this.sunLight.shadow.camera.right = cfg.frustumHalfWidth;
    this.sunLight.shadow.camera.top = cfg.frustumHalfHeight;
    this.sunLight.shadow.camera.bottom = -cfg.frustumHalfHeight;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.radius = cfg.shadowRadius;
    this.sunLight.shadow.bias = cfg.bias;
    this.sunLight.shadow.normalBias = cfg.normalBias;
  }

  updateWorld(
    dt: number,
    speedMs: number,
    steer: number,
    playing: boolean,
    playerBrakeLight = false,
    playerTurnSignal: 'none' | 'left' | 'right' = 'none',
    playerHonking = false,
    drivetrain?: DrivetrainState,
    inputs?: ControlInputs,
    handlingPreset?: HandlingPresetId
  ): void {
    this.frameCounter++;
    this.skyClock += dt;
    this.lastPlayerSpeedMs = playing ? speedMs : 0;
    this.trafficHonkToastCooldown = Math.max(0, this.trafficHonkToastCooldown - dt);
    this.trafficHonkAudioCooldown = Math.max(0, this.trafficHonkAudioCooldown - dt);
    this.skyShaderMat.uniforms.uTime.value = this.skyClock;
    if (this.oceanMesh.visible) {
      this.oceanShaderMat.uniforms.uTime.value = this.skyClock;
    }

    const isRace = this.scenarioId === 'race';
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;
    const activePreset = handlingPreset ?? this.handlingPreset;
    const activeCar = CAR_PRESETS[this.playerCarId];

    // 1. Step rigid-body vehicle dynamics, weight transfer, combined-slip & drifting
    if (playing) {
      stepVehicleDynamics(this.vehicleDyn, {
        car: activeCar,
        carId: this.playerCarId,
        driveMode: drivetrain?.driveMode ?? this.activeDriveMode,
        handlingPreset: activePreset,
        weatherId: this.weatherId,
        speedMs,
        steer,
        throttle: inputs?.throttle ?? 0,
        brake: inputs?.brake ?? 0,
        handbrake: inputs?.handbrake ?? false,
        clutchSlipRpm: drivetrain?.clutchSlipRpm,
        wheelTorqueNm: drivetrain?.wheelTorqueNm,
        downforceKg: drivetrain?.downforceKg,
        tireConditionPct: drivetrain?.tireConditionPct,
        tireTempC: drivetrain?.tireTempC,
        tcsEnabled: drivetrain?.tcsEnabled ?? true,
        carLateral: this.carLateral,
        roadHalfWidth: activeRoadHalfWidth,
        isRace,
        speedSensitiveSteering: this.speedSensitiveSteeringEnabled,
        tireGripScale: this.tireGripMultiplier,
        driftStrength: this.driftStrength,
        dt,
      });

      if (Math.abs(speedMs) > 0.001 || Math.abs(this.vehicleDyn.latVelMs) > 0.02) {
        this.carYaw = clamp(
          this.carYaw + this.vehicleDyn.yawRateRadSec * dt,
          -0.82,
          0.82
        );
        const trackCurv = isRace
          ? evaluateRaceTrackCurvature(this.carS, this.raceTrackId)
          : 0;
        if (
          Math.abs(steer) < 0.03 &&
          !this.vehicleDyn.isDrifting &&
          Math.abs(speedMs) > 1.5 &&
          (!isRace || Math.abs(trackCurv) < 0.0025)
        ) {
          const steerKinematics = computeRoadSteerKinematics({
            steer,
            speedMs,
            carId: this.playerCarId,
            driveMode: this.activeDriveMode,
            isRace,
            speedSensitiveEnabled: this.speedSensitiveSteeringEnabled,
            sensitivity: this.steeringSensitivity,
          });
          const dampScale = isRace ? 0.35 : 1.0;
          this.carYaw *= Math.exp(-steerKinematics.stabilityDampRate * dampScale * dt);
        }

        const forwardDs =
          (Math.cos(this.carYaw) * speedMs + Math.sin(this.carYaw) * this.vehicleDyn.latVelMs) *
          dt;
        if (isRace) {
          this.carYaw = clamp(this.carYaw + trackCurv * forwardDs, -0.82, 0.82);
        }
        const lateralDx =
          (-Math.sin(this.carYaw) * speedMs + Math.cos(this.carYaw) * this.vehicleDyn.latVelMs) *
          dt;
        this.carS += forwardDs;
        const barrier = resolveBarrierInteraction({
          carLateral: this.carLateral,
          lateralDx,
          carYaw: this.carYaw,
          maxLateral: activeRoadHalfWidth - 0.95,
          dyn: this.vehicleDyn,
          speedMs,
          dt,
        });
        this.carLateral = barrier.carLateral;
        this.carYaw = barrier.carYaw;
        if (barrier.hitBarrier && drivetrain && Math.abs(drivetrain.speedMs) > 4) {
          drivetrain.speedMs *= barrier.speedScrubFactor;
        }
      }

      if (drivetrain) {
        drivetrain.handlingPreset = activePreset;
        drivetrain.latG = this.vehicleDyn.latG;
        drivetrain.longG = this.vehicleDyn.longG;
        drivetrain.slipAngleDeg = Math.max(
          Math.abs(this.vehicleDyn.frontSlipAngleRad),
          Math.abs(this.vehicleDyn.rearSlipAngleRad)
        ) * (180 / Math.PI);
        drivetrain.driftAngleDeg = this.vehicleDyn.driftAngleDeg;
        drivetrain.bodyRollRad = this.vehicleDyn.bodyRollRad;
        drivetrain.bodyPitchRad = this.vehicleDyn.bodyPitchRad;
        drivetrain.surfaceType = this.vehicleDyn.surfaceType;
        drivetrain.isDrifting = this.vehicleDyn.isDrifting;
      }
    }

    const wrappedS = wrapLoopS(this.carS, loopLen);
    if (isRace) {
      this.buildRaceCurveLut(wrappedS);
    }
    const carY = this.roadHeightAt(wrappedS);
    this.currentGradeRad = this.roadGradeAt(wrappedS);

    const visualPitch = playing ? clamp(this.vehicleDyn.bodyPitchRad, -0.048, 0.048) : 0;
    const visualRoll = playing ? clamp(this.vehicleDyn.bodyRollRad, -0.065, 0.065) : 0;
    this.worldPivot.rotation.set(-this.currentGradeRad - visualPitch, -this.carYaw, visualRoll);
    this.worldRoot.position.set(-this.carLateral, -carY, wrappedS);

    const {raceEnv} = this.getEffectiveBackgroundPreset();
    const isCoastal = raceEnv
      ? raceEnv.showLake
      : BACKGROUND_PRESETS[this.backgroundId].horizonMode === 'coastal_ocean';
    const terrShiftX = isCoastal ? -82 : 0;

    // 2. Wrap road & terrain segments cleanly around player's wrappedS with camera/far culling
    const maxSegAheadM = this.farCullDistanceM + 40;
    for (let i = 0; i < this.roadSegments.length; i++) {
      const segZ = i * this.segmentLength;
      const relZ = isRace
        ? (((segZ - wrappedS + 80) % 480) + 480) % 480 - 80
        : (() => {
            let r = segZ - wrappedS;
            if (r < -LOOP_LENGTH_M * 0.35) r += LOOP_LENGTH_M;
            if (r > LOOP_LENGTH_M * 0.65) r -= LOOP_LENGTH_M;
            return r;
          })();
      const roadSeg = this.roadSegments[i];
      const terrSeg = this.terrainSegments[i];
      const vergeSeg = this.vergeSegments[i];
      const segVisible = relZ >= -38 && relZ <= maxSegAheadM;
      roadSeg.visible = segVisible;
      terrSeg.visible = segVisible;
      vergeSeg.group.visible = segVisible;
      if (!segVisible) continue;

      const worldS = wrappedS + relZ;
      const h = this.roadHeightAt(worldS);
      const g = this.roadGradeAt(worldS);

      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(relZ, wrappedS);
        roadSeg.position.set(frame.x, h + 0.02, -wrappedS + frame.z);
        roadSeg.rotation.set(g, -frame.yaw, 0, 'YXZ');

        terrSeg.position.set(terrShiftX + frame.x, h - 0.04, -wrappedS + frame.z);
        terrSeg.rotation.set(g, -frame.yaw, 0, 'YXZ');

        vergeSeg.group.position.set(frame.x, h, -wrappedS + frame.z);
        vergeSeg.group.rotation.set(g, -frame.yaw, 0, 'YXZ');
      } else {
        roadSeg.position.set(0, h + 0.02, -worldS);
        roadSeg.rotation.set(g, 0, 0);

        terrSeg.position.set(terrShiftX, h - 0.04, -worldS);
        terrSeg.rotation.set(g, 0, 0);

        vergeSeg.group.position.set(0, h, -worldS);
        vergeSeg.group.rotation.set(g, 0, 0);
      }
    }

    // Wrap 3D grass clumps & meadow wildflowers smoothly along focused corridor verges (divides 480m evenly)
    const activeGrassCount = this.grassInstancedMesh.count;
    const activeFlowerCount = this.flowerInstancedMesh.count;
    const grassMoved =
      !Number.isFinite(this.lastGrassUpdateS) ||
      Math.abs(this.carS - this.lastGrassUpdateS) >= 0.08;
    const swayTick = this.frameCounter % this.envSwayThrottleFrames === 0;
    const shouldAnimateFoliage =
      this.foliageMatrixDirty || grassMoved || swayTick;
    const maxGrassAheadM = Math.min(
      GRASS_CORRIDOR_M - GRASS_BEHIND_M,
      this.propLodDistanceM + 10
    );
    if (shouldAnimateFoliage) {
      this.foliageMatrixDirty = false;
      this.lastGrassUpdateS = this.carS;
    }

    if (this.grassInstancedMesh.visible && activeGrassCount > 0 && shouldAnimateFoliage) {
      const grassWindAmp = this.weatherId === 'rain' ? 0.16 : 0.07;
      for (let i = 0; i < activeGrassCount; i++) {
        const p = this.grassPlacements[i];
        const rel =
          (((p.relS - wrappedS + GRASS_BEHIND_M) % GRASS_CORRIDOR_M) + GRASS_CORRIDOR_M) %
            GRASS_CORRIDOR_M -
          GRASS_BEHIND_M;
        if ((isCoastal && p.side > 0) || rel < -4.5 || rel > maxGrassAheadM) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.grassInstancedMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const worldS = wrappedS + rel;
        const absLat = activeRoadHalfWidth + p.lateralDist;
        const bermMode = p.side < 0 ? this.activeBermModeLeft : this.activeBermModeRight;
        const zPhase =
          (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
          this.segmentLength;
        const vergeY = evaluateBiomeBermHeight(absLat, activeRoadHalfWidth, bermMode, zPhase);
        const h = this.roadHeightAt(worldS) + vergeY;
        const lat = p.side * absLat;

        if (isRace) {
          const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
          _dummy.position.set(
            frame.x + lat * Math.cos(frame.yaw),
            h,
            -wrappedS + frame.z + lat * Math.sin(frame.yaw)
          );
          _dummy.rotation.set(
            p.pitch,
            -frame.yaw + p.yaw,
            Math.sin(this.skyClock * 2.1 + p.phase) * grassWindAmp
          );
        } else {
          _dummy.position.set(lat, h, -worldS);
          _dummy.rotation.set(
            p.pitch,
            p.yaw,
            Math.sin(this.skyClock * 2.1 + p.phase) * grassWindAmp
          );
        }
        _dummy.scale.set(p.scaleX, p.scaleY, p.scaleX);
        _dummy.updateMatrix();
        this.grassInstancedMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.grassInstancedMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.flowerInstancedMesh.visible && activeFlowerCount > 0 && shouldAnimateFoliage) {
      for (let i = 0; i < activeFlowerCount; i++) {
        const p = this.flowerPlacements[i];
        const rel =
          (((p.relS - wrappedS + GRASS_BEHIND_M) % GRASS_CORRIDOR_M) + GRASS_CORRIDOR_M) %
            GRASS_CORRIDOR_M -
          GRASS_BEHIND_M;
        if ((isCoastal && p.side > 0) || rel < -4.5 || rel > maxGrassAheadM) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.flowerInstancedMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const worldS = wrappedS + rel;
        const absLat = activeRoadHalfWidth + p.lateralDist;
        const bermMode = p.side < 0 ? this.activeBermModeLeft : this.activeBermModeRight;
        const zPhase =
          (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
          this.segmentLength;
        const vergeY = evaluateBiomeBermHeight(absLat, activeRoadHalfWidth, bermMode, zPhase);
        const h = this.roadHeightAt(worldS) + vergeY;
        const lat = p.side * absLat;

        if (isRace) {
          const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
          _dummy.position.set(
            frame.x + lat * Math.cos(frame.yaw),
            h,
            -wrappedS + frame.z + lat * Math.sin(frame.yaw)
          );
        } else {
          _dummy.position.set(lat, h, -worldS);
        }
        _dummy.rotation.set(0, p.yaw, Math.sin(this.skyClock * 1.9 + p.phase) * 0.08);
        _dummy.scale.setScalar(p.scaleY);
        _dummy.updateMatrix();
        this.flowerInstancedMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.flowerInstancedMesh.instanceMatrix.needsUpdate = true;
    }

    // Wrap biome scenery instanced pools (cliffs, boulders, dunes/snowdrifts, ice crystals, agaves)
    const shouldUpdateBiomeProps =
      this.biomePropsDirty ||
      !Number.isFinite(this.lastBiomePropsUpdateS) ||
      Math.abs(this.carS - this.lastBiomePropsUpdateS) >= 0.35;
    if (shouldUpdateBiomeProps) {
      this.biomePropsDirty = false;
      this.lastBiomePropsUpdateS = this.carS;
      this.updateBiomeInstancedPool(
        this.cliffInstancedMesh,
        this.cliffPlacements,
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.55,
        CLIFF_CLEARANCE
      );
      this.updateBiomeInstancedPool(
        this.boulderInstancedMesh,
        this.boulderPlacements,
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        false,
        8.5,
        0.18,
        BOULDER_CLEARANCE
      );
      this.updateBiomeInstancedPool(
        this.moundInstancedMesh,
        this.moundPlacements,
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.35,
        MOUND_CLEARANCE
      );
      this.updateBiomeInstancedPool(
        this.iceInstancedMesh,
        this.icePlacements,
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.08,
        ICE_CLEARANCE
      );
      this.updateBiomeInstancedPool(
        this.agaveInstancedMesh,
        this.agavePlacements,
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.02,
        AGAVE_CLEARANCE
      );
    }

    // Wrap scenery props & apply multi-tier distance LOD + shadow-caster culling
    const isHighTier = this.activeGraphicsTier === 'high';
    for (const prop of this.propGroups) {
      const baseZ = prop.userData.baseZ as number;
      const rel = isRace
        ? (((baseZ - wrappedS + 80) % 480) + 480) % 480 - 80
        : (() => {
            let r = baseZ - wrappedS;
            if (r < -80) r += LOOP_LENGTH_M;
            if (r > LOOP_LENGTH_M - 80) r -= LOOP_LENGTH_M;
            return r;
          })();
      prop.userData.currentRel = rel;

      const lod = evaluateObjectLod({
        relS: rel,
        behindCullM: 28,
        shadowBehindM: 16,
        shadowDistanceM: this.shadowDistanceM,
        lodDistanceM: this.propLodDistanceM,
        cullDistanceM: this.farCullDistanceM,
        shadowsAllowed: this.shadowsEnabled,
      });
      prop.visible = lod.visible;
      if (!lod.visible) continue;

      const worldS = wrappedS + rel;
      const side = prop.userData.side as number;
      const lat = side * (activeRoadHalfWidth + 3.2);
      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
        prop.position.set(
          frame.x + lat * Math.cos(frame.yaw),
          this.roadHeightAt(worldS),
          -wrappedS + frame.z + lat * Math.sin(frame.yaw)
        );
        prop.rotation.y = -frame.yaw;
      } else {
        prop.position.set(lat, this.roadHeightAt(worldS), -worldS);
        prop.rotation.y = 0;
      }

      const bldg = prop.userData.buildingGroup as THREE.Group | undefined;
      if (bldg && prop.userData.bldgVisible) {
        const trimMesh = prop.userData.trimMesh as THREE.Mesh | undefined;
        const roofMesh = prop.userData.roofMesh as THREE.Mesh | undefined;
        const facadeMesh = prop.userData.facadeMesh as THREE.Mesh | undefined;
        const storeMesh = prop.userData.storeMesh as THREE.Mesh | undefined;
        const isNearProp = lod.detail === 'near';
        if (trimMesh) {
          trimMesh.visible = isNearProp;
          trimMesh.castShadow = lod.castShadow && isNearProp;
        }
        if (roofMesh) {
          roofMesh.visible = isNearProp;
          roofMesh.castShadow = lod.castShadow && isNearProp;
        }
        if (facadeMesh) facadeMesh.castShadow = lod.castShadow;
        if (storeMesh) storeMesh.castShadow = lod.castShadow;
      }
      const boulder = prop.userData.boulderMesh as THREE.Mesh | undefined;
      if (boulder && prop.userData.boulderVisible) {
        boulder.castShadow = lod.castShadow && isHighTier;
      }
      if (prop.userData.railVisible) {
        const railSteelMesh = prop.userData.railSteelMesh as THREE.Mesh | undefined;
        const railReflMesh = prop.userData.railReflMesh as THREE.Mesh | undefined;
        if (railSteelMesh) railSteelMesh.castShadow = lod.castShadow && isHighTier;
        if (railReflMesh) railReflMesh.visible = lod.detail === 'near';
      }
      if (prop.userData.lampVisible) {
        const lampPoleMesh = prop.userData.lampPoleMesh as THREE.Mesh | undefined;
        if (lampPoleMesh) lampPoleMesh.castShadow = lod.castShadow && isHighTier;
      }
    }

    // Apply distance LOD + shadow-caster culling + throttled wind sway on roadside trees & bushes
    const runTreeSway = this.frameCounter % this.envSwayThrottleFrames === 0;
    for (const inst of this.treeInstances) {
      if (!inst.baseVisible) {
        inst.group.visible = false;
        continue;
      }
      const parentProp = inst.group.parent;
      const rel = (parentProp?.userData?.currentRel as number | undefined) ?? 0;
      const lod = evaluateObjectLod({
        relS: rel,
        behindCullM: 28,
        shadowBehindM: 14,
        shadowDistanceM: this.shadowDistanceM,
        lodDistanceM: this.propLodDistanceM,
        cullDistanceM: this.farCullDistanceM,
        shadowsAllowed: this.shadowsEnabled,
      });
      inst.group.visible = lod.visible;
      if (!lod.visible) continue;

      const arch = this.treeArchetypes[inst.species][inst.variant];
      const wantBark = lod.detail === 'lod1' ? arch.barkLodGeo : arch.barkGeo;
      const wantFol = lod.detail === 'lod1' ? arch.foliageLodGeo : arch.foliageGeo;
      if (inst.barkMesh.geometry !== wantBark) {
        inst.barkMesh.geometry = wantBark;
      }
      if (inst.foliageMesh.geometry !== wantFol) {
        inst.foliageMesh.geometry = wantFol;
      }
      inst.groundShadow.visible = lod.detail === 'near';
      const castShadow = lod.castShadow && (!inst.isDeep || isHighTier);
      inst.barkMesh.castShadow = castShadow;
      inst.foliageMesh.castShadow = castShadow;

      if (runTreeSway && lod.animateDetail) {
        const sway = computeTreeWindSway(this.skyClock, inst.swayPhase, this.weatherId);
        inst.group.rotation.z = sway.rotZ;
        inst.group.rotation.x = sway.rotX;
      }
    }

    const bushMaxDist = this.propLodDistanceM * 1.15;
    for (const bush of this.bushInstances) {
      if (!bush.baseVisible) {
        bush.mesh.visible = false;
        continue;
      }
      const parentProp = bush.mesh.parent;
      const rel = (parentProp?.userData?.currentRel as number | undefined) ?? 0;
      const visible = rel >= -22 && rel <= bushMaxDist;
      bush.mesh.visible = visible;
      if (visible) {
        bush.mesh.castShadow =
          this.shadowsEnabled && isHighTier && rel >= -12 && rel <= this.shadowDistanceM;
      }
    }

    if (this.scenarioId === 'highway') {
      const maxGantryAheadM = this.farCullDistanceM + 20;
      for (const gantry of this.highwayGantries) {
        const baseZ = gantry.userData.baseZ as number;
        let rel = baseZ - wrappedS;
        if (rel < -80) rel += LOOP_LENGTH_M;
        if (rel > LOOP_LENGTH_M - 80) rel -= LOOP_LENGTH_M;
        const visible = rel >= -25 && rel <= maxGantryAheadM;
        gantry.visible = visible;
        if (!visible) continue;
        const worldS = wrappedS + rel;
        gantry.position.z = -worldS;
        gantry.position.y = this.roadHeightAt(worldS);
      }
    }

    // 2B. Race Circuit Start Gantry, Checkered Line, & AI Hypercars / Supercars / Luxury Cars
    if (isRace && !this.showroomMode) {
      if (playing) {
        stepRaceFlow(
          this.raceState,
          {
            s: this.carS,
            lateral: this.carLateral,
            speedMs,
          },
          dt
        );
      }

      // Position Checkered Start/Finish line ahead of nose (s = 4) and overhead FIA 5-light gantry (s = 18)
      const maxLandmarkAheadM = Math.max(240, this.farCullDistanceM + 95);
      const lineRel = signedWrappedDelta(4, wrappedS, loopLen);
      const lineInView = lineRel >= -55 && lineRel <= maxLandmarkAheadM;
      this.raceCheckeredLine.visible = lineInView;
      if (lineInView) {
        const lFrame = this.evaluateRaceCurveFrame(lineRel, wrappedS);
        const lineY = this.roadHeightAt(4);
        this.raceCheckeredLine.position.set(lFrame.x, lineY + 0.04, -wrappedS + lFrame.z);
        this.raceCheckeredLine.rotation.y = -lFrame.yaw;
      }

      const gantryRel = signedWrappedDelta(18, wrappedS, loopLen);
      const gantryInView = gantryRel >= -55 && gantryRel <= maxLandmarkAheadM;
      this.raceStartGantry.visible = gantryInView;
      if (gantryInView) {
        const gFrame = this.evaluateRaceCurveFrame(gantryRel, wrappedS);
        const gantryY = this.roadHeightAt(18);
        this.raceStartGantry.position.set(gFrame.x, gantryY, -wrappedS + gFrame.z);
        this.raceStartGantry.rotation.y = -gFrame.yaw;
      }

      // Update 5 FIA starting gantry lights (green/gold celebratory shimmer on finish)
      const celebrateOnFinish = this.raceState.raceFinished;
      for (let i = 0; i < this.raceLightMats.length; i++) {
        if (celebrateOnFinish) {
          const shimmer = Math.floor(this.skyClock * 8 + i) % 2 === 0;
          this.raceLightMats[i].color.setHex(shimmer ? 0xfacc15 : 0x10b981);
        } else {
          const lit = !this.raceState.raceStarted && i < this.raceState.lightsLit;
          this.raceLightMats[i].color.setHex(lit ? 0xef4444 : 0x2b1111);
        }
      }

      // Position & animate circuit-specific trackside landmarks
      for (const lm of this.raceLandmarks) {
        const rel = signedWrappedDelta(lm.s, wrappedS, loopLen);
        const visible = rel >= -65 && rel <= maxLandmarkAheadM;
        lm.group.visible = visible;
        if (!visible) continue;
        const lFrame = this.evaluateRaceCurveFrame(rel, wrappedS);
        const worldS = wrappedS + rel;
        lm.group.position.set(
          lFrame.x + lm.lat * Math.cos(lFrame.yaw),
          this.roadHeightAt(worldS),
          -wrappedS + lFrame.z + lm.lat * Math.sin(lFrame.yaw)
        );
        lm.group.rotation.y = -lFrame.yaw;
        if (lm.spinTarget && lm.spinSpeed) {
          lm.spinTarget.rotation.z += lm.spinSpeed * dt;
        }
      }

      // Animate 3D checkered-flag confetti & trackside pyrotechnic sparks upon race finish
      this.raceCelebrationGroup.visible = celebrateOnFinish;
      if (celebrateOnFinish) {
        this.celebrationClock += dt;
        for (let i = 0; i < NUM_CONFETTI_PARTICLES; i++) {
          const idx = i * 6;
          this.confettiState[idx + 1] -= this.confettiState[idx + 3] * dt;
          this.confettiState[idx] +=
            (this.confettiState[idx + 5] +
              Math.sin(this.celebrationClock * 3.1 + this.confettiState[idx + 4]) * 1.4) *
            dt;
          if (this.confettiState[idx + 1] < 0.1) {
            this.confettiState[idx + 1] = 8.2 + (i % 5) * 0.4;
            this.confettiState[idx] = ((i % 19) - 9) * 0.95;
          }
          _dummy.position.set(
            this.confettiState[idx],
            this.confettiState[idx + 1],
            this.confettiState[idx + 2]
          );
          _dummy.rotation.set(
            this.celebrationClock * 4.2 + this.confettiState[idx + 4],
            this.celebrationClock * 3.1 + i,
            this.celebrationClock * 2.4
          );
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          this.confettiMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.confettiMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < NUM_SPARK_PARTICLES; i++) {
          const idx = i * 5;
          this.sparkState[idx + 1] += this.sparkState[idx + 3] * dt;
          if (this.sparkState[idx + 1] > 7.5) {
            this.sparkState[idx + 1] = 0.2;
          }
          const pulse = 0.65 + 0.55 * Math.sin(this.celebrationClock * 9 + this.sparkState[idx + 4]);
          _dummy.position.set(
            this.sparkState[idx] + Math.sin(this.celebrationClock * 4 + i) * 0.35,
            this.sparkState[idx + 1],
            this.sparkState[idx + 2]
          );
          _dummy.rotation.set(this.celebrationClock * 5, i, 0);
          _dummy.scale.setScalar(pulse);
          _dummy.updateMatrix();
          this.sparkMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.sparkMesh.instanceMatrix.needsUpdate = true;
      }

      // Position & animate each AI race competitor with distance LOD & shadow culling
      for (let i = 0; i < this.raceCars.length; i++) {
        const rc = this.raceCars[i];
        const agent = this.raceState.opponents[i];
        if (!agent) {
          rc.group.visible = false;
          continue;
        }
        rc.collisionCooldown = Math.max(0, rc.collisionCooldown - dt);

        const renderRel = signedWrappedDelta(agent.s, wrappedS, loopLen);
        const carLod = evaluateObjectLod({
          relS: renderRel,
          behindCullM: 22,
          shadowBehindM: 12,
          shadowDistanceM: this.shadowDistanceM,
          lodDistanceM: this.trafficLodDistanceM,
          cullDistanceM: this.farCullDistanceM,
          shadowsAllowed: this.shadowsEnabled,
        });
        rc.group.visible = carLod.visible;
        if (!carLod.visible) continue;

        const isNearCar = carLod.detail === 'near';
        for (const dm of rc.detailMeshes) {
          dm.visible = isNearCar;
        }
        for (const sc of rc.shadowCasters) {
          sc.castShadow = carLod.castShadow;
        }
        const castSecondary = carLod.castShadow && isHighTier;
        for (const ssc of rc.secondaryShadowCasters) {
          ssc.castShadow = castSecondary;
        }
        rc.headlightPool.visible = this.trafficShowHeadlightPools && renderRel <= 75;

        rc.brakeMat.emissiveIntensity = agent.braking
          ? this.trafficActiveBrakeEmissive
          : this.trafficIdleBrakeEmissive;

        if (carLod.animateDetail) {
          const spinDelta = -(agent.currentSpeedMs * dt) / rc.wheelRadius;
          for (const w of rc.wheels) {
            w.rotation.x += spinDelta;
          }
        }

        const frame = this.evaluateRaceCurveFrame(renderRel, wrappedS);
        const worldS = wrappedS + renderRel;
        rc.group.position.set(
          frame.x + agent.laneX * Math.cos(frame.yaw),
          this.roadHeightAt(worldS),
          -wrappedS + frame.z + agent.laneX * Math.sin(frame.yaw)
        );

        const latVel = (agent.laneX - rc.prevLaneX) / Math.max(dt, 0.001);
        rc.prevLaneX = agent.laneX;
        const steerYaw = clamp(-latVel * 0.08, -0.18, 0.18);
        rc.group.rotation.set(
          this.roadGradeAt(worldS),
          -frame.yaw + steerYaw,
          0,
          'YXZ'
        );

        if (
          playing &&
          rc.collisionCooldown <= 0 &&
          Math.abs(renderRel) < 3.4 &&
          Math.abs(this.carLateral - agent.laneX) < 1.65
        ) {
          rc.collisionCooldown = 2.5;
          this.callbacks.onCollision();
        }
      }
    } else {
      this.raceCelebrationGroup.visible = false;
    }

    // 3. Update Traffic Signals
    if (SCENARIO_PRESETS[this.scenarioId].hasTrafficLights) {
      this.signalClock += dt;
      for (const sig of this.trafficSignals) {
        let rel = sig.s - wrappedS;
        if (rel < -80) rel += LOOP_LENGTH_M;
        if (rel > LOOP_LENGTH_M - 80) rel -= LOOP_LENGTH_M;
        const worldS = wrappedS + rel;
        sig.group.position.z = -worldS;
        sig.group.position.y = this.roadHeightAt(worldS);

        const cycle = (this.signalClock + sig.phaseOffset) % 21;
        let nextState: 'green' | 'amber' | 'red' = 'green';
        if (cycle < 10) nextState = 'green';
        else if (cycle < 13) nextState = 'amber';
        else nextState = 'red';

        if (nextState !== sig.state) {
          sig.state = nextState;
          if (nextState === 'green') sig.violatedThisCycle = false;
          sig.redMat.color.setHex(nextState === 'red' ? 0xef4444 : 0x2b1111);
          sig.amberMat.color.setHex(nextState === 'amber' ? 0xf59e0b : 0x2e2008);
          sig.greenMat.color.setHex(nextState === 'green' ? 0x22c55e : 0x0b2916);
        }

        if (
          playing &&
          sig.state === 'red' &&
          !sig.violatedThisCycle &&
          rel > -2 &&
          rel < 2.2 &&
          speedMs > 2.0
        ) {
          sig.violatedThisCycle = true;
          this.callbacks.onRedLightViolation();
        }
      }
    }

    // 3B. Update STOP Signs & Player Stop Compliance
    const scenarioRules = SCENARIO_PRESETS[this.scenarioId];
    if (scenarioRules.hasStopSigns) {
      for (const stop of this.stopSigns) {
        let rel = stop.tracker.s - wrappedS;
        if (rel < -80) rel += LOOP_LENGTH_M;
        if (rel > LOOP_LENGTH_M - 80) rel -= LOOP_LENGTH_M;
        const worldS = wrappedS + rel;
        stop.group.position.z = -worldS;
        stop.group.position.y = this.roadHeightAt(worldS);

        const compliance = evaluatePlayerStopSignCompliance(
          stop.tracker,
          wrappedS,
          speedMs,
          playing
        );
        if (compliance === 'violation') {
          this.callbacks.onStopSignViolation?.();
        }
      }
    }

    // 4. Update AI Rule-Following & Reactive Traffic Flow (non-race scenarios, zero-GC scratch buffers)
    if (
      !isRace &&
      !this.showroomMode &&
      scenarioRules.hasTraffic &&
      this.trafficVehicleCount > 0
    ) {
      const activeCars = this.activeTrafficScratch;
      const agents = this.activeAgentsScratch;
      activeCars.length = 0;
      agents.length = 0;
      const limit = Math.min(this.trafficVehicleCount, this.trafficCars.length);
      for (let i = 0; i < limit; i++) {
        const c = this.trafficCars[i];
        activeCars.push(c);
        agents.push(c.agent);
      }
      if (this.stopZonesScratch.length !== this.stopSigns.length) {
        this.stopZonesScratch.length = 0;
        for (const s of this.stopSigns) {
          this.stopZonesScratch.push({s: s.tracker.s});
        }
      }
      stepTrafficFlow(
        agents,
        this.trafficSignals,
        this.stopZonesScratch,
        {
          s: wrappedS,
          lateral: this.carLateral,
          speedMs: playing ? speedMs : 0,
          brakeLight: playerBrakeLight,
          turnSignal: playerTurnSignal,
          honking: playerHonking,
        },
        {
          scenarioId: this.scenarioId,
          hasTrafficLights: scenarioRules.hasTrafficLights,
          hasStopSigns: scenarioRules.hasStopSigns,
        },
        dt
      );

      const blinkOn = Math.floor(this.skyClock * 4.8) % 2 === 0;
      const beamPulse = Math.floor(this.skyClock * 7.5) % 2 === 0;

      for (const car of activeCars) {
        const agent = car.agent;
        car.collisionCooldown = Math.max(0, car.collisionCooldown - dt);

        if (agent.justHonked && playing && this.trafficHonkAudioCooldown <= 0) {
          const distToPlayer = Math.abs(signedWrappedDelta(agent.s, wrappedS));
          if (distToPlayer < 58) {
            this.trafficHonkAudioCooldown = 0.35;
            const showToast = this.trafficHonkToastCooldown <= 0;
            if (showToast) {
              this.trafficHonkToastCooldown = 2.6;
            }
            const pitchByStyle: Record<TrafficCarSpec['style'], number> = {
              suv: 0.84,
              sedan: 0.98,
              coupe: 1.07,
              hatchback: 1.05,
              supercar: 1.15,
            };
            this.callbacks.onTrafficHonk?.({
              reason: agent.reactionReason,
              cadence: agent.hornCadence,
              vehicleName: car.spec.name,
              distanceM: distToPlayer,
              pan: clamp((agent.laneX - this.carLateral) / 3.8, -0.85, 0.85),
              pitchFactor: pitchByStyle[car.spec.style],
              showToast,
            });
          }
        }

        let renderRel = agent.s - wrappedS;
        if (renderRel < -80) renderRel += LOOP_LENGTH_M;
        if (renderRel > LOOP_LENGTH_M - 80) renderRel -= LOOP_LENGTH_M;

        const carLod = evaluateObjectLod({
          relS: renderRel,
          behindCullM: 22,
          shadowBehindM: 12,
          shadowDistanceM: this.shadowDistanceM,
          lodDistanceM: this.trafficLodDistanceM,
          cullDistanceM: this.farCullDistanceM,
          shadowsAllowed: this.shadowsEnabled,
        });
        car.group.visible = carLod.visible;
        if (!carLod.visible) continue;

        const isNearCar = carLod.detail === 'near';
        for (const dm of car.detailMeshes) {
          dm.visible = isNearCar;
        }
        for (const sc of car.shadowCasters) {
          sc.castShadow = carLod.castShadow;
        }
        const castSecondary = carLod.castShadow && isHighTier;
        for (const ssc of car.secondaryShadowCasters) {
          ssc.castShadow = castSecondary;
        }
        car.headlightPool.visible = this.trafficShowHeadlightPools && renderRel <= 75;

        // Dynamic brake lights, high-beam warning flash & amber turn/hazard signals
        car.brakeMat.emissiveIntensity = agent.braking
          ? this.trafficActiveBrakeEmissive
          : this.trafficIdleBrakeEmissive;
        car.headMat.emissiveIntensity =
          agent.flashBeamTimerSec > 0 && beamPulse
            ? this.trafficHeadlightBase + 3.4
            : this.trafficHeadlightBase;

        const leftBlink =
          blinkOn &&
          (agent.signalIntent === 'left' || agent.signalIntent === 'hazard');
        const rightBlink =
          blinkOn &&
          (agent.signalIntent === 'right' || agent.signalIntent === 'hazard');
        car.leftSigMat.emissiveIntensity = leftBlink ? 3.2 : 0.0;
        car.rightSigMat.emissiveIntensity = rightBlink ? 3.2 : 0.0;

        // Spin multi-spoke alloy wheels matching forward travel speed (only for near vehicles)
        if (carLod.animateDetail) {
          const spinDelta = -(agent.currentSpeedMs * dt) / car.wheelRadius;
          for (const w of car.wheels) {
            w.rotation.x += spinDelta;
          }
        }

        const worldS = wrappedS + renderRel;
        car.group.position.set(
          agent.laneX,
          this.roadHeightAt(worldS),
          -worldS
        );

        // Subtle steering yaw during lane-change or evasive swerve
        const latVel = (agent.laneX - car.prevLaneX) / Math.max(dt, 0.001);
        car.prevLaneX = agent.laneX;
        const baseHeading = agent.direction === -1 ? Math.PI : 0;
        const steerYaw = clamp(-latVel * 0.08 * agent.direction, -0.18, 0.18);
        car.group.rotation.y = baseHeading + steerYaw;
        car.group.rotation.x = agent.direction * this.roadGradeAt(worldS);

        if (
          playing &&
          car.collisionCooldown <= 0 &&
          Math.abs(renderRel) < 3.4 &&
          Math.abs(this.carLateral - agent.laneX) < 1.6
        ) {
          car.collisionCooldown = 2.5;
          this.callbacks.onCollision();
        }
      }
    }

    // 5. Update Weather Particles (InstancedMesh zero-GC loop scaled by quality)
    if (this.weatherId === 'rain') {
      const tilt = clamp(speedMs * 0.03, -0.45, 0.65);
      const rainCount = this.rainMesh.count;
      let rngState = this.fastRandState;
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 3;
        this.rainOffsets[idx + 1] -= 18 * dt;
        this.rainOffsets[idx + 2] += (4 + speedMs * 0.7) * dt;
        if (this.rainOffsets[idx + 1] < 0) {
          const r1 = nextFastRandom(rngState);
          const r2 = nextFastRandom(r1.nextState);
          const r3 = nextFastRandom(r2.nextState);
          rngState = r3.nextState;
          this.rainOffsets[idx + 1] = 8 + r1.value * 3;
          this.rainOffsets[idx] = (r2.value - 0.5) * 24;
          this.rainOffsets[idx + 2] = -24 + r3.value * 24;
        }
        if (this.rainOffsets[idx + 2] > 2) {
          this.rainOffsets[idx + 2] -= 26;
        }
        _dummy.position.set(
          this.rainOffsets[idx],
          this.rainOffsets[idx + 1],
          this.rainOffsets[idx + 2]
        );
        _dummy.rotation.set(tilt, 0, 0);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.fastRandState = rngState;
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else if (this.weatherId === 'snow') {
      const snowCount = this.snowMesh.count;
      let rngState = this.fastRandState;
      for (let i = 0; i < snowCount; i++) {
        const idx = i * 4;
        const phase = this.snowOffsets[idx + 3] + dt * 1.8;
        this.snowOffsets[idx + 3] = phase;
        this.snowOffsets[idx] += Math.sin(phase) * 0.6 * dt;
        this.snowOffsets[idx + 1] -= 2.3 * dt;
        this.snowOffsets[idx + 2] += speedMs * 0.55 * dt;

        if (this.snowOffsets[idx + 1] < 0) {
          const r1 = nextFastRandom(rngState);
          const r2 = nextFastRandom(r1.nextState);
          const r3 = nextFastRandom(r2.nextState);
          rngState = r3.nextState;
          this.snowOffsets[idx + 1] = 8 + r1.value * 3;
          this.snowOffsets[idx] = (r2.value - 0.5) * 26;
          this.snowOffsets[idx + 2] = -26 + r3.value * 26;
        }
        if (this.snowOffsets[idx + 2] > 2) {
          this.snowOffsets[idx + 2] -= 28;
        }
        _dummy.position.set(
          this.snowOffsets[idx],
          this.snowOffsets[idx + 1],
          this.snowOffsets[idx + 2]
        );
        _dummy.rotation.set(phase, phase * 0.7, 0);
        _dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.fastRandState = rngState;
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Update tire slip smoke / spray / dust & road skidmark ribbons
    this.updateTireVfx(dt, wrappedS, speedMs, playing, drivetrain, isRace);
  }

  private updateTireVfx(
    dt: number,
    wrappedS: number,
    speedMs: number,
    playing: boolean,
    drivetrain: DrivetrainState | undefined,
    isRace: boolean
  ): void {
    const absSpeed = Math.abs(speedMs);
    const slipDeg = Math.abs(this.vehicleDyn.driftAngleDeg);
    const isSlipping =
      playing &&
      absSpeed > 4.2 &&
      (this.vehicleDyn.isDrifting ||
        slipDeg > 5.5 ||
        Boolean(drivetrain?.tractionSlip) ||
        Boolean(drivetrain?.absActive) ||
        this.vehicleDyn.surfaceType === 'shoulder');

    if (!isSlipping && !this.tireVfxWasActive) {
      this.tireSmokeMesh.visible = false;
      this.skidMarkMesh.visible = false;
      return;
    }

    const surface = this.vehicleDyn.surfaceType;
    if (surface === 'shoulder') {
      this.tireSmokeMat.color.setHex(0xb8a389);
      this.tireSmokeMat.opacity = 0.28;
      this.skidMarkMat.color.setHex(0x3b2f23);
    } else if (surface === 'snow' || this.weatherId === 'snow') {
      this.tireSmokeMat.color.setHex(0xf1f5f9);
      this.tireSmokeMat.opacity = 0.34;
      this.skidMarkMat.color.setHex(0x64748b);
    } else if (surface === 'wet' || this.weatherId === 'rain') {
      this.tireSmokeMat.color.setHex(0xcbe4ff);
      this.tireSmokeMat.opacity = 0.24;
      this.skidMarkMat.color.setHex(0x1e293b);
    } else {
      this.tireSmokeMat.color.setHex(0xe2e8f0);
      this.tireSmokeMat.opacity = 0.30;
      this.skidMarkMat.color.setHex(0x090d14);
    }

    if (isSlipping) {
      const slipFactor = clamp((slipDeg - 3) / 20 + (drivetrain?.tractionSlip ? 0.45 : 0), 0.25, 1.0);
      this.tireSmokeEmitAcc += dt * (18 + slipFactor * 26);
      while (this.tireSmokeEmitAcc >= 1) {
        this.tireSmokeEmitAcc -= 1;
        for (const wheelSide of [-0.82, 0.82]) {
          const base = this.tireSmokeCursor * 6;
          this.tireSmokeCursor = (this.tireSmokeCursor + 1) % NUM_TIRE_SMOKE_PUFFS;
          const r1 = nextFastRandom(this.fastRandState);
          const r2 = nextFastRandom(r1.nextState);
          const r3 = nextFastRandom(r2.nextState);
          const r4 = nextFastRandom(r3.nextState);
          this.fastRandState = r4.nextState;
          this.tireSmokeState[base] = wheelSide + (r1.value - 0.5) * 0.16;
          this.tireSmokeState[base + 1] = 0.14;
          this.tireSmokeState[base + 2] = 1.65 + r2.value * 0.3;
          this.tireSmokeState[base + 3] = (r3.value - 0.5) * 1.1 - this.vehicleDyn.latVelMs * 0.22;
          this.tireSmokeState[base + 4] = 0.7 + r4.value * 0.7;
          this.tireSmokeState[base + 5] = 0.01;
        }
      }

      if (Math.abs(this.carS - this.lastSkidSampleS) >= 0.85) {
        this.lastSkidSampleS = this.carS;
        for (const wheelSide of [-0.78, 0.78]) {
          const slot = this.skidMarks[this.skidMarkCursor];
          this.skidMarkCursor = (this.skidMarkCursor + 1) % this.skidMarks.length;
          slot.s = wrappedS;
          slot.lat = this.carLateral + Math.cos(this.carYaw) * wheelSide;
          slot.yaw = this.carYaw;
          slot.opacity = clamp(0.35 + slipFactor * 0.65, 0.25, 1);
        }
      }
    }

    let anySmoke = false;
    for (let i = 0; i < NUM_TIRE_SMOKE_PUFFS; i++) {
      const base = i * 6;
      const age = this.tireSmokeState[base + 5];
      if (age <= 0 || age >= 1) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.tireSmokeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      anySmoke = true;
      this.tireSmokeState[base] += this.tireSmokeState[base + 3] * dt;
      this.tireSmokeState[base + 1] += this.tireSmokeState[base + 4] * dt;
      this.tireSmokeState[base + 2] += (Math.max(4, absSpeed) * 0.45) * dt;
      this.tireSmokeState[base + 5] = age + dt * 1.35;

      const life = clamp(this.tireSmokeState[base + 5], 0, 1);
      const scale = (0.45 + life * 2.15) * (1 - life * 0.45);
      _dummy.position.set(
        this.tireSmokeState[base],
        this.tireSmokeState[base + 1],
        this.tireSmokeState[base + 2]
      );
      _dummy.rotation.set(life * 1.4, life * 1.1, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.tireSmokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.tireSmokeMesh.visible = anySmoke;
    if (anySmoke) {
      this.tireSmokeMesh.instanceMatrix.needsUpdate = true;
    }

    let anySkids = false;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;
    for (let i = 0; i < this.skidMarks.length; i++) {
      const m = this.skidMarks[i];
      if (m.opacity <= 0.02) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.skidMarkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const rel = signedWrappedDelta(m.s, wrappedS, loopLen);
      if (rel < -48 || rel > 22) {
        m.opacity = 0;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.skidMarkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      anySkids = true;
      const worldS = wrappedS + rel;
      const h = this.roadHeightAt(worldS) + 0.028;
      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
        _dummy.position.set(
          frame.x + m.lat * Math.cos(frame.yaw),
          h,
          -wrappedS + frame.z + m.lat * Math.sin(frame.yaw)
        );
        _dummy.rotation.set(0, -frame.yaw - m.yaw, 0);
      } else {
        _dummy.position.set(m.lat, h, -worldS);
        _dummy.rotation.set(0, -m.yaw, 0);
      }
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.skidMarkMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMarkMesh.visible = anySkids && !this.showroomMode;
    if (anySkids) {
      this.skidMarkMesh.instanceMatrix.needsUpdate = true;
    }
    this.tireVfxWasActive = isSlipping || anySmoke || anySkids;
  }

  dispose(): void {
    this.clearRaceLandmarks();
    for (const tex of this.raceKerbTextures.values()) {
      if (tex !== this.roadTexRace) tex.dispose();
    }
    this.raceKerbTextures.clear();
    for (const entry of this.raceCars) {
      entry.headMat.dispose();
      entry.brakeMat.dispose();
    }
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    this.roadTex2Lane.dispose();
    this.roadTex3Lane.dispose();
    this.roadTexRace.dispose();
    this.startGantryTex.dispose();
    this.checkeredTex.dispose();
    this.grassTex.dispose();
    this.mountainTex.dispose();
    this.beachSandTex.dispose();
    this.snowTex.dispose();
    this.desertTex.dispose();
    this.coastalTex.dispose();
    this.urbanTex.dispose();
    this.rockTex.dispose();
    this.rockBumpTex.dispose();
    this.terrainBumpTex.dispose();
    this.gravelShoulderTex.dispose();
    this.sidewalkTex.dispose();
    this.roofGravelTex.dispose();
    this.facadeDayTex.dispose();
    this.facadeNightTex.dispose();
    this.storefrontDayTex.dispose();
    this.storefrontNightTex.dispose();
    for (const pal of [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ] as BuildingFacadeKind[]) {
      this.facadeDayTextures[pal]?.dispose();
      this.facadeNightTextures[pal]?.dispose();
    }
    this.oceanTex.dispose();
    this.gantryTex.dispose();
    this.contactShadowTex.dispose();
    this.licensePlateTex.dispose();
    this.headlightPoolTex.dispose();
    this.stopSignTex.dispose();
    this.roadStopTextTex.dispose();
    this.sakuraTex.dispose();
    this.bushTex.dispose();
    for (const sp of ALL_TREE_SPECIES) {
      this.barkTextures[sp]?.dispose();
      this.barkBumpTextures[sp]?.dispose();
      this.foliageTextures[sp]?.dispose();
    }
  }
}
