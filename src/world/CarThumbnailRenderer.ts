import * as THREE from 'three';
import type {CarId, CarPreset} from '../types';
import {
  buildShowroomCarGeometries,
  buildWheelArchetype,
  computeWheelMountHalfTrack,
  getAxleWheelDimensions,
  getMountedWheelRadiusM,
  type TrafficCarSpec,
} from './trafficCars';
import {computeCarDesignSignature, getShowroomSpecForCar} from './ShowroomCarStage';
import {
  RIM_SIZE_SPECS,
  TIRE_TYPE_SPECS,
  getCarPaintFinishSpec,
  normalizePaintHex,
  paintHexToCss,
  resolveRimMaterialSpec,
  type CarBodyDesignSelection,
  type CarPaintSelection,
  type CarWheelSelection,
} from '../sim/carCustomization';
import {detectMobileOrTabletDevice} from '../sim/drivingSettings';
import {
  createBrakeRotorTexture,
  createBrushedAluminumTexture,
  createCarPaintOrangePeelNormalMap,
  createCarbonWeaveTexture,
  createForgedCarbonTexture,
  createTireSidewallTexture,
} from './materials';
import {
  prefilterEquirectangularHdrTarget,
  renderStudioCycloramaHdrImage,
} from './hdriEnvironment';
export {computeCarDesignSignature};

/**
 * Spec-synced vector fallback thumbnail derived directly from getShowroomSpecForCar(car).
 * Used immediately before WebGL snapshot capture completes or in non-WebGL environments.
 */
