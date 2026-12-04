import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import type {ShowroomBackgroundSpec} from '../sim/carCustomization';

/**
 * Top-down equirectangular linear HDR image buffer (3 floats RGB per pixel, row 0 = zenith).
 * Values > 1.0 encode high-dynamic-range radiance (e.g., studio softboxes, solar disc,
 * horizon light strips, and neon tubes) so PBR clearcoat, glass, chrome, and dashboard
 * metallic trim exhibit crisp specular roll-off under ACESFilmicToneMapping.
 */
export interface HdrFloatImage {
  width: number;
  height: number;
  /** Interleaved linear RGB radiance [r, g, b, r, g, b, ...] stored top-to-bottom. */
  data: Float32Array;
}

export interface HdrLoadStats {
  width: number;
  height: number;
  peakLuminance: number;
  meanLuminance: number;
}

const DEFAULT_HDRI_WIDTH = 512;
const DEFAULT_HDRI_HEIGHT = 256;
const HALF_FLOAT_MAX = 65504;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const span = edge1 - edge0;
  if (Math.abs(span) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / span);
  return t * t * (3 - 2 * t);
}

function srgbByteToLinear(byte: number): number {
  const c = clamp01(byte / 255);
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearRgb(hex: number): [number, number, number] {
  return [
    srgbByteToLinear((hex >> 16) & 0xff),
    srgbByteToLinear((hex >> 8) & 0xff),
    srgbByteToLinear(hex & 0xff),
  ];
}

function wrapDeltaAngle(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Superellipse softbox profile with anti-aliased feathered edge and warm-center boost.
 */
function evalSoftbox(
  phi: number,
  dy: number,
  centerPhi: number,
  halfWidthPhi: number,
  minDy: number,
  maxDy: number,
  power = 4.2,
  feather = 0.22
): number {
  const dPhi = Math.abs(wrapDeltaAngle(phi, centerPhi)) / Math.max(1e-4, halfWidthPhi);
  const centerDy = (minDy + maxDy) * 0.5;
  const halfDy = Math.max(1e-4, (maxDy - minDy) * 0.5);
  const dY = Math.abs(dy - centerDy) / halfDy;
  const metric = Math.pow(Math.pow(dPhi, power) + Math.pow(dY, power), 1 / power);
  if (metric >= 1 + feather) return 0;
  const edge = 1 - smoothstep(1 - feather * 0.75, 1 + feather, metric);
  // Natural diffuser falloff slightly hotter in the center of the softbox
  const centerGlow = 0.84 + 0.16 * (1 - clamp01(metric));
  return edge * centerGlow;
}

function addWeightedRgb(
  data: Float32Array,
  idx: number,
  r: number,
  g: number,
  b: number,
  weight: number
): void {
  if (weight <= 0) return;
  data[idx] += r * weight;
  data[idx + 1] += g * weight;
  data[idx + 2] += b * weight;
}

/**
 * Computes peak & mean linear HDR luminance statistics from an HdrFloatImage.
 */
export function inspectHdrImageStats(img: HdrFloatImage): HdrLoadStats {
  const pixels = img.width * img.height;
  let peak = 0;
  let sum = 0;
  const {data} = img;
  for (let i = 0; i < pixels; i++) {
    const o = i * 3;
    const lum = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2];
    if (lum > peak) peak = lum;
    sum += lum;
  }
  return {
    width: img.width,
    height: img.height,
    peakLuminance: peak,
    meanLuminance: pixels > 0 ? sum / pixels : 0,
  };
}

/**
 * Renders a high-contrast automotive studio cyclorama HDRI with twin overhead diffuser
 * softbox arrays (up to ~11.5 EV), asymmetric warm key & cool rim softboxes, a razor
 * horizon strip for door/crease sculpture, and satin floor bounce.
 */
export function renderStudioCycloramaHdrImage(
  width = DEFAULT_HDRI_WIDTH,
  height = DEFAULT_HDRI_HEIGHT
): HdrFloatImage {
  const data = new Float32Array(width * height * 3);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < height; y++) {
    const vTop = (y + 0.5) / height;
    const theta = vTop * Math.PI;
    const dy = Math.cos(theta);
    const sinTheta = Math.sin(theta);

    // Deep obsidian studio cyclorama gradient (low base keeps clearcoat black levels rich)
    let baseR: number;
    let baseG: number;
    let baseB: number;
    if (dy >= 0) {
      const t = Math.pow(clamp01(dy), 0.75);
      baseR = 0.011 + 0.012 * t;
      baseG = 0.016 + 0.019 * t;
      baseB = 0.029 + 0.036 * t;
    } else {
      const f = clamp01(-dy);
      // Subtle satin turntable floor reflection tapering toward nadir
      const floorBounce = Math.exp(-f * 5.2) * 0.14;
      baseR = 0.005 + floorBounce * 0.65;
      baseG = 0.007 + floorBounce * 0.85;
      baseB = 0.013 + floorBounce * 1.2;
    }

    // Crisp horizontal studio rim light strip along lower wall / horizon
    const rimBandCore =
      smoothstep(-0.025, 0.018, dy) * (1 - smoothstep(0.055, 0.135, dy));
    const rimSubHalo =
      smoothstep(-0.08, 0.0, dy) * (1 - smoothstep(0.09, 0.22, dy));

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * twoPi;
      const dx = sinTheta * Math.cos(phi);
      const dz = sinTheta * Math.sin(phi);

      const idx = (y * width + x) * 3;
      data[idx] = baseR;
      data[idx + 1] = baseG;
      data[idx + 2] = baseB;

      // Overhead studio softbox bank #1 (primary longitudinal diffuser strip)
      const boxMainL = evalSoftbox(phi, dy, -Math.PI * 0.52, 1.08, 0.68, 0.91, 4.6, 0.2);
      const boxMainR = evalSoftbox(phi, dy, Math.PI * 0.48, 1.08, 0.68, 0.91, 4.6, 0.2);
      addWeightedRgb(data, idx, 6.2, 6.6, 7.3, Math.max(boxMainL, boxMainR));

      // Secondary lower flank softbox strips for upper shoulder & A-pillar sweeping lines
      const boxFlankA = evalSoftbox(phi, dy, -Math.PI * 0.5, 1.18, 0.36, 0.52, 4.8, 0.18);
      const boxFlankB = evalSoftbox(phi, dy, Math.PI * 0.5, 1.18, 0.36, 0.52, 4.8, 0.18);
      addWeightedRgb(data, idx, 4.0, 4.5, 5.4, Math.max(boxFlankA, boxFlankB));

      // Asymmetric warm 3/4 key spotlight softbox (sculpts hood crest & fender crown)
      const keyDot = Math.max(0, dx * 0.62 + dy * 0.66 + dz * 0.42);
      if (keyDot > 0.76) {
        const keyShape = Math.pow(smoothstep(0.76, 0.985, keyDot), 2.1);
        addWeightedRgb(data, idx, 11.4, 10.9, 10.1, keyShape);
      }

      // Cool slate-cyan studio rim kicker on opposite 3/4 rear flank
      const rimDot = Math.max(0, -dx * 0.68 + dy * 0.46 - dz * 0.57);
      if (rimDot > 0.78) {
        const rimShape = Math.pow(smoothstep(0.78, 0.985, rimDot), 2.0);
        addWeightedRgb(data, idx, 4.2, 6.2, 9.0, rimShape);
      }

      // Razor horizon reflection strip modulated gently across azimuth
      const azRipple = 0.86 + 0.14 * Math.cos(phi * 2 + 0.4);
      addWeightedRgb(data, idx, 3.4 * azRipple, 3.9 * azRipple, 4.8 * azRipple, rimBandCore);
      addWeightedRgb(data, idx, 0.62, 0.8, 1.12, rimSubHalo);
    }
  }

  return {width, height, data};
}

