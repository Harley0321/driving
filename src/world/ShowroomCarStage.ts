import * as THREE from 'three';
import type {ResolvedGraphicsTier} from '../sim/drivingSettings';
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
  createTurntableDeckTexture,
  resolveCarWeatherSurfaceState,
  updateCarWeatherUniforms,
  type CarWeatherSurfaceUniforms,
  createSeatLeatherPBRMaps,
  type SeatPBRTextureSet,
} from './materials';
import {
  buildShowroomCarGeometries,
  buildWheelArchetype,
  computeWheelMountHalfTrack,
  getAxleWheelDimensions,
  getMountedWheelRadiusM,
  type CarVisualArchetype,
  type TrafficBodyGeometrySet,
  type TrafficBodyStyle,
  type TrafficCarSpec,
} from './trafficCars';
import type {CarId, CarPreset} from '../types';
import {
  TIRE_TYPE_SPECS,
  getCarPaintFinishSpec,
  getDefaultCarPaintSelection,
  getDefaultShowroomBackgroundSelection,
  normalizePaintHex,
  resolveRimMaterialSpec,
  resolveShowroomBackgroundSpec,
  type CarBodyDesignSelection,
  type CarPaintFinish,
  type CarPaintSelection,
  type CarShowroomBackgroundSelection,
  type CarWheelSelection,
  type ShowroomBackgroundSpec,
} from '../sim/carCustomization';
import {getAcousticSpecForCar, resolveCarEngineSoundType} from '../sim/engineAcoustics';
import {getFrontDesignSignature, resolveFrontDesignProfile} from './frontDesignProfiles';
import {getRearDesignSignature, resolveRearDesignProfile} from './rearDesignProfiles';
import {computeShowroomKeyShadowConfig} from './shadowLighting';
import {
  getBundledShowroomTexturePath,
  shouldUseBundledShowroomTextures,
  type ShowroomDetailTextureId,
} from './visualAssets';
import {ShowroomEnvironmentRig} from './showroomBackgrounds';
import {
  applyShowroomPanelPose,
  partitionShowroomArticulatedPanels,
  type ShowroomArticulatedPanels,
  type ShowroomOpenPanelsState,
  type ShowroomPanelAnimState,
  type ShowroomPanelGroupRig,
  type ShowroomPanelKey,
} from './showroomPanels';

export type {ShowroomOpenPanelsState, ShowroomPanelKey};

const WINGED_CAR_IDS = new Set<CarId>([
  'veltari_solen',
  'nordmark_skagen',
  'bellerive_couronne',
  'valcaro_breva',
  'morven_stratum',
  'nordmark_kalmar',
  'veltari_astrale',
  'morven_cairn',
  'tauern_grat9',
  'caldera_mojave',
  'morven_severn',
  'tauern_karst6',
  'valcaro_saetta',
  'caldera_redrock',
  'caldera_riptide',
  'eisenhart_sturm',
  'asagiri_hayate_drift',
  'kurogane_raiju_awd',
  'tatsumi_rekka_rs',
  'shiden_hibiki_cs',
  'hoshino_kurokaze_4w',
]);

const LUXURY_SALOON_IDS = new Set<CarId>([
  'margrave_palladian',
  'margrave_nocturne',
  'eisenhart_archon',
  'margrave_belgravia',
  'tauern_brenner',
  'hoshino_arashi_b4',
  'tatsumi_rekka_rs',
]);

const LUXURY_COUPE_IDS = new Set<CarId>([
  'bellerive_lumiere',
  'margrave_henley',
  'morven_cambria',
  'veltari_lario',
  'eisenhart_greif',
  'kurogane_akira',
  'asagiri_hakone_lt',
  'tatsumi_suisei_r',
  'shiden_kaze_r2',
  'asagiri_hayate_drift',
  'kurogane_raiju_awd',
]);

const HATCHBACK_IDS = new Set<CarId>([
  'shiden_hibiki_cs',
  'hoshino_kurokaze_4w',
]);

const LUXURY_SUV_IDS = new Set<CarId>([
  'margrave_bastion',
  'eisenhart_colossus',
  'margrave_savile',
]);

const CAR_ARCHETYPE_MAP: Record<CarId, CarVisualArchetype> = {
  veltari_solen: 'hyper_solen',
  nordmark_skagen: 'hyper_skagen',
  bellerive_couronne: 'hyper_couronne',
  valcaro_breva: 'hyper_breva',
  veltari_rubino: 'super_rubino',
  morven_severn: 'super_severn',
  tauern_karst6: 'tauern_karst',
  morven_stratum: 'hyper_stratum',
  nordmark_kalmar: 'hyper_kalmar',
  veltari_astrale: 'hyper_astrale',
  morven_cairn: 'hyper_cairn',
  tauern_grat9: 'hyper_grat9',
  caldera_mojave: 'hyper_mojave',
  tauern_kamm: 'tauern_kamm',
  kurogane_raijin: 'super_raijin',
  valcaro_saetta: 'super_saetta',
  caldera_redrock: 'track_redrock',
  caldera_riptide: 'super_riptide',
  eisenhart_sturm: 'track_sturm',
  veltari_svelto: 'super_svelto',
  margrave_palladian: 'luxury_margrave',
  margrave_nocturne: 'luxury_margrave',
  margrave_bastion: 'luxury_margrave',
  eisenhart_archon: 'luxury_eisenhart',
  eisenhart_colossus: 'luxury_eisenhart',
  margrave_belgravia: 'luxury_belgravia',
  margrave_savile: 'luxury_belgravia',
  margrave_henley: 'luxury_belgravia',
  morven_cambria: 'luxury_cambria',
  veltari_lario: 'luxury_lario',
  tauern_brenner: 'tauern_brenner',
  eisenhart_greif: 'luxury_greif',
  kurogane_akira: 'luxury_akira',
  bellerive_lumiere: 'luxury_lumiere',
  asagiri_hakone_lt: 'jdm_liftback',
  tatsumi_suisei_r: 'jdm_street_gt',
  shiden_kaze_r2: 'jdm_rotary_fastback',
  asagiri_hayate_drift: 'jdm_widebody_drift',
  kurogane_raiju_awd: 'jdm_track_awd',
  hoshino_arashi_b4: 'jdm_rally_sedan',
  tatsumi_rekka_rs: 'jdm_tarmac_sedan',
  shiden_hibiki_cs: 'jdm_hot_hatch',
  hoshino_kurokaze_4w: 'jdm_awd_hatch',
  tatsumi_sora_m: 'jdm_mid_sports',
};

const CAR_DIMENSION_OVERRIDES: Partial<
  Record<
    CarId,
    {
      frontOverhangShare?: number;
      cabinShiftZ?: number;
      wheelStyle?:
        | 'prism_5'
        | 'helix_10'
        | 'aero_blade'
        | 'mesh_14'
        | 'monolith_disc'
        | 'forged_6'
        | 'drift_dish_5'
        | 'rally_multi_12';
      wingStyle?:
        | 'none'
        | 'ducktail'
        | 'swan_neck'
        | 'dual_tier'
        | 'active_curved'
        | 'twin_fins'
        | 'gt_drift'
        | 'hatch_roof';
      darkChrome?: boolean;
    }
  >