export function buildSpecSyncedCarSvg(
  car: CarPreset,
  spec: TrafficCarSpec = getShowroomSpecForCar(car),
  customPaint?: Partial<CarPaintSelection>,
  customWheels?: Partial<CarWheelSelection>
): string {
  const paintHex = normalizePaintHex(customPaint?.colorHex, car.paintHex);
  const paint = `#${paintHex.toString(16).padStart(6, '0')}`;
  const accent = car.accentHex;
  const caliper = `#${spec.caliperHex.toString(16).padStart(6, '0')}`;
  const trimStroke = spec.darkChrome ? 'rgba(148,163,184,0.45)' : 'rgba(226,232,240,0.55)';
  const gradId = `ccPaint_${car.id}`;
  const arch = spec.archetype ?? '';

  const halfL = Math.max(2.0, spec.lengthM * 0.5);
  const toSvgX = (z: number) => 91 + (-z / halfL) * 69;
  const rx = Number(Math.max(30, Math.min(54, toSvgX(spec.rearAxleZ))).toFixed(1));
  const fx = Number(Math.max(126, Math.min(150, toSvgX(spec.frontAxleZ))).toFixed(1));
  const rimSizeSpec = spec.rimSize ? RIM_SIZE_SPECS[spec.rimSize] : null;
  const frontR = (spec.frontWheelRadiusM ?? spec.wheelRadiusM) * (rimSizeSpec?.outerRadiusScale ?? 1);
  const rearR = (spec.rearWheelRadiusM ?? spec.wheelRadiusM) * (rimSizeSpec?.outerRadiusScale ?? 1);
  const wrFront = Number(Math.max(9.5, Math.min(13.8, frontR * 31.5)).toFixed(1));
  const wrRear = Number(Math.max(9.5, Math.min(13.8, rearR * 31.5)).toFixed(1));
  const rimRatio = rimSizeSpec ? rimSizeSpec.rimRadiusRatio : 0.68;
  const rimColorSpec =
    customWheels?.rimColorPreset || customWheels?.rimColorHex !== undefined
      ? resolveRimMaterialSpec({
          rimColorPreset: customWheels.rimColorPreset ?? 'custom',
          rimColorHex: customWheels.rimColorHex ?? 0xdbe2ea,
        })
      : null;
  const rimCss = rimColorSpec ? paintHexToCss(rimColorSpec.colorHex) : '#e2e8f0';
  const wy = spec.style === 'suv' ? 45.8 : 46.6;

  let bodyPath = '';
  let glassPath = '';
  let detailPath = '';
  let wingPath = '';

  if (spec.style === 'suv') {
    bodyPath = `M16,44 L15,24 C15,19 20,10 29,8 L108,8 C117,8 126,14 134,20 L163,21 C166,22 167,27 167,34 L167,43 L${(fx + wrFront + 2).toFixed(1)},44 C${(fx + wrFront + 2).toFixed(1)},32 ${(fx - wrFront - 2).toFixed(1)},32 ${(fx - wrFront - 2).toFixed(1)},44 L${(rx + wrRear + 2).toFixed(1)},44 C${(rx + wrRear + 2).toFixed(1)},32 ${(rx - wrRear - 2).toFixed(1)},32 ${(rx - wrRear - 2).toFixed(1)},44 Z`;
    glassPath = 'M26,20 L31,10 L107,10 L127,20 Z';
    detailPath = `<path d="M56,10 L56,20 M88,10 L88,20 M165,23 L165,36" stroke="${trimStroke}" stroke-width="1.1"/><path d="M27,26 L149,26" stroke="rgba(255,255,255,0.22)" stroke-width="0.95"/>`;
  } else if (spec.style === 'hatchback') {
    bodyPath = `M21,44 L20,30 C21,22 25,13 33,12 L96,12 C108,13 121,19 130,24 L156,26 C164,28 167,32 167,39 L166,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M30,24 L36,14 L95,14 L123,24 Z';
    detailPath = `<path d="M68,14 L68,24 M34,33 L148,34" stroke="${trimStroke}" stroke-width="1.0"/><path d="M104,28 L120,28" stroke="${accent}" stroke-opacity="0.55" stroke-width="1.0" fill="none"/>`;
  } else if (spec.style === 'sedan' && arch === 'tauern_brenner') {
    bodyPath = `M15,44 L15,34 C16,27 23,24 34,23 L56,13 C72,11 102,12 117,19 L142,24 C158,26 166,30 166,38 L166,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M49,23 L60,14 L111,15 L133,24 Z';
    detailPath = `<path d="M85,14 L85,23 M112,33 L130,33" stroke="${trimStroke}" stroke-width="0.95"/>`;
  } else if (spec.style === 'sedan') {
    bodyPath = `M14,44 L13,30 C13,26 19,24 31,23 L50,13 C64,10 105,10 119,14 L141,23 C158,23 167,25 167,35 L167,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M48,23 L57,14 L114,14 L134,23 Z';
    detailPath = `<path d="M84,14 L84,23 M165,26 L165,37" stroke="${trimStroke}" stroke-width="1.1"/><path d="M28,28 L148,29" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"/>`;
  } else if (spec.style === 'coupe' || arch === 'track_sturm' || arch === 'super_raijin') {
    bodyPath = `M16,44 L15,35 C16,28 24,25 36,24 L54,15 C68,12 96,13 111,21 L142,25 C158,26 166,30 167,38 L166,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M49,24 L59,16 L104,16 L124,24 Z';
    detailPath = `<path d="M35,34 L145,35 M114,29 L126,29" stroke="${trimStroke}" stroke-width="0.95" stroke-linecap="round"/>`;
  } else if (arch === 'hyper_stratum') {
    bodyPath = `M15,43 L16,35 C18,28 28,26 42,25 L66,14 C79,11 104,13 116,21 L142,26 C158,27 167,32 167,40 L165,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},33 ${(fx - wrFront - 2).toFixed(1)},33 ${(fx - wrFront - 2).toFixed(1)},43 L92,38 L${(rx + wrRear + 2).toFixed(1)},43 C${(rx + wrRear + 2).toFixed(1)},33 ${(rx - wrRear - 2).toFixed(1)},33 ${(rx - wrRear - 2).toFixed(1)},44 Z`;
    glassPath = 'M62,24 L71,15 L108,16 L124,24 Z';
    detailPath = `<path d="M56,39 L94,35 L123,39" stroke="${accent}" stroke-opacity="0.5" stroke-width="1" fill="none"/>`;
  } else if (arch === 'hyper_breva' || arch === 'super_saetta') {
    bodyPath = `M14,44 L15,34 L26,25 L62,14 L106,15 L125,23 L166,34 L167,41 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},33 ${(fx - wrFront - 2).toFixed(1)},33 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},33 ${(rx - wrRear - 2).toFixed(1)},33 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M61,23 L70,15 L108,16 L127,24 Z';
    detailPath = '<path d="M46,35 L68,27 L118,32" stroke="rgba(255,255,255,0.28)" stroke-width="0.95" fill="none"/>';
  } else {
    bodyPath = `M15,44 L16,35 C18,29 24,26 37,25 L62,15 C76,12 103,13 117,21 L143,26 C158,28 166,32 167,39 L166,44 L${(fx + wrFront + 2).toFixed(1)},45 C${(fx + wrFront + 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},34 ${(fx - wrFront - 2).toFixed(1)},45 L${(rx + wrRear + 2).toFixed(1)},45 C${(rx + wrRear + 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},34 ${(rx - wrRear - 2).toFixed(1)},45 Z`;
    glassPath = 'M59,24 L69,16 L106,16 L124,24 Z';
    detailPath =
      arch === 'hyper_couronne'
        ? '<path d="M52,24 L82,22 M58,34 L94,29 L116,35" stroke="rgba(226,232,240,0.65)" stroke-width="1.2" stroke-linecap="round" fill="none"/>'
        : '<path d="M35,34 L145,35 M56,29 C65,28 70,32 70,38" stroke="rgba(255,255,255,0.24)" stroke-width="0.95" stroke-linecap="round" fill="none"/>';
  }

  switch (spec.wingStyle) {
    case 'dual_tier':
      wingPath =
        '<path d="M18,24 L25,24 L24,13 L11,12 L12,15 L21,16 Z" fill="#0f172a" stroke="rgba(226,232,240,0.6)" stroke-width="0.9"/><path d="M12,17 L23,18" stroke="#e2e8f0" stroke-width="1.1"/>';
      break;
    case 'gt_drift':
      wingPath =
        '<path d="M18,25 L24,25 L22,12 L9,10.5 L10.5,14 L19.5,15.5 Z" fill="#0f172a" stroke="rgba(226,232,240,0.65)" stroke-width="0.95"/>';
      break;
    case 'hatch_roof':
      wingPath =
        `<path d="M26,12.5 L34,12.5 L31,9 L19,10 L21,12.5 Z" fill="${paint}" stroke="rgba(226,232,240,0.55)" stroke-width="0.85"/>`;
      break;
    case 'swan_neck':
      wingPath =
        '<path d="M17,25 L26,25 L24,15 L11,14 L12,17 L21,18 Z" fill="#0f172a" stroke="rgba(226,232,240,0.58)" stroke-width="0.9"/>';
      break;
    case 'active_curved':
      wingPath =
        '<path d="M17,25 L25,25 L24,18 L13,17 L14,19.5 L21,20 Z" fill="#1e293b" stroke="rgba(226,232,240,0.55)" stroke-width="0.85"/>';
      break;
    case 'twin_fins':
      wingPath =
        `<path d="M22,25 L29,25 L27,15 L18,17 Z" fill="${paint}" stroke="rgba(255,255,255,0.35)" stroke-width="0.85"/>`;
      break;
    case 'ducktail':
      wingPath = `<path d="M15,26 L23,23 L26,25 Z" fill="${paint}" stroke="rgba(255,255,255,0.3)" stroke-width="0.8"/>`;
      break;
    default:
      wingPath = '';
  }

  const drawSpokes = (rimR: number) => {
    switch (spec.wheelStyle) {
      case 'monolith_disc':
      case 'luxury':
        return `<circle r="${(rimR * 0.84).toFixed(1)}" fill="${rimCss}" fill-opacity="0.28" stroke="${rimCss}" stroke-width="0.9"/><circle r="${(rimR * 0.36).toFixed(1)}" fill="#0f172a" stroke="${rimCss}" stroke-width="0.8"/>`;
      case 'aero_blade':
      case 'race':
        return `<circle r="${(rimR * 0.82).toFixed(1)}" fill="#0f172a" fill-opacity="0.65" stroke="${rimCss}" stroke-width="0.9"/><path d="M0,-${(rimR * 0.9).toFixed(1)} L${(rimR * 0.36).toFixed(1)},0 L0,${(rimR * 0.9).toFixed(1)} L-${(rimR * 0.36).toFixed(1)},0 Z" fill="${rimCss}" fill-opacity="0.68"/>`;
      case 'forged_6':
      case 'jdm':
      case 'offroad':
        return `<path d="M0,-${(rimR * 0.9).toFixed(1)} L0,${(rimR * 0.9).toFixed(1)} M-${(rimR * 0.78).toFixed(1)},-${(rimR * 0.45).toFixed(1)} L${(rimR * 0.78).toFixed(1)},${(rimR * 0.45).toFixed(1)} M-${(rimR * 0.78).toFixed(1)},${(rimR * 0.45).toFixed(1)} L${(rimR * 0.78).toFixed(1)},-${(rimR * 0.45).toFixed(1)}" stroke="${rimCss}" stroke-width="${spec.wheelStyle === 'offroad' ? '1.6' : '1.25'}" stroke-opacity="0.88"/>`;
      case 'drift_dish_5':
      case 'deep_dish':
        return `<circle r="${(rimR * 0.84).toFixed(1)}" fill="none" stroke="${rimCss}" stroke-width="1.2" stroke-opacity="0.7"/><path d="M0,-${(rimR * 0.82).toFixed(1)} L0,0 M${(rimR * 0.78).toFixed(1)},-${(rimR * 0.25).toFixed(1)} L0,0 M${(rimR * 0.48).toFixed(1)},${(rimR * 0.66).toFixed(1)} L0,0 M-${(rimR * 0.48).toFixed(1)},${(rimR * 0.66).toFixed(1)} L0,0 M-${(rimR * 0.78).toFixed(1)},-${(rimR * 0.25).toFixed(1)} L0,0" stroke="${rimCss}" stroke-width="1.45" stroke-opacity="0.9"/>`;
      case 'rally_multi_12':
      case 'multi_spoke':
        return `<circle r="${(rimR * 0.86).toFixed(1)}" fill="none" stroke="${rimCss}" stroke-opacity="0.65" stroke-width="0.9"/><path d="M0,-${(rimR * 0.9).toFixed(1)} L0,${(rimR * 0.9).toFixed(1)} M-${(rimR * 0.9).toFixed(1)},0 L${(rimR * 0.9).toFixed(1)},0 M-${(rimR * 0.78).toFixed(1)},-${(rimR * 0.45).toFixed(1)} L${(rimR * 0.78).toFixed(1)},${(rimR * 0.45).toFixed(1)} M-${(rimR * 0.45).toFixed(1)},-${(rimR * 0.78).toFixed(1)} L${(rimR * 0.45).toFixed(1)},${(rimR * 0.78).toFixed(1)} M-${(rimR * 0.78).toFixed(1)},${(rimR * 0.45).toFixed(1)} L${(rimR * 0.78).toFixed(1)},-${(rimR * 0.45).toFixed(1)} M-${(rimR * 0.45).toFixed(1)},${(rimR * 0.78).toFixed(1)} L${(rimR * 0.45).toFixed(1)},-${(rimR * 0.78).toFixed(1)}" stroke="${rimCss}" stroke-width="0.75" stroke-opacity="0.86"/>`;
      case 'mesh_14':
      case 'helix_10':
      case 'mesh':
      case 'classic':
        return `<circle r="${(rimR * 0.76).toFixed(1)}" fill="none" stroke="${rimCss}" stroke-opacity="0.55" stroke-width="0.75" stroke-dasharray="1.8 1.5"/><path d="M0,-${(rimR * 0.9).toFixed(1)} L0,${(rimR * 0.9).toFixed(1)} M-${(rimR * 0.9).toFixed(1)},0 L${(rimR * 0.9).toFixed(1)},0 M-${(rimR * 0.64).toFixed(1)},-${(rimR * 0.64).toFixed(1)} L${(rimR * 0.64).toFixed(1)},${(rimR * 0.64).toFixed(1)} M-${(rimR * 0.64).toFixed(1)},${(rimR * 0.64).toFixed(1)} L${(rimR * 0.64).toFixed(1)},-${(rimR * 0.64).toFixed(1)}" stroke="${rimCss}" stroke-width="0.8" stroke-opacity="0.78"/>`;
      case 'sport':
        return `<path d="M0,-${(rimR * 0.92).toFixed(1)} L${(rimR * 0.2).toFixed(1)},-${(rimR * 0.85).toFixed(1)} M0,0 L0,-${(rimR * 0.9).toFixed(1)} M${(rimR * 0.85).toFixed(1)},-${(rimR * 0.28).toFixed(1)} L0,0 M${(rimR * 0.52).toFixed(1)},${(rimR * 0.73).toFixed(1)} L0,0 M-${(rimR * 0.52).toFixed(1)},${(rimR * 0.73).toFixed(1)} L0,0 M-${(rimR * 0.85).toFixed(1)},-${(rimR * 0.28).toFixed(1)} L0,0" stroke="${rimCss}" stroke-width="1.2" stroke-opacity="0.88"/>`;
      case 'prism_5':
      case 'five_spoke':
      default:
        return `<path d="M0,-${(rimR * 0.9).toFixed(1)} L0,0 M${(rimR * 0.85).toFixed(1)},-${(rimR * 0.28).toFixed(1)} L0,0 M${(rimR * 0.52).toFixed(1)},${(rimR * 0.73).toFixed(1)} L0,0 M-${(rimR * 0.52).toFixed(1)},${(rimR * 0.73).toFixed(1)} L0,0 M-${(rimR * 0.85).toFixed(1)},-${(rimR * 0.28).toFixed(1)} L0,0" stroke="${rimCss}" stroke-width="1.15" stroke-opacity="0.88"/>`;
    }
  };

  const drawWheel = (cx: number, wr: number) => {
    const rimR = wr * rimRatio;
    const offroadDash = spec.tireType === 'offroad' ? ' stroke-dasharray="2.6 1.5"' : '';
    return `
    <g transform="translate(${cx}, ${wy})">
      <circle r="${wr}" fill="#0b111c" stroke="#1e293b" stroke-width="1.2"${offroadDash}/>
      <circle r="${rimR.toFixed(1)}" fill="${rimCss}" fill-opacity="0.14" stroke="${rimCss}" stroke-width="1.15"/>
      ${drawSpokes(rimR)}
      <path d="M-3,1 A4.5,4.5 0 0 1 1,-4" stroke="${caliper}" stroke-width="2.1" stroke-linecap="round" fill="none"/>
      <circle r="2.1" fill="${rimCss}"/>
    </g>
  `;
  };

  return `
    <svg class="cc-car-svg" viewBox="0 0 180 62" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="12" x2="170" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${paint}" stop-opacity="0.95"/>
          <stop offset="48%" stop-color="#ffffff" stop-opacity="0.22"/>
          <stop offset="50%" stop-color="${paint}" stop-opacity="1"/>
          <stop offset="100%" stop-color="${paint}" stop-opacity="0.82"/>
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="56" rx="74" ry="3.5" fill="#020617" fill-opacity="0.72"/>
      <ellipse cx="90" cy="55.5" rx="60" ry="1.8" fill="${accent}" fill-opacity="0.28"/>
      ${wingPath}
      <path d="${bodyPath}" fill="url(#${gradId})" stroke="rgba(255,255,255,0.28)" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="${glassPath}" fill="#091323" fill-opacity="0.88" stroke="rgba(148,163,184,0.4)" stroke-width="0.9"/>
      ${detailPath}
      <rect x="156" y="30.5" width="8.5" height="3" rx="1.4" fill="#f8fafc" fill-opacity="0.94"/>
      <rect x="15" y="29" width="7" height="3" rx="1.3" fill="#ef4444" fill-opacity="0.94"/>
      ${drawWheel(rx, wrRear)}
      ${drawWheel(fx, wrFront)}
    </svg>
  `.trim();
}