/**
 * Renders a tailored equirectangular HDRI matched to the selected ShowroomBackgroundSpec,
 * giving indoor garages crisp HDR light coves/neon tubes and outdoor scenes physical
 * HDR sun/moon discs, horizon bounce, and skyline glints.
 */
export function renderShowroomBackgroundHdrImage(
  spec: ShowroomBackgroundSpec,
  width = DEFAULT_HDRI_WIDTH,
  height = DEFAULT_HDRI_HEIGHT
): HdrFloatImage {
  const data = new Float32Array(width * height * 3);
  const twoPi = Math.PI * 2;

  const skyTop = hexToLinearRgb(spec.skyTopHex);
  const skyHor = hexToLinearRgb(spec.skyHorizonHex);
  const wallCol = hexToLinearRgb(spec.wallColorHex);
  const floorCol = hexToLinearRgb(spec.floorColorHex);
  const groundCol = hexToLinearRgb(spec.groundHex);
  const keyCol = hexToLinearRgb(spec.keyLightHex);
  const accentCol = hexToLinearRgb(spec.accentGlowHex);
  const secCol = hexToLinearRgb(spec.secondaryGlowHex);
  const rimLeftCol = hexToLinearRgb(spec.rimLeftHex);
  const rimRightCol = hexToLinearRgb(spec.rimRightHex);

  const isIndoor =
    spec.environmentKind === 'cyclorama' ||
    spec.environmentKind === 'architectural_bay' ||
    spec.environmentKind === 'racing_paddock' ||
    spec.environmentKind === 'industrial_loft';

  const [sxRaw, syRaw, szRaw] = spec.sunDirection;
  const sLen = Math.hypot(sxRaw, syRaw, szRaw) || 1;
  const sx = sxRaw / sLen;
  const sy = syRaw / sLen;
  const sz = szRaw / sLen;

  // Keep ambient sky/wall depth rich so HDR emitters carve sculptural contrast
  const skyContrast = isIndoor ? 0.62 : spec.nightFactor > 0.6 ? 0.55 : 0.78;
  const floorBounceStrength = spec.floorEnvIntensity >= 1.0 ? 0.52 : 0.26;
  const isNeon = spec.id === 'neon_garage';
  const isDarkGarage = spec.id === 'dark_garage';
  const isLuxury = spec.id === 'luxury_garage';
  const isSunset = spec.id === 'sunset_garage';
  const isCitySkyline = spec.outdoorScenery === 'city_skyline';

  for (let y = 0; y < height; y++) {
    const vTop = (y + 0.5) / height;
    const theta = vTop * Math.PI;
    const dy = Math.cos(theta);
    const sinTheta = Math.sin(theta);

    let bgR: number;
    let bgG: number;
    let bgB: number;

    if (dy >= 0.04) {
      const t = smoothstep(0.04, 0.96, dy);
      bgR = (skyHor[0] * (1 - t) + skyTop[0] * t) * skyContrast;
      bgG = (skyHor[1] * (1 - t) + skyTop[1] * t) * skyContrast;
      bgB = (skyHor[2] * (1 - t) + skyTop[2] * t) * skyContrast;
    } else if (dy >= -0.06) {
      const t = smoothstep(-0.06, 0.04, dy);
      bgR = (wallCol[0] * (1 - t) + skyHor[0] * t) * skyContrast;
      bgG = (wallCol[1] * (1 - t) + skyHor[1] * t) * skyContrast;
      bgB = (wallCol[2] * (1 - t) + skyHor[2] * t) * skyContrast;
    } else {
      const t = smoothstep(-0.06, -0.92, dy);
      bgR = (floorCol[0] * (1 - t) + groundCol[0] * t) * 0.72;
      bgG = (floorCol[1] * (1 - t) + groundCol[1] * t) * 0.72;
      bgB = (floorCol[2] * (1 - t) + groundCol[2] * t) * 0.72;
    }

    const horizonStrip =
      smoothstep(-0.045, 0.012, dy) * (1 - smoothstep(0.055, 0.145, dy));
    const floorReflectWave =
      dy < -0.05 && dy > -0.78 ? Math.exp((dy + 0.05) * 4.5) * floorBounceStrength : 0;

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * twoPi;
      const dx = sinTheta * Math.cos(phi);
      const dz = sinTheta * Math.sin(phi);

      const idx = (y * width + x) * 3;
      data[idx] = bgR;
      data[idx + 1] = bgG;
      data[idx + 2] = bgB;

      if (isIndoor) {
        const bandGain = isDarkGarage ? 6.4 : isLuxury ? 9.2 : 8.2;
        const bandR = isLuxury ? 1.0 : accentCol[0] * 0.45 + keyCol[0] * 0.55;
        const bandG = isLuxury ? 0.92 : accentCol[1] * 0.45 + keyCol[1] * 0.55;
        const bandB = isLuxury ? 0.78 : accentCol[2] * 0.45 + keyCol[2] * 0.55;

        const covA = evalSoftbox(phi, dy, -Math.PI * 0.5, 1.48, 0.63, 0.91, 4.4, 0.2);
        const covB = evalSoftbox(phi, dy, Math.PI * 0.5, 1.48, 0.63, 0.91, 4.4, 0.2);
        const covLowerA = evalSoftbox(phi, dy, -Math.PI * 0.5, 1.38, 0.36, 0.54, 4.6, 0.2);
        const covLowerB = evalSoftbox(phi, dy, Math.PI * 0.5, 1.38, 0.36, 0.54, 4.6, 0.2);

        addWeightedRgb(data, idx, bandR * bandGain, bandG * bandGain, bandB * bandGain, Math.max(covA, covB));
        addWeightedRgb(
          data,
          idx,
          keyCol[0] * bandGain * 0.62,
          keyCol[1] * bandGain * 0.62,
          keyCol[2] * bandGain * 0.62,
          Math.max(covLowerA, covLowerB)
        );

        if (isNeon) {
          // Intense dual cyan + magenta HDR neon light bars sculpting body flanks
          const leftNeon = evalSoftbox(phi, dy, -Math.PI * 0.56, 0.72, 0.08, 0.42, 3.8, 0.28);
          const rightNeon = evalSoftbox(phi, dy, Math.PI * 0.44, 0.72, 0.08, 0.42, 3.8, 0.28);
          addWeightedRgb(data, idx, accentCol[0] * 8.6, accentCol[1] * 8.6, accentCol[2] * 8.6, leftNeon);
          addWeightedRgb(data, idx, secCol[0] * 8.4, secCol[1] * 8.4, secCol[2] * 8.4, rightNeon);
        }
      } else {
        // True spherical sun / moon disc + corona along spec.sunDirection
        const sunDot = Math.max(-1, Math.min(1, dx * sx + dy * sy + dz * sz));
        if (sunDot > 0.45) {
          const isNight = spec.nightFactor > 0.6;
          const corona = Math.pow(smoothstep(0.45, 0.996, sunDot), isSunset ? 3.5 : 5.0);
          const disc = smoothstep(0.991, 0.9985, sunDot);
          const haloGain = isNight ? 1.4 : isSunset ? 4.8 : 3.2;
          const discGain = isNight ? 4.2 : isSunset ? 17.5 : 14.5;
          addWeightedRgb(
            data,
            idx,
            accentCol[0] * haloGain + keyCol[0] * discGain * disc,
            accentCol[1] * haloGain + keyCol[1] * discGain * disc,
            accentCol[2] * haloGain + keyCol[2] * discGain * disc,
            corona
          );
        }

        // Open-air architectural canopy overhead soft strip
        const canopyL = evalSoftbox(phi, dy, -Math.PI * 0.5, 1.12, 0.66, 0.9, 3.8, 0.24);
        const canopyR = evalSoftbox(phi, dy, Math.PI * 0.5, 1.12, 0.66, 0.9, 3.8, 0.24);
        const canopyGain = spec.isBrightExterior ? 2.8 : 3.8;
        addWeightedRgb(
          data,
          idx,
          keyCol[0] * canopyGain,
          keyCol[1] * canopyGain,
          keyCol[2] * canopyGain,
          Math.max(canopyL, canopyR)
        );
      }

      // Asymmetric horizon rim band blending left/right showroom accent lights
      if (horizonStrip > 0) {
        const lrMix = 0.5 + 0.5 * Math.sin(phi);
        const rMix = rimLeftCol[0] * (1 - lrMix) + rimRightCol[0] * lrMix;
        const gMix = rimLeftCol[1] * (1 - lrMix) + rimRightCol[1] * lrMix;
        const bMix = rimLeftCol[2] * (1 - lrMix) + rimRightCol[2] * lrMix;
        const rimGain = isDarkGarage ? 2.6 : 3.4;
        addWeightedRgb(data, idx, rMix * rimGain, gMix * rimGain, bMix * rimGain, horizonStrip);
      }

      // Glowing night city skyline window glints around horizon
      if (isCitySkyline && dy > -0.01 && dy < 0.29) {
        const towerIndex = Math.floor(u * 42);
        const towerPhase = (u * 42) - towerIndex;
        const towerHeight = 0.08 + ((towerIndex * 19) % 21) * 0.0095;
        if (towerPhase > 0.14 && towerPhase < 0.86 && dy < towerHeight) {
          // Silhouette blocks lower horizon glare and punches crisp emissive window lights
          data[idx] *= 0.22;
          data[idx + 1] *= 0.22;
          data[idx + 2] *= 0.26;
          const winX = Math.floor(towerPhase * 5);
          const winY = Math.floor((dy / towerHeight) * 9);
          const winSeed = (towerIndex * 31 + winX * 17 + winY * 13) % 7;
          if (winSeed <= 2) {
            const warmWin = towerIndex % 3 === 0;
            addWeightedRgb(
              data,
              idx,
              warmWin ? 4.4 : 1.7,
              warmWin ? 3.5 : 3.2,
              warmWin ? 1.1 : 5.2,
              1.0
            );
          }
        }
      }

      // Glossy marble / wet resin ground specular bounce
      if (floorReflectWave > 0) {
        addWeightedRgb(
          data,
          idx,
          accentCol[0] * 1.15,
          accentCol[1] * 1.15,
          accentCol[2] * 1.15,
          floorReflectWave
        );
      }
    }
  }

  return {width, height, data};
}

