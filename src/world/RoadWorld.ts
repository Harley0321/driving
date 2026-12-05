import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CAR_PRESETS, DEFAULT_CAR_ID, SCENARIO_PRESETS, WEATHER_PRESETS} from '../constants';
import {
  detectMobileOrTabletDevice,
  type ResolvedGraphicsConfig,
} from '../sim/drivingSettings';
import {clamp} from '../sim/drivetrain';
import {
  getBundledVisualTexturePath,
  getUrbanFacadeTextureResolution,
  shouldUseBundledVisualTextures,
  type BundledVisualTextureId,
  type HighDetailTerrainKind,
} from './visualAssets';
import {
  computeRoadSteerKinematicsInto,
  type RoadSteerKinematics,
} from '../sim/speedSteering';
import {getVehicleTechProfile} from '../sim/vehicleTech';
import {
  createInitialVehicleDynamicsState,
  resolveBarrierInteractionInto,
  resolveTrackSurfaceInto,
  stepVehicleDynamics,
  type BarrierInteractionResult,
  type StepVehicleDynamicsParams,
  type SurfacePhysicsProperties,
  type VehicleDynamicsState,
} from '../sim/vehicleDynamics';
import {
  estimateAiVehicleEngineState,
  estimateAiVehicleEngineStateInto,
  getAcousticSpecForCar,
  resolveCarEngineSoundType,
  type AiVehicleEngineStateEstimate,
  type EstimateAiEngineInput,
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
  RaceDifficulty,
  RaceModeId,
  RaceOpponentClass,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
  TimeOfDayId,
  WeatherId,
} from '../types';
import {
  DEFAULT_RACE_DIFFICULTY,
  DEFAULT_RACE_MODE_ID,
} from './raceModes';
import {
  BACKGROUND_PRESETS,
  blendRidgeWithAtmosphere,
  computeEffectiveAtmosphere,
  computeRidgeColor,
  computeRidgeHeight,
  type EffectiveAtmosphere,
} from './backgrounds';
import {
  applyBiomeSurfaceShader,
  applyCarSurfaceWeatheringShader,
  applyWetRoadReflectionShader,
  createArchitecturalFacadeTexture,
  createAsphaltSurfaceMaps,
  createBarkBumpTexture,
  createBarkTexture,
  createBiomeSurfaceUniforms,
  createBrakeRotorTexture,
  createBuildingFacadeTexture,
  createCarPaintOrangePeelNormalMap,
  createCarWeatherUniforms,
  createCarbonWeaveTexture,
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
  createRoadWetnessUniforms,
  createRockBumpTexture,
  createRockTexture,
  createRoofGravelTexture,
  createSidewalkTexture,
  createSkidMarkTexture,
  createSkyDomeShaderMaterial,
  createStartGantryTexture,
  createStopSignTexture,
  createStorefrontTexture,
  createTerrainBumpTexture,
  createTerrainTexture,
  createTireSidewallTexture,
  createTireSmokeTexture,
  resolveCarWeatherSurfaceState,
  updateCarWeatherUniforms,
  type ArchitecturalFacadePalette,
  type BiomeSurfaceUniforms,
  type CarWeatherSurfaceUniforms,
  type RoadWetnessUniforms,
} from './materials';
import {
  BIOME_PROP_BOUNDS,
  buildCraggyCliffGeometry,
  buildCraggyCliffLodGeometry,
  buildDesertAgaveGeometry,
  buildIceCrystalClusterGeometry,
  buildNaturalBoulderGeometry,
  buildNaturalBoulderLodGeometry,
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
  createDistantSkylineLayout,
  getSkylineLayerLimit,
  getBuildingArchetypeForPlot,
  type DistantSkylineTowerPlacement,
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
  sampleRaceTrackCurvature,
  evaluateRaceTrackElevation,
  rebaseRaceCurveFrame,
  type RaceCurveFrame,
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
  applyRaceOpponentLongitudinalCorrection,
  buildRaceTelemetrySnapshot,
  computeRaceStartGantryDistanceM,
  createRaceState,
  stepRaceFlow,
  type RaceModeOptions,
  type RacePlayerInput,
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
  type PlayerBehaviorSnapshot,
  type PlayerStopSignTracker,
  type TrafficAgentState,
  type TrafficHornCadence,
  type TrafficReactionReason,
  type TrafficStepRulesConfig,
} from './trafficFlow';
import {
  buildAllTreeArchetypes,
  buildBushArchetypes,
  computeTreeWindSwayInto,
  getFoliageSeasonTint,
  getTreeSpeciesForBiome,
  type BushArchetype,
  type TreeArchetype,
  type TreeSpecies,
} from './trees';
import type {TrackMapSnapshot} from './trackMap';
import {
  computeSunShadowLightConfig,
  computeTexelSnappedShadowOffset,
} from './shadowLighting';
import {
  computeDistanceFadeScale,
  evaluateObjectLod,
  nextFastRandom,
} from './performanceLod';
import {
  clampCurvedLateralOffset,
  computeContinuousWingY,
  computeSlopeAlignedSideRotX,
  wrapCorridorRel,
} from './raceGeometry';

const RACE_RIBBON_MIN_REL_M = -36;
const RACE_RIBBON_STEP_M = 2;
const RACE_RIBBON_RINGS = 149; // -36m .. +260m inclusive in 2m steps
const RACE_LUT_REFRESH_DISTANCE_M = 8.0;
const MOBILE_RACE_RENDER_BUDGETS: Record<
  ResolvedGraphicsConfig['tier'],
  {
    shadowDistanceM: number;
    propLodDistanceM: number;
    trafficLodDistanceM: number;
    farCullDistanceM: number;
    maxShadowCastingCars: number;
    grassCount: number;
    flowerCount: number;
    weatherParticleRatio: number;
    tireVfxRatio: number;
  }
> = {
  low: {
    shadowDistanceM: 20,
    propLodDistanceM: 44,
    trafficLodDistanceM: 42,
    farCullDistanceM: 120,
    maxShadowCastingCars: 0,
    grassCount: 240,
    flowerCount: 60,
    weatherParticleRatio: 0.42,
    tireVfxRatio: 0.45,
  },
  medium: {
    shadowDistanceM: 22,
    propLodDistanceM: 56,
    trafficLodDistanceM: 50,
    farCullDistanceM: 155,
    maxShadowCastingCars: 1,
    grassCount: 420,
    flowerCount: 90,
    weatherParticleRatio: 0.65,
    tireVfxRatio: 0.62,
  },
  high: {
    shadowDistanceM: 26,
    propLodDistanceM: 62,
    trafficLodDistanceM: 58,
    farCullDistanceM: 175,
    maxShadowCastingCars: 2,
    grassCount: 560,
    flowerCount: 110,
    weatherParticleRatio: 0.72,
    tireVfxRatio: 0.72,
  },
  ultra: {
    shadowDistanceM: 30,
    propLodDistanceM: 70,
    trafficLodDistanceM: 66,
    farCullDistanceM: 195,
    maxShadowCastingCars: 2,
    grassCount: 680,
    flowerCount: 135,
    weatherParticleRatio: 0.82,
    tireVfxRatio: 0.78,
  },
};

const LOOP_LENGTH_M = TRAFFIC_LOOP_LENGTH_M;
const ROAD_HALF_WIDTH = 4.2;
const LANE_OFFSET = 2.1;
const NUM_RAIN_PARTICLES = 420;
const NUM_SNOW_PARTICLES = 480;
const NUM_CONFETTI_PARTICLES = 240;
const NUM_SPARK_PARTICLES = 48;
const NUM_TIRE_SMOKE_PUFFS = 72;
const NUM_SKIDMARK_SEGMENTS = 96;
const RIDGE_SEGMENTS = 128;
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
  lastVisible?: boolean;
  lastNearDetail?: boolean;
  lastCastShadow?: boolean;
  lastSecondaryCastShadow?: boolean;
  lastHeadlightVisible?: boolean;
  lastBrakeEmissive?: number;
  lastHeadEmissive?: number;
  lastLeftSigEmissive?: number;
  lastRightSigEmissive?: number;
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

export interface CollisionEventDetail {
  severity?: 'traffic' | 'scrape' | 'bump' | 'heavy';
  speedRetainFactor?: number;
  opponentName?: string;
}

export interface WorldCallbacks {
  onRedLightViolation: () => void;
  onStopSignViolation?: () => void;
  onTrafficHonk?: (event: TrafficHonkEvent) => void;
  onCollision: (detail?: CollisionEventDetail) => void;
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
  private raceModeId: RaceModeId = DEFAULT_RACE_MODE_ID;
  private raceDifficulty: RaceDifficulty = DEFAULT_RACE_DIFFICULTY;
  private raceSeriesRound = 1;
  private raceSeriesTotalRounds = 1;
  private raceSeriesPoints = 0;
  private playerCarId: CarId = DEFAULT_CAR_ID;
  private activeDriveMode: DriveModeId = getVehicleTechProfile(DEFAULT_CAR_ID).defaultDriveMode;
  private handlingPreset: HandlingPresetId = 'baseline';
  private speedSensitiveSteeringEnabled = true;
  private steeringSensitivity = 1.0;
  private tireGripMultiplier = 1.0;
  private driftStrength = 1.0;
  private vehicleDyn: VehicleDynamicsState = createInitialVehicleDynamicsState();
  private readonly vehicleStepParamsScratch: StepVehicleDynamicsParams = {
    car: CAR_PRESETS[DEFAULT_CAR_ID],
    carId: DEFAULT_CAR_ID,
    driveMode: getVehicleTechProfile(DEFAULT_CAR_ID).defaultDriveMode,
    handlingPreset: 'baseline',
    weatherId: 'clear',
    speedMs: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    carLateral: LANE_OFFSET,
    roadHalfWidth: ROAD_HALF_WIDTH,
    isRace: false,
    dt: 1 / 60,
  };
  private readonly barrierInteractionScratch: BarrierInteractionResult = {
    hitBarrier: false,
    wallSign: 0,
    carLateral: 0,
    carYaw: 0,
    speedScrubFactor: 1,
  };
  private readonly steerKinematicsScratch: RoadSteerKinematics = {
    maxSteerAngleRad: 0,
    steerAngleRad: 0,
    yawRateRadSec: 0,
    stabilityDampRate: 0,
  };
  private readonly treeSwayScratch = {rotX: 0, rotZ: 0};
  private readonly surfacePhysicsScratch: SurfacePhysicsProperties = {
    surfaceType: 'asphalt',
    gripMultiplier: 1,
    rollingResistanceMultiplier: 1,
    smokeIntensity: 1,
    rumbleStrength: 0,
  };
  private readonly surfaceModifiersScratch = {
    surfaceGripMultiplier: 1,
    rollingResistanceMultiplier: 1,
    driftSpeedScrubForceN: 0,
  };
  private readonly trafficPlayerScratch: PlayerBehaviorSnapshot = {
    s: 0,
    lateral: 0,
    speedMs: 0,
    brakeLight: false,
    turnSignal: 'none',
    honking: false,
  };
  private readonly trafficRulesScratch: TrafficStepRulesConfig = {
    scenarioId: 'tutorial',
    hasTrafficLights: false,
    hasStopSigns: false,
  };
  private readonly shadowOffsetScratch: [number, number, number] = [0, 0, 0];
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
  private readonly effectiveBackgroundScratch: {
    bg: BackgroundPreset;
    raceEnv: RaceEnvironmentSpec | null;
  } = {bg: BACKGROUND_PRESETS.alpine_day, raceEnv: null};
  private lastEffectiveBackgroundScenario: ScenarioId | null = null;
  private lastEffectiveBackgroundId: BackgroundId | null = null;
  private lastEffectiveRaceTrackId: RaceTrackId | null = null;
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
  private bundledVisualTextureLoader: THREE.TextureLoader | null = null;
  private readonly bundledVisualTextures = new Map<BundledVisualTextureId, THREE.Texture>();
  private readonly pendingBundledVisualTextureKeys = new Map<BundledVisualTextureId, string>();
  private bundledVisualTextureTier: ResolvedGraphicsConfig['tier'] | null = null;
  private bundledVisualTexturesEnabled = false;
  private activeTerrainVisualKind: HighDetailTerrainKind = 'grass';
  private activeMoundVisualKind: HighDetailTerrainKind = 'grass';
  private activeBeachVisualsEnabled = false;
  private beachSandFallbackTex?: THREE.CanvasTexture;
  private startGantryTex!: THREE.CanvasTexture;
  private checkeredTex!: THREE.CanvasTexture;
  private grassTex!: THREE.CanvasTexture;
  private mountainTex?: THREE.CanvasTexture;
  private beachSandTex?: THREE.CanvasTexture;
  private snowTex?: THREE.CanvasTexture;
  private desertTex?: THREE.CanvasTexture;
  private coastalTex?: THREE.CanvasTexture;
  private urbanTex?: THREE.CanvasTexture;
  private rockTex!: THREE.CanvasTexture;
  private rockBumpTex!: THREE.CanvasTexture;
  private terrainBumpTex!: THREE.CanvasTexture;
  private gravelShoulderTex!: THREE.CanvasTexture;
  private sidewalkTex!: THREE.CanvasTexture;
  private roofGravelTex!: THREE.CanvasTexture;
  private facadeDayTex?: THREE.CanvasTexture;
  private facadeNightTex?: THREE.CanvasTexture;
  private facadeTextureResolution: 512 | 1024 = 512;
  private facadeDayTextures: Partial<Record<BuildingFacadeKind, THREE.CanvasTexture>> = {};
  private facadeNightTextures: Partial<Record<BuildingFacadeKind, THREE.CanvasTexture>> = {};
  private storefrontDayTex?: THREE.CanvasTexture;
  private storefrontNightTex?: THREE.CanvasTexture;
  private oceanTex!: THREE.CanvasTexture;
  private gantryTex!: THREE.CanvasTexture;
  private contactShadowTex!: THREE.CanvasTexture;
  private licensePlateTex!: THREE.CanvasTexture;
  private headlightPoolTex!: THREE.CanvasTexture;
  private tireSmokeTex!: THREE.CanvasTexture;
  private skidMarkTex!: THREE.CanvasTexture;
  private roadBumpTex?: THREE.DataTexture;
  private roadNormalTex?: THREE.DataTexture;
  private roadRoughnessTex?: THREE.DataTexture;
  private roadAoTex?: THREE.DataTexture;
  private trafficShadowMat?: THREE.MeshBasicMaterial;
  private roadWetnessUniforms: RoadWetnessUniforms = createRoadWetnessUniforms();
  private biomeSurfaceUniforms: BiomeSurfaceUniforms = createBiomeSurfaceUniforms();
  private _roadSkyScratch = new THREE.Color();
  private stopSignTex!: THREE.CanvasTexture;
  private roadStopTextTex!: THREE.CanvasTexture;
  private carTireTex?: THREE.CanvasTexture;
  private carRotorTex?: THREE.CanvasTexture;
  private carCarbonTex?: THREE.CanvasTexture;
  private carPaintNormalTex?: THREE.DataTexture;
  private carWeatherUniforms: CarWeatherSurfaceUniforms = createCarWeatherUniforms();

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
  private lampGroundPoolMat!: THREE.MeshBasicMaterial;
  private raceBarrierAccentMat!: THREE.MeshStandardMaterial;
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
  private barkTextures: Partial<Record<TreeSpecies, THREE.CanvasTexture>> = {};
  private barkBumpTextures: Partial<Record<TreeSpecies, THREE.CanvasTexture>> = {};
  private foliageTextures: Partial<Record<TreeSpecies, THREE.CanvasTexture>> = {};
  private sakuraTex?: THREE.CanvasTexture;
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
  private cliffLodInstancedMesh!: THREE.InstancedMesh;
  private cliffPlacements: BiomePropPlacement[] = [];
  private boulderInstancedMesh!: THREE.InstancedMesh;
  private boulderLodInstancedMesh!: THREE.InstancedMesh;
  private boulderPlacements: BiomePropPlacement[] = [];
  private moundInstancedMesh!: THREE.InstancedMesh;
  private moundPlacements: BiomePropPlacement[] = [];
  private iceInstancedMesh!: THREE.InstancedMesh;
  private icePlacements: BiomePropPlacement[] = [];
  private agaveInstancedMesh!: THREE.InstancedMesh;
  private agavePlacements: BiomePropPlacement[] = [];