interface CachedThumbnail {
  signature: string;
  dataUrl: string;
}

/**
 * Offscreen 3D studio thumbnail renderer that photographs each vehicle's actual
 * ShowroomCarStage geometry (body, wing, wheels, calipers, paint, chrome, lights)
 * so every garage card and stage header preview stays 100% synced with any 3D
 * car design modification.
 */
export class CarThumbnailRenderer {
  private readonly isMobile = detectMobileOrTabletDevice();
  private readonly width = this.isMobile ? 288 : 360;
  private readonly height = this.isMobile ? 108 : 136;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private shadowGeo: THREE.PlaneGeometry | null = null;
  private shadowTex: THREE.CanvasTexture | null = null;
  private shadowMat: THREE.MeshBasicMaterial | null = null;
  private rotorTex: THREE.CanvasTexture | null = null;
  private tireTex: THREE.CanvasTexture | null = null;
  private carbonTex: THREE.CanvasTexture | null = null;
  private forgedCarbonTex: THREE.CanvasTexture | null = null;
  private brushedAlumTex: THREE.DataTexture | null = null;
  private orangePeelNormalTex: THREE.DataTexture | null = null;
  private unavailable = false;

  private readonly _box = new THREE.Box3();
  private readonly _center = new THREE.Vector3();
  private readonly _size = new THREE.Vector3();
  private readonly _viewDir = new THREE.Vector3(5.2, 0.98, -2.55).normalize();
  private readonly _negViewDir = new THREE.Vector3();
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);
  private readonly _camRight = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _lookAt = new THREE.Vector3();
  private readonly _corner = new THREE.Vector3();

  private cache = new Map<CarId, CachedThumbnail>();

  getCachedIfValid(
    car: CarPreset,
    customDesign?: Partial<CarBodyDesignSelection>,
    customPaint?: Partial<CarPaintSelection>,
    customWheels?: Partial<CarWheelSelection>
  ): string | null {
    const spec = getShowroomSpecForCar(car, customDesign, customWheels);
    const sig = computeCarDesignSignature(car, spec, customPaint, customWheels);
    const hit = this.cache.get(car.id);
    return hit && hit.signature === sig ? hit.dataUrl : null;
  }

  invalidate(carId?: CarId): void {
    if (carId) {
      this.cache.delete(carId);
    } else {
      this.cache.clear();
    }
  }

  renderCar(
    car: CarPreset,
    customDesign?: Partial<CarBodyDesignSelection>,
    customPaint?: Partial<CarPaintSelection>,
    customWheels?: Partial<CarWheelSelection>
  ): string | null {
    const spec = getShowroomSpecForCar(car, customDesign, customWheels);
    const sig = computeCarDesignSignature(car, spec, customPaint, customWheels);
    const hit = this.cache.get(car.id);
    if (hit && hit.signature === sig) {
      return hit.dataUrl;
    }

    if (!this.ensureSetup() || !this.renderer || !this.scene || !this.camera) {
      return null;
    }

    const {geoSet, forgedCarbonGeo, brushedAluminumGeo} = buildShowroomCarGeometries(spec);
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

    const isLumiere = car.id === 'bellerive_lumiere';
    const resolvedColorHex = normalizePaintHex(customPaint?.colorHex, car.paintHex);
    const defaultFinish = isLumiere ? 'metallic' : 'glossy';
    const paintFinish = getCarPaintFinishSpec(customPaint?.finish ?? defaultFinish);
    const sheenColor = new THREE.Color(resolvedColorHex).lerp(new THREE.Color(0xffffff), 0.55);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: resolvedColorHex,
      roughness: paintFinish.roughness,
      metalness: paintFinish.metalness,
      clearcoat: paintFinish.clearcoat,
      clearcoatRoughness: paintFinish.clearcoatRoughness,
      clearcoatNormalMap: this.orangePeelNormalTex,
      clearcoatNormalScale: new THREE.Vector2(
        paintFinish.clearcoatNormalScale,
        paintFinish.clearcoatNormalScale
      ),
      iridescence: paintFinish.iridescence,
      iridescenceIOR: paintFinish.iridescenceIOR,
      sheen: paintFinish.sheen,
      sheenRoughness: paintFinish.sheenRoughness,
      sheenColor,
      envMapIntensity: paintFinish.envMapIntensity,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x091323,
      roughness: 0.035,
      metalness: 0.18,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      envMapIntensity: 2.05,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const useForgedTrim = car.category === 'Hypercar';
    const trimMat = new THREE.MeshStandardMaterial({
      color: useForgedTrim ? 0x242934 : 0x161b26,
      map: useForgedTrim ? this.forgedCarbonTex : this.carbonTex,
      roughness: useForgedTrim ? 0.36 : 0.42,
      metalness: 0.34,
      envMapIntensity: 1.05,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: spec.darkChrome ? 0x64748b : 0xe2e8f0,
      roughness: spec.darkChrome ? 0.18 : 0.1,
      metalness: 0.96,
      envMapIntensity: spec.darkChrome ? 1.25 : 1.55,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xe0f2fe),
      emissiveIntensity: 2.3,
      roughness: 0.08,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 1.75,
      roughness: 0.15,
    });
    const tireTypeSpec = spec.tireType ? TIRE_TYPE_SPECS[spec.tireType] : null;
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      map: this.tireTex,
      roughnessMap: this.tireTex,
      bumpMap: this.tireTex,
      bumpScale: tireTypeSpec ? tireTypeSpec.bumpScale : 0.008,
      roughness: tireTypeSpec ? tireTypeSpec.roughness : 0.84,
      metalness: tireTypeSpec ? tireTypeSpec.metalness : 0.05,
    });
    const rimSpec =
      customWheels?.rimColorPreset || customWheels?.rimColorHex !== undefined
        ? resolveRimMaterialSpec({
            rimColorPreset: customWheels.rimColorPreset ?? 'custom',
            rimColorHex: customWheels.rimColorHex ?? 0xdbe2ea,
          })
        : null;
    const rimMat = rimSpec
      ? new THREE.MeshPhysicalMaterial({
          color: rimSpec.colorHex,
          roughness: rimSpec.roughness,
          metalness: rimSpec.metalness,
          clearcoat: rimSpec.clearcoat,
          clearcoatRoughness: 0.08,
          envMapIntensity: rimSpec.envMapIntensity,
        })
      : new THREE.MeshStandardMaterial({
          color: isLumiere ? 0xc2ccd9 : spec.darkChrome ? 0x94a3b8 : 0xdbe2ea,
          roughness: 0.15,
          metalness: 0.94,
          envMapIntensity: 1.55,
        });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0xb6c0cc,
      map: this.rotorTex,
      roughnessMap: this.rotorTex,
      roughness: 0.3,
      metalness: 0.88,
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: spec.caliperHex,
      roughness: 0.24,
      metalness: 0.48,
    });

    const disposables: Array<{dispose(): void}> = [
      geoSet.bodyGeo,
      geoSet.glassGeo,
      geoSet.trimGeo,
      geoSet.chromeGeo,
      geoSet.headlightGeo,
      geoSet.taillightGeo,
      geoSet.leftSignalGeo,
      geoSet.rightSignalGeo,
      frontWheelGeos.tireGeo,
      frontWheelGeos.rimGeo,
      frontWheelGeos.brakeGeo,
      frontWheelGeos.caliperGeo,
      rearWheelGeos.tireGeo,
      rearWheelGeos.rimGeo,
      rearWheelGeos.brakeGeo,
      rearWheelGeos.caliperGeo,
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
    ];

    const glassMesh = new THREE.Mesh(geoSet.glassGeo, glassMat);
    glassMesh.renderOrder = 1;
    const carGroup = new THREE.Group();
    carGroup.add(
      new THREE.Mesh(geoSet.bodyGeo, bodyMat),
      glassMesh,
      new THREE.Mesh(geoSet.trimGeo, trimMat),
      new THREE.Mesh(geoSet.chromeGeo, chromeMat),
      new THREE.Mesh(geoSet.headlightGeo, headMat),
      new THREE.Mesh(geoSet.taillightGeo, tailMat)
    );

    if (forgedCarbonGeo) {
      disposables.push(forgedCarbonGeo);
      const forgedMat = new THREE.MeshPhysicalMaterial({
        color: 0x383f4a,
        map: this.forgedCarbonTex,
        roughnessMap: this.forgedCarbonTex,
        roughness: 0.28,
        metalness: 0.28,
        clearcoat: 0.88,
        clearcoatRoughness: 0.11,
        envMapIntensity: 1.24,
      });
      disposables.push(forgedMat);
      carGroup.add(new THREE.Mesh(forgedCarbonGeo, forgedMat));
    }

    if (brushedAluminumGeo) {
      disposables.push(brushedAluminumGeo);
      const alumMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: this.brushedAlumTex,
        roughnessMap: this.brushedAlumTex,
        bumpMap: this.brushedAlumTex,
        bumpScale: 0.004,
        roughness: 0.24,
        metalness: 0.92,
        envMapIntensity: 1.55,
      });
      disposables.push(alumMat);
      carGroup.add(new THREE.Mesh(brushedAluminumGeo, alumMat));
    }

    for (const side of [-1, 1]) {
      for (const axle of ['front', 'rear'] as const) {
        const axleZ = axle === 'front' ? spec.frontAxleZ : spec.rearAxleZ;
        const wheelDim = axle === 'front' ? frontDim : rearDim;
        const wheelGeos = axle === 'front' ? frontWheelGeos : rearWheelGeos;
        const trackHalf = computeWheelMountHalfTrack(spec, axle);
        const wGroup = new THREE.Group();
        wGroup.position.set(side * trackHalf, wheelDim.radiusM, axleZ);
        const tire = new THREE.Mesh(wheelGeos.tireGeo, tireMat);
        const rim = new THREE.Mesh(wheelGeos.rimGeo, rimMat);
        const rotor = new THREE.Mesh(wheelGeos.brakeGeo, rotorMat);
        rotor.position.x = -side * 0.025;
        const caliper = new THREE.Mesh(wheelGeos.caliperGeo, caliperMat);
        caliper.position.x = -side * 0.015;
        if (axle === 'rear') caliper.rotation.x = -Math.PI * 0.35;
        wGroup.add(tire, rim, rotor, caliper);
        carGroup.add(wGroup);
      }
    }

    // Measure actual sculpted 3D bounds so any body style/wing fits cleanly in the card
    const box = this._box.setFromObject(carGroup);
    const center = box.getCenter(this._center);
    const size = box.getSize(this._size);

    let shadowMesh: THREE.Mesh | null = null;
    if (this.shadowGeo && this.shadowMat) {
      shadowMesh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      shadowMesh.position.set(0, 0.004, 0);
      shadowMesh.scale.set(size.x * 1.15, 1, size.z * 1.08);
      this.scene.add(shadowMesh);
    }

    // Right-facing crisp studio front-3/4 camera (+X right side, -Z front nose -> right side of frame)
    const viewDir = this._viewDir;
    const negViewDir = this._negViewDir.copy(viewDir).negate();
    const camRight = this._camRight.crossVectors(negViewDir, this._upAxis).normalize();
    const camUp = this._camUp.crossVectors(camRight, negViewDir).normalize();

    let maxRight = 0;
    let maxUp = 0;
    const min = box.min;
    const max = box.max;
    for (let mask = 0; mask < 8; mask++) {
      this._corner.set(
        mask & 1 ? max.x : min.x,
        mask & 2 ? max.y : min.y,
        mask & 4 ? max.z : min.z
      );
      this._corner.sub(center);
      maxRight = Math.max(maxRight, Math.abs(this._corner.dot(camRight)));
      maxUp = Math.max(maxUp, Math.abs(this._corner.dot(camUp)));
    }

    const halfFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
    const aspect = this.width / this.height;
    const dist =
      Math.max(
        maxRight / (Math.tan(halfFovRad) * aspect),
        maxUp / Math.tan(halfFovRad)
      ) * 1.16;

    const lookAtTarget = this._lookAt.set(center.x, center.y - 0.04, center.z);
    this.camera.position.copy(lookAtTarget).addScaledVector(viewDir, dist);
    this.camera.lookAt(lookAtTarget);

    this.scene.add(carGroup);
    let dataUrl: string | null = null;
    try {
      this.renderer.render(this.scene, this.camera);
      const webpUrl = this.renderer.domElement.toDataURL('image/webp', 0.84);
      dataUrl = webpUrl.startsWith('data:image/webp')
        ? webpUrl
        : this.renderer.domElement.toDataURL('image/png');
      this.cache.set(car.id, {signature: sig, dataUrl});
    } catch {
      this.unavailable = true;
      dataUrl = null;
    } finally {
      this.scene.remove(carGroup);
      if (shadowMesh) this.scene.remove(shadowMesh);
      for (const item of disposables) {
        item.dispose();
      }
    }

    return dataUrl;
  }

  private ensureSetup(): boolean {
    if (this.unavailable) return false;
    if (this.renderer) return true;
    if (typeof document === 'undefined') {
      this.unavailable = true;
      return false;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !this.isMobile,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(1);
      renderer.setSize(this.width, this.height, false);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, this.width / this.height, 0.2, 40);

      // Pre-filtered HDRI studio cyclorama cubemap so metallic clearcoat paint, chrome, and glass gleam
      let envTarget = prefilterEquirectangularHdrTarget(
        renderer,
        renderStudioCycloramaHdrImage(256, 128)
      );
      if (!envTarget) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x0b1220);
        const topStripGeo = new THREE.PlaneGeometry(14, 5);
        const topStripMat = new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide});
        const topStrip = new THREE.Mesh(topStripGeo, topStripMat);
        topStrip.position.set(0, 6, 0);
        topStrip.rotation.x = Math.PI * 0.5;
        const sideStripGeo = new THREE.PlaneGeometry(14, 3);
        const sideStripMat = new THREE.MeshBasicMaterial({color: 0xbae6fd, side: THREE.DoubleSide});
        const sideStrip = new THREE.Mesh(sideStripGeo, sideStripMat);
        sideStrip.position.set(7, 2.2, -2);
        sideStrip.rotation.y = -Math.PI * 0.45;
        const backStripMat = new THREE.MeshBasicMaterial({color: 0xe2e8f0, side: THREE.DoubleSide});
        const backStrip = new THREE.Mesh(sideStripGeo, backStripMat);
        backStrip.position.set(-7, 2.5, 2);
        backStrip.rotation.y = Math.PI * 0.45;
        envScene.add(topStrip, sideStrip, backStrip);

        envTarget = pmrem.fromScene(envScene, 0.04);
        topStripGeo.dispose();
        topStripMat.dispose();
        sideStripGeo.dispose();
        sideStripMat.dispose();
        backStripMat.dispose();
        pmrem.dispose();
      }
      scene.environment = envTarget.texture;

      // Studio 3-point key, fill, and rim lighting
      const hemi = new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 1.35);
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
      keyLight.position.set(5, 7, -4);
      const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
      rimLight.position.set(-6, 4, 5);
      const fillLight = new THREE.DirectionalLight(0xf1f5f9, 0.9);
      fillLight.position.set(2, 1.2, 6);
      scene.add(hemi, keyLight, rimLight, fillLight);

      // Soft oval ground shadow texture
      const sCanvas = document.createElement('canvas');
      sCanvas.width = 128;
      sCanvas.height = 128;
      const sCtx = sCanvas.getContext('2d');
      if (sCtx) {
        const grad = sCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
        grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
        grad.addColorStop(0.65, 'rgba(2, 6, 23, 0.34)');
        grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 128, 128);
      }
      const shadowTex = new THREE.CanvasTexture(sCanvas);
      const shadowGeo = new THREE.PlaneGeometry(1, 1);
      shadowGeo.rotateX(-Math.PI * 0.5);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      });

      this.rotorTex = createBrakeRotorTexture();
      this.tireTex = createTireSidewallTexture();
      this.carbonTex = createCarbonWeaveTexture(6);
      this.forgedCarbonTex = createForgedCarbonTexture();
      this.brushedAlumTex = createBrushedAluminumTexture();
      this.orangePeelNormalTex = createCarPaintOrangePeelNormalMap(4);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.envTarget = envTarget;
      this.shadowTex = shadowTex;
      this.shadowGeo = shadowGeo;
      this.shadowMat = shadowMat;
      return true;
    } catch {
      this.unavailable = true;
      return false;
    }
  }

  /**
   * Disposes the offscreen WebGL context, environment cubemap, and helper meshes while
   * keeping all already-captured thumbnail data URLs cached in memory.
   */
  releaseRenderer(): void {
    this.envTarget?.dispose();
    this.shadowGeo?.dispose();
    this.shadowTex?.dispose();
    this.shadowMat?.dispose();
    this.rotorTex?.dispose();
    this.tireTex?.dispose();
    this.carbonTex?.dispose();
    this.forgedCarbonTex?.dispose();
    this.brushedAlumTex?.dispose();
    this.orangePeelNormalTex?.dispose();
    this.renderer?.dispose();
    this.envTarget = null;
    this.shadowGeo = null;
    this.shadowTex = null;
    this.shadowMat = null;
    this.rotorTex = null;
    this.tireTex = null;
    this.carbonTex = null;
    this.forgedCarbonTex = null;
    this.brushedAlumTex = null;
    this.orangePeelNormalTex = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
  }

  dispose(): void {
    this.cache.clear();
    this.releaseRenderer();
  }
}