/**
 * Renders a physically balanced outdoor sky/road HDRI synced to the active weather &
 * time-of-day atmosphere colors so car paint, windshield glass, and interior trim catch
 * bright solar specular streaks, sky cloud lobes, and crisp horizon definition.
 */
export function renderOutdoorSkyHdrImage(
  zenithHex: number,
  horizonHex: number,
  groundHex: number,
  sunHex: number,
  nightFactor: number,
  width = DEFAULT_HDRI_WIDTH,
  height = DEFAULT_HDRI_HEIGHT
): HdrFloatImage {
  const data = new Float32Array(width * height * 3);
  const twoPi = Math.PI * 2;

  const zenith = hexToLinearRgb(zenithHex);
  const horizon = hexToLinearRgb(horizonHex);
  const ground = hexToLinearRgb(groundHex);
  const sun = hexToLinearRgb(sunHex);

  const clampedNight = clamp01(nightFactor);
  const isNight = clampedNight > 0.6;

  // Primary solar direction in forward-3/4 sky quadrant for crisp hood/windshield/fender highlights
  const sx = 0.56;
  const sy = isNight ? 0.34 : 0.44;
  const sz = -0.7;
  const sLen = Math.hypot(sx, sy, sz);
  const sunDirX = sx / sLen;
  const sunDirY = sy / sLen;
  const sunDirZ = sz / sLen;

  // Keep sky dome linear base slightly tighter so 14 EV sun & 2.8 EV clouds carve realistic HDR contrast
  const skyLumScale = isNight ? 0.72 : 0.84;

  for (let y = 0; y < height; y++) {
    const vTop = (y + 0.5) / height;
    const theta = vTop * Math.PI;
    const dy = Math.cos(theta);
    const sinTheta = Math.sin(theta);

    let bgR: number;
    let bgG: number;
    let bgB: number;

    if (dy >= 0.02) {
      const t = Math.pow(smoothstep(0.02, 0.96, dy), 0.68);
      bgR = (horizon[0] * (1 - t) + zenith[0] * t) * skyLumScale;
      bgG = (horizon[1] * (1 - t) + zenith[1] * t) * skyLumScale;
      bgB = (horizon[2] * (1 - t) + zenith[2] * t) * skyLumScale;
    } else if (dy >= -0.05) {
      const t = smoothstep(-0.05, 0.02, dy);
      const midR = ground[0] * 0.66 + horizon[0] * 0.34;
      const midG = ground[1] * 0.66 + horizon[1] * 0.34;
      const midB = ground[2] * 0.66 + horizon[2] * 0.34;
      bgR = (midR * (1 - t) + horizon[0] * t) * skyLumScale;
      bgG = (midG * (1 - t) + horizon[1] * t) * skyLumScale;
      bgB = (midB * (1 - t) + horizon[2] * t) * skyLumScale;
    } else {
      const t = smoothstep(-0.05, -0.88, dy);
      const bounceR = ground[0] * 0.86 + horizon[0] * 0.14;
      const bounceG = ground[1] * 0.86 + horizon[1] * 0.14;
      const bounceB = ground[2] * 0.86 + horizon[2] * 0.14;
      bgR = (bounceR * (1 - t) + ground[0] * 0.62 * t) * 0.82;
      bgG = (bounceG * (1 - t) + ground[1] * 0.62 * t) * 0.82;
      bgB = (bounceB * (1 - t) + ground[2] * 0.62 * t) * 0.82;
    }

    // Horizon specular strip so car flanks & chrome badges clearly read the road horizon
    const horizonRim =
      smoothstep(-0.03, 0.015, dy) * (1 - smoothstep(0.04, 0.14, dy));
    // Upper sky cloud-bounce arch
    const cloudArch =
      smoothstep(0.28, 0.56, dy) * (1 - smoothstep(0.74, 0.96, dy));

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * twoPi;
      const dx = sinTheta * Math.cos(phi);
      const dz = sinTheta * Math.sin(phi);

      const idx = (y * width + x) * 3;
      data[idx] = bgR;
      data[idx + 1] = bgG;
      data[idx + 2] = bgB;

      // Horizon automotive reflection band
      if (horizonRim > 0) {
        const bandGain = isNight ? 0.58 : 2.15;
        addWeightedRgb(
          data,
          idx,
          (horizon[0] * 0.55 + 0.45) * bandGain,
          (horizon[1] * 0.55 + 0.45) * bandGain,
          (horizon[2] * 0.55 + 0.48) * bandGain,
          horizonRim
        );
      }

      // Soft multi-lobe volumetric cloud reflection streaks across upper hemisphere
      if (cloudArch > 0) {
        const cloudWave =
          0.5 +
          0.28 * Math.cos(phi * 2.0 + 0.7) +
          0.22 * Math.sin(phi * 5.0 - dy * 4.2);
        const cloudMask = smoothstep(0.32, 0.88, cloudWave) * cloudArch;
        const cloudGain = isNight ? 0.32 : 2.25;
        addWeightedRgb(
          data,
          idx,
          (0.92 * (1 - clampedNight) + 0.35 * clampedNight) * cloudGain,
          (0.96 * (1 - clampedNight) + 0.52 * clampedNight) * cloudGain,
          (1.0 * (1 - clampedNight) + 0.88 * clampedNight) * cloudGain,
          cloudMask
        );
      }

      // Opposite flank secondary urban / sky reflection lobe
      const flankDot = Math.max(0, -dx * 0.68 + dy * 0.52 - dz * 0.51);
      if (flankDot > 0.65) {
        const lobe = Math.pow(smoothstep(0.65, 0.985, flankDot), 2.2);
        if (isNight) {
          addWeightedRgb(data, idx, 0.42, 0.92, 1.85, lobe);
        } else {
          addWeightedRgb(data, idx, 1.65, 1.85, 2.1, lobe);
        }
      }

      // True spherical HDR solar disc & Mie scattering corona
      const sunDot = Math.max(-1, Math.min(1, dx * sunDirX + dy * sunDirY + dz * sunDirZ));
      if (sunDot > 0.55) {
        const corona = Math.pow(smoothstep(0.55, 0.996, sunDot), isNight ? 4.0 : 5.2);
        const disc = smoothstep(0.992, 0.9985, sunDot);
        const coronaGain = isNight ? 1.05 : 3.2;
        const discGain = isNight ? 3.2 : 14.8;
        addWeightedRgb(
          data,
          idx,
          sun[0] * (coronaGain * corona + discGain * disc),
          sun[1] * (coronaGain * corona + discGain * disc),
          sun[2] * (coronaGain * corona + discGain * disc),
          1.0
        );
      }
    }
  }

  return {width, height, data};
}

