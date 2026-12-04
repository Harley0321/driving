import * as THREE from 'three';
import {
  TIRE_TYPE_SPECS,
  getCarPaintFinishSpec,
  getDefaultCarPaintSelection,
  normalizePaintHex,
  resolveRimMaterialSpec,
  type CarBodyDesignSelection,
  type CarPaintSelection,
  type CarWheelSelection,
} from '../sim/carCustomization';
import type {ResolvedGraphicsTier} from '../sim/drivingSettings';
import type {
  BackgroundId,
  CarPreset,
  ControlInputs,
  DrivetrainState,
  WeatherId,
} from '../types';
import {
  applyCarSurfaceWeatheringShader,
  createBrakeRotorTexture,
  createBrushedAluminumTexture,
  createCarPaintOrangePeelNormalMap,
  createCarWeatherUniforms,
  createCarbonWeaveTexture,
  createForgedCarbonTexture,
  createHeadlightPoolTexture,
  createTireSidewallTexture,
  resolveCarWeatherSurfaceState,
  updateCarWeatherUniforms,
  type CarWeatherSurfaceUniforms,
} from './materials';
import {
  computeCarGeometrySignature,
  computeShowroomLightingProfile,
  getShowroomSpecForCar,
} from './ShowroomCarStage';
import {
  buildShowroomCarGeometries,
  buildWheelArchetype,
  computeWheelMountHalfTrack,
  getAxleWheelDimensions,
  getMountedWheelRadiusM,
  type TrafficCarSpec,
} from './trafficCars';
import type {EffectiveAtmosphere} from './backgrounds';

function createRoadContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Outer soft penumbra blob under the full chassis silhouette
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(0.92, 1.32);
  const outerGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 96);
  outerGrad.addColorStop(0.0, 'rgba(2, 6, 14, 0.86)');
  outerGrad.addColorStop(0.45, 'rgba(2, 6, 14, 0.56)');
  outerGrad.addColorStop(0.78, 'rgba(2, 6, 14, 0.18)');
  outerGrad.addColorStop(1.0, 'rgba(2, 6, 14, 0.0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();

  // Denser underbody core directly beneath floorpan & sills
  ctx.scale(0.8, 0.88);
  const coreGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 82);
  coreGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.52)');
  coreGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.24)');
  coreGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Four subtle wheel contact patch anchors
  for (const wx of [size * 0.24, size * 0.76]) {
    for (const wz of [size * 0.22, size * 0.78]) {
      const wheelGrad = ctx.createRadialGradient(wx, wz, 2, wx, wz, 28);
      wheelGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.42)');
      wheelGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.16)');
      wheelGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = wheelGrad;
      ctx.beginPath();
      ctx.arc(wx, wz, 28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface WheelRigEntry {
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
  radiusM: number;
  isFront: boolean;
}

export class PlayerCarRig extends THREE.Group {
  private isSoftwareGl: boolean;
  private activeTier: ResolvedGraphicsTier = 'high';
  private carWeatherUniforms: CarWeatherSurfaceUniforms = createCarWeatherUniforms();

  private activeCarGroup: THREE.Group | null = null;
  private sprungBodyGroup: THREE.Group | null = null;
  private activeBuildKey = '';
  private activeGeometries: THREE.BufferGeometry[] = [];
  private activeMaterials: THREE.Material[] = [];
  private wheelEntries: WheelRigEntry[] = [];
  private wheelShadowMeshes: THREE.Mesh[] = [];

  private activeHeadMat: THREE.MeshStandardMaterial | null = null;
  private activeTailMat: THREE.MeshStandardMaterial | null = null;
  private activeLeftSignalMat: THREE.MeshStandardMaterial | null = null;
  private activeRightSignalMat: THREE.MeshStandardMaterial | null = null;
  private shadowMat: THREE.MeshBasicMaterial | null = null;
  private headBeamPoolMesh: THREE.Mesh | null = null;
  private headBeamPoolMat: THREE.MeshBasicMaterial | null = null;
  private headlightBeamLeft: THREE.SpotLight | null = null;
  private headlightBeamRight: THREE.SpotLight | null = null;

  private sharedTexturesInitialized = false;
  private carbonTex: THREE.CanvasTexture | null = null;
  private forgedCarbonTex: THREE.CanvasTexture | null = null;
  private brushedAlumTex: THREE.DataTexture | null = null;
  private orangePeelNormalTex: THREE.DataTexture | null = null;
  private tireTex: THREE.CanvasTexture | null = null;
  private rotorTex: THREE.CanvasTexture | null = null;
  private contactShadowTex: THREE.CanvasTexture | null = null;
  private headlightPoolTex: THREE.CanvasTexture | null = null;
  private shadowPlaneGeo: THREE.PlaneGeometry | null = null;
  private beamPoolGeo: THREE.PlaneGeometry | null = null;

  private lastWeatherId: WeatherId | null = null;
  private lastBackgroundId: BackgroundId | null = null;
  private signalBlinkPhase = 0;
  private readonly _tmpWhite = new THREE.Color(0xffffff);

  constructor(isSoftwareGl: boolean) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.name = 'Player Exterior Car Rig';
    // Track ribbon road top sits at y = 0.02 in RoadWorld relative space
    this.position.set(0, 0.02, 0);
  }

  private ensureSharedResources(): void {
    if (this.sharedTexturesInitialized) return;
    this.sharedTexturesInitialized = true;
    this.carbonTex = createCarbonWeaveTexture(4);
    this.forgedCarbonTex = createForgedCarbonTexture();
    this.brushedAlumTex = createBrushedAluminumTexture(4);
    this.orangePeelNormalTex = createCarPaintOrangePeelNormalMap(4);
    this.tireTex = createTireSidewallTexture();
    this.rotorTex = createBrakeRotorTexture();
    this.contactShadowTex = createRoadContactShadowTexture();
    if (typeof document !== 'undefined') {
      this.headlightPoolTex = createHeadlightPoolTexture();
    }
    this.shadowPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.shadowPlaneGeo.rotateX(-Math.PI / 2);
    this.beamPoolGeo = new THREE.PlaneGeometry(3.4, 5.2);
    this.beamPoolGeo.rotateX(-Math.PI / 2);

    this.headlightBeamLeft = new THREE.SpotLight(0xfff4d6, 0, 48, 0.56, 0.52, 1.35);
    this.headlightBeamLeft.position.set(-0.62, 0.66, -1.9);
    this.headlightBeamLeft.target.position.set(-0.4, 0.08, -24);
    this.add(this.headlightBeamLeft, this.headlightBeamLeft.target);

    this.headlightBeamRight = new THREE.SpotLight(0xfff4d6, 0, 48, 0.56, 0.52, 1.35);
    this.headlightBeamRight.position.set(0.62, 0.66, -1.9);
    this.headlightBeamRight.target.position.set(0.4, 0.08, -24);
    this.add(this.headlightBeamRight, this.headlightBeamRight.target);
  }

  public setGraphicsProfile(tier: ResolvedGraphicsTier): void {
    this.activeTier = tier;
    const castWheelShadows = tier === 'high' || tier === 'ultra';
    for (const mesh of this.wheelShadowMeshes) {
      mesh.castShadow = castWheelShadows;
    }
    if (this.shadowMat) {
      this.shadowMat.opacity = tier === 'low' ? 0.88 : 0.78;
    }
  }

  private clearCarMeshes(): void {
    if (this.activeCarGroup) {
      this.remove(this.activeCarGroup);
      this.activeCarGroup = null;
    }
    this.sprungBodyGroup = null;
    this.wheelEntries = [];
    this.wheelShadowMeshes = [];
    this.activeHeadMat = null;
    this.activeTailMat = null;
    this.activeLeftSignalMat = null;
    this.activeRightSignalMat = null;
    this.shadowMat = null;
    this.headBeamPoolMesh = null;
    this.headBeamPoolMat = null;

    for (const geo of this.activeGeometries) {
      geo.dispose();
    }
    this.activeGeometries = [];
    for (const mat of this.activeMaterials) {
      mat.dispose();
    }
    this.activeMaterials = [];
  }

  private resolveRimAppearance(
    car: CarPreset,
    spec: TrafficCarSpec,
    customWheels?: Partial<CarWheelSelection>
  ) {
    if (customWheels?.rimColorPreset || customWheels?.rimColorHex !== undefined) {
      return resolveRimMaterialSpec({
        rimColorPreset: customWheels.rimColorPreset ?? 'custom',
        rimColorHex: customWheels.rimColorHex ?? 0xdbe2ea,
      });
    }
    const isLumiere = car.id === 'bellerive_lumiere';
    return {
      colorHex: isLumiere ? 0xc2ccd9 : spec.darkChrome ? 0x94a3b8 : 0xdbe2ea,
      roughness: isLumiere ? 0.16 : 0.14,
      metalness: isLumiere ? 0.94 : 0.93,
      clearcoat: 0.35,
      envMapIntensity: isLumiere ? 1.65 : 1.45,
    };
  }

  public applyCar(
    car: CarPreset,
    customDesign?: Partial<CarBodyDesignSelection>,
    customPaint?: Partial<CarPaintSelection>,
    customWheels?: Partial<CarWheelSelection>
  ): void {
    this.ensureSharedResources();
    const spec = getShowroomSpecForCar(car, customDesign, customWheels);
    const defaultPaint = getDefaultCarPaintSelection(car);
    const resolvedPaint: CarPaintSelection = {
      colorHex: normalizePaintHex(customPaint?.colorHex, defaultPaint.colorHex),
      finish: customPaint?.finish ?? defaultPaint.finish,
    };
    const rimSpec = this.resolveRimAppearance(car, spec, customWheels);
    const geoSig = computeCarGeometrySignature(car, spec);
    const buildKey = `${geoSig}|${resolvedPaint.colorHex}|${resolvedPaint.finish}|${rimSpec.colorHex}|${this.activeTier}`;
    if (buildKey === this.activeBuildKey && this.activeCarGroup) {
      return;
    }

    this.activeBuildKey = buildKey;
    this.clearCarMeshes();

    const showroomGeos = buildShowroomCarGeometries(spec);
    const {geoSet, forgedCarbonGeo, brushedAluminumGeo} = showroomGeos;
    this.activeGeometries.push(
      geoSet.bodyGeo,
      geoSet.glassGeo,
      geoSet.trimGeo,
      geoSet.chromeGeo,
      geoSet.headlightGeo,
      geoSet.taillightGeo,
      geoSet.leftSignalGeo,
      geoSet.rightSignalGeo
    );
    if (forgedCarbonGeo) this.activeGeometries.push(forgedCarbonGeo);
    if (brushedAluminumGeo) this.activeGeometries.push(brushedAluminumGeo);

    const frontDim = getAxleWheelDimensions(spec, 'front');
    const rearDim = getAxleWheelDimensions(spec, 'rear');
    const wheelOpts =
      spec.tireType || spec.rimSize
        ? {tireType: spec.tireType, rimSize: spec.rimSize}
        : undefined;
    const frontWheelGeos = buildWheelArchetype(
      frontDim.radiusM,
      frontDim.widthM,
      spec.wheelStyle,
      wheelOpts
    );
    const rearWheelGeos = buildWheelArchetype(
      rearDim.radiusM,
      rearDim.widthM,
      spec.wheelStyle,
      wheelOpts
    );
    for (const wg of [frontWheelGeos, rearWheelGeos]) {
      this.activeGeometries.push(wg.tireGeo, wg.rimGeo, wg.brakeGeo, wg.caliperGeo);
    }

    const paintSpec = getCarPaintFinishSpec(resolvedPaint.finish);
    const isLumiere = car.id === 'bellerive_lumiere';
    const sheenColor = new THREE.Color(resolvedPaint.colorHex).lerp(this._tmpWhite, 0.55);
    const bodyMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: resolvedPaint.colorHex,
          roughness: paintSpec.softwareRoughness,
          metalness: paintSpec.softwareMetalness,
          envMapIntensity: paintSpec.envMapIntensity,
        })
      : new THREE.MeshPhysicalMaterial({
          color: resolvedPaint.colorHex,
          roughness: paintSpec.roughness,
          metalness: paintSpec.metalness,
          clearcoat: paintSpec.clearcoat,
          clearcoatRoughness: paintSpec.clearcoatRoughness,
          clearcoatNormalMap: this.activeTier === 'low' ? null : this.orangePeelNormalTex,
          clearcoatNormalScale: new THREE.Vector2(
            paintSpec.clearcoatNormalScale,
            paintSpec.clearcoatNormalScale
          ),
          iridescence: paintSpec.iridescence,
          iridescenceIOR: paintSpec.iridescenceIOR,
          sheen: paintSpec.sheen,
          sheenRoughness: paintSpec.sheenRoughness,
          sheenColor,
          envMapIntensity: paintSpec.envMapIntensity,
        });

    const glassMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x060b16,
          roughness: 0.05,
          metalness: 0.45,
          envMapIntensity: 1.75,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x060b16,
          roughness: 0.035,
          metalness: 0.18,
          ior: 1.52,
          clearcoat: 1.0,
          clearcoatRoughness: 0.025,
          envMapIntensity: 2.05,
          transparent: true,
          opacity: 0.60,
          depthWrite: false,
        });

    const useForgedCarbonTrim = car.category === 'Hypercar';
    const trimMat = new THREE.MeshStandardMaterial({
      color: isLumiere ? 0x10141c : useForgedCarbonTrim ? 0x262b35 : 0x161b26,
      map: isLumiere ? null : useForgedCarbonTrim ? this.forgedCarbonTex : this.carbonTex,
      roughness: isLumiere ? 0.34 : useForgedCarbonTrim ? 0.40 : 0.48,
      metalness: isLumiere ? 0.26 : 0.34,
      envMapIntensity: isLumiere ? 0.95 : 1.0,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: spec.darkChrome ? 0x64748b : 0xe2e8f0,
      roughness: spec.darkChrome ? 0.18 : 0.09,
      metalness: 0.96,
      envMapIntensity: spec.darkChrome ? 1.25 : 1.55,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xdbeafe),
      emissiveIntensity: 2.2,
      roughness: 0.08,
    });
    this.activeHeadMat = headMat;

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xff3430),
      emissiveIntensity: 1.5,
      roughness: 0.16,
    });
    this.activeTailMat = tailMat;

    const tireTypeSpec = spec.tireType ? TIRE_TYPE_SPECS[spec.tireType] : null;
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      map: this.tireTex,
      roughnessMap: this.tireTex,
      bumpMap: this.tireTex,
      bumpScale: tireTypeSpec ? tireTypeSpec.bumpScale : 0.008,
      roughness: tireTypeSpec ? tireTypeSpec.roughness : 0.86,
      metalness: tireTypeSpec ? tireTypeSpec.metalness : 0.04,
    });
    if (!this.isSoftwareGl && this.activeTier !== 'low') {
      applyCarSurfaceWeatheringShader(bodyMat, 'body', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(trimMat, 'trim', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(tireMat, 'tire', this.carWeatherUniforms);
    }

    const rimMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: rimSpec.colorHex,
          roughness: rimSpec.roughness,
          metalness: rimSpec.metalness,
          envMapIntensity: rimSpec.envMapIntensity,
        })
      : new THREE.MeshPhysicalMaterial({
          color: rimSpec.colorHex,
          roughness: rimSpec.roughness,
          metalness: rimSpec.metalness,
          clearcoat: rimSpec.clearcoat,
          clearcoatRoughness: 0.08,
          envMapIntensity: rimSpec.envMapIntensity,
        });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      map: this.rotorTex,
      roughnessMap: this.rotorTex,
      roughness: 0.28,
      metalness: 0.9,
      envMapIntensity: 1.4,
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: spec.caliperHex,
      roughness: 0.18,
      metalness: 0.62,
      envMapIntensity: 1.35,
    });

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      color: 0xffffff,
      transparent: true,
      opacity: this.activeTier === 'low' ? 0.88 : 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.shadowMat = shadowMat;
    const beamPoolMat = new THREE.MeshBasicMaterial({
      map: this.headlightPoolTex,
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.headBeamPoolMat = beamPoolMat;

    const leftSignalMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xff8c00,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.1,
    });
    const rightSignalMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xff8c00,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.1,
    });
    this.activeLeftSignalMat = leftSignalMat;
    this.activeRightSignalMat = rightSignalMat;

    this.activeMaterials.push(
      bodyMat,
      glassMat,
      trimMat,
      chromeMat,
      headMat,
      tailMat,
      leftSignalMat,
      rightSignalMat,
      tireMat,
      rimMat,
      rotorMat,
      caliperMat,
      shadowMat,
      beamPoolMat
    );

    const carGroup = new THREE.Group();
    const sprungBody = new THREE.Group();
    this.sprungBodyGroup = sprungBody;
    carGroup.add(sprungBody);

    const lightProfile = computeShowroomLightingProfile(car, spec);
    if (this.shadowPlaneGeo) {
      const contactShadow = new THREE.Mesh(this.shadowPlaneGeo, shadowMat);
      contactShadow.position.y = 0.004;
      contactShadow.scale.set(lightProfile.shadowScaleX, 1, lightProfile.shadowScaleZ);
      contactShadow.renderOrder = 2;
      carGroup.add(contactShadow);
    }

    if (this.beamPoolGeo) {
      const poolMesh = new THREE.Mesh(this.beamPoolGeo, beamPoolMat);
      poolMesh.position.set(0, 0.008, -spec.lengthM * 0.5 - 2.35);
      poolMesh.renderOrder = 3;
      poolMesh.visible = false;
      this.headBeamPoolMesh = poolMesh;
      carGroup.add(poolMesh);
    }

    const bodyMesh = new THREE.Mesh(geoSet.bodyGeo, bodyMat);
    const glassMesh = new THREE.Mesh(geoSet.glassGeo, glassMat);
    const trimMesh = new THREE.Mesh(geoSet.trimGeo, trimMat);
    const chromeMesh = new THREE.Mesh(geoSet.chromeGeo, chromeMat);
    const headMesh = new THREE.Mesh(geoSet.headlightGeo, headMat);
    const tailMesh = new THREE.Mesh(geoSet.taillightGeo, tailMat);

    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = true;
    glassMesh.renderOrder = 1;
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    chromeMesh.castShadow = true;
    chromeMesh.receiveShadow = true;

    const leftSigMesh = new THREE.Mesh(geoSet.leftSignalGeo, leftSignalMat);
    const rightSigMesh = new THREE.Mesh(geoSet.rightSignalGeo, rightSignalMat);

    sprungBody.add(
      bodyMesh,
      glassMesh,
      trimMesh,
      chromeMesh,
      headMesh,
      tailMesh,
      leftSigMesh,
      rightSigMesh
    );

    if (forgedCarbonGeo) {
      const forgedCarbonMat = this.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: 0x3b424d,
            map: this.forgedCarbonTex,
            roughnessMap: this.forgedCarbonTex,
            roughness: 0.3,
            metalness: 0.28,
            envMapIntensity: 1.18,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x3b424d,
            map: this.forgedCarbonTex,
            roughnessMap: this.forgedCarbonTex,
            roughness: 0.28,
            metalness: 0.26,
            clearcoat: 0.88,
            clearcoatRoughness: 0.11,
            envMapIntensity: 1.22,
          });
      this.activeMaterials.push(forgedCarbonMat);
      const forgedMesh = new THREE.Mesh(forgedCarbonGeo, forgedCarbonMat);
      forgedMesh.castShadow = true;
      forgedMesh.receiveShadow = true;
      sprungBody.add(forgedMesh);
    }

    if (brushedAluminumGeo) {
      const brushedAlumMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: this.brushedAlumTex,
        roughnessMap: this.brushedAlumTex,
        bumpMap: this.brushedAlumTex,
        bumpScale: 0.004,
        roughness: 0.25,
        metalness: 0.9,
        envMapIntensity: 1.55,
      });
      this.activeMaterials.push(brushedAlumMat);
      const alumMesh = new THREE.Mesh(brushedAluminumGeo, brushedAlumMat);
      alumMesh.castShadow = true;
      alumMesh.receiveShadow = true;
      sprungBody.add(alumMesh);
    }

    const castWheelShadows = this.activeTier === 'high' || this.activeTier === 'ultra';
    for (const side of [-1, 1]) {
      for (const axle of ['front', 'rear'] as const) {
        const axleZ = axle === 'front' ? spec.frontAxleZ : spec.rearAxleZ;
        const wheelDim = getAxleWheelDimensions(spec, axle);
        const mountedRadiusM = getMountedWheelRadiusM(wheelDim.radiusM, spec.rimSize);
        const wheelGeos = axle === 'front' ? frontWheelGeos : rearWheelGeos;
        const trackHalf = computeWheelMountHalfTrack(spec, axle);

        const steerPivot = new THREE.Group();
        steerPivot.position.set(side * trackHalf, mountedRadiusM, axleZ);

        const spinPivot = new THREE.Group();
        const tire = new THREE.Mesh(wheelGeos.tireGeo, tireMat);
        tire.castShadow = castWheelShadows;
        tire.receiveShadow = true;
        const rim = new THREE.Mesh(wheelGeos.rimGeo, rimMat);
        rim.castShadow = castWheelShadows;
        rim.receiveShadow = true;
        const rotor = new THREE.Mesh(wheelGeos.brakeGeo, rotorMat);
        rotor.position.x = -side * 0.025;
        this.wheelShadowMeshes.push(tire, rim);
        spinPivot.add(tire, rim, rotor);

        const caliper = new THREE.Mesh(wheelGeos.caliperGeo, caliperMat);
        caliper.position.x = -side * 0.015;
        if (axle === 'rear') caliper.rotation.x = -Math.PI * 0.35;

        steerPivot.add(spinPivot, caliper);
        carGroup.add(steerPivot);
        this.wheelEntries.push({
          steerPivot,
          spinPivot,
          radiusM: Math.max(0.24, mountedRadiusM),
          isFront: axle === 'front',
        });
      }
    }

    if (this.headlightBeamLeft && this.headlightBeamRight) {
      const beamX = Math.max(0.45, spec.widthM * 0.33);
      const beamZ = -spec.lengthM * 0.44;
      this.headlightBeamLeft.position.set(-beamX, 0.65, beamZ);
      this.headlightBeamLeft.target.position.set(-beamX * 0.7, 0.08, beamZ - 22);
      this.headlightBeamLeft.target.updateMatrixWorld();
      this.headlightBeamRight.position.set(beamX, 0.65, beamZ);
      this.headlightBeamRight.target.position.set(beamX * 0.7, 0.08, beamZ - 22);
      this.headlightBeamRight.target.updateMatrixWorld();
    }

    this.activeCarGroup = carGroup;
    this.add(carGroup);
  }

  public update(
    dt: number,
    drivetrain: DrivetrainState,
    inputs: ControlInputs,
    weatherId: WeatherId,
    atmosphere?: EffectiveAtmosphere,
    backgroundId: BackgroundId = 'alpine_day'
  ): void {
    // 1. Spin wheels & steer front axle
    const steerAngle = -THREE.MathUtils.clamp(inputs.steer, -1, 1) * 0.42;
    for (const w of this.wheelEntries) {
      const spinDelta = -(drivetrain.speedMs * dt) / w.radiusM;
      w.spinPivot.rotation.x += spinDelta;
      if (w.isFront) {
        w.steerPivot.rotation.y += (steerAngle - w.steerPivot.rotation.y) * Math.min(1, dt * 16);
      }
    }

    // 2. Suspension chassis pitch & body roll on sprung body while tires stay planted
    if (this.sprungBodyGroup) {
      const pitch = THREE.MathUtils.clamp(drivetrain.bodyPitchRad, -0.052, 0.052);
      const roll = THREE.MathUtils.clamp(drivetrain.bodyRollRad, -0.068, 0.068);
      this.sprungBodyGroup.rotation.set(pitch, 0, -roll);
    }

    // 3. Dynamic brake lights & headlights
    const braking = inputs.brake > 0.08 || inputs.handbrake;
    const headIntensity = atmosphere?.headlightIntensity ?? 0.2;
    if (this.activeTailMat) {
      const idleTail = headIntensity > 1.2 ? 3.2 : 1.45;
      const targetTail = braking ? 6.8 : idleTail;
      this.activeTailMat.emissiveIntensity +=
        (targetTail - this.activeTailMat.emissiveIntensity) * Math.min(1, dt * 18);
    }

    if (this.activeHeadMat) {
      this.activeHeadMat.emissiveIntensity = Math.min(5.2, 1.55 + headIntensity * 0.72);
    }
    if (this.headBeamPoolMesh && this.headBeamPoolMat) {
      const poolOpacity = THREE.MathUtils.clamp((headIntensity - 0.15) * 0.55, 0, 0.48);
      this.headBeamPoolMat.opacity = poolOpacity;
      this.headBeamPoolMesh.visible = poolOpacity > 0.015;
    }
    const spotInt = headIntensity > 0.25 && this.activeTier !== 'low' ? headIntensity * 26 : 0;
    if (this.headlightBeamLeft && this.headlightBeamRight) {
      this.headlightBeamLeft.visible = spotInt > 0.1;
      this.headlightBeamRight.visible = spotInt > 0.1;
      this.headlightBeamLeft.intensity = spotInt;
      this.headlightBeamRight.intensity = spotInt;
    }

    const leftActive = inputs.turnSignal === 'left';
    const rightActive = inputs.turnSignal === 'right';
    if (leftActive || rightActive) {
      this.signalBlinkPhase = (this.signalBlinkPhase + dt * 2.2) % 1;
    } else {
      this.signalBlinkPhase = 0;
    }
    const signalPulse = this.signalBlinkPhase < 0.5 ? 2.6 : 0.08;
    if (this.activeLeftSignalMat) {
      this.activeLeftSignalMat.emissiveIntensity = leftActive ? signalPulse : 0.08;
    }
    if (this.activeRightSignalMat) {
      this.activeRightSignalMat.emissiveIntensity = rightActive ? signalPulse : 0.08;
    }

    // 4. Weather surface shader updates
    if (weatherId === 'rain') {
      this.carWeatherUniforms.uCarWeatherTime.value += dt;
    }
    if (this.lastWeatherId !== weatherId || this.lastBackgroundId !== backgroundId) {
      this.lastWeatherId = weatherId;
      this.lastBackgroundId = backgroundId;
      const weatherState = resolveCarWeatherSurfaceState(weatherId, backgroundId, false);
      updateCarWeatherUniforms(this.carWeatherUniforms, weatherState);
    }
  }

  public dispose(): void {
    this.clearCarMeshes();
    this.carbonTex?.dispose();
    this.forgedCarbonTex?.dispose();
    this.brushedAlumTex?.dispose();
    this.orangePeelNormalTex?.dispose();
    this.tireTex?.dispose();
    this.rotorTex?.dispose();
    this.contactShadowTex?.dispose();
    this.headlightPoolTex?.dispose();
    this.shadowPlaneGeo?.dispose();
    this.beamPoolGeo?.dispose();
    this.carbonTex = null;
    this.forgedCarbonTex = null;
    this.brushedAlumTex = null;
    this.orangePeelNormalTex = null;
    this.tireTex = null;
    this.rotorTex = null;
    this.contactShadowTex = null;
    this.headlightPoolTex = null;
    this.shadowPlaneGeo = null;
    this.beamPoolGeo = null;
    this.sharedTexturesInitialized = false;
  }
}