> = {
  veltari_solen: {frontOverhangShare: 0.49, cabinShiftZ: -0.18, wheelStyle: 'aero_blade', wingStyle: 'active_curved'},
  nordmark_skagen: {frontOverhangShare: 0.47, cabinShiftZ: -0.22, wheelStyle: 'aero_blade', wingStyle: 'twin_fins'},
  bellerive_couronne: {frontOverhangShare: 0.48, cabinShiftZ: -0.14, wheelStyle: 'aero_blade', wingStyle: 'active_curved'},
  valcaro_breva: {frontOverhangShare: 0.49, cabinShiftZ: -0.18, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  morven_stratum: {frontOverhangShare: 0.49, cabinShiftZ: -0.22, wheelStyle: 'aero_blade', wingStyle: 'swan_neck'},
  nordmark_kalmar: {frontOverhangShare: 0.49, cabinShiftZ: -0.20, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  veltari_astrale: {frontOverhangShare: 0.50, cabinShiftZ: -0.18, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  morven_cairn: {frontOverhangShare: 0.49, cabinShiftZ: -0.16, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  tauern_grat9: {frontOverhangShare: 0.50, cabinShiftZ: -0.14, wheelStyle: 'prism_5', wingStyle: 'swan_neck'},
  caldera_mojave: {frontOverhangShare: 0.48, cabinShiftZ: -0.18, wheelStyle: 'aero_blade', wingStyle: 'dual_tier'},
  veltari_rubino: {frontOverhangShare: 0.49, cabinShiftZ: -0.16, wheelStyle: 'prism_5', wingStyle: 'ducktail'},
  morven_severn: {frontOverhangShare: 0.51, cabinShiftZ: -0.14, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  tauern_karst6: {frontOverhangShare: 0.485, cabinShiftZ: -0.02, wheelStyle: 'prism_5', wingStyle: 'swan_neck'},
  tauern_kamm: {frontOverhangShare: 0.50, cabinShiftZ: -0.12, wheelStyle: 'prism_5', wingStyle: 'ducktail'},
  kurogane_raijin: {frontOverhangShare: 0.48, cabinShiftZ: 0.14, wheelStyle: 'prism_5', wingStyle: 'ducktail'},
  valcaro_saetta: {frontOverhangShare: 0.50, cabinShiftZ: -0.16, wheelStyle: 'prism_5', wingStyle: 'swan_neck'},
  caldera_redrock: {frontOverhangShare: 0.51, cabinShiftZ: -0.20, wheelStyle: 'prism_5', wingStyle: 'active_curved'},
  caldera_riptide: {frontOverhangShare: 0.50, cabinShiftZ: -0.14, wheelStyle: 'prism_5', wingStyle: 'swan_neck'},
  eisenhart_sturm: {frontOverhangShare: 0.46, cabinShiftZ: 0.22, wheelStyle: 'prism_5', wingStyle: 'dual_tier'},
  veltari_svelto: {frontOverhangShare: 0.50, cabinShiftZ: -0.14, wheelStyle: 'prism_5', wingStyle: 'ducktail'},
  margrave_palladian: {frontOverhangShare: 0.43, wheelStyle: 'monolith_disc', wingStyle: 'none'},
  margrave_nocturne: {frontOverhangShare: 0.44, wheelStyle: 'mesh_14', wingStyle: 'none', darkChrome: true},
  margrave_bastion: {frontOverhangShare: 0.45, wheelStyle: 'mesh_14', wingStyle: 'none', darkChrome: true},
  eisenhart_archon: {frontOverhangShare: 0.45, wheelStyle: 'monolith_disc', wingStyle: 'none'},
  eisenhart_colossus: {frontOverhangShare: 0.46, wheelStyle: 'monolith_disc', wingStyle: 'none'},
  margrave_belgravia: {frontOverhangShare: 0.46, wheelStyle: 'mesh_14', wingStyle: 'none'},
  margrave_savile: {frontOverhangShare: 0.46, wheelStyle: 'mesh_14', wingStyle: 'none'},
  margrave_henley: {frontOverhangShare: 0.46, cabinShiftZ: 0.14, wheelStyle: 'mesh_14', wingStyle: 'ducktail'},
  morven_cambria: {frontOverhangShare: 0.47, cabinShiftZ: 0.18, wheelStyle: 'mesh_14', wingStyle: 'ducktail'},
  veltari_lario: {frontOverhangShare: 0.48, cabinShiftZ: 0.18, wheelStyle: 'mesh_14', wingStyle: 'ducktail'},
  tauern_brenner: {frontOverhangShare: 0.46, cabinShiftZ: 0.02, wheelStyle: 'mesh_14', wingStyle: 'none'},
  eisenhart_greif: {frontOverhangShare: 0.46, cabinShiftZ: 0.16, wheelStyle: 'prism_5', wingStyle: 'ducktail'},
  kurogane_akira: {frontOverhangShare: 0.47, cabinShiftZ: 0.16, wheelStyle: 'mesh_14', wingStyle: 'ducktail'},
  bellerive_lumiere: {
    frontOverhangShare: 0.441176,
    cabinShiftZ: 0.30,
    wheelStyle: 'helix_10',
    wingStyle: 'active_curved',
    darkChrome: false,
  },
  asagiri_hakone_lt: {frontOverhangShare: 0.46, cabinShiftZ: 0.14, wheelStyle: 'drift_dish_5', wingStyle: 'ducktail'},
  tatsumi_suisei_r: {frontOverhangShare: 0.47, cabinShiftZ: 0.20, wheelStyle: 'forged_6', wingStyle: 'ducktail'},
  shiden_kaze_r2: {frontOverhangShare: 0.47, cabinShiftZ: 0.18, wheelStyle: 'forged_6', wingStyle: 'ducktail'},
  asagiri_hayate_drift: {frontOverhangShare: 0.46, cabinShiftZ: 0.16, wheelStyle: 'drift_dish_5', wingStyle: 'gt_drift', darkChrome: true},
  kurogane_raiju_awd: {frontOverhangShare: 0.46, cabinShiftZ: 0.12, wheelStyle: 'forged_6', wingStyle: 'dual_tier', darkChrome: true},
  hoshino_arashi_b4: {frontOverhangShare: 0.48, cabinShiftZ: 0.04, wheelStyle: 'rally_multi_12', wingStyle: 'ducktail'},
  tatsumi_rekka_rs: {frontOverhangShare: 0.47, cabinShiftZ: 0.04, wheelStyle: 'rally_multi_12', wingStyle: 'dual_tier', darkChrome: true},
  shiden_hibiki_cs: {frontOverhangShare: 0.48, cabinShiftZ: 0.10, wheelStyle: 'forged_6', wingStyle: 'hatch_roof'},
  hoshino_kurokaze_4w: {frontOverhangShare: 0.48, cabinShiftZ: 0.08, wheelStyle: 'rally_multi_12', wingStyle: 'hatch_roof', darkChrome: true},
  tatsumi_sora_m: {frontOverhangShare: 0.49, cabinShiftZ: -0.16, wheelStyle: 'forged_6', wingStyle: 'ducktail'},
};

/**
 * Derives a true 1:1 scale, category-faithful, original 3D exterior spec
 * for any of the 44 showroom vehicles directly from configured chassis dimensions.
 */
export function getShowroomSpecForCar(
  car: CarPreset,
  customDesign?: Partial<CarBodyDesignSelection>,
  customWheels?: Partial<CarWheelSelection>
): TrafficCarSpec {
  const accentHexNum = Number.parseInt(car.accentHex.replace('#', ''), 16);
  const caliperHex = Number.isFinite(accentHexNum) ? accentHexNum : 0x38bdf8;

  let style: TrafficBodyStyle = 'supercar';
  if (HATCHBACK_IDS.has(car.id)) {
    style = 'hatchback';
  } else if (LUXURY_SALOON_IDS.has(car.id)) {
    style = 'sedan';
  } else if (LUXURY_SUV_IDS.has(car.id)) {
    style = 'suv';
  } else if (LUXURY_COUPE_IDS.has(car.id)) {
    style = 'coupe';
  } else if (car.category === 'Hypercar' || car.category === 'Supercar') {
    style = 'supercar';
  }

  const isSaloon = style === 'sedan';
  const isSuv = style === 'suv';
  const ov = CAR_DIMENSION_OVERRIDES[car.id] ?? {};

  const halfL = car.lengthM * 0.5;
  const totalOverhang = Math.max(0.4, car.lengthM - car.wheelbaseM);
  const frontOverhangShare = ov.frontOverhangShare ?? (isSaloon || isSuv ? 0.46 : 0.49);
  const frontOverhang = totalOverhang * frontOverhangShare;
  const frontAxleZ = Number((-halfL + frontOverhang).toFixed(4));
  const rearAxleZ = Number((frontAxleZ + car.wheelbaseM).toFixed(4));

  const frontVariant = customDesign?.front;
  const rearVariant = customDesign?.rear;

  let wingStyle = ov.wingStyle;
  let hasWing = WINGED_CAR_IDS.has(car.id);
  let quadExhaust =
    car.category === 'Luxury'
      ? false
      : car.category === 'Supercar'
        ? true
        : resolveRearDesignProfile({carId: car.id, style, rearVariant}).exhaust.isQuad;

  if (rearVariant === 'luxury') {
    wingStyle = 'none';
    hasWing = false;
    quadExhaust = false;
  } else if (rearVariant === 'sporty') {
    wingStyle = style === 'hatchback' ? 'hatch_roof' : 'ducktail';
    hasWing = style === 'hatchback';
    quadExhaust = true;
  } else if (rearVariant === 'aggressive') {
    wingStyle = 'dual_tier';
    hasWing = true;
    quadExhaust = true;
  }

  const acousticSpec = getAcousticSpecForCar(car);
  return {
    id: `showroom_${car.id}`,
    carId: car.id,
    frontDesignId: car.id,
    frontVariant,
    rearVariant,
    brandId: car.brandId,
    style,
    archetype: CAR_ARCHETYPE_MAP[car.id] ?? 'hyper_solen',
    wheelStyle: customWheels?.style ?? ov.wheelStyle,
    tireType: customWheels?.tireType,
    rimSize: customWheels?.rimSize,
    wingStyle,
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
    lengthM: car.lengthM,
    widthM: car.widthM,
    heightM: car.heightM,
    wheelRadiusM: car.frontWheelRadiusM,
    wheelWidthM: car.rearWheelWidthM,
    frontWheelRadiusM: car.frontWheelRadiusM,
    rearWheelRadiusM: car.rearWheelRadiusM,
    frontWheelWidthM: car.frontWheelWidthM,
    rearWheelWidthM: car.rearWheelWidthM,
    frontTrackM: car.frontTrackM,
    rearTrackM: car.rearTrackM,
    frontAxleZ,
    rearAxleZ,
    groundClearanceM: car.id === 'bellerive_lumiere' ? 0.105 : car.groundClearanceM,
    hasWing,
    quadExhaust,
    engineType: resolveCarEngineSoundType(car),
    engineLabel: car.engineLabel,
    cylinders: acousticSpec.cylinders,
    isTurbocharged: acousticSpec.isTurbocharged,
    powerHp: car.powerHp,
    peakTorqueNm: car.peakTorqueNm,
    idleRpm: car.idleRpm,
    redlineRpm: car.redlineRpm,
  };
}

/**
 * Geometry-only cache signature (excludes paint/finish so smooth color/finish previews
 * update the active PBR body material without rebuilding meshes).
 */
export function computeCarGeometrySignature(
  car: CarPreset,
  spec: TrafficCarSpec = getShowroomSpecForCar(car)
): string {
  return [
    'v2_pbr_detail',
    car.id,
    car.accentHex,
    spec.style,
    spec.archetype ?? '',
    spec.frontVariant ?? 'stock',
    spec.rearVariant ?? 'stock',
    spec.wheelStyle ?? '',
    spec.tireType ?? '',
    spec.rimSize ?? '',
    spec.wingStyle ?? '',
    spec.cabinPhilosophy ?? '',
    spec.cabinShiftZ ?? 0,
    spec.darkChrome ? '1' : '0',
    spec.hasWing ? '1' : '0',
    spec.quadExhaust ? '1' : '0',
    spec.caliperHex.toString(16),
    spec.lengthM.toFixed(3),
    spec.widthM.toFixed(3),
    spec.heightM.toFixed(3),
    spec.frontAxleZ.toFixed(3),
    spec.rearAxleZ.toFixed(3),
    (spec.frontWheelRadiusM ?? spec.wheelRadiusM).toFixed(3),
    (spec.rearWheelRadiusM ?? spec.wheelRadiusM).toFixed(3),
    (spec.frontTrackM ?? spec.widthM).toFixed(3),
    (spec.rearTrackM ?? spec.widthM).toFixed(3),
    spec.groundClearanceM.toFixed(3),
    getFrontDesignSignature(resolveFrontDesignProfile(spec)),
    getRearDesignSignature(resolveRearDesignProfile(spec)),
  ].join('|');
}

/**
 * Deterministic visual signature of a car's exterior 3D specification.
 * Any change to paint, finish, wheels, wing, dimensions, ride height, chrome, or
 * archetype produces a new signature and automatically invalidates cached
 * garage thumbnails and showroom state.
 */
export function computeCarDesignSignature(
  car: CarPreset,
  spec: TrafficCarSpec = getShowroomSpecForCar(car),
  customPaint?: Partial<CarPaintSelection>,
  customWheels?: Partial<CarWheelSelection>
): string {
  const defaultPaint = getDefaultCarPaintSelection(car);
  const resolvedHex = normalizePaintHex(customPaint?.colorHex, defaultPaint.colorHex);
  const resolvedFinish = customPaint?.finish ?? defaultPaint.finish;
  const wheelRimColorSig =
    customWheels?.rimColorPreset || customWheels?.rimColorHex !== undefined
      ? `${customWheels?.rimColorPreset ?? 'custom'}:${normalizePaintHex(customWheels?.rimColorHex, 0xdbe2ea).toString(16).padStart(6, '0')}`
      : '';
  return [
    computeCarGeometrySignature(car, spec),
    resolvedHex.toString(16).padStart(6, '0'),
    resolvedFinish,
    wheelRimColorSig,
  ].join('|');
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

  const isTall = spec.style === 'sedan' || spec.style === 'suv' || spec.style === 'hatchback';
  const beamBottomScale = isTall ? 1.08 : spec.style === 'coupe' ? 1.02 : 0.96;
  const spotAngleRad = isTall ? 0.72 : 0.65;
  const spotIntensity = car.category === 'Hypercar' ? 9.0 : car.category === 'Supercar' ? 8.5 : 8.0;
  const beamOpacity = car.category === 'Luxury' ? 0.11 : 0.13;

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
  private plinthBaseMat!: THREE.MeshStandardMaterial;
  private plinthDeckMat!: THREE.MeshStandardMaterial;
  private cycloramaMeshMat!: THREE.MeshStandardMaterial;
  private cycloramaFloorMat!: THREE.MeshStandardMaterial;
  private softboxMat!: THREE.MeshStandardMaterial;
  private softboxGroup = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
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
  private headlightPoolTex: THREE.CanvasTexture | null = null;
  private turntableDeckTex: THREE.DataTexture | null = null;
  private carShadowPlaneGeo!: THREE.PlaneGeometry;
  private beamConeGeo!: THREE.PlaneGeometry;
  private carShadowMat!: THREE.MeshBasicMaterial;
  private currentShadowScaleX = 2.8;
  private currentShadowScaleZ = 5.8;

  private activeCarId: CarId | null = null;
  private activeGeoSig: string | null = null;
  private activePaintState: CarPaintSelection = {colorHex: 0xdbeafe, finish: 'glossy'};
  private targetPaintState: CarPaintSelection = {colorHex: 0xdbeafe, finish: 'glossy'};
  private targetPaintColor = new THREE.Color(0xdbeafe);
  private currentPaintColor = new THREE.Color(0xdbeafe);
  private paintTransitionActive = false;
  private paintCurrentParams = {
    roughness: 0.11,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    clearcoatNormalScale: 0.045,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.0,
    sheenRoughness: 0.3,
    envMapIntensity: 1.62,
  };
  private paintTargetParams = {
    roughness: 0.11,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    clearcoatNormalScale: 0.045,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    sheen: 0.0,
    sheenRoughness: 0.3,
    envMapIntensity: 1.62,
  };
  private readonly _tmpPearlSheenColor = new THREE.Color();
  private readonly _pearlWhiteColor = new THREE.Color(0xe0f2fe);
  private turntableAngle = Math.PI - 0.60; // Low-angle front-3/4 hero presentation
  private targetTurntableAngle: number | null = null;
  private autoRotateEnabled = true;
  private autoRotateSpeed = 0.075;
  private manualPauseTimer = 3.2;
  private dragVelocityRadS = 0;
  private beamAnimTime = 0;

  // High-beam toggle & shared procedural car PBR textures
  private highBeamsEnabled = false;
  private activeTier: ResolvedGraphicsTier = 'high';
  private activeSpec: TrafficCarSpec | null = null;
  private openPanels: ShowroomOpenPanelsState = {
    doors: false,
    hood: false,
    trunk: false,
  };
  private panelAnim: ShowroomPanelAnimState = {
    doors: 0,
    hood: 0,
    trunk: 0,
  };
  private activePanelRig: ShowroomPanelGroupRig | null = null;
  private activeBodyMat: THREE.Material | null = null;
  private activeRimMat: THREE.Material | null = null;
  private activeTireMat: THREE.MeshStandardMaterial | null = null;
  private activeRotorMat: THREE.MeshStandardMaterial | null = null;
  private activeInteriorMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private wheelShadowMeshes: THREE.Mesh[] = [];
  private inspectionZoomFactor = 1.0;
  private closeDetailTextures: {
    paintNormal: THREE.DataTexture;
    seat: SeatPBRTextureSet;
    tire: THREE.CanvasTexture | null;
    rotor: THREE.CanvasTexture | null;
  } | null = null;
  private baseSeatPbr: SeatPBRTextureSet | null = null;
  private activeHeadMat: THREE.MeshStandardMaterial | null = null;
  private headBeamConeMat: THREE.MeshBasicMaterial | null = null;
  private rotorTex: THREE.CanvasTexture | null = null;
  private tireTex: THREE.CanvasTexture | null = null;
  private carbonTex: THREE.CanvasTexture | null = null;
  private forgedCarbonTex: THREE.CanvasTexture | null = null;
  private brushedAlumTex: THREE.DataTexture | null = null;
  private orangePeelNormalTex: THREE.DataTexture | null = null;
  private carWeatherUniforms: CarWeatherSurfaceUniforms = createCarWeatherUniforms();
  private cycloramaGroup = new THREE.Group();
  private environmentRig = new ShowroomEnvironmentRig();
  private backgroundSelection: CarShowroomBackgroundSelection =
    getDefaultShowroomBackgroundSelection();
  private activeBackgroundSpec: ShowroomBackgroundSpec = resolveShowroomBackgroundSpec(
    getDefaultShowroomBackgroundSelection()
  );

  private cachedGeos = new Map<
    CarId,
    {
      signature: string;
      geoSet: TrafficBodyGeometrySet;
      interiorGeo: THREE.BufferGeometry | null;
      panels: ShowroomArticulatedPanels;
      forgedCarbonGeo: THREE.BufferGeometry | null;
      brushedAluminumGeo: THREE.BufferGeometry | null;
      frontWheelGeos: ReturnType<typeof buildWheelArchetype>;
      rearWheelGeos: ReturnType<typeof buildWheelArchetype>;
    }
  >();
  private activeMaterials: THREE.Material[] = [];
  private showroomDetailTextures = new Map<ShowroomDetailTextureId, THREE.Texture>();
  private showroomTextureLoads = new Set<ShowroomDetailTextureId>();
  private showroomTextureLoader = new THREE.TextureLoader();
  private showroomTextureGeneration = 0;
  private showroomTextureTier: ResolvedGraphicsTier = 'high';
  private showroomStageDisposed = false;
  private activeCarForShowroomTextures: CarPreset | null = null;
  private activeTrimMat: THREE.MeshStandardMaterial | null = null;
  private activeForgedCarbonMat: THREE.Material | null = null;
  private activeBrushedAlumMat: THREE.MeshStandardMaterial | null = null;
  private staticGeometries: THREE.BufferGeometry[] = [];
  private staticMaterials: THREE.Material[] = [];

  constructor(isSoftwareGl = false) {
    super();
    this.isSoftwareGl = isSoftwareGl;
    this.baseSeatPbr = createSeatLeatherPBRMaps('smooth_nappa', 4, 256);
    this.name = 'Showroom Car Stage';
    this.position.set(0, 0.04, -4.35);

    updateCarWeatherUniforms(
      this.carWeatherUniforms,
      resolveCarWeatherSurfaceState('clear', 'city', true)
    );

    this.buildStudioCyclorama();
    this.buildTurntablePlinth();
    this.buildSoftShadows();
    this.buildStudioLighting();
    this.buildOverheadVolumetricSpotlight();

    this.add(this.cycloramaGroup);
    this.add(this.environmentRig);
    this.add(this.turntable);
    this.turntable.add(this.carMount);
    this.turntable.rotation.y = this.turntableAngle;

    this.setShowroomBackground(this.backgroundSelection);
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
    const flatRadius = 15.5;
    const coveSteps = 18;
    const coveR = 7.0;
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.04),
      new THREE.Vector2(flatRadius, -0.04),
    ];
    for (let i = 1; i <= coveSteps; i++) {
      const a = (i / coveSteps) * (Math.PI * 0.5);
      pts.push(
        new THREE.Vector2(
          flatRadius + Math.sin(a) * coveR,
          -0.04 + (1 - Math.cos(a)) * coveR
        )
      );
    }
    pts.push(new THREE.Vector2(flatRadius + coveR, 15.0));
    pts.push(new THREE.Vector2(flatRadius + 2.5, 15.0));

    const cycGeo = this.trackStaticGeo(new THREE.LatheGeometry(pts, 72));
    this.cycloramaMeshMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0a0e16,
        roughness: 0.72,
        metalness: 0.14,
        envMapIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    const cycMesh = new THREE.Mesh(cycGeo, this.cycloramaMeshMat);
    cycMesh.receiveShadow = true;
    this.cycloramaGroup.add(cycMesh);

    // Subtle satin obsidian studio floor pad immediately around the turntable
    const studioFloorGeo = this.trackStaticGeo(new THREE.CircleGeometry(15.8, 72));
    studioFloorGeo.rotateX(-Math.PI / 2);
    this.cycloramaFloorMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c111b,
        roughness: 0.58,
        metalness: 0.22,
        envMapIntensity: 0.45,
      })
    );
    const studioFloor = new THREE.Mesh(studioFloorGeo, this.cycloramaFloorMat);
    studioFloor.position.y = -0.036;
    studioFloor.receiveShadow = true;
    this.cycloramaGroup.add(studioFloor);
  }

  private buildTurntablePlinth(): void {
    const baseGeo = this.trackStaticGeo(new THREE.CylinderGeometry(3.08, 3.24, 0.088, 72));
    this.plinthBaseMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1019,
        roughness: 0.44,
        metalness: 0.58,
        envMapIntensity: 0.72,
      })
    );
    const baseMesh = new THREE.Mesh(baseGeo, this.plinthBaseMat);
    baseMesh.position.y = 0.044;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.turntable.add(baseMesh);

    this.turntableDeckTex = createTurntableDeckTexture(4);
    const deckGeo = this.trackStaticGeo(new THREE.CylinderGeometry(2.96, 2.96, 0.02, 72));
    this.plinthDeckMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x162033,
        map: this.turntableDeckTex,
        roughnessMap: this.turntableDeckTex,
        bumpMap: this.turntableDeckTex,
        bumpScale: 0.004,
        roughness: 0.34,
        metalness: 0.56,
        envMapIntensity: 0.98,
      })
    );
    const deckMesh = new THREE.Mesh(deckGeo, this.plinthDeckMat);
    deckMesh.position.y = 0.096;
    deckMesh.receiveShadow = true;
    this.turntable.add(deckMesh);

    const ringGeo = this.trackStaticGeo(new THREE.TorusGeometry(3.03, 0.018, 12, 96));
    ringGeo.rotateX(Math.PI / 2);
    this.ringMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: new THREE.Color(0x94a3b8),
        emissiveIntensity: 0.72,
        roughness: 0.22,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    ringMesh.position.y = 0.098;
    this.turntable.add(ringMesh);
  }

  private buildSoftShadows(): void {
    // 1. Soft garage floor shadow underneath the entire turntable plinth
    this.plinthFloorShadowTex = createPlinthFloorShadowTexture();
    const plinthShadowGeo = this.trackStaticGeo(new THREE.PlaneGeometry(7.6, 7.6));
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
    if (typeof document !== 'undefined') {
      this.headlightPoolTex = createHeadlightPoolTexture();
    }
    this.carShadowPlaneGeo = this.trackStaticGeo(new THREE.PlaneGeometry(1, 1));
    this.carShadowPlaneGeo.rotateX(-Math.PI / 2);
    this.beamConeGeo = this.trackStaticGeo(new THREE.PlaneGeometry(3.2, 4.4));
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
    this.hemiLight = new THREE.HemisphereLight(0x1e293b, 0x05070c, 0.28);
    this.add(this.hemiLight);

    this.studioKeyLight = new THREE.DirectionalLight(0xf8fafc, 1.0);
    this.studioKeyLight.target.position.set(0, 0.45, 0);
    this.add(this.studioKeyLight, this.studioKeyLight.target);
    this.setShadowContext(0, true);

    // Dual studio rim lights sharply sculpting shoulder crease, wheel arches & rear haunches
    this.studioRimLight = new THREE.PointLight(0xe2e8f0, 3.6, 15, 1.35);
    this.studioRimLight.position.set(-2.95, 1.85, -3.15);
    this.add(this.studioRimLight);

    this.rearRightRimLight = new THREE.PointLight(0x93c5fd, 2.8, 14, 1.35);
    this.rearRightRimLight.position.set(3.05, 1.72, -2.95);
    this.add(this.rearRightRimLight);

    // Overhead softbox fill & low front-wheel accent fill (reveals concave spokes & forged carbon splitter)
    this.softFillLight = new THREE.PointLight(0xf1f5f9, 1.8, 12, 1.3);
    this.softFillLight.position.set(2.35, 3.15, 2.25);
    this.add(this.softFillLight);

    this.lowWheelFillLight = new THREE.PointLight(0xdbeafe, 1.45, 10.0, 1.4);
    this.lowWheelFillLight.position.set(-2.45, 0.72, 2.75);
    this.add(this.lowWheelFillLight);

    // Subtle low front bounce light carving the minimalist grille bezel & forged-carbon splitter
    this.lowFrontBounceLight = new THREE.PointLight(0xe2e8f0, 1.15, 8.5, 1.35);
    this.lowFrontBounceLight.position.set(0.45, 0.46, 3.15);
    this.add(this.lowFrontBounceLight);

    // Architectural overhead softbox diffuser bank (high at y=4.45..4.65 outside camera FOV for pure bodywork reflections)
    const softboxGeo = this.trackStaticGeo(new THREE.BoxGeometry(3.8, 0.03, 0.62));
    this.softboxMat = this.trackStaticMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xf1f5f9),
        emissiveIntensity: 0.82,
        roughness: 0.22,
      })
    );
    const centerSoftbox = new THREE.Mesh(softboxGeo, this.softboxMat);
    centerSoftbox.position.set(0, 4.65, 0.05);
    this.softboxGroup.add(centerSoftbox);

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(softboxGeo, this.softboxMat);
      strip.position.set(side * 2.15, 4.45, 0.15);
      strip.rotation.z = side * -0.22;
      this.softboxGroup.add(strip);
    }
    this.add(this.softboxGroup);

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
      new THREE.CylinderGeometry(0.42, 2.84, beamHeight, 56, 1, true)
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
            float verticalFalloff = pow(vUv.y, 1.15) * 0.74 + 0.12;
            float bottomFeather = smoothstep(0.0, 0.18, vUv.y);

            vec2 dirXZ = normalize(vLocalPos.xz + vec2(1e-5, 0.0));
            float c = dirXZ.x;
            float s = dirXZ.y;
            float shaftA = 0.5 + 0.5 * sin(c * 4.2 + s * 3.1 + uTime * 0.45);
            float shaftB = 0.5 + 0.5 * cos(s * 6.5 - c * 5.2 - uTime * 0.72 + vUv.y * 2.5);
            float dustMote = 0.5 + 0.5 * sin(vWorldPos.y * 6.4 - uTime * 0.85 + c * 9.0);
            float shimmer = 0.80 + 0.20 * (shaftA * 0.52 + shaftB * 0.34 + dustMote * 0.14);

            vec3 beamCol = mix(uAccentColor, uColor, smoothstep(0.08, 0.88, vUv.y));
            float alpha = edgeFade * topFade * verticalFalloff * bottomFeather * shimmer * uOpacity * 0.34;

            gl_FragColor = vec4(beamCol * alpha * 1.18, alpha);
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
    const poolGeo = this.trackStaticGeo(new THREE.CircleGeometry(3.15, 56));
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

  applyCar(
    car: CarPreset,
    customDesign?: Partial<CarBodyDesignSelection>,
    customPaint?: Partial<CarPaintSelection>,
    customWheels?: Partial<CarWheelSelection>
  ): void {
    const spec = getShowroomSpecForCar(car, customDesign, customWheels);
    this.activeCarForShowroomTextures = car;
    this.ensureShowroomDetailTextures(car);
    this.ensureBaseSeatPbrMaps();
    if (!this.isSoftwareGl && (this.activeTier === 'high' || this.activeTier === 'ultra')) {
      // Prewarm once while the showroom transition is preparing the selected car,
      // not during an active pinch/drag frame.
      this.ensureCloseDetailTextures();
    }
    const lightProfile = computeShowroomLightingProfile(car, spec);
    const defaultPaint = getDefaultCarPaintSelection(car);
    const resolvedPaint: CarPaintSelection = {
      colorHex: normalizePaintHex(customPaint?.colorHex, defaultPaint.colorHex),
      finish: customPaint?.finish ?? defaultPaint.finish,
    };

    this.ringMat.color.setHex(lightProfile.accentColorHex);
    this.ringMat.emissive.setHex(lightProfile.accentColorHex);
    this.studioRimLight.color.setHex(lightProfile.accentColorHex);

    // Update dynamic volumetric spotlight color, intensity, and aperture
    this.baseSpotIntensity = lightProfile.spotIntensity * this.activeBackgroundSpec.spotMultiplier * 0.72;
    this.baseBeamOpacity = lightProfile.beamOpacity * this.activeBackgroundSpec.beamOpacityMultiplier * 0.82;
    this.overheadSpotLight.color.setHex(lightProfile.beamColorHex);
    this.overheadSpotLight.angle = lightProfile.spotAngleRad;
    this.overheadSpotLight.intensity = this.baseSpotIntensity;
    this.fixtureLensMat.emissive.setHex(lightProfile.beamColorHex);
    this.volumetricMat.uniforms.uColor.value.setHex(lightProfile.beamColorHex);
    this.volumetricMat.uniforms.uAccentColor.value.setHex(lightProfile.accentColorHex);
    this.volumetricMat.uniforms.uOpacity.value = this.baseBeamOpacity;
    this.volumetricConeMesh.scale.set(
      lightProfile.beamBottomScale,
      1,
      lightProfile.beamBottomScale
    );
    this.floorPoolMat.color.setHex(lightProfile.beamColorHex);
    this.floorPoolMesh.scale.setScalar(lightProfile.beamBottomScale);

    this.currentShadowScaleX = lightProfile.shadowScaleX;
    this.currentShadowScaleZ = lightProfile.shadowScaleZ;

    const geoSig = computeCarGeometrySignature(car, spec);
    if (
      this.activeCarId === car.id &&
      this.activeGeoSig === geoSig &&
      this.carMount.children.length > 0
    ) {
      this.setPaintPreview(car, resolvedPaint, false);
      this.setWheelMaterialPreview(car, spec, customWheels);
      return;
    }
    this.activeCarId = car.id;
    this.activeGeoSig = geoSig;
    this.activeSpec = spec;
    this.clearActiveCarMeshes();

    let cached = this.cachedGeos.get(car.id);
    if (cached && cached.signature !== geoSig) {
      this.disposeCachedGeoEntry(cached);
      this.cachedGeos.delete(car.id);
      cached = undefined;
    } else if (cached) {
      // Refresh LRU recency order
      this.cachedGeos.delete(car.id);
      this.cachedGeos.set(car.id, cached);
    }
    if (!cached) {
      const showroomGeos = buildShowroomCarGeometries(spec);
      const panels = partitionShowroomArticulatedPanels(showroomGeos.geoSet, spec);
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
      cached = {
        signature: geoSig,
        geoSet: showroomGeos.geoSet,
        interiorGeo: showroomGeos.interiorGeo,
        panels,
        forgedCarbonGeo: showroomGeos.forgedCarbonGeo,
        brushedAluminumGeo: showroomGeos.brushedAluminumGeo,
        frontWheelGeos,
        rearWheelGeos,
      };
      this.cachedGeos.set(car.id, cached);
      while (this.cachedGeos.size > 4) {
        const oldestKey = this.cachedGeos.keys().next().value;
        if (oldestKey === undefined || oldestKey === car.id) break;
        const oldest = this.cachedGeos.get(oldestKey);
        this.cachedGeos.delete(oldestKey);
        if (oldest) {
          this.disposeCachedGeoEntry(oldest);
        }
      }
    }

    const paintSpec = getCarPaintFinishSpec(resolvedPaint.finish);
    this.activePaintState = {...resolvedPaint};
    this.targetPaintState = {...resolvedPaint};
    this.currentPaintColor.setHex(resolvedPaint.colorHex);
    this.targetPaintColor.setHex(resolvedPaint.colorHex);
    this.paintTransitionActive = false;
    this.paintCurrentParams = {
      roughness: this.isSoftwareGl ? paintSpec.softwareRoughness : paintSpec.roughness,
      metalness: this.isSoftwareGl ? paintSpec.softwareMetalness : paintSpec.metalness,
      clearcoat: paintSpec.clearcoat,
      clearcoatRoughness: paintSpec.clearcoatRoughness,
      clearcoatNormalScale: paintSpec.clearcoatNormalScale,
      iridescence: paintSpec.iridescence,
      iridescenceIOR: paintSpec.iridescenceIOR,
      sheen: paintSpec.sheen,
      sheenRoughness: paintSpec.sheenRoughness,
      envMapIntensity: paintSpec.envMapIntensity,
    };
    this.paintTargetParams = {...this.paintCurrentParams};

    const isLumiere = car.id === 'bellerive_lumiere';
    const sheenTint = this.computePearlSheenColor(resolvedPaint.colorHex);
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
          clearcoatNormalMap:
            this.activeTier === 'low' ? null : this.orangePeelNormalTex,
          clearcoatNormalScale: new THREE.Vector2(
            paintSpec.clearcoatNormalScale,
            paintSpec.clearcoatNormalScale
          ),
          iridescence: paintSpec.iridescence,
          iridescenceIOR: paintSpec.iridescenceIOR,
          sheen: paintSpec.sheen,
          sheenRoughness: paintSpec.sheenRoughness,
          sheenColor: sheenTint,
          envMapIntensity: paintSpec.envMapIntensity,
        });
    this.activeBodyMat = bodyMat;
    const glassMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x060b16,
          roughness: 0.05,
          metalness: 0.45,
          envMapIntensity: 1.48,
          transparent: true,
          opacity: 0.58,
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
          opacity: 0.56,
          depthWrite: false,
        });
    const useForgedCarbonTrim = car.category === 'Hypercar';
    const trimMat = new THREE.MeshStandardMaterial({
      color: isLumiere ? 0x10141c : useForgedCarbonTrim ? 0x262b35 : 0x161b26,
      map: isLumiere ? null : useForgedCarbonTrim ? this.forgedCarbonTex : this.carbonTex,
      roughness: isLumiere ? 0.34 : useForgedCarbonTrim ? 0.40 : 0.48,
      metalness: isLumiere ? 0.26 : 0.34,
      envMapIntensity: isLumiere ? 0.90 : 0.90,
    });
    this.activeTrimMat = trimMat;
    const chromeMat = new THREE.MeshStandardMaterial({
      color: spec.darkChrome ? 0x64748b : 0xe2e8f0,
      roughness: spec.darkChrome ? 0.18 : 0.09,
      metalness: 0.96,
      envMapIntensity: spec.darkChrome ? 1.10 : 1.30,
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
      emissive: new THREE.Color(0xff3430),
      emissiveIntensity: 3.4,
      roughness: 0.15,
    });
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
    this.activeTireMat = tireMat;
    if (!this.isSoftwareGl && this.activeTier !== 'low') {
      applyCarSurfaceWeatheringShader(bodyMat, 'body', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(trimMat, 'trim', this.carWeatherUniforms);
      applyCarSurfaceWeatheringShader(tireMat, 'tire', this.carWeatherUniforms);
    }
    const rimSpec = this.resolveRimAppearance(car, spec, customWheels);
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
    this.activeRimMat = rimMat;
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      map: this.rotorTex,
      roughnessMap: this.rotorTex,
      roughness: 0.28,
      metalness: 0.90,
      envMapIntensity: 1.4,
    });
    this.activeRotorMat = rotorMat;
    const caliperMat = new THREE.MeshStandardMaterial({
      color: spec.caliperHex,
      roughness: 0.18,
      metalness: 0.62,
      envMapIntensity: 1.35,
    });

    const beamConeMat = new THREE.MeshBasicMaterial({
      map: this.headlightPoolTex ?? this.floorLightPoolTex,
      color: 0xe6f4ff,
      transparent: true,
      opacity: this.highBeamsEnabled ? 0.42 : 0.0,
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
    frontBeamPool.position.set(0, 0.003, -spec.lengthM * 0.5 - 2.05);
    frontBeamPool.renderOrder = 3;
    carGroup.add(frontBeamPool);

    // Soft elliptical car floor shadow (rotates in sync with the car on the turntable)
    const carShadowMesh = new THREE.Mesh(this.carShadowPlaneGeo, this.carShadowMat);
    carShadowMesh.position.y = 0.001;
    carShadowMesh.scale.set(this.currentShadowScaleX, 1, this.currentShadowScaleZ);
    carShadowMesh.renderOrder = 3;
    carGroup.add(carShadowMesh);

    const {geoSet, interiorGeo, panels, forgedCarbonGeo, brushedAluminumGeo, frontWheelGeos, rearWheelGeos} = cached;
    const bodyMesh = new THREE.Mesh(panels.staticBodyGeo, bodyMat);
    const glassMesh = new THREE.Mesh(panels.staticGlassGeo, glassMat);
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

    carGroup.add(bodyMesh, glassMesh, trimMesh, chromeMesh, headMesh, tailMesh);

    // Recessed cabin interior, sport seats & engine/cargo bay hardware
    const seatMaps = this.baseSeatPbr ?? this.ensureBaseSeatPbrMaps();
    const interiorDarkMat = new THREE.MeshStandardMaterial({
      color: 0x111622,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.55,
    });
    const interiorPbrMat = this.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x737b89,
          map: seatMaps.colorMap,
          normalMap: seatMaps.normalMap,
          normalScale: new THREE.Vector2(0.34, 0.34),
          roughnessMap: seatMaps.roughnessMap,
          roughness: 0.76,
          metalness: 0.025,
          envMapIntensity: 0.42,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x737b89,
          map: seatMaps.colorMap,
          normalMap: seatMaps.normalMap,
          normalScale: new THREE.Vector2(0.34, 0.34),
          roughnessMap: seatMaps.roughnessMap,
          roughness: 0.76,
          metalness: 0.025,
          clearcoat: 0.12,
          clearcoatRoughness: 0.48,
          envMapIntensity: 0.42,
        });
    this.activeInteriorMat = interiorPbrMat;
    const bayMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.25,
    });
    const bayAccentMat = new THREE.MeshStandardMaterial({
      color: spec.caliperHex,
      roughness: 0.34,
      metalness: 0.42,
      envMapIntensity: 0.95,
    });
    this.activeMaterials.push(interiorDarkMat, interiorPbrMat, bayMetalMat, bayAccentMat);
    const interiorMesh = new THREE.Mesh(panels.interiorDarkGeo, interiorDarkMat);
    const bayMetalMesh = new THREE.Mesh(panels.bayMetalGeo, bayMetalMat);
    const bayAccentMesh = new THREE.Mesh(panels.bayAccentGeo, bayAccentMat);
    interiorMesh.receiveShadow = true;
    bayMetalMesh.receiveShadow = true;
    carGroup.add(interiorMesh, bayMetalMesh, bayAccentMesh);
    if (interiorGeo) {
      const cabinMesh = new THREE.Mesh(interiorGeo, interiorPbrMat);
      cabinMesh.castShadow = false;
      cabinMesh.receiveShadow = true;
      carGroup.add(cabinMesh);
    }

    const buildPanelPivotGroup = (
      pivot: [number, number, number],
      panelBodyGeo: THREE.BufferGeometry | null,
      panelGlassGeo: THREE.BufferGeometry | null
    ): THREE.Group | null => {
      if (!panelBodyGeo && !panelGlassGeo) return null;
      const g = new THREE.Group();
      g.position.set(pivot[0], pivot[1], pivot[2]);
      if (panelBodyGeo) {
        const m = new THREE.Mesh(panelBodyGeo, bodyMat);
        m.position.set(-pivot[0], -pivot[1], -pivot[2]);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
      if (panelGlassGeo) {
        const gm = new THREE.Mesh(panelGlassGeo, glassMat);
        gm.position.set(-pivot[0], -pivot[1], -pivot[2]);
        gm.castShadow = false;
        gm.receiveShadow = true;
        gm.renderOrder = 1;
        g.add(gm);
      }
      carGroup.add(g);
      return g;
    };

    const panelRig: ShowroomPanelGroupRig = {
      leftDoorGroup: buildPanelPivotGroup(
        panels.leftDoorPivot,
        panels.leftDoorBodyGeo,
        panels.leftDoorGlassGeo
      ),
      rightDoorGroup: buildPanelPivotGroup(
        panels.rightDoorPivot,
        panels.rightDoorBodyGeo,
        panels.rightDoorGlassGeo
      ),
      hoodGroup: buildPanelPivotGroup(panels.hoodPivot, panels.hoodBodyGeo, null),
      trunkGroup: buildPanelPivotGroup(
        panels.trunkPivot,
        panels.trunkBodyGeo,
        panels.trunkGlassGeo
      ),
    };
    this.activePanelRig = panelRig;
    applyShowroomPanelPose(panelRig, spec, this.panelAnim);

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
      this.activeForgedCarbonMat = forgedCarbonMat;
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
      this.activeBrushedAlumMat = brushedAlumMat;
      this.activeMaterials.push(brushedAlumMat);
      const brushedAlumMesh = new THREE.Mesh(brushedAluminumGeo, brushedAlumMat);
      brushedAlumMesh.castShadow = true;
      brushedAlumMesh.receiveShadow = true;
      carGroup.add(brushedAlumMesh);
    }

    const castWheelShadows = this.activeTier === 'high' || this.activeTier === 'ultra';
    for (const side of [-1, 1]) {
      for (const axle of ['front', 'rear'] as const) {
        const axleZ = axle === 'front' ? spec.frontAxleZ : spec.rearAxleZ;
        const wheelDim = getAxleWheelDimensions(spec, axle);
        const mountedRadiusM = getMountedWheelRadiusM(wheelDim.radiusM, spec.rimSize);
        const wheelGeos = axle === 'front' ? frontWheelGeos : rearWheelGeos;
        const trackHalf = computeWheelMountHalfTrack(spec, axle);
        const wGroup = new THREE.Group();
        wGroup.position.set(side * trackHalf, mountedRadiusM, axleZ);
        const tire = new THREE.Mesh(wheelGeos.tireGeo, tireMat);
        tire.castShadow = castWheelShadows;
        tire.receiveShadow = true;
        const rim = new THREE.Mesh(wheelGeos.rimGeo, rimMat);
        rim.castShadow = castWheelShadows;
        rim.receiveShadow = true;
        this.wheelShadowMeshes.push(tire, rim);
        const rotor = new THREE.Mesh(wheelGeos.brakeGeo, rotorMat);
        rotor.position.x = -side * 0.025;
        const caliper = new THREE.Mesh(wheelGeos.caliperGeo, caliperMat);
        caliper.position.x = -side * 0.015;
        if (axle === 'rear') caliper.rotation.x = -Math.PI * 0.35;
        wGroup.add(tire, rim, rotor, caliper);
        carGroup.add(wGroup);
      }
    }

    this.carMount.add(carGroup);
    this.applyInspectionDetailTextures();
  }

  setShowroomBackground(
    selection: CarShowroomBackgroundSelection,
    maxAnisotropy = 4
  ): void {
    this.backgroundSelection = {
      id: selection.id,
      customHex: normalizePaintHex(selection.customHex, 0x1e3a5f),
    };
    const spec = resolveShowroomBackgroundSpec(this.backgroundSelection);
    this.activeBackgroundSpec = spec;

    this.environmentRig.applySpec(spec, maxAnisotropy);
    const isCyclorama = spec.environmentKind === 'cyclorama';
    this.cycloramaGroup.visible = isCyclorama;

    if (isCyclorama) {
      this.cycloramaMeshMat.color.setHex(spec.wallColorHex);
      this.cycloramaFloorMat.color.setHex(
        this.showroomDetailTextures.has('showroom-floor-albedo') ? 0xffffff : spec.floorColorHex
      );
      this.cycloramaFloorMat.roughness = spec.floorRoughness;
      this.cycloramaFloorMat.metalness = spec.floorMetalness;
      this.cycloramaFloorMat.envMapIntensity = spec.floorEnvIntensity;
    }

    this.plinthBaseMat.color.setHex(spec.plinthBaseHex);
    this.plinthDeckMat.color.setHex(
      this.showroomDetailTextures.has('showroom-turntable-albedo') ? 0xffffff : spec.plinthDeckHex
    );
    this.ringMat.color.setHex(spec.accentGlowHex);
    this.ringMat.emissive.setHex(spec.accentGlowHex);
    this.ringMat.emissiveIntensity = spec.id === 'neon_garage' ? 1.15 : 0.72;

    this.softboxGroup.visible = !spec.isBrightExterior;
    this.softboxMat.emissive.setHex(spec.keyLightHex).lerp(
      this._tmpPearlSheenColor.setHex(spec.accentGlowHex),
      0.32
    );

    this.studioRimLight.color.setHex(spec.rimLeftHex);
    this.studioRimLight.intensity = spec.rimLeftIntensity * 0.50;
    this.rearRightRimLight.color.setHex(spec.rimRightHex);
    this.rearRightRimLight.intensity = spec.rimRightIntensity * 0.50;
    this.softFillLight.color.setHex(spec.fillHex);
    this.softFillLight.intensity = spec.fillIntensity * 0.55;
    this.lowWheelFillLight.color.setHex(spec.fillHex);
    this.lowFrontBounceLight.color.setHex(spec.accentGlowHex);

    this.hemiLight.color.setHex(spec.hemiSkyHex);
    this.hemiLight.groundColor.setHex(spec.hemiGroundHex);
    this.hemiLight.intensity = spec.hemiIntensity * 0.78;

    this.overheadSpotLight.color.setHex(spec.keyLightHex);
    this.baseSpotIntensity = 20.5 * spec.spotMultiplier * 0.38;
    this.baseBeamOpacity = 0.14 * spec.beamOpacityMultiplier * 0.82;
    this.overheadSpotLight.intensity = this.baseSpotIntensity;
    this.volumetricMat.uniforms.uColor.value.setHex(spec.keyLightHex);
    this.volumetricMat.uniforms.uAccentColor.value.setHex(spec.accentGlowHex);
    this.volumetricMat.uniforms.uOpacity.value = this.baseBeamOpacity;
    this.floorPoolMat.color.setHex(spec.accentGlowHex);
    this.fixtureLensMat.emissive.setHex(spec.keyLightHex);

    this.setShadowContext(spec.nightFactor, true, spec.keyLightHex);
  }

  getActiveSceneAtmosphere(): {
    spec: ShowroomBackgroundSpec;
    selection: CarShowroomBackgroundSelection;
    envCacheKey: string;
  } {
    const customTag =
      this.backgroundSelection.id === 'custom_background'
        ? this.backgroundSelection.customHex.toString(16).padStart(6, '0')
        : 'std';
    return {
      spec: this.activeBackgroundSpec,
      selection: {...this.backgroundSelection},
      envCacheKey: `${this.backgroundSelection.id}:${customTag}`,
    };
  }

  setShadowContext(
    nightFactor: number,
    isShowroomMode: boolean,
    solarTintHex?: number
  ): void {
    if (!this.studioKeyLight) return;
    const spec = this.activeBackgroundSpec;
    const cfg = computeShowroomKeyShadowConfig({
      nightFactor,
      isShowroomMode,
      isSoftwareGl: this.isSoftwareGl,
    });
    if (isShowroomMode && spec.isBrightExterior) {
      this.studioKeyLight.position.set(
        spec.sunDirection[0] * 11,
        Math.max(4.5, spec.sunDirection[1] * 11),
        spec.sunDirection[2] * 11
      );
    } else {
      this.studioKeyLight.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    }
    this.studioKeyLight.target.position.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    const tintHex = solarTintHex ?? spec.keyLightHex;
    this.studioKeyLight.color.setHex(0xf8fafc).lerp(
      this._tmpPearlSheenColor.setHex(tintHex),
      nightFactor >= 0.5 ? 0.28 : 0.65
    );
    const tierAllowsShadows = this.activeTier !== 'low';
    this.studioKeyLight.castShadow = cfg.castShadow && tierAllowsShadows;
    this.studioKeyLight.intensity =
      cfg.castShadow && tierAllowsShadows
        ? spec.keyIntensity * 0.62
        : Math.max(0.72, spec.keyIntensity * 0.48);
    const cappedMapSize =
      this.activeTier === 'medium' ? Math.min(cfg.mapSize, 512) : cfg.mapSize;
    this.studioKeyLight.shadow.mapSize.set(cappedMapSize, cappedMapSize);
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
      this.headBeamConeMat.opacity = enabled ? 0.42 : 0.0;
    }
  }

  isHeadlightsHighBeam(): boolean {
    return this.highBeamsEnabled;
  }

  togglePanel(panel: ShowroomPanelKey): boolean {
    const next = !this.openPanels[panel];
    this.openPanels[panel] = next;
    return next;
  }

  setPanelOpen(panel: ShowroomPanelKey, open: boolean): boolean {
    this.openPanels[panel] = open;
    return open;
  }

  getOpenPanelsState(): ShowroomOpenPanelsState {
    return {...this.openPanels};
  }

  closeAllPanels(): void {
    this.openPanels.doors = false;
    this.openPanels.hood = false;
    this.openPanels.trunk = false;
  }

  setTurntableTarget(angleRad: number | null, autoRotate: boolean): void {
    const wasTargeted = this.targetTurntableAngle !== null;
    this.targetTurntableAngle = angleRad;
    this.autoRotateEnabled = autoRotate;
    this.dragVelocityRadS = 0;
    if (autoRotate && angleRad === null && !wasTargeted) {
      this.manualPauseTimer = Math.max(this.manualPauseTimer, 3.0);
    } else if (autoRotate) {
      this.manualPauseTimer = 0;
    }
  }

  rotateBy(deltaRad: number, inertiaVelRadS = 0): void {
    this.targetTurntableAngle = null;
    this.turntableAngle += deltaRad;
    this.turntable.rotation.y = this.turntableAngle;
    this.dragVelocityRadS = Number.isFinite(inertiaVelRadS)
      ? Math.max(-6.5, Math.min(6.5, inertiaVelRadS))
      : 0;
    this.manualPauseTimer = 1.8;
  }

  setPaintPreview(
    car: CarPreset,
    customPaint?: Partial<CarPaintSelection>,
    immediate = false
  ): void {
    const defaultPaint = getDefaultCarPaintSelection(car);
    const nextColorHex = normalizePaintHex(customPaint?.colorHex, defaultPaint.colorHex);
    const nextFinish: CarPaintFinish = customPaint?.finish ?? defaultPaint.finish;
    const finishSpec = getCarPaintFinishSpec(nextFinish);

    this.targetPaintState = {colorHex: nextColorHex, finish: nextFinish};
    this.targetPaintColor.setHex(nextColorHex);
    this.paintTargetParams = {
      roughness: this.isSoftwareGl ? finishSpec.softwareRoughness : finishSpec.roughness,
      metalness: this.isSoftwareGl ? finishSpec.softwareMetalness : finishSpec.metalness,
      clearcoat: finishSpec.clearcoat,
      clearcoatRoughness: finishSpec.clearcoatRoughness,
      clearcoatNormalScale: finishSpec.clearcoatNormalScale,
      iridescence: finishSpec.iridescence,
      iridescenceIOR: finishSpec.iridescenceIOR,
      sheen: finishSpec.sheen,
      sheenRoughness: finishSpec.sheenRoughness,
      envMapIntensity: finishSpec.envMapIntensity,
    };

    if (immediate || !this.activeBodyMat) {
      this.activePaintState = {...this.targetPaintState};
      this.currentPaintColor.copy(this.targetPaintColor);
      this.paintCurrentParams = {...this.paintTargetParams};
      this.paintTransitionActive = false;
      this.applyCurrentPaintToActiveMaterial();
      return;
    }

    this.paintTransitionActive = true;
  }

  private resolveRimAppearance(
    car: CarPreset,
    spec: TrafficCarSpec,
    customWheels?: Partial<CarWheelSelection>
  ): {
    colorHex: number;
    metalness: number;
    roughness: number;
    clearcoat: number;
    envMapIntensity: number;
  } {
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

  setWheelMaterialPreview(
    car: CarPreset,
    spec: TrafficCarSpec = getShowroomSpecForCar(car),
    customWheels?: Partial<CarWheelSelection>
  ): void {
    const rimSpec = this.resolveRimAppearance(car, spec, customWheels);
    if (this.activeRimMat instanceof THREE.MeshPhysicalMaterial) {
      this.activeRimMat.color.setHex(rimSpec.colorHex);
      this.activeRimMat.roughness = rimSpec.roughness;
      this.activeRimMat.metalness = rimSpec.metalness;
      this.activeRimMat.clearcoat = rimSpec.clearcoat;
      this.activeRimMat.envMapIntensity = rimSpec.envMapIntensity;
    } else if (this.activeRimMat instanceof THREE.MeshStandardMaterial) {
      this.activeRimMat.color.setHex(rimSpec.colorHex);
      this.activeRimMat.roughness = rimSpec.roughness;
      this.activeRimMat.metalness = rimSpec.metalness;
      this.activeRimMat.envMapIntensity = rimSpec.envMapIntensity;
    }
    if (this.activeTireMat) {
      const tireSpec = spec.tireType ? TIRE_TYPE_SPECS[spec.tireType] : null;
      this.activeTireMat.roughness = tireSpec ? tireSpec.roughness : 0.86;
      this.activeTireMat.metalness = tireSpec ? tireSpec.metalness : 0.04;
      this.activeTireMat.bumpScale = tireSpec ? tireSpec.bumpScale : 0.008;
    }
  }

  private computePearlSheenColor(colorHex: number): THREE.Color {
    return this._tmpPearlSheenColor
      .setHex(colorHex)
      .lerp(this._pearlWhiteColor, 0.62);
  }

  private applyCurrentPaintToActiveMaterial(): void {
    const mat = this.activeBodyMat;
    if (!mat) return;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.color.copy(this.currentPaintColor);
      mat.roughness = this.paintCurrentParams.roughness;
      mat.metalness = this.paintCurrentParams.metalness;
      mat.clearcoat = this.paintCurrentParams.clearcoat;
      mat.clearcoatRoughness = this.paintCurrentParams.clearcoatRoughness;
      mat.clearcoatNormalScale.set(
        this.paintCurrentParams.clearcoatNormalScale,
        this.paintCurrentParams.clearcoatNormalScale
      );
      mat.iridescence = this.paintCurrentParams.iridescence;
      mat.iridescenceIOR = this.paintCurrentParams.iridescenceIOR;
      mat.sheen = this.paintCurrentParams.sheen;
      mat.sheenRoughness = this.paintCurrentParams.sheenRoughness;
      mat.sheenColor.copy(this.computePearlSheenColor(this.currentPaintColor.getHex()));
      mat.envMapIntensity = this.paintCurrentParams.envMapIntensity;
    } else if (mat instanceof THREE.MeshStandardMaterial) {
      mat.color.copy(this.currentPaintColor);
      mat.roughness = this.paintCurrentParams.roughness;
      mat.metalness = this.paintCurrentParams.metalness;
      mat.envMapIntensity = this.paintCurrentParams.envMapIntensity;
    }
  }

  private updatePaintTransition(dt: number): void {
    if (!this.paintTransitionActive || !this.activeBodyMat) return;
    const alpha = 1 - Math.exp(-15.0 * Math.max(0.001, Math.min(dt, 0.08)));

    this.currentPaintColor.lerp(this.targetPaintColor, alpha);
    const c = this.paintCurrentParams;
    const t = this.paintTargetParams;
    c.roughness += (t.roughness - c.roughness) * alpha;
    c.metalness += (t.metalness - c.metalness) * alpha;
    c.clearcoat += (t.clearcoat - c.clearcoat) * alpha;
    c.clearcoatRoughness += (t.clearcoatRoughness - c.clearcoatRoughness) * alpha;
    c.clearcoatNormalScale += (t.clearcoatNormalScale - c.clearcoatNormalScale) * alpha;
    c.iridescence += (t.iridescence - c.iridescence) * alpha;
    c.iridescenceIOR += (t.iridescenceIOR - c.iridescenceIOR) * alpha;
    c.sheen += (t.sheen - c.sheen) * alpha;
    c.sheenRoughness += (t.sheenRoughness - c.sheenRoughness) * alpha;
    c.envMapIntensity += (t.envMapIntensity - c.envMapIntensity) * alpha;

    const colorDist =
      Math.abs(this.currentPaintColor.r - this.targetPaintColor.r) +
      Math.abs(this.currentPaintColor.g - this.targetPaintColor.g) +
      Math.abs(this.currentPaintColor.b - this.targetPaintColor.b);
    const paramDist =
      Math.abs(c.roughness - t.roughness) +
      Math.abs(c.metalness - t.metalness) +
      Math.abs(c.clearcoat - t.clearcoat) +
      Math.abs(c.iridescence - t.iridescence);

    if (colorDist < 0.004 && paramDist < 0.004) {
      this.currentPaintColor.copy(this.targetPaintColor);
      this.paintCurrentParams = {...this.paintTargetParams};
      this.activePaintState = {...this.targetPaintState};
      this.paintTransitionActive = false;
    }
    this.applyCurrentPaintToActiveMaterial();
  }

  private updatePanelAnimation(dt: number): void {
    if (!this.activePanelRig || !this.activeSpec) return;
    const rate = 1 - Math.exp(-9.5 * Math.max(0.001, Math.min(dt, 0.08)));
    const keys: ShowroomPanelKey[] = ['doors', 'hood', 'trunk'];
    let dirty = false;
    for (const k of keys) {
      const target = this.openPanels[k] ? 1 : 0;
      const cur = this.panelAnim[k];
      if (Math.abs(target - cur) > 0.001) {
        const next = cur + (target - cur) * rate;
        this.panelAnim[k] = Math.abs(target - next) < 0.002 ? target : next;
        dirty = true;
      }
    }
    if (dirty) {
      applyShowroomPanelPose(this.activePanelRig, this.activeSpec, this.panelAnim);
    }
  }

  update(dt: number): void {
    if (!this.visible) return;

    this.updatePaintTransition(dt);
    this.updatePanelAnimation(dt);
    this.environmentRig.update(dt);

    // Advance volumetric beam light-shaft drift cleanly when quality tier enables volumetric glow
    if (this.activeTier !== 'low') {
      this.beamAnimTime += dt;
      this.volumetricMat.uniforms.uTime.value = this.beamAnimTime;
      const breathe = 1.0 + Math.sin(this.beamAnimTime * 1.45) * 0.06;
      this.overheadSpotLight.intensity = this.baseSpotIntensity * breathe;
      this.volumetricMat.uniforms.uOpacity.value =
        this.baseBeamOpacity * (0.94 + 0.06 * breathe);
      this.floorPoolMat.opacity =
        (0.10 + 0.02 * breathe) * this.activeBackgroundSpec.beamOpacityMultiplier;

      // Slow studio-light sweep adds moving reflections across the paint and body lines.
      // Reuse existing lights (no extra draw calls or shadow maps) and keep motion subtle
      // so the showroom remains comfortable on mobile GPUs.
      const sweepA = Math.sin(this.beamAnimTime * 0.34);
      const sweepB = Math.cos(this.beamAnimTime * 0.27);
      this.studioRimLight.position.set(
        -2.95 + sweepA * 0.34,
        1.85,
        -3.15 + sweepB * 0.24
      );
      this.rearRightRimLight.position.set(
        3.05 + sweepB * 0.30,
        1.72,
        -2.95 - sweepA * 0.22
      );
      this.softFillLight.intensity = 1.8 * (1 + Math.sin(this.beamAnimTime * 0.62) * 0.035);
    }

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

    if (Math.abs(this.dragVelocityRadS) > 0.008) {
      this.turntableAngle += this.dragVelocityRadS * dt;
      this.turntable.rotation.y = this.turntableAngle;
      this.dragVelocityRadS *= Math.exp(-5.2 * dt);
      if (Math.abs(this.dragVelocityRadS) <= 0.008) {
        this.dragVelocityRadS = 0;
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

  setInspectionZoom(zoomFactor: number): void {
    this.inspectionZoomFactor = Number.isFinite(zoomFactor)
      ? Math.max(0.56, Math.min(1.52, zoomFactor))
      : 1.0;
    if (
      this.inspectionZoomFactor <= 0.82 &&
      !this.isSoftwareGl &&
      (this.activeTier === 'high' || this.activeTier === 'ultra')
    ) {
      this.ensureCloseDetailTextures();
    }
    this.applyInspectionDetailTextures();
  }

  private ensureBaseSeatPbrMaps(): SeatPBRTextureSet {
    if (!this.baseSeatPbr) {
      this.baseSeatPbr = createSeatLeatherPBRMaps('smooth_nappa', 4, 256);
    }
    return this.baseSeatPbr;
  }

  private ensureCloseDetailTextures(): void {
    if (this.closeDetailTextures) return;
    let tire: THREE.CanvasTexture | null = null;
    let rotor: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      tire = createTireSidewallTexture(512);
      rotor = createBrakeRotorTexture(512);
    }
    this.closeDetailTextures = {
      paintNormal: createCarPaintOrangePeelNormalMap(8, 512),
      seat: createSeatLeatherPBRMaps('smooth_nappa', 8, 512),
      tire,
      rotor,
    };
  }

  private applyInspectionDetailTextures(): void {
    const useClose = Boolean(
      this.inspectionZoomFactor <= 0.82 &&
      !this.isSoftwareGl &&
      (this.activeTier === 'high' || this.activeTier === 'ultra') &&
      this.closeDetailTextures
    );
    const close = this.closeDetailTextures;
    if (this.activeBodyMat instanceof THREE.MeshPhysicalMaterial) {
      const normal = this.activeTier === 'low'
        ? null
        : this.showroomDetailTextures.get('showroom-paint-normal') ??
          (useClose && close ? close.paintNormal : this.orangePeelNormalTex);
      if (this.activeBodyMat.clearcoatNormalMap !== normal) {
        this.activeBodyMat.clearcoatNormalMap = normal;
        this.activeBodyMat.needsUpdate = true;
      }
    }
    if (this.activeTireMat) {
      const albedo = this.showroomDetailTextures.get('showroom-tire-albedo') ?? null;
      const normal = this.showroomDetailTextures.get('showroom-tire-normal') ?? null;
      const roughness = this.showroomDetailTextures.get('showroom-tire-roughness') ?? null;
      const fallback = useClose && close?.tire ? close.tire : this.tireTex;
      this.activeTireMat.map = albedo ?? fallback;
      this.activeTireMat.color.setHex(albedo ? 0xffffff : 0x181b22);
      this.activeTireMat.normalMap = normal;
      this.activeTireMat.roughnessMap = roughness ?? albedo ?? fallback;
      this.activeTireMat.bumpMap = normal ? null : fallback;
      this.activeTireMat.needsUpdate = true;
    }
    if (this.activeRotorMat) {
      const albedo = this.showroomDetailTextures.get('showroom-rotor-albedo') ?? null;
      const normal = this.showroomDetailTextures.get('showroom-rotor-normal') ?? null;
      const roughness = this.showroomDetailTextures.get('showroom-rotor-roughness') ?? null;
      const fallback = useClose && close?.rotor ? close.rotor : this.rotorTex;
      this.activeRotorMat.map = albedo ?? fallback;
      this.activeRotorMat.color.setHex(albedo ? 0xffffff : 0xc2ccd8);
      this.activeRotorMat.normalMap = normal;
      this.activeRotorMat.roughnessMap = roughness ?? albedo ?? fallback;
      this.activeRotorMat.needsUpdate = true;
    }
    if (this.activeInteriorMat && this.baseSeatPbr) {
      const bundled = {
        colorMap: this.showroomDetailTextures.get('showroom-leather-albedo') ?? null,
        normalMap: this.showroomDetailTextures.get('showroom-leather-normal') ?? null,
        roughnessMap: this.showroomDetailTextures.get('showroom-leather-roughness') ?? null,
      };
      const maps = useClose && close ? close.seat : this.baseSeatPbr;
      this.activeInteriorMat.map = bundled.colorMap ?? maps.colorMap;
      this.activeInteriorMat.color.setHex(bundled.colorMap ? 0xffffff : 0x737b89);
      this.activeInteriorMat.normalMap = bundled.normalMap ?? maps.normalMap;
      this.activeInteriorMat.roughnessMap = bundled.roughnessMap ?? maps.roughnessMap;
      this.activeInteriorMat.needsUpdate = true;
    }
    this.applyShowroomSurfaceTextures();
  }

  private applyShowroomSurfaceTextures(): void {
    const enabled = !this.isSoftwareGl && (this.activeTier === 'high' || this.activeTier === 'ultra');
    const get = (id: ShowroomDetailTextureId): THREE.Texture | null =>
      enabled ? this.showroomDetailTextures.get(id) ?? null : null;
    const carbonPrefix = this.activeCarForShowroomTextures?.category === 'Hypercar'
      ? 'showroom-forged-carbon'
      : 'showroom-carbon';
    const carbonMap = get((carbonPrefix + '-albedo') as ShowroomDetailTextureId);
    const carbonNormal = get((carbonPrefix + '-normal') as ShowroomDetailTextureId);
    const carbonRoughness = get((carbonPrefix + '-roughness') as ShowroomDetailTextureId);
    if (this.activeTrimMat) {
      const trimUsesCarbon = this.activeCarForShowroomTextures?.id !== 'bellerive_lumiere';
      const fallbackTrimColor = this.activeCarForShowroomTextures?.category === 'Hypercar' ? 0x262b35 : 0x161b26;
      this.activeTrimMat.map = trimUsesCarbon
        ? carbonMap ?? (this.activeCarForShowroomTextures?.category === 'Hypercar' ? this.forgedCarbonTex : this.carbonTex)
        : null;
      this.activeTrimMat.color.setHex(carbonMap ? 0xffffff : fallbackTrimColor);
      this.activeTrimMat.normalMap = trimUsesCarbon ? carbonNormal : null;
      this.activeTrimMat.roughnessMap = trimUsesCarbon ? carbonRoughness : null;
      this.activeTrimMat.needsUpdate = true;
    }
    if (this.activeForgedCarbonMat instanceof THREE.MeshStandardMaterial) {
      const albedo = get('showroom-forged-carbon-albedo');
      this.activeForgedCarbonMat.map = albedo ?? this.forgedCarbonTex;
      this.activeForgedCarbonMat.color.setHex(albedo ? 0xffffff : 0x3b424d);
      this.activeForgedCarbonMat.normalMap = get('showroom-forged-carbon-normal');
      this.activeForgedCarbonMat.roughnessMap = get('showroom-forged-carbon-roughness');
      this.activeForgedCarbonMat.needsUpdate = true;
    }
    if (this.activeBrushedAlumMat) {
      const albedo = get('showroom-brushed-aluminum-albedo');
      this.activeBrushedAlumMat.map = albedo ?? this.brushedAlumTex;
      this.activeBrushedAlumMat.color.setHex(albedo ? 0xffffff : 0xcbd5e1);
      this.activeBrushedAlumMat.normalMap = get('showroom-brushed-aluminum-normal');
      this.activeBrushedAlumMat.roughnessMap = get('showroom-brushed-aluminum-roughness') ?? this.brushedAlumTex;
      this.activeBrushedAlumMat.bumpMap = get('showroom-brushed-aluminum-normal') ? null : this.brushedAlumTex;
      this.activeBrushedAlumMat.needsUpdate = true;
    }
    const floorAlbedo = get('showroom-floor-albedo');
    this.cycloramaFloorMat.map = floorAlbedo;
    this.cycloramaFloorMat.color.setHex(floorAlbedo ? 0xffffff : this.activeBackgroundSpec.floorColorHex);
    this.cycloramaFloorMat.normalMap = get('showroom-floor-normal');
    this.cycloramaFloorMat.roughnessMap = get('showroom-floor-roughness');
    this.cycloramaFloorMat.needsUpdate = true;
    const turntableAlbedo = get('showroom-turntable-albedo');
    this.plinthDeckMat.map = turntableAlbedo ?? this.turntableDeckTex;
    this.plinthDeckMat.color.setHex(turntableAlbedo ? 0xffffff : this.activeBackgroundSpec.plinthDeckHex);
    this.plinthDeckMat.normalMap = get('showroom-turntable-normal');
    this.plinthDeckMat.roughnessMap = get('showroom-turntable-roughness') ?? this.turntableDeckTex;
    this.plinthDeckMat.needsUpdate = true;
  }

  private ensureShowroomDetailTextures(car?: CarPreset): void {
    if (
      this.showroomStageDisposed ||
      this.isSoftwareGl ||
      !shouldUseBundledShowroomTextures(this.activeTier, this.isSoftwareGl) ||
      typeof document === 'undefined'
    ) return;

    const ids: ShowroomDetailTextureId[] = [
      'showroom-floor-albedo', 'showroom-floor-normal', 'showroom-floor-roughness',
      'showroom-turntable-albedo', 'showroom-turntable-normal', 'showroom-turntable-roughness',
    ];
    if (car) {
      ids.push(
        'showroom-paint-normal',
        'showroom-tire-albedo', 'showroom-tire-normal', 'showroom-tire-roughness',
        'showroom-rotor-albedo', 'showroom-rotor-normal', 'showroom-rotor-roughness',
        'showroom-leather-albedo', 'showroom-leather-normal', 'showroom-leather-roughness',
        'showroom-brushed-aluminum-albedo', 'showroom-brushed-aluminum-normal', 'showroom-brushed-aluminum-roughness',
      );
      const carbonPrefix = car.category === 'Hypercar' ? 'showroom-forged-carbon' : 'showroom-carbon';
      ids.push(
        (carbonPrefix + '-albedo') as ShowroomDetailTextureId,
        (carbonPrefix + '-normal') as ShowroomDetailTextureId,
        (carbonPrefix + '-roughness') as ShowroomDetailTextureId
      );
    }

    const generation = this.showroomTextureGeneration;
    for (const id of ids) {
      if (this.showroomDetailTextures.has(id) || this.showroomTextureLoads.has(id)) continue;
      this.showroomTextureLoads.add(id);
      this.showroomTextureLoader.load(
        getBundledShowroomTexturePath(id, this.activeTier),
        texture => {
          this.showroomTextureLoads.delete(id);
          if (this.showroomStageDisposed || generation !== this.showroomTextureGeneration) {
            texture.dispose();
            return;
          }
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          texture.colorSpace = id.endsWith('-albedo') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          texture.anisotropy = this.activeTier === 'ultra' ? 8 : 4;
          this.showroomDetailTextures.set(id, texture);
          this.applyInspectionDetailTextures();
        },
        undefined,
        error => {
          this.showroomTextureLoads.delete(id);
          console.warn('[Showroom] Detail texture failed to load:', id, error);
        }
      );
    }
  }

  private releaseShowroomDetailTextures(updateMaterials = true): void {
    this.showroomTextureGeneration++;
    this.showroomTextureLoads.clear();
    for (const texture of this.showroomDetailTextures.values()) texture.dispose();
    this.showroomDetailTextures.clear();
    if (updateMaterials && !this.showroomStageDisposed) this.applyInspectionDetailTextures();
  }

  private disposeSeatPbrMaps(maps: SeatPBRTextureSet | null): void {
    if (!maps) return;
    maps.colorMap.dispose();
    maps.normalMap.dispose();
    maps.roughnessMap.dispose();
    maps.aoMap.dispose();
  }

  private disposeCloseDetailTextures(): void {
    if (!this.closeDetailTextures) return;
    this.closeDetailTextures.paintNormal.dispose();
    this.disposeSeatPbrMaps(this.closeDetailTextures.seat);
    this.closeDetailTextures.tire?.dispose();
    this.closeDetailTextures.rotor?.dispose();
    this.closeDetailTextures = null;
  }

  setGraphicsProfile(tier: ResolvedGraphicsTier): void {
    const previousTextureTier = this.showroomTextureTier;
    this.activeTier = tier;
    this.showroomTextureTier = tier;
    const wantsBundledShowroomTextures = shouldUseBundledShowroomTextures(tier, this.isSoftwareGl);
    if (!wantsBundledShowroomTextures || previousTextureTier !== tier) {
      this.releaseShowroomDetailTextures(false);
    }
    if (wantsBundledShowroomTextures) {
      this.ensureShowroomDetailTextures(this.activeCarForShowroomTextures ?? undefined);
    }
    const fullLights = tier === 'high' || tier === 'ultra';
    const richShowroomLighting = tier !== 'low';
    const allowVolumetric = tier !== 'low';
    if (this.softFillLight) this.softFillLight.visible = richShowroomLighting;
    if (this.lowFrontBounceLight) this.lowFrontBounceLight.visible = richShowroomLighting;
    if (this.volumetricConeMesh) this.volumetricConeMesh.visible = allowVolumetric;
    if (this.floorPoolMesh) this.floorPoolMesh.visible = allowVolumetric;
    if (this.studioKeyLight) {
      this.studioKeyLight.castShadow = allowVolumetric && !this.isSoftwareGl;
      if (tier === 'medium' && !this.isSoftwareGl) {
        this.studioKeyLight.shadow.mapSize.set(512, 512);
      }
    }
    if (this.rearRightRimLight) {
      this.rearRightRimLight.intensity = richShowroomLighting
        ? this.activeBackgroundSpec.rimRightIntensity * 0.50
        : this.activeBackgroundSpec.rimRightIntensity * 0.62;
    }
    if (this.lowWheelFillLight) {
      this.lowWheelFillLight.intensity = richShowroomLighting ? 1.45 : 1.75;
    }
    for (const m of this.wheelShadowMeshes) {
      m.castShadow = fullLights;
    }
    if (
      this.inspectionZoomFactor <= 0.82 &&
      !this.isSoftwareGl &&
      (tier === 'high' || tier === 'ultra')
    ) {
      this.ensureCloseDetailTextures();
    }
    this.applyInspectionDetailTextures();
  }

  /**
   * Releases cached showroom geometries when leaving the showroom (or trims idle entries
   * while visible) so driving sessions keep maximum GPU/RAM headroom on mobile devices.
   */
  releaseTransientCaches(): void {
    if (!this.visible) {
      this.releaseShowroomDetailTextures(false);
      this.activeCarForShowroomTextures = null;
      this.clearActiveCarMeshes();
      this.applyShowroomSurfaceTextures();
      for (const entry of this.cachedGeos.values()) {
        this.disposeCachedGeoEntry(entry);
      }
      this.cachedGeos.clear();
      this.activeCarId = null;
      this.activeGeoSig = null;
      this.disposeCloseDetailTextures();
      this.disposeSeatPbrMaps(this.baseSeatPbr);
      this.baseSeatPbr = null;
      return;
    }
    for (const [id, entry] of this.cachedGeos.entries()) {
      if (id !== this.activeCarId) {
        this.disposeCachedGeoEntry(entry);
        this.cachedGeos.delete(id);
      }
    }
  }

  private clearActiveCarMeshes(): void {
    this.activeHeadMat = null;
    this.headBeamConeMat = null;
    this.activeBodyMat = null;
    this.activeRimMat = null;
    this.activeTireMat = null;
    this.activeRotorMat = null;
    this.activeInteriorMat = null;
    this.activeTrimMat = null;
    this.activeForgedCarbonMat = null;
    this.activeBrushedAlumMat = null;
    this.activePanelRig = null;
    this.wheelShadowMeshes = [];
    this.carMount.clear();
    for (const mat of this.activeMaterials) {
      mat.dispose();
    }
    this.activeMaterials = [];
  }

  private disposeCachedGeoEntry(entry: {
    geoSet: {
      bodyGeo: THREE.BufferGeometry;
      glassGeo: THREE.BufferGeometry;
      trimGeo: THREE.BufferGeometry;
      chromeGeo: THREE.BufferGeometry;
      headlightGeo: THREE.BufferGeometry;
      taillightGeo: THREE.BufferGeometry;
      leftSignalGeo: THREE.BufferGeometry;
      rightSignalGeo: THREE.BufferGeometry;
    };
    interiorGeo?: THREE.BufferGeometry | null;
    panels?: ShowroomArticulatedPanels;
    forgedCarbonGeo?: THREE.BufferGeometry | null;
    brushedAluminumGeo?: THREE.BufferGeometry | null;
    frontWheelGeos: {
      tireGeo: THREE.BufferGeometry;
      rimGeo: THREE.BufferGeometry;
      brakeGeo: THREE.BufferGeometry;
      caliperGeo: THREE.BufferGeometry;
    };
    rearWheelGeos: {
      tireGeo: THREE.BufferGeometry;
      rimGeo: THREE.BufferGeometry;
      brakeGeo: THREE.BufferGeometry;
      caliperGeo: THREE.BufferGeometry;
    };
  }): void {
    entry.geoSet.bodyGeo.dispose();
    entry.geoSet.glassGeo.dispose();
    entry.geoSet.trimGeo.dispose();
    entry.geoSet.chromeGeo.dispose();
    entry.geoSet.headlightGeo.dispose();
    entry.geoSet.taillightGeo.dispose();
    entry.geoSet.leftSignalGeo.dispose();
    entry.geoSet.rightSignalGeo.dispose();
    entry.interiorGeo?.dispose();
    entry.panels?.dispose();
    entry.forgedCarbonGeo?.dispose();
    entry.brushedAluminumGeo?.dispose();
    entry.frontWheelGeos.tireGeo.dispose();
    entry.frontWheelGeos.rimGeo.dispose();
    entry.frontWheelGeos.brakeGeo.dispose();
    entry.frontWheelGeos.caliperGeo.dispose();
    entry.rearWheelGeos.tireGeo.dispose();
    entry.rearWheelGeos.rimGeo.dispose();
    entry.rearWheelGeos.brakeGeo.dispose();
    entry.rearWheelGeos.caliperGeo.dispose();
  }

  dispose(): void {
    this.showroomStageDisposed = true;
    this.releaseShowroomDetailTextures(false);
    this.clearActiveCarMeshes();
    for (const entry of this.cachedGeos.values()) {
      this.disposeCachedGeoEntry(entry);
    }
    this.cachedGeos.clear();
    this.environmentRig.dispose();
    for (const g of this.staticGeometries) g.dispose();
    for (const m of this.staticMaterials) m.dispose();
    this.carContactShadowTex?.dispose();
    this.plinthFloorShadowTex?.dispose();
    this.floorLightPoolTex?.dispose();
    this.headlightPoolTex?.dispose();
    this.turntableDeckTex?.dispose();
    this.rotorTex?.dispose();
    this.tireTex?.dispose();
    this.carbonTex?.dispose();
    this.forgedCarbonTex?.dispose();
    this.brushedAlumTex?.dispose();
    this.orangePeelNormalTex?.dispose();
    this.disposeCloseDetailTextures();
    this.disposeSeatPbrMaps(this.baseSeatPbr);
    this.baseSeatPbr = null;
    this.overheadSpotLight?.dispose?.();
  }
}