/**
 * Encodes an HdrFloatImage (linear RGB float32 stored top-to-bottom) into a genuine
 * Radiance `.hdr` (RGBE `32-bit_rle_rgbe`) binary buffer compatible with Three.js HDRLoader
 * and standard DCC tools.
 */
export function encodeRadianceHdrBuffer(image: HdrFloatImage): ArrayBuffer {
  const {width, height, data} = image;
  const header = `#?RADIANCE\n# ClutchCraft XR Procedural HDRI\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`;
  const encoder = new TextEncoder();
  const headerBytes = encoder.encode(header);

  // Convert float RGB pixel -> 4-byte Ward RGBE tuple
  const rgbeLine = new Uint8Array(width * 4);
  const chunks: Uint8Array[] = [headerBytes];
  const useRle = width >= 8 && width <= 0x7fff;

  const writeRgbePixel = (r: number, g: number, b: number, out: Uint8Array, offset: number) => {
    const cr = Number.isFinite(r) && r > 0 ? r : 0;
    const cg = Number.isFinite(g) && g > 0 ? g : 0;
    const cb = Number.isFinite(b) && b > 0 ? b : 0;
    const maxVal = Math.max(cr, cg, cb);
    if (maxVal < 1e-32) {
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      out[offset + 3] = 0;
      return;
    }
    // Find base-2 exponent so mantissa * 256 / 255 fits into [0.5, 1)
    const exp = Math.floor(Math.log2(maxVal)) + 1;
    const scale = Math.pow(2, -exp) * 255.9999;
    let mr = Math.min(255, Math.floor(cr * scale));
    let mg = Math.min(255, Math.floor(cg * scale));
    let mb = Math.min(255, Math.floor(cb * scale));
    // Reconstruct exponent byte biased by +128
    const eByte = Math.max(1, Math.min(255, exp + 128));
    if (mr === 0 && mg === 0 && mb === 0) {
      mr = 1;
    }
    out[offset] = mr;
    out[offset + 1] = mg;
    out[offset + 2] = mb;
    out[offset + 3] = eByte;
  };

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 3;
    if (!useRle) {
      const flat = new Uint8Array(width * 4);
      for (let x = 0; x < width; x++) {
        const p = rowOffset + x * 3;
        writeRgbePixel(data[p], data[p + 1], data[p + 2], flat, x * 4);
      }
      chunks.push(flat);
      continue;
    }

    // Separate R, G, B, E planes for RLE scanline encoding
    for (let x = 0; x < width; x++) {
      const p = rowOffset + x * 3;
      const tmp = new Uint8Array(4);
      writeRgbePixel(data[p], data[p + 1], data[p + 2], tmp, 0);
      rgbeLine[x] = tmp[0];
      rgbeLine[width + x] = tmp[1];
      rgbeLine[width * 2 + x] = tmp[2];
      rgbeLine[width * 3 + x] = tmp[3];
    }

    const rleOut: number[] = [2, 2, (width >> 8) & 0xff, width & 0xff];
    for (let ch = 0; ch < 4; ch++) {
      const base = ch * width;
      let cur = 0;
      while (cur < width) {
        let runEnd = cur + 1;
        while (
          runEnd < width &&
          runEnd - cur < 127 &&
          rgbeLine[base + runEnd] === rgbeLine[base + cur]
        ) {
          runEnd++;
        }
        const runLen = runEnd - cur;
        if (runLen >= 4) {
          rleOut.push(128 + runLen, rgbeLine[base + cur]);
          cur = runEnd;
        } else {
          let litEnd = cur + 1;
          while (litEnd < width && litEnd - cur < 127) {
            if (
              litEnd + 3 < width &&
              rgbeLine[base + litEnd] === rgbeLine[base + litEnd + 1] &&
              rgbeLine[base + litEnd] === rgbeLine[base + litEnd + 2] &&
              rgbeLine[base + litEnd] === rgbeLine[base + litEnd + 3]
            ) {
              break;
            }
            litEnd++;
          }
          const litLen = litEnd - cur;
          rleOut.push(litLen);
          for (let k = 0; k < litLen; k++) {
            rleOut.push(rgbeLine[base + cur + k]);
          }
          cur = litEnd;
        }
      }
    }
    chunks.push(new Uint8Array(rleOut));
  }

  let totalBytes = 0;
  for (const c of chunks) totalBytes += c.byteLength;
  const result = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const c of chunks) {
    result.set(c, cursor);
    cursor += c.byteLength;
  }
  return result.buffer;
}

