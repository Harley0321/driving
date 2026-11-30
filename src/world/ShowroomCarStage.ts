import * as THREE from 'three';
import {
  createBrakeRotorTexture,
  createBrushedAluminumTexture,
  createCarPaintOrangePeelNormalMap,
  createCarbonWeaveTexture,
  createForgedCarbonTexture,
  createTireSidewallTexture,
} from './materials';
import {
  buildShowroomCarGeometries,
  buildWheelArchetype,
  type CarVisualArchetype,
  type TrafficBodyGeometrySet,
  type TrafficBodyStyle,
  type TrafficCarSpec,
} from './trafficCars';
import type {CarId, CarPreset} from '../types';
import {computeShowroomKeyShadowConfig} from './shadowLighting';

const WINGED_CAR_IDS = new Set<CarId>([
  'koenigsegg',
  'valkyrie',
  'gt3rs',
  'huracan_sto',
  'amg_gt_black',
  'ford_gt',
  'venom_f5',
  'p1',
  'mclaren',
  'corvette_z06',
]);

const LUXURY_SALOON_IDS = new Set<CarId>([
  'rolls_phantom',
  'rolls_ghost',
  'maybach_s680',
  'bentley_flying_spur',
  'porsche_panamera',
]);

const LUXURY_COUPE_IDS = new Set<CarId>([
  'aurelia_gt',
  'bentley_continental',
  'aston_db12',
  'ferrari_roma',
  'bmw_m8',
  'lexus_lc500',
]);

const LUXURY_SUV_IDS = new Set<CarId>([
  'rolls_cullinan',
  'maybach_gls600',
  'bentley_bentayga',
]);

const CAR_ARCHETYPE_MAP: Record<CarId, CarVisualArchetype> = {
  pagani: 'hyper_pagani',
  koenigsegg: 'hyper_koenigsegg',
  bugatti: 'hyper_bugatti',
  lamborghini: 'hyper_wedge',
  ferrari: 'super_daytona',
  mclaren: 'hyper_mclaren',
  gt3rs: 'porsche_gt',
  valkyrie: 'hyper_valkyrie',
  gma_t50: 'hyper_t50',
  laferrari: 'hyper_ferrari',
  p1: 'hyper_mclaren',
  porsche918: 'hyper_918',
  venom_f5: 'hyper_venom',
  carreragt: 'porsche_cgt',
  lfa: 'super_lfa',
  huracan_sto: 'hyper_wedge',
  ford_gt: 'track_ford_gt',
  corvette_z06: 'super_corvette',
  amg_gt_black: 'track_amg_gt',
  maserati_mc20: 'super_mc20',
  rolls_phantom: 'luxury_rolls',
  rolls_ghost: 'luxury_rolls',
  rolls_cullinan: 'luxury_rolls',
  maybach_s680: 'luxury_maybach',
  maybach_gls600: 'luxury_maybach',
  bentley_flying_spur: 'luxury_bentley',
  bentley_bentayga: 'luxury_bentley',
  bentley_continental: 'luxury_bentley',
  aston_db12: 'luxury_aston',
  ferrari_roma: 'luxury_roma',
  porsche_panamera: 'porsche_panamera',
  bmw_m8: 'luxury_bmw',
  lexus_lc500: 'luxury_lexus',
  aurelia_gt: 'luxury_aurelia',
};

const CAR_DIMENSION_OVERRIDES: Partial<
  Record<
    CarId,
    {
      lengthM?: number;
      widthM?: number;
      heightM?: number;
      frontAxleZ?: number;
      rearAxleZ?: number;
      cabinShiftZ?: number;
      groundClearanceM?: number;
      wheelStyle?:
        | 'forged_y_spoke'
        | 'forged_concave'
        | 'aero_turbine'
        | 'luxury_multispoke'
        | 'luxury_monoblock';
      wingStyle?: 'none' | 'ducktail' | 'swan_neck' | 'dual_tier' | 'active_curved' | 'twin_fins';
      darkChrome?: boolean;
    }
  >