  // Road, terrain & horizon scenery
  private roadSegmentInstances!: THREE.InstancedMesh;
  private roadSegmentScaleX = 1;
  private bermGeoByMode!: Record<BiomeBermMode, {left: THREE.BufferGeometry; right: THREE.BufferGeometry}>;
  private outerWingGeoByMode!: Partial<
    Record<BiomeBermMode, {left: THREE.BufferGeometry; right: THREE.BufferGeometry}>
  >;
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
    leftOuterWing: THREE.Mesh;
    rightOuterWing: THREE.Mesh;
    leftSidewalk: THREE.Group;
    rightSidewalk: THREE.Group;
    leftUrbanWing: THREE.Mesh;
    rightUrbanWing: THREE.Mesh;
  }> = [];
  private raceRibbonGroup = new THREE.Group();
  private raceRoadRibbon!: THREE.Mesh;
  private raceLeftShoulderRibbon!: THREE.Mesh;
  private raceRightShoulderRibbon!: THREE.Mesh;
  private raceLeftBermRibbon!: THREE.Mesh;
  private raceRightBermRibbon!: THREE.Mesh;
  private raceLeftWingRibbon!: THREE.Mesh;
  private raceRightWingRibbon!: THREE.Mesh;
  private raceLakeRibbon!: THREE.Mesh;
  private lastRibbonUpdateS = Number.NaN;
  private lastRibbonWrappedS = Number.NaN;
  private lastWorldWrappedS = Number.NaN;
  private raceStartGantryS = 18;
  private lastRibbonTrackId: RaceTrackId | null = null;
  private lastRibbonModeId: RaceModeId | null = null;
  private lastRibbonBermLeft: BiomeBermMode | null = null;
  private lastRibbonBermRight: BiomeBermMode | null = null;
  private lastRibbonCoastal: boolean | null = null;
  private lastRibbonRightWing: boolean | null = null;
  private lastRibbonActiveRings = RACE_RIBBON_RINGS;
  private segmentLength = 20;
  private trafficCars: TrafficCar[] = [];
  private trafficSignals: TrafficSignal[] = [];
  private stopSigns: StopSignObj[] = [];
  private sceneryPlots: Array<{
    baseZ: number;
    side: -1 | 1;
    isCityBuilding: boolean;
    currentRel: number;
    hasBuilding: boolean;
    bldgKey: string;
    bldgWidthX: number;
  }> = [];
  private treePlacementsMeta: Array<{
    plotIdx: number;
    species: TreeSpecies;
    variant: number;
    index: number;
    side: -1 | 1;
    swayPhase: number;
    isDeep: boolean;
    isCityBuildingRow: boolean;
    isPrimary: boolean;
    baseVisible: boolean;
    ruralX: number;
    ruralY: number;
    ruralZ: number;
    ruralScale: number;
    baseYaw: number;
    effectiveY: number;
    effectiveScale: number;
  }> = [];
  private bushPlacementsMeta: Array<{
    plotIdx: number;
    variant: number;
    side: -1 | 1;
    isCityBuildingRow: boolean;
    baseVisible: boolean;
    ruralX: number;
    ruralY: number;
    ruralZ: number;
    urbanX: number;
    urbanY: number;
    urbanZ: number;
    hasUrbanPlanter: boolean;
    yaw: number;
    scale: number;
    effectiveX: number;
    effectiveY: number;
    effectiveZ: number;
  }> = [];
  private guardrailSteelInstanced!: THREE.InstancedMesh;
  private guardrailReflInstanced!: THREE.InstancedMesh;
  private raceBarrierAccentInstanced!: THREE.InstancedMesh;
  private lampPoleInstanced!: THREE.InstancedMesh;
  private lampBulbInstanced!: THREE.InstancedMesh;
  private lampGroundPoolInstanced!: THREE.InstancedMesh;
  private treePitRimInstanced!: THREE.InstancedMesh;
  private treePitSoilInstanced!: THREE.InstancedMesh;
  private shrubBoxRimInstanced!: THREE.InstancedMesh;
  private shrubBoxSoilInstanced!: THREE.InstancedMesh;
  private bushInstancedMeshes: THREE.InstancedMesh[] = [];
  private treeShadowInstancedMesh!: THREE.InstancedMesh;
  private treeInstancedPools = new Map<
    string,
    {
      barkNear: THREE.InstancedMesh;
      foliageNear: THREE.InstancedMesh;
      barkLod: THREE.InstancedMesh;
      foliageLod: THREE.InstancedMesh;
      nearCount: number;
      lodCount: number;
    }
  >();
  private bldgInstancedPools = new Map<
    string,
    {
      facadeMesh: THREE.InstancedMesh;
      storeMesh: THREE.InstancedMesh;
      trimMesh: THREE.InstancedMesh;
      roofMesh: THREE.InstancedMesh;
      count: number;
    }
  >();
  private showBuildingsActive = false;
  private showLampsActive = false;
  private isRaceModeActive = false;
  private treeSwayOffsets = new Float32Array(0);
  private plotVisibleScratch: boolean[] = [];
  private plotXScratch = new Float64Array(0);
  private plotYScratch = new Float64Array(0);
  private plotZScratch = new Float64Array(0);
  private plotYawScratch = new Float64Array(0);
  private plotCosScratch = new Float64Array(0);
  private plotSinScratch = new Float64Array(0);
  private bushPoolCounts = [0, 0];
  private highwayGantries: THREE.Group[] = [];
  private tutorialMarkersGroup = new THREE.Group();
  private raceGridGroup = new THREE.Group();
  private raceStartGantry = new THREE.Group();
  private raceCheckeredLine!: THREE.Mesh;
  private raceLightMats: THREE.MeshBasicMaterial[] = [];
  private raceLightCachedHex: number[] = [-1, -1, -1, -1, -1];
  private raceGateGroup = new THREE.Group();
  private raceGatePool: Array<{
    group: THREE.Group;
    bannerMat: THREE.MeshBasicMaterial;
    beaconMats: THREE.MeshBasicMaterial[];
    lastBannerHex?: number;
    lastB0Hex?: number;
    lastB1Hex?: number;
  }> = [];
  private lastSirenPhase: boolean | null = null;
  private exteriorCameraActive = false;
  private raceCars: Array<{
    group: THREE.Group;
    car: CarPreset;
    spec: TrafficCarSpec;
    bodyMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    caliperMat: THREE.MeshStandardMaterial;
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
    pursuerRedMat?: THREE.MeshBasicMaterial;
    pursuerBlueMat?: THREE.MeshBasicMaterial;
    lastNearDetail?: boolean;
    lastCastShadow?: boolean;
    lastSecondaryCastShadow?: boolean;
    lastHeadlightVisible?: boolean;
    lastBrakeEmissive?: number;
  }> = [];
  private racePursuerBarGeos: {base: THREE.BufferGeometry; pod: THREE.BufferGeometry} | null = null;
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
  private skylineInstancedMeshes: THREE.InstancedMesh[] = [];
  private skylineTierInstanceCounts = new Map<
    THREE.InstancedMesh,
    Record<ResolvedGraphicsConfig['tier'], number>
  >();
  private skylineTowerMats: THREE.MeshStandardMaterial[] = [];
  private oceanMesh!: THREE.Mesh;

  // Race trackside landmarks & victory celebration
  private raceLandmarkGroup = new THREE.Group();
  private raceLandmarks: Array<{
    group: THREE.Group;
    s: number;
    lat: number;
    baseYaw?: number;
    alignGrade?: boolean;
    alignBermGround?: boolean;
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

  private isMobileDevice = detectMobileOrTabletDevice();
  private softwareGl = false;
  private shadowsEnabled = true;
  private activeEnableBumpMaps = true;
  private lastBuildingLitState: boolean | null = null;
  private lastSkylineLitState: boolean | null = null;
  private shadowMapResolution = 0;
  private shadowMapSizeOverride: number | undefined = undefined;
  private activeGraphicsTier: ResolvedGraphicsConfig['tier'] = 'high';
  private activeReflectionScale = 1.0;
  private shadowDistanceM = 54;
  private propLodDistanceM = 95;
  private trafficLodDistanceM = 92;
  private farCullDistanceM = 260;
  private trafficUseClearcoat = true;
  private trafficShowHeadlightPools = false;
  private maxShadowCastingCars = 6;
  private tireVfxRatio = 1.0;
  private maxActiveSmokePuffs = NUM_TIRE_SMOKE_PUFFS;
  private maxActiveSkidMarks = NUM_SKIDMARK_SEGMENTS;
  private foliageMatrixDirty = true;
  private lastGrassUpdateS = Number.NaN;
  private sceneryMatricesDirty = true;
  private lastSceneryUpdateS = Number.NaN;
  private graphicsGrassCap = 1200;
  private graphicsFlowerCap = 260;
  private activeShadowFrustumW = 28;
  private activeShadowFrustumH = 30;
  private activeShadowBasePos: [number, number, number] = [0, 30, -22];
  private activeShadowBaseTarget: [number, number, number] = [0, 0, -22];
  private activeShadowSunDir: [number, number, number] = [0.42, 0.56, -0.71];
  private lastAnisotropyCap = 0;
  private envSwayThrottleFrames = 1;
  private frameCounter = 0;
  private fastRandState = 0x13579bdf;
  private activeTrafficScratch: TrafficCar[] = [];
  private activeAgentsScratch: TrafficAgentState[] = [];
  private stopZonesScratch: Array<{s: number}> = [];
  private aiAudioScratch: AiAudioVehicleSnapshot[] = [];
  private raceAiAudioSnapshotPool: AiAudioVehicleSnapshot[] = [];
  private raceAiAudioSnapshotAgentIds: number[] = [];
  private raceAiAudioIdKeys: string[] = [];
  private raceAiEngineCarIds: Array<CarId | undefined> = [];
  private raceAiEngineTypes: Array<ReturnType<typeof resolveCarEngineSoundType> | undefined> = [];
  private raceAiAcousticSpecs: Array<ReturnType<typeof getAcousticSpecForCar> | undefined> = [];
  private raceAiEngineInputs: Array<EstimateAiEngineInput | undefined> = [];
  private raceAiEngineStates: Array<AiVehicleEngineStateEstimate | undefined> = [];
  private aiPrevSpeeds = new Map<string, number>();
  private readonly racePlayerInputScratch: RacePlayerInput = {
    s: 0,
    lateral: 0,
    speedMs: 0,
  };
  private carShadowRelScratch = new Float32Array(24);
  private carShadowDistScratch = new Float32Array(24);
  private carShadowAllowedScratch = new Uint8Array(24);
  private trackMapSignalsScratch: TrackMapSnapshot['trafficSignals'] = [];
  private trackMapStopsScratch: number[] = [];
  private trackMapCarsScratch: TrackMapSnapshot['trafficCars'] = [];
  private trackMapSnapshotScratch: TrackMapSnapshot = {
    scenarioId: 'tutorial',
    loopLengthM: LOOP_LENGTH_M,
    playerS: 0,
    playerLateral: LANE_OFFSET,
    playerYaw: 0,
    trafficSignals: [],
    stopSignSList: [],
    trafficCars: [],
  };
  private lastPlayerSpeedMs = 0;
  private tireVfxWasActive = false;
  private trackMapCheckpointsScratch: NonNullable<TrackMapSnapshot['checkpointMarkers']> = [];
  private raceLutBaseS = Number.NaN;
  private raceLutTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private raceLutStraight = false;
  private readonly RACE_LUT_MIN_S = -96;
  private readonly RACE_LUT_MAX_S = 400;
  private readonly RACE_LUT_STEP = 2;
  private readonly raceLutX = new Float32Array(249);
  private readonly raceLutZ = new Float32Array(249);
  private readonly raceLutYaw = new Float32Array(249);
  private readonly raceLutCurvature = new Float32Array(248);
  private readonly _raceFrameTmp: RaceCurveFrame = {x: 0, z: 0, yaw: 0};
  private readonly _raceFrameOriginTmp: RaceCurveFrame = {x: 0, z: 0, yaw: 0};
  private readonly _raceFrameTargetTmp: RaceCurveFrame = {x: 0, z: 0, yaw: 0};
  private lastRaceRibbonNormalsFrame = -100;
  private lastGraphicsConfig: ResolvedGraphicsConfig | null = null;
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableInstancedMeshes: THREE.InstancedMesh[] = [];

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
    this.buildRaceTrackRibbons();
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

  isRaceCountdownActive(): boolean {
    return this.scenarioId === 'race' && !this.raceState.raceStarted;
  }

  getRaceLapNumber(): number {
    if (this.scenarioId !== 'race') return 1;
    return Math.max(1, Math.min(this.raceState.totalLaps, this.raceState.playerLap));
  }

  isRaceFinished(): boolean {
    return this.scenarioId === 'race' && this.raceState.raceFinished;
  }

  getRaceLightsLit(): number {
    return this.scenarioId === 'race' ? this.raceState.lightsLit : 0;
  }

  hasRaceStarted(): boolean {
    return this.scenarioId !== 'race' || this.raceState.raceStarted;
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
        if (agent.eliminated) continue;
        const relS = signedWrappedDelta(agent.s, wrappedS, loopLen);
        const relLateralM = agent.laneX - this.carLateral;
        const dist = Math.hypot(relS, relLateralM);
        if (dist > maxDistanceM) continue;

        const agentSlot = agent.id;
        let id = this.raceAiAudioIdKeys[agentSlot];
        if (!id) {
          id = `race_${agentSlot}`;
          this.raceAiAudioIdKeys[agentSlot] = id;
        }
        const prevSpd = this.aiPrevSpeeds.get(id) ?? agent.currentSpeedMs;
        const accelerating =
          inCountdown ||
          (!agent.braking && agent.currentSpeedMs > prevSpd + 0.015);
        this.aiPrevSpeeds.set(id, agent.currentSpeedMs);

        const car = agent.car;
        if (this.raceAiEngineCarIds[agentSlot] !== car.id) {
          this.raceAiEngineCarIds[agentSlot] = car.id;
          this.raceAiEngineTypes[agentSlot] = resolveCarEngineSoundType(car);
          this.raceAiAcousticSpecs[agentSlot] = getAcousticSpecForCar(car);
          this.raceAiEngineInputs[agentSlot] = {
            speedMs: 0,
            accelerating: false,
            braking: false,
            idleRpm: car.idleRpm,
            redlineRpm: car.redlineRpm,
            maxRpm: car.maxRpm,
            engineType: this.raceAiEngineTypes[agentSlot]!,
            car,
          };
        }
        const engineType = this.raceAiEngineTypes[agentSlot]!;
        const spec = this.raceAiAcousticSpecs[agentSlot]!;
        const estimateInput = this.raceAiEngineInputs[agentSlot]!;
        estimateInput.speedMs = agent.currentSpeedMs;
        estimateInput.accelerating = accelerating;
        estimateInput.braking = agent.braking;
        const estimateState =
          this.raceAiEngineStates[agentSlot] ??
          (this.raceAiEngineStates[agentSlot] = {rpm: car.idleRpm, throttle: 0});
        estimateAiVehicleEngineStateInto(estimateInput, estimateState);

        const rpm =
          inCountdown && engineType !== 'electric'
            ? Math.min(car.redlineRpm * 0.72, car.idleRpm + 1350 + (i % 3) * 280)
            : estimateState.rpm;
        const throttle = inCountdown ? 0.36 : estimateState.throttle;
        const radialSpeedMs =
          dist > 0.5
            ? ((agent.currentSpeedMs - this.lastPlayerSpeedMs) * relS) / dist
            : 0;

        const snapshotIndex = out.length;
        let snapshot = this.raceAiAudioSnapshotPool[snapshotIndex];
        if (
          !snapshot ||
          this.raceAiAudioSnapshotAgentIds[snapshotIndex] !== agent.id
        ) {
          snapshot = {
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
          };
          this.raceAiAudioSnapshotPool[snapshotIndex] = snapshot;
          this.raceAiAudioSnapshotAgentIds[snapshotIndex] = agent.id;
        } else {
          snapshot.engineType = engineType;
          snapshot.engineLabel = car.engineLabel;
          snapshot.cylinders = spec.cylinders;
          snapshot.isTurbocharged = spec.isTurbocharged;
          snapshot.isHybrid = spec.hybridWhineBase > 0;
          snapshot.powerHp = car.powerHp;
          snapshot.peakTorqueNm = car.peakTorqueNm;
          snapshot.idleRpm = car.idleRpm;
          snapshot.redlineRpm = car.redlineRpm;
          snapshot.maxRpm = car.maxRpm;
          snapshot.rpm = rpm;
          snapshot.throttle = throttle;
          snapshot.speedMs = agent.currentSpeedMs;
          snapshot.relS = relS;
          snapshot.relLateralM = relLateralM;
          snapshot.distanceM = dist;
          snapshot.radialSpeedMs = radialSpeedMs;
          snapshot.engineRunning = true;
        }
        out.push(snapshot);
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

  private isStraightRaceMode(): boolean {
    return this.scenarioId === 'race' && this.raceModeId === 'drag';
  }

  setRaceConfig(
    trackId: RaceTrackId,
    opponentClass: RaceOpponentClass,
    playerCarId: CarId = this.playerCarId,
    totalLapsOverride?: number,
    modeOptions?: RaceModeOptions,
    applyNow = true
  ): void {
    this.raceTrackId = trackId;
    this.raceOpponentClass = opponentClass;
    this.playerCarId = playerCarId;
    if (totalLapsOverride !== undefined) {
      this.raceLapsOverride = totalLapsOverride;
    }
    if (modeOptions) {
      if (modeOptions.modeId !== undefined) this.raceModeId = modeOptions.modeId;
      if (modeOptions.difficulty !== undefined) this.raceDifficulty = modeOptions.difficulty;
      this.raceSeriesRound = modeOptions.seriesRound ?? 1;
      this.raceSeriesTotalRounds = modeOptions.seriesTotalRounds ?? 1;
      this.raceSeriesPoints = modeOptions.seriesPoints ?? 0;
    }
    this.lastRibbonUpdateS = Number.NaN;
    this.lastRibbonWrappedS = Number.NaN;
    if (applyNow && this.scenarioId === 'race') {
      this.applyScenario('race');
    }
  }

  getActiveBackgroundId(): BackgroundId {
    return this.getEffectiveBackgroundPreset().bg.id;
  }

  getTrackMapSnapshot(): TrackMapSnapshot {
    const scenarioRules = SCENARIO_PRESETS[this.scenarioId];
    const snap = this.trackMapSnapshotScratch;
    const carsOut = this.trackMapCarsScratch;
    const signalsOut = this.trackMapSignalsScratch;
    const stopsOut = this.trackMapStopsScratch;

    if (this.scenarioId === 'race') {
      const wrappedS = wrapLoopS(this.carS, this.raceState.loopLengthM);
      snap.scenarioId = 'race';
      snap.raceTrackId = this.raceTrackId;
      snap.raceModeId = this.raceState.modeId;
      snap.loopLengthM = this.raceState.loopLengthM;
      snap.playerS = wrappedS;
      snap.playerLateral = this.carLateral;
      snap.playerYaw = this.carYaw;
      signalsOut.length = 0;
      stopsOut.length = 0;

      const gates = this.raceState.gates;
      const cpOut = this.trackMapCheckpointsScratch;
      cpOut.length = gates.length;
      for (let gi = 0; gi < gates.length; gi++) {
        const g = gates[gi];
        let cSlot = cpOut[gi];
        if (!cSlot) {
          cSlot = {s: g.wrappedS, kind: g.kind, cleared: g.cleared};
          cpOut[gi] = cSlot;
        } else {
          cSlot.s = g.wrappedS;
          cSlot.kind = g.kind;
          cSlot.cleared = g.cleared;
        }
      }
      snap.checkpointMarkers = cpOut;

      const opps = this.raceState.opponents;
      carsOut.length = opps.length;
      for (let i = 0; i < opps.length; i++) {
        const ai = opps[i];
        let slot = carsOut[i];
        if (!slot) {
          slot = {
            s: ai.s,
            laneX: ai.laneX,
            direction: 1,
            category: ai.car.category,
            role: ai.role,
            eliminated: ai.eliminated,
          };
          carsOut[i] = slot;
        } else {
          slot.s = ai.s;
          slot.laneX = ai.laneX;
          slot.direction = 1;
          slot.category = ai.car.category;
          slot.role = ai.role;
          slot.eliminated = ai.eliminated;
        }
      }
      snap.trafficSignals = signalsOut;
      snap.stopSignSList = stopsOut;
      snap.trafficCars = carsOut;
      return snap;
    }

    const wrappedS = wrapLoopS(this.carS, LOOP_LENGTH_M);
    const activeCarCount =
      !this.showroomMode && scenarioRules.hasTraffic
        ? Math.min(this.trafficVehicleCount, this.trafficCars.length)
        : 0;

    snap.scenarioId = this.scenarioId;
    snap.raceTrackId = undefined;
    snap.raceModeId = undefined;
    snap.checkpointMarkers = undefined;
    snap.loopLengthM = LOOP_LENGTH_M;
    snap.playerS = wrappedS;
    snap.playerLateral = this.carLateral;
    snap.playerYaw = this.carYaw;

    if (scenarioRules.hasTrafficLights) {
      signalsOut.length = this.trafficSignals.length;
      for (let i = 0; i < this.trafficSignals.length; i++) {
        const sig = this.trafficSignals[i];
        let slot = signalsOut[i];
        if (!slot) {
          slot = {s: sig.s, state: sig.state};
          signalsOut[i] = slot;
        } else {
          slot.s = sig.s;
          slot.state = sig.state;
        }
      }
    } else {
      signalsOut.length = 0;
    }

    if (scenarioRules.hasStopSigns) {
      stopsOut.length = this.stopSigns.length;
      for (let i = 0; i < this.stopSigns.length; i++) {
        stopsOut[i] = this.stopSigns[i].tracker.s;
      }
    } else {
      stopsOut.length = 0;
    }

    carsOut.length = activeCarCount;
    for (let i = 0; i < activeCarCount; i++) {
      const c = this.trafficCars[i];
      let slot = carsOut[i];
      if (!slot) {
        slot = {s: c.agent.s, laneX: c.agent.laneX, direction: c.agent.direction};
        carsOut[i] = slot;
      } else {
        slot.s = c.agent.s;
        slot.laneX = c.agent.laneX;
        slot.direction = c.agent.direction;
        slot.category = undefined;
      }
    }

    snap.trafficSignals = signalsOut;
    snap.stopSignSList = stopsOut;
    snap.trafficCars = carsOut;
    return snap;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackInstanced<T extends THREE.InstancedMesh>(m: T): T {
    this.disposableInstancedMeshes.push(m);
    return m;
  }

  private getActiveAnisotropy(): number {
    return this.lastAnisotropyCap > 0 ? this.lastAnisotropyCap : this.raceKerbAnisotropy;
  }


  private isBundledVisualTextureDesired(id: BundledVisualTextureId): boolean {
    const terrainIds = [this.activeTerrainVisualKind, this.activeMoundVisualKind];
    for (const kind of terrainIds) {
      if (id === `terrain-${kind}` || id === `terrain-${kind}-normal` || id === `terrain-${kind}-roughness`) return true;
    }
    if (this.activeBeachVisualsEnabled && (id === 'terrain-beach_sand' || id === 'terrain-beach_sand-normal' || id === 'terrain-beach_sand-roughness')) return true;
    return id.startsWith('surface-asphalt-') || id.startsWith('surface-rock-');
  }

  private applyBundledVisualTextureMaterials(): void {
    if (this.terrainMat) {
      const terrainTexture = this.bundledVisualTexturesEnabled
        ? this.bundledVisualTextures.get(`terrain-${this.activeTerrainVisualKind}`)
        : undefined;
      const nextTerrain = terrainTexture ?? this.ensureTerrainTexture(this.activeTerrainVisualKind);
      const terrainNormal = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get(`terrain-${this.activeTerrainVisualKind}-normal`) : undefined;
      const terrainRoughness = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get(`terrain-${this.activeTerrainVisualKind}-roughness`) : undefined;
      const changed = this.terrainMat.map !== nextTerrain || this.terrainMat.normalMap !== (terrainNormal ?? null) || this.terrainMat.roughnessMap !== (terrainRoughness ?? null);
      this.terrainMat.map = nextTerrain;
      this.terrainMat.normalMap = terrainNormal ?? null;
      this.terrainMat.roughnessMap = terrainRoughness ?? null;
      if (terrainNormal) this.terrainMat.normalScale.set(0.48, 0.48);
      if (changed) this.terrainMat.needsUpdate = true;
    }

    if (this.moundMat) {
      const moundTexture = this.bundledVisualTexturesEnabled
        ? this.bundledVisualTextures.get(`terrain-${this.activeMoundVisualKind}`)
        : undefined;
      const nextMound = moundTexture ?? this.ensureTerrainTexture(this.activeMoundVisualKind);
      const moundNormal = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get(`terrain-${this.activeMoundVisualKind}-normal`) : undefined;
      const moundRoughness = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get(`terrain-${this.activeMoundVisualKind}-roughness`) : undefined;
      const changed = this.moundMat.map !== nextMound || this.moundMat.normalMap !== (moundNormal ?? null) || this.moundMat.roughnessMap !== (moundRoughness ?? null);
      this.moundMat.map = nextMound;
      this.moundMat.normalMap = moundNormal ?? null;
      this.moundMat.roughnessMap = moundRoughness ?? null;
      if (moundNormal) this.moundMat.normalScale.set(0.42, 0.42);
      if (changed) this.moundMat.needsUpdate = true;
    }

    if (this.beachSandMat) {
      if (this.activeBeachVisualsEnabled) {
        this.beachSandFallbackTex ??= this.ensureTerrainTexture('beach_sand');
      }
      const beachTexture =
        this.bundledVisualTexturesEnabled && this.activeBeachVisualsEnabled
          ? this.bundledVisualTextures.get('terrain-beach_sand')
          : undefined;
      const nextBeach = beachTexture ?? this.beachSandFallbackTex ?? this.grassTex;
      const beachNormal = this.bundledVisualTexturesEnabled && this.activeBeachVisualsEnabled ? this.bundledVisualTextures.get('terrain-beach_sand-normal') : undefined;
      const beachRoughness = this.bundledVisualTexturesEnabled && this.activeBeachVisualsEnabled ? this.bundledVisualTextures.get('terrain-beach_sand-roughness') : undefined;
      const changed = this.beachSandMat.map !== nextBeach || this.beachSandMat.normalMap !== (beachNormal ?? null) || this.beachSandMat.roughnessMap !== (beachRoughness ?? null);
      this.beachSandMat.map = nextBeach;
      this.beachSandMat.normalMap = beachNormal ?? null;
      this.beachSandMat.roughnessMap = beachRoughness ?? null;
      if (beachNormal) this.beachSandMat.normalScale.set(0.36, 0.36);
      if (changed) this.beachSandMat.needsUpdate = true;
    }

    const asphaltHeight = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-asphalt-height') : undefined;
    const asphaltAlbedo = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-asphalt-albedo') : undefined;
    const asphaltNormal = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-asphalt-normal') : undefined;
    const asphaltRoughness = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-asphalt-roughness') : undefined;
    if (this.roadMat) {
      const nextRoadBump = this.activeEnableBumpMaps ? asphaltHeight ?? this.roadBumpTex ?? null : null;
      const nextRoadMap = asphaltAlbedo ?? this.roadTex2Lane;
      const nextRoadNormal = asphaltNormal ?? this.roadNormalTex ?? null;
      const nextRoadRoughness = asphaltRoughness ?? this.roadRoughnessTex ?? null;
      const changed = this.roadMat.map !== nextRoadMap || this.roadMat.bumpMap !== nextRoadBump || this.roadMat.normalMap !== nextRoadNormal || this.roadMat.roughnessMap !== nextRoadRoughness;
      this.roadMat.map = nextRoadMap;
      this.roadMat.bumpMap = nextRoadBump;
      this.roadMat.normalMap = nextRoadNormal;
      this.roadMat.roughnessMap = nextRoadRoughness;
      if (asphaltNormal) this.roadMat.normalScale.set(0.28, 0.28);
      this.roadMat.bumpScale = this.activeEnableBumpMaps ? (asphaltHeight ? 0.032 : 0.045) : 0;
      if (changed) this.roadMat.needsUpdate = true;
    }

    const rockAlbedo = this.bundledVisualTexturesEnabled
      ? this.bundledVisualTextures.get('surface-rock-albedo')
      : undefined;
    const rockHeight = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-rock-height') : undefined;
    const rockNormal = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-rock-normal') : undefined;
    const rockRoughness = this.bundledVisualTexturesEnabled ? this.bundledVisualTextures.get('surface-rock-roughness') : undefined;
    for (const mat of [this.cliffMat, this.boulderMat]) {
      if (!mat) continue;
      const nextMap = rockAlbedo ?? this.rockTex;
      const nextBump = this.activeEnableBumpMaps
        ? rockHeight ?? this.rockBumpTex
        : null;
      const mapChanged = mat.map !== nextMap;
      const bumpChanged = mat.bumpMap !== nextBump;
      const pbrChanged = mat.normalMap !== (rockNormal ?? null) || mat.roughnessMap !== (rockRoughness ?? null);
      mat.map = nextMap;
      mat.bumpMap = nextBump;
      mat.normalMap = rockNormal ?? null;
      mat.roughnessMap = rockRoughness ?? null;
      if (rockNormal) mat.normalScale.set(0.62, 0.62);
      if (rockHeight) {
        mat.bumpScale = mat === this.cliffMat ? 0.13 : 0.11;
      } else {
        mat.bumpScale = this.activeEnableBumpMaps
          ? mat === this.cliffMat ? 0.26 : 0.2
          : 0;
      }
      if (mapChanged || bumpChanged || pbrChanged) mat.needsUpdate = true;
    }
  }

  private loadBundledVisualTexture(id: BundledVisualTextureId): void {
    if (
      !this.bundledVisualTexturesEnabled ||
      !this.isBundledVisualTextureDesired(id) ||
      this.bundledVisualTextures.has(id) ||
      this.pendingBundledVisualTextureKeys.has(id) ||
      typeof document === 'undefined' ||
      typeof document.createElementNS !== 'function'
    ) {
      return;
    }

    const texturePath = getBundledVisualTexturePath(id, this.activeGraphicsTier);
    try {
      this.bundledVisualTextureLoader ??= new THREE.TextureLoader();
      this.pendingBundledVisualTextureKeys.set(id, texturePath);
      this.bundledVisualTextureLoader.load(
        texturePath,
        (texture) => {
          if (this.pendingBundledVisualTextureKeys.get(id) === texturePath) {
            this.pendingBundledVisualTextureKeys.delete(id);
          }
          if (
            !this.bundledVisualTexturesEnabled ||
            !this.isBundledVisualTextureDesired(id) ||
            texturePath !== getBundledVisualTexturePath(id, this.activeGraphicsTier)
          ) {
            texture.dispose();
            return;
          }

          const isDataTexture = id.endsWith('-height') || id.endsWith('-normal') || id.endsWith('-roughness');
          texture.colorSpace = isDataTexture ? THREE.NoColorSpace : THREE.SRGBColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          texture.generateMipmaps = true;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.anisotropy = Math.max(1, Math.min(8, this.getActiveAnisotropy()));
          texture.needsUpdate = true;

          const previous = this.bundledVisualTextures.get(id);
          previous?.dispose();
          this.bundledVisualTextures.set(id, texture);
          this.applyBundledVisualTextureMaterials();
        },
        undefined,
        () => {
          if (this.pendingBundledVisualTextureKeys.get(id) === texturePath) {
            this.pendingBundledVisualTextureKeys.delete(id);
          }
          // The existing procedural map remains active when a bundled asset fails to load.
        }
      );
    } catch {
      if (this.pendingBundledVisualTextureKeys.get(id) === texturePath) {
        this.pendingBundledVisualTextureKeys.delete(id);
      }
      // Keep the existing procedural map if WebGL/DOM texture loading is unavailable.
    }
  }

  private refreshBundledVisualTextures(): void {
    const enabled =
      this.lastGraphicsConfig !== null &&
      shouldUseBundledVisualTextures(this.activeGraphicsTier, this.softwareGl);
    if (!enabled) {
      this.bundledVisualTexturesEnabled = false;
      this.bundledVisualTextureTier = null;
      for (const texture of this.bundledVisualTextures.values()) texture.dispose();
      this.bundledVisualTextures.clear();
      this.pendingBundledVisualTextureKeys.clear();
      this.applyBundledVisualTextureMaterials();
      return;
    }

    this.bundledVisualTexturesEnabled = true;

    // A High <-> Ultra switch changes selected asset paths. Dispose the previous
    // tier's maps, clear pending keys, and let stale callbacks self-discard.
    if (this.bundledVisualTextureTier !== this.activeGraphicsTier) {
      for (const texture of this.bundledVisualTextures.values()) texture.dispose();
      this.bundledVisualTextures.clear();
      this.pendingBundledVisualTextureKeys.clear();
      this.bundledVisualTextureTier = this.activeGraphicsTier;
    }

    for (const [id, texture] of this.bundledVisualTextures) {
      if (!this.isBundledVisualTextureDesired(id)) {
        texture.dispose();
        this.bundledVisualTextures.delete(id);
      }
    }

    for (const kind of new Set([this.activeTerrainVisualKind, this.activeMoundVisualKind])) {
      this.loadBundledVisualTexture(`terrain-${kind}`);
      this.loadBundledVisualTexture(`terrain-${kind}-normal`);
      this.loadBundledVisualTexture(`terrain-${kind}-roughness`);
    }
    if (this.activeBeachVisualsEnabled) {
      this.loadBundledVisualTexture('terrain-beach_sand');
      this.loadBundledVisualTexture('terrain-beach_sand-normal');
      this.loadBundledVisualTexture('terrain-beach_sand-roughness');
    }
    for (const id of ['surface-asphalt-albedo', 'surface-asphalt-height', 'surface-asphalt-normal', 'surface-asphalt-roughness', 'surface-rock-albedo', 'surface-rock-height', 'surface-rock-normal', 'surface-rock-roughness'] as const) {
      this.loadBundledVisualTexture(id);
    }
    this.applyBundledVisualTextureMaterials();
  }

  private ensureTerrainTexture(
    kind: 'grass' | 'mountain' | 'beach_sand' | 'snow' | 'desert' | 'coastal' | 'urban'
  ): THREE.CanvasTexture {
    const aniso = this.getActiveAnisotropy();
    switch (kind) {
      case 'mountain':
        return (this.mountainTex ??= createTerrainTexture('mountain', aniso));
      case 'beach_sand':
        return (this.beachSandTex ??= createTerrainTexture('beach_sand', aniso));
      case 'snow':
        return (this.snowTex ??= createTerrainTexture('snow', aniso));
      case 'desert':
        return (this.desertTex ??= createTerrainTexture('desert', aniso));
      case 'coastal':
        return (this.coastalTex ??= createTerrainTexture('coastal', aniso));
      case 'urban':
        return (this.urbanTex ??= createTerrainTexture('urban', aniso));
      case 'grass':
      default:
        return this.grassTex;
    }
  }


  private syncArchitecturalFacadeTextureResolution(): boolean {
    const nextResolution = getUrbanFacadeTextureResolution(
      this.activeGraphicsTier,
      this.softwareGl
    );
    if (nextResolution === this.facadeTextureResolution) return false;

    // Release the previous resolution before rebuilding the active urban palette.
    this.facadeDayTex?.dispose();
    this.facadeNightTex?.dispose();
    this.storefrontDayTex?.dispose();
    this.storefrontNightTex?.dispose();
    for (const palette of [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ] as BuildingFacadeKind[]) {
      this.facadeDayTextures[palette]?.dispose();
      this.facadeNightTextures[palette]?.dispose();
    }
    this.facadeDayTex = undefined;
    this.facadeNightTex = undefined;
    this.storefrontDayTex = undefined;
    this.storefrontNightTex = undefined;
    this.facadeDayTextures = {};
    this.facadeNightTextures = {};
    this.facadeTextureResolution = nextResolution;
    return true;
  }

  private syncSkylineInstanceCounts(tier: ResolvedGraphicsConfig['tier']): void {
    const effectiveTier = this.softwareGl ? 'low' : tier;
    for (const [mesh, counts] of this.skylineTierInstanceCounts) {
      mesh.count = counts[effectiveTier];
    }
  }

  private ensureSkylineFacadeTextures(litNight: boolean): THREE.CanvasTexture {
    this.syncArchitecturalFacadeTextureResolution();
    const aniso = this.getActiveAnisotropy();
    if (litNight) {
      return (this.facadeNightTex ??= createBuildingFacadeTexture(
        true,
        aniso,
        this.facadeTextureResolution
      ));
    }
    return (this.facadeDayTex ??= createBuildingFacadeTexture(
      false,
      aniso,
      this.facadeTextureResolution
    ));
  }

  private ensureUrbanFacadeTextures(litNight: boolean): void {
    this.syncArchitecturalFacadeTextureResolution();
    const aniso = this.getActiveAnisotropy();
    const palettes: BuildingFacadeKind[] = [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ];
    for (const pal of palettes) {
      const dayTex = (this.facadeDayTextures[pal] ??= createArchitecturalFacadeTexture(
        pal as ArchitecturalFacadePalette,
        false,
        aniso,
        this.facadeTextureResolution
      ));
      const nightTex = (this.facadeNightTextures[pal] ??= createArchitecturalFacadeTexture(
        pal as ArchitecturalFacadePalette,
        true,
        aniso,
        this.facadeTextureResolution
      ));
      const mat = this.bldgFacadeMats[pal];
      const nextMap = litNight ? nightTex : dayTex;
      if (mat.map !== nextMap || mat.emissiveMap !== nightTex) {
        mat.map = nextMap;
        mat.emissiveMap = nightTex;
        mat.needsUpdate = true;
      }
    }
    const sfDay = (this.storefrontDayTex ??= createStorefrontTexture(false, aniso, this.facadeTextureResolution));
    const sfNight = (this.storefrontNightTex ??= createStorefrontTexture(true, aniso, this.facadeTextureResolution));
    const nextSfMap = litNight ? sfNight : sfDay;
    if (this.bldgStorefrontMat.map !== nextSfMap || this.bldgStorefrontMat.emissiveMap !== sfNight) {
      this.bldgStorefrontMat.map = nextSfMap;
      this.bldgStorefrontMat.emissiveMap = sfNight;
      this.bldgStorefrontMat.needsUpdate = true;
    }
  }

  private ensureTreeSpeciesTextures(sp: TreeSpecies, needSakura = false): void {
    const aniso = this.getActiveAnisotropy();
    let barkMatChanged = false;
    const barkTex = (this.barkTextures[sp] ??= createBarkTexture(sp, aniso));
    const barkMat = this.barkMaterials[sp];
    if (barkMat && barkMat.map !== barkTex) {
      barkMat.map = barkTex;
      barkMatChanged = true;
    }
    if (this.activeEnableBumpMaps) {
      const bumpTex = (this.barkBumpTextures[sp] ??= createBarkBumpTexture(sp, aniso));
      if (barkMat && barkMat.bumpMap !== bumpTex) {
        barkMat.bumpMap = bumpTex;
        barkMat.bumpScale = 0.08;
        barkMatChanged = true;
      }
    }
    if (barkMatChanged && barkMat) {
      barkMat.needsUpdate = true;
    }

    const foliageTex = (this.foliageTextures[sp] ??= createFoliageTexture(sp, aniso));
    const foliageMat = this.foliageMaterials[sp];
    if (sp === 'broadleaf' && needSakura) {
      const sakTex = (this.sakuraTex ??= createFoliageTexture('sakura', aniso));
      if (foliageMat && foliageMat.map !== sakTex) {
        foliageMat.map = sakTex;
        foliageMat.needsUpdate = true;
      }
    } else if (foliageMat && foliageMat.map !== foliageTex) {
      foliageMat.map = foliageTex;
      foliageMat.needsUpdate = true;
    }
  }

  private initTexturesAndMaterials(maxAnisotropy: number): void {
    this.raceKerbAnisotropy = maxAnisotropy;
    this.roadTex2Lane = createRoadTexture(2, maxAnisotropy);
    this.roadTex3Lane = createRoadTexture(3, maxAnisotropy);
    this.roadTexRace = createRaceRoadTexture(maxAnisotropy);
    this.raceKerbTextures.set('#dc2626:#f8fafc', this.roadTexRace);
    this.startGantryTex = createStartGantryTexture(maxAnisotropy);
    this.checkeredTex = createCheckeredLineTexture();
    // Eagerly initialize base grass texture; all other biome/urban/species canvases load lazily on demand.
    this.grassTex = createTerrainTexture('grass', maxAnisotropy);
    this.rockTex = createRockTexture(maxAnisotropy);
    this.rockBumpTex = createRockBumpTexture(maxAnisotropy);
    this.terrainBumpTex = createTerrainBumpTexture(maxAnisotropy);
    this.gravelShoulderTex = createGravelShoulderTexture(maxAnisotropy);
    this.sidewalkTex = createSidewalkTexture(maxAnisotropy);
    this.roofGravelTex = createRoofGravelTexture(maxAnisotropy);

    const facadePalettes: BuildingFacadeKind[] = [
      'curtain_wall',
      'warm_brick',
      'limestone',
      'charcoal_modern',
    ];
    this.bldgFacadeMats = {} as Record<BuildingFacadeKind, THREE.MeshStandardMaterial>;
    for (const pal of facadePalettes) {
      this.bldgFacadeMats[pal] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: null,
          emissive: new THREE.Color(pal === 'curtain_wall' ? 0xcbd5e1 : 0xffd28a),
          emissiveMap: null,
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
    this.tireSmokeTex = createTireSmokeTexture();
    this.skidMarkTex = createSkidMarkTexture();
    const asphaltMaps = createAsphaltSurfaceMaps(maxAnisotropy);
    this.roadBumpTex = asphaltMaps.bumpMap;
    this.roadNormalTex = asphaltMaps.normalMap;
    this.roadRoughnessTex = asphaltMaps.roughnessMap;
    this.roadAoTex = asphaltMaps.aoMap;
    this.stopSignTex = createStopSignTexture();
    this.roadStopTextTex = createRoadStopTextTexture();
    this.carTireTex = createTireSidewallTexture();
    this.carRotorTex = createBrakeRotorTexture();
    this.carCarbonTex = createCarbonWeaveTexture(6);
    this.carPaintNormalTex = createCarPaintOrangePeelNormalMap(4);

    this.roadMat = this.trackMat(
      applyWetRoadReflectionShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.roadTex2Lane,
          roughnessMap: this.roadRoughnessTex,
          normalMap: this.roadNormalTex,
          normalScale: new THREE.Vector2(0.75, 0.75),
          aoMap: this.roadAoTex,
          aoMapIntensity: 0.78,
          bumpMap: this.activeEnableBumpMaps ? this.roadBumpTex : null,
          bumpScale: this.activeEnableBumpMaps ? 0.045 : 0,
          roughness: 0.84,
          metalness: 0.06,
        }),
        this.roadWetnessUniforms
      )
    );
    const attachBiomeSurf = (
      mat: THREE.MeshStandardMaterial,
      role: 'terrain' | 'shoulder' | 'rock' | 'sidewalk'
    ): THREE.MeshStandardMaterial =>
      this.softwareGl ? mat : applyBiomeSurfaceShader(mat, role, this.biomeSurfaceUniforms);

    this.terrainMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.grassTex,
          bumpMap: this.terrainBumpTex,
          bumpScale: 0.14,
          roughness: 0.92,
          metalness: 0.0,
        }),
        'terrain'
      )
    );
    this.shoulderMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.gravelShoulderTex,
          roughness: 0.94,
          metalness: 0.02,
        }),
        'shoulder'
      )
    );
    this.beachSandMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.grassTex,
          bumpMap: this.terrainBumpTex,
          bumpScale: 0.09,
          roughness: 0.95,
          metalness: 0.0,
        }),
        'terrain'
      )
    );
    this.sidewalkMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.sidewalkTex,
          roughness: 0.84,
          metalness: 0.04,
        }),
        'sidewalk'
      )
    );
    this.curbMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0x7a828c,
          roughness: 0.86,
          metalness: 0.05,
        }),
        'sidewalk'
      )
    );
    this.bldgStorefrontMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: null,
        emissive: new THREE.Color(0xfde68a),
        emissiveMap: null,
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
    this.lampGroundPoolMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd28a,
        map: this.headlightPoolTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.raceBarrierAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.62,
        metalness: 0.08,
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
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.rockTex,
          bumpMap: this.rockBumpTex,
          bumpScale: 0.26,
          vertexColors: true,
          roughness: 0.93,
          metalness: 0.04,
        }),
        'rock'
      )
    );
    this.boulderMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.rockTex,
          bumpMap: this.rockBumpTex,
          bumpScale: 0.2,
          vertexColors: true,
          roughness: 0.91,
          metalness: 0.03,
        }),
        'rock'
      )
    );
    this.moundMat = this.trackMat(
      attachBiomeSurf(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.grassTex,
          bumpMap: this.terrainBumpTex,
          bumpScale: 0.14,
          vertexColors: true,
          roughness: 0.9,
          metalness: 0.01,
        }),
        'terrain'
      )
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
    this.barkMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;
    this.foliageMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;

    for (const sp of speciesList) {
      this.barkMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: null,
          bumpMap: null,
          bumpScale: 0.08,
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.0,
        })
      );
      this.foliageMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: null,
          alphaTest: 0.28,
          side: THREE.DoubleSide,
          vertexColors: true,
          roughness: 0.82,
          metalness: 0.0,
        })
      );
    }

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
    this.graphicsGrassCap = grassCount;
    this.graphicsFlowerCap = flowerCount;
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
    this.grassInstancedMesh = this.trackInstanced(
      new THREE.InstancedMesh(grassGeo, this.grassMat, this.grassPlacements.length)
    );
    this.grassInstancedMesh.frustumCulled = true;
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
    this.flowerInstancedMesh = this.trackInstanced(
      new THREE.InstancedMesh(flowerGeo, this.flowerMat, this.flowerPlacements.length)
    );
    this.flowerInstancedMesh.frustumCulled = true;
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
        isMobile: this.isMobileDevice,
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
      this.activeShadowFrustumW = cfg.frustumHalfWidth;
      this.activeShadowFrustumH = cfg.frustumHalfHeight;
      this.activeShadowBasePos = [cfg.position[0], cfg.position[1], cfg.position[2]];
      this.activeShadowBaseTarget = [cfg.target[0], cfg.target[1], cfg.target[2]];
      this.activeShadowSunDir = [cfg.direction[0], cfg.direction[1], cfg.direction[2]];
    }
  }

  private buildSkyAndHorizonBackdrops(): void {
    // 1. Physically inspired GLSL sky dome (Rayleigh gradient, Mie sun, clouds, stars)
    const reduceBgMesh = this.softwareGl || this.isMobileDevice;
    this.skyShaderMat = this.trackMat(createSkyDomeShaderMaterial());
    const skyDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(285, reduceBgMesh ? 28 : 44, reduceBgMesh ? 16 : 24)),
      this.skyShaderMat
    );
    skyDome.xb = {pointerEvents: 'none'};
    skyDome.renderOrder = -10;
    this.horizonGroup.add(skyDome);

    // 2. Two-tier 360-degree sculpted 4-row mountain / mesa / cliff ridge rings
    const ridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: this.rockBumpTex,
        bumpScale: 0.42,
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

    // 3. Distant city skyline silhouette ring (pooled via 8 InstancedMeshes to slash draw calls)
    this.skylineGroup.name = 'Distant Skyline';
    const skylineGeos = [0, 1, 2, 3].map((v) =>
      this.trackGeo(buildSkylineTowerGeometry(v))
    );
    const skylineCoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: null,
        emissive: new THREE.Color(0x93c5fd),
        emissiveMap: null,
        emissiveIntensity: 0.0,
        roughness: 0.35,
        metalness: 0.48,
      })
    );
    const skylineWarmMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: null,
        emissive: new THREE.Color(0xfbbf24),
        emissiveMap: null,
        emissiveIntensity: 0.0,
        roughness: 0.35,
        metalness: 0.48,
      })
    );
    this.skylineTowerMats.push(skylineCoolMat, skylineWarmMat);

    const skylinePlacements = createDistantSkylineLayout();
    const skylineBuckets: DistantSkylineTowerPlacement[][] = Array.from(
      {length: 8},
      () => []
    );

    for (const placement of skylinePlacements) {
      const bucketIdx = placement.geometryVariant * 2 + (placement.warmWindows ? 1 : 0);
      skylineBuckets[bucketIdx].push(placement);
    }

    for (let geoIdx = 0; geoIdx < skylineGeos.length; geoIdx++) {
      for (let matIdx = 0; matIdx < 2; matIdx++) {
        const list = skylineBuckets[geoIdx * 2 + matIdx];
        if (list.length === 0) continue;
        const mat = matIdx === 0 ? skylineCoolMat : skylineWarmMat;
        const instMesh = this.trackInstanced(
          new THREE.InstancedMesh(skylineGeos[geoIdx], mat, list.length)
        );
        const tierCounts: Record<ResolvedGraphicsConfig['tier'], number> = {
          low: 0,
          medium: 0,
          high: 0,
          ultra: 0,
        };
        instMesh.xb = {pointerEvents: 'none'};
        for (let k = 0; k < list.length; k++) {
          const placement = list[k];
          _dummy.position.set(
            Math.sin(placement.angleRad) * placement.distanceM,
            -2.5,
            -Math.cos(placement.angleRad) * placement.distanceM
          );
          _dummy.rotation.set(0, -placement.angleRad, 0);
          _dummy.scale.set(
            placement.widthM,
            placement.heightM,
            placement.depthM
          );
          _dummy.updateMatrix();
          instMesh.setMatrixAt(k, _dummy.matrix);

          for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
            if (placement.layerIndex < getSkylineLayerLimit(tier)) {
              tierCounts[tier]++;
            }
          }
        }
        const initialTier = this.softwareGl ? 'low' : this.activeGraphicsTier;
        instMesh.count = tierCounts[initialTier];
        this.skylineTierInstanceCounts.set(instMesh, tierCounts);
        instMesh.instanceMatrix.needsUpdate = true;
        instMesh.computeBoundingSphere();
        this.skylineInstancedMeshes.push(instMesh);
        this.skylineGroup.add(instMesh);
      }
    }
    this.horizonGroup.add(this.skylineGroup);

    // 4. Shimmering animated coastal ocean plane along right horizon (visible in Coastal Pacific)
    const oceanGeo = this.trackGeo(
      new THREE.PlaneGeometry(
        260,
        480,
        this.softwareGl || this.isMobileDevice ? 20 : 48,
        this.softwareGl || this.isMobileDevice ? 28 : 64
      )
    );
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanShaderMat);
    this.oceanMesh.position.set(140, -0.46, 0);
    this.oceanMesh.receiveShadow = false;
    this.oceanMesh.xb = {pointerEvents: 'none'};
    this.oceanMesh.visible = false;
    this.horizonGroup.add(this.oceanMesh);
  }

  private createRidgeGeometry(): THREE.BufferGeometry {
    // 4 radial elevation rows per azimuth step: foothill apron -> lower slope -> crag spur -> summit crest
    const vertsPerStep = 4;
    const count = (RIDGE_SEGMENTS + 1) * vertsPerStep;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const indices: number[] = [];

    for (let i = 0; i < RIDGE_SEGMENTS; i++) {
      const base = i * vertsPerStep;
      const next = (i + 1) * vertsPerStep;
      for (let r = 0; r < vertsPerStep - 1; r++) {
        const a = base + r;
        const b = base + r + 1;
        const c = next + r;
        const d = next + r + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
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
    if (
      this.lastEffectiveBackgroundScenario !== this.scenarioId ||
      this.lastEffectiveBackgroundId !== this.backgroundId ||
      this.lastEffectiveRaceTrackId !== this.raceTrackId
    ) {
      const out = this.effectiveBackgroundScratch;
      if (this.scenarioId !== 'race') {
        out.bg = BACKGROUND_PRESETS[this.backgroundId];
        out.raceEnv = null;
      } else {
        const resolved = resolveRaceBackgroundPreset(
          BACKGROUND_PRESETS,
          this.backgroundId,
          this.raceTrackId
        );
        out.bg = resolved.bg;
        out.raceEnv = resolved.raceEnv;
      }
      this.lastEffectiveBackgroundScenario = this.scenarioId;
      this.lastEffectiveBackgroundId = this.backgroundId;
      this.lastEffectiveRaceTrackId = this.raceTrackId;
    }
    return this.effectiveBackgroundScratch;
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

    const tierPhase = tier === 'outer' ? 1.9 : 0.4;
    for (let i = 0; i <= RIDGE_SEGMENTS; i++) {
      const angle = (i / RIDGE_SEGMENTS) * Math.PI * 2;
      const sinA = Math.sin(angle);
      const cosA = -Math.cos(angle);
      const h = heights[i];

      const spurBias = 1 + Math.cos(angle * 11 + tierPhase) * 0.018;
      const cragBias = 1 + Math.sin(angle * 7 + tierPhase * 2.1) * 0.024;
      const r0 = radius * 0.84;
      const r1 = radius * 0.905 * spurBias;
      const r2 = radius * 0.956 * cragBias;
      const r3 = radius;

      const y0 = -4.0;
      const y1 = Math.max(-2.6, h * 0.34 - 2.8);
      const y2 = Math.max(-1.2, h * 0.72 - 2.6);
      const y3 = h - 2.5;

      const baseIdx = i * 4;
      pos.setXYZ(baseIdx, sinA * r0, y0, cosA * r0);
      pos.setXYZ(baseIdx + 1, sinA * r1, y1, cosA * r1);
      pos.setXYZ(baseIdx + 2, sinA * r2, y2, cosA * r2);
      pos.setXYZ(baseIdx + 3, sinA * r3, y3, cosA * r3);

      const atm = this.activeAtmosphere;
      const peakT = h / maxH;
      const rowNorms = [0.04, peakT * 0.36, peakT * 0.74, peakT];
      for (let r = 0; r < 4; r++) {
        let cr: number;
        let cg: number;
        let cb: number;
        if (raceEnv && !snowy) {
          const [r0c, g0c, b0c] = raceEnv.ridgeBaseRgb;
          const [r1c, g1c, b1c] = raceEnv.ridgePeakRgb;
          const t = rowNorms[r];
          cr = r0c + (r1c - r0c) * t;
          cg = g0c + (g1c - g0c) * t;
          cb = b0c + (b1c - b0c) * t;
        } else {
          [cr, cg, cb] = computeRidgeColor(rowNorms[r], bg.horizonMode, snowy);
        }
        const [br, bgc, bb] = blendRidgeWithAtmosphere(
          [cr, cg, cb],
          atm.horizonHex,
          atm.fogColorHex,
          tier,
          atm.fogDensity,
          atm.nightFactor,
          rowNorms[r]
        );
        col.setXYZ(baseIdx + r, br, bgc, bb);
      }
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  }

  public roadHeightAt(s: number): number {
    if (this.scenarioId === 'race') {
      return this.isStraightRaceMode() ? 0 : evaluateRaceTrackElevation(s, this.raceTrackId);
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
    // Slight +0.03m longitudinal overlap prevents 1px hairline gaps on curved tracks & cresting hills
    const segOverlapLen = this.segmentLength + 0.03;

    const roadGeo = this.trackGeo(
      new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, segOverlapLen, 1, 1)
    );
    roadGeo.rotateX(-Math.PI / 2);

    // Roadside gravel shoulder strip (1.6m wide)
    const shoulderGeo = this.trackGeo(
      new THREE.PlaneGeometry(1.6, segOverlapLen, 1, 1)
    );
    shoulderGeo.rotateX(-Math.PI / 2);

    // Sculpted roadside berms for all 6 biome cross-sections (periodic in Z so 20m segments stitch seamlessly)
    const buildBermGeo = (mode: BiomeBermMode, side: -1 | 1): THREE.BufferGeometry => {
      const geo = this.trackGeo(
        new THREE.PlaneGeometry(16, segOverlapLen, 8, 4)
      );
      geo.rotateX(-Math.PI / 2);
      geo.translate(side * 8, 0, 0);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (16 / 6.5), uv.getY(i) * (segOverlapLen / 6.5));
      }
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const localX = Math.abs(pos.getX(v));
        const localZ = pos.getZ(v);
        const zPhase = Math.max(
          0,
          Math.min(1, (localZ + this.segmentLength * 0.5) / this.segmentLength)
        );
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

    // Non-overlapping outer terrain wings (130m wide starting cleanly at berm outer edge d = 16)
    const buildOuterWingGeo = (mode: BiomeBermMode, side: -1 | 1): THREE.BufferGeometry => {
      const wingWidth = 130;
      const geo = this.trackGeo(
        new THREE.PlaneGeometry(wingWidth, segOverlapLen, 4, 4)
      );
      geo.rotateX(-Math.PI / 2);
      geo.translate(side * (16 + wingWidth * 0.5), 0, 0);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (wingWidth / 6.5), uv.getY(i) * (segOverlapLen / 6.5));
      }
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const absLocalX = Math.abs(pos.getX(v));
        const t = Math.max(0, Math.min(1, (absLocalX - 16) / wingWidth));
        const localZ = pos.getZ(v);
        const zPhase = Math.max(
          0,
          Math.min(1, (localZ + this.segmentLength * 0.5) / this.segmentLength)
        );
        const edgeY = evaluateBiomeBermHeight(
          ROAD_HALF_WIDTH + 1.45 + 16,
          ROAD_HALF_WIDTH,
          mode,
          zPhase
        );
        const farWave =
          mode === 'mountain_cliff'
            ? 1.8 * t + Math.sin(zPhase * Math.PI * 2 + absLocalX * 0.04) * 0.65 * t
            : mode === 'snow_drifts' || mode === 'desert_dunes'
              ? 0.9 * t + Math.sin(zPhase * Math.PI * 2 + absLocalX * 0.05) * 0.55 * t
              : 0.45 * t + Math.sin(zPhase * Math.PI * 2 + absLocalX * 0.045) * 0.35 * t;
        pos.setY(v, edgeY * (1 - t * 0.32) + farWave);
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
    this.outerWingGeoByMode = {};
    for (const mode of bermModes) {
      this.bermGeoByMode[mode] = {
        left: buildBermGeo(mode, -1),
        right: buildBermGeo(mode, 1),
      };
      if (mode !== 'coastal_right_beach') {
        this.outerWingGeoByMode[mode] = {
          left: buildOuterWingGeo(mode, -1),
          right: buildOuterWingGeo(mode, 1),
        };
      }
    }

    const urbanWingGeo = this.trackGeo(
      new THREE.PlaneGeometry(130, segOverlapLen, 1, 1)
    );
    urbanWingGeo.rotateX(-Math.PI / 2);
    const urbanUv = urbanWingGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < urbanUv.count; i++) {
      urbanUv.setXY(i, urbanUv.getX(i) * (130 / 6.5), urbanUv.getY(i) * (segOverlapLen / 6.5));
    }

    // Raised concrete urban sidewalk + granite curb
    const sidewalkDeckGeo = this.trackGeo(
      new THREE.BoxGeometry(6.4, 0.14, segOverlapLen)
    );
    const curbGeo = this.trackGeo(
      new THREE.BoxGeometry(0.22, 0.16, segOverlapLen)
    );

    this.roadSegmentInstances = this.trackInstanced(
      new THREE.InstancedMesh(roadGeo, this.roadMat, count)
    );
    this.roadSegmentInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.roadSegmentInstances.receiveShadow = true;
    this.roadSegmentInstances.xb = {pointerEvents: 'none'};
    this.worldRoot.add(this.roadSegmentInstances);

    for (let i = 0; i < count; i++) {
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

      const leftOuterWing = new THREE.Mesh(
        this.outerWingGeoByMode.grass_hills!.left,
        this.terrainMat
      );
      leftOuterWing.position.set(-(ROAD_HALF_WIDTH + 1.55), 0.01, 0);
      leftOuterWing.receiveShadow = true;
      leftOuterWing.xb = {pointerEvents: 'none'};

      const rightOuterWing = new THREE.Mesh(
        this.outerWingGeoByMode.grass_hills!.right,
        this.terrainMat
      );
      rightOuterWing.position.set(ROAD_HALF_WIDTH + 1.55, 0.01, 0);
      rightOuterWing.receiveShadow = true;
      rightOuterWing.xb = {pointerEvents: 'none'};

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

      const leftUrbanWing = new THREE.Mesh(urbanWingGeo, this.terrainMat);
      leftUrbanWing.position.set(-(ROAD_HALF_WIDTH + 6.2 + 65), 0.005, 0);
      leftUrbanWing.receiveShadow = true;
      leftUrbanWing.visible = false;
      leftUrbanWing.xb = {pointerEvents: 'none'};

      const rightUrbanWing = new THREE.Mesh(urbanWingGeo, this.terrainMat);
      rightUrbanWing.position.set(ROAD_HALF_WIDTH + 6.2 + 65, 0.005, 0);
      rightUrbanWing.receiveShadow = true;
      rightUrbanWing.visible = false;
      rightUrbanWing.xb = {pointerEvents: 'none'};

      vergeGroup.add(
        leftShoulder,
        rightShoulder,
        leftBerm,
        rightBerm,
        leftOuterWing,
        rightOuterWing,
        leftSidewalk,
        rightSidewalk,
        leftUrbanWing,
        rightUrbanWing
      );
      this.worldRoot.add(vergeGroup);
      this.vergeSegments.push({
        group: vergeGroup,
        leftShoulder,
        rightShoulder,
        leftBerm,
        rightBerm,
        leftOuterWing,
        rightOuterWing,
        leftSidewalk,
        rightSidewalk,
        leftUrbanWing,
        rightUrbanWing,
      });
    }
  }

  private buildRaceTrackRibbons(): void {
    const makeRibbon = (cols: number, mat: THREE.Material, receiveShadow: boolean): THREE.Mesh => {
      const vertCount = RACE_RIBBON_RINGS * cols;
      const pos = new Float32Array(vertCount * 3);
      const norm = new Float32Array(vertCount * 3);
      const uv = new Float32Array(vertCount * 2);
      for (let i = 0; i < vertCount; i++) {
        norm[i * 3 + 1] = 1;
      }
      const indices: number[] = [];
      for (let r = 0; r < RACE_RIBBON_RINGS - 1; r++) {
        const rowA = r * cols;
        const rowB = (r + 1) * cols;
        for (let c = 0; c < cols - 1; c++) {
          const a = rowA + c;
          const b = rowA + c + 1;
          const nextA = rowB + c;
          const nextB = rowB + c + 1;
          indices.push(a, b, nextA, b, nextB, nextA);
        }
      }
      const geo = this.trackGeo(new THREE.BufferGeometry());
      const posAttr = new THREE.BufferAttribute(pos, 3);
      const normAttr = new THREE.BufferAttribute(norm, 3);
      const uvAttr = new THREE.BufferAttribute(uv, 2);
      // These camera-relative ribbon buffers are rewritten while driving. Dynamic
      // usage lets mobile GPU drivers optimize recurring uploads instead of
      // treating every frame as a one-time static mesh upload.
      posAttr.setUsage(THREE.DynamicDrawUsage);
      normAttr.setUsage(THREE.DynamicDrawUsage);
      uvAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      geo.setAttribute('normal', normAttr);
      geo.setAttribute('uv', uvAttr);
      geo.setIndex(indices);

      const mesh = new THREE.Mesh(geo, mat);
      // The ribbon buffer is rewritten in camera-relative world space every frame.
      mesh.frustumCulled = false;
      mesh.receiveShadow = receiveShadow;
      mesh.xb = {pointerEvents: 'none'};
      this.raceRibbonGroup.add(mesh);
      return mesh;
    };

    this.raceRoadRibbon = makeRibbon(3, this.roadMat, true);
    this.raceLeftShoulderRibbon = makeRibbon(2, this.shoulderMat, true);
    this.raceRightShoulderRibbon = makeRibbon(2, this.shoulderMat, true);
    this.raceLeftBermRibbon = makeRibbon(9, this.terrainMat, true);
    this.raceRightBermRibbon = makeRibbon(9, this.terrainMat, true);
    this.raceLeftWingRibbon = makeRibbon(5, this.terrainMat, true);
    this.raceRightWingRibbon = makeRibbon(5, this.terrainMat, true);
    this.raceLakeRibbon = makeRibbon(5, this.oceanMat, false);
    this.raceLakeRibbon.visible = false;

    this.raceRibbonGroup.name = 'Race Track Continuous Ribbons';
    this.raceRibbonGroup.visible = false;
    this.worldRoot.add(this.raceRibbonGroup);
  }

  private writeRibbonGridNormals(
    posAttr: THREE.BufferAttribute,
    normAttr: THREE.BufferAttribute,
    activeRings: number,
    cols: number
  ): void {
    const pos = posAttr.array as Float32Array;
    const norm = normAttr.array as Float32Array;
    const maxR = activeRings - 1;
    const maxC = cols - 1;
    for (let r = 0; r < activeRings; r++) {
      const rPrev = r > 0 ? r - 1 : 0;
      const rNext = r < maxR ? r + 1 : maxR;
      for (let c = 0; c < cols; c++) {
        const cPrev = c > 0 ? c - 1 : 0;
        const cNext = c < maxC ? c + 1 : maxC;

        const iL = (r * cols + cPrev) * 3;
        const iR = (r * cols + cNext) * 3;
        const iB = (rPrev * cols + c) * 3;
        const iF = (rNext * cols + c) * 3;

        const lx = pos[iR] - pos[iL];
        const ly = pos[iR + 1] - pos[iL + 1];
        const lz = pos[iR + 2] - pos[iL + 2];

        const fx = pos[iF] - pos[iB];
        const fy = pos[iF + 1] - pos[iB + 1];
        const fz = pos[iF + 2] - pos[iB + 2];

        let nx = ly * fz - lz * fy;
        let ny = lz * fx - lx * fz;
        let nz = lx * fy - ly * fx;
        const len = Math.hypot(nx, ny, nz);
        const out = (r * cols + c) * 3;
        if (len > 1e-6) {
          const inv = 1 / len;
          norm[out] = nx * inv;
          norm[out + 1] = ny * inv;
          norm[out + 2] = nz * inv;
        } else {
          norm[out] = 0;
          norm[out + 1] = 1;
          norm[out + 2] = 0;
        }
      }
    }
    normAttr.needsUpdate = true;
  }

  private updateRaceTrackRibbons(wrappedS: number, isCoastal: boolean): void {
    const activeRibbonAheadM = Math.min(260, Math.max(120, this.farCullDistanceM + 26));
    const activeRings = Math.min(
      RACE_RIBBON_RINGS,
      Math.max(32, Math.ceil((activeRibbonAheadM - RACE_RIBBON_MIN_REL_M) / RACE_RIBBON_STEP_M) + 1)
    );
    const sStart =
      Math.floor((this.carS + RACE_RIBBON_MIN_REL_M) / RACE_RIBBON_STEP_M) *
      RACE_RIBBON_STEP_M;
    const straight = this.isStraightRaceMode();
    const vRoadStart =
      (sStart - Math.floor(sStart / this.segmentLength) * this.segmentLength) /
      this.segmentLength;
    const vTileStart = (sStart - Math.floor(sStart / 6.5) * 6.5) / 6.5;
    const vLakeStart =
      (sStart - Math.floor(sStart / 18) * 18) / 18 - ((this.skyClock * 0.045) % 1);

    const roadPos = this.raceRoadRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const roadUv = this.raceRoadRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const lsPos = this.raceLeftShoulderRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lsUv = this.raceLeftShoulderRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const rsPos = this.raceRightShoulderRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rsUv = this.raceRightShoulderRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const lbPos = this.raceLeftBermRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lbNorm = this.raceLeftBermRibbon.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const lbUv = this.raceLeftBermRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const rbPos = this.raceRightBermRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rbNorm = this.raceRightBermRibbon.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const rbUv = this.raceRightBermRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const lwPos = this.raceLeftWingRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lwNorm = this.raceLeftWingRibbon.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const lwUv = this.raceLeftWingRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const rwPos = this.raceRightWingRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rwNorm = this.raceRightWingRibbon.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const rwUv = this.raceRightWingRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;
    const lakePos = this.raceLakeRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lakeUv = this.raceLakeRibbon.geometry.getAttribute('uv') as THREE.BufferAttribute;

    const showRightWing = this.raceRightWingRibbon.visible;
    const showLake = this.raceLakeRibbon.visible && isCoastal;
    const bermEdgeAbs = RACE_ROAD_HALF_WIDTH_M + 1.55 + 16; // 23.75m
    const wingWidth = 130;
    // Skip ribbon vertex rebuilds only when stationary and wrappedS is unchanged so
    // worldRoot-relative road/kerb meshes stay locked across all graphics tiers & lap wraps.
    const ribbonsSameConfig =
      Number.isFinite(this.lastRibbonUpdateS) &&
      Number.isFinite(this.lastRibbonWrappedS) &&
      Math.abs(this.carS - this.lastRibbonUpdateS) < 0.002 &&
      Math.abs(wrappedS - this.lastRibbonWrappedS) < 0.002 &&
      this.lastRibbonTrackId === this.raceTrackId &&
      this.lastRibbonModeId === this.raceModeId &&
      this.lastRibbonBermLeft === this.activeBermModeLeft &&
      this.lastRibbonBermRight === this.activeBermModeRight &&
      this.lastRibbonCoastal === isCoastal &&
      this.lastRibbonRightWing === showRightWing &&
      this.lastRibbonActiveRings === activeRings;

    if (ribbonsSameConfig) {
      if (showLake) {
        for (let r = 0; r < activeRings; r++) {
          const vLake = vLakeStart + (r * RACE_RIBBON_STEP_M) / 18;
          const wingBase = r * 5;
          for (let c = 0; c < 5; c++) {
            lakeUv.setY(wingBase + c, vLake);
          }
        }
        lakeUv.needsUpdate = true;
      }
      return;
    }

    this.lastRibbonUpdateS = this.carS;
    this.lastRibbonWrappedS = wrappedS;
    this.lastRibbonTrackId = this.raceTrackId;
    this.lastRibbonModeId = this.raceModeId;
    this.lastRibbonBermLeft = this.activeBermModeLeft;
    this.lastRibbonBermRight = this.activeBermModeRight;
    this.lastRibbonCoastal = isCoastal;
    this.lastRibbonRightWing = showRightWing;
    this.lastRibbonActiveRings = activeRings;

    const segCount = activeRings - 1;
    this.raceRoadRibbon.geometry.setDrawRange(0, segCount * 2 * 6);
    this.raceLeftShoulderRibbon.geometry.setDrawRange(0, segCount * 1 * 6);
    this.raceRightShoulderRibbon.geometry.setDrawRange(0, segCount * 1 * 6);
    this.raceLeftBermRibbon.geometry.setDrawRange(0, segCount * 8 * 6);
    this.raceRightBermRibbon.geometry.setDrawRange(0, segCount * 8 * 6);
    this.raceLeftWingRibbon.geometry.setDrawRange(0, segCount * 4 * 6);
    this.raceRightWingRibbon.geometry.setDrawRange(0, segCount * 4 * 6);
    this.raceLakeRibbon.geometry.setDrawRange(0, segCount * 4 * 6);

    for (let r = 0; r < activeRings; r++) {
      const worldSCont = sStart + r * RACE_RIBBON_STEP_M;
      const rel = clamp(worldSCont - this.carS, this.RACE_LUT_MIN_S, this.RACE_LUT_MAX_S);
      const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
      const cx = frame.x;
      const cz = -wrappedS + frame.z;
      const cy = this.roadHeightAt(wrappedS + rel);
      const nx = Math.cos(frame.yaw);
      const nz = Math.sin(frame.yaw);
      const curv = straight ? 0 : this.evaluateCachedRaceCurvature(rel, wrappedS);
      const zPhase =
        (((worldSCont % this.segmentLength) + this.segmentLength) % this.segmentLength) /
        this.segmentLength;
      const vRoad = vRoadStart + (r * RACE_RIBBON_STEP_M) / this.segmentLength;
      const vTile = vTileStart + (r * RACE_RIBBON_STEP_M) / 6.5;
      const vLake = vLakeStart + (r * RACE_RIBBON_STEP_M) / 18;

      // 1. Road asphalt ribbon (-6.2, 0, +6.2)
      const roadBase = r * 3;
      roadPos.setXYZ(roadBase, cx - RACE_ROAD_HALF_WIDTH_M * nx, cy + 0.02, cz - RACE_ROAD_HALF_WIDTH_M * nz);
      roadUv.setXY(roadBase, 0, vRoad);
      roadPos.setXYZ(roadBase + 1, cx, cy + 0.02, cz);
      roadUv.setXY(roadBase + 1, 0.5, vRoad);
      roadPos.setXYZ(roadBase + 2, cx + RACE_ROAD_HALF_WIDTH_M * nx, cy + 0.02, cz + RACE_ROAD_HALF_WIDTH_M * nz);
      roadUv.setXY(roadBase + 2, 1, vRoad);

      // 2. Gravel shoulders (-7.8..-6.16 and +6.16..+7.8)
      const shBase = r * 2;
      lsPos.setXYZ(shBase, cx - 7.8 * nx, cy + 0.012, cz - 7.8 * nz);
      lsUv.setXY(shBase, 0, vTile);
      lsPos.setXYZ(shBase + 1, cx - 6.16 * nx, cy + 0.012, cz - 6.16 * nz);
      lsUv.setXY(shBase + 1, 1.64 / 6.5, vTile);

      rsPos.setXYZ(shBase, cx + 6.16 * nx, cy + 0.012, cz + 6.16 * nz);
      rsUv.setXY(shBase, 0, vTile);
      rsPos.setXYZ(shBase + 1, cx + 7.8 * nx, cy + 0.012, cz + 7.8 * nz);
      rsUv.setXY(shBase + 1, 1.64 / 6.5, vTile);

      // 3. Sculpted 16m berms (9 columns left-to-right on each side)
      const bermBase = r * 9;
      for (let c = 0; c < 9; c++) {
        const leftFrac = 1 - c / 8;
        const leftAbs = 7.75 + leftFrac * 16;
        const leftEff = -clampCurvedLateralOffset(leftAbs, -1, curv);
        const leftY =
          cy +
          0.01 +
          evaluateBiomeBermHeight(
            leftAbs - 0.1,
            RACE_ROAD_HALF_WIDTH_M,
            this.activeBermModeLeft,
            zPhase
          );
        lbPos.setXYZ(bermBase + c, cx + leftEff * nx, leftY, cz + leftEff * nz);
        lbUv.setXY(bermBase + c, ((c / 8) * 16) / 6.5, vTile);

        const rightFrac = c / 8;
        const rightAbs = 7.75 + rightFrac * 16;
        const rightEff = clampCurvedLateralOffset(rightAbs, 1, curv);
        const rightY =
          cy +
          0.01 +
          evaluateBiomeBermHeight(
            rightAbs - 0.1,
            RACE_ROAD_HALF_WIDTH_M,
            this.activeBermModeRight,
            zPhase
          );
        rbPos.setXYZ(bermBase + c, cx + rightEff * nx, rightY, cz + rightEff * nz);
        rbUv.setXY(bermBase + c, (rightFrac * 16) / 6.5, vTile);
      }

      // 4. Outer terrain wings (23.75m..153.75m, clamped inside tight corners)
      const wingBase = r * 5;
      const edgeYLeft = evaluateBiomeBermHeight(
        bermEdgeAbs - 0.1,
        RACE_ROAD_HALF_WIDTH_M,
        this.activeBermModeLeft,
        zPhase
      );
      const edgeYRight = showRightWing
        ? evaluateBiomeBermHeight(
            bermEdgeAbs - 0.1,
            RACE_ROAD_HALF_WIDTH_M,
            this.activeBermModeRight,
            zPhase
          )
        : 0;

      for (let c = 0; c < 5; c++) {
        const leftT = (4 - c) / 4;
        const leftAbs = bermEdgeAbs + leftT * wingWidth;
        const leftEff = -clampCurvedLateralOffset(leftAbs, -1, curv);
        const leftY =
          cy +
          0.01 +
          computeContinuousWingY(
            leftAbs,
            bermEdgeAbs,
            wingWidth,
            edgeYLeft,
            this.activeBermModeLeft,
            zPhase
          );
        lwPos.setXYZ(wingBase + c, cx + leftEff * nx, leftY, cz + leftEff * nz);
        lwUv.setXY(wingBase + c, ((c / 4) * wingWidth) / 6.5, vTile);

        if (showRightWing) {
          const rightT = c / 4;
          const rightAbs = bermEdgeAbs + rightT * wingWidth;
          const rightEff = clampCurvedLateralOffset(rightAbs, 1, curv);
          const rightY =
            cy +
            0.01 +
            computeContinuousWingY(
              rightAbs,
              bermEdgeAbs,
              wingWidth,
              edgeYRight,
              this.activeBermModeRight,
              zPhase
            );
          rwPos.setXYZ(wingBase + c, cx + rightEff * nx, rightY, cz + rightEff * nz);
          rwUv.setXY(wingBase + c, (rightT * wingWidth) / 6.5, vTile);
        }

        if (showLake) {
          const lakeT = c / 4;
          const lakeAbs = 11.4 + lakeT * 155;
          const lakeEff = clampCurvedLateralOffset(lakeAbs, 1, curv);
          lakePos.setXYZ(wingBase + c, cx + lakeEff * nx, cy - 0.45, cz + lakeEff * nz);
          lakeUv.setXY(wingBase + c, lakeT * 9, vLake);
        }
      }
    }

    roadPos.needsUpdate = true;
    roadUv.needsUpdate = true;
    lsPos.needsUpdate = true;
    lsUv.needsUpdate = true;
    rsPos.needsUpdate = true;
    rsUv.needsUpdate = true;
    lbPos.needsUpdate = true;
    lbUv.needsUpdate = true;
    rbPos.needsUpdate = true;
    rbUv.needsUpdate = true;
    lwPos.needsUpdate = true;
    lwUv.needsUpdate = true;
    // The moving ribbon positions still update every frame; expensive finite-difference
    // normals refresh less often because the surface changes only slightly frame-to-frame.
    const normalRefreshFrames = this.isMobileDevice ? 4 : 2;
    if (this.frameCounter - this.lastRaceRibbonNormalsFrame >= normalRefreshFrames) {
      this.writeRibbonGridNormals(lbPos, lbNorm, activeRings, 9);
      this.writeRibbonGridNormals(rbPos, rbNorm, activeRings, 9);
      this.writeRibbonGridNormals(lwPos, lwNorm, activeRings, 5);
      if (showRightWing) {
        rwPos.needsUpdate = true;
        rwUv.needsUpdate = true;
        this.writeRibbonGridNormals(rwPos, rwNorm, activeRings, 5);
      }
      this.lastRaceRibbonNormalsFrame = this.frameCounter;
    }
    if (showLake) {
      lakePos.needsUpdate = true;
      lakeUv.needsUpdate = true;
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

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8));
    const trussGeo = this.trackGeo(new THREE.BoxGeometry(15.2, 0.42, 0.42));
    const boardGeo = this.trackGeo(new THREE.BoxGeometry(8.8, 1.85, 0.22));
    const podGeo = this.trackGeo(new THREE.BoxGeometry(4.2, 0.72, 0.28));
    const podHousingMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x090d14, roughness: 0.6})
    );
    const lightGeo = this.trackGeo(new THREE.CircleGeometry(0.21, 16));

    const leftPost = new THREE.Mesh(postGeo, steelMat);
    leftPost.position.set(-RACE_ROAD_HALF_WIDTH_M - 0.9, 2.8, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;
    const rightPost = new THREE.Mesh(postGeo, steelMat);
    rightPost.position.set(RACE_ROAD_HALF_WIDTH_M + 0.9, 2.8, 0);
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
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const checkeredGeo = this.trackGeo(
      new THREE.PlaneGeometry(RACE_ROAD_HALF_WIDTH_M * 1.9, 1.45)
    );
    checkeredGeo.rotateX(-Math.PI / 2);
    this.raceCheckeredLine = new THREE.Mesh(checkeredGeo, checkeredMat);
    this.raceCheckeredLine.position.set(0, 0.05, 0);
    this.raceCheckeredLine.receiveShadow = true;
    this.raceCheckeredLine.visible = false;
    this.worldRoot.add(this.raceCheckeredLine);

    this.raceGridGroup.name = 'AI Race Grid';
    this.raceGridGroup.visible = false;
    this.worldRoot.add(this.raceGridGroup);

    // Pooled 3D mode gate arches (outside guardrails so pillars never intersect barriers)
    const gateHalfSpan = RACE_ROAD_HALF_WIDTH_M + 1.35;
    const gatePillarGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 5.5, 0.32));
    const gateCrossGeo = this.trackGeo(new THREE.BoxGeometry(gateHalfSpan * 2 + 0.36, 0.48, 0.36));
    const gateBeaconGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.42, 0.44));
    this.raceGatePool = [];
    for (let i = 0; i < 8; i++) {
      const gGroup = new THREE.Group();
      const bannerMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
      const leftBeaconMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
      const rightBeaconMat = this.trackMat(new THREE.MeshBasicMaterial({color: 0x38bdf8}));

      const lPillar = new THREE.Mesh(gatePillarGeo, steelMat);
      lPillar.position.set(-gateHalfSpan, 2.15, 0);
      const rPillar = new THREE.Mesh(gatePillarGeo, steelMat);
      rPillar.position.set(gateHalfSpan, 2.15, 0);
      const cross = new THREE.Mesh(gateCrossGeo, bannerMat);
      cross.position.set(0, 4.95, 0);
      const lBeacon = new THREE.Mesh(gateBeaconGeo, leftBeaconMat);
      lBeacon.position.set(-gateHalfSpan, 5.0, 0);
      const rBeacon = new THREE.Mesh(gateBeaconGeo, rightBeaconMat);
      rBeacon.position.set(gateHalfSpan, 5.0, 0);

      gGroup.add(lPillar, rPillar, cross, lBeacon, rBeacon);
      gGroup.visible = false;
      this.raceGateGroup.add(gGroup);
      this.raceGatePool.push({
        group: gGroup,
        bannerMat,
        beaconMats: [leftBeaconMat, rightBeaconMat],
      });
    }
    this.raceGateGroup.visible = false;
    this.worldRoot.add(this.raceGateGroup);
  }

  private initRaceSharedResources(): void {
    const glassMat = this.trackMat(
      this.softwareGl
        ? new THREE.MeshStandardMaterial({
            color: 0x0a1322,
            roughness: 0.08,
            metalness: 0.45,
            transparent: true,
            opacity: 0.60,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x0a1322,
            roughness: 0.04,
            metalness: 0.18,
            ior: 1.52,
            clearcoat: this.trafficUseClearcoat ? 1.0 : 0,
            clearcoatRoughness: 0.03,
            envMapIntensity: 1.95,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
          })
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b22,
        map: this.carCarbonTex ?? null,
        roughness: 0.44,
        metalness: 0.30,
        envMapIntensity: 1.0,
      })
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.94,
        roughness: 0.13,
        envMapIntensity: 1.55,
      })
    );
    const tireMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181b22,
        map: this.carTireTex ?? null,
        roughnessMap: this.carTireTex ?? null,
        bumpMap: this.carTireTex ?? null,
        bumpScale: 0.008,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.90,
        roughness: 0.18,
        envMapIntensity: 1.45,
      })
    );
    const rotorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb6c0cc,
        map: this.carRotorTex ?? null,
        roughnessMap: this.carRotorTex ?? null,
        metalness: 0.88,
        roughness: 0.32,
      })
    );
    if (!this.softwareGl) {
      applyCarSurfaceWeatheringShader(trimMat, 'trim', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(tireMat, 'tire', this.carWeatherUniforms);
    }
    this.raceSharedMats = {
      glassMat,
      trimMat,
      chromeMat,
      tireMat,
      rimMat,
      rotorMat,
      plateMat: this.trackMat(
        new THREE.MeshStandardMaterial({
          map: this.licensePlateTex,
          roughness: 0.45,
        })
      ),
      shadowMat: this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.contactShadowTex,
          color: 0xffffff,
          transparent: true,
          depthWrite: false,
          opacity: this.isMobileDevice ? 0.72 : 0.62,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      ),
      shadowGeo: this.trackGeo(new THREE.PlaneGeometry(1, 1)).rotateX(-Math.PI / 2),
      poolGeo: this.trackGeo(new THREE.PlaneGeometry(3.6, 9.2)).rotateX(-Math.PI / 2),
      basePlateGeo: this.trackGeo(new THREE.PlaneGeometry(0.46, 0.15)),
    };
  }

  private getOrBuildRaceCarGeos(car: CarPreset) {
    const existing = this.raceGeoCache.get(car.id);
    if (existing) return existing;

    const spec = getShowroomSpecForCar(car);
    const geoSet = buildTrafficCarGeometries(spec);

    const frontDim = getAxleWheelDimensions(spec, 'front');
    const rearDim = getAxleWheelDimensions(spec, 'rear');
    const frontWheelGeos = buildWheelArchetype(frontDim.radiusM, frontDim.widthM, spec.wheelStyle);
    const rearWheelGeos = buildWheelArchetype(rearDim.radiusM, rearDim.widthM, spec.wheelStyle);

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

    const bundle = {geoSet, frontWheelGeos, rearWheelGeos, mergedPlates, mergedRotors, mergedCalipers};
    this.raceGeoCache.set(car.id, bundle);
    return bundle;
  }

  private rebuildRaceGrid(): void {
    // Clear existing race car wrappers & dispose all per-car materials cleanly (geometries stay pooled in raceGeoCache)
    for (const entry of this.raceCars) {
      entry.group.removeFromParent();
      entry.bodyMat.dispose();
      entry.caliperMat.dispose();
      entry.headMat.dispose();
      entry.brakeMat.dispose();
      entry.pursuerRedMat?.dispose();
      entry.pursuerBlueMat?.dispose();
    }
    this.raceCars = [];

    const mats = this.raceSharedMats;
    for (const opponent of this.raceState.opponents) {
      const car = opponent.car;
      const spec = getShowroomSpecForCar(car);
      const cached = this.getOrBuildRaceCarGeos(car);

      const group = new THREE.Group();
      const bodyMat =
        this.softwareGl
          ? new THREE.MeshStandardMaterial({
              color: car.paintHex,
              roughness: 0.18,
              metalness: 0.52,
            })
          : new THREE.MeshPhysicalMaterial({
              color: car.paintHex,
              roughness: 0.19,
              metalness: 0.50,
              clearcoat: this.trafficUseClearcoat ? 0.96 : 0,
              clearcoatRoughness: 0.05,
              clearcoatNormalMap: this.carPaintNormalTex ?? null,
              clearcoatNormalScale: new THREE.Vector2(0.06, 0.06),
              envMapIntensity: 1.38,
            });
      if (!this.softwareGl) {
        applyCarSurfaceWeatheringShader(bodyMat, 'body', this.carWeatherUniforms);
      }
      const caliperMat = new THREE.MeshStandardMaterial({
        color: spec.caliperHex,
        roughness: 0.26,
        metalness: 0.48,
      });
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
      shadow.position.y = 0.025;
      shadow.renderOrder = 2;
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
      rGlassMesh.renderOrder = 1;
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

      let pursuerRedMat: THREE.MeshBasicMaterial | undefined;
      let pursuerBlueMat: THREE.MeshBasicMaterial | undefined;
      if (opponent.role === 'pursuer') {
        if (!this.racePursuerBarGeos) {
          this.racePursuerBarGeos = {
            base: new THREE.BoxGeometry(1.1, 0.08, 0.24),
            pod: new THREE.BoxGeometry(0.42, 0.11, 0.22),
          };
        }
        const barBaseGeo = this.racePursuerBarGeos.base;
        const barPodGeo = this.racePursuerBarGeos.pod;
        const barBase = new THREE.Mesh(barBaseGeo, mats.trimMat);
        barBase.position.set(0, spec.heightM + 0.04, -0.05);
        pursuerRedMat = new THREE.MeshBasicMaterial({color: 0xef4444});
        pursuerBlueMat = new THREE.MeshBasicMaterial({color: 0x3b82f6});
        const redPod = new THREE.Mesh(barPodGeo, pursuerRedMat);
        redPod.position.set(-0.32, spec.heightM + 0.09, -0.05);
        const bluePod = new THREE.Mesh(barPodGeo, pursuerBlueMat);
        bluePod.position.set(0.32, spec.heightM + 0.09, -0.05);
        group.add(barBase, redPod, bluePod);
      }

      this.raceGridGroup.add(group);
      this.raceCars.push({
        group,
        car,
        spec,
        bodyMat,
        caliperMat,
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
        pursuerRedMat,
        pursuerBlueMat,
      });
    }
  }

  private buildRaceCurveLut(baseS: number): void {
    const straight = this.isStraightRaceMode();
    const sameTrack = this.raceLutTrackId === this.raceTrackId && this.raceLutStraight === straight;
    const baseShift = Number.isFinite(this.raceLutBaseS)
      ? signedWrappedDelta(baseS, this.raceLutBaseS, this.raceState.loopLengthM)
      : Infinity;
    if (sameTrack && Math.abs(baseShift) < RACE_LUT_REFRESH_DISTANCE_M) {
      return;
    }
    this.raceLutBaseS = baseS;
    this.raceLutTrackId = this.raceTrackId;
    this.raceLutStraight = straight;
    const zeroIdx = Math.round((0 - this.RACE_LUT_MIN_S) / this.RACE_LUT_STEP); // 48
    this.raceLutX[zeroIdx] = 0;
    this.raceLutZ[zeroIdx] = 0;
    this.raceLutYaw[zeroIdx] = 0;

    if (straight) {
      const ds = this.RACE_LUT_STEP;
      for (let i = 0; i < this.raceLutX.length; i++) {
        const rel = (i - zeroIdx) * ds;
        this.raceLutX[i] = 0;
        this.raceLutZ[i] = -rel;
        this.raceLutYaw[i] = 0;
      }
      return;
    }

    const ds = this.RACE_LUT_STEP;
    let x = 0;
    let z = 0;
    let yaw = 0;
    for (let i = zeroIdx + 1; i < this.raceLutX.length; i++) {
      const sPrev = (i - 1 - zeroIdx) * ds;
      const curv = sampleRaceTrackCurvature(baseS + sPrev + ds * 0.5, this.raceTrackId);
      this.raceLutCurvature[i - 1] = curv;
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
      const curv = sampleRaceTrackCurvature(baseS + sPrev - ds * 0.5, this.raceTrackId);
      this.raceLutCurvature[i] = curv;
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

  private sampleRaceCurveLutFrame(relS: number, out: RaceCurveFrame): RaceCurveFrame {
    const fIdx = (relS - this.RACE_LUT_MIN_S) / this.RACE_LUT_STEP;
    const i0 = Math.min(this.raceLutX.length - 2, Math.max(0, Math.floor(fIdx)));
    const t = fIdx - i0;
    const i1 = i0 + 1;
    out.x = this.raceLutX[i0] + (this.raceLutX[i1] - this.raceLutX[i0]) * t;
    out.z = this.raceLutZ[i0] + (this.raceLutZ[i1] - this.raceLutZ[i0]) * t;
    out.yaw = this.raceLutYaw[i0] + (this.raceLutYaw[i1] - this.raceLutYaw[i0]) * t;
    return out;
  }

  private evaluateCachedRaceCurvature(relS: number, baseS: number): number {
    if (this.raceLutTrackId === this.raceTrackId && Number.isFinite(this.raceLutBaseS)) {
      const baseShift = signedWrappedDelta(baseS, this.raceLutBaseS, this.raceState.loopLengthM);
      const lutRelS = baseShift + relS;
      if (lutRelS >= this.RACE_LUT_MIN_S && lutRelS <= this.RACE_LUT_MAX_S) {
        // Curvature samples sit at the midpoint of each 2m integration segment.
        const fIdx = (lutRelS - (this.RACE_LUT_MIN_S + this.RACE_LUT_STEP * 0.5)) /
          this.RACE_LUT_STEP;
        const i0 = Math.min(this.raceLutCurvature.length - 2, Math.max(0, Math.floor(fIdx)));
        const t = fIdx - i0;
        return this.raceLutCurvature[i0] +
          (this.raceLutCurvature[i0 + 1] - this.raceLutCurvature[i0]) * t;
      }
    }
    return sampleRaceTrackCurvature(baseS + relS, this.raceTrackId);
  }

  private evaluateRaceCurveFrame(
    relS: number,
    baseS: number
  ): RaceCurveFrame {
    if (this.isStraightRaceMode()) {
      this._raceFrameTmp.x = 0;
      this._raceFrameTmp.z = -relS;
      this._raceFrameTmp.yaw = 0;
      return this._raceFrameTmp;
    }

    if (this.raceLutTrackId === this.raceTrackId && Number.isFinite(this.raceLutBaseS)) {
      // Keep using the last LUT between 2m rebuilds. Rebase its sampled target frame
      // into the current player frame so the road remains camera-relative and smooth.
      const baseShift = signedWrappedDelta(baseS, this.raceLutBaseS, this.raceState.loopLengthM);
      const targetRelS = baseShift + relS;
      if (
        baseShift >= this.RACE_LUT_MIN_S &&
        baseShift <= this.RACE_LUT_MAX_S &&
        targetRelS >= this.RACE_LUT_MIN_S &&
        targetRelS <= this.RACE_LUT_MAX_S
      ) {
        this.sampleRaceCurveLutFrame(baseShift, this._raceFrameOriginTmp);
        this.sampleRaceCurveLutFrame(targetRelS, this._raceFrameTargetTmp);
        return rebaseRaceCurveFrame(
          this._raceFrameTargetTmp,
          this._raceFrameOriginTmp,
          this._raceFrameTmp
        );
      }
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
      const curv = sampleRaceTrackCurvature(midS, this.raceTrackId);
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

  private registerTreePlacementMeta(
    plotIdx: number,
    index: number,
    side: -1 | 1,
    isDeep: boolean,
    isCityBuildingRow: boolean,
    isPrimary: boolean,
    ruralX: number,
    ruralY: number,
    ruralZ: number
  ): void {
    const species = getTreeSpeciesForBiome(this.backgroundId, index, side, this.weatherId);
    const variant = (index + (isDeep ? 1 : 0)) % 2;
    const scaleBase = isDeep
      ? 1.15 + ((index * 17 + (side > 0 ? 5 : 2)) % 6) * 0.07
      : 0.84 + ((index * 13 + (side > 0 ? 3 : 1)) % 7) * 0.055;
    const baseYaw = (index * 1.93 + side * 0.77 + (isDeep ? 2.1 : 0)) % (Math.PI * 2);

    this.treePlacementsMeta.push({
      plotIdx,
      species,
      variant,
      index,
      side,
      swayPhase: index * 1.37 + (isDeep ? 0.9 : 0) + (side > 0 ? 2.4 : 0),
      isDeep,
      isCityBuildingRow,
      isPrimary,
      baseVisible: true,
      ruralX,
      ruralY,
      ruralZ,
      ruralScale: scaleBase,
      baseYaw,
      effectiveY: ruralY,
      effectiveScale: scaleBase,
    });
  }

  private buildSceneryProps(): void {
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
    const railBeamGeo = new THREE.BoxGeometry(0.12, 0.24, 24);
    const railPostGeo = new THREE.BoxGeometry(0.1, 0.96, 0.1);
    const reflectorGeo = new THREE.BoxGeometry(0.14, 0.14, 0.08);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8);
    const armGeo = new THREE.BoxGeometry(1.2, 0.08, 0.08);
    const bulbGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 0.12, 0.26));

    // Canonical right-side (+1) merged geometries; left side (-1) reuses them with rotY = Math.PI
    const rX = -2.55;
    const beam = railBeamGeo.clone().translate(rX, 0.62, 0);
    const postA = railPostGeo.clone().translate(rX, 0.24, -6);
    const postB = railPostGeo.clone().translate(rX, 0.24, 6);
    const railSteelGeo = this.trackGeo(mergeGeometries([beam, postA, postB], false)!);
    beam.dispose();
    postA.dispose();
    postB.dispose();

    const reflA = reflectorGeo.clone().translate(rX - 0.06, 0.68, -6);
    const reflB = reflectorGeo.clone().translate(rX - 0.06, 0.68, 6);
    const railReflGeo = this.trackGeo(mergeGeometries([reflA, reflB], false)!);
    reflA.dispose();
    reflB.dispose();

    const polePart = poleGeo.clone().translate(-2.0, 2.7, 0);
    const armPart = armGeo.clone().translate(-1.45, 5.36, 0);
    const lampPoleGeo = this.trackGeo(mergeGeometries([polePart, armPart], false)!);
    polePart.dispose();
    armPart.dispose();

    const barrierPadA = new THREE.BoxGeometry(0.42, 0.78, 7.6).translate(rX + 0.14, 0.4, -5.2);
    const barrierPadB = new THREE.BoxGeometry(0.42, 0.78, 7.6).translate(rX + 0.14, 0.4, 5.2);
    const raceBarrierGeo = this.trackGeo(mergeGeometries([barrierPadA, barrierPadB], false)!);
    barrierPadA.dispose();
    barrierPadB.dispose();

    const lampPoolGeo = this.trackGeo(new THREE.PlaneGeometry(7.2, 10.5));
    lampPoolGeo.rotateX(-Math.PI / 2);

    railBeamGeo.dispose();
    railPostGeo.dispose();
    reflectorGeo.dispose();
    poleGeo.dispose();
    armGeo.dispose();

    let treeCounter = 0;
    let plotCounter = 0;
    for (let z = 12; z < LOOP_LENGTH_M; z += 24) {
      for (const side of [-1, 1] as const) {
        const plotIdx = this.sceneryPlots.length;
        const xBase = side * (ROAD_HALF_WIDTH + 3.2);
        const isCityBuildingRow = z % 48 === 12 || (z + (side > 0 ? 24 : 0)) % 96 === 36;

        let hasBuilding = false;
        let bldgKey = '';
        let bldgWidthX = 9.0;
        if (isCityBuildingRow) {
          const bPlotIdx = plotCounter++;
          const archId = getBuildingArchetypeForPlot(bPlotIdx, side);
          const variant = (bPlotIdx + (side > 0 ? 1 : 0)) % 2;
          bldgKey = `${archId}:${variant}`;
          const bundle = this.bldgArchetypes.get(bldgKey)!;
          bldgWidthX = bundle.widthX;
          hasBuilding = true;
        }

        this.sceneryPlots.push({
          baseZ: z,
          side,
          isCityBuilding: isCityBuildingRow,
          currentRel: 0,
          hasBuilding,
          bldgKey,
          bldgWidthX,
        });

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

        this.registerTreePlacementMeta(
          plotIdx,
          treeIdx,
          side,
          false,
          isCityBuildingRow,
          true,
          primaryRuralX,
          primaryRuralY,
          primaryZ
        );

        // Secondary grove companion tree for natural woodland clustering (non-urban)
        if (treeIdx % 3 !== 1) {
          const groveX = side * (4.6 + ((treeIdx * 5) % 4) * 0.9);
          const groveY = evaluateVergeGroundOffset(
            Math.abs(xBase + groveX),
            ROAD_HALF_WIDTH,
            false,
            false
          );
          this.registerTreePlacementMeta(
            plotIdx,
            treeIdx + 19,
            side,
            true,
            true,
            false,
            groveX,
            groveY,
            side > 0 ? -1.4 : 8.2
          );
        }

        const deepX = side * (9.2 + ((treeIdx * 11) % 6) * 1.3);
        const deepY = evaluateVergeGroundOffset(
          Math.abs(xBase + deepX),
          ROAD_HALF_WIDTH,
          false,
          false
        );
        this.registerTreePlacementMeta(
          plotIdx,
          treeIdx + 41,
          side,
          true,
          isCityBuildingRow,
          false,
          deepX,
          deepY,
          side > 0 ? -6.2 : -4.4
        );

        // Lush roadside shrubs & understory bushes
        for (let b = 0; b < 2; b++) {
          const variant = (treeIdx + b) % this.bushArchetypes.length;
          const bScale = 0.72 + ((treeIdx * 3 + b * 7) % 5) * 0.13;
          const yaw = ((treeIdx + b) * 1.7) % (Math.PI * 2);

          const rx = side * (b === 0 ? 1.05 + (treeIdx % 3) * 0.35 : 4.2 + (treeIdx % 4) * 0.5);
          const rz = b === 0 ? (side > 0 ? -4.2 : 6.8) : (side > 0 ? 8.6 : -6.2);
          const ry = evaluateVergeGroundOffset(
            Math.abs(xBase + rx),
            ROAD_HALF_WIDTH,
            false,
            false
          );

          const hasUrbanPlanter = b === 0;
          const urbanX = hasUrbanPlanter ? -side * 0.85 : rx;
          const urbanY = hasUrbanPlanter ? 0.28 : ry;
          const urbanZ = rz;

          this.bushPlacementsMeta.push({
            plotIdx,
            variant,
            side,
            isCityBuildingRow: b === 1 || isCityBuildingRow,
            baseVisible: true,
            ruralX: rx,
            ruralY: ry,
            ruralZ: rz,
            urbanX,
            urbanY,
            urbanZ,
            hasUrbanPlanter,
            yaw,
            scale: bScale,
            effectiveX: rx,
            effectiveY: ry,
            effectiveZ: rz,
          });
        }
      }
    }

    const numPlots = this.sceneryPlots.length;
    this.plotVisibleScratch = new Array(numPlots).fill(false);
    this.plotXScratch = new Float64Array(numPlots);
    this.plotYScratch = new Float64Array(numPlots);
    this.plotZScratch = new Float64Array(numPlots);
    this.plotYawScratch = new Float64Array(numPlots);
    this.plotCosScratch = new Float64Array(numPlots);
    this.plotSinScratch = new Float64Array(numPlots);
    this.treeSwayOffsets = new Float32Array(this.treePlacementsMeta.length * 2);

    const makePoolMesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      cap: number,
      castShadow: boolean,
      receiveShadow: boolean
    ): THREE.InstancedMesh => {
      const m = this.trackInstanced(new THREE.InstancedMesh(geo, mat, Math.max(1, cap)));
      m.frustumCulled = true;
      m.castShadow = castShadow && this.shadowsEnabled;
      m.receiveShadow = receiveShadow && this.shadowsEnabled;
      m.count = 0;
      m.visible = false;
      m.xb = {pointerEvents: 'none'};
      this.worldRoot.add(m);
      return m;
    };

    // Guardrail, reflector, race barrier, lamp, and planter pools (max numPlots instances)
    this.guardrailSteelInstanced = makePoolMesh(railSteelGeo, guardrailMat, numPlots, true, true);
    this.guardrailReflInstanced = makePoolMesh(railReflGeo, reflectorMat, numPlots, false, false);
    this.raceBarrierAccentInstanced = makePoolMesh(
      raceBarrierGeo,
      this.raceBarrierAccentMat,
      numPlots,
      true,
      true
    );
    this.lampPoleInstanced = makePoolMesh(lampPoleGeo, lampPoleMat, numPlots, true, true);
    this.lampBulbInstanced = makePoolMesh(bulbGeo, this.lampBulbMat, numPlots, false, false);
    this.lampGroundPoolInstanced = makePoolMesh(
      lampPoolGeo,
      this.lampGroundPoolMat,
      numPlots,
      false,
      false
    );
    this.treePitRimInstanced = makePoolMesh(treePitRimGeo, planterRimMat, numPlots, false, true);
    this.treePitSoilInstanced = makePoolMesh(treePitSoilGeo, planterSoilMat, numPlots, false, true);
    this.shrubBoxRimInstanced = makePoolMesh(shrubBoxRimGeo, planterRimMat, numPlots, false, true);
    this.shrubBoxSoilInstanced = makePoolMesh(shrubBoxSoilGeo, planterSoilMat, numPlots, false, true);

    // Bush pools (2 archetypes)
    const bushMax = Math.max(1, this.bushPlacementsMeta.length);
    for (let v = 0; v < this.bushArchetypes.length; v++) {
      this.bushInstancedMeshes.push(
        makePoolMesh(this.bushArchetypes[v].foliageGeo, this.bushMat, bushMax, true, true)
      );
    }

    // Tree ground contact shadows + Near/LOD1 pools per species x variant
    const treeMax = Math.max(1, this.treePlacementsMeta.length);
    this.treeShadowInstancedMesh = makePoolMesh(
      treeShadowGeo,
      this.treeShadowMat,
      treeMax,
      false,
      false
    );
    const highRecv =
      this.activeGraphicsTier === 'high' || this.activeGraphicsTier === 'ultra';
    for (const sp of ALL_TREE_SPECIES) {
      for (let variant = 0; variant < 2; variant++) {
        const arch = this.treeArchetypes[sp][variant];
        const key = `${sp}:${variant}`;
        this.treeInstancedPools.set(key, {
          barkNear: makePoolMesh(arch.barkGeo, this.barkMaterials[sp], treeMax, true, highRecv),
          foliageNear: makePoolMesh(
            arch.foliageGeo,
            this.foliageMaterials[sp],
            treeMax,
            true,
            highRecv
          ),
          barkLod: makePoolMesh(arch.barkLodGeo, this.barkMaterials[sp], treeMax, false, false),
          foliageLod: makePoolMesh(
            arch.foliageLodGeo,
            this.foliageMaterials[sp],
            treeMax,
            false,
            false
          ),
          nearCount: 0,
          lodCount: 0,
        });
      }
    }

    // Multi-part architectural building pools per archetype x variant
    for (const [bKey, bundle] of this.bldgArchetypes.entries()) {
      const cap = 16;
      this.bldgInstancedPools.set(bKey, {
        facadeMesh: makePoolMesh(
          bundle.facadeGeo,
          this.bldgFacadeMats[bundle.facadeKind],
          cap,
          true,
          true
        ),
        storeMesh: makePoolMesh(bundle.storefrontGeo, this.bldgStorefrontMat, cap, true, true),
        trimMesh: makePoolMesh(bundle.trimGeo, this.bldgTrimMat, cap, true, true),
        roofMesh: makePoolMesh(bundle.roofGeo, this.bldgRoofMat, cap, true, true),
        count: 0,
      });
    }
  }

  private buildBiomeSceneryPools(): void {
    const initPool = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      placements: BiomePropPlacement[],
      castShadow: boolean
    ): THREE.InstancedMesh => {
      const mesh = this.trackInstanced(
        new THREE.InstancedMesh(this.trackGeo(geo), mat, placements.length)
      );
      mesh.frustumCulled = true;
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
    this.cliffLodInstancedMesh = initPool(
      buildCraggyCliffLodGeometry(),
      this.cliffMat,
      this.cliffPlacements,
      false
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
    this.boulderLodInstancedMesh = initPool(
      buildNaturalBoulderLodGeometry(),
      this.boulderMat,
      this.boulderPlacements,
      false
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
    contS: number,
    activeRoadHalfWidth: number,
    isRace: boolean,
    isCoastal: boolean,
    skipRightInCoastal: boolean,
    maxRightLatCoastalM: number,
    sinkOffsetM: number,
    clearance?: BiomePropClearanceSpec,
    lodMesh?: THREE.InstancedMesh
  ): void {
    if (!mesh.visible || placements.length === 0) return;
    const maxAheadM = Math.min(BIOME_PROP_CORRIDOR_M - BIOME_PROP_BEHIND_M, this.farCullDistanceM);
    const lodDist = this.propLodDistanceM;
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const rel = wrapCorridorRel(
        p.relS,
        contS,
        BIOME_PROP_CORRIDOR_M,
        BIOME_PROP_BEHIND_M
      );
      const safeLateralDist = resolveSafeBiomePropLateralDist(p, isRace, clearance);
      const coastalHidden =
        isCoastal && p.side > 0 && (skipRightInCoastal || safeLateralDist > maxRightLatCoastalM);
      const fade = coastalHidden
        ? 0
        : computeDistanceFadeScale(rel, -10, -20, maxAheadM - 14, maxAheadM);
      if (fade <= 0.001) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        if (lodMesh) lodMesh.setMatrixAt(i, _dummy.matrix);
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
      _dummy.scale.set(p.scaleX * fade, p.scaleY * fade, p.scaleZ * fade);
      _dummy.updateMatrix();
      if (lodMesh && rel > lodDist) {
        lodMesh.setMatrixAt(i, _dummy.matrix);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      } else {
        mesh.setMatrixAt(i, _dummy.matrix);
        if (lodMesh) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          lodMesh.setMatrixAt(i, _dummy.matrix);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (lodMesh) {
      lodMesh.instanceMatrix.needsUpdate = true;
      lodMesh.computeBoundingSphere();
    }
  }

  private buildTrafficCars(): void {
    const glassMat = this.trackMat(
      this.softwareGl
        ? new THREE.MeshStandardMaterial({
            color: 0x0a1322,
            roughness: 0.08,
            metalness: 0.45,
            transparent: true,
            opacity: 0.60,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x0a1322,
            roughness: 0.04,
            metalness: 0.18,
            ior: 1.52,
            clearcoat: this.trafficUseClearcoat ? 1.0 : 0,
            clearcoatRoughness: 0.03,
            envMapIntensity: 1.95,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
          })
    );
    this.trafficGlassMat = glassMat;
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b22,
        map: this.carCarbonTex ?? null,
        roughness: 0.44,
        metalness: 0.30,
        envMapIntensity: 1.0,
      })
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.94,
        roughness: 0.13,
        envMapIntensity: 1.55,
      })
    );
    const tireMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181b22,
        map: this.carTireTex ?? null,
        roughnessMap: this.carTireTex ?? null,
        bumpMap: this.carTireTex ?? null,
        bumpScale: 0.008,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.90,
        roughness: 0.18,
        envMapIntensity: 1.45,
      })
    );
    const rotorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb6c0cc,
        map: this.carRotorTex ?? null,
        roughnessMap: this.carRotorTex ?? null,
        metalness: 0.88,
        roughness: 0.32,
      })
    );
    if (!this.softwareGl) {
      applyCarSurfaceWeatheringShader(trimMat, 'trim', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(tireMat, 'tire', this.carWeatherUniforms);
    }
    const plateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.licensePlateTex,
        roughness: 0.45,
      })
    );
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        opacity: this.isMobileDevice ? 0.72 : 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.trafficShadowMat = shadowMat;

    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    shadowGeo.rotateX(-Math.PI / 2);
    const basePlateGeo = new THREE.PlaneGeometry(0.46, 0.15);
    const poolGeo = this.trackGeo(new THREE.PlaneGeometry(3.6, 9.2));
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
              roughness: 0.20,
              metalness: 0.48,
              clearcoat: this.trafficUseClearcoat ? 0.96 : 0,
              clearcoatRoughness: 0.05,
              clearcoatNormalMap: this.carPaintNormalTex ?? null,
              clearcoatNormalScale: new THREE.Vector2(0.06, 0.06),
              envMapIntensity: 1.38,
            })
      );
      if (!this.softwareGl) {
        applyCarSurfaceWeatheringShader(bodyMat, 'body', this.carWeatherUniforms);
      }
      const caliperMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.caliperHex,
          roughness: 0.26,
          metalness: 0.48,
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
      shadow.position.y = 0.025;
      shadow.renderOrder = 2;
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
      glassMesh.renderOrder = 1;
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
    this.rainMesh = this.trackInstanced(
      new THREE.InstancedMesh(rainGeo, rainMat, NUM_RAIN_PARTICLES)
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
    this.snowMesh = this.trackInstanced(
      new THREE.InstancedMesh(snowGeo, snowMat, NUM_SNOW_PARTICLES)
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
    const puffA = new THREE.PlaneGeometry(0.68, 0.68);
    const puffB = new THREE.PlaneGeometry(0.68, 0.68);
    puffB.rotateY(Math.PI * 0.5);
    const puffGeo = this.trackGeo(mergeGeometries([puffA, puffB])!);
    puffA.dispose();
    puffB.dispose();
    this.tireSmokeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        map: this.tireSmokeTex,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.tireSmokeMesh = this.trackInstanced(
      new THREE.InstancedMesh(puffGeo, this.tireSmokeMat, NUM_TIRE_SMOKE_PUFFS)
    );
    this.tireSmokeMesh.frustumCulled = false;
    this.tireSmokeMesh.xb = {pointerEvents: 'none'};
    this.tireSmokeMesh.visible = false;
    this.weatherGroup.add(this.tireSmokeMesh);

    const skidGeo = this.trackGeo(new THREE.PlaneGeometry(0.28, 1.08));
    skidGeo.rotateX(-Math.PI / 2);
    this.skidMarkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        map: this.skidMarkTex,
        transparent: true,
        opacity: 0.50,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.skidMarkMesh = this.trackInstanced(
      new THREE.InstancedMesh(skidGeo, this.skidMarkMat, NUM_SKIDMARK_SEGMENTS)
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
    this.confettiMesh = this.trackInstanced(
      new THREE.InstancedMesh(confettiGeo, confettiMat, NUM_CONFETTI_PARTICLES)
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
    this.sparkMesh = this.trackInstanced(
      new THREE.InstancedMesh(sparkGeo, sparkMat, NUM_SPARK_PARTICLES)
    );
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

    const landmarkShadow =
      this.shadowsEnabled &&
      (this.activeGraphicsTier === 'high' || this.activeGraphicsTier === 'ultra') &&
      !this.softwareGl;

    const addGrandstand = (s: number, lat: number, headline: string, sub: string, bgHex: string, accentHex: string) => {
      const stand = new THREE.Group();
      const base = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(8, 4.6, 30)), concreteMat);
      base.position.set(0, 0.9, 0);
      base.castShadow = landmarkShadow;
      base.receiveShadow = this.shadowsEnabled;
      const tier1 = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(5.5, 1.8, 28)), seatBlueMat);
      tier1.position.set(lat > 0 ? 1.0 : -1.0, 3.8, 0);
      const canopy = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(9.5, 0.35, 31)), roofStandMat);
      canopy.position.set(0, 7.6, 0);
      canopy.rotation.z = lat > 0 ? 0.12 : -0.12;
      canopy.castShadow = landmarkShadow;
      const p1 = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(0.4, 9.0, 0.4)), steelMat);
      p1.position.set(lat > 0 ? 3.5 : -3.5, 3.1, -13);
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
      this.raceLandmarks.push({
        group: stand,
        s,
        lat,
        alignGrade: true,
        alignBermGround: true,
      });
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
      const postGeo = this.trackLmGeo(new THREE.BoxGeometry(1.1, 8.2, 1.4));
      const pLeft = new THREE.Mesh(postGeo, tireBridge ? steelMat : concreteMat);
      pLeft.position.set(-7.8, 2.7, 0);
      pLeft.castShadow = landmarkShadow;
      const pRight = new THREE.Mesh(postGeo, tireBridge ? steelMat : concreteMat);
      pRight.position.set(7.8, 2.7, 0);
      pRight.castShadow = landmarkShadow;

      if (tireBridge) {
        const archMesh = new THREE.Mesh(
          this.trackLmGeo(new THREE.TorusGeometry(8.1, 1.25, 10, 24, Math.PI)),
          this.trackLmMat(new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.65}))
        );
        archMesh.position.set(0, 4.6, 0);
        archMesh.castShadow = landmarkShadow;
        bridge.add(archMesh);
      }

      const deck = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(16.8, 1.7, 2.1)), steelMat);
      deck.position.set(0, 6.5, 0);
      deck.castShadow = landmarkShadow;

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
      this.raceLandmarks.push({group: bridge, s, lat: 0, alignGrade: true});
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
      const legGeo = this.trackLmGeo(new THREE.CylinderGeometry(0.45, 0.75, 24, 8));
      const legL = new THREE.Mesh(legGeo, steelMat);
      legL.position.set(-4.5, 9.5, 0);
      legL.rotation.z = -0.22;
      const legR = new THREE.Mesh(legGeo, steelMat);
      legR.position.set(4.5, 9.5, 0);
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
      wheelSite.add(legL, legR, wheelRotor);
      this.raceLandmarkGroup.add(wheelSite);
      this.raceLandmarks.push({
        group: wheelSite,
        s: 96,
        lat: 24,
        baseYaw: Math.PI * 0.36,
        alignBermGround: true,
        spinTarget: wheelRotor,
        spinSpeed: 0.28,
      });
    } else if (env.landmarkId === 'cota_observation_spire') {
      const spire = new THREE.Group();
      const shaft = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(1.1, 2.3, 44, 12)),
        concreteMat
      );
      shaft.position.y = 20;
      shaft.castShadow = landmarkShadow;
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
      this.raceLandmarks.push({group: spire, s: 102, lat: 21, alignBermGround: true});
    } else if (env.landmarkId === 'lemans_dunlop_bridge') {
      addOverheadArchBridge(88, 'SUNSET SPEEDWAY', 'TWILIGHT ENDURANCE ARCH', '#0f172a', '#facc15', true);
    } else if (env.landmarkId === 'laguna_corkscrew_crest') {
      addOverheadArchBridge(90, 'REDLINE CIRCUIT', 'REDROCK BLIND DROP CREST', '#7c2d12', '#f8fafc', false);
    } else if (env.landmarkId === 'nurburgring_eifel_castle') {
      const castle = new THREE.Group();
      const stoneMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0x78716c, roughness: 0.92})
      );
      const slateMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.78})
      );
      const hill = new THREE.Mesh(this.trackLmGeo(new THREE.ConeGeometry(16, 12, 10)), stoneMat);
      hill.position.y = 4.5;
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
      this.raceLandmarks.push({group: castle, s: 105, lat: -27, alignBermGround: true});
    } else if (env.landmarkId === 'spa_ardenne_tower') {
      const tower = new THREE.Group();
      const core = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(5.5, 24, 6.5)), concreteMat);
      core.position.y = 10;
      core.castShadow = landmarkShadow;
      const cab = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(7.2, 4.2, 7.8)), glassTowerMat);
      cab.position.y = 20;
      const bandTex = this.trackLmTex(
        createLandmarkBannerTexture('THUNDER RING', 'PINEHURST RIDGE · VALLEY', '#111827', '#facc15', '#dc2626')
      );
      const band = new THREE.Mesh(
        this.trackLmGeo(new THREE.BoxGeometry(5.8, 2.2, 6.8)),
        this.trackLmMat(new THREE.MeshStandardMaterial({map: bandTex, roughness: 0.45}))
      );
      band.position.y = 14.5;
      tower.add(core, cab, band);
      this.raceLandmarkGroup.add(tower);
      this.raceLandmarks.push({group: tower, s: 94, lat: 16.5, alignBermGround: true});
    } else if (env.landmarkId === 'bathurst_panorama_sign') {
      const signGroup = new THREE.Group();
      const ochreHill = new THREE.Mesh(
        this.trackLmGeo(new THREE.ConeGeometry(18, 11, 9)),
        this.trackLmMat(new THREE.MeshStandardMaterial({color: 0x8a6d43, roughness: 0.94}))
      );
      ochreHill.position.y = 3.5;
      const boardTex = this.trackLmTex(
        createLandmarkBannerTexture('SKYLINE LOOP', 'OCHRE PEAKS · SUMMIT', '#f8fafc', '#0f172a', '#dc2626')
      );
      const board = new THREE.Mesh(
        this.trackLmGeo(new THREE.BoxGeometry(22, 5.2, 0.8)),
        this.trackLmMat(new THREE.MeshStandardMaterial({map: boardTex, roughness: 0.5}))
      );
      board.position.set(0, 10.5, 3);
      board.rotation.x = -0.22;
      signGroup.add(ochreHill, board);
      this.raceLandmarkGroup.add(signGroup);
      this.raceLandmarks.push({
        group: signGroup,
        s: 108,
        lat: 24,
        baseYaw: -0.35,
        alignBermGround: true,
      });
    } else if (env.landmarkId === 'interlagos_sao_paulo_lake') {
      addOverheadArchBridge(96, 'COASTLINE CIRCUIT', 'EMERALD BAY WATERFRONT', '#064e3b', '#facc15', false);
    } else if (env.landmarkId === 'monza_royal_grandstand') {
      addOverheadArchBridge(92, 'VELOCITY CIRCUIT', 'TEMPLE OF TOP SPEED', '#14532d', '#dc2626', false);
    } else if (env.landmarkId === 'silverstone_airfield_tower') {
      const airfield = new THREE.Group();
      const brickMat = this.trackLmMat(
        new THREE.MeshStandardMaterial({color: 0xd6d3d1, roughness: 0.78})
      );
      const ctrl = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(6.5, 15, 6.5)), brickMat);
      ctrl.position.set(0, 5.5, 0);
      const cab = new THREE.Mesh(this.trackLmGeo(new THREE.BoxGeometry(7.8, 3.2, 7.8)), glassTowerMat);
      cab.position.set(0, 14.5, 0);
      const hangar = new THREE.Mesh(
        this.trackLmGeo(new THREE.CylinderGeometry(8.5, 8.5, 22, 16, 1, false, 0, Math.PI)),
        steelMat
      );
      hangar.rotation.z = Math.PI * 0.5;
      hangar.rotation.y = Math.PI * 0.5;
      hangar.position.set(11, -1.0, 0);
      airfield.add(ctrl, cab, hangar);
      this.raceLandmarkGroup.add(airfield);
      this.raceLandmarks.push({group: airfield, s: 98, lat: 18, alignBermGround: true});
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

    this.roadSegmentScaleX = isRace ? RACE_ROAD_HALF_WIDTH_M / ROAD_HALF_WIDTH : 1;
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    for (const v of this.vergeSegments) {
      const shiftDelta = activeRoadHalfWidth - ROAD_HALF_WIDTH;
      v.leftShoulder.position.x = -(ROAD_HALF_WIDTH + 0.8 + shiftDelta);
      v.rightShoulder.position.x = ROAD_HALF_WIDTH + 0.8 + shiftDelta;
      v.leftBerm.position.x = -(ROAD_HALF_WIDTH + 1.55 + shiftDelta);
      v.rightBerm.position.x = ROAD_HALF_WIDTH + 1.55 + shiftDelta;
      v.leftOuterWing.position.x = -(ROAD_HALF_WIDTH + 1.55 + shiftDelta);
      v.rightOuterWing.position.x = ROAD_HALF_WIDTH + 1.55 + shiftDelta;
      v.leftSidewalk.position.x = -shiftDelta;
      v.rightSidewalk.position.x = shiftDelta;
      v.leftUrbanWing.position.x = -(ROAD_HALF_WIDTH + 6.2 + 65 + shiftDelta);
      v.rightUrbanWing.position.x = ROAD_HALF_WIDTH + 6.2 + 65 + shiftDelta;
    }
    this.sceneryMatricesDirty = true;
    this.aiPrevSpeeds.clear();

    this.tutorialMarkersGroup.visible = !this.showroomMode && scenarioId === 'tutorial';
    this.raceGridGroup.visible = !this.showroomMode && isRace;
    this.raceStartGantry.visible = !this.showroomMode && isRace;
    this.raceCheckeredLine.visible = !this.showroomMode && isRace;
    this.raceGateGroup.visible = !this.showroomMode && isRace;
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
      const lapsOverride = this.raceModeId === 'circuit' ? this.raceLapsOverride : undefined;
      this.raceState = createRaceState(
        this.raceTrackId,
        this.raceOpponentClass,
        this.playerCarId,
        undefined,
        lapsOverride,
        {
          modeId: this.raceModeId,
          difficulty: this.raceDifficulty,
          seriesRound: this.raceSeriesRound,
          seriesTotalRounds: this.raceSeriesTotalRounds,
          seriesPoints: this.raceSeriesPoints,
        }
      );
      this.raceStartGantryS = computeRaceStartGantryDistanceM(
        this.raceState.modeId,
        this.raceState.opponents
      );
      if (!this.showroomMode) {
        this.rebuildRaceGrid();
        this.rebuildRaceLandmarks(this.raceTrackId);
      }
    } else {
      this.releaseRaceAssets();
    }

    this.carS = 0;
    this.carLateral = isRace ? (this.raceModeId === 'drag' ? -2.4 : 0) : LANE_OFFSET;
    this.carYaw = 0;
    this.currentGradeRad = 0;
    this.raceLutBaseS = Number.NaN;
    this.lastRibbonUpdateS = Number.NaN;
    this.lastRibbonWrappedS = Number.NaN;
    this.lastWorldWrappedS = Number.NaN;
    this.lastRaceRibbonNormalsFrame = -100;
    this.foliageMatrixDirty = true;
    this.lastGrassUpdateS = Number.NaN;
    this.lastBiomePropsUpdateS = Number.NaN;
    this.lastSceneryUpdateS = Number.NaN;
    const car = CAR_PRESETS[this.playerCarId];
    this.vehicleDyn = createInitialVehicleDynamicsState(car);
    this.resetTireVfx();

    this.applyEnvironmentState();
    // Reapply the stored profile so race-only mobile budgets are enabled/removed
    // immediately when entering or leaving a race.
    if (this.lastGraphicsConfig) {
      this.applyGraphicsConfig(this.lastGraphicsConfig, true);
    }
  }

  respawnOnTrack(): void {
    const isRace = this.scenarioId === 'race';
    this.carLateral = isRace && this.raceModeId === 'drag' ? -2.4 : 0;
    this.carYaw = 0;
    this.vehicleDyn.latVelMs = 0;
    this.vehicleDyn.yawRateRadSec = 0;
    this.vehicleDyn.bodyRollRad = 0;
    this.vehicleDyn.bodyPitchRad = 0;
    this.vehicleDyn.isDrifting = false;
    this.vehicleDyn.driftAngleDeg = 0;
    this.lastRibbonUpdateS = Number.NaN;
    this.lastRibbonWrappedS = Number.NaN;
    this.lastWorldWrappedS = Number.NaN;
    this.lastGrassUpdateS = Number.NaN;
    this.lastBiomePropsUpdateS = Number.NaN;
    this.lastSceneryUpdateS = Number.NaN;
    this.raceLutBaseS = Number.NaN;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;
    const wrappedS = wrapLoopS(this.carS, loopLen);
    this.currentGradeRad = this.roadGradeAt(wrappedS);
    this.worldPivot.rotation.set(-this.currentGradeRad, 0, 0);
    this.worldRoot.position.set(-this.carLateral, -this.roadHeightAt(wrappedS), wrappedS);
  }

  setVehicleTechState(carId: CarId, driveMode: DriveModeId): void {
    this.playerCarId = carId;
    this.activeDriveMode = driveMode;
  }

  setHandlingPreset(preset: HandlingPresetId): void {
    this.handlingPreset = preset;
  }

  setExteriorCameraActive(active: boolean): void {
    this.exteriorCameraActive = active;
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

  private updateTextureAnisotropy(cap: number, groundOnly = false): void {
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
    applyCap(this.roadBumpTex);
    applyCap(this.roadNormalTex);
    applyCap(this.roadRoughnessTex);
    applyCap(this.roadAoTex);
    for (const tex of this.raceKerbTextures.values()) applyCap(tex);
    applyCap(this.grassTex);
    applyCap(this.mountainTex);
    applyCap(this.beachSandTex);
    applyCap(this.snowTex);
    applyCap(this.desertTex);
    applyCap(this.coastalTex);
    applyCap(this.urbanTex);
    for (const tex of this.bundledVisualTextures.values()) applyCap(tex);
    applyCap(this.gravelShoulderTex);
    applyCap(this.oceanTex);
    if (groundOnly) return;

    applyCap(this.startGantryTex);
    applyCap(this.rockTex);
    applyCap(this.rockBumpTex);
    applyCap(this.terrainBumpTex);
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
    applyCap(this.gantryTex);
    applyCap(this.sakuraTex);
    applyCap(this.bushTex);
    for (const sp of ALL_TREE_SPECIES) {
      applyCap(this.barkTextures?.[sp]);
      applyCap(this.barkBumpTextures?.[sp]);
      applyCap(this.foliageTextures?.[sp]);
    }
  }

  private syncGrassFlowerCounts(): void {
    const profile = this.activeBiomeProfile;
    const {bg} = this.getEffectiveBackgroundPreset();
    const grassPalette = getGrassPalette(bg.id, this.weatherId, this.showBuildingsActive);
    const allowGrass = Boolean(profile?.showGrassClumps && grassPalette.visible && this.graphicsGrassCap > 0);
    const allowFlowers = Boolean(profile?.showWildflowers && grassPalette.visible && this.graphicsFlowerCap > 0);

    if (this.grassInstancedMesh) {
      this.grassInstancedMesh.visible = allowGrass;
      this.grassInstancedMesh.count = allowGrass
        ? Math.min(
            this.graphicsGrassCap,
            Math.round(this.grassPlacements.length * (profile?.grassDensityScale ?? 1))
          )
        : 0;
    }
    if (this.flowerInstancedMesh) {
      this.flowerInstancedMesh.visible = allowFlowers;
      this.flowerInstancedMesh.count = allowFlowers
        ? Math.min(this.graphicsFlowerCap, this.flowerPlacements.length)
        : 0;
    }
  }

  private assignClosestCarShadows(count: number, maxCasters: number): void {
    const n = Math.min(count, this.carShadowAllowedScratch.length);
    for (let i = 0; i < n; i++) {
      this.carShadowAllowedScratch[i] = 0;
    }
    const budget = Math.max(0, Math.min(maxCasters, n));
    if (budget <= 0) return;
    // Greedy top-K closest selection without heap allocations (N <= 24)
    for (let k = 0; k < budget; k++) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < n; i++) {
        if (this.carShadowAllowedScratch[i] !== 0) continue;
        const d = this.carShadowDistScratch[i];
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      this.carShadowAllowedScratch[bestIdx] = k < 2 ? 2 : 1; // 2 = full car + wheel shadow, 1 = chassis shadow
    }
  }

  applyGraphicsConfig(cfg: ResolvedGraphicsConfig, isRuntimeAdaptation = false): void {
    this.lastGraphicsConfig = cfg;
    const isMobileRace = this.isMobileDevice && this.scenarioId === 'race';
    const raceBudget = isMobileRace ? MOBILE_RACE_RENDER_BUDGETS[cfg.tier] : null;
    const sceneryShadowsEnabled = cfg.sceneryShadowsEnabled && !isMobileRace;

    this.activeGraphicsTier = cfg.tier;
    this.syncSkylineInstanceCounts(cfg.tier);
    const facadeTextureResolutionChanged = this.syncArchitecturalFacadeTextureResolution();
    this.activeReflectionScale = clamp(cfg.reflectionScale ?? 1.0, 0.1, 1.0);
    this.shadowsEnabled = cfg.shadowsEnabled;
    this.shadowMapSizeOverride = cfg.shadowsEnabled ? cfg.shadowMapSize : 0;
    this.shadowDistanceM = raceBudget
      ? Math.min(cfg.shadowDistanceM, raceBudget.shadowDistanceM)
      : cfg.shadowDistanceM;
    this.propLodDistanceM = raceBudget
      ? Math.min(cfg.propLodDistanceM, raceBudget.propLodDistanceM)
      : cfg.propLodDistanceM;
    this.trafficLodDistanceM = raceBudget
      ? Math.min(cfg.trafficLodDistanceM, raceBudget.trafficLodDistanceM)
      : cfg.trafficLodDistanceM;
    this.farCullDistanceM = raceBudget
      ? Math.min(cfg.farCullDistanceM, raceBudget.farCullDistanceM)
      : cfg.farCullDistanceM;
    this.trafficUseClearcoat = cfg.trafficUseClearcoat;
    this.maxShadowCastingCars = Math.max(
      0,
      Math.min(cfg.maxShadowCastingCars ?? 4, raceBudget?.maxShadowCastingCars ?? Infinity)
    );
    this.tireVfxRatio = clamp(
      Math.min(cfg.tireVfxRatio ?? 1.0, raceBudget?.tireVfxRatio ?? 1.0),
      0.18,
      1.0
    );
    this.maxActiveSmokePuffs = Math.max(
      12,
      Math.round(NUM_TIRE_SMOKE_PUFFS * this.tireVfxRatio)
    );
    this.maxActiveSkidMarks = Math.max(
      18,
      Math.round(NUM_SKIDMARK_SEGMENTS * this.tireVfxRatio)
    );
    this.envSwayThrottleFrames = Math.max(1, cfg.envSwayThrottleFrames);
    this.foliageMatrixDirty = true;
    this.sceneryMatricesDirty = true;

    // During runtime adaptation, update only high-coverage road/ground textures so anisotropy drops without stall
    if (!isRuntimeAdaptation || cfg.maxAnisotropyCap !== this.lastAnisotropyCap) {
      this.updateTextureAnisotropy(cfg.maxAnisotropyCap, isRuntimeAdaptation);
    }

    if (this.skyShaderMat?.uniforms?.uCloudOctaves) {
      this.skyShaderMat.uniforms.uCloudOctaves.value = cfg.skyCloudOctaves;
    }

    this.graphicsGrassCap =
      cfg.grassCount <= 0
        ? 0
        : Math.min(
            this.grassPlacements.length,
            cfg.grassCount,
            raceBudget?.grassCount ?? Infinity
          );
    this.graphicsFlowerCap =
      cfg.flowerCount <= 0
        ? 0
        : Math.min(
            this.flowerPlacements.length,
            cfg.flowerCount,
            raceBudget?.flowerCount ?? Infinity
          );
    this.syncGrassFlowerCounts();
    if (this.grassInstancedMesh) {
      this.grassInstancedMesh.receiveShadow =
        (cfg.tier === 'high' || cfg.tier === 'ultra') &&
        cfg.shadowsEnabled &&
        sceneryShadowsEnabled &&
        cfg.shadowMapSize >= 1024;
    }
    if (this.flowerInstancedMesh) {
      this.flowerInstancedMesh.receiveShadow = false;
    }
    if (this.rainMesh) {
      this.rainMesh.count = Math.max(
        1,
        Math.round(
          NUM_RAIN_PARTICLES *
            clamp(Math.min(cfg.weatherParticleRatio, raceBudget?.weatherParticleRatio ?? 1), 0.14, 1)
        )
      );
    }
    if (this.snowMesh) {
      this.snowMesh.count = Math.max(
        1,
        Math.round(
          NUM_SNOW_PARTICLES *
            clamp(Math.min(cfg.weatherParticleRatio, raceBudget?.weatherParticleRatio ?? 1), 0.14, 1)
        )
      );
    }
    if (this.tireSmokeMesh) {
      this.tireSmokeMesh.count = this.maxActiveSmokePuffs;
      this.tireSmokeCursor %= this.maxActiveSmokePuffs;
    }
    if (this.skidMarkMesh) {
      this.skidMarkMesh.count = this.maxActiveSkidMarks;
      this.skidMarkCursor %= this.maxActiveSkidMarks;
    }
    if (this.roadMat && this.roadBumpTex) {
      const nextRoadBump = cfg.enableBumpMaps ? this.roadBumpTex : null;
      const roadBumpChanged = this.roadMat.bumpMap !== nextRoadBump;
      this.roadMat.bumpMap = nextRoadBump;
      this.roadMat.bumpScale = cfg.enableBumpMaps ? 0.045 : 0;
      if (roadBumpChanged) this.roadMat.needsUpdate = true;
    }
    if (this.terrainMat) {
      const nextBump = cfg.enableBumpMaps ? this.terrainBumpTex : null;
      const bumpChanged = this.terrainMat.bumpMap !== nextBump;
      this.terrainMat.bumpMap = nextBump;
      this.terrainMat.bumpScale = cfg.enableBumpMaps ? 0.14 : 0;
      if (bumpChanged) this.terrainMat.needsUpdate = true;
    }
    if (this.beachSandMat) {
      const nextBump = cfg.enableBumpMaps ? this.terrainBumpTex : null;
      const bumpChanged = this.beachSandMat.bumpMap !== nextBump;
      this.beachSandMat.bumpMap = nextBump;
      this.beachSandMat.bumpScale = cfg.enableBumpMaps ? 0.09 : 0;
      if (bumpChanged) this.beachSandMat.needsUpdate = true;
    }
    if (this.cliffMat) {
      const nextBump = cfg.enableBumpMaps ? this.rockBumpTex : null;
      const bumpChanged = this.cliffMat.bumpMap !== nextBump;
      this.cliffMat.bumpMap = nextBump;
      this.cliffMat.bumpScale = cfg.enableBumpMaps ? 0.26 : 0;
      if (bumpChanged) this.cliffMat.needsUpdate = true;
    }
    if (this.boulderMat) {
      const nextBump = cfg.enableBumpMaps ? this.rockBumpTex : null;
      const bumpChanged = this.boulderMat.bumpMap !== nextBump;
      this.boulderMat.bumpMap = nextBump;
      this.boulderMat.bumpScale = cfg.enableBumpMaps ? 0.2 : 0;
      if (bumpChanged) this.boulderMat.needsUpdate = true;
    }
    if (this.moundMat) {
      const nextBump = cfg.enableBumpMaps ? this.terrainBumpTex : null;
      const bumpChanged = this.moundMat.bumpMap !== nextBump;
      this.moundMat.bumpMap = nextBump;
      this.moundMat.bumpScale = cfg.enableBumpMaps ? 0.14 : 0;
      if (bumpChanged) this.moundMat.needsUpdate = true;
    }
    this.activeEnableBumpMaps = cfg.enableBumpMaps;
    this.refreshBundledVisualTextures();
    if (this.barkMaterials) {
      for (const sp of ALL_TREE_SPECIES) {
        const mat = this.barkMaterials[sp];
        if (!mat) continue;
        const bumpTex =
          cfg.enableBumpMaps && mat.map
            ? (this.barkBumpTextures[sp] ??= createBarkBumpTexture(sp, this.getActiveAnisotropy()))
            : null;
        const nextBump = cfg.enableBumpMaps ? bumpTex : null;
        const bumpChanged = mat.bumpMap !== nextBump;
        mat.bumpMap = nextBump;
        mat.bumpScale = cfg.enableBumpMaps ? 0.08 : 0;
        if (bumpChanged) mat.needsUpdate = true;
      }
    }

    const isHighTier = cfg.tier === 'high' || cfg.tier === 'ultra';
    const highShadowDetail =
      cfg.shadowsEnabled && isHighTier && sceneryShadowsEnabled && cfg.shadowMapSize >= 1024;
    const sceneryShadowActive = cfg.shadowsEnabled && sceneryShadowsEnabled;
    const propShadowActive =
      cfg.shadowsEnabled && cfg.propShadowDetail && cfg.shadowMapSize >= 1024 && !isMobileRace;
    if (this.guardrailSteelInstanced) {
      this.guardrailSteelInstanced.castShadow = propShadowActive;
      if (!isRuntimeAdaptation) this.guardrailSteelInstanced.receiveShadow = cfg.shadowsEnabled;
    }
    if (this.raceBarrierAccentInstanced) {
      this.raceBarrierAccentInstanced.castShadow = propShadowActive;
      if (!isRuntimeAdaptation) this.raceBarrierAccentInstanced.receiveShadow = cfg.shadowsEnabled;
    }
    if (this.lampPoleInstanced) {
      this.lampPoleInstanced.castShadow = propShadowActive;
      if (!isRuntimeAdaptation) this.lampPoleInstanced.receiveShadow = cfg.shadowsEnabled;
    }
    for (const bm of this.bushInstancedMeshes) {
      bm.castShadow = propShadowActive;
      if (!isRuntimeAdaptation) bm.receiveShadow = cfg.shadowsEnabled;
    }
    for (const pool of this.treeInstancedPools.values()) {
      pool.barkNear.castShadow = sceneryShadowActive;
      pool.foliageNear.castShadow = sceneryShadowActive;
      if (!isRuntimeAdaptation) {
        pool.barkNear.receiveShadow = highShadowDetail;
        pool.foliageNear.receiveShadow = highShadowDetail;
      }
    }
    const fullBldgShadow = sceneryShadowActive && propShadowActive;
    for (const bPool of this.bldgInstancedPools.values()) {
      bPool.facadeMesh.castShadow = sceneryShadowActive;
      bPool.storeMesh.castShadow = fullBldgShadow;
      bPool.trimMesh.castShadow = fullBldgShadow;
      bPool.roofMesh.castShadow = fullBldgShadow;
      if (!isRuntimeAdaptation) {
        bPool.facadeMesh.receiveShadow = cfg.shadowsEnabled;
        bPool.storeMesh.receiveShadow = cfg.shadowsEnabled;
        bPool.trimMesh.receiveShadow = highShadowDetail;
        bPool.roofMesh.receiveShadow = cfg.shadowsEnabled;
      }
    }
    if (this.cliffInstancedMesh) this.cliffInstancedMesh.castShadow = sceneryShadowActive;
    if (this.boulderInstancedMesh) {
      this.boulderInstancedMesh.castShadow = propShadowActive;
    }
    if (this.iceInstancedMesh) this.iceInstancedMesh.castShadow = sceneryShadowActive;

    const blobShadowOpacity = !cfg.shadowsEnabled
      ? 0.8
      : this.isMobileDevice
        ? 0.72
        : 0.62;
    if (this.trafficShadowMat) {
      this.trafficShadowMat.opacity = blobShadowOpacity;
    }
    if (this.raceSharedMats?.shadowMat instanceof THREE.MeshBasicMaterial) {
      this.raceSharedMats.shadowMat.opacity = blobShadowOpacity;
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
    const carEnvBoost = (this.weatherId === 'rain' ? 1.56 : 1.38) * this.activeReflectionScale;
    for (const car of this.trafficCars) {
      toggleClearcoat(car.bodyMat, wantClearcoat);
      car.bodyMat.envMapIntensity = carEnvBoost;
    }
    for (const rc of this.raceCars) {
      toggleClearcoat(rc.bodyMat, cfg.trafficUseClearcoat ? 0.95 : 0);
      rc.bodyMat.envMapIntensity = carEnvBoost;
    }
    if (facadeTextureResolutionChanged) {
      this.applyEnvironmentState();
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
    const surface = resolveTrackSurfaceInto(
      this.surfacePhysicsScratch,
      this.weatherId,
      this.carLateral,
      activeRoadHalfWidth,
      isRace
    );
    const out = this.surfaceModifiersScratch;
    out.surfaceGripMultiplier = surface.gripMultiplier * this.tireGripMultiplier;
    out.rollingResistanceMultiplier = surface.rollingResistanceMultiplier;
    out.driftSpeedScrubForceN = this.vehicleDyn.driftSpeedScrubForceN;
    return out;
  }

  setSpeedSensitiveSteering(enabled: boolean): void {
    this.speedSensitiveSteeringEnabled = enabled;
  }

  setShowroomMode(enabled: boolean, deferApply = false): void {
    this.showroomMode = enabled;
    const preset = SCENARIO_PRESETS[this.scenarioId];
    const isRace = this.scenarioId === 'race';
    if (enabled) {
      this.releaseRaceAssets();
    } else if (!deferApply && isRace && this.raceCars.length === 0) {
      this.rebuildRaceGrid();
      this.rebuildRaceLandmarks(this.raceTrackId);
    }
    this.worldPivot.visible = !enabled;
    this.weatherGroup.visible = !enabled;
    this.tutorialMarkersGroup.visible = !enabled && this.scenarioId === 'tutorial';
    this.raceGridGroup.visible = !enabled && isRace;
    this.raceStartGantry.visible = !enabled && isRace;
    this.raceCheckeredLine.visible = !enabled && isRace;
    this.raceGateGroup.visible = !enabled && isRace;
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
    if (!deferApply) {
      this.applyEnvironmentState();
    }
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

  setEnvironmentConfig(
    backgroundId: BackgroundId,
    timeOfDayId: TimeOfDayId,
    weatherId: WeatherId,
    applyNow = true
  ): void {
    this.backgroundId = backgroundId;
    this.timeOfDayId = timeOfDayId;
    this.weatherId = weatherId;
    if (applyNow) {
      this.applyEnvironmentState();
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
    this.activeTerrainVisualKind = profile.terrainKind;
    this.activeMoundVisualKind = profile.showSnowDrifts
      ? 'snow'
      : profile.showSandDunes
        ? 'desert'
        : 'grass';
    this.activeBeachVisualsEnabled = profile.isCoastal;
    this.biomePropsDirty = true;

    // 1. Road, shoulder & biome terrain textures
    if (this.scenarioId === 'race') {
      this.roadMat.map = this.getRaceRoadTextureForTrack(this.raceTrackId);
    }
    this.roadMat.color.setHex(profile.roadTintHex);
    this.roadMat.roughness = this.weatherId === 'rain' ? Math.max(0.28, weather.roadRoughness) : weather.roadRoughness;
    this.roadMat.metalness = this.weatherId === 'rain' ? 0.28 : 0.06;
    this.roadWetnessUniforms.uRoadWetness.value =
      this.weatherId === 'rain'
        ? 0.88
        : this.weatherId === 'fog'
          ? 0.30
          : this.weatherId === 'snow'
            ? 0.14
            : 0.0;
    this._roadSkyScratch.setHex(atm.hemiSkyHex);
    this.roadWetnessUniforms.uRoadSkyColor.value
      .setHex(atm.horizonHex)
      .lerp(this._roadSkyScratch, 0.45);
    this.roadMat.needsUpdate = true;

    this.shoulderMat.color.setHex(profile.shoulderTintHex);
    this.shoulderMat.roughness = profile.shoulderRoughness;
    this.shoulderMat.needsUpdate = true;

    const biomeModeIdx =
      profile.biomeKey === 'grass_forest'
        ? 0
        : profile.biomeKey === 'mountain'
          ? 1
          : profile.biomeKey === 'coastal'
            ? 2
            : profile.biomeKey === 'snow'
              ? 3
              : profile.biomeKey === 'desert'
                ? 4
                : 5;
    this.biomeSurfaceUniforms.uBiomeMode.value = biomeModeIdx;
    this.biomeSurfaceUniforms.uBiomeWetness.value =
      this.weatherId === 'rain' ? 0.9 : this.weatherId === 'fog' ? 0.34 : 0.0;
    this.biomeSurfaceUniforms.uBiomeSnow.value = profile.isSnowy ? 1.0 : 0.0;
    this.biomeSurfaceUniforms.uBiomeSkyColor.value
      .setHex(atm.horizonHex)
      .lerp(this._roadSkyScratch, 0.45);
    const biomeRoadHalfW =
      this.scenarioId === 'race' ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    this.biomeSurfaceUniforms.uBiomeShorelineX.value = biomeRoadHalfW + 6.5;

    const nextTerrainMap = this.ensureTerrainTexture(profile.terrainKind);
    if (this.terrainMat.map !== nextTerrainMap) {
      this.terrainMat.map = nextTerrainMap;
      this.terrainMat.needsUpdate = true;
    }
    if (profile.isCoastal) {
      const sandMap = this.ensureTerrainTexture('beach_sand');
      this.beachSandFallbackTex = sandMap;
      if (this.beachSandMat.map !== sandMap) {
        this.beachSandMat.map = sandMap;
        this.beachSandMat.needsUpdate = true;
      }
    }
    this.refreshBundledVisualTextures();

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
    if (showSkyline) {
      const skylineLight = computeSkylineLighting(atm.nightFactor, bg.id);
      const desiredSkylineMap = this.ensureSkylineFacadeTextures(skylineLight.litNight);
      const skylineEmissiveMap = skylineLight.litNight ? desiredSkylineMap : null;
      for (const mat of this.skylineTowerMats) {
        const mapChanged =
          mat.map !== desiredSkylineMap ||
          mat.emissiveMap !== skylineEmissiveMap ||
          this.lastSkylineLitState !== skylineLight.litNight;
        mat.map = desiredSkylineMap;
        mat.emissiveMap = skylineEmissiveMap;
        mat.emissiveIntensity = skylineLight.emissiveIntensity;
        if (mapChanged) mat.needsUpdate = true;
      }
      this.lastSkylineLitState = skylineLight.litNight;
    }

    const isCoastal = profile.isCoastal;
    const isCurvedCoastalRace =
      this.scenarioId === 'race' && !this.isStraightRaceMode();
    const activeRoadHalfWidth =
      this.scenarioId === 'race' ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    this.oceanMesh.visible = profile.showOcean && !showBuildings && !isCurvedCoastalRace;
    this.oceanMesh.position.set(activeRoadHalfWidth + 135.8, -0.46, 0);
    const waterTintHex =
      this.weatherId === 'rain' || this.weatherId === 'fog'
        ? 0x6b8e9b
        : raceEnv && raceEnv.showLake
          ? raceEnv.lakeColorHex
          : 0xffffff;
    this.oceanMat.color.setHex(waterTintHex);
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
    this.oceanShaderMat.uniforms.uShorelineX.value = activeRoadHalfWidth + 6.5;

    // 5. Roadside berms, buildings, sidewalks, biome trees, bushes, rocks, dunes, ice & streetlamp glow
    const useLitFacade = atm.nightFactor > 0.16 || atm.streetlampGlow >= 0.5;
    const facadeEmissive =
      atm.nightFactor > 0.35 ? 0.9 : atm.streetlampGlow >= 0.5 ? 0.34 : 0.0;
    this.lampBulbMat.emissiveIntensity = 0.2 + atm.streetlampGlow * 2.2;
    this.lampGroundPoolMat.opacity =
      atm.streetlampGlow >= 0.3 ? Math.min(0.42, (atm.streetlampGlow - 0.25) * 0.48) : 0;
    this.raceBarrierAccentMat.color.set(raceEnv ? raceEnv.kerbPrimaryHex : 0xdc2626);
    this.isRaceModeActive = this.scenarioId === 'race' && !this.showroomMode;

    if (showBuildings) {
      this.ensureUrbanFacadeTextures(useLitFacade);
      for (const pal of [
        'curtain_wall',
        'warm_brick',
        'limestone',
        'charcoal_modern',
      ] as BuildingFacadeKind[]) {
        const mat = this.bldgFacadeMats[pal];
        mat.emissiveIntensity = facadeEmissive;
        if (this.lastBuildingLitState !== useLitFacade) {
          mat.needsUpdate = true;
        }
      }
      this.bldgStorefrontMat.emissiveIntensity = useLitFacade ? facadeEmissive * 1.05 : 0.0;
      if (this.lastBuildingLitState !== useLitFacade) {
        this.bldgStorefrontMat.needsUpdate = true;
      }
      this.lastBuildingLitState = useLitFacade;
    }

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
    const leftWingGeo = this.outerWingGeoByMode[leftBermMode]!.left;
    const rightWingGeo = this.outerWingGeoByMode[rightBermMode]?.right ?? leftWingGeo;
    const rightBermMat = profile.isCoastal ? this.beachSandMat : this.terrainMat;

    for (const v of this.vergeSegments) {
      v.leftShoulder.visible = !showBuildings;
      v.rightShoulder.visible = !showBuildings;
      v.leftBerm.visible = !showBuildings;
      v.rightBerm.visible = !showBuildings;
      v.leftOuterWing.visible = !showBuildings;
      v.rightOuterWing.visible = !showBuildings && !isCoastal;
      if (v.leftBerm.geometry !== leftBermGeo) v.leftBerm.geometry = leftBermGeo;
      if (v.rightBerm.geometry !== rightBermGeo) v.rightBerm.geometry = rightBermGeo;
      if (v.leftOuterWing.geometry !== leftWingGeo) v.leftOuterWing.geometry = leftWingGeo;
      if (v.rightOuterWing.geometry !== rightWingGeo) v.rightOuterWing.geometry = rightWingGeo;
      if (v.rightBerm.material !== rightBermMat) v.rightBerm.material = rightBermMat;
      v.leftSidewalk.visible = showBuildings;
      v.rightSidewalk.visible = showBuildings && !isCoastal;
      v.leftUrbanWing.visible = showBuildings;
      v.rightUrbanWing.visible = showBuildings && !isCoastal;
    }

    if (this.raceRightBermRibbon) {
      if (this.raceRightBermRibbon.material !== rightBermMat) {
        this.raceRightBermRibbon.material = rightBermMat;
      }
      this.raceRightWingRibbon.visible = !isCoastal && !showBuildings;
      this.raceLakeRibbon.visible =
        this.scenarioId === 'race' && isCoastal && !showBuildings;
    }

    this.showBuildingsActive = showBuildings;
    this.showLampsActive = shouldShowRaceStreetlamps(
      Boolean(raceEnv),
      atm.nightFactor,
      this.weatherId
    );

    // Strict grass & wildflower rules (0 instances in Snow and Desert, respecting graphics tier cap!)
    const grassPalette = getGrassPalette(bg.id, this.weatherId, showBuildings);
    this.syncGrassFlowerCounts();

    const keepRaceTint = raceEnv && !profile.isSnowy && bg.id === raceEnv.backgroundId;
    this.grassMat.color.setHex(keepRaceTint ? raceEnv.grassTintHex : grassPalette.bladeTint);
    this.flowerMat.color.setHex(keepRaceTint ? raceEnv.flowerTintHex : grassPalette.flowerTint);

    const seasonFoliageTint = getFoliageSeasonTint(bg.id, this.weatherId);
    const useSakuraTex = keepRaceTint && raceEnv?.trackId === 'suzuka';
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
    this.sceneryMatricesDirty = true;
    const seenSpecies = new Set<TreeSpecies>();
    for (const t of this.treePlacementsMeta) {
      const blockedByOcean = isCoastal && t.side > 0;
      const blockedByBuilding =
        showBuildings && t.isCityBuildingRow && !t.isPrimary;
      const densityHash = ((t.index * 13 + (t.side > 0 ? 5 : 1)) % 100) / 100;
      const blockedByDensity =
        !showBuildings && densityHash >= profile.treeDensityScale;
      const visible = !blockedByOcean && !blockedByBuilding && !blockedByDensity;
      t.baseVisible = visible;
      if (!visible) continue;

      if (showBuildings && t.isPrimary) {
        t.effectiveY = 0.14;
        t.effectiveScale = t.ruralScale * 0.72;
      } else {
        const baseZ = this.sceneryPlots[t.plotIdx].baseZ;
        const worldS = baseZ - t.ruralZ;
        const absWorldLat = Math.abs(
          t.side * (activeRoadHalfWidth + 3.2) + t.ruralX
        );
        const bermMode = t.side < 0 ? leftBermMode : rightBermMode;
        const zPhase =
          (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
          this.segmentLength;
        t.effectiveY = evaluateBiomeBermHeight(
          absWorldLat,
          activeRoadHalfWidth,
          bermMode,
          zPhase
        );
        t.effectiveScale = t.ruralScale;
      }

      t.species = keepRaceTint
        ? getRaceTreeSpecies(raceEnv.trackId, t.index, t.side)
        : getTreeSpeciesForBiome(bg.id, t.index, t.side, this.weatherId);
      t.variant = (t.index + (t.isDeep ? 1 : 0)) % 2;
      seenSpecies.add(t.species);
    }
    for (const sp of seenSpecies) {
      this.ensureTreeSpeciesTextures(sp, sp === 'broadleaf' && Boolean(useSakuraTex));
    }

    for (const b of this.bushPlacementsMeta) {
      const blockedByBiome = !profile.showLeafyBushes;
      const blockedByOcean = isCoastal && b.side > 0;
      const blockedByUrban = showBuildings && !b.hasUrbanPlanter;
      const visible = !blockedByBiome && !blockedByOcean && !blockedByUrban;
      b.baseVisible = visible;
      if (!visible) continue;

      if (showBuildings && b.hasUrbanPlanter) {
        b.effectiveX = b.urbanX;
        b.effectiveY = b.urbanY;
        b.effectiveZ = b.urbanZ;
      } else {
        const baseZ = this.sceneryPlots[b.plotIdx].baseZ;
        const worldS = baseZ - b.ruralZ;
        const absWorldLat = Math.abs(
          b.side * (activeRoadHalfWidth + 3.2) + b.ruralX
        );
        const bermMode = b.side < 0 ? leftBermMode : rightBermMode;
        const zPhase =
          (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
          this.segmentLength;
        b.effectiveX = b.ruralX;
        b.effectiveY = evaluateBiomeBermHeight(
          absWorldLat,
          activeRoadHalfWidth,
          bermMode,
          zPhase
        );
        b.effectiveZ = b.ruralZ;
      }
    }

    // Biome instanced scenery pools (cliffs, natural boulders, dunes/snowdrifts, ice crystals, desert agaves)
    this.cliffMat.color.setHex(profile.cliffTintHex);
    this.boulderMat.color.setHex(profile.boulderTintHex);
    const moundTex =
      this.bundledVisualTexturesEnabled
        ? this.bundledVisualTextures.get(`terrain-${this.activeMoundVisualKind}`) ??
          this.ensureTerrainTexture(this.activeMoundVisualKind)
        : this.ensureTerrainTexture(this.activeMoundVisualKind);
    if (this.moundMat.map !== moundTex) {
      this.moundMat.map = moundTex;
      this.moundMat.needsUpdate = true;
    }
    this.moundMat.color.setHex(
      profile.showSnowDrifts ? 0xf6faff : profile.showSandDunes ? 0xf2dac1 : 0xd0e6bc
    );

    this.cliffInstancedMesh.visible = !showBuildings && profile.showMountainCliffs;
    this.cliffLodInstancedMesh.visible = this.cliffInstancedMesh.visible;
    this.boulderInstancedMesh.visible = !showBuildings && profile.showBoulders;
    this.boulderLodInstancedMesh.visible = this.boulderInstancedMesh.visible;
    this.moundInstancedMesh.visible =
      !showBuildings && (profile.showSnowDrifts || profile.showSandDunes || profile.showRollingHills);
    this.iceInstancedMesh.visible = !showBuildings && profile.showIceCrystals;
    this.agaveInstancedMesh.visible = !showBuildings && profile.showDesertCacti;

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
    const weatherSurface = resolveCarWeatherSurfaceState(
      this.weatherId,
      bg.id,
      this.showroomMode
    );
    updateCarWeatherUniforms(this.carWeatherUniforms, weatherSurface);
    const carEnvBoost = (this.weatherId === 'rain' ? 1.56 : 1.38) * this.activeReflectionScale;

    for (const car of this.trafficCars) {
      car.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      car.headlightPool.visible = showPools;
      car.bodyMat.envMapIntensity = carEnvBoost;
    }
    for (const rc of this.raceCars) {
      rc.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      rc.headlightPool.visible = showPools;
      rc.bodyMat.envMapIntensity = carEnvBoost;
    }

    this.rainMesh.visible = !this.showroomMode && this.weatherId === 'rain';
    this.snowMesh.visible = !this.showroomMode && this.weatherId === 'snow';

    if (this.sceneRef) {
      const bgHex = this.showroomMode ? 0x04060b : atm.horizonHex;
      const fogHex = this.showroomMode ? 0x05080f : atm.fogColorHex;
      const fogDensity = this.showroomMode ? 0.015 : atm.fogDensity;
      if (this.sceneRef.background instanceof THREE.Color) {
        this.sceneRef.background.setHex(bgHex);
      } else {
        this.sceneRef.background = new THREE.Color(bgHex);
      }
      if (this.sceneRef.fog instanceof THREE.FogExp2) {
        this.sceneRef.fog.color.setHex(fogHex);
        this.sceneRef.fog.density = fogDensity;
      } else {
        this.sceneRef.fog = new THREE.FogExp2(fogHex, fogDensity);
      }
    }
    this.lastRibbonUpdateS = Number.NaN;
    this.lastRibbonWrappedS = Number.NaN;
    this.lastWorldWrappedS = Number.NaN;
  }

  private updateSunShadowConfig(atm: EffectiveAtmosphere, bgId: BackgroundId = this.backgroundId): void {
    const cfg = computeSunShadowLightConfig({
      backgroundId: bgId,
      weatherId: this.weatherId,
      nightFactor: atm.nightFactor,
      sunDirection: atm.sunDirection,
      solarElevationDeg: atm.solarElevationDeg,
      isShowroomMode: this.showroomMode,
      isSoftwareGl:
        this.softwareGl ||
        (this.activeGraphicsTier !== 'high' && this.activeGraphicsTier !== 'ultra'),
      isMobile: this.isMobileDevice,
      shadowMapSizeOverride: this.shadowMapSizeOverride,
      shadowDistanceM: this.shadowDistanceM,
    });

    this.activeShadowFrustumW = cfg.frustumHalfWidth;
    this.activeShadowFrustumH = cfg.frustumHalfHeight;
    this.activeShadowBasePos = [cfg.position[0], cfg.position[1], cfg.position[2]];
    this.activeShadowBaseTarget = [cfg.target[0], cfg.target[1], cfg.target[2]];
    this.activeShadowSunDir = [cfg.direction[0], cfg.direction[1], cfg.direction[2]];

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
    if (this.showroomMode && !playing) {
      return;
    }
    this.lastPlayerSpeedMs = playing ? speedMs : 0;
    this.trafficHonkToastCooldown = Math.max(0, this.trafficHonkToastCooldown - dt);
    this.trafficHonkAudioCooldown = Math.max(0, this.trafficHonkAudioCooldown - dt);
    this.skyShaderMat.uniforms.uTime.value = this.skyClock;
    if (this.oceanMesh.visible) {
      this.oceanShaderMat.uniforms.uTime.value = this.skyClock;
    }
    if (this.weatherId === 'rain') {
      this.carWeatherUniforms.uCarWeatherTime.value += dt;
      this.roadWetnessUniforms.uRoadRainTime.value += dt;
    }

    const isRace = this.scenarioId === 'race';
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;
    const activePreset = handlingPreset ?? this.handlingPreset;
    const activeCar = CAR_PRESETS[this.playerCarId];

    // 1. Step rigid-body vehicle dynamics, weight transfer, combined-slip & drifting
    if (playing) {
      const stepParams = this.vehicleStepParamsScratch;
      stepParams.car = activeCar;
      stepParams.carId = this.playerCarId;
      stepParams.driveMode = drivetrain?.driveMode ?? this.activeDriveMode;
      stepParams.handlingPreset = activePreset;
      stepParams.weatherId = this.weatherId;
      stepParams.speedMs = speedMs;
      stepParams.steer = steer;
      stepParams.throttle = inputs?.throttle ?? 0;
      stepParams.brake = inputs?.brake ?? 0;
      stepParams.handbrake = inputs?.handbrake ?? false;
      stepParams.clutchSlipRpm = drivetrain?.clutchSlipRpm;
      stepParams.wheelTorqueNm = drivetrain?.wheelTorqueNm;
      stepParams.downforceKg = drivetrain?.downforceKg;
      stepParams.tireConditionPct = drivetrain?.tireConditionPct;
      stepParams.tireTempC = drivetrain?.tireTempC;
      stepParams.tcsEnabled = drivetrain?.tcsEnabled ?? true;
      stepParams.carLateral = this.carLateral;
      stepParams.roadHalfWidth = activeRoadHalfWidth;
      stepParams.isRace = isRace;
      stepParams.speedSensitiveSteering = this.speedSensitiveSteeringEnabled;
      stepParams.tireGripScale = this.tireGripMultiplier;
      stepParams.driftStrength = this.driftStrength;
      stepParams.dt = dt;
      stepVehicleDynamics(this.vehicleDyn, stepParams);

      if (Math.abs(speedMs) > 0.001 || Math.abs(this.vehicleDyn.latVelMs) > 0.02) {
        this.carYaw = clamp(
          this.carYaw + this.vehicleDyn.yawRateRadSec * dt,
          -0.82,
          0.82
        );
        const trackCurv =
          isRace && !this.isStraightRaceMode()
            ? sampleRaceTrackCurvature(this.carS, this.raceTrackId)
            : 0;
        if (
          Math.abs(steer) < 0.03 &&
          !this.vehicleDyn.isDrifting &&
          Math.abs(speedMs) > 1.5 &&
          (!isRace || Math.abs(trackCurv) < 0.0025)
        ) {
          const steerKinematics = computeRoadSteerKinematicsInto(
            this.steerKinematicsScratch,
            steer,
            speedMs,
            this.playerCarId,
            this.activeDriveMode,
            isRace,
            this.speedSensitiveSteeringEnabled,
            this.steeringSensitivity
          );
          const dampScale = isRace ? 0.35 : 1.0;
          this.carYaw *= Math.exp(-steerKinematics.stabilityDampRate * dampScale * dt);
        }

        const forwardDs =
          (Math.cos(this.carYaw) * speedMs + Math.sin(this.carYaw) * this.vehicleDyn.latVelMs) *
          dt;
        if (isRace) {
          this.carYaw = clamp(this.carYaw + trackCurv * forwardDs, -0.82, 0.82);
          if (this.raceState.raceFinished) {
            // Smoothly straighten heading & absorb residual slide while auto-braking to a halt after finish
            this.carYaw *= Math.exp(-3.8 * dt);
            this.vehicleDyn.latVelMs *= Math.exp(-5.0 * dt);
            this.vehicleDyn.yawRateRadSec *= Math.exp(-6.0 * dt);
          }
        }
        const lateralDx =
          (-Math.sin(this.carYaw) * speedMs + Math.cos(this.carYaw) * this.vehicleDyn.latVelMs) *
          dt;
        this.carS += forwardDs;
        const barrier = resolveBarrierInteractionInto(
          this.barrierInteractionScratch,
          this.carLateral,
          lateralDx,
          this.carYaw,
          isRace ? activeRoadHalfWidth - 0.12 : activeRoadHalfWidth - 0.25,
          this.vehicleDyn,
          speedMs,
          dt
        );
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
    const wrappedJumped =
      !Number.isFinite(this.lastWorldWrappedS) ||
      Math.abs(wrappedS - this.lastWorldWrappedS) > 0.5;
    this.lastWorldWrappedS = wrappedS;
    if (isRace && !this.isStraightRaceMode()) {
      this.buildRaceCurveLut(wrappedS);
    }
    const carY = this.roadHeightAt(wrappedS);
    this.currentGradeRad = this.roadGradeAt(wrappedS);

    const visualPitch =
      playing && !this.exteriorCameraActive
        ? clamp(this.vehicleDyn.bodyPitchRad, -0.048, 0.048)
        : 0;
    const visualRoll =
      playing && !this.exteriorCameraActive
        ? clamp(this.vehicleDyn.bodyRollRad, -0.065, 0.065)
        : 0;
    this.worldPivot.rotation.set(-this.currentGradeRad - visualPitch, -this.carYaw, visualRoll);
    this.worldRoot.position.set(-this.carLateral, -carY, wrappedS);

    // Lock directional sun frustum to shadow-map texel grid so shadows never shimmer/crawl while driving
    if (
      this.shadowsEnabled &&
      this.sunLight.castShadow &&
      this.shadowMapResolution > 0 &&
      !this.showroomMode
    ) {
      const shadowOffset = computeTexelSnappedShadowOffset({
        worldShiftX: -this.carLateral,
        worldShiftY: -carY,
        worldShiftZ: wrappedS,
        sunDirection: this.activeShadowSunDir,
        frustumHalfWidth: this.activeShadowFrustumW,
        frustumHalfHeight: this.activeShadowFrustumH,
        mapSize: this.shadowMapResolution,
        out: this.shadowOffsetScratch,
      });
      const sx = shadowOffset[0];
      const sy = shadowOffset[1];
      const sz = shadowOffset[2];
      this.sunLight.position.set(
        this.activeShadowBasePos[0] + sx,
        this.activeShadowBasePos[1] + sy,
        this.activeShadowBasePos[2] + sz
      );
      this.sunLight.target.position.set(
        this.activeShadowBaseTarget[0] + sx,
        this.activeShadowBaseTarget[1] + sy,
        this.activeShadowBaseTarget[2] + sz
      );
      this.sunLight.target.updateMatrixWorld();
    }

    const {raceEnv} = this.getEffectiveBackgroundPreset();
    const isCoastal = raceEnv
      ? raceEnv.showLake
      : BACKGROUND_PRESETS[this.backgroundId].horizonMode === 'coastal_ocean';

    // 2. Wrap road & verge segments (or continuous curved track ribbons in Race mode)
    const useRaceRibbons = isRace && !this.showroomMode && !this.showBuildingsActive;
    if (this.raceRibbonGroup.visible !== useRaceRibbons) {
      this.raceRibbonGroup.visible = useRaceRibbons;
    }
    if (useRaceRibbons) {
      this.roadSegmentInstances.visible = false;
      for (let i = 0; i < this.vergeSegments.length; i++) {
        const group = this.vergeSegments[i].group;
        if (group.visible) group.visible = false;
      }
      this.updateRaceTrackRibbons(wrappedS, isCoastal);
    } else {
      const maxSegAheadM = Math.min(this.farCullDistanceM + 24, isRace ? 260 : 320);
      this.roadSegmentInstances.visible = true;
      for (let i = 0; i < this.vergeSegments.length; i++) {
        const segZ = i * this.segmentLength;
        let relZ: number;
        if (isRace) {
          relZ = wrapCorridorRel(segZ, this.carS, 480, 80);
        } else {
          relZ = segZ - wrappedS;
          if (relZ < -LOOP_LENGTH_M * 0.35) relZ += LOOP_LENGTH_M;
          if (relZ > LOOP_LENGTH_M * 0.65) relZ -= LOOP_LENGTH_M;
        }
        const vergeSeg = this.vergeSegments[i];
        const segVisible = relZ >= -38 && relZ <= maxSegAheadM;
        if (vergeSeg.group.visible !== segVisible) {
          vergeSeg.group.visible = segVisible;
        }

        _dummy.scale.set(this.roadSegmentScaleX, 1, 1);
        if (!segVisible) {
          _dummy.scale.setScalar(0);
        } else {
          const worldS = wrappedS + relZ;
          const h = this.roadHeightAt(worldS);
          const g = this.roadGradeAt(worldS);

          if (isRace) {
            const frame = this.evaluateRaceCurveFrame(relZ, wrappedS);
            _dummy.position.set(frame.x, h + 0.02, -wrappedS + frame.z);
            _dummy.rotation.set(g, -frame.yaw, 0, 'YXZ');
            vergeSeg.group.position.set(frame.x, h, -wrappedS + frame.z);
            vergeSeg.group.rotation.set(g, -frame.yaw, 0, 'YXZ');
          } else {
            _dummy.position.set(0, h + 0.02, -worldS);
            _dummy.rotation.set(g, 0, 0);
            vergeSeg.group.position.set(0, h, -worldS);
            vergeSeg.group.rotation.set(g, 0, 0);
          }
        }
        _dummy.updateMatrix();
        this.roadSegmentInstances.setMatrixAt(i, _dummy.matrix);
      }
      this.roadSegmentInstances.instanceMatrix.needsUpdate = true;
      this.roadSegmentInstances.computeBoundingSphere();
    }

    // Wrap 3D grass clumps & meadow wildflowers smoothly using monotonic carS so lap crossings never pop
    const activeGrassCount = this.grassInstancedMesh.count;
    const activeFlowerCount = this.flowerInstancedMesh.count;
    const grassMoved =
      wrappedJumped ||
      !Number.isFinite(this.lastGrassUpdateS) ||
      Math.abs(this.carS - this.lastGrassUpdateS) >= 0.08;
    const swayMod =
      playing && Math.abs(speedMs) < 0.08
        ? Math.max(3, this.envSwayThrottleFrames * 2)
        : this.envSwayThrottleFrames;
    const swayTick = playing && this.frameCounter % swayMod === 0;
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

    const wrapPosS = isRace ? this.carS : wrappedS;

    if (this.grassInstancedMesh.visible && activeGrassCount > 0 && shouldAnimateFoliage) {
      const grassWindAmp = this.weatherId === 'rain' ? 0.16 : 0.07;
      for (let i = 0; i < activeGrassCount; i++) {
        const p = this.grassPlacements[i];
        const rel = wrapCorridorRel(p.relS, wrapPosS, GRASS_CORRIDOR_M, GRASS_BEHIND_M);
        const fade =
          isCoastal && p.side > 0
            ? 0
            : computeDistanceFadeScale(rel, -1.2, -4.5, maxGrassAheadM - 10, maxGrassAheadM);
        if (fade <= 0.001) {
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
        _dummy.scale.set(p.scaleX * fade, p.scaleY * fade, p.scaleX * fade);
        _dummy.updateMatrix();
        this.grassInstancedMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.grassInstancedMesh.instanceMatrix.needsUpdate = true;
      this.grassInstancedMesh.computeBoundingSphere();
    }

    if (this.flowerInstancedMesh.visible && activeFlowerCount > 0 && shouldAnimateFoliage) {
      for (let i = 0; i < activeFlowerCount; i++) {
        const p = this.flowerPlacements[i];
        const rel = wrapCorridorRel(p.relS, wrapPosS, GRASS_CORRIDOR_M, GRASS_BEHIND_M);
        const fade =
          isCoastal && p.side > 0
            ? 0
            : computeDistanceFadeScale(rel, -1.2, -4.5, maxGrassAheadM - 10, maxGrassAheadM);
        if (fade <= 0.001) {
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
        _dummy.scale.setScalar(p.scaleY * fade);
        _dummy.updateMatrix();
        this.flowerInstancedMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.flowerInstancedMesh.instanceMatrix.needsUpdate = true;
      this.flowerInstancedMesh.computeBoundingSphere();
    }

    // Wrap biome scenery instanced pools (cliffs, boulders, dunes/snowdrifts, ice crystals, agaves)
    const shouldUpdateBiomeProps =
      this.biomePropsDirty ||
      wrappedJumped ||
      !Number.isFinite(this.lastBiomePropsUpdateS) ||
      Math.abs(this.carS - this.lastBiomePropsUpdateS) >= 0.35;
    if (shouldUpdateBiomeProps) {
      this.biomePropsDirty = false;
      this.lastBiomePropsUpdateS = this.carS;
      this.updateBiomeInstancedPool(
        this.cliffInstancedMesh,
        this.cliffPlacements,
        wrappedS,
        wrapPosS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.55,
        CLIFF_CLEARANCE,
        this.cliffLodInstancedMesh
      );
      this.updateBiomeInstancedPool(
        this.boulderInstancedMesh,
        this.boulderPlacements,
        wrappedS,
        wrapPosS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        false,
        8.5,
        0.18,
        BOULDER_CLEARANCE,
        this.boulderLodInstancedMesh
      );
      this.updateBiomeInstancedPool(
        this.moundInstancedMesh,
        this.moundPlacements,
        wrappedS,
        wrapPosS,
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
        wrapPosS,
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
        wrapPosS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        true,
        0,
        0.02,
        AGAVE_CLEARANCE
      );
    }

    // Wrap scenery props, trees, bushes & buildings cleanly via pooled InstancedMeshes
    const treeSwayMod =
      playing && Math.abs(speedMs) < 0.08
        ? Math.max(3, this.envSwayThrottleFrames * 2)
        : this.envSwayThrottleFrames;
    const runTreeSway = playing && this.frameCounter % treeSwayMod === 0;
    const sceneryMoved =
      this.sceneryMatricesDirty ||
      wrappedJumped ||
      !Number.isFinite(this.lastSceneryUpdateS) ||
      Math.abs(this.carS - this.lastSceneryUpdateS) >= 0.05;
    if (sceneryMoved || runTreeSway) {
      this.sceneryMatricesDirty = false;
      if (sceneryMoved) {
        this.lastSceneryUpdateS = this.carS;
      }
      this.updatePooledScenery(
        wrappedS,
        activeRoadHalfWidth,
        isRace,
        isCoastal,
        sceneryMoved,
        runTreeSway
      );
    }

    const isHighTier =
      this.activeGraphicsTier === 'high' || this.activeGraphicsTier === 'ultra';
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
        const racePlayer = this.racePlayerInputScratch;
        racePlayer.s = this.carS;
        racePlayer.lateral = this.carLateral;
        racePlayer.speedMs = speedMs;
        racePlayer.driftAngleDeg = drivetrain?.driftAngleDeg;
        racePlayer.isDrifting = drivetrain?.isDrifting;
        racePlayer.lastShiftQuality = drivetrain?.lastShiftQuality;
        racePlayer.gear = drivetrain?.gear;
        stepRaceFlow(this.raceState, racePlayer, dt);
      }

      // Align Checkered Start/Finish line at s = 0 (exact lap & spawn boundary) and overhead 5-light gantry ahead
      const maxLandmarkAheadM = Math.min(260, Math.max(150, this.farCullDistanceM + 25));
      const lineRel = signedWrappedDelta(0, wrappedS, loopLen);
      const lineInView = lineRel >= -40 && lineRel <= maxLandmarkAheadM;
      if (this.raceCheckeredLine.visible !== lineInView) {
        this.raceCheckeredLine.visible = lineInView;
      }
      if (lineInView) {
        const lFrame = this.evaluateRaceCurveFrame(lineRel, wrappedS);
        const lineY = this.roadHeightAt(0);
        this.raceCheckeredLine.position.set(lFrame.x, lineY + 0.05, -wrappedS + lFrame.z);
        this.raceCheckeredLine.rotation.set(this.roadGradeAt(0), -lFrame.yaw, 0, 'YXZ');
      }

      const gantryS = this.raceStartGantryS;
      const gantryRel = signedWrappedDelta(gantryS, wrappedS, loopLen);
      const gantryInView = gantryRel >= -40 && gantryRel <= maxLandmarkAheadM;
      if (this.raceStartGantry.visible !== gantryInView) {
        this.raceStartGantry.visible = gantryInView;
      }
      if (gantryInView) {
        const gFrame = this.evaluateRaceCurveFrame(gantryRel, wrappedS);
        const gantryY = this.roadHeightAt(gantryS);
        this.raceStartGantry.position.set(gFrame.x, gantryY, -wrappedS + gFrame.z);
        this.raceStartGantry.rotation.set(this.roadGradeAt(gantryS), -gFrame.yaw, 0, 'YXZ');
      }

      // Update 5 starting gantry lights only when hex changes (red sequence -> green Go flash -> checkered celebration or red fail flash)
      const celebrateOnFinish = this.raceState.raceFinished && !this.raceState.raceFailed;
      const failedOnFinish = this.raceState.raceFinished && this.raceState.raceFailed;
      const goFlashActive = this.raceState.raceStarted && this.raceState.goBannerTimerSec > 0;
      for (let i = 0; i < this.raceLightMats.length; i++) {
        const nextHex = celebrateOnFinish
          ? Math.floor(this.skyClock * 8 + i) % 2 === 0
            ? 0xfacc15
            : 0x10b981
          : failedOnFinish
            ? Math.floor(this.skyClock * 6 + i) % 2 === 0
              ? 0xef4444
              : 0x7f1d1d
            : !this.raceState.raceStarted && i < this.raceState.lightsLit
              ? 0xef4444
              : goFlashActive
                ? 0x22c55e
                : 0x2b1111;
        if (this.raceLightCachedHex[i] !== nextHex) {
          this.raceLightCachedHex[i] = nextHex;
          this.raceLightMats[i].color.setHex(nextHex);
        }
      }

      // Position & animate circuit-specific trackside landmarks
      const landmarkAnimLimit = Math.max(95, this.propLodDistanceM * 1.3);
      for (const lm of this.raceLandmarks) {
        const rel = signedWrappedDelta(lm.s, wrappedS, loopLen);
        const visible = rel >= -50 && rel <= maxLandmarkAheadM;
        if (lm.group.visible !== visible) {
          lm.group.visible = visible;
        }
        if (!visible) continue;
        const lFrame = this.evaluateRaceCurveFrame(rel, wrappedS);
        const worldS = wrappedS + rel;
        let bermOffsetY = 0;
        if (lm.alignBermGround && Math.abs(lm.lat) > RACE_ROAD_HALF_WIDTH_M + 1.5) {
          const bermMode = lm.lat < 0 ? this.activeBermModeLeft : this.activeBermModeRight;
          const zPhase =
            (((worldS % this.segmentLength) + this.segmentLength) % this.segmentLength) /
            this.segmentLength;
          bermOffsetY = evaluateBiomeBermHeight(
            Math.abs(lm.lat),
            RACE_ROAD_HALF_WIDTH_M,
            bermMode,
            zPhase
          );
        }
        lm.group.position.set(
          lFrame.x + lm.lat * Math.cos(lFrame.yaw),
          this.roadHeightAt(worldS) + bermOffsetY,
          -wrappedS + lFrame.z + lm.lat * Math.sin(lFrame.yaw)
        );
        const rotY = -lFrame.yaw + (lm.baseYaw ?? 0);
        if (lm.alignGrade) {
          lm.group.rotation.set(this.roadGradeAt(worldS), rotY, 0, 'YXZ');
        } else {
          lm.group.rotation.set(0, rotY, 0);
        }
        if (lm.spinTarget && lm.spinSpeed && rel <= landmarkAnimLimit) {
          lm.spinTarget.rotation.z += lm.spinSpeed * dt;
        }
      }

      // Position pooled 3D mode gate arches (use linear progress distance for linear-goal modes)
      const isLinearGateMode =
        this.raceModeId === 'sprint' ||
        this.raceModeId === 'drag' ||
        this.raceModeId === 'checkpoint_rush' ||
        this.raceModeId === 'speed_trap' ||
        this.raceModeId === 'last_car_standing';
      const activeGates = this.raceState.gates;
      for (let gi = 0; gi < this.raceGatePool.length; gi++) {
        const slot = this.raceGatePool[gi];
        const gData = activeGates[gi];
        if (!gData || (gData.cleared && gData.kind !== 'drift' && gData.kind !== 'finish')) {
          if (slot.group.visible) slot.group.visible = false;
          continue;
        }
        const rel = isLinearGateMode
          ? gData.distanceM - this.raceState.playerProgressM
          : signedWrappedDelta(gData.wrappedS, wrappedS, loopLen);
        const visible = rel >= -20 && rel <= maxLandmarkAheadM;
        if (slot.group.visible !== visible) {
          slot.group.visible = visible;
        }
        if (!visible) continue;
        const gFrame = this.evaluateRaceCurveFrame(rel, wrappedS);
        const worldS = wrappedS + rel;
        slot.group.position.set(gFrame.x, this.roadHeightAt(worldS), -wrappedS + gFrame.z);
        slot.group.rotation.set(this.roadGradeAt(worldS), -gFrame.yaw, 0, 'YXZ');
        const pulse = Math.floor(this.skyClock * 6 + gi) % 2 === 0;
        const colorHex =
          gData.kind === 'speed_trap'
            ? 0xf59e0b
            : gData.kind === 'drift'
              ? 0xe879f9
              : gData.kind === 'knockout'
                ? 0xf97316
                : gData.kind === 'finish'
                  ? (pulse ? 0xfacc15 : 0x10b981)
                  : 0x38bdf8;
        if (slot.lastBannerHex !== colorHex) {
          slot.lastBannerHex = colorHex;
          slot.bannerMat.color.setHex(colorHex);
        }
        const b0Hex = pulse ? colorHex : 0xffffff;
        const b1Hex = pulse ? 0xffffff : colorHex;
        if (slot.lastB0Hex !== b0Hex) {
          slot.lastB0Hex = b0Hex;
          slot.beaconMats[0].color.setHex(b0Hex);
        }
        if (slot.lastB1Hex !== b1Hex) {
          slot.lastB1Hex = b1Hex;
          slot.beaconMats[1].color.setHex(b1Hex);
        }
      }

      // Animate 3D checkered-flag confetti & trackside pyrotechnic sparks upon race finish (tier-scaled count)
      if (this.raceCelebrationGroup.visible !== celebrateOnFinish) {
        this.raceCelebrationGroup.visible = celebrateOnFinish;
      }
      if (celebrateOnFinish) {
        this.celebrationClock += dt;
        const confettiLimit = isHighTier
          ? NUM_CONFETTI_PARTICLES
          : Math.max(18, Math.round(NUM_CONFETTI_PARTICLES * 0.45));
        const sparkLimit = isHighTier
          ? NUM_SPARK_PARTICLES
          : Math.max(12, Math.round(NUM_SPARK_PARTICLES * 0.45));
        this.confettiMesh.count = confettiLimit;
        this.sparkMesh.count = sparkLimit;

        for (let i = 0; i < confettiLimit; i++) {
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

        for (let i = 0; i < sparkLimit; i++) {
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

      // Pre-rank visible shadow-eligible AI race cars so closest maxShadowCastingCars cast crisp shadows
      const raceCount = this.raceCars.length;
      for (let i = 0; i < raceCount; i++) {
        const agent = this.raceState.opponents[i];
        if (!agent || agent.eliminated) {
          this.carShadowDistScratch[i] = Infinity;
          continue;
        }
        const renderRel = signedWrappedDelta(agent.s, wrappedS, loopLen);
        this.carShadowRelScratch[i] = renderRel;
        const eligible =
          this.shadowsEnabled &&
          renderRel >= -12 &&
          renderRel <= this.shadowDistanceM;
        this.carShadowDistScratch[i] = eligible ? Math.abs(renderRel) : Infinity;
      }
      this.assignClosestCarShadows(raceCount, this.maxShadowCastingCars);

      // Position & animate each AI race competitor with distance LOD & shadow culling
      const sirenPhase = Math.floor(this.skyClock * 9) % 2 === 0;
      const sirenChanged = this.lastSirenPhase !== sirenPhase;
      this.lastSirenPhase = sirenPhase;
      for (let i = 0; i < raceCount; i++) {
        const rc = this.raceCars[i];
        const agent = this.raceState.opponents[i];
        if (!agent || agent.eliminated) {
          if (rc.group.visible) rc.group.visible = false;
          continue;
        }
        rc.collisionCooldown = Math.max(0, rc.collisionCooldown - dt);

        if (sirenChanged && rc.pursuerRedMat && rc.pursuerBlueMat) {
          rc.pursuerRedMat.color.setHex(sirenPhase ? 0xef4444 : 0x3b0d0d);
          rc.pursuerBlueMat.color.setHex(sirenPhase ? 0x0f1f4a : 0x3b82f6);
        }

        const renderRel = this.carShadowRelScratch[i];
        const carLod = evaluateObjectLod({
          relS: renderRel,
          behindCullM: this.exteriorCameraActive ? 30 : 22,
          shadowBehindM: 12,
          shadowDistanceM: this.shadowDistanceM,
          lodDistanceM: this.trafficLodDistanceM,
          cullDistanceM: this.farCullDistanceM,
          shadowsAllowed: this.shadowsEnabled && this.carShadowAllowedScratch[i] > 0,
        });
        if (rc.group.visible !== carLod.visible) {
          rc.group.visible = carLod.visible;
        }
        if (!carLod.visible) continue;

        const isNearCar = carLod.detail === 'near';
        if (rc.lastNearDetail !== isNearCar) {
          rc.lastNearDetail = isNearCar;
          for (const dm of rc.detailMeshes) {
            dm.visible = isNearCar;
          }
        }
        if (rc.lastCastShadow !== carLod.castShadow) {
          rc.lastCastShadow = carLod.castShadow;
          for (const sc of rc.shadowCasters) {
            sc.castShadow = carLod.castShadow;
          }
        }
        const castSecondary =
          !this.isMobileDevice &&
          carLod.castShadow &&
          isHighTier &&
          this.carShadowAllowedScratch[i] === 2 &&
          this.maxShadowCastingCars >= 4;
        if (rc.lastSecondaryCastShadow !== castSecondary) {
          rc.lastSecondaryCastShadow = castSecondary;
          for (const ssc of rc.secondaryShadowCasters) {
            ssc.castShadow = castSecondary;
          }
        }
        const nextHeadVis = this.trafficShowHeadlightPools && renderRel <= 75;
        if (rc.lastHeadlightVisible !== nextHeadVis) {
          rc.lastHeadlightVisible = nextHeadVis;
          rc.headlightPool.visible = nextHeadVis;
        }

        const nextBrakeEmissive = agent.braking
          ? this.trafficActiveBrakeEmissive
          : this.trafficIdleBrakeEmissive;
        if (rc.lastBrakeEmissive !== nextBrakeEmissive) {
          rc.lastBrakeEmissive = nextBrakeEmissive;
          rc.brakeMat.emissiveIntensity = nextBrakeEmissive;
        }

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
          this.raceState.raceStarted &&
          !this.raceState.raceFinished &&
          Math.abs(renderRel) < 3.9 &&
          Math.abs(this.carLateral - agent.laneX) < 1.78
        ) {
          const dx = this.carLateral - agent.laneX;
          const absDx = Math.abs(dx);
          const absRel = Math.abs(renderRel);
          const overlapX = 1.82 - absDx;
          const overlapS = 3.95 - absRel;
          const maxTrackLat = activeRoadHalfWidth - 0.35;

          if (overlapX > 0 && overlapX < overlapS * 0.55) {
            const pushDir = dx >= 0 ? 1 : -1;
            this.carLateral = clamp(
              this.carLateral + pushDir * overlapX * 0.55,
              -maxTrackLat,
              maxTrackLat
            );
            agent.laneX = clamp(agent.laneX - pushDir * overlapX * 0.45, -4.8, 4.8);
            this.carYaw = clamp(this.carYaw + pushDir * 0.045, -0.82, 0.82);
            this.vehicleDyn.latVelMs =
              pushDir * Math.max(1.2, Math.abs(this.vehicleDyn.latVelMs));
            if (rc.collisionCooldown <= 0) {
              rc.collisionCooldown = 0.75;
              this.callbacks.onCollision({
                severity: 'scrape',
                speedRetainFactor: 0.9,
                opponentName: agent.racerName,
              });
            }
          } else {
            const playerAhead = renderRel <= 0;
            const sep = clamp(overlapS * 0.52, 0.25, 2.2);
            if (playerAhead) {
              this.carS += sep * 0.45;
              applyRaceOpponentLongitudinalCorrection(agent, -sep * 0.55, loopLen);
              agent.currentSpeedMs = Math.max(4, agent.currentSpeedMs * 0.78);
            } else {
              this.carS -= sep * 0.55;
              applyRaceOpponentLongitudinalCorrection(agent, sep * 0.45, loopLen);
              agent.currentSpeedMs = Math.min(
                agent.topSpeedMs * 1.05,
                Math.max(agent.currentSpeedMs, Math.abs(speedMs) * 0.9)
              );
            }
            if (rc.collisionCooldown <= 0) {
              rc.collisionCooldown = 0.85;
              this.callbacks.onCollision({
                severity: 'bump',
                speedRetainFactor: playerAhead ? 0.92 : 0.76,
                opponentName: agent.racerName,
              });
            }
          }
        }
      }
    } else {
      this.raceCelebrationGroup.visible = false;
      this.raceGateGroup.visible = false;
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
      const trafficPlayer = this.trafficPlayerScratch;
      trafficPlayer.s = wrappedS;
      trafficPlayer.lateral = this.carLateral;
      trafficPlayer.speedMs = playing ? speedMs : 0;
      trafficPlayer.brakeLight = playerBrakeLight;
      trafficPlayer.turnSignal = playerTurnSignal;
      trafficPlayer.honking = playerHonking;
      const trafficRules = this.trafficRulesScratch;
      trafficRules.scenarioId = this.scenarioId;
      trafficRules.hasTrafficLights = scenarioRules.hasTrafficLights;
      trafficRules.hasStopSigns = scenarioRules.hasStopSigns;
      stepTrafficFlow(
        agents,
        this.trafficSignals,
        this.stopZonesScratch,
        trafficPlayer,
        trafficRules,
        dt
      );

      const blinkOn = Math.floor(this.skyClock * 4.8) % 2 === 0;
      const beamPulse = Math.floor(this.skyClock * 7.5) % 2 === 0;

      for (let i = 0; i < activeCars.length; i++) {
        const car = activeCars[i];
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
        this.carShadowRelScratch[i] = renderRel;
        const eligible =
          this.shadowsEnabled &&
          renderRel >= -12 &&
          renderRel <= this.shadowDistanceM;
        this.carShadowDistScratch[i] = eligible ? Math.abs(renderRel) : Infinity;
      }
      this.assignClosestCarShadows(activeCars.length, this.maxShadowCastingCars);

      for (let i = 0; i < activeCars.length; i++) {
        const car = activeCars[i];
        const agent = car.agent;
        const renderRel = this.carShadowRelScratch[i];

        const carLod = evaluateObjectLod({
          relS: renderRel,
          behindCullM: 22,
          shadowBehindM: 12,
          shadowDistanceM: this.shadowDistanceM,
          lodDistanceM: this.trafficLodDistanceM,
          cullDistanceM: this.farCullDistanceM,
          shadowsAllowed: this.shadowsEnabled && this.carShadowAllowedScratch[i] > 0,
        });
        if (car.lastVisible !== carLod.visible) {
          car.lastVisible = carLod.visible;
          car.group.visible = carLod.visible;
        }
        if (!carLod.visible) continue;

        const isNearCar = carLod.detail === 'near';
        if (car.lastNearDetail !== isNearCar) {
          car.lastNearDetail = isNearCar;
          for (const dm of car.detailMeshes) {
            dm.visible = isNearCar;
          }
        }
        if (car.lastCastShadow !== carLod.castShadow) {
          car.lastCastShadow = carLod.castShadow;
          for (const sc of car.shadowCasters) {
            sc.castShadow = carLod.castShadow;
          }
        }
        const castSecondary =
          !this.isMobileDevice &&
          carLod.castShadow &&
          isHighTier &&
          this.carShadowAllowedScratch[i] === 2 &&
          this.maxShadowCastingCars >= 4;
        if (car.lastSecondaryCastShadow !== castSecondary) {
          car.lastSecondaryCastShadow = castSecondary;
          for (const ssc of car.secondaryShadowCasters) {
            ssc.castShadow = castSecondary;
          }
        }
        const nextHeadVis = this.trafficShowHeadlightPools && renderRel <= 75;
        if (car.lastHeadlightVisible !== nextHeadVis) {
          car.lastHeadlightVisible = nextHeadVis;
          car.headlightPool.visible = nextHeadVis;
        }

        // Dynamic brake lights, high-beam warning flash & amber turn/hazard signals
        const nextBrakeEmissive = agent.braking
          ? this.trafficActiveBrakeEmissive
          : this.trafficIdleBrakeEmissive;
        if (car.lastBrakeEmissive !== nextBrakeEmissive) {
          car.lastBrakeEmissive = nextBrakeEmissive;
          car.brakeMat.emissiveIntensity = nextBrakeEmissive;
        }
        const nextHeadEmissive =
          agent.flashBeamTimerSec > 0 && beamPulse
            ? this.trafficHeadlightBase + 3.4
            : this.trafficHeadlightBase;
        if (car.lastHeadEmissive !== nextHeadEmissive) {
          car.lastHeadEmissive = nextHeadEmissive;
          car.headMat.emissiveIntensity = nextHeadEmissive;
        }

        const leftBlink =
          blinkOn &&
          (agent.signalIntent === 'left' || agent.signalIntent === 'hazard');
        const rightBlink =
          blinkOn &&
          (agent.signalIntent === 'right' || agent.signalIntent === 'hazard');
        const nextLeftEmissive = leftBlink ? 3.2 : 0.0;
        const nextRightEmissive = rightBlink ? 3.2 : 0.0;
        if (car.lastLeftSigEmissive !== nextLeftEmissive) {
          car.lastLeftSigEmissive = nextLeftEmissive;
          car.leftSigMat.emissiveIntensity = nextLeftEmissive;
        }
        if (car.lastRightSigEmissive !== nextRightEmissive) {
          car.lastRightSigEmissive = nextRightEmissive;
          car.rightSigMat.emissiveIntensity = nextRightEmissive;
        }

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
    if (this.weatherGroup.visible && this.weatherId === 'rain') {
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
    } else if (this.weatherGroup.visible && this.weatherId === 'snow') {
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

    const smokeLimit = this.maxActiveSmokePuffs;
    const skidLimit = this.maxActiveSkidMarks;

    if (isSlipping) {
      const slipFactor = clamp((slipDeg - 3) / 20 + (drivetrain?.tractionSlip ? 0.45 : 0), 0.25, 1.0);
      this.tireSmokeEmitAcc += dt * (18 + slipFactor * 26) * this.tireVfxRatio;
      while (this.tireSmokeEmitAcc >= 1) {
        this.tireSmokeEmitAcc -= 1;
        for (const wheelSide of [-0.82, 0.82]) {
          const base = this.tireSmokeCursor * 6;
          this.tireSmokeCursor = (this.tireSmokeCursor + 1) % smokeLimit;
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
          this.skidMarkCursor = (this.skidMarkCursor + 1) % skidLimit;
          slot.s = wrappedS;
          slot.lat = this.carLateral + Math.cos(this.carYaw) * wheelSide;
          slot.yaw = this.carYaw;
          slot.opacity = clamp(0.35 + slipFactor * 0.65, 0.25, 1);
        }
      }
    }

    let anySmoke = false;
    for (let i = 0; i < smokeLimit; i++) {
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
      const scale = (0.42 + life * 2.05) * (1 - life * 0.35);
      _dummy.position.set(
        this.tireSmokeState[base],
        this.tireSmokeState[base + 1],
        this.tireSmokeState[base + 2]
      );
      _dummy.rotation.set(0, life * 1.45 + (i & 3) * 0.4, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.tireSmokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.tireSmokeMesh.count = smokeLimit;
    this.tireSmokeMesh.visible = anySmoke;
    if (anySmoke) {
      this.tireSmokeMesh.instanceMatrix.needsUpdate = true;
    }

    let anySkids = false;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;
    for (let i = 0; i < skidLimit; i++) {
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
      const grade = this.roadGradeAt(worldS);
      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
        _dummy.position.set(
          frame.x + m.lat * Math.cos(frame.yaw),
          h,
          -wrappedS + frame.z + m.lat * Math.sin(frame.yaw)
        );
        _dummy.rotation.set(grade, -frame.yaw - m.yaw, 0, 'YXZ');
      } else {
        _dummy.position.set(m.lat, h, -worldS);
        _dummy.rotation.set(grade, -m.yaw, 0, 'YXZ');
      }
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.skidMarkMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMarkMesh.count = skidLimit;
    this.skidMarkMesh.visible = anySkids && !this.showroomMode;
    if (anySkids) {
      this.skidMarkMesh.instanceMatrix.needsUpdate = true;
    }
    this.tireVfxWasActive = isSlipping || anySmoke || anySkids;
  }

  private updatePooledScenery(
    wrappedS: number,
    activeRoadHalfWidth: number,
    isRace: boolean,
    isCoastal: boolean,
    staticChanged: boolean,
    runTreeSway: boolean
  ): void {
    const numPlots = this.sceneryPlots.length;
    const finalizePool = (m: THREE.InstancedMesh, count: number) => {
      m.count = count;
      m.visible = count > 0;
      if (count > 0) {
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
      }
    };

    if (!staticChanged) {
      // Stationary / micro-delta sway-only fast path: skip guardrails, lamps, buildings, pits, boxes, bushes & LOD1 trees.
      if (!runTreeSway) return;
      for (const pool of this.treeInstancedPools.values()) {
        pool.nearCount = 0;
      }
      for (let ti = 0; ti < this.treePlacementsMeta.length; ti++) {
        const t = this.treePlacementsMeta[ti];
        if (!t.baseVisible || !this.plotVisibleScratch[t.plotIdx]) continue;
        const rel = this.sceneryPlots[t.plotIdx].currentRel;
        const treeFade = computeDistanceFadeScale(
          rel,
          -18,
          -28,
          this.farCullDistanceM - 14,
          this.farCullDistanceM
        );
        if (treeFade <= 0.001) continue;
        if (rel > this.propLodDistanceM) continue;

        const px = this.plotXScratch[t.plotIdx];
        const py = this.plotYScratch[t.plotIdx];
        const pz = this.plotZScratch[t.plotIdx];
        const pyaw = this.plotYawScratch[t.plotIdx];
        const cosY = this.plotCosScratch[t.plotIdx];
        const sinY = this.plotSinScratch[t.plotIdx];

        const lx = this.showBuildingsActive && t.isPrimary ? -t.side * 0.85 : t.ruralX;
        const lz = t.ruralZ;
        const wx = px + lx * cosY + lz * sinY;
        const wy = py + t.effectiveY;
        const wz = pz - lx * sinY + lz * cosY;

        if (rel >= -12) {
          const sway = computeTreeWindSwayInto(this.treeSwayScratch, this.skyClock, t.swayPhase, this.weatherId);
          this.treeSwayOffsets[ti * 2] = sway.rotX;
          this.treeSwayOffsets[ti * 2 + 1] = sway.rotZ;
        }
        const pool = this.treeInstancedPools.get(`${t.species}:${t.variant}`);
        if (!pool) continue;

        _dummy.position.set(wx, wy, wz);
        _dummy.rotation.set(
          this.treeSwayOffsets[ti * 2],
          pyaw + t.baseYaw,
          this.treeSwayOffsets[ti * 2 + 1],
          'YXZ'
        );
        _dummy.scale.setScalar(t.effectiveScale * treeFade);
        _dummy.updateMatrix();
        const idx = pool.nearCount++;
        pool.barkNear.setMatrixAt(idx, _dummy.matrix);
        pool.foliageNear.setMatrixAt(idx, _dummy.matrix);
      }
      for (const pool of this.treeInstancedPools.values()) {
        finalizePool(pool.barkNear, pool.nearCount);
        finalizePool(pool.foliageNear, pool.nearCount);
      }
      return;
    }

    let railSteelCount = 0;
    let railReflCount = 0;
    let raceBarrierCount = 0;
    let lampPoleCount = 0;
    let lampBulbCount = 0;
    let lampPoolCount = 0;
    let treePitCount = 0;
    let shrubBoxCount = 0;
    let treeShadowCount = 0;

    this.bushPoolCounts[0] = 0;
    this.bushPoolCounts[1] = 0;
    for (const pool of this.treeInstancedPools.values()) {
      pool.nearCount = 0;
      pool.lodCount = 0;
    }
    for (const bPool of this.bldgInstancedPools.values()) {
      bPool.count = 0;
    }

    const showLampPools = this.showLampsActive && this.lampGroundPoolMat.opacity > 0.02;

    for (let pi = 0; pi < numPlots; pi++) {
      const plot = this.sceneryPlots[pi];
      let rel: number;
      if (isRace) {
        rel = wrapCorridorRel(plot.baseZ, this.carS, 480, 80);
      } else {
        rel = plot.baseZ - wrappedS;
        if (rel < -80) rel += LOOP_LENGTH_M;
        if (rel > LOOP_LENGTH_M - 80) rel -= LOOP_LENGTH_M;
      }
      plot.currentRel = rel;

      const visible = rel >= -28 && rel <= this.farCullDistanceM;
      this.plotVisibleScratch[pi] = visible;
      if (!visible) continue;

      const worldS = wrappedS + rel;
      const h = this.roadHeightAt(worldS);
      const lat = plot.side * (activeRoadHalfWidth + 3.2);
      let px: number;
      let pz: number;
      let pyaw: number;
      let cosY: number;
      let sinY: number;
      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(rel, wrappedS);
        cosY = Math.cos(-frame.yaw);
        sinY = Math.sin(-frame.yaw);
        px = frame.x + lat * cosY;
        pz = -wrappedS + frame.z - lat * sinY;
        pyaw = -frame.yaw;
      } else {
        px = lat;
        pz = -worldS;
        pyaw = 0;
        cosY = 1;
        sinY = 0;
      }
      this.plotXScratch[pi] = px;
      this.plotYScratch[pi] = h;
      this.plotZScratch[pi] = pz;
      this.plotYawScratch[pi] = pyaw;
      this.plotCosScratch[pi] = cosY;
      this.plotSinScratch[pi] = sinY;

      const sideRotY = pyaw + (plot.side > 0 ? 0 : Math.PI);

      if (!this.showBuildingsActive) {
        const railPitchX = computeSlopeAlignedSideRotX(
          this.roadGradeAt(worldS),
          plot.side
        );
        _dummy.position.set(px, h, pz);
        _dummy.rotation.set(railPitchX, sideRotY, 0, 'YXZ');
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.guardrailSteelInstanced.setMatrixAt(railSteelCount++, _dummy.matrix);
        if (rel <= this.propLodDistanceM) {
          this.guardrailReflInstanced.setMatrixAt(railReflCount++, _dummy.matrix);
        }
        if (
          this.isRaceModeActive &&
          rel <= Math.max(this.propLodDistanceM * 1.65, this.farCullDistanceM * 0.85)
        ) {
          this.raceBarrierAccentInstanced.setMatrixAt(raceBarrierCount++, _dummy.matrix);
        }
      }

      if (this.showLampsActive) {
        _dummy.position.set(px, h, pz);
        _dummy.rotation.set(0, sideRotY, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.lampPoleInstanced.setMatrixAt(lampPoleCount++, _dummy.matrix);

        const lx = -plot.side * 1.15;
        _dummy.position.set(px + lx * cosY, h + 5.28, pz - lx * sinY);
        _dummy.rotation.set(0, pyaw, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.lampBulbInstanced.setMatrixAt(lampBulbCount++, _dummy.matrix);

        if (showLampPools && rel <= this.propLodDistanceM) {
          _dummy.position.set(px + lx * cosY, h + 0.03, pz - lx * sinY);
          _dummy.rotation.set(0, pyaw, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          this.lampGroundPoolInstanced.setMatrixAt(lampPoolCount++, _dummy.matrix);
        }
      }

      if (
        plot.hasBuilding &&
        this.showBuildingsActive &&
        !(isCoastal && plot.side > 0)
      ) {
        const bPool = this.bldgInstancedPools.get(plot.bldgKey);
        if (bPool && bPool.count < bPool.facadeMesh.instanceMatrix.count) {
          const lx = plot.side * (3.25 + plot.bldgWidthX * 0.5);
          _dummy.position.set(px + lx * cosY, h + 0.1, pz - lx * sinY);
          _dummy.rotation.set(0, sideRotY, 0);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          const idx = bPool.count++;
          bPool.facadeMesh.setMatrixAt(idx, _dummy.matrix);
          bPool.storeMesh.setMatrixAt(idx, _dummy.matrix);
          bPool.trimMesh.setMatrixAt(idx, _dummy.matrix);
          bPool.roofMesh.setMatrixAt(idx, _dummy.matrix);
        }
      }
    }

    // Trees (Near + LOD1 instanced pools with smooth distance scaling and throttled wind sway)
    for (let ti = 0; ti < this.treePlacementsMeta.length; ti++) {
      const t = this.treePlacementsMeta[ti];
      if (!t.baseVisible || !this.plotVisibleScratch[t.plotIdx]) continue;
      const rel = this.sceneryPlots[t.plotIdx].currentRel;
      const treeFade = computeDistanceFadeScale(
        rel,
        -18,
        -28,
        this.farCullDistanceM - 14,
        this.farCullDistanceM
      );
      if (treeFade <= 0.001) continue;

      const isLod1 = rel > this.propLodDistanceM;
      const px = this.plotXScratch[t.plotIdx];
      const py = this.plotYScratch[t.plotIdx];
      const pz = this.plotZScratch[t.plotIdx];
      const pyaw = this.plotYawScratch[t.plotIdx];
      const cosY = this.plotCosScratch[t.plotIdx];
      const sinY = this.plotSinScratch[t.plotIdx];

      const lx = this.showBuildingsActive && t.isPrimary ? -t.side * 0.85 : t.ruralX;
      const lz = t.ruralZ;
      const wx = px + lx * cosY + lz * sinY;
      const wy = py + t.effectiveY;
      const wz = pz - lx * sinY + lz * cosY;

      if (this.showBuildingsActive && t.isPrimary && treePitCount < numPlots) {
        _dummy.position.set(wx, wy + 0.04, wz);
        _dummy.rotation.set(0, pyaw, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.treePitRimInstanced.setMatrixAt(treePitCount, _dummy.matrix);
        _dummy.position.set(wx, wy + 0.045, wz);
        _dummy.updateMatrix();
        this.treePitSoilInstanced.setMatrixAt(treePitCount, _dummy.matrix);
        treePitCount++;
      } else if (!this.showBuildingsActive && !isLod1) {
        _dummy.position.set(wx, wy + 0.035, wz);
        _dummy.rotation.set(0, pyaw + t.baseYaw, 0);
        _dummy.scale.setScalar(t.effectiveScale * treeFade);
        _dummy.updateMatrix();
        this.treeShadowInstancedMesh.setMatrixAt(treeShadowCount++, _dummy.matrix);
      }

      if (runTreeSway && !isLod1 && rel >= -12) {
        const sway = computeTreeWindSwayInto(this.treeSwayScratch, this.skyClock, t.swayPhase, this.weatherId);
        this.treeSwayOffsets[ti * 2] = sway.rotX;
        this.treeSwayOffsets[ti * 2 + 1] = sway.rotZ;
      }
      const swayX = isLod1 ? 0 : this.treeSwayOffsets[ti * 2];
      const swayZ = isLod1 ? 0 : this.treeSwayOffsets[ti * 2 + 1];

      const pool = this.treeInstancedPools.get(`${t.species}:${t.variant}`);
      if (!pool) continue;

      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(swayX, pyaw + t.baseYaw, swayZ, 'YXZ');
      _dummy.scale.setScalar(t.effectiveScale * treeFade);
      _dummy.updateMatrix();
      if (isLod1) {
        const idx = pool.lodCount++;
        pool.barkLod.setMatrixAt(idx, _dummy.matrix);
        pool.foliageLod.setMatrixAt(idx, _dummy.matrix);
      } else {
        const idx = pool.nearCount++;
        pool.barkNear.setMatrixAt(idx, _dummy.matrix);
        pool.foliageNear.setMatrixAt(idx, _dummy.matrix);
      }
    }

    // Bushes & urban shrub planters with smooth distance fade
    const bushMaxDist = this.propLodDistanceM * 1.15;
    for (let bi = 0; bi < this.bushPlacementsMeta.length; bi++) {
      const b = this.bushPlacementsMeta[bi];
      if (!b.baseVisible || !this.plotVisibleScratch[b.plotIdx]) continue;
      const rel = this.sceneryPlots[b.plotIdx].currentRel;
      const bushFade = computeDistanceFadeScale(
        rel,
        -14,
        -22,
        bushMaxDist - 12,
        bushMaxDist
      );
      if (bushFade <= 0.001) continue;

      const px = this.plotXScratch[b.plotIdx];
      const py = this.plotYScratch[b.plotIdx];
      const pz = this.plotZScratch[b.plotIdx];
      const pyaw = this.plotYawScratch[b.plotIdx];
      const cosY = this.plotCosScratch[b.plotIdx];
      const sinY = this.plotSinScratch[b.plotIdx];

      if (this.showBuildingsActive && b.hasUrbanPlanter && shrubBoxCount < numPlots) {
        const bx = px + b.urbanX * cosY + b.urbanZ * sinY;
        const bz = pz - b.urbanX * sinY + b.urbanZ * cosY;
        _dummy.position.set(bx, py + 0.26, bz);
        _dummy.rotation.set(0, pyaw, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.shrubBoxRimInstanced.setMatrixAt(shrubBoxCount, _dummy.matrix);
        this.shrubBoxSoilInstanced.setMatrixAt(shrubBoxCount, _dummy.matrix);
        shrubBoxCount++;
      }

      const wx = px + b.effectiveX * cosY + b.effectiveZ * sinY;
      const wy = py + b.effectiveY;
      const wz = pz - b.effectiveX * sinY + b.effectiveZ * cosY;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(0, pyaw + b.yaw, 0);
      _dummy.scale.setScalar(b.scale * bushFade);
      _dummy.updateMatrix();
      const idx = this.bushPoolCounts[b.variant]++;
      this.bushInstancedMeshes[b.variant].setMatrixAt(idx, _dummy.matrix);
    }

    finalizePool(this.guardrailSteelInstanced, railSteelCount);
    finalizePool(this.guardrailReflInstanced, railReflCount);
    finalizePool(this.raceBarrierAccentInstanced, raceBarrierCount);
    finalizePool(this.lampPoleInstanced, lampPoleCount);
    finalizePool(this.lampBulbInstanced, lampBulbCount);
    finalizePool(this.lampGroundPoolInstanced, lampPoolCount);
    finalizePool(this.treePitRimInstanced, treePitCount);
    finalizePool(this.treePitSoilInstanced, treePitCount);
    finalizePool(this.shrubBoxRimInstanced, shrubBoxCount);
    finalizePool(this.shrubBoxSoilInstanced, shrubBoxCount);
    finalizePool(this.treeShadowInstancedMesh, treeShadowCount);

    for (let v = 0; v < this.bushInstancedMeshes.length; v++) {
      finalizePool(this.bushInstancedMeshes[v], this.bushPoolCounts[v]);
    }
    for (const pool of this.treeInstancedPools.values()) {
      finalizePool(pool.barkNear, pool.nearCount);
      finalizePool(pool.foliageNear, pool.nearCount);
      finalizePool(pool.barkLod, pool.lodCount);
      finalizePool(pool.foliageLod, pool.lodCount);
    }
    for (const bPool of this.bldgInstancedPools.values()) {
      finalizePool(bPool.facadeMesh, bPool.count);
      finalizePool(bPool.storeMesh, bPool.count);
      finalizePool(bPool.trimMesh, bPool.count);
      finalizePool(bPool.roofMesh, bPool.count);
    }
  }

  releaseRaceAssets(): void {
    this.clearRaceLandmarks();
    this.lastRibbonUpdateS = Number.NaN;
    this.lastRibbonWrappedS = Number.NaN;
    this.lastWorldWrappedS = Number.NaN;
    this.lastGrassUpdateS = Number.NaN;
    this.lastBiomePropsUpdateS = Number.NaN;
    this.lastSceneryUpdateS = Number.NaN;
    this.raceLutBaseS = Number.NaN;
    this.raceRibbonGroup.visible = false;
    this.raceGateGroup.visible = false;
    this.raceCheckeredLine.visible = false;
    this.raceStartGantry.visible = false;
    this.raceCelebrationGroup.visible = false;
    this.raceGridGroup.visible = false;
    for (const k of this.aiPrevSpeeds.keys()) {
      if (k.startsWith('race_')) {
        this.aiPrevSpeeds.delete(k);
      }
    }
    for (const entry of this.raceCars) {
      entry.group.removeFromParent();
      entry.bodyMat.dispose();
      entry.caliperMat.dispose();
      entry.headMat.dispose();
      entry.brakeMat.dispose();
      entry.pursuerRedMat?.dispose();
      entry.pursuerBlueMat?.dispose();
    }
    this.raceCars = [];
    if (this.racePursuerBarGeos) {
      this.racePursuerBarGeos.base.dispose();
      this.racePursuerBarGeos.pod.dispose();
      this.racePursuerBarGeos = null;
    }
    for (const bundle of this.raceGeoCache.values()) {
      bundle.geoSet.bodyGeo.dispose();
      bundle.geoSet.glassGeo.dispose();
      bundle.geoSet.trimGeo.dispose();
      bundle.geoSet.chromeGeo.dispose();
      bundle.geoSet.headlightGeo.dispose();
      bundle.geoSet.taillightGeo.dispose();
      bundle.geoSet.leftSignalGeo.dispose();
      bundle.geoSet.rightSignalGeo.dispose();
      bundle.frontWheelGeos.tireGeo.dispose();
      bundle.frontWheelGeos.rimGeo.dispose();
      bundle.frontWheelGeos.brakeGeo.dispose();
      bundle.frontWheelGeos.caliperGeo.dispose();
      bundle.rearWheelGeos.tireGeo.dispose();
      bundle.rearWheelGeos.rimGeo.dispose();
      bundle.rearWheelGeos.brakeGeo.dispose();
      bundle.rearWheelGeos.caliperGeo.dispose();
      bundle.mergedPlates?.dispose();
      bundle.mergedRotors?.dispose();
      bundle.mergedCalipers?.dispose();
    }
    this.raceGeoCache.clear();
    if (
      this.roadMat.map &&
      this.roadMat.map !== this.roadTexRace &&
      this.roadMat.map !== this.roadTex2Lane &&
      this.roadMat.map !== this.roadTex3Lane
    ) {
      this.roadMat.map =
        this.scenarioId === 'highway'
          ? this.roadTex3Lane
          : this.scenarioId === 'race'
            ? this.roadTexRace
            : this.roadTex2Lane;
      this.roadMat.needsUpdate = true;
    }
    for (const tex of this.raceKerbTextures.values()) {
      if (tex !== this.roadTexRace) tex.dispose();
    }
    this.raceKerbTextures.clear();
  }

  dispose(): void {
    this.releaseRaceAssets();
    this.bundledVisualTexturesEnabled = false;
    this.bundledVisualTextureTier = null;
    for (const texture of this.bundledVisualTextures.values()) texture.dispose();
    this.bundledVisualTextures.clear();
    this.pendingBundledVisualTextureKeys.clear();
    this.bundledVisualTextureLoader = null;
    for (const m of this.disposableInstancedMeshes) m.dispose();
    this.skylineTierInstanceCounts.clear();
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    this.roadTex2Lane.dispose();
    this.roadTex3Lane.dispose();
    this.roadTexRace.dispose();
    this.startGantryTex.dispose();
    this.checkeredTex.dispose();
    this.grassTex.dispose();
    this.mountainTex?.dispose();
    this.beachSandTex?.dispose();
    this.snowTex?.dispose();
    this.desertTex?.dispose();
    this.coastalTex?.dispose();
    this.urbanTex?.dispose();
    this.rockTex.dispose();
    this.rockBumpTex.dispose();
    this.terrainBumpTex.dispose();
    this.gravelShoulderTex.dispose();
    this.sidewalkTex.dispose();
    this.roofGravelTex.dispose();
    this.facadeDayTex?.dispose();
    this.facadeNightTex?.dispose();
    this.storefrontDayTex?.dispose();
    this.storefrontNightTex?.dispose();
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
    this.tireSmokeTex.dispose();
    this.skidMarkTex.dispose();
    this.stopSignTex.dispose();
    this.roadStopTextTex.dispose();
    this.carTireTex?.dispose();
    this.carRotorTex?.dispose();
    this.carCarbonTex?.dispose();
    this.carPaintNormalTex?.dispose();
    this.sakuraTex?.dispose();
    this.bushTex.dispose();
    for (const sp of ALL_TREE_SPECIES) {
      this.barkTextures[sp]?.dispose();
      this.barkBumpTextures[sp]?.dispose();
      this.foliageTextures[sp]?.dispose();
    }
  }
}