/**
 * Parses a Radiance `.hdr` binary ArrayBuffer using Three.js HDRLoader (formerly RGBELoader)
 * into a LinearSRGBColorSpace equirectangular DataTexture ready for PMREMGenerator.
 */
export function parseRadianceHdrBuffer(
  buffer: ArrayBuffer,
  dataType: THREE.TextureDataType = THREE.HalfFloatType
): THREE.DataTexture {
  const loader = new HDRLoader();
  loader.setDataType(dataType === THREE.FloatType ? THREE.FloatType : THREE.HalfFloatType);
  const texData = loader.parse(buffer) as {
    width: number;
    height: number;
    data: Float32Array | Uint16Array;
    type: THREE.TextureDataType;
    flipY: boolean;
  };
  const tex = new THREE.DataTexture(
    texData.data,
    texData.width,
    texData.height,
    THREE.RGBAFormat,
    texData.type
  );
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = texData.flipY;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a top-down HdrFloatImage directly into a WebGL2-native HalfFloatType
 * equirectangular DataTexture (flipped to bottom-up rows with flipY = false so every
 * mobile/desktop GPU samples zenith at v = 1.0 without UNPACK_FLIP_Y_WEBGL overhead).
 */
export function createEquirectangularHdrDataTexture(
  image: HdrFloatImage,
  preferFloat = false
): THREE.DataTexture {
  const {width, height, data} = image;
  const pixelCount = width * height;

  if (preferFloat) {
    const rgba = new Float32Array(pixelCount * 4);
    for (let y = 0; y < height; y++) {
      const srcRow = (height - 1 - y) * width;
      const dstRow = y * width;
      for (let x = 0; x < width; x++) {
        const s = (srcRow + x) * 3;
        const d = (dstRow + x) * 4;
        rgba[d] = data[s];
        rgba[d + 1] = data[s + 1];
        rgba[d + 2] = data[s + 2];
        rgba[d + 3] = 1.0;
      }
    }
    const tex = new THREE.DataTexture(
      rgba,
      width,
      height,
      THREE.RGBAFormat,
      THREE.FloatType
    );
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }

  const halfRgba = new Uint16Array(pixelCount * 4);
  const halfOne = THREE.DataUtils.toHalfFloat(1.0);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width;
    const dstRow = y * width;
    for (let x = 0; x < width; x++) {
      const s = (srcRow + x) * 3;
      const d = (dstRow + x) * 4;
      halfRgba[d] = THREE.DataUtils.toHalfFloat(Math.min(HALF_FLOAT_MAX, Math.max(0, data[s])));
      halfRgba[d + 1] = THREE.DataUtils.toHalfFloat(Math.min(HALF_FLOAT_MAX, Math.max(0, data[s + 1])));
      halfRgba[d + 2] = THREE.DataUtils.toHalfFloat(Math.min(HALF_FLOAT_MAX, Math.max(0, data[s + 2])));
      halfRgba[d + 3] = halfOne;
    }
  }

  const tex = new THREE.DataTexture(
    halfRgba,
    width,
    height,
    THREE.RGBAFormat,
    THREE.HalfFloatType
  );
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Pre-filters an equirectangular HDR image into a PMREM WebGLRenderTarget, disposing
 * intermediate generator and equirectangular DataTexture resources immediately.
 */
export function prefilterEquirectangularHdrTarget(
  renderer: THREE.WebGLRenderer,
  image: HdrFloatImage
): THREE.WebGLRenderTarget | null {
  let equirect: THREE.DataTexture | null = null;
  let pmrem: THREE.PMREMGenerator | null = null;
  try {
    equirect = createEquirectangularHdrDataTexture(image, false);
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    return pmrem.fromEquirectangular(equirect);
  } catch {
    return null;
  } finally {
    equirect?.dispose();
    pmrem?.dispose();
  }
}

/**
 * Pre-filters an equirectangular HDR texture via PMREMGenerator and assigns it onto
 * `scene.environment`, disposing the intermediate equirectangular texture and generator.
 */
export function prefilterEquirectangularHdrToScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  image: HdrFloatImage
): THREE.Texture | null {
  const envTarget = prefilterEquirectangularHdrTarget(renderer, image);
  if (!envTarget) return null;
  scene.environment = envTarget.texture;
  return envTarget.texture;
}

/**
 * Loads an external or bundled Radiance `.hdr` file asynchronously via Three.js HDRLoader,
 * pre-filters it with PMREMGenerator, and assigns it onto `scene.environment`.
 */
export async function loadHdrEnvironmentFromUrl(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  url: string
): Promise<THREE.Texture | null> {
  let equirect: THREE.DataTexture | null = null;
  let pmrem: THREE.PMREMGenerator | null = null;
  try {
    const loader = new HDRLoader();
    loader.setDataType(THREE.HalfFloatType);
    equirect = await loader.loadAsync(url);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.colorSpace = THREE.LinearSRGBColorSpace;

    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromEquirectangular(equirect).texture;
    scene.environment = envTex;
    return envTex;
  } catch {
    return null;
  } finally {
    equirect?.dispose();
    pmrem?.dispose();
  }
}
