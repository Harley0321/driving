import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {DEFAULT_CAR_ID, SCENARIO_PRESETS, WEATHER_PRESETS} from '../constants';
import {clamp} from '../sim/drivetrain';
import type {
  BackgroundId,
  CarId,
  CarPreset,
  RaceOpponentClass,
  RaceTelemetrySnapshot,
  RaceTrackId,
  ScenarioId,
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
  createBarkTexture,
  createBuildingFacadeTexture,
  createCheckeredLineTexture,
  createContactShadowTexture,
  createFoliageTexture,
  createHeadlightPoolTexture,
  createHighwayGantryTexture,
  createLicensePlateTexture,
  createOceanWaterTexture,
  createRaceRoadTexture,
  createRoadStopTextTexture,
  createRoadTexture,
  createSkyDomeShaderMaterial,
  createStartGantryTexture,
  createStopSignTexture,
  createTerrainTexture,
} from './materials';
import {
  DEFAULT_RACE_TRACK_ID,
  evaluateRaceTrackCurvature,
  evaluateRaceTrackElevation,
} from './raceTracks';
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
  computeTreeWindSway,
  getFoliageSeasonTint,
  getTreeSpeciesForBiome,
  type TreeArchetype,
  type TreeSpecies,
} from './trees';
import type {TrackMapSnapshot} from './trackMap';

const LOOP_LENGTH_M = TRAFFIC_LOOP_LENGTH_M;
const ROAD_HALF_WIDTH = 4.2;
const LANE_OFFSET = 2.1;
const NUM_RAIN_PARTICLES = 420;
const NUM_SNOW_PARTICLES = 480;
const RIDGE_SEGMENTS = 96;

interface TrafficCar {
  group: THREE.Group;
  spec: TrafficCarSpec;
  agent: TrafficAgentState;
  headMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  leftSigMat: THREE.MeshStandardMaterial;
  rightSigMat: THREE.MeshStandardMaterial;
  headlightPool: THREE.Mesh;
  wheels: THREE.Group[];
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
  private raceTrackId: RaceTrackId = DEFAULT_RACE_TRACK_ID;
  private raceOpponentClass: RaceOpponentClass = 'mixed';
  private playerCarId: CarId = DEFAULT_CAR_ID;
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
  private startGantryTex!: THREE.CanvasTexture;
  private checkeredTex!: THREE.CanvasTexture;
  private grassTex!: THREE.CanvasTexture;
  private snowTex!: THREE.CanvasTexture;
  private desertTex!: THREE.CanvasTexture;
  private coastalTex!: THREE.CanvasTexture;
  private urbanTex!: THREE.CanvasTexture;
  private facadeDayTex!: THREE.CanvasTexture;
  private facadeNightTex!: THREE.CanvasTexture;
  private oceanTex!: THREE.CanvasTexture;
  private gantryTex!: THREE.CanvasTexture;
  private contactShadowTex!: THREE.CanvasTexture;
  private licensePlateTex!: THREE.CanvasTexture;
  private headlightPoolTex!: THREE.CanvasTexture;
  private stopSignTex!: THREE.CanvasTexture;
  private roadStopTextTex!: THREE.CanvasTexture;

  private bldgBodyMat!: THREE.MeshStandardMaterial;
  private bldgEmissiveMat!: THREE.MeshStandardMaterial;
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private oceanMat!: THREE.MeshStandardMaterial;
  private headlightPoolMat!: THREE.MeshBasicMaterial;
  private trafficHeadlightBase = 0.6;
  private trafficIdleBrakeEmissive = 0.28;
  private trafficActiveBrakeEmissive = 2.8;
  private barkTextures!: Record<TreeSpecies, THREE.CanvasTexture>;
  private foliageTextures!: Record<TreeSpecies, THREE.CanvasTexture>;
  private barkMaterials!: Record<TreeSpecies, THREE.MeshStandardMaterial>;
  private foliageMaterials!: Record<TreeSpecies, THREE.MeshStandardMaterial>;
  private treeShadowMat!: THREE.MeshBasicMaterial;
  private treeArchetypes!: Record<TreeSpecies, TreeArchetype[]>;

