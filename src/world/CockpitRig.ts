import * as THREE from 'three';
import * as xb from 'xrblocks';
import {
  DEFAULT_CAR,
  GEAR_LABELS,
  TUTORIAL_STEPS,
  WEATHER_PRESETS,
} from '../constants';
import {DRIVE_MODE_PRESETS, getVehicleTechProfile} from '../sim/vehicleTech';
import type {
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
  SHIFTER_SLOTS,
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
import {
  createAlcantaraPBRMaps,
  createBrushedMetalTexture,
  createBurlWalnutTexture,
  createCarbonWeaveTexture,
  createCrystalGalleryTexture,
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

  private clutchPedalPivot = new THREE.Group();
  private brakePedalPivot = new THREE.Group();
  private throttlePedalPivot = new THREE.Group();
  private wiperLeftPivot = new THREE.Group();
  private wiperRightPivot = new THREE.Group();

  // Dynamic per-car PBR materials & textures
  private bodyPaintMat!: THREE.MeshPhysicalMaterial;
  private upholsteryMat!: THREE.MeshStandardMaterial;
  private secondaryLeatherMat!: THREE.MeshStandardMaterial;
  private seatBolsterMat!: THREE.MeshPhysicalMaterial;
  private seatInsertMat!: THREE.MeshPhysicalMaterial;
  private alcantaraMat!: THREE.MeshStandardMaterial;
  private stitchAccentMat!: THREE.MeshStandardMaterial;
  private pipingMat!: THREE.MeshStandardMaterial;
  private trimInlayMat!: THREE.MeshPhysicalMaterial;
  private metalTrimMat!: THREE.MeshStandardMaterial;
  private chromeMat!: THREE.MeshStandardMaterial;
  private knurledMat!: THREE.MeshStandardMaterial;
  private shiftKnobMat!: THREE.MeshPhysicalMaterial;
  private crystalKnobMat!: THREE.MeshPhysicalMaterial;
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
  private seatBolsterPbr!: SeatPBRTextureSet;
  private smoothNappaPbr!: SeatPBRTextureSet;
  private seatQuiltedPbr!: SeatPBRTextureSet;
  private seatRibbedPbr!: SeatPBRTextureSet;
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
  private activeCar: CarPreset = DEFAULT_CAR;
  private activeSpec: CarInteriorSpec = getCarInteriorSpec(DEFAULT_CAR);

  // Spatial XR companion card (for VR headset users)
  public vrCard!: xb.UICard;
  private vrStatusText!: xb.UIText;
  private vrShiftText!: xb.UIText;
  private vrInstructionText!: xb.UIText;

  private shifterMechState: ShifterMechanicalState =
    createInitialShifterMechanicalState();
  private pendingGrindVisual = false;
  private shiftKickStrength = 0;
  private shiftKickTime = 0;
  private gearGrindTimer = 0;
  private wiperPhase = 0;
  private signalBlinkTime = 0;
  private callbacks: CockpitCallbacks;
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableTextures: THREE.Texture[] = [];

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

  private configureCockpitShadows(): void {
    const isDescendantOfVrCard = (obj: THREE.Object3D): boolean => {
      let curr: THREE.Object3D | null = obj;
      while (curr) {
        if (curr === this.vrCard) return true;
        curr = curr.parent;
      }
      return false;
    };

    const excludedMats = new Set<THREE.Material | undefined>([
      this.clusterScreenMat,
      this.infoScreenMat,
      this.passengerScreenMat,
      this.phudScreenMat,
      this.galleryArtMat,
    ]);

    this.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData?.noShadow || isDescendantOfVrCard(obj)) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        return;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const skipShadow = mats.some(
        (m) =>
          !m ||
          excludedMats.has(m) ||
          m.transparent ||
          m.depthWrite === false ||
          m instanceof THREE.MeshBasicMaterial
      );
      if (skipShadow) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        return;
      }
      obj.castShadow = true;
      obj.receiveShadow = true;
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

    this.seatBolsterPbr = createSeatLeatherPBRMaps('bolster', 4);
    this.trackTex(this.seatBolsterPbr.colorMap);
    this.trackTex(this.seatBolsterPbr.normalMap);
    this.trackTex(this.seatBolsterPbr.roughnessMap);

    this.smoothNappaPbr = createSeatLeatherPBRMaps('smooth_nappa', 4);
    this.trackTex(this.smoothNappaPbr.colorMap);
    this.trackTex(this.smoothNappaPbr.normalMap);
    this.trackTex(this.smoothNappaPbr.roughnessMap);

    this.seatQuiltedPbr = createSeatLeatherPBRMaps('quilted_diamond', 4);
    this.trackTex(this.seatQuiltedPbr.colorMap);
    this.trackTex(this.seatQuiltedPbr.normalMap);
    this.trackTex(this.seatQuiltedPbr.roughnessMap);

    this.seatRibbedPbr = createSeatLeatherPBRMaps('ribbed_sport', 4);
    this.trackTex(this.seatRibbedPbr.colorMap);
    this.trackTex(this.seatRibbedPbr.normalMap);
    this.trackTex(this.seatRibbedPbr.roughnessMap);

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
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: this.smoothNappaPbr.roughnessMap,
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
          normalScale: new THREE.Vector2(0.50, 0.50),
          roughnessMap: this.smoothNappaPbr.roughnessMap,
          roughness: 0.68,
          metalness: 0.06,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'leather2'}
    );

    this.seatBolsterMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1a1e26,
          map: this.seatBolsterPbr.colorMap,
          normalMap: this.seatBolsterPbr.normalMap,
          normalMapType: THREE.TangentSpaceNormalMap,
          normalScale: new THREE.Vector2(1.0, 1.0),
          roughnessMap: this.seatBolsterPbr.roughnessMap,
          roughness: 0.70,
          metalness: 0.04,
          sheen: 0.45,
          sheenRoughness: 0.68,
          sheenColor: new THREE.Color(0x94a3b8),
          clearcoat: 0.08,
          clearcoatRoughness: 0.42,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.94, directWeight: 0.44, variantKey: 'seat-bolster'}
    );

    this.seatInsertMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x6b442a,
          map: this.seatQuiltedPbr.colorMap,
          normalMap: this.seatQuiltedPbr.normalMap,
          normalMapType: THREE.TangentSpaceNormalMap,
          normalScale: new THREE.Vector2(1.28, 1.28),
          roughnessMap: this.seatQuiltedPbr.roughnessMap,
          roughness: 0.76,
          metalness: 0.03,
          sheen: 0.56,
          sheenRoughness: 0.64,
          sheenColor: new THREE.Color(0xcbd5e1),
          clearcoat: 0.05,
          clearcoatRoughness: 0.48,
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
          roughness: 0.24,
          metalness: 0.35,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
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
          roughness: 0.34,
          metalness: 0.76,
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
          bumpMap: this.knurledTex,
          bumpScale: 0.004,
          roughness: 0.36,
          metalness: 0.82,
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
          transparent: true,
          opacity: 0.88,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.48, directWeight: 0.16, variantKey: 'crystal'}
    );

    this.bodyPaintMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: DEFAULT_CAR.paintHex,
        roughness: 0.2,
        metalness: 0.48,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      })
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
    const carpetMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f1218,
          roughness: 0.95,
          metalness: 0.02,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.96, directWeight: 0.48, variantKey: 'carpet'}
    );
    const darkPlasticMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x12151b,
          roughness: 0.78,
          metalness: 0.08,
        })
      ),
      this.aoSharedUniforms,
      {strength: 0.92, directWeight: 0.42, variantKey: 'plastic'}
    );
    const headlinerMat = applyInteriorAOShader(
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1d2129,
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

    // 1. Cabin floor, footwell carpet & recessed driver mat
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.56, 0.06, 1.85)),
      carpetMat
    );
    floor.position.set(0.22, 0.03, -0.34);
    floor.xb = {pointerEvents: 'none'};
    this.add(floor);

    const floorMat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.012, 0.52)),
      darkPlasticMat
    );
    floorMat.position.set(0.0, 0.065, -0.34);
    floorMat.xb = {pointerEvents: 'none'};
    this.add(floorMat);

    // 2. Two-tier sculpted padded dashboard cowl (upper leather + lower bolster + stitched seam)
    const upperDashShape = new THREE.Shape();
    upperDashShape.moveTo(-0.22, -0.12);
    upperDashShape.lineTo(0.21, -0.12);
    upperDashShape.quadraticCurveTo(0.22, 0.05, 0.08, 0.075);
    upperDashShape.lineTo(-0.14, 0.07);
    upperDashShape.quadraticCurveTo(-0.22, 0.02, -0.22, -0.12);
    const upperDashGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(upperDashShape, {
        depth: 1.42,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.016,
        bevelSegments: 3,
      })
    );
    upperDashGeo.translate(0, 0, -0.71);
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
        depth: 1.40,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
      })
    );
    lowerBolsterGeo.translate(0, 0, -0.70);
    lowerBolsterGeo.rotateY(Math.PI / 2);
    const dashLower = new THREE.Mesh(lowerBolsterGeo, this.secondaryLeatherMat);
    dashLower.position.set(0.22, 0.675, -0.68);
    dashLower.xb = {pointerEvents: 'none'};
    this.add(dashLower);

    // Contrast stitched brow seam nestled cleanly on upper dash brow (behind vents & center stack)
    const browStitch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.40, 0.0045, 0.006)),
      this.stitchAccentMat
    );
    browStitch.position.set(0.22, 0.870, -0.548);
    this.add(browStitch);

    // Secondary soft upper-dash ambient cove hairline tucked directly beneath brow stitch
    const upperDashCoveLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.26, 0.0024, 0.004)),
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

    // Subtle ambient LED light strip tucked cleanly inside the dash fascia end-caps
    const ambientStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.28, 0.0038, 0.008)),
      this.ambientLedMat
    );
    ambientStrip.position.set(0.22, 0.758, -0.496);
    this.add(ambientStrip);

    const footwellStripGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.004, 0.010));
    for (const fx of [-0.04, 0.56]) {
      const footwellLed = new THREE.Mesh(footwellStripGeo, this.ambientLedMat);
      footwellLed.position.set(fx, 0.578, -0.59);
      footwellLed.xb = {pointerEvents: 'none'};
      this.add(footwellLed);
    }

    const consoleEdgeStripGeo = this.trackGeo(new THREE.BoxGeometry(0.0032, 0.0028, 0.44));
    for (const cx of [0.157, 0.383]) {
      const consoleEdgeLed = new THREE.Mesh(consoleEdgeStripGeo, this.ambientLedMat);
      consoleEdgeLed.position.set(cx, 0.704, -0.24);
      consoleEdgeLed.xb = {pointerEvents: 'none'};
      this.add(consoleEdgeLed);
    }

    // Rolls-Royce Crystal "Gallery" glass art showcase across passenger fascia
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
    binnacleMesh.position.set(0, 0.896, -0.632);
    binnacleMesh.rotation.x = -0.06;
    binnacleMesh.xb = {pointerEvents: 'none'};
    this.add(binnacleMesh);

    // Dual-Cowl Symmetric Passenger Brow + Swept Console Edge Bolster (Ferrari / Corvette Z06)
    const passengerCowl = new THREE.Mesh(binnacleGeo, this.upholsteryMat);
    passengerCowl.position.set(0.665, 0.896, -0.635);
    passengerCowl.rotation.x = -0.05;
    passengerCowl.scale.set(0.76, 0.72, 0.84);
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
      [0.255, 0.922, -0.515, -0.04],
      [0.515, 0.922, -0.515, 0.06],
      [0.82, 0.802, -0.502, -0.14],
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

      // B: Hexagonal Lamborghini fighter-jet vents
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

      // C: Classic Rolls-Royce / Bentley chrome organ-stop vents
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
    // Shared lower tunnel floor spine
    const tunnelFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.90)),
      this.secondaryLeatherMat
    );
    tunnelFloor.position.set(0.28, 0.42, -0.14);
    this.add(tunnelFloor);

    // Console A: Sculpted Bridge (Pagani / Ferrari / Lambo / McLaren)
    const scBridge = this.consoleStyleGroups.sculpted_bridge;
    this.add(scBridge);
    const scBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.27, 0.22, 0.78)),
      this.secondaryLeatherMat
    );
    scBody.position.set(0.27, 0.585, -0.22);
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

    // Console B: Raised Magnesium Floating Bridge (Porsche Carrera GT / 918 / GMA T.50)
    const magBridge = this.consoleStyleGroups.raised_magnesium;
    this.add(magBridge);
    const magPillar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.26, 0.48)),
      this.metalTrimMat
    );
    magPillar.position.set(0.27, 0.56, -0.28);
    magPillar.rotation.x = 0.22;
    const magTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.245, 0.024, 0.56)),
      this.metalTrimMat
    );
    magTop.position.set(0.27, 0.696, -0.27);
    magBridge.add(magPillar, magTop);

    // Console C: Grand Luxury Veneer Tunnel (Rolls-Royce / Bentley / Maybach / Aston / Roma)
    const grandTunnel = this.consoleStyleGroups.grand_tunnel;
    this.add(grandTunnel);
    const grandBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.30, 0.24, 0.84)),
      this.upholsteryMat
    );
    grandBody.position.set(0.27, 0.575, -0.20);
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

    // Sculpted Lamborghini Y-Spine Structural Console Arch (Revuelto / Huracan STO)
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

    // Black cowl scuttle grille tucked below windshield base
    const cowlPanel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.44, 0.025, 0.12)),
      darkPlasticMat
    );
    cowlPanel.position.set(0.22, 0.855, -0.86);
    this.add(cowlPanel);

    // 6. Contoured Alcantara-trimmed A-pillars + A-pillar tweeter pods, roof header & twin sun visors
    const pillarShape = new THREE.Shape();
    pillarShape.moveTo(-0.026, -0.032);
    pillarShape.lineTo(0.026, -0.032);
    pillarShape.quadraticCurveTo(0.030, 0.025, 0.018, 0.034);
    pillarShape.lineTo(-0.018, 0.034);
    pillarShape.quadraticCurveTo(-0.030, 0.025, -0.026, -0.032);
    const pillarGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(pillarShape, {
        depth: 0.94,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 2,
      })
    );
    pillarGeo.translate(0, 0, -0.47);
    pillarGeo.rotateX(Math.PI / 2);

    const leftPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    leftPillar.position.set(-0.485, 1.31, -0.66);
    leftPillar.rotation.x = 0.58;
    leftPillar.rotation.z = -0.15;
    this.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, this.alcantaraMat);
    rightPillar.position.set(0.925, 1.31, -0.66);
    rightPillar.rotation.x = 0.58;
    rightPillar.rotation.z = 0.15;
    this.add(rightPillar);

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
      const tx = side === -1 ? -0.456 : 0.896;
      const tPod = new THREE.Mesh(tweeterPodGeo, tweeterMat);
      tPod.position.set(tx, 1.005, -0.715);
      tPod.rotation.z = side * Math.PI * 0.42;
      tPod.rotation.y = -side * 0.25;
      const tRing = new THREE.Mesh(tweeterRingGeo, this.chromeMat);
      tRing.position.set(tx - side * 0.005, 1.005, -0.713);
      tRing.rotation.y = side > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
      this.add(tPod, tRing);
    }

    const roofHeader = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.38, 0.068, 0.42)),
      headlinerMat
    );
    roofHeader.position.set(0.22, 1.66, -0.34);
    this.add(roofHeader);

    // Rear Cabin Acoustic Bulkhead & Parcel Shelf (eliminates rear void exposure in VR / wide FOV)
    const rearShelf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.06, 0.48)),
      this.alcantaraMat
    );
    rearShelf.position.set(0.22, 0.84, 0.74);
    rearShelf.xb = {pointerEvents: 'none'};
    const rearBulkhead = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.46, 0.90, 0.06)),
      this.alcantaraMat
    );
    rearBulkhead.position.set(0.22, 0.48, 0.76);
    rearBulkhead.xb = {pointerEvents: 'none'};
    this.add(rearShelf, rearBulkhead);

    // Lightweight Titanium / Carbon Rear Roll-Cage (GT3 RS / Huracan STO / AMG GT Black / Valkyrie)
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
      darkPlasticMat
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

    // Bespoke fiber-optic Starlight Headliner (64 varied stars across Rolls-Royce / Maybach roof canopy)
    this.starlightLedMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.82,
      })
    );
    const starSmallGeo = this.trackGeo(new THREE.SphereGeometry(0.0020, 6, 4));
    const starBrightGeo = this.trackGeo(new THREE.SphereGeometry(0.0031, 6, 4));
    for (let s = 0; s < 64; s++) {
      const fx = ((s * 37 + 13) % 100) / 100;
      const fz = ((s * 61 + 19) % 100) / 100;
      const sx = -0.36 + fx * 1.16;
      const sz = -0.52 + fz * 0.34;
      if (Math.abs(sx - 0.22) < 0.13 && sz > -0.49 && sz < -0.34) continue;
      const star = new THREE.Mesh(
        s % 5 === 0 ? starBrightGeo : starSmallGeo,
        this.starlightLedMat
      );
      star.position.set(sx, 1.623, sz);
      this.starlightGroup.add(star);
    }
    this.starlightGroup.visible = false;
    this.add(this.starlightGroup);

    // 7. Frameless Interior Rearview Mirror mounted cleanly to windshield header
    const mirrorStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 10)),
      darkPlasticMat
    );
    mirrorStem.position.set(0.22, 1.57, -0.47);
    mirrorStem.rotation.x = 0.38;
    this.add(mirrorStem);

    const rearviewHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.056, 0.018)),
      darkPlasticMat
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

    // 8. Tapered trapezoid windshield glass aligned cleanly (+0.58 rad) between A-pillars
    const wsShape = new THREE.Shape();
    wsShape.moveTo(-0.67, -0.44);
    wsShape.lineTo(0.67, -0.44);
    wsShape.lineTo(0.56, 0.44);
    wsShape.lineTo(-0.56, 0.44);
    wsShape.closePath();
    const wsGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.04,
        roughness: 0.06,
        metalness: 0.12,
        depthWrite: false,
      })
    );
    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.ShapeGeometry(wsShape)),
      wsGlassMat
    );
    windshield.position.set(0.22, 1.29, -0.66);
    windshield.rotation.x = 0.58;
    windshield.xb = {pointerEvents: 'none'};
    this.add(windshield);

    // Ceramic frit upper windshield sunband for realistic exterior-interior light transition
    const sunband = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.16, 0.085)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x06090f,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      )
    );
    sunband.position.set(0.22, 1.56, -0.46);
    sunband.rotation.x = 0.58;
    sunband.xb = {pointerEvents: 'none'};
    this.add(sunband);

    // Sealed lower fender shoulders, outer front fender haunches & slim angled A-pillar trim gussets
    for (const side of [-1, 1]) {
      const shoulderX = side === -1 ? -0.53 : 0.97;
      const fenderShoulder = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.11, 0.19, 0.68)),
        darkPlasticMat
      );
      fenderShoulder.position.set(shoulderX, 0.815, -0.64);
      this.add(fenderShoulder);

      const outerWing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.22, 0.09, 0.58)),
        this.bodyPaintMat
      );
      outerWing.position.set(side === -1 ? -0.65 : 1.09, 0.795, -0.80);
      outerWing.rotation.x = 0.06;
      this.add(outerWing);

      const trimGusset = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.028, 0.065, 0.11)),
        darkPlasticMat
      );
      trimGusset.position.set(side === -1 ? -0.495 : 0.935, 0.908, -0.715);
      trimGusset.rotation.x = 0.58;
      this.add(trimGusset);
    }

    // 9. Sculpted Aerodynamic Side Mirrors mounted cleanly on door sill shoulder
    const mirrorCapGeo = this.trackGeo(new THREE.SphereGeometry(0.062, 16, 12));
    mirrorCapGeo.scale(1.16, 0.60, 0.84);
    const mirrorStalkGeo = this.trackGeo(new THREE.BoxGeometry(0.075, 0.018, 0.028));
    const mirrorLensGeo = this.trackGeo(new THREE.CircleGeometry(0.048, 16));
    mirrorLensGeo.scale(1.20, 0.62, 1);

    const mirrorStalkL = new THREE.Mesh(mirrorStalkGeo, darkPlasticMat);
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

    const mirrorStalkR = new THREE.Mesh(mirrorStalkGeo, darkPlasticMat);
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

    // Driver & Passenger Sculpted Door Cards (pulled comfortably into cabin peripheral frame)
    for (const side of [-1, 1]) {
      const doorX = side === -1 ? -0.48 : 0.92;
      const insetSign = -side; // points inward into cabin

      const doorPanel = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.06, 0.66, 1.08)),
        this.upholsteryMat
      );
      doorPanel.position.set(doorX, 0.56, -0.27);
      doorPanel.xb = {pointerEvents: 'none'};
      this.add(doorPanel);

      // Padded upper window sill + secondary upper cove ambient blade
      const sill = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.092, 0.058, 1.08)),
        this.upholsteryMat
      );
      sill.position.set(doorX + insetSign * 0.015, 0.885, -0.27);
      const sillCoveLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.0045, 0.0032, 0.86)),
        this.ambientSecondaryLedMat
      );
      sillCoveLed.position.set(doorX + insetSign * 0.056, 0.854, -0.25);
      this.add(sill, sillCoveLed);

      // Door inlay trim strip
      const doorTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.052, 0.82)),
        this.trimInlayMat
      );
      doorTrim.position.set(doorX + insetSign * 0.036, 0.79, -0.22);
      this.add(doorTrim);

      // Ambient LED accent along door trim
      const doorLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.006, 0.0045, 0.78)),
        this.ambientLedMat
      );
      doorLed.position.set(doorX + insetSign * 0.047, 0.76, -0.22);
      this.add(doorLed);

      // Sculpted padded leather door armrest with contrasting luxury piping welt + floating grab bridge
      const doorArmrest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.082, 0.052, 0.44)),
        this.secondaryLeatherMat
      );
      doorArmrest.position.set(doorX + insetSign * 0.048, 0.635, -0.14);
      const doorArmrestPiping = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0034, 0.0034, 0.43, 8)),
        this.pipingMat
      );
      doorArmrestPiping.rotation.x = Math.PI / 2;
      doorArmrestPiping.position.set(doorX + insetSign * 0.086, 0.660, -0.14);
      this.add(doorArmrest, doorArmrestPiping);

      const grabBridge = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.21)),
        this.secondaryLeatherMat
      );
      grabBridge.position.set(doorX + insetSign * 0.062, 0.692, -0.34);
      grabBridge.rotation.x = -0.48;
      const grabSpine = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.012, 0.014, 0.19)),
        this.metalTrimMat
      );
      grabSpine.position.set(doorX + insetSign * 0.075, 0.692, -0.34);
      grabSpine.rotation.x = -0.48;
      this.add(grabBridge, grabSpine);

      // Backlit capacitive window & mirror switches on armrest ledge
      const winPod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.028, 0.008, 0.11)),
        this.metalTrimMat
      );
      winPod.position.set(doorX + insetSign * 0.056, 0.665, -0.25);
      this.add(winPod);
      for (const wz of [-0.28, -0.25, -0.22]) {
        const wPip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.012, 0.004, 0.012)),
          this.dashButtonBacklightMat
        );
        wPip.position.set(doorX + insetSign * 0.056, 0.670, wz);
        this.add(wPip);
      }

      // Sculpted dark pull-handle recess pocket + brushed metallic door release latch
      const doorPocket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.012, 0.036, 0.13)),
        this.alcantaraMat
      );
      doorPocket.position.set(doorX + insetSign * 0.032, 0.725, -0.30);
      this.add(doorPocket);

      const doorHandle = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.02, 0.022, 0.095)),
        this.chromeMat
      );
      doorHandle.position.set(doorX + insetSign * 0.044, 0.725, -0.30);
      this.add(doorHandle);

      // Lightweight woven motorsport fabric door pull-strap (GT3 RS / STO / Valkyrie / T.50)
      const strapGroup = new THREE.Group();
      const strapAnchor = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 0.026, 0.024)),
        this.metalTrimMat
      );
      strapAnchor.position.set(doorX + insetSign * 0.038, 0.720, -0.39);
      const strapLoop = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.022, 0.0042, 8, 16)),
        this.stitchAccentMat
      );
      strapLoop.rotation.y = Math.PI / 2 - side * 0.18;
      strapLoop.rotation.x = 0.28;
      strapLoop.position.set(doorX + insetSign * 0.052, 0.704, -0.39);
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
      speaker.position.set(doorX + insetSign * 0.034, 0.39, -0.44);
      this.add(speaker);

      const speakerHalo = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.070, 0.0022, 8, 28)),
        this.ambientLedMat
      );
      speakerHalo.rotation.y = insetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      speakerHalo.position.set(doorX + insetSign * 0.036, 0.39, -0.44);
      this.add(speakerHalo);

      // Illuminated brushed door sill kick-plate along threshold
      const sillPlate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.048, 0.008, 0.56)),
        this.metalTrimMat
      );
      sillPlate.position.set(doorX + insetSign * 0.028, 0.215, -0.22);
      const sillStrip = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.008, 0.003, 0.44)),
        this.ambientLedMat
      );
      sillStrip.position.set(doorX + insetSign * 0.030, 0.221, -0.22);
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
    const seatBackFrameGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.62, 0.085));
    const seatBackInsertGeo = this.trackGeo(new THREE.BoxGeometry(0.29, 0.56, 0.042));
    const shoulderBolsterGeo = this.trackGeo(new THREE.BoxGeometry(0.095, 0.58, 0.125));
    const backPipingGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.004, 0.004, 0.55, 8)
    );
    const headrestShellGeo = this.trackGeo(new THREE.BoxGeometry(0.25, 0.19, 0.095));
    const headrestPadGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.024));
    const harnessTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.034, 0.014));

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

    // Machined Y-spokes + thumb control pods + Manettino drive-mode dial
    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.095, 0.023, 0.012)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.086, -0.005, -0.003);
      spoke.rotation.z = -side * 0.08;
      g.add(spoke);

      const pod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.026, 0.014)),
        this.upholsteryMat
      );
      pod.position.set(side * 0.088, -0.005, 0.004);
      g.add(pod);

      // Subtle backlit steering-wheel switchgear pips + Aston/Revuelto knurled thumb roller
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

      const twinLower = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.015, 0.082, 0.011)),
        this.trimInlayMat
      );
      twinLower.position.set(side * 0.016, -0.074, -0.003);
      twinLower.rotation.z = side * 0.1;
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

      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.098, 0.022, 0.012)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.089, -0.005, -0.003);
      spoke.rotation.z = -side * 0.06;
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
      const lowSpoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.013, 0.096, 0.011)),
        this.metalTrimMat
      );
      lowSpoke.position.set(side * 0.015, -0.086, -0.003);
      lowSpoke.rotation.z = side * 0.07;
      g.add(lowSpoke);
    }

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.047, 24, 16)),
      this.upholsteryMat
    );
    hub.scale.set(1.0, 0.96, 0.42);
    hub.position.z = 0.004;
    g.add(hub);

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

    // Classic chrome inner horn ring (Rolls-Royce / Maybach / vintage grand tourer touch)
    const innerChromeRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.125, 0.0032, 10, 42)),
      this.chromeMat
    );
    innerChromeRing.position.z = 0.004;
    g.add(innerChromeRing);

    const luxPipGeo = this.trackGeo(new THREE.BoxGeometry(0.007, 0.004, 0.003));
    for (const side of [-1, 1]) {
      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.104, 0.024, 0.012)),
        this.metalTrimMat
      );
      spoke.position.set(side * 0.092, -0.004, -0.002);
      g.add(spoke);

      for (const px of [-0.006, 0.006]) {
        const pip = new THREE.Mesh(luxPipGeo, this.steeringButtonBacklightMat);
        pip.position.set(side * 0.092 + px, -0.004, 0.0052);
        g.add(pip);
      }
    }

    const centerLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.032, 0.104, 0.012)),
      this.metalTrimMat
    );
    centerLower.position.set(0, -0.090, -0.002);
    g.add(centerLower);

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.050, 24, 16)),
      this.upholsteryMat
    );
    hub.scale.set(1.0, 0.96, 0.40);
    hub.position.z = 0.004;
    g.add(hub);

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
    canvas.width = 1024;
    canvas.height = 360;
    this.dashCanvas = canvas;
    this.dashCtx = canvas.getContext('2d')!;

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    this.dashTexture = tex;

    // Curved recessed P-OLED gauge cluster housing tucked cleanly inside sculpted leather binnacle
    const bezelGeo = this.createCurvedPanelGeometry(0.392, 0.138, 20, 0.014);
    const bezelFrame = new THREE.Mesh(bezelGeo, this.metalTrimMat);
    bezelFrame.position.set(0, 0.905, -0.583);
    bezelFrame.rotation.x = -0.06;
    this.add(bezelFrame);

    const screenGeo = this.createCurvedPanelGeometry(0.376, 0.126, 20, 0.014);
    this.clusterScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.96,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const screen = new THREE.Mesh(screenGeo, this.clusterScreenMat);
    screen.position.set(0, 0.905, -0.579);
    screen.rotation.x = -0.06;
    screen.xb = {pointerEvents: 'none'};
    this.add(screen);

    // Subtle curved anti-glare instrument glass lens
    const lensMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.06,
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
    canvas.width = 1024;
    canvas.height = 128;
    this.phudCanvas = canvas;
    this.phudCtx = canvas.getContext('2d')!;

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    this.phudTexture = tex;

    // Smoked lower windshield ceramic frit shelf for high-contrast PHUD readability
    const fritMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x05080f,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
      })
    );
    const fritBacking = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.92, 0.078, 24, 0.036),
      fritMat
    );
    fritBacking.position.set(0.11, 0.996, -0.748);
    fritBacking.rotation.x = -0.22;
    fritBacking.renderOrder = 4;
    fritBacking.xb = {pointerEvents: 'none'};
    this.add(fritBacking);

    this.phudScreenMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const phudStrip = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.86, 0.066, 24, 0.036),
      this.phudScreenMat
    );
    phudStrip.position.set(0.11, 0.998, -0.735);
    phudStrip.rotation.x = -0.22;
    phudStrip.renderOrder = 5;
    phudStrip.xb = {pointerEvents: 'none'};
    this.add(phudStrip);
  }

  private buildInfotainmentAndChrono(): void {
    // 1. Unified Angled Center Stack + Curved SDV Infotainment Display + Tactile Switch Pod
    const infoCanvas = document.createElement('canvas');
    infoCanvas.width = 512;
    infoCanvas.height = 300;
    this.infoCanvas = infoCanvas;
    this.infoCtx = infoCanvas.getContext('2d')!;

    const infoTex = this.trackTex(new THREE.CanvasTexture(infoCanvas));
    infoTex.colorSpace = THREE.SRGBColorSpace;
    infoTex.minFilter = THREE.LinearFilter;
    infoTex.magFilter = THREE.LinearFilter;
    this.infoTexture = infoTex;

    const centerStackGroup = new THREE.Group();
    centerStackGroup.position.set(0.385, 0.794, -0.515);
    centerStackGroup.rotation.y = 0.14;
    centerStackGroup.rotation.x = -0.18;
    this.add(centerStackGroup);

    // Sculpted chamfered leather & brushed-metal center stack housing (compact vertical height so shifter sits clear below)
    const stackHousingShape = new THREE.Shape();
    stackHousingShape.moveTo(-0.124, -0.102);
    stackHousingShape.lineTo(0.124, -0.102);
    stackHousingShape.quadraticCurveTo(0.132, 0.0, 0.124, 0.102);
    stackHousingShape.lineTo(-0.124, 0.102);
    stackHousingShape.quadraticCurveTo(-0.132, 0.0, -0.124, -0.102);
    const centerStackGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(stackHousingShape, {
        depth: 0.155,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 2,
      })
    );
    centerStackGeo.translate(0, 0, -0.155);
    const centerStack = new THREE.Mesh(centerStackGeo, this.upholsteryMat);
    centerStack.position.set(0, -0.004, 0);
    centerStackGroup.add(centerStack);

    // Carbon/walnut/guilloche titanium faceplate surrounding screen & switches
    const stackPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.240, 0.198, 0.012)),
      this.trimInlayMat
    );
    stackPlate.position.set(0, -0.004, 0.003);
    centerStackGroup.add(stackPlate);

    const infoBezel = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.224, 0.118, 16, 0.009),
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
        emissiveIntensity: 0.92,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const infoScreen = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.212, 0.108, 16, 0.009),
      this.infoScreenMat
    );
    infoScreen.position.set(0, 0.036, 0.019);
    infoScreen.xb = {pointerEvents: 'none'};
    centerStackGroup.add(infoScreen);

    // Tactile Knurled Climate Rotary Dials + Engine Start/Stop Button + Toggle Switches right below screen
    const switchPod = new THREE.Group();
    switchPod.position.set(0, -0.056, 0.012);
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

    // Center anodized Start/Stop Ignition Button (+ backlit outer ring + Lamborghini red flip-up missile cover)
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

    // 2. Top-Center Analog Dash Chronometer (Sport Chrono / Atelier Clock)
    const chronoCanvas = document.createElement('canvas');
    chronoCanvas.width = 256;
    chronoCanvas.height = 256;
    this.chronoCanvas = chronoCanvas;
    this.chronoCtx = chronoCanvas.getContext('2d')!;

    const chronoTex = this.trackTex(new THREE.CanvasTexture(chronoCanvas));
    chronoTex.colorSpace = THREE.SRGBColorSpace;
    this.chronoTexture = chronoTex;

    const chronoGroup = new THREE.Group();
    chronoGroup.position.set(0.385, 0.955, -0.548);
    chronoGroup.rotation.x = -0.10;
    chronoGroup.rotation.y = 0.14;
    this.add(chronoGroup);

    const chronoPod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.030, 0.033, 0.036, 22)),
      this.upholsteryMat
    );
    chronoPod.rotation.x = Math.PI / 2;
    chronoPod.position.z = -0.017;
    const chronoRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.027, 0.0032, 10, 24)),
      this.chromeMat
    );
    this.chronoFaceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: chronoTex,
        emissive: 0xffffff,
        emissiveMap: chronoTex,
        emissiveIntensity: 0.92,
        roughness: 0.90,
        metalness: 0.02,
      })
    );
    const chronoFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.025, 24)),
      this.chronoFaceMat
    );
    chronoFace.position.z = 0.002;
    chronoGroup.add(chronoPod, chronoRing, chronoFace);
  }

  private buildCoPilotDisplay(): void {
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 384;
    pCanvas.height = 96;
    this.passengerCanvas = pCanvas;
    this.passengerCtx = pCanvas.getContext('2d')!;

    const pTex = this.trackTex(new THREE.CanvasTexture(pCanvas));
    pTex.colorSpace = THREE.SRGBColorSpace;
    pTex.minFilter = THREE.LinearFilter;
    pTex.magFilter = THREE.LinearFilter;
    this.passengerTexture = pTex;

    this.passengerDisplayGroup.position.set(0.652, 0.798, -0.491);
    this.passengerDisplayGroup.rotation.y = 0.04;
    this.add(this.passengerDisplayGroup);

    const pBezel = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.214, 0.056, 16, 0.005),
      this.metalTrimMat
    );
    this.passengerDisplayGroup.add(pBezel);

    this.passengerScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        map: pTex,
        emissive: 0xffffff,
        emissiveMap: pTex,
        emissiveIntensity: 0.94,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const pScreen = new THREE.Mesh(
      this.createCurvedPanelGeometry(0.202, 0.048, 16, 0.005),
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
    const gatePlateMat = applyInteriorAOShader(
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
    const knobCapMat = applyInteriorAOShader(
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

    // Style A: CNC Billet 4-Column Exposed H-Gate & Mechanical Linkage (Pagani Utopia / GMA T.50 / Carrera GT / Ferrari SP3 / Lamborghini)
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
      gatePlateMat
    );
    gateTopPlate.rotation.x = -Math.PI / 2;
    gateTopPlate.position.y = GATE_Y;
    this.gatedPlateGroup.add(gateTopPlate);

    // 3 physical 3D machined chrome gate divider fingers at column midpoints (-0.028, 0.0, +0.028)
    const fingerGeo = this.trackGeo(new THREE.BoxGeometry(0.0095, 0.0055, 0.044));
    for (let i = 0; i < SHIFTER_COLUMNS.length - 1; i++) {
      const fx = (SHIFTER_COLUMNS[i] + SHIFTER_COLUMNS[i + 1]) * 0.5;
      for (const fz of [-0.036, 0.036]) {
        const finger = new THREE.Mesh(fingerGeo, this.chromeMat);
        finger.position.set(fx, GATE_Y + 0.0022, fz);
        this.gatedPlateGroup.add(finger);
      }
    }

    // Dedicated Reverse top-right CNC billet gate guard with subtle crimson warning stripe
    const reverseBlocker = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.017, 0.0058, 0.048)),
      this.metalTrimMat
    );
    reverseBlocker.position.set(SHIFTER_COLUMNS[3], GATE_Y + 0.0024, -0.032);
    const reverseBlockerStripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.015, 0.0014, 0.004)),
      lockoutRedMat
    );
    reverseBlockerStripe.position.set(0, 0.0032, 0.018);
    reverseBlocker.add(reverseBlockerStripe);
    this.gatedPlateGroup.add(reverseBlocker);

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

    // Forward-edge angled illuminated 4-column shift diagram bezel (Porsche GT3 / Aston / Luxury style)
    const legendHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.090, 0.011, 0.040)),
      this.metalTrimMat
    );
    legendHousing.position.set(0, GATE_Y + 0.0065, -0.068);
    legendHousing.rotation.x = 0.34;
    const legendPlate = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.082, 0.034)),
      gatePlateMat
    );
    legendPlate.rotation.x = -Math.PI / 2;
    legendPlate.position.y = 0.0062;
    legendHousing.add(legendPlate);
    this.bootedGaiterGroup.add(legendHousing);

    // Driver-facing left-bevel illuminated Gear & Shift-State Readout Pod (always visible across all gear throws)
    this.shifterBadgeCanvas = document.createElement('canvas');
    this.shifterBadgeCanvas.width = 256;
    this.shifterBadgeCanvas.height = 128;
    this.shifterBadgeCtx = this.shifterBadgeCanvas.getContext('2d')!;
    this.shifterBadgeTex = this.trackTex(
      new THREE.CanvasTexture(this.shifterBadgeCanvas)
    );
    this.shifterBadgeTex.colorSpace = THREE.SRGBColorSpace;
    this.shifterBadgeTex.anisotropy = 4;

    const badgePod = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.078, 0.016, 0.040)),
      this.metalTrimMat
    );
    badgePod.position.set(-0.095, GATE_Y + 0.014, 0.026);
    badgePod.rotation.set(0.26, -0.08, 0.08);
    const badgeFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.shifterBadgeTex,
      })
    );
    const badgeFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.070, 0.034)),
      badgeFaceMat
    );
    badgeFace.rotation.x = -Math.PI / 2;
    badgeFace.position.y = 0.0085;
    badgeFace.userData = {noShadow: true};
    badgeFace.xb = {pointerEvents: 'none'};
    badgePod.add(badgeFace);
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

    // Knob 1: Machined Sphere (Pagani / Ferrari SP3 / GMA T.50)
    const sphereG = this.knobShapeGroups.sphere;
    this.shifterPivot.add(sphereG);
    const sphereKnob = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.024, 24, 18)),
      this.shiftKnobMat
    );
    sphereKnob.position.y = 0.178;
    sphereKnob.scale.set(1, 1.08, 1);
    sphereG.add(sphereKnob);

    // Knob 2: Sculpted Beechwood / Motorsport Teardrop (Carrera GT / GT3 RS / 918)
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

    // Knob 3: Fighter-Jet Pistol Selector Grip (Lamborghini / McLaren / Valkyrie)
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

    // Knob 4: Faceted Luxury Crystal Crown (Rolls-Royce / Maybach)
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
      knobCapMat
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

    // Far-left aluminum dead-pedal footrest
    const footrest = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.072, 0.14, 0.012)),
      this.metalTrimMat
    );
    footrest.position.set(-0.26, 0.16, -0.66);
    footrest.rotation.x = -0.58;
    this.add(footrest);

    const makePedal = (
      pivot: THREE.Group,
      x: number,
      width: number,
      height: number,
      padMat: THREE.Material
    ) => {
      pivot.position.set(x, 0.42, -0.60);
      this.add(pivot);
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
      pivot.position.set(x, 0.905, -0.84);
      pivot.rotation.x = -0.95;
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

  applyCar(car: CarPreset): void {
    this.activeCar = car;
    const spec = getCarInteriorSpec(car);
    this.activeSpec = spec;

    this.bodyPaintMat.color.setHex(car.paintHex);
    this.upholsteryMat.color.setHex(spec.upholsteryHex);
    this.secondaryLeatherMat.color.setHex(spec.secondaryLeatherHex);
    this.seatBolsterMat.color.setHex(spec.upholsteryHex);
    this.seatBolsterMat.sheenColor
      .setHex(spec.upholsteryHex)
      .lerp(new THREE.Color(0xf8fafc), 0.35);

    const seatMaps =
      spec.seatPattern === 'quilted_diamond'
        ? this.seatQuiltedPbr
        : this.seatRibbedPbr;
    this.seatInsertMat.color.setHex(spec.secondaryLeatherHex);
    this.seatInsertMat.sheenColor
      .setHex(spec.secondaryLeatherHex)
      .lerp(new THREE.Color(0xf8fafc), 0.40);
    this.seatInsertMat.map = seatMaps.colorMap;
    this.seatInsertMat.normalMap = seatMaps.normalMap;
    this.seatInsertMat.roughnessMap = seatMaps.roughnessMap;
    this.seatInsertMat.sheen = spec.seatPattern === 'quilted_diamond' ? 0.58 : 0.42;
    this.seatInsertMat.roughness =
      spec.seatPattern === 'quilted_diamond' ? 0.72 : 0.84;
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

    // Swap inlay texture based on car's authentic interior material
    if (spec.trimKind === 'walnut') {
      this.trimInlayMat.map = this.walnutTex;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.16;
      this.trimInlayMat.metalness = 0.08;
      this.trimInlayMat.clearcoat = 0.95;
    } else if (spec.trimKind === 'forged_carbon') {
      this.trimInlayMat.map = this.forgedCarbonTex;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.28;
      this.trimInlayMat.metalness = 0.28;
      this.trimInlayMat.clearcoat = 0.78;
    } else if (spec.trimKind === 'titanium') {
      this.trimInlayMat.map = this.guillocheTex;
      this.trimInlayMat.color.setHex(spec.metalHex).multiplyScalar(0.84);
      this.trimInlayMat.roughness = 0.28;
      this.trimInlayMat.metalness = 0.78;
      this.trimInlayMat.clearcoat = 0.45;
    } else if (spec.trimKind === 'aluminum') {
      this.trimInlayMat.map = this.brushedMetalTex;
      this.trimInlayMat.color.setHex(spec.metalHex).multiplyScalar(0.72);
      this.trimInlayMat.roughness = 0.36;
      this.trimInlayMat.metalness = 0.68;
      this.trimInlayMat.clearcoat = 0.24;
    } else {
      this.trimInlayMat.map = this.carbonTex;
      this.trimInlayMat.color.setHex(0xffffff);
      this.trimInlayMat.roughness = 0.24;
      this.trimInlayMat.metalness = 0.32;
      this.trimInlayMat.clearcoat = 0.88;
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
    this.galleryGlassGroup.visible = spec.hasGalleryGlass;
    this.dualCowlArchGroup.visible = spec.dashArchitecture === 'dual_cowl';
    this.centerSpineYGroup.visible = spec.hasCenterSpineY;
    this.rollCageGroup.visible = spec.hasRollCage;
    this.starlightGroup.visible = spec.hasStarlightRoof;
    for (const strap of this.trackPullStrapGroups) {
      strap.visible = spec.hasTrackPullStraps;
    }

    this.lastDashDrawMs = 0;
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
    atmosphere?: EffectiveAtmosphere
  ): void {
    this.signalBlinkTime += dt;
    updateInteriorAOUniforms(this.aoSharedUniforms, this);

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
      dt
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
    const engagedSlot = SHIFTER_SLOTS[state.gear];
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
      this.shifterMechState.grindTimerSec > 0
    );

    const targetHbX = inputs.handbrake ? 0.34 : 0.02;
    this.handbrakePivot.rotation.x = THREE.MathUtils.damp(
      this.handbrakePivot.rotation.x,
      targetHbX,
      12,
      dt
    );

    // Flip-up starter cover opens smoothly once engine cranks/runs on Lamborghinis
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

    this.targetColorTmp.setHex(cabinLighting.dashBounceColorHex);
    this.dashBounceLight.color.lerp(this.targetColorTmp, lightBlend);
    this.dashBounceLight.intensity = THREE.MathUtils.damp(
      this.dashBounceLight.intensity,
      cabinLighting.dashBounceIntensity,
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

    this.targetColorTmp.setHex(functionalCue.fillColorHex);
    this.cabinAmbientFillLight.color.lerp(this.targetColorTmp, lightBlend);
    this.cabinAmbientFillLight.intensity = THREE.MathUtils.damp(
      this.cabinAmbientFillLight.intensity,
      functionalCue.fillIntensity,
      8.5,
      dt
    );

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
    if (this.activeSpec.hasStarlightRoof) {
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
      this.activeSpec.hasGalleryGlass ? cabinLighting.galleryGlowIntensity : 0,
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

    // 5. Windshield wipers during rain or snow
    if (weatherId === 'rain' || weatherId === 'snow') {
      const speed = weatherId === 'rain' ? 4.4 : 2.1;
      this.wiperPhase += dt * speed;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.05;
      this.wiperLeftPivot.rotation.z = sweep;
      this.wiperRightPivot.rotation.z = sweep;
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
    }

    // 6. Headlights intensity by background biome + weather
    const fallbackIntensity =
      weatherId === 'fog'
        ? 4.2
        : weatherId === 'rain' || weatherId === 'snow'
          ? 2.4
          : 0.4;
    const beamIntensity = headlightIntensity ?? fallbackIntensity;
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
        this.vrShiftText.text = 'Clutch Ready! Pick Gear (1–6 / Gear + / -)';
        this.vrShiftText.style.color = '#38bdf8';
      } else if (state.shiftSuggestion !== 'ok') {
        this.vrShiftText.text = `Shift ${state.shiftSuggestion === 'up' ? 'Up' : 'Down'} -> Hold Clutch, then ${GEAR_LABELS[state.recommendedGear]}`;
        this.vrShiftText.style.color = '#fbbf24';
      } else {
        this.vrShiftText.text = '1. Hold Clutch -> 2. Pick Gear -> 3. Release';
        this.vrShiftText.style.color = '#34d399';
      }
    }

    // 7. Redraw recessed curved P-OLED cluster, PHUD, infotainment screen, co-pilot OLED & chronometer (~24 Hz)
    const now = performance.now();
    if (now - this.lastDashDrawMs >= 42) {
      this.lastDashDrawMs = now;
      this.drawInstrumentCluster(state, inputs, car);
      this.drawPanoramicHud(state, inputs, car);
      this.drawInfotainmentScreen(state, inputs, weatherId, car);
      if (this.activeSpec.hasPassengerDisplay) {
        this.drawPassengerDisplay(state, inputs, car);
      }
      this.drawChronometer(state);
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
    const isFerrari = theme === 'ferrari';
    const isLuxury = theme === 'luxury';
    const isHorology = theme === 'pagani';
    const isBugatti = theme === 'bugatti';
    const isPorsche = theme === 'porsche';
    const isHyper = theme === 'hyper';

    ctx.fillStyle = isBugatti ? '#050914' : isHorology ? '#080b12' : '#060910';
    ctx.fillRect(0, 0, W, H);

    // Subtle perimeter bezel frame
    ctx.strokeStyle = isBugatti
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
      let lx = centerX - 156;
      for (const lamp of lamps) {
        ctx.fillStyle = lamp.active ? lamp.color : '#141c2c';
        ctx.beginPath();
        ctx.roundRect(lx, y, 56, 22, 5);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = lamp.active ? '#070a10' : '#475569';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(lamp.label, lx + 28, y + 11);
        lx += 64;
      }
    };

    const drawTurnSignals = (centerX: number, y: number, spread = 124) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillStyle =
        inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : '#1e293b';
      ctx.fillText('◀', centerX - spread, y);
      ctx.fillStyle =
        inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : '#1e293b';
      ctx.fillText('▶', centerX + spread, y);
    };

    if (isPorsche) {
      // --- PORSCHE SIGNATURE 5-RING CHRONO COCKPIT: Dominant Centered Tachometer ---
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
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('SPEED KM/H', lcx, lcy - 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 54px monospace';
      ctx.fillText(String(Math.round(state.speedKmh)), lcx, lcy + 2);
      ctx.fillStyle = state.inBiteZone ? '#10b981' : '#64748b';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(
        state.inBiteZone ? 'BITE ENGAGED' : `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
        lcx,
        lcy + 46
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
        ctx.font = 'bold 20px monospace';
        ctx.fillText(String(k), cx + Math.cos(a) * (r - 40), cy + Math.sin(a) * (r - 40));
      }

      const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAngle) * (r - 16), cy + Math.sin(needleAngle) * (r - 16));
      ctx.strokeStyle = spec.dialAccentHex;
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
      ctx.font = 'bold 44px monospace';
      ctx.fillText(GEAR_LABELS[state.gear], cx - (state.shiftSuggestion === 'ok' ? 0 : 12), cy + 58);
      if (state.shiftSuggestion !== 'ok') {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 18px monospace';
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
      drawTellTales(cx, 326);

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
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`${modePreset.shortLabel} · ${tech.layout}`, rcx, rcy - 52);

      const chronoPrimary =
        tech.maxBoostBar > 0
          ? `+${state.boostBar.toFixed(2)} BAR`
          : tech.hybridPeakKw > 0
            ? `SOC ${Math.round(state.batterySocPct)}%`
            : `OIL ${state.engineRunning ? '94°C' : '24°C'}`;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(chronoPrimary, rcx, rcy - 18);

      const chronoSecondary =
        state.activeAeroMode === 'AIRBRAKE'
          ? 'AIRBRAKE'
          : state.activeAeroMode === 'DRS'
            ? 'DRS OPEN'
            : state.activeAeroMode === 'GROUND_FAN'
              ? `FAN ${Math.round(state.downforceKg)}kg`
              : `${state.fuelRateL100Km.toFixed(1)} L/100`;
      ctx.fillStyle =
        state.activeAeroMode === 'AIRBRAKE'
          ? '#ef4444'
          : state.activeAeroMode === 'DRS'
            ? '#38bdf8'
            : '#34d399';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(chronoSecondary, rcx, rcy + 14);

      ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#94a3b8';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`BRK ${Math.round(state.brakeTempC)}°C · ${gradePct}%`, rcx, rcy + 46);

      const sheenGrad = ctx.createLinearGradient(0, 0, 0, 74);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(6, 6, W - 12, 74);

      this.dashTexture.needsUpdate = true;
      return;
    }

    if (isBugatti) {
      // --- BUGATTI TOURBILLON SWISS SAPPHIRE-TITANIUM SKELETONIZED WATCHMAKER CLUSTER ---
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

      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('TOURBILLON · RPM', lcx, lcy + 48);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 21px monospace';
      ctx.fillText(String(Math.round(state.rpm)), lcx, lcy + 75);

      // Center Horology Bridge: Speed, Gear & Tell-Tales
      const midX = 512;
      drawTurnSignals(midX, 42, 124);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText(car.shortName.toUpperCase(), midX, 34);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 78px Georgia, serif';
      ctx.fillText(String(Math.round(state.speedKmh)), midX, 118);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 15px sans-serif';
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
        ctx.font = 'bold 20px monospace';
        ctx.fillText(
          `${state.shiftSuggestion === 'up' ? '▲' : '▼'}${GEAR_LABELS[state.recommendedGear]}`,
          midX + 30,
          228
        );
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`ODO ${(state.distanceM / 1000).toFixed(2)} KM · ${gradePct}%`, midX, 294);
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
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`${modePreset.shortLabel} · ${tech.layout}`, rcx, rcy - 70);
      const hpOut = Math.round(car.powerHp * Math.max(0.08, torqueRatio));
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText(`${hpOut} HP`, rcx, rcy - 22);
      ctx.fillStyle = state.activeAeroMode === 'AIRBRAKE' ? '#f87171' : '#60a5fa';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(
        tech.maxBoostBar > 0
          ? `+${state.boostBar.toFixed(2)} BAR · ${state.activeAeroMode}`
          : `${state.activeAeroMode} · ${Math.round(state.downforceKg)}kg`,
        rcx,
        rcy + 24
      );
      ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#34d399';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`BRK ${Math.round(state.brakeTempC)}°C · ${state.fuelRateL100Km.toFixed(1)}L`, rcx, rcy + 58);

      const sheenGrad = ctx.createLinearGradient(0, 0, 0, 74);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(6, 6, W - 12, 74);

      this.dashTexture.needsUpdate = true;
      return;
    }

    // --- STANDARD / HOROLOGY / HYPER / FERRARI / LUXURY 3-ZONE LAYOUT ---
    const cx = 195;
    const cy = 186;
    const r = 136;
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    const sweep = endAngle - startAngle;

    if (isHyper) {
      // Fighter-Jet Angular Framing for Revuelto / McLaren / Koenigsegg / Valkyrie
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
    ctx.fillStyle = isFerrari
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
      ctx.strokeStyle = isFerrari ? 'rgba(15,23,42,0.28)' : '#1e293b';
      ctx.lineWidth = isLuxury ? 8 : 14;
      ctx.stroke();

      if (!isLuxury) {
        const ecoStart = startAngle + (car.optimalRpmLow / maxRpm) * sweep;
        const ecoEnd = startAngle + (car.optimalRpmHigh / maxRpm) * sweep;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 6, ecoStart, ecoEnd);
        ctx.strokeStyle = isFerrari ? '#15803d' : '#10b981';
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
          : isFerrari
            ? '#0f172a'
            : isHorology
              ? '#d4a373'
              : '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = isFerrari ? '#090d14' : isHorology ? '#f8fafc' : '#e2e8f0';
      ctx.font = isHorology ? 'bold 20px Georgia, serif' : 'bold 20px monospace';
      ctx.fillText(String(k), cx + Math.cos(a) * (r - 38), cy + Math.sin(a) * (r - 38));
    }

    // Watch / Tachometer Needle (with machined counterweight tail for horology & luxury)
    const needleAngle = startAngle + (rpmClamped / maxRpm) * sweep;
    ctx.beginPath();
    if (isHorology || isLuxury) {
      ctx.moveTo(cx - Math.cos(needleAngle) * 24, cy - Math.sin(needleAngle) * 24);
    } else {
      ctx.moveTo(cx, cy);
    }
    ctx.lineTo(cx + Math.cos(needleAngle) * (r - 16), cy + Math.sin(needleAngle) * (r - 16));
    ctx.strokeStyle = isFerrari
      ? '#dc2626'
      : state.rpm > car.redlineRpm - 300
        ? '#ef4444'
        : isHorology
          ? '#f8fafc'
          : spec.dialAccentHex;
    ctx.lineWidth = isHorology ? 4 : 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = isHorology ? '#d4a373' : '#cbd5e1';
    ctx.fill();

    ctx.fillStyle = isFerrari ? '#1e293b' : '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('RPM x1000', cx, cy + 48);
    ctx.fillStyle = isFerrari ? '#090d14' : '#f8fafc';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`${Math.round(state.rpm)}`, cx, cy + 76);

    // --- CENTER DISPLAY ---
    const midX = 512;
    drawTurnSignals(midX, 42, 118);

    ctx.fillStyle = isHorology ? '#d4a373' : '#64748b';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(car.shortName.toUpperCase(), midX, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = isHorology ? 'bold 80px Georgia, serif' : 'bold 84px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), midX, 118);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 16px sans-serif';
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
    ctx.roundRect(midX - 54, 190, 108, 78, isHyper ? 2 : 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.gear === -1 ? '#f59e0b' : spec.dialAccentHex;
    ctx.font = 'bold 52px monospace';
    ctx.fillText(
      GEAR_LABELS[state.gear],
      midX - (state.shiftSuggestion === 'ok' ? 0 : 12),
      232
    );

    if (state.shiftSuggestion !== 'ok') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        midX + 32,
        232
      );
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(
      `ODO ${(state.distanceM / 1000).toFixed(2)} KM  ·  GRADE ${gradePct}%`,
      midX,
      298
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
    } else if (isLuxury) {
      // Authentic Rolls-Royce / Luxury "POWER RESERVE %" Gauge with physical watch needle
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
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(
      `${modePreset.shortLabel} · ${tech.layout}${tech.rearWheelSteerDeg > 0 ? ' · RWS' : ''}`,
      rcx,
      rcy - 72
    );

    const rightDialHero =
      tech.maxBoostBar > 0
        ? `+${state.boostBar.toFixed(2)}b`
        : tech.hybridPeakKw > 0
          ? `${Math.round(state.batterySocPct)}%`
          : `${Math.round((1 - torqueRatio * 0.65) * 100)}%`;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(rightDialHero, rcx, rcy - 24);

    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(tech.hybridPeakKw > 0 ? 'e-MGU' : 'AERO', rcx - 76, rcy + 30);
    ctx.fillStyle =
      tech.hybridPeakKw > 0
        ? state.hybridPowerKw < -2
          ? '#34d399'
          : '#38bdf8'
        : state.activeAeroMode === 'AIRBRAKE'
          ? '#ef4444'
          : '#e2e8f0';
    ctx.fillText(
      tech.hybridPeakKw > 0
        ? state.hybridPowerKw < -2
          ? `REGEN ${Math.round(Math.abs(state.hybridPowerKw))}kW`
          : `+${Math.round(state.hybridPowerKw)}kW`
        : state.activeAeroMode === 'GROUND_FAN'
          ? `FAN ${Math.round(state.downforceKg)}kg`
          : state.activeAeroMode,
      rcx - 28,
      rcy + 30
    );

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('BRK', rcx - 76, rcy + 56);
    ctx.fillStyle = state.brakeTempC > 650 ? '#f87171' : '#34d399';
    ctx.fillText(`${Math.round(state.brakeTempC)}°C`, rcx - 34, rcy + 56);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('FUEL', rcx - 76, rcy + 82);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${state.fuelRateL100Km.toFixed(1)} L`, rcx - 34, rcy + 82);

    const sheenGrad = ctx.createLinearGradient(0, 0, 0, 74);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(6, 6, W - 12, 74);

    this.dashTexture.needsUpdate = true;
  }

  private drawPanoramicHud(
    state: DrivetrainState,
    inputs: ControlInputs,
    car: CarPreset = DEFAULT_CAR
  ): void {
    const ctx = this.phudCtx;
    const W = 1024;
    const H = 128;
    const spec = this.activeSpec;
    const accent = this.phudAccentHexStr || spec.dialAccentHex;
    const blinkOn = Math.floor(this.signalBlinkTime * 2.4) % 2 === 0;

    ctx.clearRect(0, 0, W, H);

    // Subtle glass-projection top & bottom horizon hairlines
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillRect(28, 6, W - 56, 2);
    ctx.fillRect(28, H - 8, W - 56, 2);

    // Left Zone: Turn signal + Drive Mode / Clutch Bite Readiness
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = inputs.turnSignal === 'left' && blinkOn ? '#22c55e' : 'rgba(148, 163, 184, 0.25)';
    ctx.fillText('◀', 36, 62);

    const tech = getVehicleTechProfile(car.id);
    const modeLabel = DRIVE_MODE_PRESETS[state.driveMode].shortLabel;
    const modeColor =
      state.driveMode === 'track'
        ? '#f59e0b'
        : state.driveMode === 'comfort'
          ? '#34d399'
          : accent;
    ctx.fillStyle =
      state.driveMode === 'track'
        ? 'rgba(245, 158, 11, 0.2)'
        : state.driveMode === 'comfort'
          ? 'rgba(16, 185, 129, 0.18)'
          : 'rgba(56, 189, 248, 0.18)';
    ctx.beginPath();
    ctx.roundRect(82, 24, 114, 30, 8);
    ctx.fill();
    ctx.fillStyle = modeColor;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(modeLabel, 94, 40);

    // Compact live Powertrain / Aero status badge beside drive mode
    const phudTechText =
      state.activeAeroMode === 'AIRBRAKE'
        ? 'AIRBRAKE'
        : state.activeAeroMode === 'DRS'
          ? 'DRS OPEN'
          : tech.maxBoostBar > 0
            ? `+${state.boostBar.toFixed(1)} BAR`
            : tech.hybridPeakKw > 0
              ? state.hybridPowerKw < -2
                ? 'HYB REGEN'
                : `SOC ${Math.round(state.batterySocPct)}%`
              : state.activeAeroMode === 'GROUND_FAN'
                ? 'FAN ON'
                : tech.layout;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(202, 24, 108, 30, 8);
    ctx.fill();
    ctx.fillStyle =
      state.activeAeroMode === 'AIRBRAKE'
        ? '#f87171'
        : state.activeAeroMode === 'DRS'
          ? '#38bdf8'
          : '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(phudTechText, 212, 40);

    // Clutch bite-point arc bar
    const biteRatio = Math.max(0, Math.min(1, state.biteHapticStrength));
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.fillRect(82, 72, 180, 12);
    ctx.fillStyle = state.inBiteZone ? '#10b981' : '#38bdf8';
    ctx.fillRect(82, 72, Math.max(0.04, biteRatio) * 180, 12);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      state.inBiteZone ? 'CLUTCH IN BITE ZONE' : `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
      82,
      100
    );

    // Center Zone: Primary Speed + Gear Box + Shift Prompt + Panoramic RPM Ribbon
    const cx = W * 0.5;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), cx - 18, 52);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('KM/H', cx - 10, 64);

    // Active Gear pill
    ctx.fillStyle = state.gear === -1 ? 'rgba(245, 158, 11, 0.25)' : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = state.lastShiftQuality === 'grind' ? '#ef4444' : accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx + 58, 22, 66, 58, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.gear === -1 ? '#fbbf24' : accent;
    ctx.font = 'bold 38px monospace';
    ctx.fillText(GEAR_LABELS[state.gear], cx + 91, 52);

    if (state.shiftSuggestion !== 'ok') {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(
        state.shiftSuggestion === 'up'
          ? `▲${GEAR_LABELS[state.recommendedGear]}`
          : `▼${GEAR_LABELS[state.recommendedGear]}`,
        cx + 134,
        52
      );
    }

    // Horizontal Panoramic RPM Ribbon across center lower band
    const rpmW = 340;
    const rpmX = cx - rpmW * 0.5;
    const rpmRatio = Math.max(0, Math.min(1, state.rpm / Math.max(1000, car.maxRpm)));
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.fillRect(rpmX, 94, rpmW, 14);
    ctx.fillStyle =
      rpmRatio > 0.88 ? '#ef4444' : rpmRatio > 0.74 ? '#f59e0b' : accent;
    ctx.fillRect(rpmX, 94, rpmRatio * rpmW, 14);

    // Right Zone: ADAS Lane-Keep Graphic + Grade + Turn Signal Right
    const rx = W - 268;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, 100);
    ctx.lineTo(rx + 28, 32);
    ctx.moveTo(rx + 96, 100);
    ctx.lineTo(rx + 68, 32);
    ctx.stroke();

    // Driver ego chevron inside ADAS lane corridor
    ctx.fillStyle = state.stalled ? '#ef4444' : '#34d399';
    ctx.beginPath();
    ctx.moveTo(rx + 48, 56);
    ctx.lineTo(rx + 36, 84);
    ctx.lineTo(rx + 48, 78);
    ctx.lineTo(rx + 60, 84);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = state.stalled ? '#ef4444' : '#cbd5e1';
    ctx.font = 'bold 16px monospace';
    const gradePct = (Math.tan(state.roadGradeRad) * 100).toFixed(1);
    ctx.fillText(
      state.stalled
        ? 'STALLED'
        : !state.engineRunning
          ? 'IGNITION OFF'
          : `GRADE ${gradePct}%`,
      rx + 112,
      50
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${Math.round(state.rpm)} RPM`, rx + 112, 80);

    ctx.textAlign = 'right';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = inputs.turnSignal === 'right' && blinkOn ? '#22c55e' : 'rgba(148, 163, 184, 0.25)';
    ctx.fillText('▶', W - 36, 62);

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

    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, W, H);

    // Subtle accent top trace
    ctx.fillStyle = spec.dialAccentHex;
    ctx.fillRect(10, 6, W - 20, 2);

    // Left: Speed telemetry
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(String(Math.round(state.speedKmh)), 18, 46);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('KM/H · CO-PILOT', 18, 76);

    // Center: Engaged Gear pill
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(128, 18, 52, 58, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.gear === -1 ? '#f59e0b' : spec.dialAccentHex;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(GEAR_LABELS[state.gear], 154, 48);

    const tech = getVehicleTechProfile(car.id);
    // Right: Performance load bar & car telemetry
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(
      `${car.shortName.toUpperCase()} · ${DRIVE_MODE_PRESETS[state.driveMode].shortLabel}`,
      196,
      30
    );

    const powerLoad = Math.min(1, Math.max(0.05, inputs.throttle * 0.7 + (state.rpm / Math.max(1000, car.maxRpm)) * 0.3));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(196, 46, 168, 12);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.fillRect(196, 46, powerLoad * 168, 12);

    const rightSub =
      tech.maxBoostBar > 0
        ? `+${state.boostBar.toFixed(1)}b`
        : tech.hybridPeakKw > 0
          ? `${Math.round(state.batterySocPct)}% SoC`
          : `${car.powerHp} HP`;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`${Math.round(state.rpm)} RPM · ${rightSub}`, 196, 74);

    const pSheen = ctx.createLinearGradient(0, 0, 0, 28);
    pSheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    pSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = pSheen;
    ctx.fillRect(0, 0, W, 28);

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

    ctx.fillStyle = '#070b13';
    ctx.fillRect(0, 0, W, H);

    // 2025-2026 SDV Status Header bar + adaptive mode pill
    ctx.fillStyle = '#101726';
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = spec.dialAccentHex;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${spec.cabinLabel} · ${tech.layout}`, 18, 28);

    ctx.textAlign = 'right';
    ctx.fillStyle =
      state.driveMode === 'track'
        ? '#f59e0b'
        : state.driveMode === 'comfort'
          ? '#34d399'
          : '#38bdf8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${modeLabel} · ${weatherId.toUpperCase()}`, W - 18, 28);

    // Left Card: Mini Navigation + ADAS Lane Corridor (rounded 2026 card UI)
    ctx.fillStyle = '#0d1524';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, 56, 232, 174, 12);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(132, 224);
    ctx.quadraticCurveTo(132, 130, 178, 72);
    ctx.stroke();

    ctx.strokeStyle = spec.dialAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(132, 224);
    ctx.quadraticCurveTo(132, 130, 178, 72);
    ctx.stroke();

    // Ego arrow + ADAS radar arcs
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(132, 178, 28, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(132, 172);
    ctx.lineTo(122, 194);
    ctx.lineTo(132, 189);
    ctx.lineTo(142, 194);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('3D NAV · ADAS RADAR', 26, 78);

    // Right Card: Drive Telemetry & Clutch Bite Meter
    ctx.fillStyle = '#0d1524';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(264, 56, 232, 174, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('POWERTRAIN TELEMETRY', 278, 78);

    const drawMiniBar = (label: string, val: number, y: number, color: string) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(label, 278, y);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(278, y + 6, 198, 10, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(278, y + 6, Math.max(0.02, Math.min(1, val)) * 198, 10, 4);
      ctx.fill();
    };

    drawMiniBar(
      `CLUTCH ${Math.round(inputs.clutchDepressed * 100)}%`,
      inputs.clutchDepressed,
      104,
      state.inBiteZone ? '#10b981' : '#38bdf8'
    );
    drawMiniBar(
      `THROTTLE ${Math.round(inputs.throttle * 100)}%`,
      inputs.throttle,
      144,
      '#22c55e'
    );
    drawMiniBar(
      `BRAKE ${Math.round(inputs.brake * 100)}% · ${Math.round(state.brakeTempC)}°C`,
      inputs.brake,
      176,
      state.brakeTempC > 650 ? '#f97316' : '#ef4444'
    );

    ctx.textAlign = 'left';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle =
      state.activeAeroMode === 'AIRBRAKE'
        ? '#f87171'
        : state.activeAeroMode === 'DRS'
          ? '#38bdf8'
          : '#34d399';
    const infoTechLine =
      tech.maxBoostBar > 0
        ? `BOOST +${state.boostBar.toFixed(2)}b · AERO ${state.activeAeroMode}`
        : tech.hybridPeakKw > 0
          ? `e-MGU ${state.hybridPowerKw >= 0 ? '+' : ''}${Math.round(state.hybridPowerKw)}kW · SOC ${Math.round(state.batterySocPct)}%`
          : `AERO ${state.activeAeroMode} · ${Math.round(state.downforceKg)}kg DF`;
    ctx.fillText(infoTechLine, 278, 217);

    // Bottom Climate & Ambient Status Bar
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(16, 240, 480, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(state.tcsEnabled ? 'TCS ON' : 'TCS OFF', 30, 268);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${car.engineLabel.toUpperCase()}  ·  ${state.engineRunning ? 'ACTIVE' : 'STANDBY'}`,
      256,
      267
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = state.autoRevMatchEnabled ? '#38bdf8' : '#64748b';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(state.autoRevMatchEnabled ? 'REV ON' : 'REV OFF', W - 30, 268);

    const infoSheen = ctx.createLinearGradient(0, 0, 0, 62);
    infoSheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
    infoSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = infoSheen;
    ctx.fillRect(0, 0, W, 62);

    this.infoTexture.needsUpdate = true;
  }

  private drawChronometer(state: DrivetrainState): void {
    const ctx = this.chronoCtx;
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;

    ctx.fillStyle = '#0d1118';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();

    // Ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
      ctx.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110);
      ctx.strokeStyle = i % 3 === 0 ? '#f8fafc' : '#64748b';
      ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
      ctx.stroke();
    }

    // Sweeping second hand driven by session time + clock hands
    const secA = (this.signalBlinkTime * (Math.PI * 2)) / 60 - Math.PI / 2;
    const minA = ((Date.now() / 60000) % 60) * ((Math.PI * 2) / 60) - Math.PI / 2;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(minA) * 72, cy + Math.sin(minA) * 72);
    ctx.stroke();

    ctx.strokeStyle = state.engineRunning
      ? this.activeSpec.dialAccentHex
      : '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(secA) * 94, cy + Math.sin(secA) * 94);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    this.chronoTexture.needsUpdate = true;
  }

  private drawShifterBadge(
    gear: Gear,
    clutchIn: boolean,
    isGrind: boolean
  ): void {
    const accent = this.activeSpec.dialAccentHex;
    const key = `${gear}|${clutchIn ? 1 : 0}|${isGrind ? 1 : 0}|${accent}`;
    if (key === this.lastShifterBadgeKey) return;
    this.lastShifterBadgeKey = key;

    const ctx = this.shifterBadgeCtx;
    const W = 256;
    const H = 128;

    ctx.fillStyle = isGrind ? '#2a090d' : '#090e18';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isGrind
      ? '#ef4444'
      : gear === -1
        ? '#f43f5e'
        : gear === 0
          ? '#10b981'
          : accent;
    ctx.lineWidth = 4;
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
    ctx.font = '800 76px "Oxanium", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(GEAR_LABELS[gear], 66, 66);

    // Mini 4-column H-gate diagram on right half showing active slot
    const cols = [142, 168, 194, 220];
    const topY = 36;
    const midY = 58;
    const botY = 80;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cols[0], midY);
    ctx.lineTo(cols[3], midY);
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(cols[i], topY);
      ctx.lineTo(cols[i], botY);
    }
    ctx.moveTo(cols[3], midY);
    ctx.lineTo(cols[3], botY);
    ctx.stroke();

    const dotMap: Record<Gear, [number, number]> = {
      1: [cols[0], topY],
      2: [cols[0], botY],
      3: [cols[1], topY],
      4: [cols[1], botY],
      5: [cols[2], topY],
      6: [cols[2], botY],
      [-1]: [cols[3], botY],
      0: [(cols[1] + cols[2]) * 0.5, midY],
    };
    const [dx, dy] = dotMap[gear];
    ctx.fillStyle = gearColor;
    ctx.beginPath();
    ctx.arc(dx, dy, 7, 0, Math.PI * 2);
    ctx.fill();

    // Bottom status tag
    ctx.fillStyle = isGrind
      ? '#fca5a5'
      : clutchIn
        ? '#34d399'
        : '#94a3b8';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      isGrind ? 'GRIND!' : clutchIn ? 'CLUTCH' : 'GEAR',
      180,
      108
    );

    this.shifterBadgeTex.needsUpdate = true;
  }

  dispose(): void {
    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    for (const t of this.disposableTextures) t.dispose();
  }
}