> = {
  pagani: {lengthM: 4.67, widthM: 2.06, heightM: 1.16, cabinShiftZ: -0.18, wheelStyle: 'aero_turbine', wingStyle: 'none'},
  koenigsegg: {lengthM: 4.84, widthM: 2.03, heightM: 1.21, rearAxleZ: 1.32, cabinShiftZ: -0.22, wheelStyle: 'aero_turbine', wingStyle: 'twin_fins'},
  bugatti: {lengthM: 4.67, widthM: 2.05, heightM: 1.18, frontAxleZ: -1.44, rearAxleZ: 1.38, cabinShiftZ: -0.14, wheelStyle: 'aero_turbine', wingStyle: 'ducktail'},
  lamborghini: {lengthM: 4.94, widthM: 2.04, heightM: 1.15, cabinShiftZ: -0.18, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  valkyrie: {lengthM: 4.50, widthM: 1.98, heightM: 1.07, groundClearanceM: 0.10, cabinShiftZ: -0.22, wheelStyle: 'aero_turbine', wingStyle: 'swan_neck'},
  gma_t50: {lengthM: 4.42, widthM: 1.88, heightM: 1.16, cabinShiftZ: -0.20, wheelStyle: 'forged_y_spoke', wingStyle: 'none'},
  laferrari: {lengthM: 4.70, widthM: 1.99, heightM: 1.12, cabinShiftZ: -0.18, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  p1: {lengthM: 4.59, widthM: 1.96, heightM: 1.18, cabinShiftZ: -0.16, wheelStyle: 'forged_y_spoke', wingStyle: 'active_curved'},
  porsche918: {lengthM: 4.64, widthM: 1.95, heightM: 1.17, cabinShiftZ: -0.14, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  venom_f5: {lengthM: 4.67, widthM: 1.98, heightM: 1.13, cabinShiftZ: -0.18, wheelStyle: 'forged_y_spoke', wingStyle: 'swan_neck'},
  ferrari: {lengthM: 4.69, widthM: 2.05, heightM: 1.14, cabinShiftZ: -0.16, wheelStyle: 'forged_y_spoke', wingStyle: 'none'},
  mclaren: {lengthM: 4.57, widthM: 1.94, heightM: 1.19, cabinShiftZ: -0.14, wheelStyle: 'forged_y_spoke', wingStyle: 'active_curved'},
  gt3rs: {lengthM: 4.57, widthM: 1.92, heightM: 1.30, frontAxleZ: -1.39, rearAxleZ: 1.34, cabinShiftZ: -0.02, wheelStyle: 'forged_y_spoke', wingStyle: 'swan_neck'},
  carreragt: {lengthM: 4.61, widthM: 1.94, heightM: 1.17, cabinShiftZ: -0.12, wheelStyle: 'forged_y_spoke', wingStyle: 'none'},
  lfa: {lengthM: 4.52, widthM: 1.91, heightM: 1.22, cabinShiftZ: 0.14, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  huracan_sto: {lengthM: 4.55, widthM: 1.96, heightM: 1.18, cabinShiftZ: -0.16, wheelStyle: 'forged_y_spoke', wingStyle: 'swan_neck'},
  ford_gt: {lengthM: 4.76, widthM: 2.01, heightM: 1.11, cabinShiftZ: -0.20, wheelStyle: 'forged_y_spoke', wingStyle: 'active_curved'},
  corvette_z06: {lengthM: 4.69, widthM: 2.03, heightM: 1.22, cabinShiftZ: -0.14, wheelStyle: 'forged_y_spoke', wingStyle: 'swan_neck'},
  amg_gt_black: {lengthM: 4.60, widthM: 1.99, heightM: 1.27, frontAxleZ: -1.46, rearAxleZ: 1.36, cabinShiftZ: 0.22, wheelStyle: 'forged_y_spoke', wingStyle: 'dual_tier'},
  maserati_mc20: {lengthM: 4.67, widthM: 1.97, heightM: 1.21, cabinShiftZ: -0.14, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  rolls_phantom: {lengthM: 5.20, widthM: 2.02, heightM: 1.58, frontAxleZ: -1.62, rearAxleZ: 1.60, wheelStyle: 'luxury_monoblock', wingStyle: 'none'},
  rolls_ghost: {lengthM: 5.12, widthM: 1.98, heightM: 1.54, frontAxleZ: -1.58, rearAxleZ: 1.56, wheelStyle: 'luxury_multispoke', wingStyle: 'none', darkChrome: true},
  rolls_cullinan: {lengthM: 5.18, widthM: 2.00, heightM: 1.82, groundClearanceM: 0.24, frontAxleZ: -1.60, rearAxleZ: 1.58, wheelStyle: 'luxury_multispoke', wingStyle: 'none', darkChrome: true},
  maybach_s680: {lengthM: 5.18, widthM: 1.95, heightM: 1.51, frontAxleZ: -1.60, rearAxleZ: 1.58, wheelStyle: 'luxury_monoblock', wingStyle: 'none'},
  maybach_gls600: {lengthM: 5.16, widthM: 2.02, heightM: 1.81, groundClearanceM: 0.23, frontAxleZ: -1.58, rearAxleZ: 1.56, wheelStyle: 'luxury_monoblock', wingStyle: 'none'},
  bentley_flying_spur: {lengthM: 5.12, widthM: 1.98, heightM: 1.48, frontAxleZ: -1.56, rearAxleZ: 1.56, wheelStyle: 'luxury_multispoke', wingStyle: 'none'},
  bentley_bentayga: {lengthM: 5.12, widthM: 2.00, heightM: 1.74, groundClearanceM: 0.21, frontAxleZ: -1.56, rearAxleZ: 1.54, wheelStyle: 'luxury_multispoke', wingStyle: 'none'},
  bentley_continental: {lengthM: 4.85, widthM: 1.97, heightM: 1.38, frontAxleZ: -1.52, rearAxleZ: 1.44, cabinShiftZ: 0.14, wheelStyle: 'luxury_multispoke', wingStyle: 'ducktail'},
  aston_db12: {lengthM: 4.73, widthM: 1.98, heightM: 1.30, frontAxleZ: -1.48, rearAxleZ: 1.40, cabinShiftZ: 0.18, wheelStyle: 'luxury_multispoke', wingStyle: 'ducktail'},
  ferrari_roma: {lengthM: 4.66, widthM: 1.97, heightM: 1.30, frontAxleZ: -1.46, rearAxleZ: 1.38, cabinShiftZ: 0.18, wheelStyle: 'luxury_multispoke', wingStyle: 'ducktail'},
  porsche_panamera: {lengthM: 5.05, widthM: 1.95, heightM: 1.42, frontAxleZ: -1.54, rearAxleZ: 1.54, cabinShiftZ: 0.02, wheelStyle: 'luxury_multispoke', wingStyle: 'none'},
  bmw_m8: {lengthM: 4.87, widthM: 1.92, heightM: 1.35, frontAxleZ: -1.54, rearAxleZ: 1.46, cabinShiftZ: 0.16, wheelStyle: 'forged_y_spoke', wingStyle: 'ducktail'},
  lexus_lc500: {lengthM: 4.77, widthM: 1.93, heightM: 1.34, frontAxleZ: -1.48, rearAxleZ: 1.40, cabinShiftZ: 0.16, wheelStyle: 'luxury_multispoke', wingStyle: 'ducktail'},
  aurelia_gt: {
    lengthM: 4.82,
    widthM: 2.02,
    heightM: 1.27,
    groundClearanceM: 0.105,
    frontAxleZ: -1.66,
    rearAxleZ: 1.46,
    cabinShiftZ: 0.30,
    wheelStyle: 'forged_concave',
    wingStyle: 'active_curved',
    darkChrome: false,
  },
};

/**
 * Derives a category-faithful, brand-accurate 3D exterior spec for any of the 33 showroom vehicles.
 */
export function getShowroomSpecForCar(car: CarPreset): TrafficCarSpec {
  const accentHexNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const caliperHex = Number.isFinite(accentHexNum) ? accentHexNum : 0x38bdf8;

  let style: TrafficBodyStyle = 'supercar';
  if (LUXURY_SALOON_IDS.has(car.id)) {
    style = 'sedan';
  } else if (LUXURY_SUV_IDS.has(car.id)) {
    style = 'suv';
  } else if (LUXURY_COUPE_IDS.has(car.id)) {
    style = 'coupe';
  } else if (car.category === 'Hypercar' || car.category === 'Supercar') {
    style = 'supercar';
  }

  const isHyper = car.category === 'Hypercar';
  const isSaloon = style === 'sedan';
  const isSuv = style === 'suv';
  const isCoupe = style === 'coupe';
  const isRolls =
    car.id === 'rolls_phantom' || car.id === 'rolls_ghost' || car.id === 'rolls_cullinan';
  const ov = CAR_DIMENSION_OVERRIDES[car.id] ?? {};

  return {
    id: `showroom_${car.id}`,
    style,
    archetype: CAR_ARCHETYPE_MAP[car.id] ?? 'hyper_ferrari',
    wheelStyle: ov.wheelStyle,
    wingStyle: ov.wingStyle,
    cabinPhilosophy:
      car.category === 'Hypercar'
        ? 'hypercar'
        : car.category === 'Luxury'
          ? 'luxury'
          : 'supercar',
    cabinShiftZ: ov.cabinShiftZ,
    darkChrome: ov.darkChrome,
    name: car.name,
    paintHex: car.paintHex,
    caliperHex,
    lengthM: ov.lengthM ?? (isSuv ? 5.15 : isRolls ? 5.18 : isSaloon ? 5.05 : isCoupe ? 4.76 : isHyper ? 4.62 : 4.56),
    widthM: ov.widthM ?? (isSuv ? 2.00 : isRolls ? 1.98 : isSaloon ? 1.94 : isCoupe ? 1.92 : isHyper ? 2.02 : 1.96),
    heightM: ov.heightM ?? (isSuv ? 1.79 : isRolls ? 1.54 : isSaloon ? 1.46 : isCoupe ? 1.33 : isHyper ? 1.13 : 1.19),
    wheelRadiusM: car.wheelRadiusM,
    wheelWidthM: isSuv ? 0.285 : isSaloon ? 0.25 : 0.29,
    frontAxleZ: ov.frontAxleZ ?? (isSaloon || isSuv ? -1.56 : -1.42),
    rearAxleZ: ov.rearAxleZ ?? (isSaloon || isSuv ? 1.56 : 1.38),
    groundClearanceM: ov.groundClearanceM ?? (isSuv ? 0.22 : isSaloon ? 0.16 : isCoupe ? 0.13 : 0.11),
    hasWing: WINGED_CAR_IDS.has(car.id),
    quadExhaust: (!isSaloon && !isSuv) || car.powerHp >= 600,
  };
}

export interface ShowroomLightingProfile {
  beamColorHex: number;
  accentColorHex: number;
  spotAngleRad: number;
  spotIntensity: number;
  beamBottomScale: number;
  beamOpacity: number;
  shadowScaleX: number;
  shadowScaleZ: number;
}

/**
 * Computes overhead spotlight beam geometry, color blend, and soft floor shadow
 * footprint tailored to each vehicle's category and physical dimensions.
 */
export function computeShowroomLightingProfile(
  car: CarPreset,
  spec: TrafficCarSpec
): ShowroomLightingProfile {
  const accentHexNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const accentColorHex = Number.isFinite(accentHexNum) ? accentHexNum : 0x38bdf8;

  // Blend studio daylight white with a subtle tint of the car's signature accent
  const beamColor = new THREE.Color(0xf8fafc).lerp(
    new THREE.Color(accentColorHex),
    car.category === 'Luxury' ? 0.22 : 0.32
  );

  const isTall = spec.style === 'sedan' || spec.style === 'suv';
  const beamBottomScale = isTall ? 1.08 : spec.style === 'coupe' ? 1.02 : 0.96;
  const spotAngleRad = isTall ? 0.72 : 0.65;
  const spotIntensity = car.category === 'Hypercar' ? 28 : car.category === 'Supercar' ? 26 : 24;
  const beamOpacity = car.category === 'Luxury' ? 0.34 : 0.38;

  return {
    beamColorHex: beamColor.getHex(),
    accentColorHex,
    spotAngleRad,
    spotIntensity,
    beamBottomScale,
    beamOpacity,
    shadowScaleX: spec.widthM * 1.46,
    shadowScaleZ: spec.lengthM * 1.28,
  };
}

function createCarContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // 1. Broad soft ambient floor penumbra
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(1.0, 1.32);
  const outerGrad = ctx.createRadialGradient(0, 0, 32, 0, 0, 185);
  outerGrad.addColorStop(0.0, 'rgba(2, 6, 16, 0.72)');
  outerGrad.addColorStop(0.45, 'rgba(2, 6, 16, 0.44)');
  outerGrad.addColorStop(0.75, 'rgba(2, 6, 16, 0.14)');
  outerGrad.addColorStop(1.0, 'rgba(2, 6, 16, 0.0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 185, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Crisp dark under-chassis occlusion core
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(0.68, 1.24);
  const coreGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, 138);
  coreGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.88)');
  coreGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.56)');
  coreGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 138, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Four localized tire contact patches for grounded wheel depth
  const wheelCoords: Array<[number, number]> = [
    [size * 0.29, size * 0.24],
    [size * 0.71, size * 0.24],
    [size * 0.29, size * 0.76],
    [size * 0.71, size * 0.76],
  ];
  for (const [wx, wy] of wheelCoords) {
    const wGrad = ctx.createRadialGradient(wx, wy, 2, wx, wy, 36);
    wGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.92)');
    wGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.42)');
    wGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.arc(wx, wy, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlinthFloorShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.2,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0.0, 'rgba(2, 5, 12, 0.78)');
  grad.addColorStop(0.6, 'rgba(2, 5, 12, 0.42)');
  grad.addColorStop(0.84, 'rgba(2, 5, 12, 0.12)');
  grad.addColorStop(1.0, 'rgba(2, 5, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFloorLightPoolTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.05,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Interactive 3D showroom turntable displaying the currently selected vehicle
 * in full exterior detail under a dynamic volumetric overhead spotlight with
 * soft grounded floor shadows.
 */
export class ShowroomCarStage extends THREE.Group {
  private isSoftwareGl: boolean;
  private turntable = new THREE.Group();
  private carMount = new THREE.Group();
  private ringMat!: THREE.MeshStandardMaterial;
  private studioKeyLight!: THREE.DirectionalLight;
  private studioRimLight!: THREE.PointLight;
  private rearRightRimLight!: THREE.PointLight;
  private softFillLight!: THREE.PointLight;
  private lowWheelFillLight!: THREE.PointLight;
  private lowFrontBounceLight!: THREE.PointLight;

  // Dynamic overhead volumetric spotlight rig
  private overheadSpotLight!: THREE.SpotLight;
  private overheadTarget = new THREE.Object3D();
  private fixtureLensMat!: THREE.MeshStandardMaterial;
  private volumetricConeMesh!: THREE.Mesh;
  private volumetricMat!: THREE.ShaderMaterial;
  private floorPoolMesh!: THREE.Mesh;
  private floorPoolMat!: THREE.MeshBasicMaterial;
  private baseSpotIntensity = 26;
  private baseBeamOpacity = 0.36;

  // Soft floor contact shadows (car + plinth)
  private carContactShadowTex: THREE.CanvasTexture | null = null;
  private plinthFloorShadowTex: THREE.CanvasTexture | null = null;
  private floorLightPoolTex: THREE.CanvasTexture | null = null;
  private carShadowPlaneGeo!: THREE.PlaneGeometry;
  private beamConeGeo!: THREE.PlaneGeometry;
  private carShadowMat!: THREE.MeshBasicMaterial;
  private currentShadowScaleX = 2.8;
  private currentShadowScaleZ = 5.8;

  private activeCarId: CarId | null = null;
  private turntableAngle = Math.PI - 0.60; // Low-angle front-3/4 hero presentation
  private targetTurntableAngle: number | null = null;
  private autoRotateEnabled = true;
  private autoRotateSpeed = 0.075;
  private manualPauseTimer = 3.2;
  private beamAnimTime = 0;

  // High-beam toggle & shared procedural car PBR textures
  private highBeamsEnabled = false;
  private activeTier: 'low' | 'medium' | 'high' = 'high';
  private activeBodyMat: THREE.Material | null = null;
  private wheelShadowMeshes: THREE.Mesh[] = [];
  private activeHeadMat: THREE.MeshStandardMaterial | null = null;
  private headBeamConeMat: THREE.MeshBasicMaterial | null = null;
  private rotorTex: THREE.CanvasTexture | null = null;
  private tireTex: THREE.CanvasTexture | null = null;
  private carbonTex: THREE.CanvasTexture | null = null;
  private forgedCarbonTex: THREE.CanvasTexture | null = null;
  private brushedAlumTex: THREE.DataTexture | null = null;
  private orangePeelNormalTex: THREE.DataTexture | null = null;
  private cycloramaGroup = new THREE.Group();

  private cachedGeos = new Map<
    CarId,
    {
      geoSet: TrafficBodyGeometrySet;
      forgedCarbonGeo: THREE.BufferGeometry | null;
      brushedAluminumGeo: THREE.BufferGeometry | null;
      tireGeo: THREE.BufferGeometry;
      rimGeo: THREE.BufferGeometry;
      brakeGeo: THREE.BufferGeometry;
      caliperGeo: THREE.BufferGeometry;
    }
  >();
  private activeMaterials: THREE.Material[] = [];
  private staticGeometries: THREE.BufferGeometry[] = [];
  private staticMaterials: THREE.Material[] = [];

  constructor(isSoftwareGl = false) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.name = 'Showroom Car Stage';
    this.position.set(0, 0.04, -4.35);

    this.buildStudioCyclorama();
    this.buildTurntablePlinth();
    this.buildSoftShadows();
    this.buildStudioLighting();
    this.buildOverheadVolumetricSpotlight();

    this.add(this.cycloramaGroup);
    this.add(this.turntable);
    this.turntable.add(this.carMount);
    this.turntable.rotation.y = this.turntableAngle;
  }

  private trackStaticGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.staticGeometries.push(g);
    return g;
  }

  private trackStaticMat<T extends THREE.Material>(m: T): T {
    this.staticMaterials.push(m);
    return m;
  }

  private buildStudioCyclorama(): void {
    this.cycloramaGroup.name = 'Dark Studio Cyclorama';
    // Seamless curved studio cyclorama floor + cove wall (y=-0.04 in stage space -> world y=0)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.04),
      new THREE.Vector2(8.8, -0.04),
    ];
    const coveSteps = 18;
    const coveR = 7.4;
    for (let i = 1; i <= coveSteps; i++) {
      const a = (i / coveSteps) * (Math.PI * 0.5);
      pts.push(
        new THREE.Vector2(
          8.8 + Math.sin(a) * coveR,
          -0.04 + (1 - Math.cos(a)) * coveR
        )
      );
    }
    pts.push(new THREE.Vector2(16.2, 14.5));
    pts.push(new THREE.Vector2(11.5, 14.5));

    const cycGeo = this.trackStaticGeo(new THREE.LatheGeometry(pts, 72));
    const cycMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0a0e16,
        roughness: 0.72,
        metalness: 0.14,
        envMapIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    const cycMesh = new THREE.Mesh(cycGeo, cycMat);
    cycMesh.receiveShadow = true;
    this.cycloramaGroup.add(cycMesh);

    // Subtle satin obsidian studio floor pad immediately around the turntable
    const studioFloorGeo = this.trackStaticGeo(new THREE.CircleGeometry(9.2, 72));
    studioFloorGeo.rotateX(-Math.PI / 2);
    const studioFloorMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c111b,
        roughness: 0.58,
        metalness: 0.22,
        envMapIntensity: 0.45,
      })
    );
    const studioFloor = new THREE.Mesh(studioFloorGeo, studioFloorMat);
    studioFloor.position.y = -0.036;
    studioFloor.receiveShadow = true;
    this.cycloramaGroup.add(studioFloor);
  }

  private buildTurntablePlinth(): void {
    const baseGeo = this.trackStaticGeo(new THREE.CylinderGeometry(2.75, 2.95, 0.085, 64));
    const baseMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x090d14,
        roughness: 0.46,
        metalness: 0.56,
        envMapIntensity: 0.65,
      })
    );
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.042;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.turntable.add(baseMesh);

    const deckGeo = this.trackStaticGeo(new THREE.CylinderGeometry(2.58, 2.58, 0.018, 64));
    const deckMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x101622,
        roughness: 0.38,
        metalness: 0.44,
        envMapIntensity: 0.75,
      })
    );
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = 0.094;
    deckMesh.receiveShadow = true;
    this.turntable.add(deckMesh);

    const ringGeo = this.trackStaticGeo(new THREE.TorusGeometry(2.67, 0.013, 12, 96));
    ringGeo.rotateX(Math.PI / 2);
    this.ringMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: new THREE.Color(0x94a3b8),
        emissiveIntensity: 0.52,
        roughness: 0.24,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    ringMesh.position.y = 0.096;
    this.turntable.add(ringMesh);
  }

  private buildSoftShadows(): void {
    // 1. Soft garage floor shadow underneath the entire turntable plinth
    this.plinthFloorShadowTex = createPlinthFloorShadowTexture();
    const plinthShadowGeo = this.trackStaticGeo(new THREE.PlaneGeometry(6.8, 6.8));
    plinthShadowGeo.rotateX(-Math.PI / 2);
    const plinthShadowMat = this.trackStaticMat(
      new THREE.MeshBasicMaterial({
        map: this.plinthFloorShadowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const plinthShadowMesh = new THREE.Mesh(plinthShadowGeo, plinthShadowMat);
    // Road floor is at world y=0; stage origin is y=0.04, so -0.022 sits 1.8cm above road
    plinthShadowMesh.position.y = -0.022;
    plinthShadowMesh.renderOrder = 1;
    this.add(plinthShadowMesh);

    // 2. Shared soft elliptical car contact shadow material & plane (mounted inside carGroup)
    this.carContactShadowTex = createCarContactShadowTexture();
    this.carShadowPlaneGeo = this.trackStaticGeo(new THREE.PlaneGeometry(1, 1));
    this.carShadowPlaneGeo.rotateX(-Math.PI / 2);
    this.beamConeGeo = this.trackStaticGeo(new THREE.PlaneGeometry(2.6, 3.2));
    this.beamConeGeo.rotateX(-Math.PI / 2);
    this.carShadowMat = this.trackStaticMat(
      new THREE.MeshBasicMaterial({
        map: this.carContactShadowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
  }

  private buildStudioLighting(): void {
    this.studioKeyLight = new THREE.DirectionalLight(0xf8fafc, 1.55);
    this.studioKeyLight.target.position.set(0, 0.45, 0);
    this.add(this.studioKeyLight, this.studioKeyLight.target);
    this.setShadowContext(0, true);

    // Dual studio rim lights sharply sculpting shoulder crease, wheel arches & rear haunches
    this.studioRimLight = new THREE.PointLight(0xe2e8f0, 6.8, 15, 1.35);
    this.studioRimLight.position.set(-2.95, 1.85, -3.15);
    this.add(this.studioRimLight);

    this.rearRightRimLight = new THREE.PointLight(0x93c5fd, 5.2, 14, 1.35);
    this.rearRightRimLight.position.set(3.05, 1.72, -2.95);
    this.add(this.rearRightRimLight);

    // Overhead softbox fill & low front-wheel accent fill (reveals concave spokes & forged carbon splitter)
    this.softFillLight = new THREE.PointLight(0xf1f5f9, 3.4, 12, 1.3);
    this.softFillLight.position.set(2.35, 3.15, 2.25);
    this.add(this.softFillLight);

    this.lowWheelFillLight = new THREE.PointLight(0xdbeafe, 2.5, 10.0, 1.4);
    this.lowWheelFillLight.position.set(-2.45, 0.72, 2.75);
    this.add(this.lowWheelFillLight);

    // Subtle low front bounce light carving the minimalist grille bezel & forged-carbon splitter
    this.lowFrontBounceLight = new THREE.PointLight(0xe2e8f0, 2.2, 8.5, 1.35);
    this.lowFrontBounceLight.position.set(0.45, 0.46, 3.15);
    this.add(this.lowFrontBounceLight);

    // Architectural overhead softbox diffuser bank (high at y=4.45..4.65 outside camera FOV for pure bodywork reflections)
    const softboxGeo = this.trackStaticGeo(new THREE.BoxGeometry(3.8, 0.03, 0.62));
    const softboxMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xf1f5f9),
        emissiveIntensity: 1.85,
        roughness: 0.22,
      })
    );
    const centerSoftbox = new THREE.Mesh(softboxGeo, softboxMat);
    centerSoftbox.position.set(0, 4.65, 0.05);
    this.add(centerSoftbox);

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(softboxGeo, softboxMat);
      strip.position.set(side * 2.15, 4.45, 0.15);
      strip.rotation.z = side * -0.22;
      this.add(strip);
    }

    if (typeof document !== 'undefined') {
      this.rotorTex = createBrakeRotorTexture();
      this.tireTex = createTireSidewallTexture();
      this.carbonTex = createCarbonWeaveTexture();
      this.forgedCarbonTex = createForgedCarbonTexture();
    }
    this.brushedAlumTex = createBrushedAluminumTexture();
    this.orangePeelNormalTex = createCarPaintOrangePeelNormalMap(4);
  }

  private buildOverheadVolumetricSpotlight(): void {
    // Positioned above the 35mm camera frame (y=4.45) so no black disc ever obscures the HUD badge
    const sourcePos = new THREE.Vector3(0, 4.45, 0.15);
    this.overheadTarget.position.set(0, 0.35, 0);
    this.add(this.overheadTarget);

    this.overheadSpotLight = new THREE.SpotLight(
      0xf8fafc,
      this.baseSpotIntensity,
      14.0,
      0.66,
      0.78,
      1.25
    );
    this.overheadSpotLight.position.copy(sourcePos);
    this.overheadSpotLight.target = this.overheadTarget;
    this.overheadSpotLight.castShadow = false;
    this.add(this.overheadSpotLight);

    const fixtureGroup = new THREE.Group();
    fixtureGroup.position.copy(sourcePos);
    fixtureGroup.lookAt(0, 0.35, 0);

    const housingGeo = this.trackStaticGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.14, 36));
    housingGeo.rotateX(Math.PI / 2);
    const housingMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1120,
        roughness: 0.35,
        metalness: 0.85,
      })
    );
    const housingMesh = new THREE.Mesh(housingGeo, housingMat);

    const lensGeo = this.trackStaticGeo(new THREE.CircleGeometry(0.39, 36));
    this.fixtureLensMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xf8fafc),
        emissiveIntensity: 2.0,
        roughness: 0.15,
      })
    );
    const lensMesh = new THREE.Mesh(lensGeo, this.fixtureLensMat);
    lensMesh.position.z = 0.072;
    fixtureGroup.add(housingMesh, lensMesh);
    this.add(fixtureGroup);

    const beamHeight = 4.35;
    const beamGeo = this.trackStaticGeo(
      new THREE.CylinderGeometry(0.42, 2.55, beamHeight, 56, 1, true)
    );
    beamGeo.translate(0, -beamHeight * 0.5, 0);

    this.volumetricMat = this.trackStaticMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: {value: new THREE.Color(0xeef6ff)},
          uAccentColor: {value: new THREE.Color(0xcbd5e1)},
          uTime: {value: 0},
          uOpacity: {value: this.baseBeamOpacity},
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vWorldPos;
          varying vec3 vLocalPos;

          void main() {
            vUv = uv;
            vLocalPos = position;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform vec3 uAccentColor;
          uniform float uTime;
          uniform float uOpacity;

          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vWorldPos;
          varying vec3 vLocalPos;

          void main() {
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float edgeFade = pow(abs(dot(normalize(vNormalWorld), viewDir)), 2.05);

            float topFade = smoothstep(1.0, 0.84, vUv.y);
            float verticalFalloff = pow(vUv.y, 1.15) * 0.72 + 0.12;
            float bottomFeather = smoothstep(0.0, 0.18, vUv.y);

            vec2 dirXZ = normalize(vLocalPos.xz + vec2(1e-5, 0.0));
            float c = dirXZ.x;
            float s = dirXZ.y;
            float shaftA = 0.5 + 0.5 * sin(c * 4.2 + s * 3.1 + uTime * 0.45);
            float shaftB = 0.5 + 0.5 * cos(s * 6.5 - c * 5.2 - uTime * 0.72 + vUv.y * 2.5);
            float shimmer = 0.82 + 0.18 * (shaftA * 0.6 + shaftB * 0.4);

            vec3 beamCol = mix(uAccentColor, uColor, smoothstep(0.08, 0.88, vUv.y));
            float alpha = edgeFade * topFade * verticalFalloff * bottomFeather * shimmer * uOpacity * 0.32;

            gl_FragColor = vec4(beamCol * alpha * 1.15, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );

    this.volumetricConeMesh = new THREE.Mesh(beamGeo, this.volumetricMat);
    this.volumetricConeMesh.position.copy(sourcePos);
    this.volumetricConeMesh.rotation.x = Math.atan2(-0.15, beamHeight);
    this.volumetricConeMesh.renderOrder = 6;
    this.add(this.volumetricConeMesh);

    this.floorLightPoolTex = createFloorLightPoolTexture();
    const poolGeo = this.trackStaticGeo(new THREE.CircleGeometry(2.55, 56));
    poolGeo.rotateX(-Math.PI / 2);
    this.floorPoolMat = this.trackStaticMat(
      new THREE.MeshBasicMaterial({
        map: this.floorLightPoolTex,
        color: 0xeef6ff,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.floorPoolMesh = new THREE.Mesh(poolGeo, this.floorPoolMat);
    this.floorPoolMesh.position.y = 0.107;
    this.floorPoolMesh.renderOrder = 2;
    this.add(this.floorPoolMesh);
  }

  applyCar(car: CarPreset): void {
    const spec = getShowroomSpecForCar(car);
    const lightProfile = computeShowroomLightingProfile(car, spec);

    this.ringMat.color.setHex(lightProfile.accentColorHex);
    this.ringMat.emissive.setHex(lightProfile.accentColorHex);
    this.studioRimLight.color.setHex(lightProfile.accentColorHex);

    // Update dynamic volumetric spotlight color, intensity, and aperture
    this.baseSpotIntensity = lightProfile.spotIntensity;
    this.baseBeamOpacity = lightProfile.beamOpacity;
    this.overheadSpotLight.color.setHex(lightProfile.beamColorHex);
    this.overheadSpotLight.angle = lightProfile.spotAngleRad;
    this.overheadSpotLight.intensity = lightProfile.spotIntensity;
    this.fixtureLensMat.emissive.setHex(lightProfile.beamColorHex);
    this.volumetricMat.uniforms.uColor.value.setHex(lightProfile.beamColorHex);
    this.volumetricMat.uniforms.uAccentColor.value.setHex(lightProfile.accentColorHex);
    this.volumetricMat.uniforms.uOpacity.value = lightProfile.beamOpacity;
    this.volumetricConeMesh.scale.set(
      lightProfile.beamBottomScale,
      1,
      lightProfile.beamBottomScale
    );
    this.floorPoolMat.color.setHex(lightProfile.beamColorHex);
    this.floorPoolMesh.scale.setScalar(lightProfile.beamBottomScale);

    this.currentShadowScaleX = lightProfile.shadowScaleX;
    this.currentShadowScaleZ = lightProfile.shadowScaleZ;

    if (this.activeCarId === car.id && this.carMount.children.length > 0) {
      return;
    }
    this.activeCarId = car.id;
    this.clearActiveCarMeshes();

    let cached = this.cachedGeos.get(car.id);
    if (!cached) {
      const showroomGeos = buildShowroomCarGeometries(spec);
      const wheelGeos = buildWheelArchetype(spec.wheelRadiusM, spec.wheelWidthM, spec.wheelStyle);
      cached = {
        geoSet: showroomGeos.geoSet,
        forgedCarbonGeo: showroomGeos.forgedCarbonGeo,
        brushedAluminumGeo: showroomGeos.brushedAluminumGeo,
        tireGeo: wheelGeos.tireGeo,
        rimGeo: wheelGeos.rimGeo,
        brakeGeo: wheelGeos.brakeGeo,
        caliperGeo: wheelGeos.caliperGeo,
      };
      this.cachedGeos.set(car.id, cached);
    }

    const isAurelia = car.id === 'aurelia_gt';
    const bodyMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: car.paintHex,
          roughness: isAurelia ? 0.19 : 0.18,
          metalness: isAurelia ? 0.56 : 0.50,
          envMapIntensity: 1.32,
        })
      : new THREE.MeshPhysicalMaterial({
          color: car.paintHex,
          roughness: isAurelia ? 0.18 : 0.17,
          metalness: isAurelia ? 0.60 : 0.52,
          clearcoat: 1.0,
          clearcoatRoughness: 0.045,
          clearcoatNormalMap:
            this.activeTier === 'low' ? null : this.orangePeelNormalTex,
          clearcoatNormalScale: new THREE.Vector2(0.055, 0.055),
          envMapIntensity: 1.36,
        });
    this.activeBodyMat = bodyMat;
    const glassMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x060b16,
          roughness: 0.05,
          metalness: 0.45,
          envMapIntensity: 1.75,
          transparent: true,
          opacity: 0.82,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x060b16,
          roughness: 0.04,
          metalness: 0.25,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.85,
          transparent: true,
          opacity: 0.82,
        });
    const useForgedCarbonTrim = car.category === 'Hypercar';
    const trimMat = new THREE.MeshStandardMaterial({
      color: isAurelia ? 0x10141c : useForgedCarbonTrim ? 0x262b35 : 0x161b26,
      map: isAurelia ? null : useForgedCarbonTrim ? this.forgedCarbonTex : this.carbonTex,
      roughness: isAurelia ? 0.34 : useForgedCarbonTrim ? 0.40 : 0.48,
      metalness: isAurelia ? 0.26 : 0.34,
      envMapIntensity: isAurelia ? 0.95 : 1.0,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: spec.darkChrome ? 0x64748b : 0xe2e8f0,
      roughness: spec.darkChrome ? 0.18 : 0.09,
      metalness: 0.96,
      envMapIntensity: spec.darkChrome ? 1.25 : 1.55,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(this.highBeamsEnabled ? 0xf8fcff : 0xdbeafe),
      emissiveIntensity: this.highBeamsEnabled ? 4.4 : 2.15,
      roughness: 0.08,
    });
    this.activeHeadMat = headMat;

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 1.65,
      roughness: 0.15,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      map: this.tireTex,
      roughnessMap: this.tireTex,
      bumpMap: this.tireTex,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.04,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: isAurelia ? 0xc2ccd9 : spec.darkChrome ? 0x94a3b8 : 0xdbe2ea,
      roughness: isAurelia ? 0.16 : 0.14,
      metalness: isAurelia ? 0.94 : 0.93,
      envMapIntensity: isAurelia ? 1.65 : 1.45,
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0xb6c0cc,
      map: this.rotorTex,
      roughnessMap: this.rotorTex,
      roughness: 0.32,
      metalness: 0.88,
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: spec.caliperHex,
      roughness: 0.24,
      metalness: 0.48,
    });

    const beamConeMat = new THREE.MeshBasicMaterial({
      map: this.floorLightPoolTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: this.highBeamsEnabled ? 0.34 : 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.headBeamConeMat = beamConeMat;

    this.activeMaterials.push(
      bodyMat,
      glassMat,
      trimMat,
      chromeMat,
      headMat,
      tailMat,
      tireMat,
      rimMat,
      rotorMat,
      caliperMat,
      beamConeMat
    );

    const carGroup = new THREE.Group();
    carGroup.position.y = 0.109;

    const frontBeamPool = new THREE.Mesh(this.beamConeGeo, beamConeMat);
    frontBeamPool.position.set(0, 0.003, -spec.lengthM * 0.5 - 1.35);
    frontBeamPool.renderOrder = 3;
    carGroup.add(frontBeamPool);

    // Soft elliptical car floor shadow (rotates in sync with the car on the turntable)
    const carShadowMesh = new THREE.Mesh(this.carShadowPlaneGeo, this.carShadowMat);
    carShadowMesh.position.y = 0.001;
    carShadowMesh.scale.set(this.currentShadowScaleX, 1, this.currentShadowScaleZ);
    carShadowMesh.renderOrder = 3;
    carGroup.add(carShadowMesh);

    const {geoSet, forgedCarbonGeo, brushedAluminumGeo, tireGeo, rimGeo, brakeGeo, caliperGeo} = cached;
    const bodyMesh = new THREE.Mesh(geoSet.bodyGeo, bodyMat);
    const glassMesh = new THREE.Mesh(geoSet.glassGeo, glassMat);
    const trimMesh = new THREE.Mesh(geoSet.trimGeo, trimMat);
    const chromeMesh = new THREE.Mesh(geoSet.chromeGeo, chromeMat);
    const headMesh = new THREE.Mesh(geoSet.headlightGeo, headMat);
    const tailMesh = new THREE.Mesh(geoSet.taillightGeo, tailMat);

    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    chromeMesh.castShadow = true;
    chromeMesh.receiveShadow = true;

    carGroup.add(bodyMesh, glassMesh, trimMesh, chromeMesh, headMesh, tailMesh);

    if (forgedCarbonGeo) {
      const forgedCarbonMat = this.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: 0x3b424d,
            map: this.forgedCarbonTex,
            roughnessMap: this.forgedCarbonTex,
            roughness: 0.30,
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
      const forgedCarbonMesh = new THREE.Mesh(forgedCarbonGeo, forgedCarbonMat);
      forgedCarbonMesh.castShadow = true;
      forgedCarbonMesh.receiveShadow = true;
      carGroup.add(forgedCarbonMesh);
    }

    if (brushedAluminumGeo) {
      const brushedAlumMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: this.brushedAlumTex,
        roughnessMap: this.brushedAlumTex,
        bumpMap: this.brushedAlumTex,
        bumpScale: 0.004,
        roughness: 0.25,
        metalness: 0.90,
        envMapIntensity: 1.55,
      });
      this.activeMaterials.push(brushedAlumMat);
      const brushedAlumMesh = new THREE.Mesh(brushedAluminumGeo, brushedAlumMat);
      brushedAlumMesh.castShadow = true;
      brushedAlumMesh.receiveShadow = true;
      carGroup.add(brushedAlumMesh);
    }

    const castWheelShadows = this.activeTier === 'high';
    const trackHalf = spec.widthM * 0.5 - spec.wheelWidthM * 0.48;
    for (const side of [-1, 1]) {
      for (const axleZ of [spec.frontAxleZ, spec.rearAxleZ]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(side * trackHalf, spec.wheelRadiusM, axleZ);
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.castShadow = castWheelShadows;
        tire.receiveShadow = true;
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.castShadow = castWheelShadows;
        rim.receiveShadow = true;
        this.wheelShadowMeshes.push(tire, rim);
        const rotor = new THREE.Mesh(brakeGeo, rotorMat);
        rotor.position.x = -side * 0.025;
        const caliper = new THREE.Mesh(caliperGeo, caliperMat);
        caliper.position.x = -side * 0.015;
        if (axleZ > 0) caliper.rotation.x = -Math.PI * 0.35;
        wGroup.add(tire, rim, rotor, caliper);
        carGroup.add(wGroup);
      }
    }

    this.carMount.add(carGroup);
  }

  setShadowContext(
    nightFactor: number,
    isShowroomMode: boolean,
    solarTintHex = 0xf8fafc
  ): void {
    if (!this.studioKeyLight) return;
    const cfg = computeShowroomKeyShadowConfig({
      nightFactor,
      isShowroomMode,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.studioKeyLight.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    this.studioKeyLight.target.position.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    this.studioKeyLight.color.setHex(0xf8fafc).lerp(
      new THREE.Color(solarTintHex),
      nightFactor >= 0.5 ? 0.22 : 0.42
    );
    this.studioKeyLight.castShadow = cfg.castShadow;
    this.studioKeyLight.intensity = cfg.castShadow ? 2.1 : 1.35;
    this.studioKeyLight.shadow.mapSize.set(cfg.mapSize, cfg.mapSize);
    this.studioKeyLight.shadow.camera.left = -cfg.frustumHalfExtent;
    this.studioKeyLight.shadow.camera.right = cfg.frustumHalfExtent;
    this.studioKeyLight.shadow.camera.top = cfg.frustumHalfExtent;
    this.studioKeyLight.shadow.camera.bottom = -cfg.frustumHalfExtent;
    this.studioKeyLight.shadow.camera.near = cfg.near;
    this.studioKeyLight.shadow.camera.far = cfg.far;
    this.studioKeyLight.shadow.camera.updateProjectionMatrix();
    this.studioKeyLight.shadow.radius = cfg.shadowRadius;
    this.studioKeyLight.shadow.bias = cfg.bias;
    this.studioKeyLight.shadow.normalBias = cfg.normalBias;
  }

  setHeadlightsHighBeam(enabled: boolean): void {
    this.highBeamsEnabled = enabled;
    if (this.activeHeadMat) {
      this.activeHeadMat.emissive.setHex(enabled ? 0xf8fcff : 0xdbeafe);
      this.activeHeadMat.emissiveIntensity = enabled ? 4.4 : 1.85;
    }
    if (this.headBeamConeMat) {
      this.headBeamConeMat.opacity = enabled ? 0.34 : 0.0;
    }
  }

  isHeadlightsHighBeam(): boolean {
    return this.highBeamsEnabled;
  }

  setTurntableTarget(angleRad: number | null, autoRotate: boolean): void {
    const wasTargeted = this.targetTurntableAngle !== null;
    this.targetTurntableAngle = angleRad;
    this.autoRotateEnabled = autoRotate;
    if (autoRotate && angleRad === null && !wasTargeted) {
      this.manualPauseTimer = Math.max(this.manualPauseTimer, 3.0);
    } else if (autoRotate) {
      this.manualPauseTimer = 0;
    }
  }

  rotateBy(deltaRad: number): void {
    this.targetTurntableAngle = null;
    this.turntableAngle += deltaRad;
    this.turntable.rotation.y = this.turntableAngle;
    this.manualPauseTimer = 1.8;
  }

  update(dt: number): void {
    if (!this.visible) return;

    // Advance volumetric beam light-shaft drift and subtle studio spotlight breathing
    this.beamAnimTime += dt;
    this.volumetricMat.uniforms.uTime.value = this.beamAnimTime;
    const breathe = 1.0 + Math.sin(this.beamAnimTime * 1.45) * 0.06;
    this.overheadSpotLight.intensity = this.baseSpotIntensity * breathe;
    this.volumetricMat.uniforms.uOpacity.value = this.baseBeamOpacity * (0.94 + 0.06 * breathe);
    this.floorPoolMat.opacity = 0.22 + 0.04 * breathe;

    if (this.targetTurntableAngle !== null) {
      // Shortest-angle damped turntable alignment for inspection views
      let diff = (this.targetTurntableAngle - this.turntableAngle) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const step = Math.min(1, dt * 14.0);
      this.turntableAngle += diff * step;
      this.turntable.rotation.y = this.turntableAngle;
      if (Math.abs(diff) < 0.004) {
        this.turntableAngle = this.targetTurntableAngle;
        this.turntable.rotation.y = this.turntableAngle;
      }
      return;
    }

    if (!this.autoRotateEnabled) return;
    if (this.manualPauseTimer > 0) {
      this.manualPauseTimer = Math.max(0, this.manualPauseTimer - dt);
      return;
    }
    this.turntableAngle += this.autoRotateSpeed * dt;
    this.turntable.rotation.y = this.turntableAngle;
  }

  setGraphicsProfile(tier: 'low' | 'medium' | 'high'): void {
    this.activeTier = tier;
    const fullLights = tier === 'high';
    if (this.softFillLight) this.softFillLight.visible = fullLights;
    if (this.lowFrontBounceLight) this.lowFrontBounceLight.visible = fullLights;
    if (this.rearRightRimLight) {
      this.rearRightRimLight.intensity = fullLights ? 5.2 : 5.9;
    }
    if (this.lowWheelFillLight) {
      this.lowWheelFillLight.intensity = fullLights ? 2.5 : 3.4;
    }
    for (const m of this.wheelShadowMeshes) {
      m.castShadow = fullLights;
    }
    if (this.activeBodyMat instanceof THREE.MeshPhysicalMaterial) {
      const wantMap = tier === 'low' ? null : this.orangePeelNormalTex;
      if (this.activeBodyMat.clearcoatNormalMap !== wantMap) {
        this.activeBodyMat.clearcoatNormalMap = wantMap;
        this.activeBodyMat.needsUpdate = true;
      }
    }
  }

  private clearActiveCarMeshes(): void {
    this.activeHeadMat = null;
    this.headBeamConeMat = null;
    this.activeBodyMat = null;
    this.wheelShadowMeshes = [];
    this.carMount.clear();
    for (const mat of this.activeMaterials) {
      mat.dispose();
    }
    this.activeMaterials = [];
  }

  dispose(): void {
    this.clearActiveCarMeshes();
    for (const entry of this.cachedGeos.values()) {
      entry.geoSet.bodyGeo.dispose();
      entry.geoSet.glassGeo.dispose();
      entry.geoSet.trimGeo.dispose();
      entry.geoSet.chromeGeo.dispose();
      entry.geoSet.headlightGeo.dispose();
      entry.geoSet.taillightGeo.dispose();
      entry.geoSet.leftSignalGeo.dispose();
      entry.geoSet.rightSignalGeo.dispose();
      entry.forgedCarbonGeo?.dispose();
      entry.brushedAluminumGeo?.dispose();
      entry.tireGeo.dispose();
      entry.rimGeo.dispose();
      entry.brakeGeo.dispose();
      entry.caliperGeo.dispose();
    }
    this.cachedGeos.clear();
    for (const g of this.staticGeometries) g.dispose();
    for (const m of this.staticMaterials) m.dispose();
    this.carContactShadowTex?.dispose();
    this.plinthFloorShadowTex?.dispose();
    this.floorLightPoolTex?.dispose();
    this.rotorTex?.dispose();
    this.tireTex?.dispose();
    this.carbonTex?.dispose();
    this.forgedCarbonTex?.dispose();
    this.brushedAlumTex?.dispose();
    this.orangePeelNormalTex?.dispose();
    this.overheadSpotLight?.dispose?.();
  }
}