  // Road, terrain & horizon scenery
  private roadSegments: THREE.Mesh[] = [];
  private terrainSegments: THREE.Mesh[] = [];
  private segmentLength = 20;
  private trafficCars: TrafficCar[] = [];
  private trafficSignals: TrafficSignal[] = [];
  private stopSigns: StopSignObj[] = [];
  private propGroups: THREE.Group[] = [];
  private treeInstances: Array<{
    group: THREE.Group;
    barkMesh: THREE.Mesh;
    foliageMesh: THREE.Mesh;
    index: number;
    side: number;
    swayPhase: number;
    isDeep: boolean;
    isCityBuildingRow: boolean;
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
    headMat: THREE.MeshStandardMaterial;
    brakeMat: THREE.MeshStandardMaterial;
    headlightPool: THREE.Mesh;
    wheels: THREE.Group[];
    wheelRadius: number;
    prevLaneX: number;
    collisionCooldown: number;
  }> = [];
  private raceGeoCache = new Map<
    CarId,
    {
      geoSet: TrafficBodyGeometrySet;
      wheelGeos: ReturnType<typeof buildWheelArchetype>;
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
    baseCaliperGeo: THREE.BufferGeometry;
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

  // Weather particle instanced meshes
  private rainMesh!: THREE.InstancedMesh;
  private snowMesh!: THREE.InstancedMesh;
  private rainOffsets: Float32Array = new Float32Array(NUM_RAIN_PARTICLES * 3);
  private snowOffsets: Float32Array = new Float32Array(NUM_SNOW_PARTICLES * 4);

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
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(callbacks: WorldCallbacks, maxAnisotropy = 4, shadowsEnabled = true) {
    super();
    this.callbacks = callbacks;
    this.softwareGl = !shadowsEnabled;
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
    this.buildTrafficCars();
    this.initRaceSharedResources();
    this.buildWeatherParticles();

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

  setRaceConfig(
    trackId: RaceTrackId,
    opponentClass: RaceOpponentClass,
    playerCarId: CarId = this.playerCarId
  ): void {
    this.raceTrackId = trackId;
    this.raceOpponentClass = opponentClass;
    this.playerCarId = playerCarId;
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
    this.roadTex2Lane = createRoadTexture(2, maxAnisotropy);
    this.roadTex3Lane = createRoadTexture(3, maxAnisotropy);
    this.roadTexRace = createRaceRoadTexture(maxAnisotropy);
    this.startGantryTex = createStartGantryTexture(maxAnisotropy);
    this.checkeredTex = createCheckeredLineTexture();
    this.grassTex = createTerrainTexture('grass', maxAnisotropy);
    this.snowTex = createTerrainTexture('snow', maxAnisotropy);
    this.desertTex = createTerrainTexture('desert', maxAnisotropy);
    this.coastalTex = createTerrainTexture('coastal', maxAnisotropy);
    this.urbanTex = createTerrainTexture('urban', maxAnisotropy);
    this.facadeDayTex = createBuildingFacadeTexture(false, maxAnisotropy);
    this.facadeNightTex = createBuildingFacadeTexture(true, maxAnisotropy);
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
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    this.bldgBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.facadeDayTex,
        roughness: 0.55,
        metalness: 0.28,
      })
    );
    this.bldgEmissiveMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.facadeNightTex,
        emissive: new THREE.Color(0xffd28a),
        emissiveMap: this.facadeNightTex,
        emissiveIntensity: 0.9,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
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
    this.headlightPoolMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.headlightPoolTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      })
    );

    const speciesList: TreeSpecies[] = ['pine', 'broadleaf', 'palm', 'desert'];
    this.barkTextures = {} as Record<TreeSpecies, THREE.CanvasTexture>;
    this.foliageTextures = {} as Record<TreeSpecies, THREE.CanvasTexture>;
    this.barkMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;
    this.foliageMaterials = {} as Record<TreeSpecies, THREE.MeshStandardMaterial>;

    for (const sp of speciesList) {
      this.barkTextures[sp] = createBarkTexture(sp, maxAnisotropy);
      this.foliageTextures[sp] = createFoliageTexture(sp, maxAnisotropy);

      this.barkMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.barkTextures[sp],
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.0,
        })
      );
      this.foliageMaterials[sp] = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.foliageTextures[sp],
          alphaTest: 0.36,
          side: THREE.DoubleSide,
          vertexColors: true,
          roughness: 0.84,
          metalness: 0.0,
        })
      );
    }

    this.treeShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      })
    );

    this.treeArchetypes = buildAllTreeArchetypes();
    for (const sp of speciesList) {
      for (const arch of this.treeArchetypes[sp]) {
        this.trackGeo(arch.barkGeo);
        this.trackGeo(arch.foliageGeo);
      }
    }
  }

  private initLights(shadowsEnabled: boolean): void {
    this.hemiLight = new THREE.HemisphereLight(0x9dd1ff, 0x3b4d38, 1.4);
    this.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 2.75);
    this.sunLight.position.set(24, 42, -32);
    if (shadowsEnabled) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 110;
      const d = 32;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.add(this.sunLight);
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

    // 3. Distant city skyline silhouette ring (illuminated towers for Night Metropolis & City)
    this.skylineGroup.name = 'Distant Skyline';
    const towerGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      // Keep a clear corridor opening straight ahead/behind on the road axis
      if (Math.abs(Math.cos(angle)) > 0.96) continue;
      const dist = 148 + (i % 4) * 11;
      const h = 16 + ((i * 19) % 7) * 7.5;
      const w = 7 + (i % 3) * 3.5;

      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.facadeNightTex,
          emissive: new THREE.Color(i % 3 === 0 ? 0x93c5fd : 0xfbbf24),
          emissiveMap: this.facadeNightTex,
          emissiveIntensity: 0.85,
          roughness: 0.5,
          metalness: 0.3,
        })
      );
      this.skylineTowerMats.push(mat);

      const tower = new THREE.Mesh(towerGeo, mat);
      tower.scale.set(w, h, w);
      tower.position.set(
        Math.sin(angle) * dist,
        h * 0.5 - 2.5,
        -Math.cos(angle) * dist
      );
      tower.rotation.y = -angle;
      tower.xb = {pointerEvents: 'none'};
      this.skylineGroup.add(tower);
    }
    this.horizonGroup.add(this.skylineGroup);

    // 4. Shimmering coastal ocean plane along right horizon (visible in Coastal Pacific)
    const oceanGeo = this.trackGeo(new THREE.PlaneGeometry(250, 480, 1, 1));
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanMesh.position.set(131, -0.55, 0);
    this.oceanMesh.receiveShadow = true;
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

  private updateRidgeMesh(
    geo: THREE.BufferGeometry,
    radius: number,
    tier: 'inner' | 'outer'
  ): void {
    const bg = BACKGROUND_PRESETS[this.backgroundId];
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

      const [br, bgC, bb] = computeRidgeColor(0.05, bg.horizonMode, snowy);
      const [pr, pg, pb] = computeRidgeColor(h / maxH, bg.horizonMode, snowy);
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
        this.tutorialMarkersGroup.add(cone);
      }

      const pole = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8)),
        signPostMat
      );
      pole.position.set(ROAD_HALF_WIDTH + 0.8, 1.1, -d);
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
      group.add(post);

      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.6, 0.16, 0.16)),
        poleMat
      );
      arm.position.set(ROAD_HALF_WIDTH - 2.5, 5.2, 0);
      group.add(arm);

      const box = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.48, 1.25, 0.36)),
        housingMat
      );
      box.position.set(LANE_OFFSET, 4.9, 0);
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
      const rightPlateBack = new THREE.Mesh(backGeo, signBackMat);
      rightPlateBack.position.set(ROAD_HALF_WIDTH + 0.65, 2.55, 5.52);
      const rightFace = new THREE.Mesh(faceGeo, signFaceMat);
      rightFace.position.set(ROAD_HALF_WIDTH + 0.65, 2.55, 5.545);

      const rightBar = new THREE.Mesh(barGeo, stopBarMat);
      rightBar.position.set(LANE_OFFSET, 0.036, 5.5);
      const rightStencil = new THREE.Mesh(stencilGeo, stopTextMat);
      rightStencil.position.set(LANE_OFFSET, 0.037, 7.3);

      // Oncoming-lane STOP sign facing -s traffic (-Z normal)
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(-(ROAD_HALF_WIDTH + 0.65), 1.5, -5.5);
      const leftPlateBack = new THREE.Mesh(backGeo, signBackMat);
      leftPlateBack.position.set(-(ROAD_HALF_WIDTH + 0.65), 2.55, -5.52);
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
      const rightPost = new THREE.Mesh(postGeo, steelMat);
      rightPost.position.set(ROAD_HALF_WIDTH + 1.3, 3.1, 0);
      const truss = new THREE.Mesh(trussGeo, steelMat);
      truss.position.set(0, 6.0, 0);
      const board = new THREE.Mesh(boardGeo, signMat);
      board.position.set(0, 5.4, 0.22);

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
    const rightPost = new THREE.Mesh(postGeo, steelMat);
    rightPost.position.set(RACE_ROAD_HALF_WIDTH_M + 0.9, 3.2, 0);
    const truss = new THREE.Mesh(trussGeo, steelMat);
    truss.position.set(0, 6.1, 0);
    const board = new THREE.Mesh(boardGeo, signMat);
    board.position.set(0, 5.45, 0.26);

    const lightBar = new THREE.Mesh(podGeo, podHousingMat);
    lightBar.position.set(0, 4.1, 0.24);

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
          opacity: 0.62,
        })
      ),
      shadowGeo: this.trackGeo(new THREE.PlaneGeometry(1, 1)).rotateX(-Math.PI / 2),
      poolGeo: this.trackGeo(new THREE.PlaneGeometry(3.2, 8.2)).rotateX(-Math.PI / 2),
      basePlateGeo: this.trackGeo(new THREE.PlaneGeometry(0.46, 0.15)),
      baseCaliperGeo: this.trackGeo(new THREE.BoxGeometry(0.06, 0.13, 0.09)),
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

    const wheelGeos = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM);
    this.trackGeo(wheelGeos.tireGeo);
    this.trackGeo(wheelGeos.rimGeo);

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
        caliperParts.push(
          this.raceSharedMats.baseCaliperGeo
            .clone()
            .translate(
              side * (trackHalf - spec.wheelWidthM * 0.08),
              spec.wheelRadiusM + spec.wheelRadiusM * 0.28,
              axleZ + (axleZ < 0 ? 0.1 : -0.1)
            )
        );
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

    const bundle = {geoSet, wheelGeos, mergedPlates, mergedRotors, mergedCalipers};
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
              clearcoat: 0.95,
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

      group.add(
        new THREE.Mesh(cached.geoSet.bodyGeo, bodyMat),
        new THREE.Mesh(cached.geoSet.glassGeo, mats.glassMat),
        new THREE.Mesh(cached.geoSet.trimGeo, mats.trimMat),
        new THREE.Mesh(cached.geoSet.chromeGeo, mats.chromeMat),
        new THREE.Mesh(cached.geoSet.headlightGeo, headMat),
        new THREE.Mesh(cached.geoSet.taillightGeo, brakeMat)
      );
      if (cached.mergedPlates) {
        group.add(new THREE.Mesh(cached.mergedPlates, mats.plateMat));
      }

      const wheels: THREE.Group[] = [];
      const trackHalf = spec.widthM * 0.5 - spec.wheelWidthM * 0.45;
      for (const side of [-1, 1]) {
        for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
          const wg = new THREE.Group();
          wg.position.set(side * trackHalf, spec.wheelRadiusM, axleZ);
          const tire = new THREE.Mesh(cached.wheelGeos.tireGeo, mats.tireMat);
          const rim = new THREE.Mesh(cached.wheelGeos.rimGeo, mats.rimMat);
          rim.position.x = side * 0.015;
          wg.add(tire, rim);
          group.add(wg);
          wheels.push(wg);
        }
      }
      if (cached.mergedRotors) {
        group.add(new THREE.Mesh(cached.mergedRotors, mats.rotorMat));
      }
      if (cached.mergedCalipers) {
        group.add(new THREE.Mesh(cached.mergedCalipers, caliperMat));
      }

      this.raceGridGroup.add(group);
      this.raceCars.push({
        group,
        car,
        spec,
        headMat,
        brakeMat,
        headlightPool,
        wheels,
        wheelRadius: spec.wheelRadiusM,
        prevLaneX: opponent.laneX,
        collisionCooldown: 0,
      });
    }
  }

  private evaluateRaceCurveFrame(
    relS: number,
    baseS: number
  ): {x: number; z: number; yaw: number} {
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
    shadowGeo: THREE.BufferGeometry
  ): THREE.Group {
    const group = new THREE.Group();
    const species = getTreeSpeciesForBiome(this.backgroundId, index, side);
    const variant = (index + (isDeep ? 1 : 0)) % 2;
    const arch = this.treeArchetypes[species][variant];

    const barkMesh = new THREE.Mesh(arch.barkGeo, this.barkMaterials[species]);
    barkMesh.castShadow = !isDeep;
    barkMesh.receiveShadow = true;
    barkMesh.xb = {pointerEvents: 'none'};

    const foliageMesh = new THREE.Mesh(
      arch.foliageGeo,
      this.foliageMaterials[species]
    );
    foliageMesh.castShadow = !isDeep;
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
    group.rotation.y = (index * 1.93 + side * 0.77 + (isDeep ? 2.1 : 0)) % (Math.PI * 2);

    this.treeInstances.push({
      group,
      barkMesh,
      foliageMesh,
      index,
      side,
      swayPhase: index * 1.37 + (isDeep ? 0.9 : 0) + (side > 0 ? 2.4 : 0),
      isDeep,
      isCityBuildingRow,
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

    const treeShadowGeo = this.trackGeo(new THREE.PlaneGeometry(3.4, 3.4));
    treeShadowGeo.rotateX(-Math.PI / 2);
    const boulderGeo = this.trackGeo(new THREE.DodecahedronGeometry(1.35, 0));
    const railBeamGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.24, 24));
    const railPostGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.72, 0.1));
    const reflectorGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.08));
    const bldgGeo = this.trackGeo(new THREE.BoxGeometry(7.8, 13, 8.6));
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(1.2, 0.08, 0.08));
    const bulbGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 0.12, 0.26));

    let treeCounter = 0;
    for (let z = 12; z < LOOP_LENGTH_M; z += 24) {
      for (const side of [-1, 1]) {
        const prop = new THREE.Group();
        const xBase = side * (ROAD_HALF_WIDTH + 3.2);
        prop.position.set(xBase, 0, -z);
        prop.userData.baseZ = z;
        prop.userData.side = side;
        const isCityBuildingRow = z % 48 === 12;
        prop.userData.isCityBuilding = isCityBuildingRow;

        // Roadside steel guardrail & reflective delineators
        const railX = -side * 2.55;
        const railBeam = new THREE.Mesh(railBeamGeo, guardrailMat);
        railBeam.position.set(railX, 0.62, 0);
        prop.add(railBeam);
        for (const pz of [-6, 6]) {
          const rPost = new THREE.Mesh(railPostGeo, guardrailMat);
          rPost.position.set(railX, 0.36, pz);
          const refl = new THREE.Mesh(reflectorGeo, reflectorMat);
          refl.position.set(railX - side * 0.06, 0.68, pz);
          prop.add(rPost, refl);
        }

        // Streetlamp (post + overhang arm + emissive bulb)
        const pole = new THREE.Mesh(poleGeo, lampPoleMat);
        pole.position.set(-side * 2.0, 2.7, 0);
        const lampArm = new THREE.Mesh(armGeo, lampPoleMat);
        lampArm.position.set(-side * 1.45, 5.36, 0);
        const bulb = new THREE.Mesh(bulbGeo, this.lampBulbMat);
        bulb.position.set(-side * 1.15, 5.28, 0);
        prop.add(pole, lampArm, bulb);

        // Primary realistic roadside tree + staggered background treeline for depth
        const treeIdx = treeCounter++;
        const primaryTree = this.createRealisticTreeInstance(
          treeIdx,
          side,
          false,
          isCityBuildingRow,
          treeShadowGeo
        );
        const lateralJitter = ((treeIdx * 7) % 5) * 0.38;
        primaryTree.position.set(
          side * (2.2 + lateralJitter),
          0,
          side > 0 ? 4.4 : 2.6
        );
        prop.add(primaryTree);

        const deepTree = this.createRealisticTreeInstance(
          treeIdx + 41,
          side,
          true,
          isCityBuildingRow,
          treeShadowGeo
        );
        deepTree.position.set(
          side * (8.6 + ((treeIdx * 11) % 6) * 1.25),
          0,
          side > 0 ? -5.8 : -4.2
        );
        prop.add(deepTree);

        // Desert sandstone boulders (for Desert Canyon mode)
        const rock = new THREE.Mesh(boulderGeo, boulderMat);
        rock.scale.set(1.2, 0.8 + (z % 3) * 0.35, 1.4);
        rock.position.set(side * 2.6, 0.65, 5.2);
        rock.rotation.y = (z + side) * 0.6;
        rock.visible = false;
        prop.userData.boulderMesh = rock;
        prop.add(rock);

        // Architectural building with procedural lit/day window facade
        if (isCityBuildingRow) {
          const bldg = new THREE.Group();
          const hScale = 0.85 + ((z * 17 + (side > 0 ? 3 : 7)) % 10) * 0.16;
          const body = new THREE.Mesh(bldgGeo, this.bldgBodyMat);
          body.scale.y = hScale;
          body.position.set(side * 7.2, (13 * hScale) / 2, 0);
          bldg.add(body);
          prop.userData.buildingMesh = body;
          prop.userData.buildingGroup = bldg;
          prop.add(bldg);
        }

        this.worldRoot.add(prop);
        this.propGroups.push(prop);
      }
    }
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
        opacity: 0.62,
      })
    );

    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    shadowGeo.rotateX(-Math.PI / 2);
    const basePlateGeo = new THREE.PlaneGeometry(0.46, 0.15);
    const baseCaliperGeo = new THREE.BoxGeometry(0.06, 0.13, 0.09);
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

        const wheelGeos = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM);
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
            caliperParts.push(
              baseCaliperGeo
                .clone()
                .translate(
                  side * (trackHalf - spec.wheelWidthM * 0.08),
                  spec.wheelRadiusM + spec.wheelRadiusM * 0.28,
                  axleZ + (axleZ < 0 ? 0.1 : -0.1)
                )
            );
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
              clearcoat: 0.94,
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

      const bodyMesh = new THREE.Mesh(geoSet.bodyGeo, bodyMat);
      bodyMesh.castShadow = !this.softwareGl;
      bodyMesh.receiveShadow = !this.softwareGl;
      const glassMesh = new THREE.Mesh(geoSet.glassGeo, glassMat);
      const trimMesh = new THREE.Mesh(geoSet.trimGeo, trimMat);
      const chromeMesh = new THREE.Mesh(geoSet.chromeGeo, chromeMat);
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
        group.add(new THREE.Mesh(mergedPlates, plateMat));
      }

      const wheels: THREE.Group[] = [];
      const trackHalf = spec.widthM * 0.5 - spec.wheelWidthM * 0.45;
      for (const side of [-1, 1]) {
        for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
          const wheelSpinGroup = new THREE.Group();
          wheelSpinGroup.position.set(side * trackHalf, spec.wheelRadiusM, axleZ);

          const tire = new THREE.Mesh(wheelGeos.tireGeo, tireMat);
          tire.castShadow = !this.softwareGl;
          const rim = new THREE.Mesh(wheelGeos.rimGeo, rimMat);
          rim.position.x = side * 0.015;
          wheelSpinGroup.add(tire, rim);
          group.add(wheelSpinGroup);
          wheels.push(wheelSpinGroup);
        }
      }
      if (mergedRotors) {
        group.add(new THREE.Mesh(mergedRotors, rotorMat));
      }
      if (mergedCalipers) {
        group.add(new THREE.Mesh(mergedCalipers, caliperMat));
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
        headMat,
        brakeMat,
        leftSigMat,
        rightSigMat,
        headlightPool,
        wheels,
        wheelRadius: spec.wheelRadiusM,
        prevLaneX: agent.laneX,
        collisionCooldown: 0,
      });
    }

    basePlateGeo.dispose();
    baseCaliperGeo.dispose();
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

  applyScenario(scenarioId: ScenarioId): void {
    this.scenarioId = scenarioId;
    const preset = SCENARIO_PRESETS[scenarioId];
    const isRace = scenarioId === 'race';

    this.roadMat.map = isRace
      ? this.roadTexRace
      : scenarioId === 'highway'
        ? this.roadTex3Lane
        : this.roadTex2Lane;
    this.roadMat.needsUpdate = true;

    const roadScaleX = isRace ? RACE_ROAD_HALF_WIDTH_M / ROAD_HALF_WIDTH : 1;
    for (const seg of this.roadSegments) {
      seg.scale.x = roadScaleX;
    }
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    for (const prop of this.propGroups) {
      const side = prop.userData.side as number;
      prop.position.x = side * (activeRoadHalfWidth + 3.2);
    }

    this.tutorialMarkersGroup.visible = !this.showroomMode && scenarioId === 'tutorial';
    this.raceGridGroup.visible = !this.showroomMode && isRace;
    this.raceStartGantry.visible = !this.showroomMode && isRace;
    this.raceCheckeredLine.visible = !this.showroomMode && isRace;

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
        DEFAULT_RACE_GRID_COUNT
      );
      this.rebuildRaceGrid();
    }

    this.carS = 0;
    this.carLateral = isRace ? 0 : LANE_OFFSET;
    this.carYaw = 0;
    this.currentGradeRad = 0;

    this.applyEnvironmentState();
  }

  setShowroomMode(enabled: boolean): void {
    this.showroomMode = enabled;
    const preset = SCENARIO_PRESETS[this.scenarioId];
    const isRace = this.scenarioId === 'race';
    this.tutorialMarkersGroup.visible = !enabled && this.scenarioId === 'tutorial';
    this.raceGridGroup.visible = !enabled && isRace;
    this.raceStartGantry.visible = !enabled && isRace;
    this.raceCheckeredLine.visible = !enabled && isRace;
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

  private applyEnvironmentState(): void {
    const bg = BACKGROUND_PRESETS[this.backgroundId];
    const weather = WEATHER_PRESETS[this.weatherId];
    const atm = computeEffectiveAtmosphere(bg, weather);
    this.activeAtmosphere = atm;

    // 1. Road & biome terrain texture
    this.roadMat.roughness = weather.roadRoughness;
    this.roadMat.metalness = this.weatherId === 'rain' ? 0.28 : 0.06;

    if (this.weatherId === 'snow') {
      this.terrainMat.map = this.snowTex;
    } else if (bg.terrainMode === 'desert') {
      this.terrainMat.map = this.desertTex;
    } else if (bg.terrainMode === 'coastal') {
      this.terrainMat.map = this.coastalTex;
    } else if (bg.terrainMode === 'urban') {
      this.terrainMat.map = this.urbanTex;
    } else {
      this.terrainMat.map = this.grassTex;
    }
    this.terrainMat.needsUpdate = true;

    // 2. Lights & atmospheric fog
    this.sunLight.color.setHex(atm.sunHex);
    this.sunLight.intensity = atm.sunIntensity;
    this.sunLight.position.set(
      bg.sunDirection[0] * 60,
      bg.sunDirection[1] * 60,
      bg.sunDirection[2] * 60
    );
    this.hemiLight.color.setHex(atm.hemiSkyHex);
    this.hemiLight.groundColor.setHex(atm.hemiGroundHex);
    this.hemiLight.intensity = atm.ambientIntensity;

    // 3. GLSL Sky Dome uniforms
    this.skyShaderMat.uniforms.uZenithColor.value.setHex(atm.zenithHex);
    this.skyShaderMat.uniforms.uHorizonColor.value.setHex(atm.horizonHex);
    this.skyShaderMat.uniforms.uGroundColor.value.setHex(atm.groundHex);
    this.skyShaderMat.uniforms.uSunColor.value.setHex(atm.sunHex);
    this.skyShaderMat.uniforms.uCloudColor.value.setHex(atm.cloudHex);
    this.skyShaderMat.uniforms.uFogColor.value.setHex(atm.fogColorHex);
    this.skyShaderMat.uniforms.uSunDir.value
      .set(bg.sunDirection[0], bg.sunDirection[1], bg.sunDirection[2])
      .normalize();
    this.skyShaderMat.uniforms.uSunIntensity.value = atm.sunIntensity;
    this.skyShaderMat.uniforms.uCloudDensity.value = atm.cloudDensity;
    this.skyShaderMat.uniforms.uNightFactor.value = atm.nightFactor;
    this.skyShaderMat.uniforms.uFogBlend.value = atm.fogBlend;

    // 4. 360-degree distant mountains / mesas / ocean / city skyline
    this.updateRidgeMesh(this.innerRidgeGeo, 184, 'inner');
    this.updateRidgeMesh(this.outerRidgeGeo, 232, 'outer');

    const showSkyline =
      bg.horizonMode === 'skyline' || this.scenarioId === 'city';
    this.skylineGroup.visible = showSkyline;
    const skylineEmissive =
      bg.nightFactor > 0.35
        ? 0.95
        : bg.id === 'golden_sunset'
          ? 0.45
          : 0.08;
    for (const mat of this.skylineTowerMats) {
      mat.emissiveIntensity = skylineEmissive;
    }

    const isCoastal = bg.horizonMode === 'coastal_ocean';
    this.oceanMesh.visible = isCoastal;
    this.oceanMat.color.setHex(
      this.weatherId === 'rain' || this.weatherId === 'fog' ? 0x6b8e9b : 0xffffff
    );

    // 5. Roadside props (buildings, biome trees, boulders, streetlamp glow)
    const showBuildings =
      this.scenarioId === 'city' || bg.horizonMode === 'skyline';
    const isDesert = bg.terrainMode === 'desert';
    const useLitFacade = bg.nightFactor > 0.25 || bg.id === 'golden_sunset';
    this.lampBulbMat.emissiveIntensity = 0.2 + atm.streetlampGlow * 2.2;

    const foliageTint = getFoliageSeasonTint(this.backgroundId, this.weatherId);
    for (const sp of ['pine', 'broadleaf', 'palm', 'desert'] as TreeSpecies[]) {
      this.foliageMaterials[sp].color.setHex(foliageTint);
    }

    for (const inst of this.treeInstances) {
      // Keep right side clear in coastal_pacific for ocean view; hide deep forest behind city buildings
      const blockedByOcean = isCoastal && inst.side > 0;
      const blockedByBuilding =
        showBuildings && inst.isDeep && inst.isCityBuildingRow;
      inst.group.visible = !blockedByOcean && !blockedByBuilding;
      if (!inst.group.visible) continue;

      const species = getTreeSpeciesForBiome(
        this.backgroundId,
        inst.index,
        inst.side
      );
      const variant = (inst.index + (inst.isDeep ? 1 : 0)) % 2;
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

    for (const prop of this.propGroups) {
      const side = prop.userData.side as number;
      const boulder = prop.userData.boulderMesh as THREE.Mesh | undefined;
      const bldg = prop.userData.buildingGroup as THREE.Group | undefined;
      const bldgMesh = prop.userData.buildingMesh as THREE.Mesh | undefined;

      if (boulder) {
        boulder.visible = isDesert;
      }
      if (bldg) {
        bldg.visible = showBuildings && !(isCoastal && side > 0);
      }
      if (bldgMesh) {
        bldgMesh.material = useLitFacade
          ? this.bldgEmissiveMat
          : this.bldgBodyMat;
      }
    }

    // 6. Traffic vehicle headlights & road pools + weather particles
    const trafficLights = computeTrafficLightingLevels(
      atm.nightFactor,
      this.weatherId,
      this.backgroundId === 'golden_sunset'
    );
    this.trafficHeadlightBase = trafficLights.headlightEmissive;
    this.trafficIdleBrakeEmissive = trafficLights.taillightIdleEmissive;
    this.trafficActiveBrakeEmissive = trafficLights.taillightBrakeEmissive;
    this.headlightPoolMat.opacity = trafficLights.headlightPoolOpacity;
    const showPools = trafficLights.headlightPoolOpacity > 0.02;
    for (const car of this.trafficCars) {
      car.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      car.headlightPool.visible = showPools;
    }
    for (const rc of this.raceCars) {
      rc.headMat.emissiveIntensity = trafficLights.headlightEmissive;
      rc.headlightPool.visible = showPools;
    }

    this.rainMesh.visible = this.weatherId === 'rain';
    this.snowMesh.visible = this.weatherId === 'snow';

    if (this.sceneRef) {
      this.sceneRef.background = new THREE.Color(atm.horizonHex);
      this.sceneRef.fog = new THREE.FogExp2(atm.fogColorHex, atm.fogDensity);
    }
  }

  updateWorld(
    dt: number,
    speedMs: number,
    steer: number,
    playing: boolean,
    playerBrakeLight = false,
    playerTurnSignal: 'none' | 'left' | 'right' = 'none',
    playerHonking = false
  ): void {
    this.skyClock += dt;
    this.trafficHonkToastCooldown = Math.max(0, this.trafficHonkToastCooldown - dt);
    this.trafficHonkAudioCooldown = Math.max(0, this.trafficHonkAudioCooldown - dt);
    this.skyShaderMat.uniforms.uTime.value = this.skyClock;
    if (this.oceanMesh.visible) {
      this.oceanTex.offset.y = (this.skyClock * 0.06) % 1;
      this.oceanTex.offset.x = Math.sin(this.skyClock * 0.25) * 0.04;
    }

    for (const inst of this.treeInstances) {
      if (!inst.group.visible) continue;
      const sway = computeTreeWindSway(
        this.skyClock,
        inst.swayPhase,
        this.weatherId
      );
      inst.group.rotation.z = sway.rotZ;
      inst.group.rotation.x = sway.rotX;
    }

    const isRace = this.scenarioId === 'race';
    const activeRoadHalfWidth = isRace ? RACE_ROAD_HALF_WIDTH_M : ROAD_HALF_WIDTH;
    const loopLen = isRace ? this.raceState.loopLengthM : LOOP_LENGTH_M;

    // 1. Advance player vehicle kinematics along road / curved circuit
    if (playing && Math.abs(speedMs) > 0.001) {
      const maxSteerAngle = clamp(
        0.52 / (1 + Math.abs(speedMs) * 0.065),
        0.075,
        0.52
      );
      const steerAngle = -steer * maxSteerAngle;
      const yawRate = (speedMs / 2.65) * Math.tan(steerAngle);
      this.carYaw = clamp(this.carYaw + yawRate * dt, -0.78, 0.78);
      if (Math.abs(steer) < 0.03 && Math.abs(speedMs) > 1.5 && !isRace) {
        this.carYaw *= Math.exp(-0.4 * dt);
      }

      const forwardDs = Math.cos(this.carYaw) * speedMs * dt;
      if (isRace) {
        const curv = evaluateRaceTrackCurvature(this.carS, this.raceTrackId);
        this.carYaw = clamp(this.carYaw + curv * forwardDs, -0.78, 0.78);
      }
      const lateralDx = -Math.sin(this.carYaw) * speedMs * dt;
      this.carS += forwardDs;
      this.carLateral = clamp(
        this.carLateral + lateralDx,
        -activeRoadHalfWidth + 0.95,
        activeRoadHalfWidth - 0.95
      );
    }

    const wrappedS = wrapLoopS(this.carS, loopLen);
    const carY = this.roadHeightAt(wrappedS);
    this.currentGradeRad = this.roadGradeAt(wrappedS);

    this.worldPivot.rotation.set(-this.currentGradeRad, -this.carYaw, 0);
    this.worldRoot.position.set(-this.carLateral, -carY, wrappedS);

    const isCoastal =
      BACKGROUND_PRESETS[this.backgroundId].horizonMode === 'coastal_ocean';
    const terrShiftX = isCoastal ? -82 : 0;

    // 2. Wrap road & terrain segments cleanly around player's wrappedS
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
      const worldS = wrappedS + relZ;
      const h = this.roadHeightAt(worldS);
      const g = this.roadGradeAt(worldS);

      const roadSeg = this.roadSegments[i];
      const terrSeg = this.terrainSegments[i];

      if (isRace) {
        const frame = this.evaluateRaceCurveFrame(relZ, wrappedS);
        roadSeg.position.set(frame.x, h + 0.02, -wrappedS + frame.z);
        roadSeg.rotation.set(g, -frame.yaw, 0, 'YXZ');

        terrSeg.position.set(terrShiftX + frame.x, h, -wrappedS + frame.z);
        terrSeg.rotation.set(g, -frame.yaw, 0, 'YXZ');
      } else {
        roadSeg.position.set(0, h + 0.02, -worldS);
        roadSeg.rotation.set(g, 0, 0);

        terrSeg.position.set(terrShiftX, h, -worldS);
        terrSeg.rotation.set(g, 0, 0);
      }
    }

    // Wrap scenery props & highway gantries in same corridor window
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
    }

    if (this.scenarioId === 'highway') {
      for (const gantry of this.highwayGantries) {
        const baseZ = gantry.userData.baseZ as number;
        let rel = baseZ - wrappedS;
        if (rel < -80) rel += LOOP_LENGTH_M;
        if (rel > LOOP_LENGTH_M - 80) rel -= LOOP_LENGTH_M;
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
      const lineRel = signedWrappedDelta(4, wrappedS, loopLen);
      const lineInView = lineRel >= -70 && lineRel <= 360;
      this.raceCheckeredLine.visible = lineInView;
      if (lineInView) {
        const lFrame = this.evaluateRaceCurveFrame(lineRel, wrappedS);
        const lineY = this.roadHeightAt(4);
        this.raceCheckeredLine.position.set(lFrame.x, lineY + 0.04, -wrappedS + lFrame.z);
        this.raceCheckeredLine.rotation.y = -lFrame.yaw;
      }

      const gantryRel = signedWrappedDelta(18, wrappedS, loopLen);
      const gantryInView = gantryRel >= -70 && gantryRel <= 360;
      this.raceStartGantry.visible = gantryInView;
      if (gantryInView) {
        const gFrame = this.evaluateRaceCurveFrame(gantryRel, wrappedS);
        const gantryY = this.roadHeightAt(18);
        this.raceStartGantry.position.set(gFrame.x, gantryY, -wrappedS + gFrame.z);
        this.raceStartGantry.rotation.y = -gFrame.yaw;
      }

      // Update 5 FIA starting gantry lights
      for (let i = 0; i < this.raceLightMats.length; i++) {
        const lit = !this.raceState.raceStarted && i < this.raceState.lightsLit;
        this.raceLightMats[i].color.setHex(lit ? 0xef4444 : 0x2b1111);
      }

      // Position & animate each AI race competitor
      for (let i = 0; i < this.raceCars.length; i++) {
        const rc = this.raceCars[i];
        const agent = this.raceState.opponents[i];
        if (!agent) {
          rc.group.visible = false;
          continue;
        }
        rc.collisionCooldown = Math.max(0, rc.collisionCooldown - dt);

        const renderRel = signedWrappedDelta(agent.s, wrappedS, loopLen);
        const visible = renderRel >= -70 && renderRel <= 360;
        rc.group.visible = visible;
        if (!visible) continue;

        rc.brakeMat.emissiveIntensity = agent.braking
          ? this.trafficActiveBrakeEmissive
          : this.trafficIdleBrakeEmissive;

        const spinDelta = -(agent.currentSpeedMs * dt) / rc.wheelRadius;
        for (const w of rc.wheels) {
          w.rotation.x += spinDelta;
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

    // 4. Update AI Rule-Following & Reactive Traffic Flow (non-race scenarios)
    if (
      !isRace &&
      !this.showroomMode &&
      scenarioRules.hasTraffic &&
      this.trafficVehicleCount > 0
    ) {
      const activeCars = this.trafficCars.slice(0, this.trafficVehicleCount);
      const agents = activeCars.map((c) => c.agent);
      const stopZones = this.stopSigns.map((s) => ({s: s.tracker.s}));
      stepTrafficFlow(
        agents,
        this.trafficSignals,
        stopZones,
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

        // Spin multi-spoke alloy wheels matching forward travel speed
        const spinDelta = -(agent.currentSpeedMs * dt) / car.wheelRadius;
        for (const w of car.wheels) {
          w.rotation.x += spinDelta;
        }

        let renderRel = agent.s - wrappedS;
        if (renderRel < -80) renderRel += LOOP_LENGTH_M;
        if (renderRel > LOOP_LENGTH_M - 80) renderRel -= LOOP_LENGTH_M;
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

    // 5. Update Weather Particles (InstancedMesh zero-GC loop)
    if (this.weatherId === 'rain') {
      const tilt = clamp(speedMs * 0.03, -0.45, 0.65);
      for (let i = 0; i < NUM_RAIN_PARTICLES; i++) {
        const idx = i * 3;
        this.rainOffsets[idx + 1] -= 18 * dt;
        this.rainOffsets[idx + 2] += (4 + speedMs * 0.7) * dt;
        if (this.rainOffsets[idx + 1] < 0) {
          this.rainOffsets[idx + 1] = 8 + Math.random() * 3;
          this.rainOffsets[idx] = (Math.random() - 0.5) * 24;
          this.rainOffsets[idx + 2] = -24 + Math.random() * 24;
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
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else if (this.weatherId === 'snow') {
      for (let i = 0; i < NUM_SNOW_PARTICLES; i++) {
        const idx = i * 4;
        const phase = this.snowOffsets[idx + 3] + dt * 1.8;
        this.snowOffsets[idx + 3] = phase;
        this.snowOffsets[idx] += Math.sin(phase) * 0.6 * dt;
        this.snowOffsets[idx + 1] -= 2.3 * dt;
        this.snowOffsets[idx + 2] += speedMs * 0.55 * dt;

        if (this.snowOffsets[idx + 1] < 0) {
          this.snowOffsets[idx + 1] = 8 + Math.random() * 3;
          this.snowOffsets[idx] = (Math.random() - 0.5) * 26;
          this.snowOffsets[idx + 2] = -26 + Math.random() * 26;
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
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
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
    this.snowTex.dispose();
    this.desertTex.dispose();
    this.coastalTex.dispose();
    this.urbanTex.dispose();
    this.facadeDayTex.dispose();
    this.facadeNightTex.dispose();
    this.oceanTex.dispose();
    this.gantryTex.dispose();
    this.contactShadowTex.dispose();
    this.licensePlateTex.dispose();
    this.headlightPoolTex.dispose();
    this.stopSignTex.dispose();
    this.roadStopTextTex.dispose();
    for (const sp of ['pine', 'broadleaf', 'palm', 'desert'] as TreeSpecies[]) {
      this.barkTextures[sp]?.dispose();
      this.foliageTextures[sp]?.dispose();
    }
  }
}
