import * as THREE from 'three';
import * as xb from 'xrblocks';
import {
  DEFAULT_CAR,
  GEAR_LABELS,
  TUTORIAL_STEPS,
  WEATHER_PRESETS,
} from '../constants';
import {DRIVE_MODE_PRESETS, getVehicleTechProfile} from '../sim/vehicleTech';
import {
  getCarPaintFinishSpec,
  normalizePaintHex,
  type CarPaintSelection,
} from '../sim/carCustomization';
import {
  type ShifterLayoutSpec,
  getCarShifterLayout,
  getLayoutSlot2D,
  getLayoutSlot3D,
  getMaxForwardGear,
} from '../sim/shifterLayouts';
import type {
  BackgroundId,
  CarPreset,
  ControlInputs,
  DrivetrainState,
  Gear,
  ScenarioId,
  TutorialStep,
  WeatherId,
} from '../types';
import {
  BACKGROUND_PRESETS,
  computeEffectiveAtmosphere,
  type EffectiveAtmosphere,
} from './backgrounds';
import {
  SHIFTER_COLUMNS,
  SHIFTER_PIVOT_TO_GATE_M,
  SHIFTER_PLATE_DEPTH_M,
  SHIFTER_PLATE_WIDTH_M,
  computeShifterPivotPose,
  createInitialShifterMechanicalState,
  getCarInteriorSpec,
  stepShifterMechanicalState,
  type CarInteriorSpec,
  type ConsoleStyle,
  type KnobShape,
  type ShifterMechanicalState,
  type SteeringWheelStyle,
  type VentStyle,
} from './cockpitSpecs';
import {CABIN_SHELL} from './cabinEnclosure';
import {
  applyCarSurfaceWeatheringShader,
  createAlcantaraPBRMaps,
  createBrushedMetalTexture,
  createBurlWalnutTexture,
  createCarPaintOrangePeelNormalMap,
  createCarWeatherUniforms,
  createCarbonWeaveTexture,
  createCarpetPBRMaps,
  createCrystalGalleryTexture,
  createDashboardSurfaceMaps,
  createDefrosterGrilleTexture,
  createForgedCarbonTexture,
  createGuillocheMetalTexture,
  createKnurledMetalTexture,
  createLeatherBumpTexture,
  createPerforatedLeatherTexture,
  createRearviewReflectionTexture,
  createSeatLeatherPBRMaps,
  createShiftGateAOTexture,
  createShiftGatePlateTexture,
  createShiftKnobCapTexture,
  createSpeakerMeshTexture,
  resolveCarWeatherSurfaceState,
  updateCarWeatherUniforms,
  type CarWeatherSurfaceUniforms,
  type DashboardSurfaceMaps,
  type SeatPBRTextureSet,
} from './materials';
import {
  applyInteriorAOShader,
  createInteriorAOSharedUniforms,
  updateInteriorAOUniforms,
  type InteriorAOSharedUniforms,
} from './interiorAO';
import {
  computeDynamicInteriorLighting,
  computeFunctionalCabinCue,
} from './interiorLighting';

export interface CockpitCallbacks {
  onIgnitionClick: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onCycleWeather: () => void;
  onCycleCar: () => void;
  onWheelSteerOverride: (steer: number | null) => void;
}

export class CockpitRig extends xb.Script {
  private wheelPivot = new THREE.Group();
  private wheelObject!: THREE.Group;
  private wheelVariants: Record<SteeringWheelStyle, THREE.Group> = {
    hyper_flat: new THREE.Group(),
    sport_round: new THREE.Group(),
    luxury_classic: new THREE.Group(),
  };
  private wheelShiftLedMats: THREE.MeshStandardMaterial[] = [];
  private turnStalkPivot = new THREE.Group();

  private shifterAssemblyRoot = new THREE.Group();
  private shifterPivot = new THREE.Group();
  private gatedPlateGroup = new THREE.Group();
  private bootedGaiterGroup = new THREE.Group();
  private bootedPivotSleeve = new THREE.Group();
  private bootMidRing = new THREE.Group();
  private linkageSlideX = new THREE.Group();
  private linkageSlideZ = new THREE.Group();
  private reverseCollarGroup = new THREE.Group();
  private reverseCollarMat!: THREE.MeshStandardMaterial;
  private gatePlateMat!: THREE.MeshStandardMaterial;
  private knobCapMat!: THREE.MeshStandardMaterial;
  private gateFingerPairs: THREE.Group[] = [];
  private reverseBlockerGroup = new THREE.Group();
  private activeSlotMarker!: THREE.Mesh;
  private activeSlotMarkerMat!: THREE.MeshBasicMaterial;
  private shifterBadgeCanvas!: HTMLCanvasElement;
  private shifterBadgeCtx!: CanvasRenderingContext2D;
  private shifterBadgeTex!: THREE.CanvasTexture;
  private lastShifterBadgeKey = '';
  private knobCapGroup = new THREE.Group();
  private knobShapeGroups: Record<KnobShape, THREE.Group> = {
    sphere: new THREE.Group(),
    teardrop: new THREE.Group(),
    pistol: new THREE.Group(),
    crystal: new THREE.Group(),
  };
  private consoleStyleGroups: Record<ConsoleStyle, THREE.Group> = {
    sculpted_bridge: new THREE.Group(),
    raised_magnesium: new THREE.Group(),
    grand_tunnel: new THREE.Group(),
  };
  private ventStyleGroups: Record<VentStyle, THREE.Group[]> = {
    turbine: [],
    hex_jet: [],
    classic_organ: [],
  };
  private starterCoverPivot = new THREE.Group();
  private handbrakePivot = new THREE.Group();
  private trackPullStrapGroups: THREE.Group[] = [];
  private passengerDisplayGroup = new THREE.Group();
  private galleryGlassGroup = new THREE.Group();
  private dualCowlArchGroup = new THREE.Group();
  private centerSpineYGroup = new THREE.Group();
  private rollCageGroup = new THREE.Group();
  private starlightGroup = new THREE.Group();
  private starlightLedMat!: THREE.MeshBasicMaterial;
  private floorMatsGroup = new THREE.Group();
  private hyperStructuralGroup = new THREE.Group();
  private hyperHorologyBezelGroup = new THREE.Group();
  private supercarSightlineGroup = new THREE.Group();
  private rearLoungeGroup = new THREE.Group();
  private centerStackGroup = new THREE.Group();
  private chronoGroup = new THREE.Group();

  private clutchPedalPivot = new THREE.Group();
  private brakePedalPivot = new THREE.Group();
  private throttlePedalPivot = new THREE.Group();
  private wiperLeftPivot = new THREE.Group();
  private wiperRightPivot = new THREE.Group();

  // Dynamic per-car PBR materials & textures
  private bodyPaintMat!: THREE.MeshPhysicalMaterial;
  private carWeatherUniforms: CarWeatherSurfaceUniforms = createCarWeatherUniforms();
  private lastBodyWeatherId: WeatherId | null = null;
  private lastBodyBackgroundId: BackgroundId | null = null;
  private readonly _tmpWhiteColor = new THREE.Color(0xffffff);
  private activeReflectionScale = 1.0;
  private baseBodyEnvMapIntensity = 1.45;
  private upholsteryMat!: THREE.MeshStandardMaterial;
  private secondaryLeatherMat!: THREE.MeshStandardMaterial;
  private seatBolsterMat!: THREE.MeshStandardMaterial;
  private seatInsertMat!: THREE.MeshStandardMaterial;
  private alcantaraMat!: THREE.MeshStandardMaterial;
  private cabinFloorSurfaceMat!: THREE.MeshStandardMaterial;
  private structuralTrimMat!: THREE.MeshStandardMaterial;
  private rearBulkheadAcousticMat!: THREE.MeshStandardMaterial;
  private rearPrivacyGlassMat!: THREE.MeshStandardMaterial;
  private horologyBrassMat!: THREE.MeshStandardMaterial;
  private stitchAccentMat!: THREE.MeshStandardMaterial;
  private pipingMat!: THREE.MeshStandardMaterial;
  private trimInlayMat!: THREE.MeshPhysicalMaterial;
  private metalTrimMat!: THREE.MeshStandardMaterial;
  private chromeMat!: THREE.MeshStandardMaterial;
  private knurledMat!: THREE.MeshStandardMaterial;
  private shiftKnobMat!: THREE.MeshPhysicalMaterial;
  private crystalKnobMat!: THREE.MeshPhysicalMaterial;
  private starterCoverMat!: THREE.MeshPhysicalMaterial;
  private wsGlassMat!: THREE.MeshStandardMaterial;
  private ambientLedMat!: THREE.MeshStandardMaterial;
  private ambientSecondaryLedMat!: THREE.MeshStandardMaterial;
  private galleryArtMat!: THREE.MeshStandardMaterial;
  private dashButtonBacklightMat!: THREE.MeshStandardMaterial;
  private steeringButtonBacklightMat!: THREE.MeshStandardMaterial;
  private startBtnGlowMat!: THREE.MeshStandardMaterial;
  private clusterScreenMat!: THREE.MeshStandardMaterial;
  private infoScreenMat!: THREE.MeshStandardMaterial;
  private chronoFaceMat!: THREE.MeshStandardMaterial;
  private passengerScreenMat!: THREE.MeshStandardMaterial;
  private clutchPadMaterial!: THREE.MeshStandardMaterial;
  private wheelBiteLedMat!: THREE.MeshStandardMaterial;

  private carbonTex!: THREE.CanvasTexture;
  private forgedCarbonTex!: THREE.CanvasTexture;
  private brushedMetalTex!: THREE.CanvasTexture;
  private guillocheTex!: THREE.CanvasTexture;
  private galleryArtTex!: THREE.CanvasTexture;
  private walnutTex!: THREE.CanvasTexture;
  private leatherTex!: THREE.CanvasTexture;
  private leatherBumpTex!: THREE.CanvasTexture;
  private perforatedLeatherTex!: THREE.CanvasTexture;
  private alcantaraPbr!: SeatPBRTextureSet;
  private carpetPbr!: SeatPBRTextureSet;
  private defrosterGrilleTex!: THREE.CanvasTexture;
  private seatBolsterPbr!: SeatPBRTextureSet;
  private smoothNappaPbr!: SeatPBRTextureSet;
  private seatQuiltedPbr!: SeatPBRTextureSet;
  private seatRibbedPbr!: SeatPBRTextureSet;
  private dashPolymerPbr!: DashboardSurfaceMaps;
  private dashCarbonPbr!: DashboardSurfaceMaps;
  private dashForgedCarbonPbr!: DashboardSurfaceMaps;
  private dashWalnutPbr!: DashboardSurfaceMaps;
  private dashMetalPbr!: DashboardSurfaceMaps;
  private defrosterPbr!: DashboardSurfaceMaps;
  private knurledTex!: THREE.CanvasTexture;
  private speakerTex!: THREE.CanvasTexture;
  private gatePlateTex!: THREE.CanvasTexture;
  private gatePlateAoTex!: THREE.CanvasTexture;
  private knobCapTex!: THREE.CanvasTexture;
  private mirrorTex!: THREE.CanvasTexture;
  private aoSharedUniforms: InteriorAOSharedUniforms =
    createInteriorAOSharedUniforms();

  private cabinDomeLight!: THREE.PointLight;
  private dashBounceLight!: THREE.PointLight;
  private cabinAmbientFillLight!: THREE.PointLight;
  private targetColorTmp = new THREE.Color();

  private headlightBeamLeft!: THREE.SpotLight;
  private headlightBeamRight!: THREE.SpotLight;

  // Instrument cluster canvas
  private dashCanvas!: HTMLCanvasElement;
  private dashCtx!: CanvasRenderingContext2D;
  private dashTexture!: THREE.CanvasTexture;

  // Center infotainment screen canvas
  private infoCanvas!: HTMLCanvasElement;
  private infoCtx!: CanvasRenderingContext2D;
  private infoTexture!: THREE.CanvasTexture;

  // Analog dash chronometer canvas
  private chronoCanvas!: HTMLCanvasElement;
  private chronoCtx!: CanvasRenderingContext2D;
  private chronoTexture!: THREE.CanvasTexture;

  // Co-Pilot Passenger OLED fascia display canvas
  private passengerCanvas!: HTMLCanvasElement;
  private passengerCtx!: CanvasRenderingContext2D;
  private passengerTexture!: THREE.CanvasTexture;

  // 2025-2026 Panoramic Windshield HUD (PHUD) projection strip
  private phudCanvas!: HTMLCanvasElement;
  private phudCtx!: CanvasRenderingContext2D;
  private phudTexture!: THREE.CanvasTexture;
  private phudScreenMat!: THREE.MeshBasicMaterial;
  private phudAccentHexStr = '#38bdf8';

  private lastDashDrawMs = 0;
  private lastChronoDrawMs = 0;
  private lastClusterDrawKey = '';
  private lastPhudDrawKey = '';
  private lastInfoDrawKey = '';
  private lastPassengerDrawKey = '';
  private lastChronoDrawKey = '';
  private dashRedrawIntervalMs = 42;
  private lightBudgetMode: 'balanced' | 'full' = 'full';
  private detailShadowsEnabled = true;
  private activeCar: CarPreset = DEFAULT_CAR;
  private activeSpec: CarInteriorSpec = getCarInteriorSpec(DEFAULT_CAR);
  private activeShifterLayout: ShifterLayoutSpec = getCarShifterLayout(
    DEFAULT_CAR.id
  );

  // Spatial XR companion card (for VR headset users)
  public vrCard!: xb.UICard;
  private vrStatusText!: xb.UIText;
  private vrShiftText!: xb.UIText;
  private vrInstructionText!: xb.UIText;

  private shifterMechState: ShifterMechanicalState =
    createInitialShifterMechanicalState(getCarShifterLayout(DEFAULT_CAR.id));
  private pendingGrindVisual = false;
  private shiftKickStrength = 0;
  private shiftKickTime = 0;
  private gearGrindTimer = 0;
  private wiperPhase = 0;
  private readonly windshieldWeatherUniforms = {
    uWsRainAmount: {value: 0},
    uWsRainTime: {value: 0},
    uWsWiperSweep: {value: 0},
  };
  private signalBlinkTime = 0;
  private callbacks: CockpitCallbacks;
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private detailShadowMeshes: THREE.Mesh[] = [];

  private resetDashScreenDirtyKeys(): void {
    this.lastClusterDrawKey = '';
    this.lastPhudDrawKey = '';
    this.lastInfoDrawKey = '';
    this.lastPassengerDrawKey = '';
    this.lastChronoDrawKey = '';
    this.lastShifterBadgeKey = '';
  }

  public setRedrawIntervalMs(ms: number): void {
    const clamped = Math.max(33, Math.min(120, Math.round(ms)));
    if (this.dashRedrawIntervalMs === clamped) return;
    this.dashRedrawIntervalMs = clamped;
    this.resetDashScreenDirtyKeys();
  }

  public setMaxAnisotropy(cap: number): void {
    const clamped = Math.max(1, Math.min(8, Math.round(cap)));
    for (const tex of this.disposableTextures) {
      if (tex.anisotropy !== clamped) {
        tex.anisotropy = clamped;
        tex.needsUpdate = true;
      }
    }
  }

  public setGraphicsProfile(
    budget: 'balanced' | 'full',
    detailShadows = budget === 'full',
    reflectionScale = 1.0
  ): void {
    const nextRefScale = Math.max(0.1, Math.min(1.0, reflectionScale));
    this.activeReflectionScale = nextRefScale;
    if (this.bodyPaintMat) {
      this.bodyPaintMat.envMapIntensity =
        this.baseBodyEnvMapIntensity * this.activeReflectionScale;
    }
    if (this.trimInlayMat) {
      this.trimInlayMat.envMapIntensity = 1.24 * nextRefScale;
    }
    if (this.metalTrimMat) {
      this.metalTrimMat.envMapIntensity = 1.34 * nextRefScale;
    }
    if (this.chromeMat) {
      this.chromeMat.envMapIntensity = 1.48 * nextRefScale;
    }
    if (this.knurledMat) {
      this.knurledMat.envMapIntensity = 1.28 * nextRefScale;
    }
    if (this.shiftKnobMat) {
      this.shiftKnobMat.envMapIntensity = 1.36 * nextRefScale;
    }
    if (this.crystalKnobMat) {
      this.crystalKnobMat.envMapIntensity = 1.56 * nextRefScale;
    }
    if (this.wsGlassMat) {
      this.wsGlassMat.envMapIntensity = 1.38 * nextRefScale;
    }
    const changed =
      this.lightBudgetMode !== budget || this.detailShadowsEnabled !== detailShadows;
    this.lightBudgetMode = budget;
    this.detailShadowsEnabled = detailShadows;
    if (this.cabinAmbientFillLight) {
      this.cabinAmbientFillLight.visible = budget === 'full';
    }
    const wantClearcoat = budget === 'full';
    const setClearcoat = (
      mat: THREE.MeshPhysicalMaterial | undefined,
      fullValue: number
    ) => {
      if (!mat) return;
      const target = wantClearcoat ? fullValue : 0;
      const had = mat.clearcoat > 0.01;
      const want = target > 0.01;
      mat.clearcoat = target;
      if (had !== want) mat.needsUpdate = true;
    };
    const trimFullClearcoat =
      this.activeSpec.trimKind === 'walnut'
        ? 0.95
        : this.activeSpec.trimKind === 'forged_carbon'
          ? 0.78
          : this.activeSpec.trimKind === 'titanium'
            ? 0.45
            : this.activeSpec.trimKind === 'aluminum'
              ? 0.24
              : 0.88;
    setClearcoat(this.trimInlayMat, trimFullClearcoat);
    setClearcoat(this.shiftKnobMat, 0.65);
    setClearcoat(this.crystalKnobMat, 1.0);
    setClearcoat(this.starterCoverMat, 0.85);

    if (changed) {
      // Interior depth & crevice shading use baked AO + normal maps instead of real-time cockpit shadows.
      for (const mesh of this.detailShadowMeshes) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
      this.resetDashScreenDirtyKeys();
    }
  }

  public triggerShiftKick(
    rpmIntensity: number,
    quality: DrivetrainState['lastShiftQuality']
  ): void {
    const qualityBoost =
      quality === 'grind' ? 1.4 : quality === 'rough' ? 1.25 : 1.0;
    this.shiftKickStrength = Math.min(
      1.4,
      (0.28 + Math.max(0, Math.min(1, rpmIntensity)) * 0.72) * qualityBoost
    );
    this.shiftKickTime = 0;
    if (quality === 'grind') {
      this.gearGrindTimer = 0.65;
      this.pendingGrindVisual = true;
    }
  }

  constructor(callbacks: CockpitCallbacks) {
    super();
    this.callbacks = callbacks;
    this.name = 'Manual Car Cockpit';
    this.initInteriorTexturesAndMaterials();
    this.buildCabin();
    this.buildDoorPanelsAndSeats();
    this.buildSteeringWheel();
    this.buildDashboardCluster();
    this.buildPanoramicHud();
    this.buildInfotainmentAndChrono();
    this.buildCoPilotDisplay();
    this.buildShifterAndHandbrake();
    this.buildPedals();
    this.buildWipersAndLights();
    this.buildVrCompanionCard();
    this.configureCockpitShadows();
    this.applyCar(DEFAULT_CAR);
    updateInteriorAOUniforms(this.aoSharedUniforms, this);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }

  private replaceTrackedTex<T extends THREE.Texture>(oldTex: T, newTex: T): T {
    const idx = this.disposableTextures.indexOf(oldTex);
    if (idx >= 0) {
      this.disposableTextures[idx] = newTex;
    } else {
      this.disposableTextures.push(newTex);
    }
    oldTex.dispose();
    return newTex;
  }

  private configureCockpitShadows(): void {
    // Cockpit depth & crevice contrast are provided by baked aoMap/normalMap + procedural interiorAO,
    // avoiding expensive real-time shadow-map passes inside the cabin.
    this.detailShadowMeshes.length = 0;
    this.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.userData.detailShadow = false;
      obj.castShadow = false;
      obj.receiveShadow = false;
    });
  }

  private initInteriorTexturesAndMaterials(): void {
    this.carbonTex = this.trackTex(createCarbonWeaveTexture(4));
    this.forgedCarbonTex = this.trackTex(createForgedCarbonTexture());
    this.brushedMetalTex = this.trackTex(createBrushedMetalTexture(4));
    this.guillocheTex = this.trackTex(createGuillocheMetalTexture(4));
    this.galleryArtTex = this.trackTex(createCrystalGalleryTexture('#93c5fd', 4));
    this.walnutTex = this.trackTex(createBurlWalnutTexture(4));
    this.leatherTex = this.trackTex(createPerforatedLeatherTexture(false, 4));
    this.leatherBumpTex = this.trackTex(createLeatherBumpTexture(4));
    this.perforatedLeatherTex = this.trackTex(
      createPerforatedLeatherTexture(true, 4)
    );
    this.alcantaraPbr = createAlcantaraPBRMaps(4);
    this.trackTex(this.alcantaraPbr.colorMap);
    this.trackTex(this.alcantaraPbr.normalMap);
    this.trackTex(this.alcantaraPbr.roughnessMap);
    this.trackTex(this.alcantaraPbr.aoMap);

    this.carpetPbr = createCarpetPBRMaps(4);
    this.trackTex(this.carpetPbr.colorMap);
    this.trackTex(this.carpetPbr.normalMap);
    this.trackTex(this.carpetPbr.roughnessMap);
    this.trackTex(this.carpetPbr.aoMap);
    this.defrosterGrilleTex = this.trackTex(createDefrosterGrilleTexture(4));

    this.seatBolsterPbr = createSeatLeatherPBRMaps('bolster', 4);
    this.trackTex(this.seatBolsterPbr.colorMap);
    this.trackTex(this.seatBolsterPbr.normalMap);
    this.trackTex(this.seatBolsterPbr.roughnessMap);
    this.trackTex(this.seatBolsterPbr.aoMap);

    this.smoothNappaPbr = createSeatLeatherPBRMaps('smooth_nappa', 4);
    this.trackTex(this.smoothNappaPbr.colorMap);
    this.trackTex(this.smoothNappaPbr.normalMap);
    this.trackTex(this.smoothNappaPbr.roughnessMap);
    this.trackTex(this.smoothNappaPbr.aoMap);

    this.seatQuiltedPbr = createSeatLeatherPBRMaps('quilted_diamond', 4);
    this.trackTex(this.seatQuiltedPbr.colorMap);
    this.trackTex(this.seatQuiltedPbr.normalMap);
    this.trackTex(this.seatQuiltedPbr.roughnessMap);
    this.trackTex(this.seatQuiltedPbr.aoMap);

    this.seatRibbedPbr = createSeatLeatherPBRMaps('ribbed_sport', 4);
    this.trackTex(this.seatRibbedPbr.colorMap);
    this.trackTex(this.seatRibbedPbr.normalMap);
    this.trackTex(this.seatRibbedPbr.roughnessMap);
    this.trackTex(this.seatRibbedPbr.aoMap);

    const trackDashSurface = (kind: Parameters<typeof createDashboardSurfaceMaps>[0]): DashboardSurfaceMaps => {
      const maps = createDashboardSurfaceMaps(kind, 4);
      this.trackTex(maps.normalMap);
      this.trackTex(maps.aoMap);
      return maps;
    };
    this.dashPolymerPbr = trackDashSurface('polymer');
    this.dashCarbonPbr = trackDashSurface('carbon');
    this.dashForgedCarbonPbr = trackDashSurface('forged_carbon');
    this.dashWalnutPbr = trackDashSurface('walnut');
    this.dashMetalPbr = trackDashSurface('brushed_metal');
    this.defrosterPbr = trackDashSurface('defroster');

    this.knurledTex = this.trackTex(createKnurledMetalTexture(4));
    this.speakerTex = this.trackTex(createSpeakerMeshTexture(4));
    this.gatePlateTex = this.trackTex(createShiftGatePlateTexture('#38bdf8', 4));
    this.gatePlateAoTex = this.trackTex(createShiftGateAOTexture(4));
    this.knobCapTex = this.trackTex(createShiftKnobCapTexture('#ef4444', 4));
    this.mirrorTex = this.trackTex(createRearviewReflectionTexture(4));

    this.upholsteryMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1a1e26,
          map: this.smoothNappaPbr.colorMap,
          normalMap: this.smoothNappaPbr.normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: this.smoothNappaPbr.roughnessMap,
          aoMap: this.smoothNappaPbr.aoMap,
          aoMapIntensity: 0.72,
          roughness: 0.72,
          metalness: 0.05,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'leather'}
    );

    this.secondaryLeatherMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x6b442a,
          map: this.smoothNappaPbr.colorMap,
          normalMap: this.smoothNappaPbr.normalMap,
          normalScale: new THREE.Vector2(0.58, 0.58),
          roughnessMap: this.smoothNappaPbr.roughnessMap,
          aoMap: this.smoothNappaPbr.aoMap,
          aoMapIntensity: 0.74,
          roughness: 0.68,
          metalness: 0.06,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'leather2'}
    );

    this.seatBolsterMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1a1e26,
          map: this.seatBolsterPbr.colorMap,
          normalMap: this.seatBolsterPbr.normalMap,
          normalScale: new THREE.Vector2(1.0, 1.0),
          roughnessMap: this.seatBolsterPbr.roughnessMap,
          aoMap: this.seatBolsterPbr.aoMap,
          aoMapIntensity: 0.78,
          roughness: 0.68,
          metalness: 0.05,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'seat-bolster'}
    );

    this.seatInsertMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x6b442a,
          map: this.seatQuiltedPbr.colorMap,
          normalMap: this.seatQuiltedPbr.normalMap,
          normalScale: new THREE.Vector2(1.28, 1.28),
          roughnessMap: this.seatQuiltedPbr.roughnessMap,
          aoMap: this.seatQuiltedPbr.aoMap,
          aoMapIntensity: 0.84,
          roughness: 0.72,
          metalness: 0.04,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'seat-insert'}
    );

    this.alcantaraMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161920,
          map: this.alcantaraPbr.colorMap,
          normalMap: this.alcantaraPbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: this.alcantaraPbr.roughnessMap,
          aoMap: this.alcantaraPbr.aoMap,
          aoMapIntensity: 0.72,
          roughness: 0.92,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.92, directWeight: 0.42, variantKey: 'alcantara'}
    );

    this.stitchAccentMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd4a373,
          roughness: 0.55,
          metalness: 0.08,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.78, directWeight: 0.34, variantKey: 'stitch'}
    );

    this.pipingMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe6c39c,
          roughness: 0.48,
          metalness: 0.06,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.72, directWeight: 0.30, variantKey: 'piping'}
    );

    this.trimInlayMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: this.carbonTex,
          normalMap: this.dashCarbonPbr.normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          aoMap: this.dashCarbonPbr.aoMap,
          aoMapIntensity: 0.76,
          roughness: 0.24,
          metalness: 0.35,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
          envMapIntensity: 1.24,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.80, directWeight: 0.35, variantKey: 'inlay'}
    );

    this.metalTrimMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          map: this.brushedMetalTex,
          normalMap: this.dashMetalPbr.normalMap,
          normalScale: new THREE.Vector2(0.42, 0.42),
          aoMap: this.dashMetalPbr.aoMap,
          aoMapIntensity: 0.62,
          roughness: 0.34,
          metalness: 0.76,
          envMapIntensity: 1.34,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.72, directWeight: 0.28, variantKey: 'metal'}
    );

    this.chromeMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xb8c2d0,
          roughness: 0.18,
          metalness: 0.9,
          envMapIntensity: 1.48,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.58, directWeight: 0.20, variantKey: 'chrome'}
    );

    this.knurledMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          map: this.knurledTex,
          normalMap: this.dashMetalPbr.normalMap,
          normalScale: new THREE.Vector2(0.45, 0.45),
          aoMap: this.dashMetalPbr.aoMap,
          aoMapIntensity: 0.65,
          bumpMap: this.knurledTex,
          bumpScale: 0.004,
          roughness: 0.36,
          metalness: 0.82,
          envMapIntensity: 1.28,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.72, directWeight: 0.28, variantKey: 'knurled'}
    );

    this.shiftKnobMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xd1d5db,
          roughness: 0.24,
          metalness: 0.58,
          clearcoat: 0.65,
          clearcoatRoughness: 0.16,
          envMapIntensity: 1.36,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.76, directWeight: 0.32, variantKey: 'knob'}
    );

    this.crystalKnobMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          roughness: 0.06,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          envMapIntensity: 1.56,
          transparent: true,
          opacity: 0.88,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.48, directWeight: 0.16, variantKey: 'crystal'}
    );

    const bodyNormalTex = this.trackTex(createCarPaintOrangePeelNormalMap(4));
    this.bodyPaintMat = applyCarSurfaceWeatheringShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: DEFAULT_CAR.paintHex,
          roughness: 0.19,
          metalness: 0.50,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          clearcoatNormalMap: bodyNormalTex,
          clearcoatNormalScale: new THREE.Vector2(0.06, 0.06),
          envMapIntensity: 1.45,
        })
      ),
      'body',
      this.carWeatherUniforms
    );

    this.ambientLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.42,
        roughness: 0.3,
      })
    );

    this.ambientSecondaryLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf5d08a,
        emissive: 0xf5d08a,
        emissiveIntensity: 0.32,
        roughness: 0.28,
      })
    );

    this.galleryArtMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: this.galleryArtTex,
        emissive: 0xffffff,
        emissiveMap: this.galleryArtTex,
        emissiveIntensity: 0.52,
        roughness: 0.35,
        metalness: 0.05,
      })
    );

    this.dashButtonBacklightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.18,
      })
    );

    this.steeringButtonBacklightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.18,
      })
    );

    this.startBtnGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.55,
        roughness: 0.32,
        metalness: 0.35,
      })
    );
  }

  private buildCabin(): void {
    const shell = CABIN_SHELL;
    const carpetMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x101319,
          map: this.carpetPbr.colorMap,
          normalMap: this.carpetPbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: this.carpetPbr.roughnessMap,
          aoMap: this.carpetPbr.aoMap,
          aoMapIntensity: 0.82,
          roughness: 0.94,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.96, directWeight: 0.48, variantKey: 'carpet'}
    );
    this.cabinFloorSurfaceMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x101319,
          map: this.carpetPbr.colorMap,
          normalMap: this.carpetPbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: this.carpetPbr.roughnessMap,
          aoMap: this.carpetPbr.aoMap,
          aoMapIntensity: 0.82,
          roughness: 0.94,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.96, directWeight: 0.48, variantKey: 'cabin_floor'}
    );
    this.rearBulkheadAcousticMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161920,
          map: this.alcantaraPbr.colorMap,
          normalMap: this.alcantaraPbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: this.alcantaraPbr.roughnessMap,
          aoMap: this.alcantaraPbr.aoMap,
          aoMapIntensity: 0.74,
          roughness: 0.92,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.92, directWeight: 0.42, variantKey: 'rear_bulkhead'}
    );
    this.horologyBrassMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd4a373,
          roughness: 0.24,
          metalness: 0.88,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.65, directWeight: 0.25, variantKey: 'horology_brass'}
    );
    this.rearPrivacyGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.13,
        roughness: 0.06,
        metalness: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const darkPlasticMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x12151b,
          normalMap: this.dashPolymerPbr.normalMap,
          normalScale: new THREE.Vector2(0.45, 0.45),
          aoMap: this.dashPolymerPbr.aoMap,
          aoMapIntensity: 0.78,
          roughness: 0.78,
          metalness: 0.08,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.92, directWeight: 0.42, variantKey: 'plastic'}
    );
    this.structuralTrimMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x12151b,
          normalMap: this.dashPolymerPbr.normalMap,
          normalScale: new THREE.Vector2(0.48, 0.48),
          aoMap: this.dashPolymerPbr.aoMap,
          aoMapIntensity: 0.78,
          roughness: 0.78,
          metalness: 0.08,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.92, directWeight: 0.42, variantKey: 'structural_trim'}
    );
    const rubberSealMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0d11,
          roughness: 0.91,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.45, variantKey: 'rubberseal'}
    );
    const defrosterGrilleMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.defrosterGrilleTex,
          normalMap: this.defrosterPbr.normalMap,
          normalScale: new THREE.Vector2(0.85, 0.85),
          aoMap: this.defrosterPbr.aoMap,
          aoMapIntensity: 0.84,
          roughness: 0.72,
          metalness: 0.08,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.90, directWeight: 0.40, variantKey: 'defroster'}
    );
    const headlinerMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1d2129,
          map: this.alcantaraPbr.colorMap,
          normalMap: this.alcantaraPbr.normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: this.alcantaraPbr.roughnessMap,
          aoMap: this.alcantaraPbr.aoMap,
          aoMapIntensity: 0.68,
          roughness: 0.92,
          metalness: 0.03,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.86, directWeight: 0.38, variantKey: 'headliner'}
    );
    const mirrorGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: this.mirrorTex,
        roughness: 0.08,
        metalness: 0.72,
        clearcoat: 1.0,
      })
    );

    // Dynamic environment-reactive cabin lighting: sky dome fill, windshield bounce & ambient LED spill
    this.cabinDomeLight = new THREE.PointLight(0xf1f5f9, 1.35, 3.2, 1.35);
    this.cabinDomeLight.position.set(0.18, 1.48, -0.18);
    this.add(this.cabinDomeLight);

    this.dashBounceLight = new THREE.PointLight(0xfef3c7, 0.5, 2.2, 1.35);
    this.dashBounceLight.position.set(0.24, 0.96, -0.22);
    this.add(this.dashBounceLight);

    this.cabinAmbientFillLight = new THREE.PointLight(0x38bdf8, 0.16, 2.3, 1.5);
    this.cabinAmbientFillLight.position.set(0.22, 0.88, -0.34);
    this.add(this.cabinAmbientFillLight);

    // 1. Sealed Cabin Floor Tub, Carpeted/Monocoque Toe-Board, Firewall, Rocker Sills & Kick Panels
    const floor = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(shell.floor.width, shell.floor.height, shell.floor.depth)
      ),
      this.cabinFloorSurfaceMat
    );
    floor.position.set(shell.floor.x, shell.floor.y, shell.floor.z);
    floor.xb = {pointerEvents: 'none'};
    this.add(floor);

    const toeBoard = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.toeBoard.width,
          shell.toeBoard.height,
          shell.toeBoard.depth
        )
      ),
      this.cabinFloorSurfaceMat
    );
    toeBoard.position.set(shell.toeBoard.x, shell.toeBoard.y, shell.toeBoard.z);
    toeBoard.rotation.x = shell.toeBoard.rotX;
    toeBoard.xb = {pointerEvents: 'none'};
    this.add(toeBoard);

    const firewall = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.firewall.width,
          shell.firewall.height,
          shell.firewall.depth
        )
      ),
      this.structuralTrimMat
    );
    firewall.position.set(shell.firewall.x, shell.firewall.y, shell.firewall.z);
    firewall.xb = {pointerEvents: 'none'};
    this.add(firewall);

    // Driver & Passenger Contoured Floor Mats (toggled off on stripped Hypercar monocoques)
    const matBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.012, 0.56));
    const matTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.468, 0.009, 0.568));
    const heelPadGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.005, 0.14));
    for (const matX of [-0.02, 0.62]) {
      const matTrim = new THREE.Mesh(matTrimGeo, this.stitchAccentMat);
      matTrim.position.set(matX, 0.065, -0.34);
      matTrim.xb = {pointerEvents: 'none'};
      const floorMat = new THREE.Mesh(matBaseGeo, carpetMat);
      floorMat.position.set(matX, 0.067, -0.34);
      floorMat.xb = {pointerEvents: 'none'};
      this.floorMatsGroup.add(matTrim, floorMat);
    }
    const driverHeelPad = new THREE.Mesh(heelPadGeo, rubberSealMat);
    driverHeelPad.position.set(-0.02, 0.075, -0.50);
    driverHeelPad.xb = {pointerEvents: 'none'};
    this.floorMatsGroup.add(driverHeelPad);
    this.add(this.floorMatsGroup);

    // Full-length structural side rocker sills, front kick panels, dash end-caps, wheelhouses & outer skirts
    const rockerGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.rockerSill.width,
        shell.rockerSill.height,
        shell.rockerSill.depth
      )
    );
    const outerSkirtGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.28, 1.98));
    const kickGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.frontKickPanel.width,
        shell.frontKickPanel.height,
        shell.frontKickPanel.depth
      )
    );
    const dashCapGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.dashEndCap.width,
        shell.dashEndCap.height,
        shell.dashEndCap.depth
      )
    );
    for (const side of [-1, 1]) {
      const wx = side === -1 ? shell.leftWallCenterX : shell.rightWallCenterX;
      const rocker = new THREE.Mesh(rockerGeo, this.cabinFloorSurfaceMat);
      rocker.position.set(wx, shell.rockerSill.y, shell.rockerSill.z);
      rocker.xb = {pointerEvents: 'none'};

      const outerSkirt = new THREE.Mesh(outerSkirtGeo, this.bodyPaintMat);
      outerSkirt.position.set(wx + side * 0.065, 0.145, -0.09);
      outerSkirt.xb = {pointerEvents: 'none'};

      const kickPanel = new THREE.Mesh(kickGeo, this.structuralTrimMat);
      kickPanel.position.set(wx, shell.frontKickPanel.y, shell.frontKickPanel.z);
      kickPanel.xb = {pointerEvents: 'none'};

      const dashEndCap = new THREE.Mesh(dashCapGeo, this.structuralTrimMat);
      dashEndCap.position.set(wx, shell.dashEndCap.y, shell.dashEndCap.z);
      dashEndCap.xb = {pointerEvents: 'none'};

      this.add(rocker, outerSkirt, kickPanel, dashEndCap);
    }

    // Hypercar Structural Jewelry Group: exposed CNC titanium heel-plates, tub sill rails, billet bolts & rear truss
    const heelPlateGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.010, 0.34));
    const heelRibGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.005, 0.014));
    const boltGeo = this.trackGeo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 6));
    for (const hx of [-0.02, 0.62]) {
      const plate = new THREE.Mesh(heelPlateGeo, this.metalTrimMat);
      plate.position.set(hx, 0.067, -0.44);
      plate.xb = {pointerEvents: 'none'};
      this.hyperStructuralGroup.add(plate);
      for (const rz of [-0.54, -0.47, -0.40, -0.33]) {
        const rib = new THREE.Mesh(heelRibGeo, this.chromeMat);
        rib.position.set(hx, 0.073, rz);
        rib.xb = {pointerEvents: 'none'};
        this.hyperStructuralGroup.add(rib);
      }
      for (const [bx, bz] of [
        [-0.13, -0.58],
        [0.13, -0.58],
        [-0.13, -0.30],
        [0.13, -0.30],
      ]) {
        const bolt = new THREE.Mesh(boltGeo, this.horologyBrassMat);
        bolt.position.set(hx + bx, 0.075, bz);
        bolt.xb = {pointerEvents: 'none'};
        this.hyperStructuralGroup.add(bolt);
      }
    }

    const tubRailGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.032, 1.32));
    const tubFlangeGeo = this.trackGeo(new THREE.BoxGeometry(0.018, 0.014, 0.44));
    for (const side of [-1, 1]) {
      const rx = side === -1 ? -0.422 : 0.862;
      const rail = new THREE.Mesh(tubRailGeo, this.metalTrimMat);
      rail.position.set(rx, 0.255, -0.22);
      rail.xb = {pointerEvents: 'none'};
      this.hyperStructuralGroup.add(rail);
      for (let bz = -0.74; bz <= 0.34; bz += 0.18) {
        const stud = new THREE.Mesh(boltGeo, this.chromeMat);
        stud.rotation.z = Math.PI / 2;
        stud.position.set(rx - side * 0.018, 0.255, bz);
        stud.xb = {pointerEvents: 'none'};
        this.hyperStructuralGroup.add(stud);
      }
      const tunnelFlange = new THREE.Mesh(tubFlangeGeo, this.metalTrimMat);
      tunnelFlange.position.set(0.275 + side * 0.155, 0.505, -0.30);
      tunnelFlange.xb = {pointerEvents: 'none'};
      this.hyperStructuralGroup.add(tunnelFlange);
    }

    // Exposed CNC machined titanium tunnel cross-arch & footwell firewall strut bar
    const fwStrut = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.24, 12)),
      this.metalTrimMat
    );
    fwStrut.rotation.z = Math.PI / 2;
    fwStrut.position.set(0.22, 0.51, -0.80);
    fwStrut.xb = {pointerEvents: 'none'};
    this.hyperStructuralGroup.add(fwStrut);

    // Rear bulkhead machined titanium X-brace truss & billet center gusset framed inside rear bay (y=0.915..1.445)
    const rearRailGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.06, 12));
    for (const ry of [0.915, 1.445]) {
      const rail = new THREE.Mesh(rearRailGeo, this.metalTrimMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.22, ry, 0.705);
      rail.xb = {pointerEvents: 'none'};
      this.hyperStructuralGroup.add(rail);
    }
    const rearBraceBarGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 12));
    for (const dir of [-1, 1]) {
      const xBar = new THREE.Mesh(rearBraceBarGeo, this.metalTrimMat);
      xBar.position.set(0.22, 1.18, 0.705);
      xBar.rotation.z = dir * 1.09;
      xBar.xb = {pointerEvents: 'none'};
      this.hyperStructuralGroup.add(xBar);
    }
    const rearGusset = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 16)),
      this.horologyBrassMat
    );
    rearGusset.rotation.x = Math.PI / 2;
    rearGusset.position.set(0.22, 1.18, 0.692);
    rearGusset.xb = {pointerEvents: 'none'};
    const rearGussetBolt = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 6)),
      this.chromeMat
    );
    rearGussetBolt.rotation.x = Math.PI / 2;
    rearGussetBolt.position.set(0.22, 1.18, 0.688);
    rearGussetBolt.xb = {pointerEvents: 'none'};
    this.hyperStructuralGroup.add(rearGusset, rearGussetBolt);

    this.hyperStructuralGroup.visible = false;
    this.add(this.hyperStructuralGroup);

    // 2. Two-tier sculpted padded dashboard cowl (upper leather + lower bolster + stitched seam)
    const upperDashShape = new THREE.Shape();
    upperDashShape.moveTo(-0.22, -0.12);
    upperDashShape.lineTo(0.21, -0.12);
    upperDashShape.quadraticCurveTo(0.22, 0.05, 0.08, 0.075);
    upperDashShape.lineTo(-0.14, 0.07);
    upperDashShape.quadraticCurveTo(-0.22, 0.02, -0.22, -0.12);
    const upperDashGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(upperDashShape, {
        depth: 1.54,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.016,
        bevelSegments: 3,
      })
    );
    upperDashGeo.translate(0, 0, -0.77);
    upperDashGeo.rotateY(Math.PI / 2);
    const dashUpper = new THREE.Mesh(upperDashGeo, this.upholsteryMat);
    dashUpper.position.set(0.22, 0.79, -0.72);
    dashUpper.xb = {pointerEvents: 'none'};
    this.add(dashUpper);

    // Sculpted lower knee bolster & contoured passenger glovebox fascia
    const lowerBolsterShape = new THREE.Shape();
    lowerBolsterShape.moveTo(-0.11, -0.095);
    lowerBolsterShape.lineTo(0.11, -0.095);
    lowerBolsterShape.quadraticCurveTo(0.128, -0.02, 0.115, 0.085);
    lowerBolsterShape.lineTo(-0.105, 0.095);
    lowerBolsterShape.quadraticCurveTo(-0.125, 0.01, -0.11, -0.095);
    const lowerBolsterGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(lowerBolsterShape, {
        depth: 1.52,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
      })
    );
    lowerBolsterGeo.translate(0, 0, -0.76);
    lowerBolsterGeo.rotateY(Math.PI / 2);
    const dashLower = new THREE.Mesh(lowerBolsterGeo, this.secondaryLeatherMat);
    dashLower.position.set(0.22, 0.675, -0.68);
    dashLower.xb = {pointerEvents: 'none'};
    this.add(dashLower);

    // Contrast stitched brow seam nestled cleanly on upper dash brow (behind vents & center stack)
    const browStitch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.52, 0.0045, 0.006)),
      this.stitchAccentMat
    );
    browStitch.position.set(0.22, 0.870, -0.548);
    this.add(browStitch);

    // Secondary soft upper-dash ambient cove hairline tucked directly beneath brow stitch
    const upperDashCoveLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.0024, 0.004)),
      this.ambientSecondaryLedMat
    );
    upperDashCoveLed.position.set(0.22, 0.863, -0.548);
    upperDashCoveLed.xb = {pointerEvents: 'none'};
    this.add(upperDashCoveLed);

    // Chamfered Carbon / Walnut / Guilloche Titanium dashboard inlay fascia strips
    const makeBeveledFasciaGeo = (w: number, h: number, d: number) => {
      const s = new THREE.Shape();
      const hw = w * 0.5;
      const hh = h * 0.5;
      const r = Math.min(0.012, hh * 0.35);
      s.moveTo(-hw + r, -hh);
      s.lineTo(hw - r, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + r);
      s.lineTo(hw, hh - r);
      s.quadraticCurveTo(hw, hh, hw - r, hh);
      s.lineTo(-hw + r, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - r);
      s.lineTo(-hw, -hh + r);
      s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      const geo = this.trackGeo(
        new THREE.ExtrudeGeometry(s, {
          depth: d,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.004,
          bevelSegments: 2,
        })
      );
      geo.translate(0, 0, -d * 0.5);
      return geo;
    };

    const dashInlayRight = new THREE.Mesh(
      makeBeveledFasciaGeo(0.38, 0.064, 0.016),
      this.trimInlayMat
    );
    dashInlayRight.position.set(0.73, 0.798, -0.506);
    this.add(dashInlayRight);

    const dashInlayLeft = new THREE.Mesh(
      makeBeveledFasciaGeo(0.22, 0.064, 0.016),
      this.trimInlayMat
    );
    dashInlayLeft.position.set(-0.36, 0.798, -0.506);
    this.add(dashInlayLeft);

    // Satin chrome accent fillets framing the passenger dash fascia
    const passengerFilletTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.384, 0.0032, 0.004)),
      this.chromeMat
    );
    passengerFilletTop.position.set(0.73, 0.833, -0.495);
    const passengerFilletBot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.384, 0.0032, 0.004)),
      this.chromeMat
    );
    passengerFilletBot.position.set(0.73, 0.763, -0.495);
    this.add(passengerFilletTop, passengerFilletBot);

    // Subtle OEM ambient light guide tucked cleanly inside dash cove seam
    const ambientStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.28, 0.0028, 0.006)),
      this.ambientLedMat
    );
    ambientStrip.position.set(0.22, 0.752, -0.506);
    this.add(ambientStrip);

    // Passenger glovebox lid seam, brushed metallic release latch & driver headlight rotary switch pod
    const gloveboxLid = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.38, 0.135, 0.012)),
      this.secondaryLeatherMat
    );
    gloveboxLid.position.set(0.67, 0.652, -0.562);
    gloveboxLid.rotation.x = 0.06;
    const gloveboxSeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.384, 0.004, 0.014)),
      this.structuralTrimMat
    );
    gloveboxSeam.position.set(0.67, 0.720, -0.558);
    const gloveboxLatch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.046, 0.014, 0.008)),
      this.chromeMat
    );
    gloveboxLatch.position.set(0.54, 0.694, -0.553);
    this.add(gloveboxLid, gloveboxSeam, gloveboxLatch);

    const lightSwitchPod = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.088, 0.056, 0.014)),
      this.structuralTrimMat
    );
    lightSwitchPod.position.set(-0.36, 0.675, -0.558);
    const lightRotaryDial = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.014, 18)),
      this.knurledMat
    );
    lightRotaryDial.rotation.x = Math.PI / 2;
    lightRotaryDial.position.set(-0.36, 0.675, -0.548);
    const lightDialHalo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0165, 0.0014, 8, 20)),
      this.dashButtonBacklightMat
    );
    lightDialHalo.position.set(-0.36, 0.675, -0.548);
    this.add(lightSwitchPod, lightRotaryDial, lightDialHalo);

    const footwellStripGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.0032, 0.008));
    for (const fx of [-0.04, 0.56]) {
      const footwellLed = new THREE.Mesh(footwellStripGeo, this.ambientLedMat);
      footwellLed.position.set(fx, 0.576, -0.605);
      footwellLed.xb = {pointerEvents: 'none'};
      this.add(footwellLed);
    }

    const consoleEdgeStripGeo = this.trackGeo(new THREE.BoxGeometry(0.0026, 0.0024, 0.44));
    for (const cx of [0.157, 0.383]) {
      const consoleEdgeLed = new THREE.Mesh(consoleEdgeStripGeo, this.ambientLedMat);
      consoleEdgeLed.position.set(cx, 0.698, -0.24);
      consoleEdgeLed.xb = {pointerEvents: 'none'};
      this.add(consoleEdgeLed);
    }

    // Bespoke Crystal "Gallery" glass art showcase across passenger fascia
    this.galleryGlassGroup.position.set(0.675, 0.798, -0.492);
    this.galleryGlassGroup.rotation.y = 0.03;
    const galleryFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.312, 0.062, 0.014)),
      this.chromeMat
    );
    const galleryRecess = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.298, 0.052)),
      this.galleryArtMat
    );
    galleryRecess.position.z = 0.0078;
    galleryRecess.userData.noShadow = true;
    const galleryGlassCover = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.302, 0.055)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          transparent: true,
          opacity: 0.14,
          roughness: 0.04,
          metalness: 0.18,
          clearcoat: 1.0,
          depthWrite: false,
        })
      )
    );
    galleryGlassCover.position.z = 0.011;
    galleryGlassCover.xb = {pointerEvents: 'none'};
    this.galleryGlassGroup.add(galleryFrame, galleryRecess, galleryGlassCover);
    this.galleryGlassGroup.visible = false;
    this.add(this.galleryGlassGroup);

    // Clean symmetric extruded leather instrument binnacle hood framing the cluster snugly
    const binnacleArchShape = new THREE.Shape();
    const archSteps = 32;
    const outerRx = 0.208;
    const outerRy = 0.098;
    const innerRx = 0.195;
    const innerRy = 0.087;
    for (let i = 0; i <= archSteps; i++) {
      const a = Math.PI - (i / archSteps) * Math.PI;
      const x = Math.cos(a) * outerRx;
      const y = Math.sin(a) * outerRy;
      if (i === 0) binnacleArchShape.moveTo(x, -0.048);
      binnacleArchShape.lineTo(x, y);
    }
    binnacleArchShape.lineTo(outerRx, -0.048);
    binnacleArchShape.lineTo(innerRx, -0.048);
    for (let i = 0; i <= archSteps; i++) {
      const a = (i / archSteps) * Math.PI;
      binnacleArchShape.lineTo(Math.cos(a) * innerRx, Math.sin(a) * innerRy);
    }
    binnacleArchShape.lineTo(-innerRx, -0.048);
    binnacleArchShape.closePath();

    const binnacleGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(binnacleArchShape, {
        depth: 0.118,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 3,
      })
    );
    const binnacleMesh = new THREE.Mesh(binnacleGeo, this.upholsteryMat);
    binnacleMesh.position.set(0, 0.888, -0.630);
    binnacleMesh.rotation.x = -0.06;
    binnacleMesh.xb = {pointerEvents: 'none'};
    this.add(binnacleMesh);

    // Solid dark binnacle backing enclosure sealing behind gauge cluster bezel & upper dash
    const binnacleBackWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.41, 0.16, 0.14)),
      this.structuralTrimMat
    );
    binnacleBackWall.position.set(0, 0.890, -0.665);
    binnacleBackWall.rotation.x = -0.06;
    binnacleBackWall.xb = {pointerEvents: 'none'};
    this.add(binnacleBackWall);

    // Dual-Cowl Solid Sculpted Passenger Brow Pad + Swept Console Edge Bolster (GT sport layout)
    const paxBrowShape = new THREE.Shape();
    paxBrowShape.moveTo(-0.18, 0);
    paxBrowShape.quadraticCurveTo(-0.14, 0.032, 0, 0.034);
    paxBrowShape.quadraticCurveTo(0.14, 0.032, 0.18, 0);
    paxBrowShape.closePath();
    const paxBrowGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(paxBrowShape, {
        depth: 0.13,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      })
    );
    const passengerCowl = new THREE.Mesh(paxBrowGeo, this.upholsteryMat);
    passengerCowl.position.set(0.71, 0.858, -0.635);
    passengerCowl.rotation.x = -0.04;
    passengerCowl.xb = {pointerEvents: 'none'};
    const dividerBridge = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.028, 0.036, 0.26)),
      this.secondaryLeatherMat
    );
    dividerBridge.position.set(0.415, 0.708, -0.34);
    dividerBridge.rotation.x = 0.08;
    const dividerPiping = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.005, 0.006, 0.25)),
      this.pipingMat
    );
    dividerPiping.position.set(0.415, 0.728, -0.34);
    dividerPiping.rotation.x = 0.08;
    this.dualCowlArchGroup.add(passengerCowl, dividerBridge, dividerPiping);
    this.dualCowlArchGroup.visible = false;
    this.add(this.dualCowlArchGroup);

    // 3. Four signature automotive air vents (Turbine / Hexagonal Jet / Classic Luxury Organ-Stop)
    const ventPositions: Array<[number, number, number, number]> = [
      [-0.38, 0.802, -0.502, 0.14],
      [0.240, 0.944, -0.514, -0.04],
      [0.570, 0.944, -0.514, 0.06],
      [0.896, 0.806, -0.502, -0.16],
    ];
    const ventOuterGeo = this.trackGeo(new THREE.TorusGeometry(0.031, 0.0045, 10, 24));
    const ventCoreGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 20));
    const ventVaneGeo = this.trackGeo(new THREE.BoxGeometry(0.050, 0.0028, 0.012));
    const ventPipGeo = this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.014, 10));

    const hexBezelGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.037, 0.014, 6));
    const hexCoreGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 6));

    const organFrameGeo = this.trackGeo(new THREE.BoxGeometry(0.074, 0.042, 0.014));
    const organCoreGeo = this.trackGeo(new THREE.BoxGeometry(0.062, 0.031, 0.016));
    const organSlatGeo = this.trackGeo(new THREE.BoxGeometry(0.058, 0.0026, 0.010));
    const organPullGeo = this.trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, 0.018, 12));

    for (const [vx, vy, vz, yaw] of ventPositions) {
      // A: Turbine round vents
      const turbineG = new THREE.Group();
      turbineG.position.set(vx, vy, vz);
      turbineG.rotation.y = yaw;
      const ring = new THREE.Mesh(ventOuterGeo, this.chromeMat);
      const core = new THREE.Mesh(ventCoreGeo, darkPlasticMat);
      core.rotation.x = Math.PI / 2;
      core.position.z = -0.006;
      const v1 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      v1.position.y = 0.01;
      const v2 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      const v3 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      v3.position.y = -0.01;
      const pip = new THREE.Mesh(ventPipGeo, this.chromeMat);
      pip.rotation.x = Math.PI / 2;
      pip.position.z = 0.006;
      turbineG.add(ring, core, v1, v2, v3, pip);
      this.add(turbineG);
      this.ventStyleGroups.turbine.push(turbineG);

      // B: Hexagonal fighter-jet vents
      const hexG = new THREE.Group();
      hexG.position.set(vx, vy, vz);
      hexG.rotation.y = yaw;
      const hexFrame = new THREE.Mesh(hexBezelGeo, this.metalTrimMat);
      hexFrame.rotation.x = Math.PI / 2;
      hexFrame.rotation.y = Math.PI / 6;
      const hexCore = new THREE.Mesh(hexCoreGeo, darkPlasticMat);
      hexCore.rotation.x = Math.PI / 2;
      hexCore.rotation.y = Math.PI / 6;
      hexCore.position.z = 0.002;
      const hv1 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      hv1.position.y = 0.009;
      const hv2 = new THREE.Mesh(ventVaneGeo, this.metalTrimMat);
      hv2.position.y = -0.009;
      hexG.add(hexFrame, hexCore, hv1, hv2);
      this.add(hexG);
      this.ventStyleGroups.hex_jet.push(hexG);

      // C: Classic coachbuilt chrome organ-stop vents
      const organG = new THREE.Group();
      organG.position.set(vx, vy, vz);
      organG.rotation.y = yaw;
      const oFrame = new THREE.Mesh(organFrameGeo, this.chromeMat);
      const oCore = new THREE.Mesh(organCoreGeo, darkPlasticMat);
      oCore.position.z = 0.002;
      const os1 = new THREE.Mesh(organSlatGeo, this.chromeMat);
      os1.position.set(0, 0.009, 0.004);
      const os2 = new THREE.Mesh(organSlatGeo, this.chromeMat);
      os2.position.set(0, 0, 0.004);
      const os3 = new THREE.Mesh(organSlatGeo, this.chromeMat);
      os3.position.set(0, -0.009, 0.004);
      const oPull = new THREE.Mesh(organPullGeo, this.chromeMat);
      oPull.rotation.x = Math.PI / 2;
      oPull.position.set(0, 0, 0.011);
      organG.add(oFrame, oCore, os1, os2, os3, oPull);
      this.add(organG);
      this.ventStyleGroups.classic_organ.push(organG);
    }

    // 4. Three authentic Center Console Architectures (Sculpted Bridge / Raised Magnesium / Grand Tunnel)
    // Full-height grounded transmission tunnel (carpeted or raw monocoque carbon per philosophy)
    const tunnelFloor = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.tunnelBase.width,
          shell.tunnelBase.height,
          shell.tunnelBase.depth
        )
      ),
      this.cabinFloorSurfaceMat
    );
    tunnelFloor.position.set(shell.tunnelBase.x, shell.tunnelBase.y, shell.tunnelBase.z);
    tunnelFloor.xb = {pointerEvents: 'none'};
    this.add(tunnelFloor);

    // Console A: Sculpted Bridge (Hypercar / Supercar layout)
    const scBridge = this.consoleStyleGroups.sculpted_bridge;
    this.add(scBridge);
    const scBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.275, 0.25, 0.82)),
      this.secondaryLeatherMat
    );
    scBody.position.set(0.27, 0.57, -0.22);
    const scDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.022, 0.62)),
      this.trimInlayMat
    );
    scDeck.position.set(0.27, 0.692, -0.24);
    const scRailL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.032, 0.60)),
      this.metalTrimMat
    );
    scRailL.position.set(0.145, 0.698, -0.24);
    const scRailR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.032, 0.60)),
      this.metalTrimMat
    );
    scRailR.position.set(0.395, 0.698, -0.24);
    scBridge.add(scBody, scDeck, scRailL, scRailR);

    // Console B: Raised Magnesium Floating Bridge (Tauern / Nordmark Kalmar)
    const magBridge = this.consoleStyleGroups.raised_magnesium;
    this.add(magBridge);
    const magPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.29, 0.48)),
      this.metalTrimMat
    );
    magPillar.position.set(0.27, 0.545, -0.28);
    magPillar.rotation.x = 0.22;
    const magTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.245, 0.024, 0.56)),
      this.metalTrimMat
    );
    magTop.position.set(0.27, 0.696, -0.27);
    magBridge.add(magPillar, magTop);

    // Console C: Grand Luxury Veneer Tunnel (Coachbuilt Saloon / Grand Tourer)
    const grandTunnel = this.consoleStyleGroups.grand_tunnel;
    this.add(grandTunnel);
    const grandBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.30, 0.27, 0.86)),
      this.upholsteryMat
    );
    grandBody.position.set(0.27, 0.56, -0.20);
    const grandDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.27, 0.024, 0.66)),
      this.trimInlayMat
    );
    grandDeck.position.set(0.27, 0.690, -0.22);
    const grandBeading = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.008, 0.67)),
      this.chromeMat
    );
    grandBeading.position.set(0.27, 0.678, -0.22);
    grandTunnel.add(grandBody, grandDeck, grandBeading);

    // Twin metallic cupholder rings behind shifter + wireless smartphone charging dock
    const cupWellGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.031, 0.028, 20));
    const cupRingGeo = this.trackGeo(new THREE.TorusGeometry(0.036, 0.0035, 8, 22));
    for (const cz of [-0.075, -0.155]) {
      const well = new THREE.Mesh(cupWellGeo, darkPlasticMat);
      well.position.set(0.32, 0.684, cz);
      const ring = new THREE.Mesh(cupRingGeo, this.chromeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0.32, 0.700, cz);
      this.add(well, ring);
    }

    // Inductive Qi wireless charging pad beside cupholders on console deck
    const qiPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.068, 0.006, 0.125)),
      this.alcantaraMat
    );
    qiPad.position.set(0.215, 0.703, -0.115);
    const qiRim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.073, 0.003, 0.130)),
      this.ambientLedMat
    );
    qiRim.position.set(0.215, 0.700, -0.115);
    this.add(qiRim, qiPad);

    // Sculpted leather/Alcantara center-tunnel knee bolsters with contrast stitching
    const kneeBolsterGeo = this.trackGeo(new THREE.BoxGeometry(0.028, 0.105, 0.34));
    const kneeStitchGeo = this.trackGeo(new THREE.BoxGeometry(0.004, 0.004, 0.31));
    for (const side of [-1, 1]) {
      const kx = side === -1 ? 0.126 : 0.414;
      const pad = new THREE.Mesh(kneeBolsterGeo, this.seatBolsterMat);
      pad.position.set(kx, 0.59, -0.31);
      pad.rotation.z = side * 0.08;
      const kStitch = new THREE.Mesh(kneeStitchGeo, this.stitchAccentMat);
      kStitch.position.set(kx + side * 0.015, 0.625, -0.31);
      this.add(pad, kStitch);
    }

    // Sculpted Y-Spine Structural Console Arch (Valcaro hypercar/supercar layout)
    for (const side of [-1, 1]) {
      const yArm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.024, 0.020, 0.30)),
        this.trimInlayMat
      );
      yArm.position.set(0.27 + side * 0.105, 0.718, -0.39);
      yArm.rotation.y = -side * 0.24;
      yArm.rotation.x = 0.20;

      const yGlow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0035, 0.003, 0.28)),
        this.ambientSecondaryLedMat
      );
      yGlow.position.set(0.27 + side * 0.095, 0.728, -0.39);
      yGlow.rotation.y = -side * 0.24;
      yGlow.rotation.x = 0.20;
      this.centerSpineYGroup.add(yArm, yGlow);
    }
    const yTail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.26)),
      this.metalTrimMat
    );
    yTail.position.set(0.27, 0.706, -0.15);
    this.centerSpineYGroup.add(yTail);
    this.centerSpineYGroup.visible = false;
    this.add(this.centerSpineYGroup);

    // Center leather-padded butterfly armrest behind tunnel with contrast piping
    const armrestShape = new THREE.Shape();
    armrestShape.moveTo(-0.115, -0.036);
    armrestShape.lineTo(0.115, -0.036);
    armrestShape.quadraticCurveTo(0.125, 0.028, 0.092, 0.042);
    armrestShape.lineTo(-0.092, 0.042);
    armrestShape.quadraticCurveTo(-0.125, 0.028, -0.115, -0.036);
    const armrestGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(armrestShape, {
        depth: 0.33,
        bevelEnabled: true,
        bevelThickness: 0.010,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    armrestGeo.translate(0, 0, -0.165);
    const armrest = new THREE.Mesh(armrestGeo, this.upholsteryMat);
    armrest.position.set(0.28, 0.715, 0.14);
    this.add(armrest);

    // Butterfly split-lid seam & dual piping seams on center armrest
    const armrestCenterSeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.004, 0.006, 0.31)),
      this.pipingMat
    );
    armrestCenterSeam.position.set(0.28, 0.765, 0.14);
    this.add(armrestCenterSeam);
    for (const side of [-1, 1]) {
      const sidePiping = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.004, 0.005, 0.31)),
        this.stitchAccentMat
      );
      sidePiping.position.set(0.28 + side * 0.092, 0.762, 0.14);
      this.add(sidePiping);
    }

    // Grounded Rear Center Console Spine & Rear Climate Vent Housing behind Armrest
    const rearConsoleBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.26, 0.21, 0.48)),
      this.secondaryLeatherMat
    );
    rearConsoleBase.position.set(0.28, 0.585, 0.52);
    rearConsoleBase.xb = {pointerEvents: 'none'};
    const rearVentFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.02)),
      this.metalTrimMat
    );
    rearVentFrame.position.set(0.28, 0.61, 0.755);
    this.add(rearConsoleBase, rearVentFrame);

    // 5. Sculpted low-profile car hood with twin fender ridges & widened shoulder corners
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-0.84, 0.0);
    hoodShape.lineTo(0.84, 0.0);
    hoodShape.lineTo(0.68, 1.32);
    hoodShape.quadraticCurveTo(0, 1.40, -0.68, 1.32);
    hoodShape.closePath();
    const hoodGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hoodShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.02,
        bevelSegments: 3,
      })
    );
    hoodGeo.rotateX(-Math.PI / 2);
    const hoodPos = hoodGeo.attributes.position;
    for (let i = 0; i < hoodPos.count; i++) {
      const px = hoodPos.getX(i);
      const py = hoodPos.getY(i);
      const pz = hoodPos.getZ(i);
      const centerDome = Math.exp(-px * px * 6.5) * 0.018;
      const fenderBump =
        (Math.exp(-Math.pow(px + 0.58, 2) * 26) +
          Math.exp(-Math.pow(px - 0.58, 2) * 26)) *
        0.042;
      const noseSlope = Math.max(0, -pz) * -0.07;
      hoodPos.setY(i, py + centerDome + fenderBump + noseSlope);
    }
    hoodGeo.computeVertexNormals();
    const carHood = new THREE.Mesh(hoodGeo, this.bodyPaintMat);
    carHood.position.set(0.22, 0.815, -0.90);
    carHood.xb = {pointerEvents: 'none'};
    this.add(carHood);

    // Sealed Windshield Cowl Deck, Defroster Plenum Grille & Exterior Scuttle
    const cowlPanel = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.cowlDeck.width,
          shell.cowlDeck.height,
          shell.cowlDeck.depth
        )
      ),
      this.structuralTrimMat
    );
    cowlPanel.position.set(shell.cowlDeck.x, shell.cowlDeck.y, shell.cowlDeck.z);
    cowlPanel.xb = {pointerEvents: 'none'};
    this.add(cowlPanel);

    const defrosterGrille = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.06, 0.088)),
      defrosterGrilleMat
    );
    defrosterGrille.rotation.x = -Math.PI / 2;
    defrosterGrille.position.set(0.22, 0.896, -0.745);
    defrosterGrille.xb = {pointerEvents: 'none'};
    this.add(defrosterGrille);

    const cowlGlassSeal = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.56, 0.022, 0.045)),
      rubberSealMat
    );
    cowlGlassSeal.position.set(0.22, 0.894, -0.905);
    cowlGlassSeal.xb = {pointerEvents: 'none'};
    this.add(cowlGlassSeal);

    // 6. Contoured Alcantara-trimmed A-pillars + outer rubber weatherstrips, tweeter pods, full roof & rear cabin
    const pillarShape = new THREE.Shape();
    pillarShape.moveTo(-0.032, -0.038);
    pillarShape.lineTo(0.032, -0.038);
    pillarShape.quadraticCurveTo(0.038, 0.028, 0.024, 0.038);
    pillarShape.lineTo(-0.024, 0.038);
    pillarShape.quadraticCurveTo(-0.038, 0.028, -0.032, -0.038);
    const pillarGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(pillarShape, {
        depth: shell.aPillar.length,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 2,
      })
    );
    pillarGeo.translate(0, 0, -shell.aPillar.length * 0.5);
    pillarGeo.rotateX(Math.PI / 2);

    const leftPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    leftPillar.position.set(shell.aPillar.leftX, shell.aPillar.y, shell.aPillar.z);
    leftPillar.rotation.x = shell.aPillar.rotX;
    leftPillar.rotation.z = -shell.aPillar.rotZMag;
    this.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    rightPillar.position.set(shell.aPillar.rightX, shell.aPillar.y, shell.aPillar.z);
    rightPillar.rotation.x = shell.aPillar.rotX;
    rightPillar.rotation.z = shell.aPillar.rotZMag;
    this.add(rightPillar);

    // Outer EPDM A-pillar weatherstrip molding pressing cleanly against windshield edge
    const pillarSealGeo = this.trackGeo(
      new THREE.BoxGeometry(0.022, shell.aPillar.length, 0.024)
    );
    for (const side of [-1, 1]) {
      const pSeal = new THREE.Mesh(pillarSealGeo, rubberSealMat);
      pSeal.position.set(
        (side === -1 ? shell.aPillar.leftX : shell.aPillar.rightX) + side * 0.026,
        shell.aPillar.y,
        shell.aPillar.z - 0.024
      );
      pSeal.rotation.x = shell.aPillar.rotX;
      pSeal.rotation.z = side * shell.aPillar.rotZMag;
      this.add(pSeal);
    }

    // Bang & Olufsen / Burmester A-pillar acoustic tweeter pods
    const tweeterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.speakerTex,
        roughness: 0.34,
        metalness: 0.74,
      })
    );
    const tweeterPodGeo = this.trackGeo(new THREE.CylinderGeometry(0.017, 0.019, 0.012, 18));
    const tweeterRingGeo = this.trackGeo(new THREE.TorusGeometry(0.018, 0.0022, 8, 20));
    for (const side of [-1, 1]) {
      const tx = side === -1 ? -0.452 : 0.892;
      const tPod = new THREE.Mesh(tweeterPodGeo, tweeterMat);
      tPod.position.set(tx, 1.075, -0.655);
      tPod.rotation.z = side * Math.PI * 0.42;
      tPod.rotation.y = -side * 0.28;
      const tRing = new THREE.Mesh(tweeterRingGeo, this.chromeMat);
      tRing.position.set(tx - side * 0.005, 1.075, -0.653);
      tRing.rotation.y = side > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
      this.add(tPod, tRing);
    }

    // Full Sealed Roof Canopy (Interior Headliner + Exterior Painted Roof Skin + Side Cantrails + Rear Header)
    const roofCanopy = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.roofCanopy.width,
          shell.roofCanopy.height,
          shell.roofCanopy.depth
        )
      ),
      headlinerMat
    );
    roofCanopy.position.set(shell.roofCanopy.x, shell.roofCanopy.y, shell.roofCanopy.z);
    roofCanopy.xb = {pointerEvents: 'none'};
    this.add(roofCanopy);

    const outerRoofSkin = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.roofCanopy.width + 0.08,
          0.022,
          shell.roofCanopy.depth + 0.06
        )
      ),
      this.bodyPaintMat
    );
    outerRoofSkin.position.set(shell.roofCanopy.x, shell.roofCanopy.y + 0.045, shell.roofCanopy.z);
    outerRoofSkin.xb = {pointerEvents: 'none'};
    this.add(outerRoofSkin);

    const cantrailGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.cantrail.width,
        shell.cantrail.height,
        shell.cantrail.depth
      )
    );
    for (const side of [-1, 1]) {
      const wx = side === -1 ? shell.leftWallCenterX : shell.rightWallCenterX;
      const cantrail = new THREE.Mesh(cantrailGeo, headlinerMat);
      cantrail.position.set(wx, shell.cantrail.y, shell.cantrail.z);
      cantrail.xb = {pointerEvents: 'none'};
      this.add(cantrail);
    }

    const rearHeader = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.rearHeader.width,
          shell.rearHeader.height,
          shell.rearHeader.depth
        )
      ),
      headlinerMat
    );
    rearHeader.position.set(shell.rearHeader.x, shell.rearHeader.y, shell.rearHeader.z);
    rearHeader.xb = {pointerEvents: 'none'};
    this.add(rearHeader);

    // Rear Cabin Acoustic Bulkhead, Parcel Shelf, B-Pillars, Seatbelt Hardware & C-Pillars
    const rearShelf = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.rearShelf.width,
          shell.rearShelf.height,
          shell.rearShelf.depth
        )
      ),
      this.rearBulkheadAcousticMat
    );
    rearShelf.position.set(shell.rearShelf.x, shell.rearShelf.y, shell.rearShelf.z);
    rearShelf.xb = {pointerEvents: 'none'};
    const rearBulkhead = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          shell.rearBulkhead.width,
          shell.rearBulkhead.height,
          shell.rearBulkhead.depth
        )
      ),
      this.rearBulkheadAcousticMat
    );
    rearBulkhead.position.set(
      shell.rearBulkhead.x,
      shell.rearBulkhead.y,
      shell.rearBulkhead.z
    );
    rearBulkhead.xb = {pointerEvents: 'none'};
    this.add(rearShelf, rearBulkhead);

    const bPillarGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.bPillar.width,
        shell.bPillar.height,
        shell.bPillar.depth
      )
    );
    const quarterLowerGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.rearQuarterLower.width,
        shell.rearQuarterLower.height,
        shell.rearQuarterLower.depth
      )
    );
    const cPillarGeo = this.trackGeo(
      new THREE.BoxGeometry(
        shell.cPillar.width,
        shell.cPillar.height,
        shell.cPillar.depth
      )
    );
    const beltRailGeo = this.trackGeo(new THREE.BoxGeometry(0.012, 0.22, 0.032));
    const beltLoopGeo = this.trackGeo(new THREE.TorusGeometry(0.013, 0.0022, 8, 16));
    const beltStrapGeo = this.trackGeo(new THREE.BoxGeometry(0.007, 0.72, 0.038));

    for (const side of [-1, 1]) {
      const wx = side === -1 ? shell.leftWallCenterX : shell.rightWallCenterX;
      const inset = -side;

      const bPillar = new THREE.Mesh(bPillarGeo, this.rearBulkheadAcousticMat);
      bPillar.position.set(wx, shell.bPillar.y, shell.bPillar.z);
      bPillar.xb = {pointerEvents: 'none'};

      const qLower = new THREE.Mesh(quarterLowerGeo, this.upholsteryMat);
      qLower.position.set(wx, shell.rearQuarterLower.y, shell.rearQuarterLower.z);
      qLower.xb = {pointerEvents: 'none'};

      const qOuter = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.045, 0.88, 0.62)),
        this.bodyPaintMat
      );
      qOuter.position.set(wx + side * 0.06, 0.48, 0.55);
      qOuter.xb = {pointerEvents: 'none'};

      const cPillar = new THREE.Mesh(cPillarGeo, this.rearBulkheadAcousticMat);
      cPillar.position.set(wx, shell.cPillar.y, shell.cPillar.z);
      cPillar.xb = {pointerEvents: 'none'};

      // Height-adjustable B-pillar seatbelt D-ring anchor & tensioned nylon webbing flush along pillar
      const beltRail = new THREE.Mesh(beltRailGeo, this.structuralTrimMat);
      beltRail.position.set(wx + inset * 0.056, 1.14, shell.bPillar.z);
      const beltLoop = new THREE.Mesh(beltLoopGeo, this.metalTrimMat);
      beltLoop.rotation.y = Math.PI / 2;
      beltLoop.rotation.x = side * 0.22;
      beltLoop.scale.set(1.0, 0.72, 1.0);
      beltLoop.position.set(wx + inset * 0.064, 1.16, shell.bPillar.z);
      const beltStrap = new THREE.Mesh(beltStrapGeo, this.structuralTrimMat);
      beltStrap.position.set(wx + inset * 0.064, 0.80, shell.bPillar.z - 0.004);
      beltStrap.rotation.x = -0.02;

      this.add(bPillar, qLower, qOuter, cPillar, beltRail, beltLoop, beltStrap);
    }

    // Rear Backlite Tinted Glazing (privacy acoustic tint adjusts dynamically for Luxury vs Hypercar)
    const rearWindow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.48, 0.78)),
      this.rearPrivacyGlassMat
    );
    rearWindow.position.set(shell.centerX, 1.25, 0.76);
    rearWindow.xb = {pointerEvents: 'none'};
    this.add(rearWindow);

    const defrosterLineGeo = this.trackGeo(new THREE.BoxGeometry(1.26, 0.0022, 0.002));
    for (let dy = 0.98; dy <= 1.50; dy += 0.065) {
      const line = new THREE.Mesh(defrosterLineGeo, rubberSealMat);
      line.position.set(shell.centerX, dy, 0.758);
      line.xb = {pointerEvents: 'none'};
      this.add(line);
    }

    const chmslHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.024, 0.045)),
      this.structuralTrimMat
    );
    chmslHousing.position.set(shell.centerX, 1.565, 0.735);
    const chmslLens = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.010, 0.01)),
      this.startBtnGlowMat
    );
    chmslLens.position.set(shell.centerX, 1.565, 0.715);
    this.add(chmslHousing, chmslLens);

    // Lightweight Titanium / Carbon Rear Roll-Cage (Tauern Karst6 / Valcaro Saetta / Sturm / Stratum)
    const cageHoop = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.46, 0.020, 12, 32, Math.PI)),
      this.metalTrimMat
    );
    cageHoop.position.set(0.22, 0.96, 0.56);
    cageHoop.scale.set(1.18, 0.92, 1);
    const cageCross = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.98, 12)),
      this.metalTrimMat
    );
    cageCross.rotation.z = Math.PI / 2;
    cageCross.position.set(0.22, 0.96, 0.56);
    const cageDiag = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 12)),
      this.trimInlayMat
    );
    cageDiag.rotation.z = 1.12;
    cageDiag.position.set(0.22, 1.13, 0.56);
    this.rollCageGroup.add(cageHoop, cageCross, cageDiag);
    this.rollCageGroup.visible = false;
    this.add(this.rollCageGroup);

    // Ultra-Luxury Rear Executive Lounge Group resting cleanly on rear deck (y >= 0.890)
    const loungeBackGeo = this.trackGeo(new THREE.BoxGeometry(0.36, 0.26, 0.075));
    const loungeWingGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.26, 0.095));
    const loungeHeadrestGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.145, 0.068));
    const loungePillowGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.095, 0.032));
    const loungePipingGeo = this.trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 8));
    for (const rx of [-0.14, 0.58]) {
      const rBack = new THREE.Mesh(loungeBackGeo, this.seatInsertMat);
      rBack.position.set(rx, 1.02, 0.695);
      rBack.rotation.x = -0.10;
      rBack.xb = {pointerEvents: 'none'};

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(loungeWingGeo, this.seatBolsterMat);
        wing.position.set(rx + side * 0.195, 1.02, 0.675);
        wing.rotation.x = -0.10;
        wing.rotation.y = side * 0.26;
        wing.xb = {pointerEvents: 'none'};
        const pipe = new THREE.Mesh(loungePipingGeo, this.pipingMat);
        pipe.position.set(rx + side * 0.165, 1.02, 0.648);
        pipe.rotation.x = -0.10;
        pipe.xb = {pointerEvents: 'none'};
        this.rearLoungeGroup.add(wing, pipe);
      }

      const rHead = new THREE.Mesh(loungeHeadrestGeo, this.seatBolsterMat);
      rHead.position.set(rx, 1.245, 0.67);
      rHead.rotation.x = -0.06;
      rHead.xb = {pointerEvents: 'none'};

      const rPillow = new THREE.Mesh(loungePillowGeo, this.seatInsertMat);
      rPillow.position.set(rx, 1.242, 0.630);
      rPillow.rotation.x = -0.06;
      rPillow.xb = {pointerEvents: 'none'};

      this.rearLoungeGroup.add(rBack, rHead, rPillow);
    }

    // Raised Walnut & Brushed Chrome Executive Lounge Divider Console (y=0.89..1.02)
    const rearDivider = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.30)),
      this.upholsteryMat
    );
    rearDivider.position.set(0.22, 0.945, 0.60);
    rearDivider.xb = {pointerEvents: 'none'};
    const rearWalnutDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.26, 0.018, 0.28)),
      this.trimInlayMat
    );
    rearWalnutDeck.position.set(0.22, 1.008, 0.60);
    rearWalnutDeck.xb = {pointerEvents: 'none'};
    const rearWalnutBezel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.272, 0.008, 0.292)),
      this.chromeMat
    );
    rearWalnutBezel.position.set(0.22, 0.998, 0.60);
    rearWalnutBezel.xb = {pointerEvents: 'none'};

    const rearControlTablet = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.145, 0.085, 0.012)),
      this.metalTrimMat
    );
    rearControlTablet.position.set(0.22, 1.045, 0.505);
    rearControlTablet.rotation.x = -0.52;
    const rearTabletScreen = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.132, 0.072, 0.004)),
      this.upholsteryMat
    );
    rearTabletScreen.position.set(0.22, 1.047, 0.499);
    rearTabletScreen.rotation.x = -0.52;
    const rearTabletGlow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.122, 0.012, 0.002)),
      this.ambientSecondaryLedMat
    );
    rearTabletGlow.position.set(0.22, 1.070, 0.511);
    rearTabletGlow.rotation.x = -0.52;
    rearTabletGlow.xb = {pointerEvents: 'none'};
    this.rearLoungeGroup.add(
      rearDivider,
      rearWalnutBezel,
      rearWalnutDeck,
      rearControlTablet,
      rearTabletScreen,
      rearTabletGlow
    );

    const fluteHolderGeo = this.trackGeo(new THREE.TorusGeometry(0.017, 0.0025, 8, 18));
    const fluteBaseGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.016, 0.003, 14));
    const fluteStemGeo = this.trackGeo(new THREE.CylinderGeometry(0.0026, 0.0032, 0.056, 10));
    const fluteCupGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.005, 0.068, 16, 1, true));
    for (const fx of [0.16, 0.28]) {
      const holder = new THREE.Mesh(fluteHolderGeo, this.chromeMat);
      holder.rotation.x = Math.PI / 2;
      holder.position.set(fx, 1.018, 0.64);
      const base = new THREE.Mesh(fluteBaseGeo, this.chromeMat);
      base.position.set(fx, 1.019, 0.64);
      const stem = new THREE.Mesh(fluteStemGeo, this.chromeMat);
      stem.position.set(fx, 1.048, 0.64);
      const cup = new THREE.Mesh(fluteCupGeo, this.crystalKnobMat);
      cup.position.set(fx, 1.106, 0.64);
      this.rearLoungeGroup.add(holder, base, stem, cup);
    }

    // Thick Acoustic Quarter Sound-Isolation Bolsters & Warm Rear Reading Sconces
    const acousticPadGeo = this.trackGeo(new THREE.BoxGeometry(0.044, 0.34, 0.30));
    const sconceHousingGeo = this.trackGeo(new THREE.BoxGeometry(0.022, 0.095, 0.036));
    const sconceLensGeo = this.trackGeo(new THREE.BoxGeometry(0.010, 0.075, 0.024));
    for (const side of [-1, 1]) {
      const wx = side === -1 ? shell.leftWallInnerX + 0.026 : shell.rightWallInnerX - 0.026;
      const acousticPad = new THREE.Mesh(acousticPadGeo, this.seatInsertMat);
      acousticPad.position.set(wx, 1.06, 0.56);
      acousticPad.xb = {pointerEvents: 'none'};
      const sconceBody = new THREE.Mesh(sconceHousingGeo, this.chromeMat);
      sconceBody.position.set(wx, 1.32, 0.56);
      const sconceLens = new THREE.Mesh(sconceLensGeo, this.ambientSecondaryLedMat);
      sconceLens.position.set(wx - side * 0.010, 1.32, 0.56);
      this.rearLoungeGroup.add(acousticPad, sconceBody, sconceLens);
    }

    this.rearLoungeGroup.visible = false;
    this.add(this.rearLoungeGroup);

    // Sun visors tucked flush against upper header
    const visorGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.022, 0.13));
    const visorL = new THREE.Mesh(visorGeo, this.alcantaraMat);
    visorL.position.set(-0.08, 1.622, -0.42);
    visorL.rotation.x = 0.18;
    const visorR = new THREE.Mesh(visorGeo, this.alcantaraMat);
    visorR.position.set(0.52, 1.622, -0.42);
    visorR.rotation.x = 0.18;
    this.add(visorL, visorR);

    // Overhead dome console bezel + dual crystal reading lamps + secondary ambient halo
    const overheadConsole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.20, 0.028, 0.15)),
      this.structuralTrimMat
    );
    overheadConsole.position.set(0.22, 1.615, -0.42);
    const domeLightBlade = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.12, 0.004, 0.012)),
      this.ambientSecondaryLedMat
    );
    domeLightBlade.position.set(0.22, 1.599, -0.39);
    this.add(overheadConsole, domeLightBlade);
    for (const lx of [0.16, 0.28]) {
      const readLens = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 14)),
        this.dashButtonBacklightMat
      );
      readLens.position.set(lx, 1.600, -0.425);
      this.add(readLens);
    }

    // Bespoke fiber-optic Starlight Headliner (96 varied stars spanning full flagship luxury roof canopy)
    this.starlightLedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.82,
      })
    );
    const starSmallGeo = this.trackGeo(new THREE.SphereGeometry(0.0020, 6, 4));
    const starBrightGeo = this.trackGeo(new THREE.SphereGeometry(0.0031, 6, 4));
    for (let s = 0; s < 96; s++) {
      const fx = ((s * 37 + 13) % 100) / 100;
      const fz = ((s * 61 + 19) % 100) / 100;
      const sx = -0.36 + fx * 1.16;
      const sz = -0.50 + fz * 1.18;
      if (Math.abs(sx - 0.22) < 0.15 && sz > -0.51 && sz < -0.32) continue;
      const star = new THREE.Mesh(
        s % 5 === 0 ? starBrightGeo : starSmallGeo,
        this.starlightLedMat
      );
      star.position.set(sx, 1.626, sz);
      this.starlightGroup.add(star);
    }
    this.starlightGroup.visible = false;
    this.add(this.starlightGroup);

    // 7. Frameless Interior Rearview Mirror mounted cleanly to windshield header
    const mirrorStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 10)),
      this.structuralTrimMat
    );
    mirrorStem.position.set(0.22, 1.57, -0.47);
    mirrorStem.rotation.x = 0.38;
    this.add(mirrorStem);

    const rearviewHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.056, 0.018)),
      this.structuralTrimMat
    );
    rearviewHousing.position.set(0.22, 1.505, -0.50);
    rearviewHousing.rotation.x = 0.06;
    rearviewHousing.rotation.y = -0.14;
    this.add(rearviewHousing);

    const rearviewGlass = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.198, 0.046)),
      mirrorGlassMat
    );
    rearviewGlass.position.set(0.22, 1.505, -0.490);
    rearviewGlass.rotation.x = 0.06;
    rearviewGlass.rotation.y = -0.14;
    rearviewGlass.userData.noShadow = true;
    this.add(rearviewGlass);

    // 8. Sealed Tapered Windshield Glass (+0.58 rad) overlapping behind A-pillars, Cowl & Roof Header
    const ws = shell.windshield;
    const wsShape = new THREE.Shape();
    wsShape.moveTo(-ws.bottomHalfW, ws.bottomY);
    wsShape.lineTo(ws.bottomHalfW, ws.bottomY);
    wsShape.lineTo(ws.topHalfW, ws.topY);
    wsShape.lineTo(-ws.topHalfW, ws.topY);
    wsShape.closePath();
    const wsGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.065,
        roughness: 0.045,
        metalness: 0.24,
        envMapIntensity: 1.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.wsGlassMat = wsGlassMat;
    wsGlassMat.customProgramCacheKey = () => 'ccWsRainGlass_v1';
    wsGlassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWsRainAmount = this.windshieldWeatherUniforms.uWsRainAmount;
      shader.uniforms.uWsRainTime = this.windshieldWeatherUniforms.uWsRainTime;
      shader.uniforms.uWsWiperSweep = this.windshieldWeatherUniforms.uWsWiperSweep;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec2 vWsPos;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vWsPos = position.xy;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uWsRainAmount;
          uniform float uWsRainTime;
          uniform float uWsWiperSweep;
          varying vec2 vWsPos;

          float ccWsHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 19.19);
            return fract(p.x * p.y);
          }
          `
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          if (uWsRainAmount > 0.02) {
            // Dual-scale windshield raindrop beads & wind-swept streaks cleared inside wiper arcs
            vec2 wsUv = vWsPos * vec2(26.0, 20.0) - vec2(0.0, uWsRainTime * 0.55);
            vec2 cell = floor(wsUv);
            vec2 f = fract(wsUv) - 0.5;
            float rnd = ccWsHash(cell);
            vec2 dropCenter = (vec2(rnd, fract(rnd * 17.3)) - 0.5) * 0.42;
            vec2 d = f - dropCenter;
            d.y *= 0.62;
            float drop = smoothstep(0.16, 0.04, length(d)) * step(0.45, rnd);

            // Compute distance to dual wiper pivot sweep angles (left -0.5, right +0.02 in windshield XY)
            vec2 pL = vWsPos - vec2(-0.50, -0.34);
            vec2 pR = vWsPos - vec2(0.02, -0.34);
            float rL = length(pL);
            float rR = length(pR);
            float aL = atan(pL.y, pL.x);
            float aR = atan(pR.y, pR.x);
            float sweepAng = clamp(uWsWiperSweep, 0.0, 1.15);
            float inArcL = step(0.08, rL) * step(rL, 0.68) * smoothstep(0.02, 0.14, aL) * smoothstep(sweepAng + 0.12, sweepAng - 0.04, aL);
            float inArcR = step(0.08, rR) * step(rR, 0.68) * smoothstep(0.02, 0.14, aR) * smoothstep(sweepAng + 0.12, sweepAng - 0.04, aR);
            float cleared = clamp(max(inArcL, inArcR), 0.0, 0.86);

            float beadIntensity = drop * uWsRainAmount * (1.0 - cleared);
            gl_FragColor.rgb += vec3(0.76, 0.88, 1.0) * beadIntensity * 0.55;
            gl_FragColor.a = clamp(gl_FragColor.a + beadIntensity * 0.34, 0.0, 0.55);
          }
          #include <dithering_fragment>
          `
        );
    };
    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.ShapeGeometry(wsShape)),
      wsGlassMat
    );
    windshield.position.set(ws.x, ws.y, ws.z);
    windshield.rotation.x = ws.rotX;
    windshield.xb = {pointerEvents: 'none'};
    this.add(windshield);

    // Ceramic frit upper sunband + lower frit gasket band for realistic glass border
    const fritBandMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x05080f,
        transparent: true,
        opacity: 0.80,
        depthWrite: false,
      })
    );
    const sunband = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.40, 0.095)),
      fritBandMat
    );
    sunband.position.set(0.22, 1.56, -0.46);
    sunband.rotation.x = 0.58;
    sunband.xb = {pointerEvents: 'none'};
    this.add(sunband);

    const lowerFrit = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.56, 0.075)),
      fritBandMat
    );
    lowerFrit.position.set(0.22, 0.905, -0.90);
    lowerFrit.rotation.x = 0.58;
    lowerFrit.xb = {pointerEvents: 'none'};
    this.add(lowerFrit);

    // Sealed lower fender shoulders, outer front fender haunches & sleek triangular mirror-sail gussets
    const mirrorSailShape = new THREE.Shape();
    mirrorSailShape.moveTo(-0.88, 0.865);
    mirrorSailShape.lineTo(-0.67, 0.865);
    mirrorSailShape.lineTo(-0.67, 1.015);
    mirrorSailShape.closePath();
    const mirrorSailGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(mirrorSailShape, {
        depth: 0.044,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      })
    );
    mirrorSailGeo.translate(0, 0, -0.022);
    mirrorSailGeo.rotateY(-Math.PI / 2);

    for (const side of [-1, 1]) {
      const wx = side === -1 ? shell.leftWallCenterX : shell.rightWallCenterX;
      const fenderShoulder = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.12, 0.26, 0.84)),
        this.structuralTrimMat
      );
      fenderShoulder.position.set(wx + side * 0.02, 0.72, -0.70);
      fenderShoulder.xb = {pointerEvents: 'none'};
      this.add(fenderShoulder);

      const outerWing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 0.11, 0.78)),
        this.bodyPaintMat
      );
      outerWing.position.set(wx + side * 0.085, 0.775, -0.82);
      outerWing.rotation.x = 0.06;
      outerWing.xb = {pointerEvents: 'none'};
      this.add(outerWing);

      // Sleek triangular mirror-sail gusset flush in the A-pillar/door window wedge
      const mirrorSail = new THREE.Mesh(mirrorSailGeo, rubberSealMat);
      mirrorSail.position.set(wx, 0, 0);
      mirrorSail.xb = {pointerEvents: 'none'};
      this.add(mirrorSail);

      const trimGusset = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.045, 0.075, 0.18)),
        this.structuralTrimMat
      );
      trimGusset.position.set(wx - side * 0.02, 0.84, -0.76);
      trimGusset.rotation.x = 0.58;
      trimGusset.xb = {pointerEvents: 'none'};
      this.add(trimGusset);
    }

    // 9. Sculpted Aerodynamic Side Mirrors mounted cleanly on door sill shoulder
    const mirrorCapGeo = this.trackGeo(new THREE.SphereGeometry(0.062, 16, 12));
    mirrorCapGeo.scale(1.16, 0.60, 0.84);
    const mirrorStalkGeo = this.trackGeo(new THREE.BoxGeometry(0.075, 0.018, 0.028));
    const mirrorLensGeo = this.trackGeo(new THREE.CircleGeometry(0.048, 16));
    mirrorLensGeo.scale(1.20, 0.62, 1);

    const mirrorStalkL = new THREE.Mesh(mirrorStalkGeo, this.structuralTrimMat);
    mirrorStalkL.position.set(-0.54, 0.928, -0.66);
    mirrorStalkL.rotation.z = -0.22;
    const mirrorHousingL = new THREE.Mesh(mirrorCapGeo, this.bodyPaintMat);
    mirrorHousingL.position.set(-0.615, 0.950, -0.67);
    mirrorHousingL.rotation.y = 0.18;
    const mirrorGlassL = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
    mirrorGlassL.position.set(-0.615, 0.950, -0.624);
    mirrorGlassL.rotation.y = 0.18;
    mirrorGlassL.userData.noShadow = true;
    this.add(mirrorStalkL, mirrorHousingL, mirrorGlassL);

    const mirrorStalkR = new THREE.Mesh(mirrorStalkGeo, this.structuralTrimMat);
    mirrorStalkR.position.set(0.98, 0.928, -0.66);
    mirrorStalkR.rotation.z = 0.22;
    const mirrorHousingR = new THREE.Mesh(mirrorCapGeo, this.bodyPaintMat);
    mirrorHousingR.position.set(1.055, 0.950, -0.67);
    mirrorHousingR.rotation.y = -0.18;
    const mirrorGlassR = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
    mirrorGlassR.position.set(1.055, 0.950, -0.624);
    mirrorGlassR.rotation.y = -0.18;
    mirrorGlassR.userData.noShadow = true;
    this.add(mirrorStalkR, mirrorHousingR, mirrorGlassR);
  }

  private buildDoorPanelsAndSeats(): void {
    const shell = CABIN_SHELL;
    const speakerMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.speakerTex,
          roughness: 0.36,
          metalness: 0.72,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.82, directWeight: 0.34, variantKey: 'speaker'}
    );
    const doorSealMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0d11,
          roughness: 0.90,
          metalness: 0.04,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'doorseal'}
    );
    const sideGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbfe0ff,
        transparent: true,
        opacity: 0.095,
        roughness: 0.05,
        metalness: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const doorWinShape = new THREE.Shape();
    doorWinShape.moveTo(-0.94, 0.87);
    doorWinShape.lineTo(0.32, 0.87);
    doorWinShape.lineTo(0.32, 1.66);
    doorWinShape.lineTo(-0.46, 1.66);
    doorWinShape.closePath();
    const doorWinGeo = this.trackGeo(new THREE.ShapeGeometry(doorWinShape));
    doorWinGeo.rotateY(-Math.PI / 2);

    // Driver & Passenger Sculpted Door Cards + Framed Door Glazing + Quarter Glass + Perimeter Seals
    for (const side of [-1, 1]) {
      const wallX = side === -1 ? shell.leftWallCenterX : shell.rightWallCenterX;
      const insetSign = -side; // points inward into cabin
      // Align inner door trim flush against inner face of doorBody (-0.555 / +0.995)
      const doorX = wallX + insetSign * 0.045;

      const doorPanel = new THREE.Mesh(
        this.trackGeo(
          new THREE.BoxGeometry(
            shell.doorBody.width,
            shell.doorBody.height,
            shell.doorBody.depth
          )
        ),
        this.upholsteryMat
      );
      doorPanel.position.set(wallX, shell.doorBody.y, shell.doorBody.z);
      doorPanel.xb = {pointerEvents: 'none'};
      this.add(doorPanel);

      // Painted exterior door skin so mirror/exterior views show crisp bodywork
      const outerDoorSkin = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.032, 0.68, 1.12)),
        this.bodyPaintMat
      );
      outerDoorSkin.position.set(wallX + side * 0.052, shell.doorBody.y, shell.doorBody.z);
      outerDoorSkin.xb = {pointerEvents: 'none'};
      this.add(outerDoorSkin);

      // Door EPDM rubber perimeter weatherstrips + upper window sash frame + tinted door & quarter glazing
      const frontDoorSeal = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.048, 0.68, 0.032)),
        doorSealMat
      );
      frontDoorSeal.position.set(wallX + insetSign * 0.022, 0.56, -0.82);
      const rearDoorSeal = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.048, 0.68, 0.032)),
        doorSealMat
      );
      rearDoorSeal.position.set(wallX + insetSign * 0.022, 0.56, 0.28);
      const upperSashBar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.036, 0.034, 0.78)),
        doorSealMat
      );
      upperSashBar.position.set(wallX, 1.615, -0.06);
      const doorGlass = new THREE.Mesh(doorWinGeo, sideGlassMat);
      doorGlass.position.x = wallX;
      doorGlass.xb = {pointerEvents: 'none'};

      const quarterGlass = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.80, 0.46)),
        this.rearPrivacyGlassMat
      );
      quarterGlass.position.set(wallX, 1.26, 0.51);
      quarterGlass.xb = {pointerEvents: 'none'};
      const quarterSeal = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.042, 0.036, 0.44)),
        doorSealMat
      );
      quarterSeal.position.set(wallX, 0.90, 0.51);
      this.add(
        frontDoorSeal,
        rearDoorSeal,
        upperSashBar,
        doorGlass,
        quarterGlass,
        quarterSeal
      );

      // Lower door map-pocket bin + metallic bottle divider
      const mapPocket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.038, 0.145, 0.48)),
        doorSealMat
      );
      mapPocket.position.set(doorX + insetSign * 0.018, 0.30, -0.14);
      const mapPocketLip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.012, 0.016, 0.47)),
        this.secondaryLeatherMat
      );
      mapPocketLip.position.set(doorX + insetSign * 0.038, 0.372, -0.14);
      this.add(mapPocket, mapPocketLip);

      // Padded upper window sill + secondary upper cove ambient blade
      const sill = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.098, 0.056, 1.12)),
        this.upholsteryMat
      );
      sill.position.set(wallX + insetSign * 0.016, 0.885, -0.27);
      const sillCoveLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0036, 0.0026, 0.92)),
        this.ambientSecondaryLedMat
      );
      sillCoveLed.position.set(doorX + insetSign * 0.019, 0.854, -0.25);
      this.add(sill, sillCoveLed);

      // Door inlay trim strip
      const doorTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.052, 0.86)),
        this.trimInlayMat
      );
      doorTrim.position.set(doorX + insetSign * 0.008, 0.79, -0.22);
      this.add(doorTrim);

      // Ambient LED accent tucked cleanly beneath door trim
      const doorLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0045, 0.0032, 0.82)),
        this.ambientLedMat
      );
      doorLed.position.set(doorX + insetSign * 0.016, 0.76, -0.22);
      this.add(doorLed);

      // Sculpted padded leather door armrest with contrasting luxury piping welt + floating grab bridge
      const doorArmrest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.082, 0.052, 0.44)),
        this.secondaryLeatherMat
      );
      doorArmrest.position.set(doorX + insetSign * 0.032, 0.635, -0.14);
      const doorArmrestPiping = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0034, 0.0034, 0.43, 8)),
        this.pipingMat
      );
      doorArmrestPiping.rotation.x = Math.PI / 2;
      doorArmrestPiping.position.set(doorX + insetSign * 0.070, 0.660, -0.14);
      this.add(doorArmrest, doorArmrestPiping);

      const grabBridge = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.21)),
        this.secondaryLeatherMat
      );
      grabBridge.position.set(doorX + insetSign * 0.046, 0.692, -0.34);
      grabBridge.rotation.x = -0.48;
      const grabSpine = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.012, 0.014, 0.19)),
        this.metalTrimMat
      );
      grabSpine.position.set(doorX + insetSign * 0.059, 0.692, -0.34);
      grabSpine.rotation.x = -0.48;
      this.add(grabBridge, grabSpine);

      // Backlit capacitive window & mirror switches on armrest ledge
      const winPod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.028, 0.008, 0.11)),
        this.metalTrimMat
      );
      winPod.position.set(doorX + insetSign * 0.040, 0.665, -0.25);
      this.add(winPod);
      for (const wz of [-0.28, -0.25, -0.22]) {
        const wPip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.012, 0.004, 0.012)),
          this.dashButtonBacklightMat
        );
        wPip.position.set(doorX + insetSign * 0.040, 0.670, wz);
        this.add(wPip);
      }

      // Sculpted dark pull-handle recess pocket + brushed metallic door release latch
      const doorPocket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.012, 0.036, 0.13)),
        this.alcantaraMat
      );
      doorPocket.position.set(doorX + insetSign * 0.006, 0.725, -0.30);
      this.add(doorPocket);

      const doorHandle = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.02, 0.022, 0.095)),
        this.chromeMat
      );
      doorHandle.position.set(doorX + insetSign * 0.016, 0.725, -0.30);
      this.add(doorHandle);

      // Lightweight woven motorsport fabric door pull-strap (Track / Lightweight GT layout)
      const strapGroup = new THREE.Group();
      const strapAnchor = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.026, 0.024)),
        this.metalTrimMat
      );
      strapAnchor.position.set(doorX + insetSign * 0.010, 0.720, -0.39);
      const strapLoop = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.022, 0.0042, 8, 16)),
        this.stitchAccentMat
      );
      strapLoop.rotation.y = Math.PI / 2 - side * 0.18;
      strapLoop.rotation.x = 0.28;
      strapLoop.position.set(doorX + insetSign * 0.024, 0.704, -0.39);
      strapGroup.add(strapAnchor, strapLoop);
      strapGroup.visible = false;
      this.add(strapGroup);
      this.trackPullStrapGroups.push(strapGroup);

      // Perforated acoustic Burmester / Sonus Faber speaker grille + backlit halo bezel
      const speaker = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.068, 28)),
        speakerMat
      );
      speaker.rotation.y = insetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      speaker.position.set(doorX + insetSign * 0.006, 0.39, -0.44);
      this.add(speaker);

      const speakerHalo = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.070, 0.0022, 8, 28)),
        this.ambientLedMat
      );
      speakerHalo.rotation.y = insetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      speakerHalo.position.set(doorX + insetSign * 0.008, 0.39, -0.44);
      this.add(speakerHalo);

      // Illuminated brushed door sill kick-plate along threshold
      const sillPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.048, 0.008, 0.56)),
        this.metalTrimMat
      );
      sillPlate.position.set(doorX + insetSign * 0.016, 0.215, -0.22);
      const sillStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.008, 0.003, 0.44)),
        this.ambientLedMat
      );
      sillStrip.position.set(doorX + insetSign * 0.018, 0.221, -0.22);
      this.add(sillPlate, sillStrip);
    }

    // Driver & Passenger Sculpted PBR Leather Seats (quilted/ribbed center inserts, stitched bolsters & headrest)
    const seatBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.078, 0.46));
    const seatPanInsertGeo = this.trackGeo(new THREE.BoxGeometry(0.30, 0.028, 0.42));
    const frontThighRollGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.036, 0.036, 0.31, 18)
    );
    const frontPipingGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.0042, 0.0042, 0.305, 8)
    );
    const thighBolsterGeo = this.trackGeo(new THREE.BoxGeometry(0.088, 0.115, 0.46));
    const thighPipingGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.0042, 0.0042, 0.42, 8)
    );
    const makeRoundedSeatProfile = (
      w: number,
      h: number,
      d: number,
      topTaper = 0.84,
      r = 0.036
    ) => {
      const s = new THREE.Shape();
      const hw = w * 0.5;
      const thw = hw * topTaper;
      const hh = h * 0.5;
      s.moveTo(-hw + r, -hh);
      s.lineTo(hw - r, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + r);
      s.lineTo(thw, hh - r);
      s.quadraticCurveTo(thw, hh, thw - r, hh);
      s.lineTo(-thw + r, hh);
      s.quadraticCurveTo(-thw, hh, -thw, hh - r);
      s.lineTo(-hw, -hh + r);
      s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      const geo = this.trackGeo(
        new THREE.ExtrudeGeometry(s, {
          depth: d,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.010,
          bevelSegments: 3,
        })
      );
      geo.translate(0, 0, -d * 0.5);
      return geo;
    };
    const seatBackFrameGeo = makeRoundedSeatProfile(0.40, 0.60, 0.062, 0.86, 0.042);
    const seatBackInsertGeo = makeRoundedSeatProfile(0.27, 0.54, 0.026, 0.88, 0.024);
    const shoulderBolsterGeo = this.trackGeo(new THREE.BoxGeometry(0.088, 0.56, 0.115));
    const backPipingGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.004, 0.004, 0.53, 8)
    );
    const headrestShellGeo = makeRoundedSeatProfile(0.23, 0.17, 0.068, 0.78, 0.032);
    const headrestPadGeo = makeRoundedSeatProfile(0.165, 0.125, 0.014, 0.82, 0.022);
    const harnessTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.115, 0.030, 0.012));

    for (const seatX of [0.0, 0.62]) {
      const seatBase = new THREE.Mesh(seatBaseGeo, this.seatBolsterMat);
      seatBase.position.set(seatX, 0.228, 0.11);
      seatBase.rotation.x = 0.08;
      seatBase.xb = {pointerEvents: 'none'};
      this.add(seatBase);

      const seatPanInsert = new THREE.Mesh(seatPanInsertGeo, this.seatInsertMat);
      seatPanInsert.position.set(seatX, 0.268, 0.105);
      seatPanInsert.rotation.x = 0.08;
      seatPanInsert.xb = {pointerEvents: 'none'};
      this.add(seatPanInsert);

      const thighRoll = new THREE.Mesh(frontThighRollGeo, this.seatBolsterMat);
      thighRoll.rotation.z = Math.PI / 2;
      thighRoll.position.set(seatX, 0.244, -0.108);
      thighRoll.xb = {pointerEvents: 'none'};
      this.add(thighRoll);

      const frontWelt = new THREE.Mesh(frontPipingGeo, this.pipingMat);
      frontWelt.rotation.z = Math.PI / 2;
      frontWelt.position.set(seatX, 0.278, -0.096);
      frontWelt.xb = {pointerEvents: 'none'};
      this.add(frontWelt);

      for (const side of [-1, 1]) {
        const thighBolster = new THREE.Mesh(thighBolsterGeo, this.seatBolsterMat);
        thighBolster.position.set(seatX + side * 0.205, 0.272, 0.105);
        thighBolster.rotation.x = 0.08;
        thighBolster.rotation.z = -side * 0.24;
        thighBolster.xb = {pointerEvents: 'none'};
        this.add(thighBolster);

        const thighWelt = new THREE.Mesh(thighPipingGeo, this.pipingMat);
        thighWelt.rotation.x = Math.PI / 2 + 0.08;
        thighWelt.position.set(seatX + side * 0.156, 0.292, 0.105);
        thighWelt.xb = {pointerEvents: 'none'};
        this.add(thighWelt);

        const shoulderBolster = new THREE.Mesh(
          shoulderBolsterGeo,
          this.seatBolsterMat
        );
        shoulderBolster.position.set(seatX + side * 0.205, 0.575, 0.428);
        shoulderBolster.rotation.x = -0.14;
        shoulderBolster.rotation.y = -side * 0.16;
        shoulderBolster.rotation.z = -side * 0.09;
        shoulderBolster.xb = {pointerEvents: 'none'};
        this.add(shoulderBolster);

        const backWelt = new THREE.Mesh(backPipingGeo, this.pipingMat);
        backWelt.position.set(seatX + side * 0.152, 0.575, 0.415);
        backWelt.rotation.x = -0.14;
        backWelt.rotation.z = -side * 0.06;
        backWelt.xb = {pointerEvents: 'none'};
        this.add(backWelt);
      }

      const seatBackFrame = new THREE.Mesh(seatBackFrameGeo, this.seatBolsterMat);
      seatBackFrame.position.set(seatX, 0.565, 0.475);
      seatBackFrame.rotation.x = -0.14;
      seatBackFrame.xb = {pointerEvents: 'none'};
      this.add(seatBackFrame);

      // Rear sculpted carbon/veneered seat shell backplate
      const seatBackShell = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.36, 0.56, 0.018)),
        this.trimInlayMat
      );
      seatBackShell.position.set(seatX, 0.565, 0.514);
      seatBackShell.rotation.x = -0.14;
      seatBackShell.xb = {pointerEvents: 'none'};
      this.add(seatBackShell);

      const seatBackInsert = new THREE.Mesh(seatBackInsertGeo, this.seatInsertMat);
      seatBackInsert.position.set(seatX, 0.565, 0.442);
      seatBackInsert.rotation.x = -0.14;
      seatBackInsert.xb = {pointerEvents: 'none'};
      this.add(seatBackInsert);

      const headrestShell = new THREE.Mesh(headrestShellGeo, this.seatBolsterMat);
      headrestShell.position.set(seatX, 0.935, 0.398);
      headrestShell.rotation.x = -0.10;
      headrestShell.xb = {pointerEvents: 'none'};
      this.add(headrestShell);

      const headrestPad = new THREE.Mesh(headrestPadGeo, this.seatInsertMat);
      headrestPad.position.set(seatX, 0.938, 0.354);
      headrestPad.rotation.x = -0.10;
      headrestPad.xb = {pointerEvents: 'none'};
      this.add(headrestPad);

      // Machined metallic headrest marque crest medallion
      const headrestCrest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.036, 0.022, 0.005)),
        this.chromeMat
      );
      headrestCrest.position.set(seatX, 0.962, 0.339);
      headrestCrest.rotation.x = -0.10;
      headrestCrest.xb = {pointerEvents: 'none'};
      this.add(headrestCrest);

      const harnessBezel = new THREE.Mesh(harnessTrimGeo, this.metalTrimMat);
      harnessBezel.position.set(seatX, 0.842, 0.376);
      harnessBezel.rotation.x = -0.12;
      harnessBezel.xb = {pointerEvents: 'none'};
      this.add(harnessBezel);

      // Grounded Seat Slide Rails, Floor Brackets, Power-Seat Side Switch Pod & Seatbelt Buckle Stalk
      for (const railSide of [-1, 1]) {
        const slideRail = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.032, 0.028, 0.50)),
          this.metalTrimMat
        );
        slideRail.position.set(seatX + railSide * 0.15, 0.076, 0.16);
        slideRail.xb = {pointerEvents: 'none'};
        const riser = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.028, 0.125, 0.36)),
          doorSealMat
        );
        riser.position.set(seatX + railSide * 0.15, 0.145, 0.16);
        riser.xb = {pointerEvents: 'none'};
        this.add(slideRail, riser);
      }

      const outerSwitchDir = seatX < 0.3 ? -1 : 1;
      const seatSwitchPod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.018, 0.036, 0.14)),
        doorSealMat
      );
      seatSwitchPod.position.set(seatX + outerSwitchDir * 0.235, 0.21, 0.12);
      const seatKnob = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.010, 0.016, 0.042)),
        this.chromeMat
      );
      seatKnob.position.set(seatX + outerSwitchDir * 0.246, 0.21, 0.11);
      this.add(seatSwitchPod, seatKnob);

      const buckleDir = seatX < 0.3 ? 1 : -1;
      const buckleStalk = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.13, 0.026)),
        doorSealMat
      );
      buckleStalk.position.set(seatX + buckleDir * 0.205, 0.245, 0.22);
      buckleStalk.rotation.x = -0.22;
      const buckleButton = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.016, 0.020, 0.018)),
        this.startBtnGlowMat
      );
      buckleButton.position.set(seatX + buckleDir * 0.205, 0.305, 0.205);
      this.add(buckleStalk, buckleButton);
    }
  }

  private buildSteeringWheel(): void {
    const stalkMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161920,
          roughness: 0.62,
          metalness: 0.18,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.86, directWeight: 0.36, variantKey: 'stalk'}
    );

    // Coaxial steering column mount matching wheelPivot origin & tilt so gauge cluster clears rim cleanly
    const columnMount = new THREE.Group();
    columnMount.position.set(0, 0.788, -0.352);
    columnMount.rotation.x = -0.28;
    this.add(columnMount);

    const column = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.034, 0.044, 0.22, 20)),
      stalkMat
    );
    column.rotation.x = Math.PI / 2;
    column.position.set(0, 0, -0.125);
    columnMount.add(column);

    // Sculpted rounded steering column shroud nacelle + pleated rubber firewall gaiter boot
    const shroudShape = new THREE.Shape();
    shroudShape.moveTo(-0.046, -0.036);
    shroudShape.lineTo(0.046, -0.036);
    shroudShape.lineTo(0.046, 0.012);
    shroudShape.quadraticCurveTo(0.046, 0.042, 0, 0.044);
    shroudShape.quadraticCurveTo(-0.046, 0.042, -0.046, 0.012);
    shroudShape.closePath();
    const shroudGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(shroudShape, {
        depth: 0.21,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      })
    );
    shroudGeo.translate(0, 0, -0.105);
    const columnShroud = new THREE.Mesh(shroudGeo, stalkMat);
    columnShroud.position.set(0, -0.008, -0.145);
    columnMount.add(columnShroud);

    const columnAccordionBoot = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.048, 0.064, 0.26, 16)),
      stalkMat
    );
    columnAccordionBoot.rotation.x = Math.PI / 2;
    columnAccordionBoot.position.set(0, -0.006, -0.34);
    columnMount.add(columnAccordionBoot);

    // Column stalks (left turn signal stalk + right wiper stalk) tucked right behind wheel spokes
    this.turnStalkPivot.position.set(-0.036, 0, -0.055);
    const turnStalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0068, 0.102, 10)),
      stalkMat
    );
    turnStalk.rotation.z = Math.PI / 2 - 0.18;
    turnStalk.position.set(-0.050, 0.012, 0);
    const turnTip = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0072, 10, 8)),
      this.metalTrimMat
    );
    turnTip.position.set(-0.10, 0.022, 0);
    this.turnStalkPivot.add(turnStalk, turnTip);
    columnMount.add(this.turnStalkPivot);

    const wiperStalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0068, 0.102, 10)),
      stalkMat
    );
    wiperStalk.rotation.z = -Math.PI / 2 + 0.18;
    wiperStalk.position.set(0.088, 0.012, -0.055);
    columnMount.add(wiperStalk);

    // Subtle steering column bite-point LED ring flush on coaxial column collar
    this.wheelBiteLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0,
        roughness: 0.35,
      })
    );
    const biteCollar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.035, 0.0022, 8, 24)),
      this.wheelBiteLedMat
    );
    biteCollar.position.set(0, 0, -0.022);
    columnMount.add(biteCollar);

    // Main rotating steering wheel pivot (coaxial with columnMount)
    this.wheelPivot.position.set(0, 0.788, -0.352);
    this.wheelPivot.rotation.x = -0.28;
    this.add(this.wheelPivot);

    const wheelGroup = new THREE.Group();
    wheelGroup.name = 'Steering wheel';
    wheelGroup.xb = {
      manipulation: {
        actions: {rotate: {axis: 'z', space: 'local', sensitivity: 1.4}},
      },
    };

    // Build all 3 steering wheel archetypes inside wheelGroup so swap on applyCar() is instant
    this.buildHyperFlatWheel(wheelGroup);
    this.buildSportRoundWheel(wheelGroup);
    this.buildLuxuryClassicWheel(wheelGroup);

    // Shared sculpted & contoured CNC column paddle shifters behind wheel spokes
    const paddleShape = new THREE.Shape();
    paddleShape.moveTo(-0.008, -0.026);
    paddleShape.lineTo(0.009, -0.022);
    paddleShape.quadraticCurveTo(0.016, 0.012, 0.012, 0.048);
    paddleShape.lineTo(-0.007, 0.042);
    paddleShape.quadraticCurveTo(-0.011, 0.008, -0.008, -0.026);
    const paddleGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(paddleShape, {
        depth: 0.004,
        bevelEnabled: true,
        bevelThickness: 0.0012,
        bevelSize: 0.0012,
        bevelSegments: 2,
      })
    );
    for (const side of [-1, 1]) {
      const paddle = new THREE.Mesh(paddleGeo, this.metalTrimMat);
      paddle.position.set(side * 0.088, 0.012, -0.025);
      paddle.rotation.z = -side * 0.14;
      paddle.rotation.y = side * 0.15;
      wheelGroup.add(paddle);
    }

    this.wheelPivot.add(wheelGroup);
    this.wheelObject = wheelGroup;
  }

  private createFlatBottomRimGeometry(
    rx: number,
    ry: number,
    flatBottomY: number,
    tubeRadius: number
  ): THREE.TubeGeometry {
    const pts: THREE.Vector3[] = [];
    const steps = 48;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      let y = Math.sin(a) * ry;
      if (y < flatBottomY) {
        y = THREE.MathUtils.lerp(y, flatBottomY, 0.84);
      }
      pts.push(new THREE.Vector3(x, y, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    return this.trackGeo(new THREE.TubeGeometry(curve, 64, tubeRadius, 16, true));
  }

  private buildHyperFlatWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.hyper_flat;
    parent.add(g);

    const rimR = 0.138;
    // Flat-bottom ergonomic motorsport rim
    const rimGeo = this.createFlatBottomRimGeometry(rimR, rimR, -0.108, 0.0165);
    const rim = new THREE.Mesh(rimGeo, this.alcantaraMat);
    g.add(rim);

    // Carbon top arch bridge seamlessly matched to exact rimR
    const topCarbon = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(rimR, 0.0175, 14, 28, 0.92)),
      this.trimInlayMat
    );
    topCarbon.rotation.z = Math.PI / 2 - 0.46;
    g.add(topCarbon);

    // 12-o'clock center marker stripe
    const topBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(rimR, 0.0184, 12, 12, 0.11)),
      this.stitchAccentMat
    );
    topBand.rotation.z = Math.PI / 2 - 0.055;
    g.add(topBand);

    // 7-LED integrated wheel shift-light bar at 12 o'clock
    this.wheelShiftLedMats = [];
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x22c55e,
          emissiveIntensity: 0,
          roughness: 0.25,
        })
      );
      this.wheelShiftLedMats.push(mat);
      const led = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0065, 0.0038, 0.004)),
        mat
      );
      led.position.set(t * 0.032, rimR - Math.abs(t) * 0.004, 0.017);
      led.rotation.z = -t * 0.22;
      g.add(led);
    }

    // Sculpted 9 & 3 o'clock thumb bolsters
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.020, 12, 10)),
        this.upholsteryMat
      );
      grip.scale.set(0.82, 1.32, 0.96);
      grip.position.set(side * (rimR - 0.005), 0.014, 0.002);
      g.add(grip);
    }

    // Smooth sculpted spherical airbag boss & brushed metal crest ring
    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.048, 24, 16)),
      this.upholsteryMat
    );
    hub.scale.set(1.04, 0.96, 0.42);
    hub.position.z = 0.004;
    g.add(hub);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.019, 0.0025, 8, 20)),
      this.chromeMat
    );
    crestRing.position.z = 0.024;
    g.add(crestRing);

    // Sculpted extruded Y-spokes + thumb control pods + Manettino drive-mode dial
    const hyperSpokeShape = new THREE.Shape();
    hyperSpokeShape.moveTo(0.032, -0.016);
    hyperSpokeShape.lineTo(0.128, -0.011);
    hyperSpokeShape.lineTo(0.132, 0.009);
    hyperSpokeShape.lineTo(0.036, 0.012);
    hyperSpokeShape.closePath();
    const hyperSpokeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hyperSpokeShape, {
        depth: 0.011,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.0022,
        bevelSegments: 2,
      })
    );
    hyperSpokeGeo.translate(0, 0, -0.0055);

    const hyperLowerShape = new THREE.Shape();
    hyperLowerShape.moveTo(-0.012, -0.028);
    hyperLowerShape.lineTo(0.010, -0.028);
    hyperLowerShape.lineTo(0.008, -0.110);
    hyperLowerShape.lineTo(-0.008, -0.110);
    hyperLowerShape.closePath();
    const hyperLowerGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hyperLowerShape, {
        depth: 0.010,
        bevelEnabled: true,
        bevelThickness: 0.0022,
        bevelSize: 0.0020,
        bevelSegments: 2,
      })
    );
    hyperLowerGeo.translate(0, 0, -0.005);

    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(hyperSpokeGeo, this.metalTrimMat);
      if (side === -1) spoke.scale.x = -1;
      spoke.position.set(0, -0.004, -0.004);
      g.add(spoke);

      const pod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.026, 0.014)),
        this.upholsteryMat
      );
      pod.position.set(side * 0.088, -0.005, 0.004);
      g.add(pod);

      // Subtle backlit steering-wheel switchgear pips + knurled thumb roller
      const btnPipGeo = this.trackGeo(new THREE.BoxGeometry(0.0065, 0.0045, 0.003));
      for (const py of [-0.004, 0.005]) {
        const pip = new THREE.Mesh(btnPipGeo, this.steeringButtonBacklightMat);
        pip.position.set(side * 0.088, -0.005 + py, 0.0115);
        g.add(pip);
      }
      const roller = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.014, 14)),
        this.knurledMat
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(side * 0.078, -0.005, 0.011);
      g.add(roller);

      const twinLower = new THREE.Mesh(hyperLowerGeo, this.trimInlayMat);
      twinLower.position.set(side * 0.014, -0.010, -0.004);
      twinLower.rotation.z = side * 0.08;
      g.add(twinLower);
    }

    // Anodized Drive-Mode rotary dial on lower-right hub corner + subtle backlit collar
    const manettinoMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0x7f1d1d,
          emissiveIntensity: 0.25,
          roughness: 0.28,
          metalness: 0.42,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.70, directWeight: 0.26, variantKey: 'manettino'}
    );
    const manettino = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.010, 0.010, 0.011, 14)),
      manettinoMat
    );
    manettino.rotation.x = Math.PI / 2;
    manettino.position.set(0.038, -0.032, 0.015);
    const manettinoHalo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0124, 0.0012, 8, 20)),
      this.steeringButtonBacklightMat
    );
    manettinoHalo.position.set(0.038, -0.032, 0.0115);
    g.add(manettino, manettinoHalo);
  }

  private buildSportRoundWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.sport_round;
    parent.add(g);

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.145, 0.0165, 20, 48)),
      this.upholsteryMat
    );
    g.add(rim);

    // Top 12-o'clock alignment band
    const topBand = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.146, 0.0176, 12, 14, 0.16)),
      this.stitchAccentMat
    );
    topBand.rotation.z = Math.PI / 2 - 0.08;
    g.add(topBand);

    const sportSpokeShape = new THREE.Shape();
    sportSpokeShape.moveTo(0.032, -0.015);
    sportSpokeShape.lineTo(0.136, -0.010);
    sportSpokeShape.lineTo(0.138, 0.008);
    sportSpokeShape.lineTo(0.036, 0.011);
    sportSpokeShape.closePath();
    const sportSpokeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(sportSpokeShape, {
        depth: 0.011,
        bevelEnabled: true,
        bevelThickness: 0.0024,
        bevelSize: 0.0020,
        bevelSegments: 2,
      })
    );
    sportSpokeGeo.translate(0, 0, -0.0055);

    const sportLowShape = new THREE.Shape();
    sportLowShape.moveTo(-0.009, -0.026);
    sportLowShape.lineTo(0.009, -0.026);
    sportLowShape.lineTo(0.007, -0.132);
    sportLowShape.lineTo(-0.007, -0.132);
    sportLowShape.closePath();
    const sportLowGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(sportLowShape, {
        depth: 0.010,
        bevelEnabled: true,
        bevelThickness: 0.0020,
        bevelSize: 0.0018,
        bevelSegments: 2,
      })
    );
    sportLowGeo.translate(0, 0, -0.005);

    const sportPodGeo = this.trackGeo(new THREE.BoxGeometry(0.020, 0.024, 0.012));
    const sportPipGeo = this.trackGeo(new THREE.BoxGeometry(0.006, 0.004, 0.003));
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.019, 12, 10)),
        this.alcantaraMat
      );
      grip.scale.set(0.84, 1.28, 0.95);
      grip.position.set(side * 0.139, 0.014, 0.002);
      g.add(grip);

      const spoke = new THREE.Mesh(sportSpokeGeo, this.metalTrimMat);
      if (side === -1) spoke.scale.x = -1;
      spoke.position.set(0, -0.004, -0.004);
      g.add(spoke);

      const sportPod = new THREE.Mesh(sportPodGeo, this.upholsteryMat);
      sportPod.position.set(side * 0.088, -0.005, 0.003);
      g.add(sportPod);

      for (const py of [-0.004, 0.004]) {
        const pip = new THREE.Mesh(sportPipGeo, this.steeringButtonBacklightMat);
        pip.position.set(side * 0.088, -0.005 + py, 0.010);
        g.add(pip);
      }
      const roller = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0044, 0.0044, 0.013, 14)),
        this.knurledMat
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(side * 0.078, -0.005, 0.010);
      g.add(roller);
    }

    // Twin lower split spoke
    for (const side of [-1, 1]) {
      const lowSpoke = new THREE.Mesh(sportLowGeo, this.metalTrimMat);
      lowSpoke.position.set(side * 0.013, -0.006, -0.004);
      lowSpoke.rotation.z = side * 0.06;
      g.add(lowSpoke);
    }

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.047, 24, 16)),
      this.upholsteryMat
    );
    hub.scale.set(1.0, 0.96, 0.42);
    hub.position.z = 0.004;
    g.add(hub);

    const hubStitch = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.036, 0.0018, 8, 24)),
      this.stitchAccentMat
    );
    hubStitch.position.z = 0.018;
    g.add(hubStitch);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.020, 0.0028, 8, 20)),
      this.chromeMat
    );
    crestRing.position.z = 0.024;
    g.add(crestRing);
  }

  private buildLuxuryClassicWheel(parent: THREE.Group): void {
    const g = this.wheelVariants.luxury_classic;
    parent.add(g);

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.152, 0.0155, 20, 48)),
      this.upholsteryMat
    );
    g.add(rim);

    // Classic chrome inner horn ring (Bespoke coachbuilt & vintage grand tourer touch)
    const innerChromeRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.125, 0.0032, 10, 42)),
      this.chromeMat
    );
    innerChromeRing.position.z = 0.004;
    g.add(innerChromeRing);

    const luxSpokeShape = new THREE.Shape();
    luxSpokeShape.moveTo(0.034, -0.015);
    luxSpokeShape.lineTo(0.140, -0.010);
    luxSpokeShape.lineTo(0.142, 0.009);
    luxSpokeShape.lineTo(0.036, 0.012);
    luxSpokeShape.closePath();
    const luxSpokeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(luxSpokeShape, {
        depth: 0.011,
        bevelEnabled: true,
        bevelThickness: 0.0024,
        bevelSize: 0.0020,
        bevelSegments: 2,
      })
    );
    luxSpokeGeo.translate(0, 0, -0.0055);

    const luxLowerShape = new THREE.Shape();
    luxLowerShape.moveTo(-0.018, -0.030);
    luxLowerShape.lineTo(0.018, -0.030);
    luxLowerShape.lineTo(0.012, -0.140);
    luxLowerShape.lineTo(-0.012, -0.140);
    luxLowerShape.closePath();
    const luxLowerGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(luxLowerShape, {
        depth: 0.011,
        bevelEnabled: true,
        bevelThickness: 0.0024,
        bevelSize: 0.0020,
        bevelSegments: 2,
      })
    );
    luxLowerGeo.translate(0, 0, -0.0055);

    const luxPipGeo = this.trackGeo(new THREE.BoxGeometry(0.007, 0.004, 0.003));
    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(luxSpokeGeo, this.metalTrimMat);
      if (side === -1) spoke.scale.x = -1;
      spoke.position.set(0, -0.004, -0.003);
      g.add(spoke);

      for (const px of [-0.006, 0.006]) {
        const pip = new THREE.Mesh(luxPipGeo, this.steeringButtonBacklightMat);
        pip.position.set(side * 0.092 + px, -0.004, 0.0052);
        g.add(pip);
      }
    }

    const centerLower = new THREE.Mesh(luxLowerGeo, this.metalTrimMat);
    centerLower.position.set(0, -0.004, -0.003);
    g.add(centerLower);

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.050, 24, 16)),
      this.upholsteryMat
    );
    hub.scale.set(1.0, 0.96, 0.40);
    hub.position.z = 0.004;
    g.add(hub);

    const hubStitch = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.038, 0.0018, 8, 24)),
      this.pipingMat
    );
    hubStitch.position.z = 0.018;
    g.add(hubStitch);

    const crestRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.022, 0.0028, 10, 24)),
      this.chromeMat
    );
    crestRing.position.z = 0.024;
    g.add(crestRing);
  }

  private createCurvedPanelGeometry(
    width: number,
    height: number,
    segsX: number,
    curveDepth: number
  ): THREE.PlaneGeometry {
    const geo = new THREE.PlaneGeometry(width, height, segsX, 1);
    const pos = geo.getAttribute('position');
    const halfW = width * 0.5;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const normX = halfW > 0 ? x / halfW : 0;
      // Smooth concave curve wrapping gently toward the driver at edges
      pos.setZ(i, curveDepth * (normX * normX - 0.5));
    }
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  private buildDashboardCluster(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 540;
    this.dashCanvas = canvas;
    this.dashCtx = canvas.getContext('2d')!;

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    this.dashTexture = tex;

    // Curved recessed P-OLED gauge cluster housing tucked cleanly inside sculpted leather binnacle
    const bezelGeo = this.createCurvedPanelGeometry(0.392, 0.138, 20, 0.014);
    const bezelFrame = new THREE.Mesh(bezelGeo, this.metalTrimMat);
    bezelFrame.position.set(0, 0.905, -0.583);
    bezelFrame.rotation.x = -0.06;
    this.add(bezelFrame);

    const clusterBackingPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.398, 0.145, 0.022)),
      this.alcantaraMat
    );
    clusterBackingPlate.position.set(0, 0.905, -0.598);
    clusterBackingPlate.rotation.x = -0.06;
    clusterBackingPlate.xb = {pointerEvents: 'none'};
    this.add(clusterBackingPlate);

    const screenGeo = this.createCurvedPanelGeometry(0.376, 0.126, 20, 0.014);
    this.clusterScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 1.18,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const screen = new THREE.Mesh(screenGeo, this.clusterScreenMat);
    screen.position.set(0, 0.905, -0.579);
    screen.rotation.x = -0.06;
    screen.xb = {pointerEvents: 'none'};
    this.add(screen);

    // Subtle curved anti-glare instrument glass lens (low opacity so small text remains razor-sharp)
    const lensMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.018,
        roughness: 0.04,
        metalness: 0.16,
        depthWrite: false,
      })
    );
    const lens = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.378, 0.128, 20, 0.014),
      lensMat
    );
    lens.position.set(0, 0.905, -0.574);
    lens.rotation.x = -0.06;
    lens.xb = {pointerEvents: 'none'};
    this.add(lens);
  }

  private buildPanoramicHud(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 222;
    this.phudCanvas = canvas;
    this.phudCtx = canvas.getContext('2d')!;

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    this.phudTexture = tex;

    // Smoked lower windshield ceramic frit shelf for high-contrast PHUD readability
    const fritMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x03060c,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      })
    );
    const fritBacking = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.94, 0.096, 24, 0.036),
      fritMat
    );
    fritBacking.position.set(0.11, 1.036, -0.748);
    fritBacking.rotation.x = -0.12;
    fritBacking.renderOrder = 4;
    fritBacking.xb = {pointerEvents: 'none'};
    this.add(fritBacking);

    this.phudScreenMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      })
    );
    const phudStrip = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.88, 0.084, 24, 0.036),
      this.phudScreenMat
    );
    phudStrip.position.set(0.11, 1.038, -0.732);
    phudStrip.rotation.x = -0.12;
    phudStrip.renderOrder = 5;
    phudStrip.xb = {pointerEvents: 'none'};
    this.add(phudStrip);
  }

  private buildInfotainmentAndChrono(): void {
    // 1. Unified Driver-Angled Center Stack + Curved SDV Infotainment Display + Tactile Switch Pod
    const infoCanvas = document.createElement('canvas');
    infoCanvas.width = 1024;
    infoCanvas.height = 600;
    this.infoCanvas = infoCanvas;
    this.infoCtx = infoCanvas.getContext('2d')!;

    const infoTex = this.trackTex(new THREE.CanvasTexture(infoCanvas));
    infoTex.colorSpace = THREE.SRGBColorSpace;
    infoTex.generateMipmaps = false;
    infoTex.minFilter = THREE.LinearFilter;
    infoTex.magFilter = THREE.LinearFilter;
    infoTex.anisotropy = 8;
    this.infoTexture = infoTex;

    const centerStackGroup = this.centerStackGroup;
    centerStackGroup.position.set(0.410, 0.822, -0.484);
    centerStackGroup.rotation.y = -0.28;
    centerStackGroup.rotation.x = -0.18;
    this.add(centerStackGroup);

    // Sculpted chamfered leather & brushed-metal center stack housing (raised cleanly above shifter knob)
    const stackHousingShape = new THREE.Shape();
    stackHousingShape.moveTo(-0.144, -0.110);
    stackHousingShape.lineTo(0.144, -0.110);
    stackHousingShape.quadraticCurveTo(0.152, 0.0, 0.144, 0.110);
    stackHousingShape.lineTo(-0.144, 0.110);
    stackHousingShape.quadraticCurveTo(-0.152, 0.0, -0.144, -0.110);
    const centerStackGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(stackHousingShape, {
        depth: 0.175,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 2,
      })
    );
    centerStackGeo.translate(0, 0, -0.175);
    const centerStack = new THREE.Mesh(centerStackGeo, this.upholsteryMat);
    centerStack.position.set(0, -0.004, 0);
    centerStackGroup.add(centerStack);

    // Carbon/walnut/guilloche titanium faceplate surrounding screen & switches
    const stackPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.276, 0.214, 0.012)),
      this.trimInlayMat
    );
    stackPlate.position.set(0, -0.004, 0.003);
    centerStackGroup.add(stackPlate);

    const infoBezel = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.264, 0.142, 16, 0.010),
      this.metalTrimMat
    );
    infoBezel.position.set(0, 0.036, 0.015);
    centerStackGroup.add(infoBezel);

    this.infoScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: infoTex,
        emissive: 0xffffff,
        emissiveMap: infoTex,
        emissiveIntensity: 1.24,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const infoScreen = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.252, 0.132, 16, 0.010),
      this.infoScreenMat
    );
    infoScreen.position.set(0, 0.036, 0.019);
    infoScreen.xb = {pointerEvents: 'none'};
    centerStackGroup.add(infoScreen);

    // Supercar Driver-Line-of-Sight Cockpit Wrap Wing & Sightline Shift Brow
    const sightWing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.095, 0.175, 0.032)),
      this.alcantaraMat
    );
    sightWing.position.set(-0.185, 0.015, 0.012);
    sightWing.rotation.y = 0.24;
    const sightWingTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.088, 0.018, 0.036)),
      this.trimInlayMat
    );
    sightWingTrim.position.set(-0.185, 0.092, 0.016);
    sightWingTrim.rotation.y = 0.24;
    const sightLineLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.240, 0.004, 0.008)),
      this.ambientLedMat
    );
    sightLineLed.position.set(0, 0.114, 0.018);
    this.supercarSightlineGroup.add(sightWing, sightWingTrim, sightLineLed);
    this.supercarSightlineGroup.visible = false;
    centerStackGroup.add(this.supercarSightlineGroup);

    // Tactile Knurled Climate Rotary Dials + Engine Start/Stop Button + Toggle Switches right below screen
    const switchPod = new THREE.Group();
    switchPod.position.set(0, -0.068, 0.012);
    centerStackGroup.add(switchPod);

    const dialGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.015, 22));
    const dialHaloGeo = this.trackGeo(new THREE.TorusGeometry(0.0188, 0.0016, 8, 24));
    for (const dx of [-0.072, 0.072]) {
      const dial = new THREE.Mesh(dialGeo, this.knurledMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(dx, 0.004, 0.006);

      const dialHalo = new THREE.Mesh(dialHaloGeo, this.dashButtonBacklightMat);
      dialHalo.position.set(dx, 0.004, 0.0012);
      switchPod.add(dialHalo, dial);
    }

    // Center anodized Start/Stop Ignition Button (+ backlit outer ring + Valcaro red flip-up missile cover)
    const startBezel = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.017, 0.018, 0.008, 20)),
      this.chromeMat
    );
    startBezel.rotation.x = Math.PI / 2;
    startBezel.position.set(0, 0.004, 0.004);
    const startHalo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0160, 0.0012, 8, 22)),
      this.dashButtonBacklightMat
    );
    startHalo.position.set(0, 0.004, 0.0095);
    const startBtn = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 20)),
      this.startBtnGlowMat
    );
    startBtn.rotation.x = Math.PI / 2;
    startBtn.position.set(0, 0.004, 0.008);
    switchPod.add(startBezel, startHalo, startBtn);

    const starterCoverMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xdc2626,
          roughness: 0.22,
          metalness: 0.38,
          clearcoat: 0.85,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.72, directWeight: 0.26, variantKey: 'starter'}
    );
    this.starterCoverMat = starterCoverMat;
    this.starterCoverPivot.position.set(0, 0.022, 0.016);
    const coverFlap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.032, 0.036, 0.004)),
      starterCoverMat
    );
    coverFlap.position.set(0, -0.018, 0);
    this.starterCoverPivot.add(coverFlap);
    switchPod.add(this.starterCoverPivot);

    // Brushed aluminum toggle switches row + subtle backlit indicator bars
    const toggleGeo = this.trackGeo(new THREE.CylinderGeometry(0.0028, 0.0038, 0.016, 8));
    const toggleLedGeo = this.trackGeo(new THREE.BoxGeometry(0.009, 0.0026, 0.0035));
    for (const tx of [-0.042, -0.022, 0.022, 0.042]) {
      const sw = new THREE.Mesh(toggleGeo, this.chromeMat);
      sw.rotation.x = Math.PI / 2 - 0.35;
      sw.position.set(tx, -0.020, 0.006);

      const led = new THREE.Mesh(toggleLedGeo, this.dashButtonBacklightMat);
      led.position.set(tx, -0.0075, 0.0038);
      switchPod.add(sw, led);
    }

    // 2. Top-Center Analog Dash Chronometer (Sport Chrono / Atelier Watchmaker Tourbillon)
    const chronoCanvas = document.createElement('canvas');
    chronoCanvas.width = 256;
    chronoCanvas.height = 256;
    this.chronoCanvas = chronoCanvas;
    this.chronoCtx = chronoCanvas.getContext('2d')!;

    const chronoTex = this.trackTex(new THREE.CanvasTexture(chronoCanvas));
    chronoTex.colorSpace = THREE.SRGBColorSpace;
    chronoTex.generateMipmaps = false;
    chronoTex.minFilter = THREE.LinearFilter;
    chronoTex.magFilter = THREE.LinearFilter;
    chronoTex.anisotropy = 4;
    this.chronoTexture = chronoTex;

    const chronoGroup = this.chronoGroup;
    chronoGroup.position.set(0.410, 0.976, -0.520);
    chronoGroup.rotation.x = -0.14;
    chronoGroup.rotation.y = -0.28;
    this.add(chronoGroup);

    const chronoPod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.039, 0.042, 0.040, 24)),
      this.upholsteryMat
    );
    chronoPod.rotation.x = Math.PI / 2;
    chronoPod.position.z = -0.018;
    const chronoRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.036, 0.0036, 10, 28)),
      this.chromeMat
    );
    this.chronoFaceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: chronoTex,
        emissive: 0xffffff,
        emissiveMap: chronoTex,
        emissiveIntensity: 1.18,
        roughness: 0.90,
        metalness: 0.02,
      })
    );
    const chronoFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.034, 28)),
      this.chronoFaceMat
    );
    chronoFace.position.z = 0.002;
    chronoGroup.add(chronoPod, chronoRing, chronoFace);

    // Hypercar Bespoke Horology Bezel Collar, Watch Crown Lug & Machined Brass Escapement Ring
    const horologyRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.040, 0.0026, 8, 28)),
      this.horologyBrassMat
    );
    horologyRing.position.z = 0.001;
    const crownStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 12)),
      this.knurledMat
    );
    crownStem.rotation.z = Math.PI / 2;
    crownStem.position.set(0.044, 0, -0.004);
    const chronoLugGeo = this.trackGeo(new THREE.BoxGeometry(0.008, 0.014, 0.010));
    for (const ly of [-0.039, 0.039]) {
      const lug = new THREE.Mesh(chronoLugGeo, this.horologyBrassMat);
      lug.position.set(0, ly, 0.001);
      this.hyperHorologyBezelGroup.add(lug);
    }
    this.hyperHorologyBezelGroup.add(horologyRing, crownStem);
    this.hyperHorologyBezelGroup.visible = false;
    chronoGroup.add(this.hyperHorologyBezelGroup);
  }

  private buildCoPilotDisplay(): void {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 768;
    pCanvas.height = 192;
    this.passengerCanvas = pCanvas;
    this.passengerCtx = pCanvas.getContext('2d')!;

    const pTex = this.trackTex(new THREE.CanvasTexture(pCanvas));
    pTex.colorSpace = THREE.SRGBColorSpace;
    pTex.generateMipmaps = false;
    pTex.minFilter = THREE.LinearFilter;
    pTex.magFilter = THREE.LinearFilter;
    pTex.anisotropy = 8;
    this.passengerTexture = pTex;

    this.passengerDisplayGroup.position.set(0.728, 0.806, -0.456);
    this.passengerDisplayGroup.rotation.y = -0.20;
    this.passengerDisplayGroup.rotation.x = -0.10;
    this.add(this.passengerDisplayGroup);

    const pBezel = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.246, 0.072, 16, 0.007),
      this.metalTrimMat
    );
    this.passengerDisplayGroup.add(pBezel);

    this.passengerScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: pTex,
        emissive: 0xffffff,
        emissiveMap: pTex,
        emissiveIntensity: 1.24,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const pScreen = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.236, 0.062, 16, 0.007),
      this.passengerScreenMat
    );
    pScreen.position.z = 0.004;
    pScreen.xb = {pointerEvents: 'none'};
    this.passengerDisplayGroup.add(pScreen);
    this.passengerDisplayGroup.visible = false;
  }

  private buildShifterAndHandbrake(): void {
    const GATE_Y = 0.014;
    const PIVOT_Y = GATE_Y - SHIFTER_PIVOT_TO_GATE_M; // -0.072m below root -> shaft hits gate center cleanly

    const darkSlotMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x07090d,
          roughness: 0.72,
          metalness: 0.18,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.96, directWeight: 0.48, variantKey: 'slot'}
    );
    this.gatePlateMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.gatePlateTex,
          aoMap: this.gatePlateAoTex,
          aoMapIntensity: 0.78,
          roughness: 0.28,
          metalness: 0.74,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.74, directWeight: 0.30, variantKey: 'gateplate'}
    );
    this.knobCapMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.knobCapTex,
          roughness: 0.28,
          metalness: 0.45,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.68, directWeight: 0.24, variantKey: 'knobcap'}
    );
    const linkageBronzeMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xc89d54,
          roughness: 0.28,
          metalness: 0.86,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.62, directWeight: 0.24, variantKey: 'linkage_bronze'}
    );
    const lockoutRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x991b1b,
        emissiveIntensity: 0.25,
        roughness: 0.32,
        metalness: 0.52,
      })
    );
    this.reverseCollarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0xef4444,
        emissiveIntensity: 0,
        roughness: 0.24,
        metalness: 0.88,
      })
    );

    // Elevated & angled toward DRIVER_EYE_POS (0, 1.21, 0.30) for crystal-clear H-gate sightline
    this.shifterAssemblyRoot.position.set(0.252, 0.728, -0.372);
    this.shifterAssemblyRoot.rotation.set(0.24, -0.15, 0.06);
    this.add(this.shifterAssemblyRoot);

    // Solid console plinth + tapered pedestal skirt grounding flush into all 3 console decks
    const plinthHousing = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          SHIFTER_PLATE_WIDTH_M + 0.016,
          0.022,
          SHIFTER_PLATE_DEPTH_M + 0.016
        )
      ),
      darkSlotMat
    );
    plinthHousing.position.y = 0.001;
    this.shifterAssemblyRoot.add(plinthHousing);

    const pedestalSkirt = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.088, 0.108, 0.072, 4)),
      this.secondaryLeatherMat
    );
    pedestalSkirt.rotation.y = Math.PI / 4;
    pedestalSkirt.scale.set(1.14, 1, 0.98);
    pedestalSkirt.position.y = -0.042;
    this.shifterAssemblyRoot.add(pedestalSkirt);

    // Style A: CNC Billet 4-Column Exposed H-Gate & Mechanical Linkage (Solen / Kalmar / Kamm / Rubino / Valcaro)
    this.shifterAssemblyRoot.add(this.gatedPlateGroup);

    // Sunken matte-black mechanical linkage well underneath the open gate plate
    const linkageWell = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.156, 0.018, 0.136)),
      darkSlotMat
    );
    linkageWell.position.y = 0.002;
    this.gatedPlateGroup.add(linkageWell);

    // Polished lateral cross-shaft rail spanning across X inside well
    const crossShaftRail = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, 0.122, 12)),
      this.chromeMat
    );
    crossShaftRail.rotation.z = Math.PI / 2;
    crossShaftRail.position.set(0, 0.004, -0.044);
    this.gatedPlateGroup.add(crossShaftRail);

    // Sliding lateral X carriage + fore-aft Z selector block visible inside the gate slots
    this.linkageSlideX.position.set(0, 0.004, 0);
    this.gatedPlateGroup.add(this.linkageSlideX);

    const railRodGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.0028, 0.0028, 0.096, 10)
    );
    for (const rx of [-0.007, 0.007]) {
      const railRod = new THREE.Mesh(railRodGeo, this.chromeMat);
      railRod.rotation.x = Math.PI / 2;
      railRod.position.set(rx, 0, 0);
      this.linkageSlideX.add(railRod);
    }
    const crossCollar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.011, 0.014)),
      linkageBronzeMat
    );
    crossCollar.position.set(0, 0, -0.044);
    this.linkageSlideX.add(crossCollar);

    this.linkageSlideZ.position.set(0, 0.001, 0);
    this.linkageSlideX.add(this.linkageSlideZ);
    const selectorBlock = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.016, 0.009, 0.022)),
      linkageBronzeMat
    );
    const selectorBush = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.010, 14)),
      this.chromeMat
    );
    selectorBush.position.y = 0.002;
    this.linkageSlideZ.add(selectorBlock, selectorBush);

    // Outer chamfered billet frame + crisp 4-column gate plate (1-3-5 / 2-4-6-R)
    const outerFrame = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          SHIFTER_PLATE_WIDTH_M + 0.008,
          0.008,
          SHIFTER_PLATE_DEPTH_M + 0.008
        )
      ),
      this.metalTrimMat
    );
    outerFrame.position.y = GATE_Y - 0.005;
    this.gatedPlateGroup.add(outerFrame);

    const gateTopPlate = new THREE.Mesh(
      this.trackGeo(
        new THREE.PlaneGeometry(SHIFTER_PLATE_WIDTH_M, SHIFTER_PLATE_DEPTH_M)
      ),
      this.gatePlateMat
    );
    gateTopPlate.rotation.x = -Math.PI / 2;
    gateTopPlate.position.y = GATE_Y;
    this.gatedPlateGroup.add(gateTopPlate);

    // Up to 4 pairs of physical 3D machined chrome gate divider fingers positioned dynamically per car gearbox
    const fingerGeo = this.trackGeo(new THREE.BoxGeometry(0.0085, 0.0055, 0.044));
    for (let i = 0; i < 4; i++) {
      const pair = new THREE.Group();
      const fx = i < SHIFTER_COLUMNS.length - 1 ? (SHIFTER_COLUMNS[i] + SHIFTER_COLUMNS[i + 1]) * 0.5 : 0;
      pair.position.set(fx, 0, 0);
      for (const fz of [-0.036, 0.036]) {
        const finger = new THREE.Mesh(fingerGeo, this.chromeMat);
        finger.position.set(0, GATE_Y + 0.0022, fz);
        pair.add(finger);
      }
      this.gateFingerPairs.push(pair);
      this.gatedPlateGroup.add(pair);
    }

    // Dynamic Reverse CNC billet blank-side guard with crimson warning stripe
    const reverseBlocker = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.017, 0.0058, 0.048)),
      this.metalTrimMat
    );
    const reverseBlockerStripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.015, 0.0014, 0.004)),
      lockoutRedMat
    );
    reverseBlockerStripe.position.set(0, 0.0032, 0.018);
    reverseBlocker.add(reverseBlockerStripe);
    this.reverseBlockerGroup.add(reverseBlocker);
    this.reverseBlockerGroup.position.set(SHIFTER_COLUMNS[3], GATE_Y + 0.0024, -0.032);
    this.gatedPlateGroup.add(this.reverseBlockerGroup);

    // 4 machined perimeter hex/Torx bolts
    const boltGeo = this.trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 6));
    for (const bx of [-0.072, 0.072]) {
      for (const bz of [-0.062, 0.062]) {
        const bolt = new THREE.Mesh(boltGeo, this.chromeMat);
        bolt.position.set(bx, GATE_Y + 0.0018, bz);
        this.gatedPlateGroup.add(bolt);
      }
    }

    // Glowing active gear gate slot ring tracking engaged position on open gate plate
    this.activeSlotMarkerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.activeSlotMarker = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.0085, 0.0125, 22)),
      this.activeSlotMarkerMat
    );
    this.activeSlotMarker.rotation.x = -Math.PI / 2;
    this.activeSlotMarker.position.set(0, GATE_Y + 0.0012, 0);
    this.activeSlotMarker.userData = {noShadow: true};
    this.activeSlotMarker.xb = {pointerEvents: 'none'};
    this.gatedPlateGroup.add(this.activeSlotMarker);

    // Style B/C: Motorsport / Luxury Collar + Forward Angled 4-Column H-Pattern Legend + Articulated Boot
    this.shifterAssemblyRoot.add(this.bootedGaiterGroup);

    const collar = new THREE.Mesh(
      this.trackGeo(
        new THREE.BoxGeometry(
          SHIFTER_PLATE_WIDTH_M + 0.002,
          0.010,
          SHIFTER_PLATE_DEPTH_M + 0.002
        )
      ),
      this.chromeMat
    );
    collar.position.y = GATE_Y - 0.004;
    this.bootedGaiterGroup.add(collar);

    const innerPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.152, 0.011, 0.132)),
      darkSlotMat
    );
    innerPad.position.y = GATE_Y - 0.0028;
    this.bootedGaiterGroup.add(innerPad);

    // Lower wide stitched gaiter base cup (overlaps seamlessly with flexing pivot sleeve)
    const lowerBootSkirt = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.036, 0.054, 0.018, 22, 1, false)),
      this.upholsteryMat
    );
    lowerBootSkirt.position.y = GATE_Y + 0.007;
    this.bootedGaiterGroup.add(lowerBootSkirt);

    // Floating mid-bellows pleat ring tracking 45% of gate throw so boot flexes naturally without clipping
    this.bootMidRing.position.set(0, GATE_Y + 0.020, 0);
    const midPleatMesh = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.028, 0.0085, 10, 22)),
      this.upholsteryMat
    );
    midPleatMesh.rotation.x = Math.PI / 2;
    this.bootMidRing.add(midPleatMesh);
    this.bootedGaiterGroup.add(this.bootMidRing);

    // Forward-edge angled illuminated 4-column shift diagram bezel (Precision sport / Grand Tourer style)
    const legendHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.090, 0.011, 0.040)),
      this.metalTrimMat
    );
    legendHousing.position.set(0, GATE_Y + 0.0065, -0.068);
    legendHousing.rotation.x = 0.34;
    const legendPlate = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.082, 0.034)),
      this.gatePlateMat
    );
    legendPlate.rotation.x = -Math.PI / 2;
    legendPlate.position.y = 0.0062;
    legendHousing.add(legendPlate);
    this.bootedGaiterGroup.add(legendHousing);

    // Driver-facing upper-left illuminated Gear & Shift-State Readout Pod (clear of steering rim & shifter knob)
    this.shifterBadgeCanvas = document.createElement('canvas');
    this.shifterBadgeCanvas.width = 512;
    this.shifterBadgeCanvas.height = 256;
    this.shifterBadgeCtx = this.shifterBadgeCanvas.getContext('2d')!;
    this.shifterBadgeTex = this.trackTex(
      new THREE.CanvasTexture(this.shifterBadgeCanvas)
    );
    this.shifterBadgeTex.colorSpace = THREE.SRGBColorSpace;
    this.shifterBadgeTex.generateMipmaps = false;
    this.shifterBadgeTex.minFilter = THREE.LinearFilter;
    this.shifterBadgeTex.magFilter = THREE.LinearFilter;
    this.shifterBadgeTex.anisotropy = 8;

    const badgePod = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.092, 0.018, 0.050)),
      this.metalTrimMat
    );
    badgePod.position.set(-0.058, GATE_Y + 0.030, -0.102);
    badgePod.rotation.set(0.68, -0.22, 0.04);
    const badgePedestal = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.056, 0.036, 0.030)),
      darkSlotMat
    );
    badgePedestal.position.set(0, -0.018, -0.004);
    const badgeFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.shifterBadgeTex,
      })
    );
    const badgeFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.084, 0.044)),
      badgeFaceMat
    );
    badgeFace.rotation.x = -Math.PI / 2;
    badgeFace.position.y = 0.0095;
    badgeFace.userData = {noShadow: true};
    badgeFace.xb = {pointerEvents: 'none'};
    badgePod.add(badgePedestal, badgeFace);
    this.shifterAssemblyRoot.add(badgePod);

    // Articulated Shifter Lever anchored at true mechanical ball-joint fulcrum (y = PIVOT_Y = -0.072m)
    this.shifterPivot.position.set(0, PIVOT_Y, 0);
    this.shifterAssemblyRoot.add(this.shifterPivot);

    // Machined stalk passing cleanly through gate plane at y_local = SHIFTER_PIVOT_TO_GATE_M (0.086m)
    const stalk = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0062, 0.0086, 0.168, 16)),
      this.chromeMat
    );
    stalk.position.y = 0.084;
    this.shifterPivot.add(stalk);

    // Articulated multi-rib pleated leather boot sleeve moving with shaft (eliminates shaft-through-boot clipping)
    this.shifterPivot.add(this.bootedPivotSleeve);
    const sleeveCone = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.028, 0.048, 20)),
      this.upholsteryMat
    );
    sleeveCone.position.y = 0.114;
    const pleatRingGeo = this.trackGeo(
      new THREE.TorusGeometry(0.020, 0.0032, 8, 20)
    );
    const pleatRingMid = new THREE.Mesh(pleatRingGeo, this.upholsteryMat);
    pleatRingMid.rotation.x = Math.PI / 2;
    pleatRingMid.position.y = 0.112;
    const bootCuffRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0138, 0.015, 0.010, 18)),
      this.chromeMat
    );
    bootCuffRing.position.y = 0.138;
    for (const sx of [-1, 1]) {
      const stitchSeam = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0030, 0.046, 0.0035)),
        this.stitchAccentMat
      );
      stitchSeam.position.set(sx * 0.017, 0.114, 0.010);
      stitchSeam.rotation.z = sx * 0.30;
      this.bootedPivotSleeve.add(stitchSeam);
    }
    this.bootedPivotSleeve.add(sleeveCone, pleatRingMid, bootCuffRing);

    const neckRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.0095, 0.014, 18)),
      this.metalTrimMat
    );
    neckRing.position.y = 0.158;
    this.shifterPivot.add(neckRing);

    // Animated Reverse Lockout Collar under the shift knob (brushed silver at rest; lifts + glows crimson in Reverse)
    this.reverseCollarGroup.position.set(0, 0.145, 0);
    this.shifterPivot.add(this.reverseCollarGroup);
    const collarSleeve = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0138, 0.0125, 0.016, 20)),
      this.reverseCollarMat
    );
    const collarFlange = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0185, 0.0148, 0.0048, 20)),
      this.reverseCollarMat
    );
    collarFlange.position.y = -0.006;
    const collarTrimRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0142, 0.0016, 8, 22)),
      this.reverseCollarMat
    );
    collarTrimRing.rotation.x = Math.PI / 2;
    collarTrimRing.position.y = 0.006;
    this.reverseCollarGroup.add(collarSleeve, collarFlange, collarTrimRing);

    // Knob 1: Machined Sphere (Solen / Rubino / Kalmar)
    const sphereG = this.knobShapeGroups.sphere;
    this.shifterPivot.add(sphereG);
    const sphereKnob = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.024, 24, 18)),
      this.shiftKnobMat
    );
    sphereKnob.position.y = 0.178;
    sphereKnob.scale.set(1, 1.08, 1);
    sphereG.add(sphereKnob);

    // Knob 2: Sculpted Beechwood / Motorsport Teardrop (Tauern Kamm / Karst6 / Grat9)
    const tearG = this.knobShapeGroups.teardrop;
    this.shifterPivot.add(tearG);
    const tearPts = [
      new THREE.Vector2(0.009, 0),
      new THREE.Vector2(0.015, 0.014),
      new THREE.Vector2(0.023, 0.038),
      new THREE.Vector2(0.022, 0.054),
      new THREE.Vector2(0.012, 0.062),
      new THREE.Vector2(0, 0.063),
    ];
    const tearGeo = this.trackGeo(new THREE.LatheGeometry(tearPts, 24));
    const tearMesh = new THREE.Mesh(tearGeo, this.shiftKnobMat);
    tearMesh.position.y = 0.152;
    tearG.add(tearMesh);

    // Knob 3: Fighter-Jet Pistol Selector Grip (Valcaro / Morven Aero)
    const pistolG = this.knobShapeGroups.pistol;
    this.shifterPivot.add(pistolG);
    const pistolBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.036, 0.042, 0.046)),
      this.shiftKnobMat
    );
    pistolBody.position.y = 0.176;
    pistolBody.rotation.x = 0.22;
    const pistolTrigger = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.016, 0.024, 0.018)),
      this.stitchAccentMat
    );
    pistolTrigger.position.set(0, 0.172, -0.024);
    pistolG.add(pistolBody, pistolTrigger);

    // Knob 4: Faceted Luxury Crystal Crown (Margrave / Eisenhart Flagships)
    const crystalG = this.knobShapeGroups.crystal;
    this.shifterPivot.add(crystalG);
    const crystalBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.020, 0.014, 0.024, 12)),
      this.chromeMat
    );
    crystalBase.position.y = 0.160;
    const crystalCrown = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.023, 0.020, 0.028, 8)),
      this.crystalKnobMat
    );
    crystalCrown.position.y = 0.184;
    crystalG.add(crystalBase, crystalCrown);

    // Crisp Engraved 4-Column H-Pattern Medallion Cap on Top of Knob
    this.shifterPivot.add(this.knobCapGroup);
    const capRing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 22)),
      this.chromeMat
    );
    capRing.position.y = 0.203;
    const capFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.0145, 22)),
      this.knobCapMat
    );
    capFace.rotation.x = -Math.PI / 2;
    capFace.position.y = 0.2055;
    this.knobCapGroup.add(capRing, capFace);

    // Mechanical Handbrake Lever beside console
    this.handbrakePivot.position.set(0.145, 0.690, -0.20);
    this.add(this.handbrakePivot);

    const hbGrip = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.135, 14)),
      this.upholsteryMat
    );
    hbGrip.rotation.x = Math.PI / 2;
    hbGrip.position.set(0, 0.018, -0.068);
    const hbBtn = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0068, 0.0068, 0.016, 10)),
      this.chromeMat
    );
    hbBtn.rotation.x = Math.PI / 2;
    hbBtn.position.set(0, 0.018, -0.140);
    this.handbrakePivot.add(hbGrip, hbBtn);
  }

  private buildPedals(): void {
    const rubberMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({color: 0x111318, roughness: 0.88})
      ),
      this.aoSharedUniforms,
      {strength: 0.90, directWeight: 0.42, variantKey: 'pedal'}
    );
    this.clutchPadMaterial = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x111318,
          emissive: 0x10b981,
          emissiveIntensity: 0,
          roughness: 0.8,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.90, directWeight: 0.42, variantKey: 'clutchpedal'}
    );

    // Far-left aluminum dead-pedal footrest with ribbed anti-slip rubber pads
    const footrest = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.076, 0.15, 0.014)),
      this.metalTrimMat
    );
    footrest.position.set(-0.26, 0.165, -0.665);
    footrest.rotation.x = -0.58;
    this.add(footrest);
    for (const fy of [-0.04, 0, 0.04]) {
      const fGrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.052, 0.014, 0.006)),
        rubberMat
      );
      fGrip.position.set(-0.26, 0.165 + fy * Math.cos(0.58), -0.658 + fy * Math.sin(0.58));
      fGrip.rotation.x = -0.58;
      this.add(fGrip);
    }

    // Firewall-mounted extruded steel pedal box frame & hydraulic brake booster pushrod boot
    const pedalBoxHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.38, 0.11, 0.34)),
      rubberMat
    );
    pedalBoxHousing.position.set(-0.03, 0.455, -0.77);
    pedalBoxHousing.xb = {pointerEvents: 'none'};
    const brakeBoosterRod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.24, 12)),
      this.chromeMat
    );
    brakeBoosterRod.rotation.x = Math.PI / 2;
    brakeBoosterRod.position.set(-0.03, 0.35, -0.74);
    const boosterBoot = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.024, 0.034, 0.08, 12)),
      rubberMat
    );
    boosterBoot.rotation.x = Math.PI / 2;
    boosterBoot.position.set(-0.03, 0.35, -0.84);
    this.add(pedalBoxHousing, brakeBoosterRod, boosterBoot);

    const makePedal = (
      pivot: THREE.Group,
      x: number,
      width: number,
      height: number,
      padMat: THREE.Material
    ) => {
      pivot.position.set(x, 0.42, -0.60);
      this.add(pivot);
      const pivotBush = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 12)),
        rubberMat
      );
      pivotBush.rotation.z = Math.PI / 2;
      pivot.add(pivotBush);
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.015, 0.19, 0.015)),
        this.metalTrimMat
      );
      arm.position.set(0, -0.09, 0);
      pivot.add(arm);

      const trimPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width + 0.012, height + 0.012, 0.008)),
        this.metalTrimMat
      );
      trimPlate.position.set(0, -0.18, 0.004);
      trimPlate.rotation.x = -0.35;
      pivot.add(trimPlate);

      const pad = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width - 0.006, height - 0.008, 0.012)),
        padMat
      );
      pad.position.set(0, -0.18, 0.009);
      pad.rotation.x = -0.35;
      pivot.add(pad);

      // Machined aluminum horizontal anti-slip pedal ribs
      const ribGeo = this.trackGeo(new THREE.BoxGeometry(width - 0.014, 0.005, 0.004));
      for (const ry of [-0.022, 0.0, 0.022]) {
        const rib = new THREE.Mesh(ribGeo, this.chromeMat);
        rib.position.set(0, -0.18 + ry * Math.cos(0.35), 0.0155 + ry * Math.sin(0.35));
        rib.rotation.x = -0.35;
        pivot.add(rib);
      }
    };

    makePedal(this.clutchPedalPivot, -0.14, 0.068, 0.09, this.clutchPadMaterial);
    makePedal(this.brakePedalPivot, -0.03, 0.084, 0.086, rubberMat);
    makePedal(this.throttlePedalPivot, 0.085, 0.052, 0.115, rubberMat);
  }

  private buildWipersAndLights(): void {
    const wiperMat = this.trackMat(
      new THREE.MeshStandardMaterial({color: 0x0f1217, roughness: 0.55})
    );

    const buildWiperAssembly = (pivot: THREE.Group, x: number) => {
      // Positioned cleanly outside on the exterior cowl scuttle in front of windshield glass
      pivot.position.set(x, 0.892, -0.955);
      pivot.rotation.x = -0.98;
      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.018, 12)),
        wiperMat
      );
      cap.rotation.x = Math.PI / 2;
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.01, 0.01)),
        wiperMat
      );
      arm.position.set(0.09, 0.008, 0);
      const blade = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.46, 0.013, 0.011)),
        wiperMat
      );
      blade.position.set(0.24, 0.014, 0);
      pivot.add(cap, arm, blade);
      this.add(pivot);
    };

    buildWiperAssembly(this.wiperLeftPivot, -0.28);
    buildWiperAssembly(this.wiperRightPivot, 0.24);

    // Headlight SpotLights (active in fog, snow, rain, night)
    this.headlightBeamLeft = new THREE.SpotLight(
      0xfff6e0,
      0,
      65,
      Math.PI / 5,
      0.55,
      1.3
    );
    this.headlightBeamLeft.position.set(-0.52, 0.68, -1.9);
    this.headlightBeamLeft.target.position.set(-0.4, 0.1, -24);
    this.add(this.headlightBeamLeft, this.headlightBeamLeft.target);

    this.headlightBeamRight = new THREE.SpotLight(
      0xfff6e0,
      0,
      65,
      Math.PI / 5,
      0.55,
      1.3
    );
    this.headlightBeamRight.position.set(0.76, 0.68, -1.9);
    this.headlightBeamRight.target.position.set(0.85, 0.1, -24);
    this.add(this.headlightBeamRight, this.headlightBeamRight.target);
  }

  private buildVrCompanionCard(): void {
    this.vrStatusText = new xb.UIText({
      text: 'HOW TO CHANGE GEAR',
      style: {fontSize: 20, fontWeight: 'bold', color: '#38bdf8'},
    });
    this.vrShiftText = new xb.UIText({
      text: '1. Hold Clutch -> 2. Pick Gear -> 3. Release',
      style: {fontSize: 16, color: '#e2e8f0'},
    });
    this.vrInstructionText = new xb.UIText({
      text: TUTORIAL_STEPS[0].instruction,
      style: {fontSize: 15, lineHeight: 1.35, color: '#94a3b8'},
    });

    this.vrCard = new xb.UICard({
      size: {width: 0.44, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 16,
        backgroundColor: 'rgba(13, 18, 28, 0.92)',
        borderRadius: 18,
      },
      children: [
        this.vrStatusText,
        this.vrShiftText,
        this.vrInstructionText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Ignition',
              icon: 'power_settings_new',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onIgnitionClick(),
            }),
            new xb.UIButton({
              label: 'Gear -',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onShiftDown(),
            }),
            new xb.UIButton({
              label: 'Gear +',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onShiftUp(),
            }),
          ],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Cycle Weather',
              icon: 'cloud',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onCycleWeather(),
            }),
            new xb.UIButton({
              label: 'Switch Car',
              icon: 'directions_car',
              style: {flexGrow: 1},
              onClick: () => this.callbacks.onCycleCar(),
            }),
          ],
        }),
      ],
    });
    this.vrCard.position.set(0.60, 1.18, -0.64);
    this.vrCard.rotation.y = -0.38;
    this.vrCard.visible = false;
    this.add(this.vrCard);
  }

  applyPaintOnly(car: CarPreset, customPaint?: Partial<CarPaintSelection>): void {
    const resolvedPaintHex = normalizePaintHex(customPaint?.colorHex, car.paintHex);
    const paintFinishSpec = getCarPaintFinishSpec(customPaint?.finish ?? 'glossy');
    this.bodyPaintMat.color.setHex(resolvedPaintHex);
    this.bodyPaintMat.roughness = paintFinishSpec.roughness;
    this.bodyPaintMat.metalness = paintFinishSpec.metalness;
    this.bodyPaintMat.clearcoat = paintFinishSpec.clearcoat;
    this.bodyPaintMat.clearcoatRoughness = paintFinishSpec.clearcoatRoughness;
    this.bodyPaintMat.iridescence = paintFinishSpec.iridescence;
    this.bodyPaintMat.iridescenceIOR = paintFinishSpec.iridescenceIOR;
    this.bodyPaintMat.sheen = paintFinishSpec.sheen;
    this.bodyPaintMat.sheenRoughness = paintFinishSpec.sheenRoughness;
    if (paintFinishSpec.sheen > 0) {
      this.bodyPaintMat.sheenColor.setHex(resolvedPaintHex).lerp(this._tmpWhiteColor, 0.55);
    }
    this.baseBodyEnvMapIntensity = paintFinishSpec.envMapIntensity;
    this.bodyPaintMat.envMapIntensity =
      paintFinishSpec.envMapIntensity * this.activeReflectionScale;
    this.bodyPaintMat.needsUpdate = true;
  }

  applyCar(car: CarPreset, customPaint?: Partial<CarPaintSelection>): void {
    this.activeCar = car;
    const spec = getCarInteriorSpec(car);
    this.activeSpec = spec;
    const layout = getCarShifterLayout(car.id);
    this.activeShifterLayout = layout;
    this.shifterMechState = createInitialShifterMechanicalState(layout);
    this.lastShifterBadgeKey = '';

    // Rebuild engraved H-pattern gate plate, AO mask, and shift knob medallion for this car's real gearbox
    const aniso = this.gatePlateTex?.anisotropy ?? 4;
    this.gatePlateTex = this.replaceTrackedTex(
      this.gatePlateTex,
      createShiftGatePlateTexture(car.accentHex, aniso, layout)
    );
    this.gatePlateAoTex = this.replaceTrackedTex(
      this.gatePlateAoTex,
      createShiftGateAOTexture(aniso, layout)
    );
    this.knobCapTex = this.replaceTrackedTex(
      this.knobCapTex,
      createShiftKnobCapTexture('#ef4444', aniso, layout)
    );
    this.gatePlateMat.map = this.gatePlateTex;
    this.gatePlateMat.aoMap = this.gatePlateAoTex;
    this.gatePlateMat.needsUpdate = true;
    this.knobCapMat.map = this.knobCapTex;
    this.knobCapMat.needsUpdate = true;

    for (let i = 0; i < this.gateFingerPairs.length; i++) {
      const pair = this.gateFingerPairs[i];
      if (i < layout.dividerXs3d.length) {
        pair.visible = true;
        pair.position.x = layout.dividerXs3d[i];
      } else {
        pair.visible = false;
      }
    }

    // Position the billet lockout guard over an unused Reverse column half (if one exists)
    const revCol = layout.columns.find((c) => c.top === -1 || c.bottom === -1);
    if (revCol && (revCol.top === null || revCol.bottom === null)) {
      this.reverseBlockerGroup.visible = true;
      const isTopBlank = revCol.top === null;
      this.reverseBlockerGroup.position.set(
        revCol.x3d,
        0.014 + 0.0024,
        isTopBlank ? -0.032 : 0.032
      );
      this.reverseBlockerGroup.rotation.y = isTopBlank ? 0 : Math.PI;
    } else {
      this.reverseBlockerGroup.visible = false;
    }

    this.applyPaintOnly(car, customPaint);
    this.upholsteryMat.color.setHex(spec.upholsteryHex);
    this.secondaryLeatherMat.color.setHex(spec.secondaryLeatherHex);
    this.seatBolsterMat.color.setHex(spec.upholsteryHex);

    const seatMaps =
      spec.seatPattern === 'quilted_diamond'
        ? this.seatQuiltedPbr
        : this.seatRibbedPbr;
    this.seatInsertMat.color.setHex(spec.secondaryLeatherHex);
    this.seatInsertMat.map = seatMaps.colorMap;
    this.seatInsertMat.normalMap = seatMaps.normalMap;
    this.seatInsertMat.roughnessMap = seatMaps.roughnessMap;
    this.seatInsertMat.aoMap = seatMaps.aoMap;
    this.seatInsertMat.aoMapIntensity = 0.84;
    this.seatInsertMat.roughness =
      spec.seatPattern === 'quilted_diamond' ? 0.68 : 0.78;
    this.seatInsertMat.needsUpdate = true;

    this.stitchAccentMat.color.setHex(spec.stitchHex);
    this.pipingMat.color.setHex(spec.luxuryPipingHex);
    this.metalTrimMat.color.setHex(spec.metalHex);
    this.shiftKnobMat.color.setHex(spec.knobHex);
    this.ambientLedMat.color.setHex(spec.ambientHex);
    this.ambientLedMat.emissive.setHex(spec.ambientHex);
    this.ambientSecondaryLedMat.color.setHex(spec.ambientSecondaryHex);
    this.ambientSecondaryLedMat.emissive.setHex(spec.ambientSecondaryHex);
    this.cabinAmbientFillLight.color.setHex(spec.ambientHex);
    this.dashButtonBacklightMat.emissive.set(spec.dialAccentHex);
    this.steeringButtonBacklightMat.emissive.set(spec.dialAccentHex);
    this.galleryArtMat.emissive.setHex(spec.ambientSecondaryHex);

    // Swap inlay texture + matched baked normal & AO maps based on car's authentic interior material
    const allowTrimClearcoat = this.lightBudgetMode === 'full';
    if (spec.trimKind === 'walnut') {
      this.trimInlayMat.map = this.walnutTex;
      this.trimInlayMat.normalMap = this.dashWalnutPbr.normalMap;
      this.trimInlayMat.normalScale.set(0.35, 0.35);
      this.trimInlayMat.aoMap = this.dashWalnutPbr.aoMap;
      this.trimInlayMat.aoMapIntensity = 0.65;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.16;
      this.trimInlayMat.metalness = 0.08;
      this.trimInlayMat.clearcoat = allowTrimClearcoat ? 0.95 : 0;
    } else if (spec.trimKind === 'forged_carbon') {
      this.trimInlayMat.map = this.forgedCarbonTex;
      this.trimInlayMat.normalMap = this.dashForgedCarbonPbr.normalMap;
      this.trimInlayMat.normalScale.set(0.45, 0.45);
      this.trimInlayMat.aoMap = this.dashForgedCarbonPbr.aoMap;
      this.trimInlayMat.aoMapIntensity = 0.72;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.28;
      this.trimInlayMat.metalness = 0.28;
      this.trimInlayMat.clearcoat = allowTrimClearcoat ? 0.78 : 0;
    } else if (spec.trimKind === 'titanium') {
      this.trimInlayMat.map = this.guillocheTex;
      this.trimInlayMat.normalMap = this.dashMetalPbr.normalMap;
      this.trimInlayMat.normalScale.set(0.40, 0.40);
      this.trimInlayMat.aoMap = this.dashMetalPbr.aoMap;
      this.trimInlayMat.aoMapIntensity = 0.64;
      this.trimInlayMat.color.setHex(spec.metalHex).multiplyScalar(0.84);
      this.trimInlayMat.roughness = 0.28;
      this.trimInlayMat.metalness = 0.78;
      this.trimInlayMat.clearcoat = allowTrimClearcoat ? 0.45 : 0;
    } else if (spec.trimKind === 'aluminum') {
      this.trimInlayMat.map = this.brushedMetalTex;
      this.trimInlayMat.normalMap = this.dashMetalPbr.normalMap;
      this.trimInlayMat.normalScale.set(0.42, 0.42);
      this.trimInlayMat.aoMap = this.dashMetalPbr.aoMap;
      this.trimInlayMat.aoMapIntensity = 0.62;
      this.trimInlayMat.color.setHex(spec.metalHex).multiplyScalar(0.72);
      this.trimInlayMat.roughness = 0.36;
      this.trimInlayMat.metalness = 0.68;
      this.trimInlayMat.clearcoat = allowTrimClearcoat ? 0.24 : 0;
    } else {
      this.trimInlayMat.map = this.carbonTex;
      this.trimInlayMat.normalMap = this.dashCarbonPbr.normalMap;
      this.trimInlayMat.normalScale.set(0.55, 0.55);
      this.trimInlayMat.aoMap = this.dashCarbonPbr.aoMap;
      this.trimInlayMat.aoMapIntensity = 0.76;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.24;
      this.trimInlayMat.metalness = 0.32;
      this.trimInlayMat.clearcoat = allowTrimClearcoat ? 0.88 : 0;
    }
    this.trimInlayMat.needsUpdate = true;

    // Toggle steering wheel archetype
    (Object.keys(this.wheelVariants) as SteeringWheelStyle[]).forEach((k) => {
      this.wheelVariants[k].visible = k === spec.wheelStyle;
    });

    // Toggle open gated CNC plate vs stitched pleated leather shift boot
    const isGated = spec.shifterStyle === 'gated_billet';
    this.gatedPlateGroup.visible = isGated;
    this.bootedGaiterGroup.visible = !isGated;
    this.bootedPivotSleeve.visible = !isGated;
    this.activeSlotMarker.visible = isGated;

    // Toggle 3 console bridge architectures
    (Object.keys(this.consoleStyleGroups) as ConsoleStyle[]).forEach((k) => {
      this.consoleStyleGroups[k].visible = k === spec.consoleStyle;
    });

    // Toggle 3 air vent styles
    (Object.keys(this.ventStyleGroups) as VentStyle[]).forEach((k) => {
      for (const grp of this.ventStyleGroups[k]) {
        grp.visible = k === spec.ventStyle;
      }
    });

    // Toggle 4 shift knob shapes & top H-pattern medallion
    (Object.keys(this.knobShapeGroups) as KnobShape[]).forEach((k) => {
      this.knobShapeGroups[k].visible = k === spec.knobShape;
    });
    this.knobCapGroup.visible = spec.knobShape !== 'crystal';
    this.knobCapGroup.position.y =
      spec.knobShape === 'teardrop'
        ? 0.011
        : spec.knobShape === 'pistol'
          ? -0.004
          : 0;

    // Toggle car-specific cabin architecture & luxury appointments
    this.starterCoverPivot.visible = spec.hasStarterCover;
    this.passengerDisplayGroup.visible = spec.hasPassengerDisplay;
    this.galleryGlassGroup.visible = spec.hasArtShowcase;
    this.dualCowlArchGroup.visible = spec.dashArchitecture === 'dual_cowl';
    this.centerSpineYGroup.visible = spec.hasCenterSpineY;
    this.rollCageGroup.visible = spec.hasRollCage;
    this.starlightGroup.visible = spec.hasAmbientCanopy;
    for (const strap of this.trackPullStrapGroups) {
      strap.visible = spec.hasTrackPullStraps;
    }

    // Apply core interior philosophy architecture across Hypercar / Supercar / Luxury
    this.floorMatsGroup.visible = !spec.strippedDeadening;
    this.hyperStructuralGroup.visible = spec.cabinPhilosophy === 'hypercar';
    this.hyperHorologyBezelGroup.visible = spec.horologyDetailLevel === 'tourbillon';
    this.supercarSightlineGroup.visible = spec.hasDriverSightlineWing;
    this.rearLoungeGroup.visible = spec.hasRearLounge;

    // Driver-canted line-of-sight center stack & chronometer alignment
    this.centerStackGroup.rotation.y = spec.driverCantedYawRad;
    this.chronoGroup.rotation.y = spec.driverCantedYawRad * 0.9;

    // Stripped sound deadening (exposed woven/forged carbon monocoque tub) vs acoustic plush carpet
    if (spec.strippedDeadening) {
      const useForged = spec.trimKind === 'forged_carbon';
      const carbonPbr = useForged ? this.dashForgedCarbonPbr : this.dashCarbonPbr;
      this.cabinFloorSurfaceMat.map = useForged ? this.forgedCarbonTex : this.carbonTex;
      this.cabinFloorSurfaceMat.normalMap = carbonPbr.normalMap;
      this.cabinFloorSurfaceMat.normalScale.set(0.50, 0.50);
      this.cabinFloorSurfaceMat.roughnessMap = null;
      this.cabinFloorSurfaceMat.aoMap = carbonPbr.aoMap;
      this.cabinFloorSurfaceMat.aoMapIntensity = 0.78;
      this.cabinFloorSurfaceMat.color.setHex(useForged ? 0x2a2f3a : 0x222731);
      this.cabinFloorSurfaceMat.roughness = 0.36;
      this.cabinFloorSurfaceMat.metalness = 0.28;

      this.rearBulkheadAcousticMat.map = useForged ? this.forgedCarbonTex : this.carbonTex;
      this.rearBulkheadAcousticMat.normalMap = carbonPbr.normalMap;
      this.rearBulkheadAcousticMat.normalScale.set(0.50, 0.50);
      this.rearBulkheadAcousticMat.roughnessMap = null;
      this.rearBulkheadAcousticMat.aoMap = carbonPbr.aoMap;
      this.rearBulkheadAcousticMat.aoMapIntensity = 0.76;
      this.rearBulkheadAcousticMat.color.setHex(useForged ? 0x2c323e : 0x242a35);
      this.rearBulkheadAcousticMat.roughness = 0.34;
      this.rearBulkheadAcousticMat.metalness = 0.26;

      this.structuralTrimMat.map = useForged ? this.forgedCarbonTex : this.carbonTex;
      this.structuralTrimMat.normalMap = carbonPbr.normalMap;
      this.structuralTrimMat.normalScale.set(0.48, 0.48);
      this.structuralTrimMat.aoMap = carbonPbr.aoMap;
      this.structuralTrimMat.aoMapIntensity = 0.78;
      this.structuralTrimMat.color.setHex(useForged ? 0x2a303c : 0x232833);
      this.structuralTrimMat.roughness = 0.34;
      this.structuralTrimMat.metalness = 0.28;
    } else {
      this.cabinFloorSurfaceMat.map = this.carpetPbr.colorMap;
      this.cabinFloorSurfaceMat.normalMap = this.carpetPbr.normalMap;
      this.cabinFloorSurfaceMat.normalScale.set(0.75, 0.75);
      this.cabinFloorSurfaceMat.roughnessMap = this.carpetPbr.roughnessMap;
      this.cabinFloorSurfaceMat.aoMap = this.carpetPbr.aoMap;
      this.cabinFloorSurfaceMat.aoMapIntensity = 0.82;
      this.cabinFloorSurfaceMat.color.setHex(0x101319);
      this.cabinFloorSurfaceMat.roughness = 0.94;
      this.cabinFloorSurfaceMat.metalness = 0.02;

      this.rearBulkheadAcousticMat.map = this.alcantaraPbr.colorMap;
      this.rearBulkheadAcousticMat.normalMap = this.alcantaraPbr.normalMap;
      this.rearBulkheadAcousticMat.normalScale.set(0.75, 0.75);
      this.rearBulkheadAcousticMat.roughnessMap = this.alcantaraPbr.roughnessMap;
      this.rearBulkheadAcousticMat.aoMap = this.alcantaraPbr.aoMap;
      this.rearBulkheadAcousticMat.aoMapIntensity = 0.74;
      this.rearBulkheadAcousticMat.color.setHex(
        spec.hasRearLounge ? 0x1e222b : 0x161920
      );
      this.rearBulkheadAcousticMat.roughness = 0.92;
      this.rearBulkheadAcousticMat.metalness = 0.02;

      this.structuralTrimMat.map = null;
      this.structuralTrimMat.normalMap = this.dashPolymerPbr.normalMap;
      this.structuralTrimMat.normalScale.set(0.48, 0.48);
      this.structuralTrimMat.aoMap = this.dashPolymerPbr.aoMap;
      this.structuralTrimMat.aoMapIntensity = 0.78;
      this.structuralTrimMat.color.setHex(0x12151b);
      this.structuralTrimMat.roughness = 0.78;
      this.structuralTrimMat.metalness = 0.08;
    }
    this.cabinFloorSurfaceMat.needsUpdate = true;
    this.rearBulkheadAcousticMat.needsUpdate = true;
    this.structuralTrimMat.needsUpdate = true;

    // Rear acoustic privacy glass tint (Ultra-Luxury isolates rear lounge from outside world)
    this.rearPrivacyGlassMat.opacity = spec.rearPrivacyTintOpacity;
    this.rearPrivacyGlassMat.color.setHex(
      spec.hasRearLounge ? 0x0f172a : spec.strippedDeadening ? 0xcbd5e1 : 0x94a3b8
    );
    this.rearPrivacyGlassMat.needsUpdate = true;

    this.lastDashDrawMs = 0;
    this.lastChronoDrawMs = 0;
    this.resetDashScreenDirtyKeys();
    if (this.cabinAmbientFillLight) {
      this.cabinAmbientFillLight.visible = this.lightBudgetMode === 'full';
    }
  }

  onObjectManipulate(event: xb.ManipulationEvent): void {
    if (event.owner !== this.wheelObject) return;
    if (event.action === xb.ManipulationAction.Rotate) {
      if (event.phase === 'update') {
        const angle = -this.wheelObject.rotation.z;
        const maxAngle = Math.PI * 1.5;
        this.callbacks.onWheelSteerOverride(
          THREE.MathUtils.clamp(angle / maxAngle, -1, 1)
        );
      } else if (event.phase === 'end' || event.phase === 'cancel') {
        this.callbacks.onWheelSteerOverride(null);
      }
    }
  }

  updateCockpit(
    dt: number,
    state: DrivetrainState,
    inputs: ControlInputs,
    weatherId: WeatherId,
    scenarioId: ScenarioId,
    tutorialStep: TutorialStep | null,
    _hapticCue: string,
    car: CarPreset = DEFAULT_CAR,
    headlightIntensity?: number,
    atmosphere?: EffectiveAtmosphere,
    backgroundId: BackgroundId = 'alpine_day'
  ): void {
    this.signalBlinkTime += dt;
    updateInteriorAOUniforms(this.aoSharedUniforms, this);
    if (this.lastBodyWeatherId !== weatherId || this.lastBodyBackgroundId !== backgroundId) {
      this.lastBodyWeatherId = weatherId;
      this.lastBodyBackgroundId = backgroundId;
      updateCarWeatherUniforms(
        this.carWeatherUniforms,
        resolveCarWeatherSurfaceState(weatherId, backgroundId, false)
      );
      this.baseBodyEnvMapIntensity = weatherId === 'rain' ? 1.62 : 1.45;
      this.bodyPaintMat.envMapIntensity =
        this.baseBodyEnvMapIntensity * this.activeReflectionScale;
    }
    if (weatherId === 'rain') {
      this.carWeatherUniforms.uCarWeatherTime.value += dt;
    }

    // 1. Rotate steering wheel & animate shift LEDs on hypercar wheel rim
    const targetWheelZ = -inputs.steer * Math.PI * 1.25;
    this.wheelObject.rotation.z = THREE.MathUtils.damp(
      this.wheelObject.rotation.z,
      targetWheelZ,
      14,
      dt
    );
    this.wheelBiteLedMat.emissiveIntensity = state.biteHapticStrength * 1.6;

    // Turn signal column stalk subtle flick
    const targetStalkZ =
      inputs.turnSignal === 'left'
        ? -0.22
        : inputs.turnSignal === 'right'
          ? 0.22
          : 0;
    this.turnStalkPivot.rotation.z = THREE.MathUtils.damp(
      this.turnStalkPivot.rotation.z,
      targetStalkZ,
      16,
      dt
    );

    if (this.activeSpec.hasWheelShiftLeds) {
      const ledStart = car.maxRpm * 0.56;
      const ledSpan = Math.max(1000, car.redlineRpm - ledStart);
      const flash = Math.floor(this.signalBlinkTime * 12) % 2 === 0;
      for (let i = 0; i < this.wheelShiftLedMats.length; i++) {
        const mat = this.wheelShiftLedMats[i];
        const thresh = ledStart + (i / (this.wheelShiftLedMats.length - 1)) * ledSpan;
        const lit = state.engineRunning && state.rpm >= thresh;
        const blinkOff = state.rpm >= car.redlineRpm - 100 && !flash;
        if (!lit || blinkOff) {
          mat.emissiveIntensity = 0;
        } else {
          mat.emissive.setHex(i < 3 ? 0x22c55e : i < 5 ? 0xf59e0b : 0xef4444);
          mat.emissiveIntensity = 1.6;
        }
      }
    }

    // 2. Animate H-pattern shifter knob via exact fulcrum trigonometry, collar lift & linkage travel
    const grindTriggered =
      this.pendingGrindVisual ||
      (state.lastShiftQuality === 'grind' && this.shifterMechState.grindTimerSec <= 0.02);
    this.pendingGrindVisual = false;
    this.shifterMechState = stepShifterMechanicalState(
      this.shifterMechState,
      state.gear,
      inputs.requestedGear,
      grindTriggered,
      dt,
      this.activeShifterLayout
    );
    const shifterPose = computeShifterPivotPose(
      this.shifterMechState.pos,
      this.shifterMechState.collarLift,
      {
        x: this.shifterMechState.grindOffsetX,
        z: this.shifterMechState.grindOffsetZ,
      }
    );

    let kickRotZ = 0;
    let kickRotX = 0;
    let kickPosY = 0;
    if (this.shiftKickStrength > 0.002) {
      this.shiftKickTime += dt;
      this.shiftKickStrength *= Math.exp(-15 * dt);
      const osc = Math.sin(this.shiftKickTime * 195);
      kickRotZ = osc * 0.045 * this.shiftKickStrength;
      kickRotX = Math.cos(this.shiftKickTime * 160) * 0.055 * this.shiftKickStrength;
      kickPosY = Math.abs(osc) * 0.0018 * this.shiftKickStrength;
    } else {
      this.shiftKickStrength = 0;
    }
    this.shifterPivot.position.set(0, -0.072 - kickPosY, 0);
    this.shifterPivot.rotation.set(
      shifterPose.rotX + kickRotX,
      0,
      shifterPose.rotZ + kickRotZ
    );

    // Reverse lockout collar lifts under knob + illuminates crimson when shifting to R
    this.reverseCollarGroup.position.y = 0.145 + shifterPose.collarYOffset;
    this.reverseCollarMat.emissiveIntensity =
      this.shifterMechState.collarLift * 1.4;

    // Floating mid-bellows ring smoothly follows partial throw so leather boot stays seamless
    this.bootMidRing.position.set(
      this.shifterMechState.pos.x * 0.42,
      0.034,
      this.shifterMechState.pos.z * 0.42
    );
    this.bootMidRing.rotation.set(
      shifterPose.rotX * 0.45,
      0,
      shifterPose.rotZ * 0.45
    );

    // Exposed mechanical cross-shaft & bronze selector block follow H-gate position
    this.linkageSlideX.position.x = this.shifterMechState.pos.x;
    this.linkageSlideZ.position.z = this.shifterMechState.pos.z;

    // Active gear gate slot ring highlights current slot on open billet plate
    const engagedSlot = getLayoutSlot3D(this.activeShifterLayout, state.gear);
    this.activeSlotMarker.position.set(
      engagedSlot.x,
      0.0152,
      engagedSlot.z
    );
    this.activeSlotMarkerMat.color.setHex(
      this.shifterMechState.grindTimerSec > 0
        ? 0xef4444
        : state.gear === -1
          ? 0xf43f5e
          : state.gear === 0
            ? 0x34d399
            : 0x38bdf8
    );

    // Redraw driver-facing console Gear Readout Pod when gear/clutch/grind changes
    this.drawShifterBadge(
      state.gear,
      inputs.clutchDepressed > 0.55,
      this.shifterMechState.grindTimerSec > 0,
      state.lastShiftBlockReason
    );

    const targetHbX = inputs.handbrake ? 0.34 : 0.02;
    this.handbrakePivot.rotation.x = THREE.MathUtils.damp(
      this.handbrakePivot.rotation.x,
      targetHbX,
      12,
      dt
    );

    // Flip-up starter cover opens smoothly once engine cranks/runs on Valcaro vehicles
    const targetCoverX = state.engineRunning ? -1.45 : -0.18;
    this.starterCoverPivot.rotation.x = THREE.MathUtils.damp(
      this.starterCoverPivot.rotation.x,
      targetCoverX,
      12,
      dt
    );

    // 3. Dynamic Interior Lighting & Subtle Emissive Backlighting (reacts to time of day, weather, & ignition)
    const activeAtm =
      atmosphere ??
      computeEffectiveAtmosphere(
        BACKGROUND_PRESETS.alpine_day,
        WEATHER_PRESETS[weatherId]
      );
    const cabinLighting = computeDynamicInteriorLighting({
      atmosphere: activeAtm,
      weatherId,
      ambientHex: this.activeSpec.ambientHex,
      ambientSecondaryHex: this.activeSpec.ambientSecondaryHex,
      dialAccentHex: this.activeSpec.dialAccentHex,
      engineRunning: state.engineRunning,
      timeSec: this.signalBlinkTime,
    });
    const lightBlend = 1 - Math.exp(-8.5 * Math.max(0.001, dt));

    this.targetColorTmp.setHex(cabinLighting.domeColorHex);
    this.cabinDomeLight.color.lerp(this.targetColorTmp, lightBlend);
    this.cabinDomeLight.intensity = THREE.MathUtils.damp(
      this.cabinDomeLight.intensity,
      cabinLighting.domeIntensity,
      8.5,
      dt
    );

    if (state.lastShiftQuality === 'grind') {
      this.gearGrindTimer = Math.max(this.gearGrindTimer, 0.55);
    } else {
      this.gearGrindTimer = Math.max(0, this.gearGrindTimer - dt);
    }
    const turnBlinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;
    const functionalCue = computeFunctionalCabinCue({
      baseAmbientHex: this.activeSpec.ambientHex,
      baseStripIntensity: cabinLighting.ambientStripIntensity,
      baseFillColorHex: cabinLighting.cabinAmbientFillColorHex,
      baseFillIntensity: cabinLighting.cabinAmbientFillIntensity,
      engineRunning: state.engineRunning,
      stalled: state.stalled,
      gearGrindTimer: this.gearGrindTimer,
      rpmRatio: car.redlineRpm > 0 ? state.rpm / car.redlineRpm : 0,
      clutchBite: state.biteHapticStrength,
      gear: state.gear,
      turnSignal: inputs.turnSignal,
      turnSignalPhaseOn: turnBlinkOn,
      darknessFactor: cabinLighting.darknessFactor,
      timeSec: this.signalBlinkTime,
    });
    this.phudAccentHexStr = `#${functionalCue.phudAccentHex.toString(16).padStart(6, '0')}`;

    this.targetColorTmp.setHex(cabinLighting.dashBounceColorHex);
    this.dashBounceLight.color.lerp(this.targetColorTmp, lightBlend);
    const dashBounceTarget =
      cabinLighting.dashBounceIntensity +
      (this.lightBudgetMode === 'balanced' ? functionalCue.fillIntensity * 0.45 : 0);
    this.dashBounceLight.intensity = THREE.MathUtils.damp(
      this.dashBounceLight.intensity,
      dashBounceTarget,
      8.5,
      dt
    );

    if (this.lightBudgetMode === 'full') {
      this.cabinAmbientFillLight.visible = true;
      this.targetColorTmp.setHex(functionalCue.fillColorHex);
      this.cabinAmbientFillLight.color.lerp(this.targetColorTmp, lightBlend);
      this.cabinAmbientFillLight.intensity = THREE.MathUtils.damp(
        this.cabinAmbientFillLight.intensity,
        functionalCue.fillIntensity,
        8.5,
        dt
      );
    } else {
      this.cabinAmbientFillLight.visible = false;
    }

    this.clusterScreenMat.emissiveIntensity = THREE.MathUtils.damp(
      this.clusterScreenMat.emissiveIntensity,
      cabinLighting.clusterEmissiveIntensity,
      10,
      dt
    );
    this.infoScreenMat.emissiveIntensity = THREE.MathUtils.damp(
      this.infoScreenMat.emissiveIntensity,
      cabinLighting.infotainmentEmissiveIntensity,
      10,
      dt
    );
    this.chronoFaceMat.emissiveIntensity = THREE.MathUtils.damp(
      this.chronoFaceMat.emissiveIntensity,
      cabinLighting.chronoEmissiveIntensity,
      10,
      dt
    );
    this.passengerScreenMat.emissiveIntensity = THREE.MathUtils.damp(
      this.passengerScreenMat.emissiveIntensity,
      cabinLighting.infotainmentEmissiveIntensity,
      10,
      dt
    );
    if (this.activeSpec.hasAmbientCanopy) {
      const shimmer = 0.55 + Math.sin(this.signalBlinkTime * 2.1) * 0.16;
      this.starlightLedMat.opacity = Math.min(0.95, shimmer + cabinLighting.darknessFactor * 0.28);
    }
    this.phudScreenMat.opacity = THREE.MathUtils.damp(
      this.phudScreenMat.opacity,
      functionalCue.phudOpacity,
      10,
      dt
    );

    this.targetColorTmp.setHex(cabinLighting.buttonBacklightColorHex);
    this.dashButtonBacklightMat.emissive.lerp(this.targetColorTmp, lightBlend);
    this.dashButtonBacklightMat.emissiveIntensity = THREE.MathUtils.damp(
      this.dashButtonBacklightMat.emissiveIntensity,
      cabinLighting.buttonBacklightIntensity,
      10,
      dt
    );
    this.steeringButtonBacklightMat.emissive.lerp(
      this.targetColorTmp,
      lightBlend
    );
    this.steeringButtonBacklightMat.emissiveIntensity = THREE.MathUtils.damp(
      this.steeringButtonBacklightMat.emissiveIntensity,
      cabinLighting.buttonBacklightIntensity * 0.9,
      10,
      dt
    );

    this.targetColorTmp.setHex(functionalCue.stripColorHex);
    this.ambientLedMat.color.lerp(this.targetColorTmp, lightBlend);
    this.ambientLedMat.emissive.lerp(this.targetColorTmp, lightBlend);
    this.ambientLedMat.emissiveIntensity = THREE.MathUtils.damp(
      this.ambientLedMat.emissiveIntensity,
      functionalCue.stripIntensity,
      9.5,
      dt
    );

    this.targetColorTmp.setHex(
      functionalCue.mode === 'stall_grind' || functionalCue.mode === 'shift_alert'
        ? functionalCue.stripColorHex
        : cabinLighting.secondaryAmbientColorHex
    );
    this.ambientSecondaryLedMat.color.lerp(this.targetColorTmp, lightBlend);
    this.ambientSecondaryLedMat.emissive.lerp(this.targetColorTmp, lightBlend);
    this.ambientSecondaryLedMat.emissiveIntensity = THREE.MathUtils.damp(
      this.ambientSecondaryLedMat.emissiveIntensity,
      cabinLighting.secondaryAmbientIntensity,
      9.5,
      dt
    );

    this.galleryArtMat.emissiveIntensity = THREE.MathUtils.damp(
      this.galleryArtMat.emissiveIntensity,
      this.activeSpec.hasArtShowcase ? cabinLighting.galleryGlowIntensity : 0,
      8.5,
      dt
    );

    this.startBtnGlowMat.color.setHex(cabinLighting.startButtonColorHex);
    this.startBtnGlowMat.emissive.setHex(cabinLighting.startButtonEmissiveHex);
    this.startBtnGlowMat.emissiveIntensity = cabinLighting.startButtonIntensity;

    // 4. Animate 3 floor pedals
    this.clutchPedalPivot.rotation.x = -inputs.clutchDepressed * 0.42;
    this.brakePedalPivot.rotation.x = -inputs.brake * 0.36;
    this.throttlePedalPivot.rotation.x = -inputs.throttle * 0.38;
    this.clutchPadMaterial.emissiveIntensity = state.inBiteZone
      ? 0.45 + state.biteHapticStrength * 1.4
      : 0;

    // 5. Windshield wipers & dynamic raindrop sweep during rain or snow
    if (weatherId === 'rain' || weatherId === 'snow') {
      const speed = weatherId === 'rain' ? 4.4 : 2.1;
      this.wiperPhase += dt * speed;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.05;
      this.wiperLeftPivot.rotation.z = sweep;
      this.wiperRightPivot.rotation.z = sweep;
      this.windshieldWeatherUniforms.uWsRainAmount.value =
        weatherId === 'rain' ? 0.92 : 0.44;
      this.windshieldWeatherUniforms.uWsRainTime.value +=
        dt * (1.0 + Math.abs(state.speedKmh) * 0.015);
      this.windshieldWeatherUniforms.uWsWiperSweep.value = sweep;
    } else {
      this.wiperLeftPivot.rotation.z = THREE.MathUtils.damp(
        this.wiperLeftPivot.rotation.z,
        0,
        8,
        dt
      );
      this.wiperRightPivot.rotation.z = THREE.MathUtils.damp(
        this.wiperRightPivot.rotation.z,
        0,
        8,
        dt
      );
      this.windshieldWeatherUniforms.uWsRainAmount.value = 0;
    }

    // 6. Headlights intensity by background biome + weather
    const fallbackIntensity =
      weatherId === 'fog'
        ? 4.2
        : weatherId === 'rain' || weatherId === 'snow'
          ? 2.4
          : 0.4;
    const beamIntensity = headlightIntensity ?? fallbackIntensity;
    const beamsVisible = beamIntensity > 0.05;
    this.headlightBeamLeft.visible = beamsVisible;
    this.headlightBeamRight.visible = beamsVisible;
    this.headlightBeamLeft.intensity = beamIntensity;
    this.headlightBeamRight.intensity = beamIntensity;

    // 6. Spatial VR card live update (only visible inside active WebXR session)
    const isXrPresenting = Boolean(xb.core?.renderer?.xr?.isPresenting);
    this.vrCard.visible = isXrPresenting;
    if (isXrPresenting) {
      if (tutorialStep && scenarioId === 'tutorial') {
        this.vrStatusText.text = `STEP ${tutorialStep.stepNumber}/5 · ${tutorialStep.title}`;
        this.vrInstructionText.text = tutorialStep.instruction;
      } else if (scenarioId === 'race') {
        this.vrStatusText.text = `RACE · ${GEAR_LABELS[state.gear]} · ${Math.round(state.speedKmh)} KM/H`;
        this.vrInstructionText.text = `RPM ${Math.round(state.rpm)} · Elevation ${(Math.tan(state.roadGradeRad) * 100).toFixed(1)}%`;
      } else {
        this.vrStatusText.text = `${GEAR_LABELS[state.gear]} GEAR · ${Math.round(state.speedKmh)} KM/H`;
        this.vrInstructionText.text = `RPM ${Math.round(state.rpm)} · Grade ${(Math.tan(state.roadGradeRad) * 100).toFixed(1)}%`;
      }
      const clutchReady = inputs.clutchDepressed >= 0.65;
      if (clutchReady) {
        this.vrShiftText.text = `Clutch Ready! Pick Gear (1–${getMaxForwardGear(car.id)} / Gear + / -)`;
        this.vrShiftText.style.color = '#38bdf8';
      } else if (state.shiftSuggestion !== 'ok') {
        this.vrShiftText.text = `Shift ${state.shiftSuggestion === 'up' ? 'Up' : 'Down'} -> Hold Clutch, then ${GEAR_LABELS[state.recommendedGear]}`;
        this.vrShiftText.style.color = '#fbbf24';
      } else {
        this.vrShiftText.text = '1. Hold Clutch -> 2. Pick Gear -> 3. Release';
        this.vrShiftText.style.color = '#34d399';
      }
    }

    // 7. Redraw recessed curved P-OLED cluster, PHUD, infotainment screen, co-pilot OLED & chronometer
    //    using independent per-screen dirty keys so steering wiggle or unrelated state never triggers full redraws.
    const now = performance.now();
    if (now - this.lastDashDrawMs >= this.dashRedrawIntervalMs) {
      this.lastDashDrawMs = now;
      const staggerSecondary = this.dashRedrawIntervalMs >= 50;
      const speedRound = Math.round(state.speedKmh);
      const rpmBucket = Math.round(state.rpm / 25);
      const clutchBucket = Math.round(inputs.clutchDepressed * 20);
      const sigBlinkBit = inputs.turnSignal !== 'none' && turnBlinkOn ? 1 : 0;
      const gradeBucket = Math.round(Math.tan(state.roadGradeRad) * 1000);
      const boostBucket = Math.round(state.boostBar * 10);
      const socBucket = Math.round(state.batterySocPct);
      const odoBucket = Math.round(state.distanceM / 100);
      const grindBit = state.lastShiftQuality === 'grind' ? 1 : 0;
      const engBit = state.engineRunning ? 1 : 0;
      const stallBit = state.stalled ? 1 : 0;
      const isHorology =
        this.activeSpec.clusterTheme === 'horology' ||
        (this.activeSpec.horologyDetailLevel === 'tourbillon' &&
          this.activeSpec.clusterTheme === 'hyper');
      const horologyTick = isHorology && engBit ? Math.floor(this.signalBlinkTime * 6) : 0;

      const clusterKey = `${car.id}|${state.gear}|${speedRound}|${rpmBucket}|${Math.round(Math.abs(state.wheelTorqueNm) / 30)}|${inputs.handbrake ? 1 : 0}|${engBit}|${stallBit}|${state.absActive ? 1 : 0}|${state.tcsEnabled ? 1 : 0}|${state.tcsIntervening ? 1 : 0}|${state.tractionSlip ? 1 : 0}|${state.revMatchBlipActive ? 1 : 0}|${state.brakeTempC > 650 ? 'H' : Math.round(state.brakeTempC / 25)}|${state.isLugging ? 1 : 0}|${state.driveMode}|${grindBit}|${state.shiftSuggestion}|${state.recommendedGear}|${inputs.turnSignal}|${sigBlinkBit}|${clutchBucket}|${boostBucket}|${socBucket}|${Math.round(state.hybridPowerKw / 5)}|${state.activeAeroMode}|${Math.round(state.downforceKg / 10)}|${odoBucket}|${gradeBucket}|${state.fuelRateL100Km.toFixed(1)}|${horologyTick}`;
      if (clusterKey !== this.lastClusterDrawKey) {
        this.lastClusterDrawKey = clusterKey;
        this.drawInstrumentCluster(state, inputs, car);
      }

      const phudKey = `${car.id}|${state.gear}|${speedRound}|${rpmBucket}|${clutchBucket}|${state.inBiteZone ? 1 : 0}|${inputs.turnSignal}|${sigBlinkBit}|${engBit}|${stallBit}|${grindBit}|${state.shiftSuggestion}|${state.recommendedGear}|${gradeBucket}|${this.phudAccentHexStr}|${this.gearGrindTimer > 0 ? 1 : 0}|${this.pendingGrindVisual ? 1 : 0}`;
      if (phudKey !== this.lastPhudDrawKey) {
        this.lastPhudDrawKey = phudKey;
        this.drawPanoramicHud(state, inputs, car);
      }

      const infoKey = `${car.id}|${state.driveMode}|${weatherId}|${odoBucket}|${clutchBucket}|${state.inBiteZone ? 1 : 0}|${Math.round(inputs.throttle * 20)}|${Math.round(inputs.brake * 20)}|${state.brakeTempC > 650 ? 1 : 0}|${boostBucket}|${socBucket}|${state.activeAeroMode}|${state.tcsEnabled ? 1 : 0}|${state.autoRevMatchEnabled ? 1 : 0}`;
      if (infoKey !== this.lastInfoDrawKey) {
        this.lastInfoDrawKey = infoKey;
        this.drawInfotainmentScreen(state, inputs, weatherId, car);
      }

      if (this.activeSpec.hasPassengerDisplay) {
        const passengerKey = `${car.id}|${state.gear}|${speedRound}|${state.driveMode}|${Math.round(inputs.throttle * 20)}|${Math.round(state.rpm / 40)}`;
        if (passengerKey !== this.lastPassengerDrawKey) {
          this.lastPassengerDrawKey = passengerKey;
          this.drawPassengerDisplay(state, inputs, car);
        }
      }

      const chronoTourbillon = this.activeSpec.horologyDetailLevel === 'tourbillon';
      const chronoMinGapMs = chronoTourbillon
        ? staggerSecondary
          ? 160
          : 100
        : staggerSecondary
          ? 500
          : 250;
      const chronoKey = `${car.id}|${this.activeSpec.horologyDetailLevel}|${this.activeSpec.dialAccentHex}|${engBit}|${chronoTourbillon ? Math.floor(this.signalBlinkTime * 8) : Math.floor(this.signalBlinkTime * 2)}`;
      if (
        chronoKey !== this.lastChronoDrawKey &&
        now - this.lastChronoDrawMs >= chronoMinGapMs
      ) {
        this.lastChronoDrawMs = now;
        this.lastChronoDrawKey = chronoKey;
        this.drawChronometer(state);
      }
    }
  }

  private drawHorologyGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    teeth: number,
    angle: number,
    metalFill: string,
    bridgeStroke: string,
    jewelColor = '#dc2626'
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Outer gear teeth ring with skeletonized even-odd inner cutout
    ctx.fillStyle = metalFill;
    ctx.beginPath();
    const innerR = radius * 0.82;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
      ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.moveTo(radius * 0.65, 0);
    ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.strokeStyle = bridgeStroke;
    ctx.lineWidth = Math.max(2, radius * 0.11);
    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * radius * 0.68, Math.sin(sa) * radius * 0.68);
      ctx.stroke();
    }

    // Center hub + synthetic ruby jewel bearing
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = metalFill;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, radius * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = jewelColor;
    ctx.fill();

    ctx.restore();
  }

  private drawInstrumentCluster(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const ctx = this.dashCtx;
    const W = 1024;
    const H = 360;
    const spec = this.activeSpec;
    const theme = spec.clusterTheme;
    const isVermilion = theme === 'vermilion';
    const isLuxury = theme === 'luxury';
    const isHorology = theme === 'horology';
    const isTourbillon = theme === 'tourbillon';
    const isFiveRing = theme === 'five_ring';
    const isHyper = theme === 'hyper';

    ctx.save();
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);

    ctx.fillStyle = isTourbillon ? '#050914' : isHorology ? '#080b12' : '#060910';
    ctx.fillRect(0, 0, W, H);

    // Subtle upper anti-reflective curved display sheen
    const displaySheen = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    displaySheen.addColorStop(0, 'rgba(148, 197, 255, 0.07)');
    displaySheen.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = displaySheen;
    ctx.fillRect(0, 0, W, H * 0.42);

    // Subtle perimeter bezel frame
    ctx.strokeStyle = isTourbillon
      ? '#475569'
      : isHorology
        ? '#3e4858'
        : isLuxury
          ? '#475569'
          : '#253042';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    const maxRpm = car.maxRpm;
    const rpmClamped = Math.min(maxRpm, Math.max(0, state.rpm));
    const rpmRatio = rpmClamped / Math.max(1000, maxRpm);
    const torqueRatio = Math.min(
      1,
      Math.max(0, Math.abs(state.wheelTorqueNm) / Math.max(400, car.peakTorqueNm * 3.5))
    );
    const blinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);

    const tech = getVehicleTechProfile(car.id);
    const modePreset = DRIVE_MODE_PRESETS[state.driveMode];

    const drawTellTales = (centerX: number, y: number) => {
      const tcsActive = !state.tcsEnabled || state.tcsIntervening || state.tractionSlip;
      const revOrBrakeActive = state.revMatchBlipActive || state.brakeTempC > 650 || state.isLugging;
      const lamps: Array<{label: string; active: boolean; color: string}> = [
        {label: 'STALL', active: state.stalled, color: '#ef4444'},
        {label: 'PARK', active: inputs.handbrake, color: '#f59e0b'},
        {label: 'ABS', active: state.absActive, color: '#fbbf24'},
        {
          label: !state.tcsEnabled ? 'TCS OFF' : 'TCS',
          active: tcsActive,
          color: !state.tcsEnabled ? '#94a3b8' : '#f97316',
        },
        {
          label: state.revMatchBlipActive
            ? 'REV▲'
            : state.brakeTempC > 650
              ? 'BRK°C'
              : 'TEMP',
          active: revOrBrakeActive,
          color: state.revMatchBlipActive
            ? '#38bdf8'
            : state.brakeTempC > 650
              ? '#ef4444'
              : '#f59e0b',
        },
      ];
      let lx = centerX - 196;
      for (const lamp of lamps) {
        ctx.fillStyle = lamp.active ? lamp.color : '#162033';
        ctx.beginPath();
        ctx.roundRect(lx, y - 6, 74, 28, 7);
        ctx.fill();
        ctx.strokeStyle = lamp.active ? '#ffffff' : '#334155';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = lamp.active ? '#070a10' : '#cbd5e1';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(lamp.label, lx + 37, y + 8);
        lx += 79;
      }
    };

    const drawTurnSignals = (centerX: number, y: number, spread = 124) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle =
        inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : '#334155';
      ctx.fillText('◀', centerX - spread, y);
      ctx.fillStyle =
        inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : '#334155';
      ctx.fillText('▶', centerX + spread, y);
    };

    if (isFiveRing) {
      // --- HALDEN SIGNATURE 5-RING CHRONO COCKPIT: Dominant Centered Tachometer ---
      const cx = 512;
      const cy = 176;
      const r = 148;
      const startAngle = Math.PI * 0.78;
      const endAngle = Math.PI * 2.22;
      const sweep = endAngle - startAngle;

      // Outer subtle ghost flank chrono rings
      for (const ox of [102, 922]) {
        ctx.beginPath();
        ctx.arc(ox, 194, 78, 0, Math.PI * 2);
        ctx.fillStyle = '#090e18';
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Left Chrono Ring: Speedometer & Bite Readiness
      const lcx = 224;
      const lcy = 186;
      const lr = 112;
      ctx.beginPath();
      ctx.arc(lcx, lcy, lr + 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1019';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      const speedRatio = Math.min(1, state.speedKmh / Math.max(240, car.topSpeedKmh));
      ctx.beginPath();
      ctx.arc(lcx, lcy, lr - 10, Math.PI * 0.8, Math.PI * 2.2);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lcx, lcy, lr - 10, Math.PI * 0.8, Math.PI * 0.8 + speedRatio * Math.PI * 1.4);
      ctx.strokeStyle = spec.dialAccentHex;
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('SPEED KM/H', lcx, lcy - 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 62px monospace';
      ctx.fillText(String(Math.round(state.speedKmh)), lcx, lcy + 2);
      ctx.fillStyle = state.inBiteZone ? '#34d399' : '#cbd5e1';
      ctx.font = 'bold 19px monospace';
      ctx.fillText(
        state.inBiteZone ? 'BITE ZONE' : `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
        lcx,
        lcy + 48
      );

      // Center Hero Tachometer
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#0c111a';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, startAngle, endAngle);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 14;
      ctx.stroke();

      const redStart = startAngle + (car.redlineRpm / maxRpm) * sweep;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, redStart, endAngle);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 12;
      ctx.stroke();

      const maxK = Math.ceil(maxRpm / 1000);
      const redK = Math.floor(car.redlineRpm / 1000);
      for (let k = 0; k <= maxK; k++) {
        const a = startAngle + ((k * 1000) / maxRpm) * sweep;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
        ctx.lineTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2));
        ctx.strokeStyle = k >= redK ? '#ef4444' : '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = k >= redK ? '#fca5a5' : '#f1f5f9';
        ctx.font = 'bold 21px monospace';
        ctx.fillText(String(k), cx + Math.cos(a) * (r - 40), cy + Math.sin(a) * (r - 40));
      }

      const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
      const nxEnd = cx + Math.cos(needleAngle) * (r - 16);
      const nyEnd = cy + Math.sin(needleAngle) * (r - 16);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nxEnd, nyEnd);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nxEnd, nyEnd);
      ctx.strokeStyle = state.rpm > car.redlineRpm - 300 ? '#ef4444' : spec.dialAccentHex;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Digital Gear Window inside lower center tach
      ctx.fillStyle = '#070b12';
      ctx.strokeStyle = state.lastShiftQuality === 'grind' ? '#ef4444' : spec.dialAccentHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx - 46, cy + 28, 92, 60, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.gear === -1 ? '#f59e0b' : spec.dialAccentHex;
      ctx.font = 'bold 46px monospace';
      ctx.fillText(GEAR_LABELS[state.gear], cx - (state.shiftSuggestion === 'ok' ? 0 : 12), cy + 58);
      if (state.shiftSuggestion !== 'ok') {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 19px monospace';
        ctx.fillText(
          `${state.shiftSuggestion === 'up' ? '▲' : '▼'}${GEAR_LABELS[state.recommendedGear]}`,
          cx + 26,
          cy + 58
        );
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      drawTurnSignals(cx, 28, 174);
      drawTellTales(cx, 322);

      // Right Chrono Ring: Torque / Oil / Fuel / Grade
      const rcx = 800;
      const rcy = 186;
      const rr = 112;
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr + 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1019';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 10, Math.PI * 0.8, Math.PI * 0.8 + torqueRatio * Math.PI * 1.4);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle =
        state.driveMode === 'track'
          ? '#f59e0b'
          : state.driveMode === 'comfort'
            ? '#34d399'
            : '#38bdf8';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`${modePreset.shortLabel} · ${tech.layout}`, rcx, rcy - 52);

      const chronoPrimary =
        tech.maxBoostBar > 0
          ? `+${state.boostBar.toFixed(1)} BAR`
          : tech.hybridPeakKw > 0
            ? `SOC ${Math.round(state.batterySocPct)}%`
            : `OIL ${state.engineRunning ? '94°C' : '24°C'}`;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(chronoPrimary, rcx, rcy - 18);

      const chronoSecondary =
        state.activeAeroMode === 'AIRBRAKE'
          ? 'AIRBRAKE'
          : state.activeAeroMode === 'DRS'
            ? 'DRS OPEN'
            : state.activeAeroMode === 'GROUND_FAN'
              ? `FAN ${Math.round(state.downforceKg)}kg`
              : `${state.fuelRateL100Km.toFixed(1)} L`;
      ctx.fillStyle =
        state.activeAeroMode === 'AIRBRAKE'
          ? '#ef4444'
          : state.activeAeroMode === 'DRS'
            ? '#38bdf8'
            : '#34d399';
      ctx.font = 'bold 21px monospace';
      ctx.fillText(chronoSecondary, rcx, rcy + 16);

      ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#cbd5e1';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`BRK ${Math.round(state.brakeTempC)}°C`, rcx, rcy + 48);

      ctx.restore();
      this.dashTexture.needsUpdate = true;
      return;
    }

    if (isTourbillon) {
      // --- BELLERIVE SOUVERAIN SWISS SAPPHIRE-TITANIUM SKELETONIZED WATCHMAKER CLUSTER ---
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, 10, W - 20, H - 20);

      // Brushed titanium horizontal center bridge joining the three watch bezels
      const bridgeGrad = ctx.createLinearGradient(0, 118, 0, 254);
      bridgeGrad.addColorStop(0, '#1e293b');
      bridgeGrad.addColorStop(0.5, '#0f172a');
      bridgeGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = bridgeGrad;
      ctx.beginPath();
      ctx.roundRect(74, 128, W - 148, 116, 20);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();

      const lcx = 210;
      const lcy = 186;
      const lr = 136;
      const startAngle = Math.PI * 0.78;
      const endAngle = Math.PI * 2.22;
      const sweep = endAngle - startAngle;

      // Left Watchmaker Tachometer Bezel (sapphire + titanium skeleton gears)
      ctx.beginPath();
      ctx.arc(lcx, lcy, lr + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#070c18';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.stroke();

      const rotA = this.signalBlinkTime * (0.4 + rpmRatio * 2.5);
      this.drawHorologyGear(ctx, lcx - 32, lcy - 16, 48, 14, rotA, 'rgba(96, 165, 250, 0.38)', '#64748b', '#38bdf8');
      this.drawHorologyGear(ctx, lcx + 36, lcy + 18, 40, 12, -rotA * 1.2, 'rgba(148, 163, 184, 0.35)', '#475569', '#f59e0b');

      ctx.beginPath();
      ctx.arc(lcx, lcy, lr - 8, startAngle, endAngle);
      ctx.strokeStyle = '#17253d';
      ctx.lineWidth = 10;
      ctx.stroke();

      const redStart = startAngle + (car.redlineRpm / maxRpm) * sweep;
      ctx.beginPath();
      ctx.arc(lcx, lcy, lr - 8, redStart, endAngle);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 10;
      ctx.stroke();

      const maxK = Math.ceil(maxRpm / 1000);
      const redK = Math.floor(car.redlineRpm / 1000);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k <= maxK; k++) {
        const a = startAngle + ((k * 1000) / maxRpm) * sweep;
        ctx.beginPath();
        ctx.moveTo(lcx + Math.cos(a) * (lr - 22), lcy + Math.sin(a) * (lr - 22));
        ctx.lineTo(lcx + Math.cos(a) * (lr + 2), lcy + Math.sin(a) * (lr + 2));
        ctx.strokeStyle = k >= redK ? '#ef4444' : '#93c5fd';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = k >= redK ? '#fca5a5' : '#f1f5f9';
        ctx.font = 'bold 20px Georgia, serif';
        ctx.fillText(String(k), lcx + Math.cos(a) * (lr - 38), lcy + Math.sin(a) * (lr - 38));
      }

      const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
      ctx.beginPath();
      ctx.moveTo(lcx - Math.cos(needleAngle) * 24, lcy - Math.sin(needleAngle) * 24);
      ctx.lineTo(lcx + Math.cos(needleAngle) * (lr - 16), lcy + Math.sin(needleAngle) * (lr - 16));
      ctx.strokeStyle = state.rpm > car.redlineRpm - 300 ? '#ef4444' : '#60a5fa';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lcx, lcy, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('RPM x1000', lcx, lcy + 48);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(String(Math.round(state.rpm)), lcx, lcy + 78);

      // Center Horology Bridge: Speed, Gear & Tell-Tales
      const midX = 512;
      drawTurnSignals(midX, 42, 124);
      ctx.fillStyle = '#bfdbfe';
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText(car.shortName.toUpperCase(), midX, 34);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 78px Georgia, serif';
      ctx.fillText(String(Math.round(state.speedKmh)), midX, 118);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('KM/H', midX, 164);

      ctx.fillStyle = '#070c18';
      ctx.strokeStyle = state.lastShiftQuality === 'grind' ? '#ef4444' : '#60a5fa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(midX - 54, 188, 108, 76, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.gear === -1 ? '#f59e0b' : '#60a5fa';
      ctx.font = 'bold 50px monospace';
      ctx.fillText(
        GEAR_LABELS[state.gear],
        midX - (state.shiftSuggestion === 'ok' ? 0 : 12),
        228
      );
      if (state.shiftSuggestion !== 'ok') {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 21px monospace';
        ctx.fillText(
          `${state.shiftSuggestion === 'up' ? '▲' : '▼'}${GEAR_LABELS[state.recommendedGear]}`,
          midX + 30,
          228
        );
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 19px monospace';
      ctx.fillText(`ODO ${(state.distanceM / 1000).toFixed(1)} KM · ${gradePct}%`, midX, 294);
      drawTellTales(midX, 320);

      // Right Watchmaker Escape Cage & Power/Aero Sub-dial
      const rcx = 814;
      const rcy = 186;
      const rr = 136;
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#070c18';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.stroke();

      const cageRot = this.signalBlinkTime * (1.5 + rpmRatio * 3.2);
      this.drawHorologyGear(ctx, rcx, rcy - 18, 58, 16, cageRot, 'rgba(96, 165, 250, 0.34)', '#94a3b8', '#38bdf8');
      this.drawHorologyGear(ctx, rcx, rcy - 18, 32, 10, -cageRot * 1.9, 'rgba(226, 232, 240, 0.45)', '#64748b', '#ef4444');

      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 10, Math.PI * 0.8, Math.PI * 2.2);
      ctx.strokeStyle = '#17253d';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 10, Math.PI * 0.8, Math.PI * 0.8 + torqueRatio * Math.PI * 1.4);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#bfdbfe';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`${modePreset.shortLabel} · ${tech.layout}`, rcx, rcy - 70);
      const hpOut = Math.round(car.powerHp * Math.max(0.08, torqueRatio));
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText(`${hpOut} HP`, rcx, rcy - 22);
      ctx.fillStyle = state.activeAeroMode === 'AIRBRAKE' ? '#f87171' : '#7dd3fc';
      ctx.font = 'bold 19px monospace';
      ctx.fillText(
        tech.maxBoostBar > 0
          ? `+${state.boostBar.toFixed(1)}B · ${state.activeAeroMode}`
          : `${state.activeAeroMode}`,
        rcx,
        rcy + 24
      );
      ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#6ee7b7';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`BRK ${Math.round(state.brakeTempC)}°C`, rcx, rcy + 58);

      ctx.restore();
      this.dashTexture.needsUpdate = true;
      return;
    }

    // --- STANDARD / HOROLOGY / HYPER / VERMILION / LUXURY 3-ZONE LAYOUT ---
    const cx = 195;
    const cy = 186;
    const r = 136;
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    const sweep = endAngle - startAngle;

    if (isHyper) {
      // Fighter-Jet Angular Framing for Valcaro / Morven / Nordmark / Caldera
      ctx.strokeStyle = spec.dialAccentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 30);
      ctx.lineTo(18, 54);
      ctx.lineTo(18, 306);
      ctx.lineTo(42, 330);
      ctx.moveTo(W - 42, 30);
      ctx.lineTo(W - 18, 54);
      ctx.lineTo(W - 18, 306);
      ctx.lineTo(W - 42, 330);
      ctx.stroke();
    }

    // --- LEFT DIAL ---
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = isVermilion
      ? '#ca8a04'
      : isHorology
        ? '#0d121d'
        : isLuxury
          ? '#0b111d'
          : '#0b0f17';
    ctx.fill();
    ctx.strokeStyle = isHorology
      ? '#b89a67'
      : isLuxury
        ? '#cbd5e1'
        : isHyper
          ? spec.dialAccentHex
          : '#334155';
    ctx.lineWidth = isHorology ? 5 : 4;
    ctx.stroke();

    if (isHorology) {
      // Skeletonized Haute Horology mechanical gear wheels rotating inside dial face!
      const gearRot = this.signalBlinkTime * (0.35 + rpmRatio * 2.2);
      this.drawHorologyGear(ctx, cx - 34, cy - 18, 50, 14, gearRot, 'rgba(180, 142, 86, 0.42)', '#64748b');
      this.drawHorologyGear(ctx, cx + 38, cy + 20, 42, 12, -gearRot * 1.16, 'rgba(148, 163, 184, 0.36)', '#475569');
      // Guilloche inner chapter ring
      ctx.beginPath();
      ctx.arc(cx, cy, r - 28, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(212, 163, 115, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (isHyper) {
      // Fighter-Jet Segmented RPM Power Arc
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        const frac = i / segs;
        const a0 = startAngle + frac * sweep;
        const a1 = a0 + (sweep / segs) * 0.72;
        const lit = frac <= rpmRatio;
        const color =
          frac >= car.redlineRpm / maxRpm
            ? lit
              ? '#ef4444'
              : '#3b151a'
            : frac > 0.72
              ? lit
                ? '#f59e0b'
                : '#292214'
              : lit
                ? spec.dialAccentHex
                : '#162032';
        ctx.beginPath();
        ctx.arc(cx, cy, r - 8, a0, a1);
        ctx.strokeStyle = color;
        ctx.lineWidth = 15;
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, startAngle, endAngle);
      ctx.strokeStyle = isVermilion ? 'rgba(15,23,42,0.28)' : '#1e293b';
      ctx.lineWidth = isLuxury ? 8 : 14;
      ctx.stroke();

      if (!isLuxury) {
        const ecoStart = startAngle + (car.optimalRpmLow / maxRpm) * sweep;
        const ecoEnd = startAngle + (car.optimalRpmHigh / maxRpm) * sweep;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 6, ecoStart, ecoEnd);
        ctx.strokeStyle = isVermilion ? '#15803d' : '#10b981';
        ctx.lineWidth = 8;
        ctx.stroke();
      }

      const redStart = startAngle + (car.redlineRpm / maxRpm) * sweep;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, redStart, endAngle);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = isLuxury ? 7 : 12;
      ctx.stroke();
    }

    const maxK = Math.ceil(maxRpm / 1000);
    const redK = Math.floor(car.redlineRpm / 1000);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= maxK; k++) {
      const a = startAngle + ((k * 1000) / maxRpm) * sweep;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
      ctx.lineTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2));
      ctx.strokeStyle =
        k >= redK
          ? '#ef4444'
          : isVermilion
            ? '#0f172a'
            : isHorology
              ? '#d4a373'
              : '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = isVermilion ? '#090d14' : isHorology ? '#f8fafc' : '#e2e8f0';
      ctx.font = isHorology ? 'bold 20px Georgia, serif' : 'bold 20px monospace';
      ctx.fillText(String(k), cx + Math.cos(a) * (r - 38), cy + Math.sin(a) * (r - 38));
    }

    // Watch / Tachometer Needle (with glowing optical halo + machined counterweight tail)
    const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
    const needleColor = isVermilion
      ? '#dc2626'
      : state.rpm > car.redlineRpm - 300
        ? '#ef4444'
        : isHorology
          ? '#f8fafc'
          : spec.dialAccentHex;
    const nStartX = isHorology || isLuxury ? cx - Math.cos(needleAngle) * 24 : cx;
    const nStartY = isHorology || isLuxury ? cy - Math.sin(needleAngle) * 24 : cy;
    const nEndX = cx + Math.cos(needleAngle) * (r - 16);
    const nEndY = cy + Math.sin(needleAngle) * (r - 16);

    ctx.beginPath();
    ctx.moveTo(nStartX, nStartY);
    ctx.lineTo(nEndX, nEndY);
    ctx.strokeStyle = isVermilion ? 'rgba(220,38,38,0.22)' : 'rgba(255,255,255,0.20)';
    ctx.lineWidth = isHorology ? 9 : 11;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(nStartX, nStartY);
    ctx.lineTo(nEndX, nEndY);
    ctx.strokeStyle = needleColor;
    ctx.lineWidth = isHorology ? 4 : 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = isHorology ? '#d4a373' : '#cbd5e1';
    ctx.fill();

    ctx.fillStyle = isVermilion ? '#0f172a' : '#cbd5e1';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('RPM x1000', cx, cy + 48);
    ctx.fillStyle = isVermilion ? '#090d14' : '#f8fafc';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(state.rpm)}`, cx, cy + 78);

    // --- CENTER DISPLAY ---
    const midX = 512;
    drawTurnSignals(midX, 42, 118);

    ctx.fillStyle = isHorology ? '#e6c39c' : '#cbd5e1';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(car.shortName.toUpperCase(), midX, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = isHorology ? 'bold 80px Georgia, serif' : 'bold 84px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), midX, 118);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('KM/H', midX, 168);

    // Active Gear Window
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle =
      state.lastShiftQuality === 'grind'
        ? '#ef4444'
        : isHorology
          ? '#d4a373'
          : spec.dialAccentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(midX - 54, 190, 108, 76, isHyper ? 2 : 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.gear === -1 ? '#f59e0b' : spec.dialAccentHex;
    ctx.font = 'bold 52px monospace';
    ctx.fillText(
      GEAR_LABELS[state.gear],
      midX - (state.shiftSuggestion === 'ok' ? 0 : 12),
      230
    );

    if (state.shiftSuggestion !== 'ok') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        midX + 32,
        230
      );
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(
      `ODO ${(state.distanceM / 1000).toFixed(1)} KM · ${gradePct}%`,
      midX,
      294
    );

    drawTellTales(midX, 320);

    // --- RIGHT DIAL ---
    const rcx = 829;
    const rcy = 186;
    const rr = 136;

    ctx.beginPath();
    ctx.arc(rcx, rcy, rr + 10, 0, Math.PI * 2);
    ctx.fillStyle = isHorology ? '#0d121d' : isLuxury ? '#0b111d' : '#0b0f17';
    ctx.fill();
    ctx.strokeStyle = isHorology
      ? '#b89a67'
      : isLuxury
        ? '#cbd5e1'
        : isHyper
          ? spec.dialAccentHex
          : '#334155';
    ctx.lineWidth = isHorology ? 5 : 4;
    ctx.stroke();

    if (isHorology) {
      // Tourbillon Skeleton Cage in Right Sub-dial
      const cageRot = this.signalBlinkTime * (1.2 + rpmRatio * 3.0);
      this.drawHorologyGear(ctx, rcx, rcy - 18, 56, 16, cageRot, 'rgba(212, 163, 115, 0.36)', '#94a3b8');
      this.drawHorologyGear(ctx, rcx, rcy - 18, 32, 10, -cageRot * 1.8, 'rgba(226, 232, 240, 0.45)', '#64748b', '#38bdf8');
    } else if (spec.horologyDetailLevel === 'tourbillon' && isHyper) {
      // Bespoke Hypercar Skeletonized Horology Escapement inside Right Sub-dial
      const cageRot = this.signalBlinkTime * (0.9 + rpmRatio * 2.4);
      this.drawHorologyGear(ctx, rcx, rcy - 18, 48, 14, cageRot, 'rgba(212, 163, 115, 0.24)', '#64748b', spec.dialAccentHex);
    } else if (isLuxury) {
      // Coachbuilt Luxury "POWER RESERVE %" Gauge with physical watch needle
      const reservePct = Math.round((1 - torqueRatio * 0.72) * 100);
      const prStart = Math.PI * 0.82;
      const prEnd = Math.PI * 2.18;
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 14, prStart, prEnd);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 14, prStart, prStart + (reservePct / 100) * (prEnd - prStart));
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 6;
      ctx.stroke();

      const prAngle = prStart + (reservePct / 100) * (prEnd - prStart);
      ctx.beginPath();
      ctx.moveTo(rcx, rcy);
      ctx.lineTo(rcx + Math.cos(prAngle) * (rr - 24), rcy + Math.sin(prAngle) * (rr - 24));
      ctx.strokeStyle = spec.dialAccentHex;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rcx, rcy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
    }

    if (!isLuxury) {
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr - 10, Math.PI * 0.8, Math.PI * 2.2);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(
        rcx,
        rcy,
        rr - 10,
        Math.PI * 0.8,
        Math.PI * 0.8 + torqueRatio * Math.PI * 1.4
      );
      ctx.strokeStyle = isHorology ? '#d4a373' : spec.dialAccentHex;
      ctx.lineWidth = 14;
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle =
      state.driveMode === 'track'
        ? '#f59e0b'
        : state.driveMode === 'comfort'
          ? '#34d399'
          : '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(
      `${modePreset.shortLabel} · ${tech.layout}${tech.rearWheelSteerDeg > 0 ? ' · RWS' : ''}`,
      rcx,
      rcy - 72
    );

    const rightDialHero =
      tech.maxBoostBar > 0
        ? `+${state.boostBar.toFixed(1)}b`
        : tech.hybridPeakKw > 0
          ? `${Math.round(state.batterySocPct)}%`
          : `${Math.round((1 - torqueRatio * 0.65) * 100)}%`;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(rightDialHero, rcx, rcy - 24);

    ctx.textAlign = 'left';
    ctx.font = 'bold 19px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(tech.hybridPeakKw > 0 ? 'MGU' : 'AERO', rcx - 88, rcy + 24);
    ctx.fillStyle =
      tech.hybridPeakKw > 0
        ? state.hybridPowerKw < -2
          ? '#34d399'
          : '#38bdf8'
        : state.activeAeroMode === 'AIRBRAKE'
          ? '#ef4444'
          : '#f8fafc';
    ctx.fillText(
      tech.hybridPeakKw > 0
        ? state.hybridPowerKw < -2
          ? `RGN ${Math.round(Math.abs(state.hybridPowerKw))}kW`
          : `+${Math.round(state.hybridPowerKw)}kW`
        : state.activeAeroMode === 'GROUND_FAN'
          ? `FAN ${Math.round(state.downforceKg)}`
          : state.activeAeroMode,
      rcx - 24,
      rcy + 24
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('BRK', rcx - 88, rcy + 54);
    ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#6ee7b7';
    ctx.fillText(`${Math.round(state.brakeTempC)}°C`, rcx - 24, rcy + 54);

    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('FUEL', rcx - 88, rcy + 84);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(`${state.fuelRateL100Km.toFixed(1)} L`, rcx - 24, rcy + 84);

    ctx.restore();
    this.dashTexture.needsUpdate = true;
  }

  private drawPanoramicHud(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const ctx = this.phudCtx;
    const W = 1024;
    const H = 148;
    const spec = this.activeSpec;
    const accent = this.phudAccentHexStr || spec.dialAccentHex;
    const blinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;

    ctx.save();
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle glass-projection top & bottom horizon hairlines
    ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.fillRect(24, 5, W - 48, 2.5);
    ctx.fillRect(24, H - 7, W - 48, 2.5);

    // Left Zone: Turn signal + Drive Mode / Clutch Bite Readiness
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillText('◀', 28, 72);

    const tech = getVehicleTechProfile(car.id);
    const modeLabel = DRIVE_MODE_PRESETS[state.driveMode].shortLabel;
    const modeColor =
      state.driveMode === 'track'
        ? '#fbbf24'
        : state.driveMode === 'comfort'
          ? '#34d399'
          : accent;
    ctx.fillStyle = 'rgba(7, 12, 24, 0.92)';
    ctx.strokeStyle = modeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(72, 16, 126, 38, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = modeColor;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(modeLabel, 84, 36);

    // Compact live Powertrain / Aero status badge beside drive mode
    const phudTechText =
      state.activeAeroMode === 'AIRBRAKE'
        ? 'AIRBRK'
        : state.activeAeroMode === 'DRS'
          ? 'DRS'
          : tech.maxBoostBar > 0
            ? `+${state.boostBar.toFixed(1)}B`
            : tech.hybridPeakKw > 0
              ? state.hybridPowerKw < -2
                ? 'REGEN'
                : `SOC ${Math.round(state.batterySocPct)}%`
              : state.activeAeroMode === 'GROUND_FAN'
                ? 'FAN'
                : tech.layout;
    ctx.fillStyle = 'rgba(10, 16, 30, 0.92)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(206, 16, 122, 38, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle =
      state.activeAeroMode === 'AIRBRAKE'
        ? '#f87171'
        : state.activeAeroMode === 'DRS'
          ? '#38bdf8'
          : '#f8fafc';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(phudTechText, 218, 36);

    // Clutch bite-point arc bar
    const biteRatio = Math.max(0, Math.min(1, state.biteHapticStrength));
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(72, 66, 232, 16);
    ctx.fillStyle = state.inBiteZone ? '#10b981' : '#38bdf8';
    ctx.fillRect(72, 66, Math.max(0.04, biteRatio) * 232, 16);
    ctx.fillStyle = state.inBiteZone ? '#6ee7b7' : '#f1f5f9';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      state.inBiteZone ? 'BITE ACTIVE' : `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
      72,
      106
    );

    // Center Zone: Primary Speed + Gear Box + Shift Prompt + Panoramic RPM Ribbon
    const cx = W * 0.5;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 68px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), cx - 22, 52);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('KM/H', cx - 14, 64);

    // Active Gear pill
    ctx.fillStyle = state.gear === -1 ? 'rgba(245, 158, 11, 0.28)' : 'rgba(9, 15, 28, 0.94)';
    ctx.strokeStyle = state.lastShiftQuality === 'grind' ? '#ef4444' : accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(cx + 56, 15, 76, 66, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.gear === -1 ? '#fbbf24' : '#f8fafc';
    ctx.font = 'bold 48px monospace';
    ctx.fillText(GEAR_LABELS[state.gear], cx + 94, 49);

    if (state.shiftSuggestion !== 'ok') {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 25px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        cx + 140,
        49
      );
    }

    // Horizontal Panoramic RPM Ribbon across center lower band
    const rpmW = 356;
    const rpmX = cx - rpmW * 0.5;
    const rpmRatio = Math.max(0, Math.min(1, state.rpm / Math.max(1000, car.maxRpm)));
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(rpmX, 98, rpmW, 18);
    ctx.fillStyle =
      rpmRatio > 0.88 ? '#ef4444' : rpmRatio > 0.74 ? '#f59e0b' : accent;
    ctx.fillRect(rpmX, 98, rpmRatio * rpmW, 18);

    // Right Zone: ADAS Lane-Keep Graphic + Grade + Turn Signal Right
    const rx = W - 304;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rx, 112);
    ctx.lineTo(rx + 24, 34);
    ctx.moveTo(rx + 84, 112);
    ctx.lineTo(rx + 60, 34);
    ctx.stroke();

    // Driver ego chevron inside ADAS lane corridor
    ctx.fillStyle = state.stalled ? '#ef4444' : '#34d399';
    ctx.beginPath();
    ctx.moveTo(rx + 42, 58);
    ctx.lineTo(rx + 30, 90);
    ctx.lineTo(rx + 42, 82);
    ctx.lineTo(rx + 54, 90);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = state.stalled ? '#f87171' : '#f8fafc';
    ctx.font = 'bold 22px monospace';
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    ctx.fillText(
      state.stalled
        ? 'STALLED'
        : !state.engineRunning
          ? 'IGN OFF'
          : `GRADE ${gradePct}%`,
      rx + 94,
      48
    );
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`${Math.round(state.rpm)} RPM`, rx + 94, 88);

    ctx.textAlign = 'right';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillText('▶', W - 28, 72);

    ctx.restore();
    this.phudTexture.needsUpdate = true;
  }

  private drawPassengerDisplay(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset
  ): void {
    const ctx = this.passengerCtx;
    const W = 384;
    const H = 96;
    const spec = this.activeSpec;

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, W, H);

    // Accent top trace
    ctx.fillStyle = spec.dialAccentHex;
    ctx.fillRect(10, 4, W - 20, 3);

    // Left: Speed telemetry
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 50px sans-serif';
    ctx.fillText(String(Math.round(state.speedKmh)), 16, 40);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 20px sans-serif';
    ctx.fillText('KM/H', 16, 76);

    // Center: Engaged Gear pill
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(114, 13, 62, 70, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.gear === -1 ? '#fbbf24' : '#ffffff';
    ctx.font = '800 46px sans-serif';
    ctx.fillText(GEAR_LABELS[state.gear], 145, 49);

    const tech = getVehicleTechProfile(car.id);
    // Right: Performance load bar & car telemetry
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(
      `${DRIVE_MODE_PRESETS[state.driveMode].shortLabel} · ${tech.layout}`,
      190,
      25
    );

    const powerLoad = Math.min(1, Math.max(0.05, inputs.throttle * 0.7 + (state.rpm / Math.max(1000, car.maxRpm)) * 0.3));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(190, 42, 180, 16);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.fillRect(190, 42, powerLoad * 180, 16);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(`${Math.round(state.rpm)} RPM`, 190, 76);

    ctx.restore();
    this.passengerTexture.needsUpdate = true;
  }

  private drawInfotainmentScreen(
    state: DrivetrainState,
    inputs: ControlInputs,
    weatherId: WeatherId,
    car: CarPreset
  ): void {
    const ctx = this.infoCtx;
    const W = 512;
    const H = 300;
    const spec = this.activeSpec;

    const tech = getVehicleTechProfile(car.id);
    const modeLabel = DRIVE_MODE_PRESETS[state.driveMode].shortLabel;

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, W, H);

    // 2025-2026 SDV Status Header bar + adaptive mode pill
    ctx.fillStyle = '#101828';
    ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.shortName.toUpperCase(), 16, 26);

    ctx.textAlign = 'right';
    ctx.fillStyle =
      state.driveMode === 'track'
        ? '#fbbf24'
        : state.driveMode === 'comfort'
          ? '#34d399'
          : '#38bdf8';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(`${modeLabel} · ${weatherId.toUpperCase()}`, W - 16, 26);

    // Left Card: Mini Navigation + ADAS Lane Corridor (rounded 2026 card UI)
    ctx.fillStyle = '#0d1524';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(14, 58, 234, 174, 12);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(131, 206);
    ctx.quadraticCurveTo(131, 130, 180, 86);
    ctx.stroke();

    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(131, 206);
    ctx.quadraticCurveTo(131, 130, 180, 86);
    ctx.stroke();

    // Ego arrow + ADAS radar arcs
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.68)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(131, 168, 30, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(131, 158);
    ctx.lineTo(118, 186);
    ctx.lineTo(131, 180);
    ctx.lineTo(144, 186);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px sans-serif';
    ctx.fillText('NAV · RADAR', 26, 78);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(`ODO ${(state.distanceM / 1000).toFixed(1)} KM`, 26, 214);

    // Right Card: Drive Telemetry & Clutch Bite Meter
    ctx.fillStyle = '#0d1524';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(264, 58, 234, 174, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px sans-serif';
    ctx.fillText('TELEMETRY', 278, 78);

    const drawMiniBar = (label: string, val: number, y: number, color: string) => {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 21px sans-serif';
      ctx.fillText(label, 278, y);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(278, y + 12, 204, 12, 5);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(278, y + 12, Math.max(0.03, Math.min(1, val)) * 204, 12, 5);
      ctx.fill();
    };

    drawMiniBar(
      `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
      inputs.clutchDepressed,
      104,
      state.inBiteZone ? '#10b981' : '#38bdf8'
    );
    drawMiniBar(
      `THROT ${Math.round(inputs.throttle * 100)}%`,
      inputs.throttle,
      142,
      '#22c55e'
    );
    drawMiniBar(
      `BRAKE ${Math.round(inputs.brake * 100)}%`,
      inputs.brake,
      180,
      state.brakeTempC > 650 ? '#f97316' : '#ef4444'
    );

    ctx.textAlign = 'left';
    ctx.font = '800 19px sans-serif';
    ctx.fillStyle =
      state.activeAeroMode === 'AIRBRAKE'
        ? '#f87171'
        : state.activeAeroMode === 'DRS'
          ? '#38bdf8'
          : '#34d399';
    const infoTechLine =
      tech.maxBoostBar > 0
        ? `BOOST +${state.boostBar.toFixed(1)}B`
        : tech.hybridPeakKw > 0
          ? `SOC ${Math.round(state.batterySocPct)}%`
          : `AERO ${state.activeAeroMode}`;
    ctx.fillText(infoTechLine, 278, 217);

    // Bottom Climate & Ambient Status Bar
    ctx.fillStyle = '#101828';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(14, 240, 484, 48, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.tcsEnabled ? '#ffffff' : '#f59e0b';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(state.tcsEnabled ? 'TCS ON' : 'TCS OFF', 24, 265);
    ctx.fillStyle =
      spec.cabinPhilosophy === 'luxury'
        ? '#f3e5d0'
        : spec.cabinPhilosophy === 'hypercar'
          ? '#e2e8f0'
          : spec.dialAccentHex;
    ctx.font = '800 18px sans-serif';
    ctx.textAlign = 'center';
    const cabinBottomStatus =
      spec.cabinPhilosophy === 'luxury'
        ? `REAR LOUNGE · -${spec.acousticIsolationDb}dB ISOL`
        : spec.cabinPhilosophy === 'hypercar'
          ? `MONOCOQUE · -${spec.acousticIsolationDb}dB RAW`
          : `LINE-OF-SIGHT · ${tech.layout}`;
    ctx.fillText(cabinBottomStatus, 256, 265);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.autoRevMatchEnabled ? '#38bdf8' : '#cbd5e1';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(state.autoRevMatchEnabled ? 'REV ON' : 'REV OFF', W - 24, 265);

    ctx.restore();
    this.infoTexture.needsUpdate = true;
  }

  private drawChronometer(state: DrivetrainState): void {
    const ctx = this.chronoCtx;
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;
    const spec = this.activeSpec;
    const horology = spec.horologyDetailLevel;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, S, S);

    ctx.fillStyle =
      horology === 'executive'
        ? '#111622'
        : horology === 'tourbillon'
          ? '#070b14'
          : '#090e18';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle =
      horology === 'tourbillon'
        ? '#d4a373'
        : horology === 'executive'
          ? '#cbd5e1'
          : '#475569';
    ctx.lineWidth = horology === 'tourbillon' ? 6 : 4;
    ctx.stroke();

    if (horology === 'tourbillon') {
      // Exposed Haute Horology skeleton balance-wheel & gear train inside dash chronometer
      const gearRot = this.signalBlinkTime * (state.engineRunning ? 1.6 : 0.4);
      this.drawHorologyGear(
        ctx,
        cx - 26,
        cy + 16,
        42,
        14,
        gearRot,
        'rgba(212, 163, 115, 0.42)',
        '#94a3b8',
        '#38bdf8'
      );
      this.drawHorologyGear(
        ctx,
        cx + 28,
        cy - 18,
        32,
        11,
        -gearRot * 1.4,
        'rgba(148, 163, 184, 0.36)',
        '#64748b',
        '#ef4444'
      );
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(212, 163, 115, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (horology === 'chronograph') {
      // Track Chronograph tachymeter outer ring for Supercars
      ctx.beginPath();
      ctx.arc(cx, cy, 110, -Math.PI * 0.5, Math.PI * 0.35);
      ctx.strokeStyle = spec.dialAccentHex;
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      // Executive gold/pearl minute railway chapter ring for Luxury
      ctx.beginPath();
      ctx.arc(cx, cy, 90, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(243, 229, 208, 0.38)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94);
      ctx.lineTo(cx + Math.cos(a) * 114, cy + Math.sin(a) * 114);
      ctx.strokeStyle =
        horology === 'tourbillon'
          ? i % 3 === 0
            ? '#f5d08a'
            : '#94a3b8'
          : i % 3 === 0
            ? '#f8fafc'
            : '#94a3b8';
      ctx.lineWidth = i % 3 === 0 ? 6 : 3;
      ctx.stroke();
    }

    // Cardinal numerals (Roman for Luxury Executive, classic watchmaker Arabic for Hypercar/Supercar)
    ctx.fillStyle = horology === 'executive' ? '#f3e5d0' : '#f8fafc';
    ctx.font =
      horology === 'tourbillon' || horology === 'executive'
        ? 'bold 26px Georgia, serif'
        : 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(horology === 'executive' ? 'XII' : '12', cx, cy - 66);
    ctx.fillText(horology === 'executive' ? 'III' : '3', cx + 68, cy);
    ctx.fillText(horology === 'executive' ? 'VI' : '6', cx, cy + 68);
    ctx.fillText(horology === 'executive' ? 'IX' : '9', cx - 68, cy);

    // Sweeping second hand driven by session time + clock hands
    const secA = (this.signalBlinkTime * (Math.PI * 2)) / 60 - Math.PI / 2;
    const minA = ((Date.now() / 60000) % 60) * ((Math.PI * 2) / 60) - Math.PI / 2;
    ctx.strokeStyle = horology === 'tourbillon' ? '#f5d08a' : '#f8fafc';
    ctx.lineWidth = horology === 'tourbillon' ? 6 : 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minA) * 72, cy + Math.sin(minA) * 72);
    ctx.stroke();

    ctx.strokeStyle = state.engineRunning ? spec.dialAccentHex : '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(secA) * 94, cy + Math.sin(secA) * 94);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = horology === 'tourbillon' ? '#d4a373' : '#f8fafc';
    ctx.fill();

    ctx.restore();
    this.chronoTexture.needsUpdate = true;
  }

  private drawShifterBadge(
    gear: Gear,
    clutchIn: boolean,
    isGrind: boolean,
    blockReason: DrivetrainState['lastShiftBlockReason'] = 'none'
  ): void {
    const layout = this.activeShifterLayout;
    const accent = this.activeSpec.dialAccentHex;
    const key = `${layout.id}|${gear}|${clutchIn ? 1 : 0}|${isGrind ? 1 : 0}|${blockReason}|${accent}`;
    if (key === this.lastShifterBadgeKey) return;
    this.lastShifterBadgeKey = key;

    const ctx = this.shifterBadgeCtx;
    const W = 256;
    const H = 128;

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    ctx.fillStyle = isGrind ? '#2a090d' : '#070b14';
    ctx.fillRect(0, 0, W, H);

    const frameColor = isGrind
      ? '#ef4444'
      : gear === -1
        ? '#f43f5e'
        : gear === 0
          ? '#10b981'
          : accent;
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // Big bold gear numeral on left half
    const gearColor = isGrind
      ? '#f87171'
      : gear === -1
        ? '#fb7185'
        : gear === 0
          ? '#34d399'
          : '#f8fafc';
    ctx.fillStyle = gearColor;
    ctx.font = '800 84px "Oxanium", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(GEAR_LABELS[gear] ?? 'N', 64, 66);

    // Mini dynamic H-gate diagram on right half matching active car layout
    const colCount = layout.columns.length;
    const leftX = colCount <= 3 ? 148 : 132;
    const rightX = colCount <= 3 ? 212 : 228;
    const colXs = layout.columns.map((_, idx) =>
      colCount <= 1 ? 180 : leftX + ((rightX - leftX) * idx) / (colCount - 1)
    );
    const topY = 30;
    const midY = 54;
    const botY = 78;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = colCount >= 5 ? 4.2 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(colXs[0], midY);
    ctx.lineTo(colXs[colCount - 1], midY);
    for (let i = 0; i < colCount; i++) {
      const col = layout.columns[i];
      const startY = col.top !== null ? topY : midY;
      const endY = col.bottom !== null ? botY : midY;
      ctx.moveTo(colXs[i], startY);
      ctx.lineTo(colXs[i], endY);
    }
    ctx.stroke();

    const activeSlot = getLayoutSlot2D(layout, gear);
    const dx = colXs[activeSlot.col] ?? colXs[0];
    const dy =
      activeSlot.row === 'top'
        ? topY
        : activeSlot.row === 'bottom'
          ? botY
          : midY;
    ctx.fillStyle = gearColor;
    ctx.beginPath();
    ctx.arc(dx, dy, colCount >= 5 ? 8 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bottom status tag
    ctx.fillStyle = isGrind
      ? '#fca5a5'
      : clutchIn
        ? '#6ee7b7'
        : '#cbd5e1';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const tag = isGrind
      ? blockReason === 'overspeed'
        ? 'OVER-REV!'
        : blockReason === 'direction'
          ? 'REV LOCK!'
          : 'GRIND!'
      : clutchIn
        ? 'CLUTCH IN'
        : layout.badge;
    ctx.fillText(tag, 180, 108);

    ctx.restore();
    this.shifterBadgeTex.needsUpdate = true;
  }

  dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    for (const t of this.disposableTextures) t.dispose();
  }
}
