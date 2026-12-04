import * as THREE from 'three';
import {
  type ShifterLayoutSpec,
  getShifterLayoutByFamily,
} from '../sim/shifterLayouts';
import {
  SHIFTER_PLATE_DEPTH_M,
  SHIFTER_PLATE_WIDTH_M,
  SHIFTER_ROW_BOT,
  SHIFTER_ROW_TOP,
} from './cockpitSpecs';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {
  ShowroomBackgroundSpec,
  ShowroomFloorKind,
} from '../sim/carCustomization';
import {
  encodeRadianceHdrBuffer,
  loadHdrEnvironmentFromUrl,
  parseRadianceHdrBuffer,
  prefilterEquirectangularHdrToScene,
  renderOutdoorSkyHdrImage,
  renderShowroomBackgroundHdrImage,
  renderStudioCycloramaHdrImage,
} from './hdriEnvironment';

export {
  encodeRadianceHdrBuffer,
  loadHdrEnvironmentFromUrl,
  parseRadianceHdrBuffer,
};

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
  } catch {
    return false;
  }
}

export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture | null {
  try {
    const hdrEnv = prefilterEquirectangularHdrToScene(
      renderer,
      scene,
      renderStudioCycloramaHdrImage()
    );
    if (hdrEnv) return hdrEnv;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();
    return envTex;
  } catch {
    return null;
  }
}

/**
 * Generates an outdoor equirectangular HDRI PMREM environment texture matched to the
 * active realistic background sky, high-EV solar highlight, and ground bounce.
 */
export function createSkyEnvironmentMap(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  zenithHex: number,
  horizonHex: number,
  groundHex: number,
  sunHex: number,
  nightFactor: number
): THREE.Texture | null {
  try {
    const hdrEnv = prefilterEquirectangularHdrToScene(
      renderer,
      scene,
      renderOutdoorSkyHdrImage(
        zenithHex,
        horizonHex,
        groundHex,
        sunHex,
        nightFactor
      )
    );
    if (hdrEnv) return hdrEnv;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const zenith = new THREE.Color(zenithHex);
    const horizon = new THREE.Color(horizonHex);
    const ground = new THREE.Color(groundHex);
    const sun = new THREE.Color(sunHex);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, `#${zenith.getHexString()}`);
    skyGrad.addColorStop(0.45, `#${horizon.getHexString()}`);
    skyGrad.addColorStop(0.502, `#${ground.clone().lerp(horizon, 0.34).getHexString()}`);
    skyGrad.addColorStop(0.54, `#${ground.clone().lerp(horizon, 0.14).getHexString()}`);
    skyGrad.addColorStop(1.0, `#${ground.getHexString()}`);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Crisp automotive horizon reflection strip to sculpt side doors, fenders & body creases
    const horizonBand = ctx.createLinearGradient(0, 108, 0, 140);
    horizonBand.addColorStop(0, 'rgba(255,255,255,0)');
    horizonBand.addColorStop(0.36, `rgba(255,255,255,${nightFactor > 0.6 ? 0.24 : 0.54})`);
    horizonBand.addColorStop(0.52, `rgba(220,235,252,${nightFactor > 0.6 ? 0.16 : 0.36})`);
    horizonBand.addColorStop(0.76, `rgba(120,145,178,${nightFactor > 0.6 ? 0.08 : 0.14})`);
    horizonBand.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = horizonBand;
    ctx.fillRect(0, 108, 512, 32);

    // Dual crisp overhead cloud/sky softbox strips for vivid hood, roof & windshield clearcoat sweeps
    const overheadStrip = ctx.createLinearGradient(64, 14, 448, 56);
    overheadStrip.addColorStop(0, 'rgba(255,255,255,0)');
    overheadStrip.addColorStop(0.28, `rgba(255,255,255,${nightFactor > 0.6 ? 0.28 : 0.68})`);
    overheadStrip.addColorStop(0.52, `rgba(244,249,255,${nightFactor > 0.6 ? 0.18 : 0.42})`);
    overheadStrip.addColorStop(0.76, `rgba(240,248,255,${nightFactor > 0.6 ? 0.30 : 0.70})`);
    overheadStrip.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = overheadStrip;
    ctx.fillRect(64, 14, 384, 30);

    // Subtle secondary skylight bank for balanced two-tone fender reflections
    const skyFillStrip = ctx.createLinearGradient(0, 56, 0, 82);
    skyFillStrip.addColorStop(0, 'rgba(255,255,255,0)');
    skyFillStrip.addColorStop(0.5, `rgba(232,243,255,${nightFactor > 0.6 ? 0.16 : 0.36})`);
    skyFillStrip.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = skyFillStrip;
    ctx.fillRect(36, 56, 440, 26);

    // Secondary cloud/city-neon reflection lobe on opposite flank
    const flankLobe = ctx.createRadialGradient(132, 84, 6, 132, 84, 82);
    flankLobe.addColorStop(0, nightFactor > 0.6 ? 'rgba(96,165,250,0.42)' : 'rgba(245,249,255,0.62)');
    flankLobe.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = flankLobe;
    ctx.fillRect(42, 6, 180, 160);

    // Solar / urban specular highlight for crisp metallic clearcoat reflections
    const sunGlow = ctx.createRadialGradient(296, 86, 4, 296, 86, 94);
    const alpha = nightFactor > 0.6 ? 0.48 : 0.94;
    sunGlow.addColorStop(0, `rgba(${Math.round(sun.r * 255)},${Math.round(sun.g * 255)},${Math.round(sun.b * 255)},${alpha})`);
    sunGlow.addColorStop(0.38, `rgba(${Math.round(sun.r * 255)},${Math.round(sun.g * 255)},${Math.round(sun.b * 255)},${alpha * 0.42})`);
    sunGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(175, 0, 250, 185);

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.colorSpace = THREE.SRGBColorSpace;
    equirect.mapping = THREE.EquirectangularReflectionMapping;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromEquirectangular(equirect).texture;
    scene.environment = envTex;
    equirect.dispose();
    pmrem.dispose();
    return envTex;
  } catch {
    return null;
  }
}

/**
 * Ensures consistent WebGL mipmaps, trilinear minification, linear magnification,
 * and clamped anisotropic filtering on procedural world textures.
 */
export function configureWorldTexture<T extends THREE.Texture>(
  tex: T,
  opts: {
    isColor?: boolean;
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
    repeatX?: number;
    repeatY?: number;
    maxAnisotropy?: number;
    anisotropyLimit?: number;
  } = {}
): T {
  if (opts.isColor !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (opts.wrapS !== undefined) tex.wrapS = opts.wrapS;
  if (opts.wrapT !== undefined) tex.wrapT = opts.wrapT;
  if (opts.repeatX !== undefined && opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX, opts.repeatY);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (opts.maxAnisotropy !== undefined) {
    const cap = opts.anisotropyLimit ?? 8;
    tex.anisotropy = Math.max(1, Math.min(cap, opts.maxAnisotropy));
  }
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: {value: new THREE.Color(0x2563a8)},
      uHorizonColor: {value: new THREE.Color(0xbfe0f7)},
      uGroundColor: {value: new THREE.Color(0x455f43)},
      uSunColor: {value: new THREE.Color(0xfff4dc)},
      uCloudColor: {value: new THREE.Color(0xf8fbff)},
      uFogColor: {value: new THREE.Color(0xc5e0f5)},
      uSunDir: {value: new THREE.Vector3(0.42, 0.56, -0.71).normalize()},
      uSunIntensity: {value: 2.6},
      uCloudDensity: {value: 0.42},
      uNightFactor: {value: 0.0},
      uFogBlend: {value: 0.08},
      uTime: {value: 0.0},
      uCloudOctaves: {value: 4.0},
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uCloudDensity;
      uniform float uNightFactor;
      uniform float uFogBlend;
      uniform float uTime;
      uniform float uCloudOctaves;

      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm2(vec2 p) {
        float v = 0.5 * valueNoise(p);
        p = p * 2.03 + vec2(13.1, 7.7);
        v += 0.25 * valueNoise(p);
        return v;
      }

      float fbm(vec2 p) {
        float v = 0.5 * valueNoise(p);
        p = p * 2.03 + vec2(13.1, 7.7);
        v += 0.25 * valueNoise(p);
        if (uCloudOctaves > 2.5) {
          p = p * 2.03 + vec2(5.4, 19.2);
          v += 0.125 * valueNoise(p);
          if (uCloudOctaves > 3.5) {
            p = p * 2.04 + vec2(21.7, 3.9);
            v += 0.0625 * valueNoise(p);
          }
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        vec3 sunDirN = normalize(uSunDir);
        float elev = dir.y;

        // Rayleigh sky dome + rich Mie atmospheric horizon scatter near sun azimuth
        float skyT = pow(clamp(elev, 0.0, 1.0), 0.48);
        vec3 sky = mix(uHorizonColor, uZenithColor, skyT);
        if (elev < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-elev * 4.4, 0.0, 1.0));
        }

        float sunCos = max(0.0, dot(dir, sunDirN));
        float lowSunWeight = clamp(1.0 - max(0.0, sunDirN.y) * 3.1, 0.0, 1.0) * (1.0 - uNightFactor * 0.85);
        float horizonMie = exp(-abs(elev) * 8.2) * pow(sunCos, 2.6) * (1.0 - uNightFactor * 0.72);
        float duskGlow = exp(-abs(elev) * 6.5) * pow(sunCos, 1.65) * lowSunWeight;
        vec3 horizonTint = mix(uHorizonColor, uSunColor, 0.62 + lowSunWeight * 0.24);
        sky = mix(sky, horizonTint, clamp(horizonMie * 0.52 + duskGlow * 0.34, 0.0, 0.72));

        // Mie solar corona & crisp solar / lunar disc
        float sunPow10 = sunCos * sunCos;
        sunPow10 = sunPow10 * sunPow10 * sunCos; // ^5
        sunPow10 = sunPow10 * sunPow10; // ^10
        float sunPow64 = sunCos * sunCos;
        sunPow64 *= sunPow64; // ^4
        sunPow64 *= sunPow64; // ^8
        sunPow64 *= sunPow64; // ^16
        sunPow64 *= sunPow64; // ^32
        sunPow64 *= sunPow64; // ^64
        float halo = sunPow10 * (0.34 + lowSunWeight * 0.18) + sunPow64 * 0.62;
        float sunPow256 = sunPow64 * sunPow64;
        sunPow256 *= sunPow256; // ^256
        float sunGlare = sunPow256 * (0.95 + lowSunWeight * 0.55) * (1.0 - uNightFactor * 0.92);
        float disc = smoothstep(0.9985, 0.99945, sunCos);
        float celestialMask = smoothstep(-0.04, 0.06, elev);
        float sunVis = (1.0 - uFogBlend * 0.82) * celestialMask;
        float sunScale = clamp(uSunIntensity * 0.46, 0.25, 1.55);
        vec3 celestialCol = mix(uSunColor, vec3(0.84, 0.90, 1.0), uNightFactor * 0.55);
        float lunarHaloScale = mix(1.0, 0.52, uNightFactor);
        float discRadiance = 2.65 * sunScale * mix(1.0, 0.38, uNightFactor);
        sky += celestialCol * ((halo + sunGlare) * sunScale * lunarHaloScale + disc * discRadiance) * sunVis;

        // Crisp anti-aliased multi-magnitude starfield + faint zenith galactic mist at night
        if (uNightFactor > 0.14 && elev > 0.04) {
          vec2 starCoord = (dir.xz / max(0.18, elev + 0.15)) * 170.0;
          vec2 starCell = floor(starCoord);
          vec2 starF = fract(starCoord) - 0.5;
          float starRand = hash21(starCell);
          float distFromCenter = length(starF);
          float starRadius = smoothstep(0.42, 0.06, distFromCenter);
          float twinkle = 0.85 + 0.15 * sin(uTime * 1.4 + starRand * 37.0);
          float starBright = smoothstep(0.984, 0.999, starRand) * starRadius * smoothstep(0.04, 0.26, elev) * twinkle;
          float tintHash = hash21(starCell + 17.3);
          vec3 starHue = mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 0.94, 0.84), tintHash);
          sky += starHue * starBright * uNightFactor * 1.2 * (1.0 - uFogBlend * 0.9);
        }

        // Two-layer volumetric-style drifting clouds (cumulus deck + optional high cirrus wisps)
        if (elev > 0.014 && uCloudDensity > 0.02) {
          float perspScale = 1.0 / (elev + 0.17);
          vec2 baseUv = dir.xz * perspScale * 1.05 + vec2(uTime * 0.011, uTime * 0.0038);

          // High wispy cirrus layer on medium/high tiers (lean 2-octave noise)
          if (uCloudOctaves > 2.5 && uFogBlend < 0.55) {
            vec2 cirrusUv = baseUv * vec2(0.55, 1.85) + vec2(uTime * 0.004, 9.2);
            float cn = fbm2(cirrusUv);
            float cirrusMask = smoothstep(0.55, 0.82, cn) * smoothstep(0.06, 0.24, elev);
            if (cirrusMask > 0.005) {
              vec3 cirrusCol = mix(uCloudColor, uSunColor, pow(sunCos, 3.5) * (0.35 + lowSunWeight * 0.35) + 0.1);
              sky = mix(sky, cirrusCol, cirrusMask * 0.25 * clamp(uCloudDensity * 1.2, 0.0, 1.0) * (1.0 - uFogBlend));
            }
          }

          // Primary sunlit cumulus cloud deck with soft storm-shaded bases & golden silver lining
          vec2 warp = vec2(valueNoise(baseUv * 0.72), valueNoise(baseUv * 0.72 + vec2(4.3, 8.1)));
          vec2 cloudUv = baseUv + warp * 0.32;
          float n = fbm(cloudUv);
          float threshold = mix(0.67, 0.31, clamp(uCloudDensity, 0.0, 1.0));
          float cloudDensity = smoothstep(threshold, threshold + 0.24, n);
          float horizonFade = smoothstep(0.014, 0.16, elev);
          float cloudAlpha = cloudDensity * horizonFade * clamp(uCloudDensity * 1.12, 0.0, 0.92);

          if (cloudAlpha > 0.004) {
            // Skip shading evaluation on clear sky pixels; use lean 2-octave sample for soft self-shadowing
            float lightSample = fbm2(cloudUv + sunDirN.xz * 0.08);
            float litCrest = clamp(0.65 + (n - lightSample) * 1.8, 0.16, 1.0);
            float silverLining = pow(sunCos, 6.0) * (1.0 - cloudDensity * 0.65) * 0.54 * (1.0 - uNightFactor);
            float stormShade = clamp(uFogBlend * 0.45, 0.0, 0.28);
            vec3 cloudShadowCol = mix(uHorizonColor * (0.62 - stormShade), uCloudColor * (0.70 - stormShade * 0.5), 0.52);
            vec3 cloudLitCol = mix(uCloudColor * 1.05, uSunColor, lowSunWeight * 0.38) + uSunColor * silverLining;
            vec3 cloudFinal = mix(cloudShadowCol, cloudLitCol, litCrest);

            sky = mix(sky, cloudFinal, cloudAlpha * (1.0 - uFogBlend * 0.42));
          }
        }

        // Horizon atmospheric mist blend so ground/mountains dissolve cleanly into sky
        float horizonBand = exp(-abs(elev) * mix(15.5, 4.4, uFogBlend));
        sky = mix(sky, uFogColor, clamp(horizonBand * (0.28 + uFogBlend * 0.72), 0.0, 0.98));

        // Subtle triangular screen-space dithering prevents 8-bit sky banding on phones & tablets
        float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 13.7) - 0.5) / 255.0;
        sky += dither;

        gl_FragColor = vec4(max(vec3(0.0), sky), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

export function createRoadTexture(
  lanes: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(lanes === 2 ? 2048 : 3072);

  // Base dark asphalt with subtle center crown shading
  ctx.fillStyle = '#242830';
  ctx.fillRect(0, 0, 512, 512);
  const roadCrown = ctx.createLinearGradient(0, 0, 512, 0);
  roadCrown.addColorStop(0, 'rgba(12, 15, 20, 0.26)');
  roadCrown.addColorStop(0.18, 'rgba(255, 255, 255, 0.02)');
  roadCrown.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  roadCrown.addColorStop(0.82, 'rgba(255, 255, 255, 0.02)');
  roadCrown.addColorStop(1, 'rgba(12, 15, 20, 0.26)');
  ctx.fillStyle = roadCrown;
  ctx.fillRect(0, 0, 512, 512);

  // Dual-layer mineral aggregate noise (dark basalt + fine quartz micro-specks)
  for (let i = 0; i < 9200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const isQuartz = rand() > 0.88;
    const v = isQuartz ? 62 + Math.floor(rand() * 24) : 24 + Math.floor(rand() * 28);
    const sz = rand() > 0.72 ? 2 : 1.4;
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle longitudinal bitumen tar seam down lane seams & shoulder joint
  ctx.fillStyle = 'rgba(10, 12, 16, 0.48)';
  ctx.fillRect(255, 0, 2, 512);
  if (lanes >= 3) {
    const lw = 512 / lanes;
    ctx.fillRect(Math.round(lw) - 1, 0, 2, 512);
    ctx.fillRect(Math.round(lw * 2) - 1, 0, 2, 512);
  }

  // Subtle tire wear polish tracks per lane
  const laneWidth = 512 / lanes;
  for (let l = 0; l < lanes; l++) {
    const cx = l * laneWidth + laneWidth * 0.5;
    const grad = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, 'rgba(10,12,16,0.34)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(0.72, 'rgba(10,12,16,0.34)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(l * laneWidth, 0, laneWidth, 512);
  }

  // Retro-reflective solid edge lines with crisp inner bevel
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(10, 0, 10, 512);
  ctx.fillRect(492, 0, 10, 512);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(12, 0, 3, 512);
  ctx.fillRect(494, 0, 3, 512);

  // Center / lane divider markings
  if (lanes === 2) {
    ctx.fillStyle = '#f59e0b';
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(250, y, 12, 74);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
      ctx.fillRect(252, y + 3, 8, 68);
      ctx.fillStyle = '#f59e0b';
    }
  } else if (lanes >= 3) {
    ctx.fillStyle = '#f1f5f9';
    for (let l = 1; l < lanes; l++) {
      const x = l * laneWidth - 4;
      for (let y = 20; y < 512; y += 128) {
        ctx.fillRect(x, y, 8, 72);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createRaceRoadTexture(
  maxAnisotropy: number,
  primaryKerbHex = '#dc2626',
  secondaryKerbHex = '#f8fafc'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(4096);

  // Rich championship Grade 1 dark tarmac
  ctx.fillStyle = '#1e232b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const isMarble = rand() > 0.90 && (x < 105 || x > 407);
    const v = isMarble ? 48 + Math.floor(rand() * 20) : 20 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, isMarble ? 2.2 : 1.7, isMarble ? 2.2 : 1.7);
  }

  // Rubberized racing groove down the center & apexes
  const groove = ctx.createLinearGradient(76, 0, 436, 0);
  groove.addColorStop(0, 'rgba(0,0,0,0)');
  groove.addColorStop(0.24, 'rgba(7,9,13,0.40)');
  groove.addColorStop(0.5, 'rgba(7,9,13,0.24)');
  groove.addColorStop(0.76, 'rgba(7,9,13,0.40)');
  groove.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(58, 0, 396, 512);

  // Circuit-specific rumble kerbs on outer shoulders with subtle 3D camber & grout bevel
  const kerbWidth = 32;
  const blockH = 64;
  for (let y = 0; y < 512; y += blockH) {
    const isPrimary = ((y / blockH) | 0) % 2 === 0;
    ctx.fillStyle = isPrimary ? primaryKerbHex : secondaryKerbHex;
    ctx.fillRect(0, y, kerbWidth, blockH);
    ctx.fillRect(512 - kerbWidth, y, kerbWidth, blockH);
    // Subtle inner bevel highlight + dark expansion seam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, y + 2, kerbWidth - 3, 3);
    ctx.fillRect(512 - kerbWidth + 3, y + 2, kerbWidth - 3, 3);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.34)';
    ctx.fillRect(0, y, kerbWidth, 2);
    ctx.fillRect(512 - kerbWidth, y, kerbWidth, 2);
  }

  // Crisp white track-limit boundary lines inside kerbs
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(kerbWidth, 0, 8, 512);
  ctx.fillRect(512 - kerbWidth - 8, 0, 8, 512);

  // Subtle racing center reference dashes
  ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(253, y, 6, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export interface AsphaltSurfaceMaps {
  bumpMap: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

const asphaltSurfaceMapCache = new Map<number, AsphaltSurfaceMaps>();

/**
 * Generates deterministic tileable asphalt micro-relief bump, tangent-space normal,
 * tire-groove roughness, and aggregate crevice AO DataTextures (Node/SSR-safe,
 * cached by anisotropy cap) so roads show tactile surface grain and pores at minimal GPU cost.
 */
export function createAsphaltSurfaceMaps(maxAnisotropy = 4): AsphaltSurfaceMaps {
  const capAniso = Math.max(1, Math.min(8, maxAnisotropy));
  const cached = asphaltSurfaceMapCache.get(capAniso);
  if (cached) return cached;

  const size = 256;
  const heights = new Float32Array(size * size);
  const bumpData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);
  const rand = seededRand(9187);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Smooth tire-track sheen bands down road lanes (lower roughness in wheel grooves)
      const laneDist = Math.abs(((u * 2) % 1) - 0.5);
      const trackPolish = Math.exp(-Math.pow((laneDist - 0.22) / 0.11, 2));
      const grain = rand();
      const coarse = Math.sin(u * Math.PI * 12 + v * Math.PI * 8) * 0.5 + 0.5;
      const microPit = grain < 0.16 ? (0.16 - grain) * 2.2 : 0;
      const h = clamp01(0.28 + grain * 0.56 + coarse * 0.16 - trackPolish * 0.14 - microPit * 0.25);
      const bumpVal = Math.round(h * 255);
      const roughVal = Math.round(
        clamp01(0.76 - trackPolish * 0.24 + (grain - 0.5) * 0.22) * 255
      );
      // Baked crevice AO: darkens interstitial mineral aggregate pores, bitumen tar seam & edge curb joints
      const jointSeam =
        Math.exp(-Math.pow((u - 0.5) / 0.012, 2)) * 0.24 +
        (Math.exp(-Math.pow(u / 0.035, 2)) + Math.exp(-Math.pow((1 - u) / 0.035, 2))) * 0.18;
      const ao = clamp01(
        0.74 + grain * 0.24 + coarse * 0.06 - microPit * 0.65 - jointSeam - trackPolish * 0.06
      );
      const aoVal = Math.round(ao * 255);

      const idx = y * size + x;
      heights[idx] = h;
      const p = idx * 4;
      bumpData[p] = bumpVal;
      bumpData[p + 1] = bumpVal;
      bumpData[p + 2] = bumpVal;
      bumpData[p + 3] = 255;

      roughData[p] = roughVal;
      roughData[p + 1] = roughVal;
      roughData[p + 2] = roughVal;
      roughData[p + 3] = 255;

      aoData[p] = aoVal;
      aoData[p + 1] = aoVal;
      aoData[p + 2] = aoVal;
      aoData[p + 3] = 255;
    }
  }

  const bumpMap = new THREE.DataTexture(bumpData, size, size, THREE.RGBAFormat);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.generateMipmaps = true;
  bumpMap.anisotropy = capAniso;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.anisotropy = capAniso;
  roughnessMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.channel = 0;
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.generateMipmaps = true;
  aoMap.anisotropy = capAniso;
  aoMap.needsUpdate = true;

  const normalMap = buildNormalMapFromHeightfield(heights, size, 3.6, capAniso);

  const maps: AsphaltSurfaceMaps = {bumpMap, normalMap, roughnessMap, aoMap};
  asphaltSurfaceMapCache.set(capAniso, maps);
  return maps;
}

export interface RoadWetnessUniforms {
  uRoadWetness: {value: number};
  uRoadRainTime: {value: number};
  uRoadSkyColor: {value: THREE.Color};
}

export function createRoadWetnessUniforms(): RoadWetnessUniforms {
  return {
    uRoadWetness: {value: 0.0},
    uRoadRainTime: {value: 0.0},
    uRoadSkyColor: {value: new THREE.Color(0x9cb8d8)},
  };
}

/**
 * Adds zero-sampler procedural wet-asphalt puddle sheen, glossy wheel-track reflections,
 * and subtle raindrop ripple shimmer on MeshStandardMaterial road surfaces.
 */
export function applyWetRoadReflectionShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: RoadWetnessUniforms
): THREE.MeshStandardMaterial {
  const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () =>
    `${prevCacheKey ? prevCacheKey() : ''}_ccWetRoad_v1`;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);
    shader.uniforms.uRoadWetness = uniforms.uRoadWetness;
    shader.uniforms.uRoadRainTime = uniforms.uRoadRainTime;
    shader.uniforms.uRoadSkyColor = uniforms.uRoadSkyColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vRoadWorldPos;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uRoadWetness;
        uniform float uRoadRainTime;
        uniform vec3 uRoadSkyColor;
        varying vec3 vRoadWorldPos;

        float ccRoadHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float ccRoadNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = ccRoadHash(i);
          float b = ccRoadHash(i + vec2(1.0, 0.0));
          float c = ccRoadHash(i + vec2(0.0, 1.0));
          float d = ccRoadHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float ccPuddleField = 0.0;
        if (uRoadWetness > 0.02) {
          float nLarge = ccRoadNoise(vRoadWorldPos.xz * vec2(0.14, 0.055));
          float nDetail = ccRoadNoise(vRoadWorldPos.xz * vec2(0.55, 0.22));
          float puddleMix = nLarge * 0.68 + nDetail * 0.32;
          ccPuddleField = smoothstep(0.46 - uRoadWetness * 0.24, 0.78 - uRoadWetness * 0.12, puddleMix) * uRoadWetness;
          // Wet asphalt darkens pores slightly while glossy puddles deepen contrast
          diffuseColor.rgb *= mix(1.0, 0.72, clamp(uRoadWetness * 0.52 + ccPuddleField * 0.28, 0.0, 0.68));
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        if (uRoadWetness > 0.02) {
          float dampRough = mix(roughnessFactor, 0.36, uRoadWetness * 0.75);
          roughnessFactor = mix(dampRough, 0.065, ccPuddleField);
        }
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        if (uRoadWetness > 0.04) {
          vec3 roadV = normalize(cameraPosition - vRoadWorldPos);
          float roadFresnel = pow(1.0 - max(0.0, roadV.y), 3.2);
          float puddleSheen = ccPuddleField * (0.28 + 0.72 * roadFresnel) * 0.42;
          float ripple = sin(vRoadWorldPos.x * 9.0 + uRoadRainTime * 8.0) * sin(vRoadWorldPos.z * 9.0 - uRoadRainTime * 6.5);
          float rainSparkle = max(0.0, ripple) * ccPuddleField * smoothstep(0.35, 0.9, uRoadWetness) * 0.055;
          gl_FragColor.rgb += uRoadSkyColor * (puddleSheen + rainSparkle);
        }
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

export type BiomeSurfaceRole = 'terrain' | 'shoulder' | 'rock' | 'sidewalk';

export interface BiomeSurfaceUniforms {
  uBiomeWetness: {value: number};
  uBiomeSnow: {value: number};
  /** 0=grass, 1=mountain, 2=coastal, 3=snow, 4=desert, 5=urban */
  uBiomeMode: {value: number};
  uBiomeSkyColor: {value: THREE.Color};
  uBiomeShorelineX: {value: number};
}

export function createBiomeSurfaceUniforms(): BiomeSurfaceUniforms {
  return {
    uBiomeWetness: {value: 0.0},
    uBiomeSnow: {value: 0.0},
    uBiomeMode: {value: 0.0},
    uBiomeSkyColor: {value: new THREE.Color(0x9dd1ff)},
    uBiomeShorelineX: {value: 10.7},
  };
}

/**
 * Attaches a zero-sampler procedural weather & biome surface shader (using onBeforeCompile)
 * to terrain, roadside shoulders, sidewalks, and rock cliffs/boulders:
 * - Rain puddles & wet sky Fresnel sheen on shoulders/sidewalks/ground
 * - Upward-facing snow frost accumulation & ice sparkle in snow biome/weather
 * - Stratified sandstone canyon banding in desert cliffs & boulders
 * - Wet shoreline tidal sand darkening & gloss near coastal water
 */
export function applyBiomeSurfaceShader(
  mat: THREE.MeshStandardMaterial,
  role: BiomeSurfaceRole,
  uniforms: BiomeSurfaceUniforms
): THREE.MeshStandardMaterial {
  const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () =>
    `${prevCacheKey ? prevCacheKey() : ''}_ccBiomeSurf_${role}_v1`;

  const roleFlag =
    role === 'rock' ? 1 : role === 'sidewalk' ? 2 : role === 'shoulder' ? 3 : 0;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);
    shader.uniforms.uBiomeWetness = uniforms.uBiomeWetness;
    shader.uniforms.uBiomeSnow = uniforms.uBiomeSnow;
    shader.uniforms.uBiomeMode = uniforms.uBiomeMode;
    shader.uniforms.uBiomeSkyColor = uniforms.uBiomeSkyColor;
    shader.uniforms.uBiomeShorelineX = uniforms.uBiomeShorelineX;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vBiomeWorldPos;
        varying vec3 vBiomeWorldNormal;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 ccBiomeWPos = vec4(transformed, 1.0);
        vec3 ccBiomeObjN = objectNormal;
        #ifdef USE_INSTANCING
          ccBiomeWPos = instanceMatrix * ccBiomeWPos;
          ccBiomeObjN = mat3(instanceMatrix) * ccBiomeObjN;
        #endif
        ccBiomeWPos = modelMatrix * ccBiomeWPos;
        vBiomeWorldPos = ccBiomeWPos.xyz;
        vBiomeWorldNormal = normalize(mat3(modelMatrix) * ccBiomeObjN);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uBiomeWetness;
        uniform float uBiomeSnow;
        uniform float uBiomeMode;
        uniform vec3 uBiomeSkyColor;
        uniform float uBiomeShorelineX;
        varying vec3 vBiomeWorldPos;
        varying vec3 vBiomeWorldNormal;

        float ccBiomeHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 41.13);
          return fract(p.x * p.y);
        }

        float ccBiomeNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = ccBiomeHash(i);
          float b = ccBiomeHash(i + vec2(1.0, 0.0));
          float c = ccBiomeHash(i + vec2(0.0, 1.0));
          float d = ccBiomeHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float ccBiomeUp = clamp(vBiomeWorldNormal.y, 0.0, 1.0);
        float ccBiomePatch = ccBiomeNoise(vBiomeWorldPos.xz * 0.16);
        float ccBiomeFine = ccBiomeNoise(vBiomeWorldPos.xz * 0.78);
        float ccBiomePuddle = 0.0;
        float ccBiomeSnowMask = 0.0;
        float ccBiomeWetShore = 0.0;

        // 1. Desert sandstone sedimentary stratification on cliffs & boulders
        if (${roleFlag} == 1 && uBiomeMode > 3.5 && uBiomeMode < 4.5) {
          float strata = sin(vBiomeWorldPos.y * 2.9 + ccBiomePatch * 3.8);
          float bandTone = mix(0.84, 1.15, smoothstep(-0.6, 0.7, strata));
          vec3 strataCol = mix(vec3(0.76, 0.42, 0.24), vec3(0.95, 0.74, 0.52), smoothstep(-0.2, 0.85, strata));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * strataCol * bandTone, 0.58);
        }

        // 2. Mountain high-crag moss & pale mineral scree contrast
        if (${roleFlag} == 1 && uBiomeMode > 0.5 && uBiomeMode < 1.5) {
          float lichen = smoothstep(0.56, 0.88, ccBiomePatch) * smoothstep(0.35, 0.85, ccBiomeUp);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.39, 0.31), lichen * 0.34);
        }

        // 3. Coastal tidal wet sand & wave swash darkening along right shoreline
        if (${roleFlag} != 2 && uBiomeMode > 1.5 && uBiomeMode < 2.5) {
          float shoreWave = sin(vBiomeWorldPos.z * 0.14) * 0.9;
          float shoreEdge = uBiomeShorelineX - 3.8 + shoreWave * 0.45;
          ccBiomeWetShore = smoothstep(shoreEdge - 2.6, shoreEdge + 1.4, vBiomeWorldPos.x);
          diffuseColor.rgb *= mix(1.0, 0.56, ccBiomeWetShore * 0.82);
        }

        // 4. Rain wetness darkening & flat-surface puddle formation
        if (uBiomeWetness > 0.02) {
          float flatMask = smoothstep(0.58, 0.94, ccBiomeUp);
          ccBiomePuddle = smoothstep(0.52 - uBiomeWetness * 0.22, 0.82 - uBiomeWetness * 0.10, ccBiomePatch * 0.7 + ccBiomeFine * 0.3) * flatMask * uBiomeWetness;
          float wetDark = (${roleFlag} == 2 || ${roleFlag} == 3) ? 0.68 : 0.74;
          diffuseColor.rgb *= mix(1.0, wetDark, clamp(uBiomeWetness * 0.58 + ccBiomePuddle * 0.26, 0.0, 0.72));
        }

        // 5. Snow accumulation on upward ledges, cliffs, rocks, curbs & verges
        if (uBiomeSnow > 0.02) {
          float snowSlopeCutoff = ${roleFlag} == 1 ? 0.46 : 0.34;
          ccBiomeSnowMask = smoothstep(snowSlopeCutoff, snowSlopeCutoff + 0.32, ccBiomeUp + (ccBiomePatch - 0.5) * 0.28) * uBiomeSnow;
          vec3 snowColor = mix(vec3(0.84, 0.90, 0.97), vec3(0.97, 0.99, 1.0), ccBiomeFine);
          diffuseColor.rgb = mix(diffuseColor.rgb, snowColor, clamp(ccBiomeSnowMask * (${roleFlag} == 1 ? 0.88 : 0.78), 0.0, 0.92));
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        if (uBiomeWetness > 0.02) {
          float wetRough = mix(roughnessFactor, ${roleFlag} == 2 ? 0.34 : 0.46, uBiomeWetness * 0.7);
          roughnessFactor = mix(wetRough, 0.09, ccBiomePuddle * 0.85);
        }
        if (ccBiomeWetShore > 0.02) {
          roughnessFactor = mix(roughnessFactor, 0.15, ccBiomeWetShore * 0.85);
        }
        if (ccBiomeSnowMask > 0.05) {
          roughnessFactor = mix(roughnessFactor, 0.68, ccBiomeSnowMask);
        }
        `
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        if (ccBiomePuddle > 0.05) {
          vec3 bV = normalize(cameraPosition - vBiomeWorldPos);
          float bFresnel = pow(1.0 - max(0.0, bV.y), 3.0);
          gl_FragColor.rgb += uBiomeSkyColor * ccBiomePuddle * (0.14 + 0.48 * bFresnel) * 0.36;
        }
        if (ccBiomeSnowMask > 0.2) {
          float glint = smoothstep(0.88, 0.985, ccBiomeFine) * smoothstep(0.4, 1.0, ccBiomeSnowMask);
          gl_FragColor.rgb += vec3(0.16, 0.20, 0.26) * glint;
        }
        #include <dithering_fragment>
        `
      );
  };
  return mat;
}

export function createLandmarkBannerTexture(
  headline: string,
  subline: string,
  bgHex: string,
  fgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Oxanium", "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(headline, 256, 52);
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(subline, 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    maxAnisotropy: 4,
    anisotropyLimit: 4,
  });
}

export type TerrainTextureKind =
  | 'grass'
  | 'mountain'
  | 'beach_sand'
  | 'snow'
  | 'desert'
  | 'coastal'
  | 'urban';

function seededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawWrappedCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  size: number
): void {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      const cx = x + ox;
      const cy = y + oy;
      if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function createTerrainTexture(
  kind: TerrainTextureKind | boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const mode: TerrainTextureKind =
    typeof kind === 'boolean' ? (kind ? 'snow' : 'grass') : kind;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(
    mode === 'grass'
      ? 11
      : mode === 'snow'
        ? 22
        : mode === 'desert'
          ? 33
          : mode === 'coastal'
            ? 44
            : mode === 'mountain'
              ? 66
              : mode === 'beach_sand'
                ? 77
                : 55
  );

  const baseColors: Record<TerrainTextureKind, string> = {
    grass: '#4a6b36',
    mountain: '#5c6066',
    beach_sand: '#d4ba8b',
    snow: '#dce7f2',
    desert: '#c28852',
    coastal: '#747a50',
    urban: '#353e49',
  };
  ctx.fillStyle = baseColors[mode];
  ctx.fillRect(0, 0, size, size);

  // Soft seamless macro variation patches
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 52;
    if (mode === 'grass') {
      const pick = rand();
      ctx.fillStyle =
        pick < 0.22
          ? 'rgba(84, 68, 42, 0.18)'
          : pick < 0.65
            ? 'rgba(96, 138, 56, 0.24)'
            : 'rgba(46, 82, 34, 0.22)';
    } else if (mode === 'mountain') {
      const pick = rand();
      ctx.fillStyle =
        pick < 0.35
          ? 'rgba(72, 76, 82, 0.26)'
          : pick < 0.72
            ? 'rgba(112, 108, 100, 0.22)'
            : 'rgba(52, 56, 62, 0.26)';
    } else if (mode === 'beach_sand') {
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(232, 210, 166, 0.26)' : 'rgba(182, 152, 108, 0.22)';
    } else if (mode === 'snow') {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(246, 250, 255, 0.32)' : 'rgba(190, 210, 230, 0.22)';
    } else if (mode === 'desert') {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(216, 154, 96, 0.26)' : 'rgba(148, 92, 50, 0.22)';
    } else if (mode === 'coastal') {
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(156, 144, 102, 0.24)' : 'rgba(76, 98, 56, 0.22)';
    } else {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(56, 65, 78, 0.24)' : 'rgba(34, 40, 50, 0.24)';
    }
    drawWrappedCircle(ctx, x, y, r, size);
  }

  // Fine organic micro-detail per biome
  if (mode === 'grass' || mode === 'coastal') {
    ctx.lineCap = 'round';
    const bladeCount = mode === 'grass' ? 5600 : 3200;
    for (let i = 0; i < bladeCount; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const angle = (rand() - 0.5) * 1.4 - Math.PI * 0.5;
      const len = 4 + rand() * 9;
      const r = mode === 'grass' ? 46 + Math.floor(rand() * 44) : 86 + Math.floor(rand() * 48);
      const g = mode === 'grass' ? 76 + Math.floor(rand() * 68) : 96 + Math.floor(rand() * 46);
      const b = mode === 'grass' ? 28 + Math.floor(rand() * 28) : 52 + Math.floor(rand() * 34);
      ctx.strokeStyle = `rgba(${r},${g},${b},0.65)`;
      ctx.lineWidth = 1 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle =
        mode === 'grass' && rand() > 0.72
          ? 'rgba(218, 224, 152, 0.42)'
          : 'rgba(92, 82, 64, 0.35)';
      ctx.fillRect(rand() * size, rand() * size, 2.2, 2.2);
    }
  } else if (mode === 'mountain') {
    // Granite strata cracks, scree pebbles, and pale quartz mineral veins (no green turf)
    ctx.strokeStyle = 'rgba(34, 37, 42, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += 18 + rand() * 26;
        cy += (rand() - 0.5) * 16;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 3200; i++) {
      const v = 64 + Math.floor(rand() * 88);
      const warm = rand() > 0.65 ? 10 : 0;
      ctx.fillStyle = `rgba(${v + warm},${v + Math.floor(warm * 0.6)},${v},0.55)`;
      ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 3.2, 1.5 + rand() * 2.8);
    }
  } else if (mode === 'beach_sand') {
    // Wind/wave-combed coastal sand ripples + fine shell & granite grit
    for (let y = 0; y < size; y += 7) {
      ctx.strokeStyle = y % 14 === 0 ? 'rgba(245, 232, 200, 0.22)' : 'rgba(166, 140, 100, 0.16)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 4 + y * 0.04) * 2.2;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 2400; i++) {
      const c = 165 + Math.floor(rand() * 72);
      ctx.fillStyle = `rgba(${c},${Math.floor(c * 0.88)},${Math.floor(c * 0.68)},0.48)`;
      ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2.2, 1.5 + rand() * 2);
    }
  } else if (mode === 'desert') {
    // Wind-rippled sandstone dunes & desert grit
    for (let y = 0; y < size; y += 6) {
      ctx.strokeStyle = y % 12 === 0 ? 'rgba(234, 178, 122, 0.22)' : 'rgba(128, 76, 38, 0.18)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 4 + y * 0.05) * 2.6;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1800; i++) {
      const c = 130 + Math.floor(rand() * 82);
      ctx.fillStyle = `rgba(${c},${Math.floor(c * 0.74)},${Math.floor(c * 0.48)},0.46)`;
      ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2.5, 1.5 + rand() * 2);
    }
  } else if (mode === 'snow') {
    for (let y = 0; y < size; y += 8) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.cos((x / size) * Math.PI * 2 + y * 0.03) * 2;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      const v = 220 + Math.floor(rand() * 35);
      ctx.fillStyle = `rgba(${v},${v + 2},255,0.5)`;
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  } else {
    for (let i = 0; i < 2400; i++) {
      const v = 36 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.48)`;
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createRockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(8801);

  ctx.fillStyle = '#c8cdd4';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const v = 165 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${v + 4},${v},${v - 4},0.28)`;
    drawWrappedCircle(ctx, rand() * size, rand() * size, 8 + rand() * 24, size);
  }
  // Sedimentary/granite fissure striations (moderate contrast without black crush)
  ctx.strokeStyle = 'rgba(110, 115, 124, 0.34)';
  ctx.lineWidth = 2;
  for (let y = 12; y < size; y += 22) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const sy = y + (rand() - 0.5) * 10;
      if (x === 0) ctx.moveTo(x, sy);
      else ctx.lineTo(x, sy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const v = 148 + Math.floor(rand() * 92);
    ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    maxAnisotropy,
    anisotropyLimit: 6,
  });
}

export function createRockBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(8802);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
    const v = 50 + Math.floor(rand() * 155);
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    drawWrappedCircle(ctx, rand() * size, rand() * size, 5 + rand() * 16, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export function createTerrainBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(777);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const v = 90 + Math.floor(rand() * 85);
    ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
    drawWrappedCircle(ctx, rand() * size, rand() * size, 6 + rand() * 18, size);
  }
  for (let i = 0; i < 2200; i++) {
    const v = 70 + Math.floor(rand() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export function createGravelShoulderTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(812);

  ctx.fillStyle = '#6c665b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const tone = 72 + Math.floor(rand() * 88);
    const warm = Math.floor(rand() * 14);
    ctx.fillStyle = `rgba(${tone + warm},${tone + Math.floor(warm * 0.6)},${tone - 4},0.65)`;
    ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 6,
    maxAnisotropy,
    anisotropyLimit: 6,
  });
}

export function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(904);

  // Broom-finished urban concrete base
  ctx.fillStyle = '#9aa1a8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const v = 132 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.28)`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2);
  }

  // Subtle slab discoloration & expansion joints
  const slabsY = 4;
  const slabH = size / slabsY;
  for (let y = 0; y < slabsY; y++) {
    const shade = 148 + Math.floor((rand() - 0.5) * 14);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.22)`;
    ctx.fillRect(0, y * slabH, size, slabH);

    ctx.fillStyle = 'rgba(42, 48, 56, 0.55)';
    ctx.fillRect(0, y * slabH, size, 4);
    ctx.fillStyle = 'rgba(218, 224, 230, 0.35)';
    ctx.fillRect(0, y * slabH + 4, size, 2);
  }
  // Longitudinal joint + darker gutter curb lip on left edge
  ctx.fillStyle = 'rgba(48, 54, 62, 0.4)';
  ctx.fillRect(size * 0.5, 0, 3, size);
  ctx.fillStyle = 'rgba(72, 78, 86, 0.5)';
  ctx.fillRect(0, 0, 26, size);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 3,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createRoofGravelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(615);

  ctx.fillStyle = '#4b5158';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const v = 54 + Math.floor(rand() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.55)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(30, 34, 40, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 2,
    repeatY: 2,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export type ArchitecturalFacadePalette = 'curtain_wall' | 'warm_brick' | 'limestone' | 'charcoal_modern';

export function createArchitecturalFacadeTexture(
  palette: ArchitecturalFacadePalette,
  litNight: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(
    (palette === 'curtain_wall' ? 100 : palette === 'warm_brick' ? 200 : palette === 'limestone' ? 300 : 400) +
      (litNight ? 50 : 0)
  );

  if (palette === 'curtain_wall') {
    // Architectural steel/glass curtain wall
    ctx.fillStyle = litNight ? '#0e1726' : '#334155';
    ctx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 12;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      // Horizontal floor spandrel band
      ctx.fillStyle = litNight ? '#162235' : '#475569';
      ctx.fillRect(0, r * cellH, w, 10);

      for (let c = 0; c < cols; c++) {
        const x = c * cellW + 4;
        const y = r * cellH + 10;
        const pw = cellW - 8;
        const ph = cellH - 13;
        const occupancy = rand();

        if (litNight) {
          if (occupancy > 0.42) {
            const warm = occupancy > 0.72;
            ctx.fillStyle = warm ? '#fbbf24' : '#7dd3fc';
            ctx.fillRect(x, y, pw, ph);
            // Subtle horizontal office ceiling/blind strips
            ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
            ctx.fillRect(x, y + ph * 0.68, pw, ph * 0.32);
          } else {
            ctx.fillStyle = '#0b1424';
            ctx.fillRect(x, y, pw, ph);
          }
        } else {
          // Daytime sky-reflective curtain glass with subtle interior depth (no yellow glow)
          const gGrad = ctx.createLinearGradient(x, y, x, y + ph);
          const bright = occupancy > 0.55;
          gGrad.addColorStop(0, bright ? '#7aa4c4' : '#587b99');
          gGrad.addColorStop(0.55, bright ? '#567a98' : '#3f5b76');
          gGrad.addColorStop(1, '#2c4156');
          ctx.fillStyle = gGrad;
          ctx.fillRect(x, y, pw, ph);

          // Interior horizontal Venetian blind hint on upper glass
          if (occupancy > 0.35 && occupancy < 0.78) {
            ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
            ctx.fillRect(x + 2, y + 2, pw - 4, ph * 0.38);
          }
          // Crisp mullion shadow
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, pw, ph);
        }
      }
    }
  } else {
    // Masonry / Limestone / Modern Concrete architectural facades
    const wallBase =
      palette === 'warm_brick'
        ? litNight
          ? '#4a2920'
          : '#8c4e3c'
        : palette === 'limestone'
          ? litNight
            ? '#645f58'
            : '#bfb6a6'
          : litNight
            ? '#242b35'
            : '#525b68';
    ctx.fillStyle = wallBase;
    ctx.fillRect(0, 0, w, h);

    // Brick or ashlar stone course variation
    const courseH = palette === 'warm_brick' ? 12 : 32;
    const brickW = palette === 'warm_brick' ? 32 : 64;
    for (let y = 0; y < h; y += courseH) {
      const offset = ((y / courseH) | 0) % 2 === 0 ? 0 : brickW * 0.5;
      for (let x = -brickW; x < w; x += brickW) {
        const shade = (rand() - 0.5) * 24;
        ctx.fillStyle =
          shade >= 0
            ? `rgba(255,245,235,${(shade / 255).toFixed(3)})`
            : `rgba(15,10,8,${(-shade / 255).toFixed(3)})`;
        ctx.fillRect(x + offset + 1, y + 1, brickW - 2, courseH - 2);
      }
      ctx.fillStyle = 'rgba(28, 24, 22, 0.16)';
      ctx.fillRect(0, y, w, 1.5);
    }

    // Recessed architectural windows with stone sills & lintels
    const cols = 5;
    const rows = 8;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      // Subtle floor cornice band every floor
      ctx.fillStyle =
        palette === 'limestone'
          ? 'rgba(232, 226, 214, 0.35)'
          : 'rgba(180, 174, 166, 0.25)';
      ctx.fillRect(0, r * cellH, w, 4);

      for (let c = 0; c < cols; c++) {
        const wx = c * cellW + 18;
        const wy = r * cellH + 12;
        const ww = cellW - 36;
        const wh = cellH - 22;

        // Window lintel & sill
        ctx.fillStyle = palette === 'charcoal_modern' ? '#2d3748' : '#d6cfc2';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, 5);
        ctx.fillRect(wx - 4, wy + wh, ww + 8, 6);

        // Dark outer casement frame
        ctx.fillStyle = '#1e242c';
        ctx.fillRect(wx - 2, wy, ww + 4, wh);

        const occupancy = rand();
        if (litNight && occupancy > 0.44) {
          ctx.fillStyle = occupancy > 0.78 ? '#fed7aa' : '#fcd34d';
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        } else if (litNight) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        } else {
          // Daylight glass reflection + dark interior room + mullion cross
          const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
          grad.addColorStop(0, '#5a7890');
          grad.addColorStop(0.5, '#34495e');
          grad.addColorStop(1, '#1c2836');
          ctx.fillStyle = grad;
          ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
          if (occupancy > 0.5) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
            ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.35);
          }
        }

        // Vertical & horizontal window sash bars
        ctx.fillStyle = '#1e242c';
        ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
        ctx.fillRect(wx, wy + wh * 0.46, ww, 2.5);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createStorefrontTexture(
  litNight: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = litNight ? '#111827' : '#2c3440';
  ctx.fillRect(0, 0, w, h);

  // Dark stone bulkheads, top fascia transom bar & horizontal sill
  ctx.fillStyle = '#1f252e';
  ctx.fillRect(0, 0, w, 26);
  ctx.fillRect(0, h - 34, w, 34);

  const bays = 6;
  const bayW = w / bays;
  for (let b = 0; b < bays; b++) {
    const bx = b * bayW + 7;
    const by = 32;
    const bw = bayW - 14;
    const transomH = 44;
    const glassY = by + transomH + 10;
    const glassH = h - 40 - glassY;

    // Upper transom pane
    if (litNight) {
      ctx.fillStyle = '#fcd34d';
    } else {
      ctx.fillStyle = '#4c6b84';
    }
    ctx.fillRect(bx, by, bw, transomH);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, transomH);

    // Lower shop window / glass door pane
    if (litNight) {
      const grad = ctx.createLinearGradient(bx, glassY, bx, glassY + glassH);
      grad.addColorStop(0, '#f59e0b');
      grad.addColorStop(0.65, '#fde68a');
      grad.addColorStop(1, '#b45309');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, glassY, bw, glassH);
    } else {
      const grad = ctx.createLinearGradient(bx, glassY, bx + bw, glassY + glassH);
      grad.addColorStop(0, '#789cb8');
      grad.addColorStop(0.55, '#415d75');
      grad.addColorStop(1, '#203040');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, glassY, bw, glassH);

      // Subtle warm interior ceiling light strip + display counter depth
      ctx.fillStyle = 'rgba(254, 243, 199, 0.14)';
      ctx.fillRect(bx + 6, glassY + 6, bw - 12, 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fillRect(bx + 8, glassY + glassH * 0.56, bw - 16, glassH * 0.44);
    }

    // Entrance door split on bay 2 & 5
    if (b === 1 || b === 4) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx + bw * 0.5 - 2, glassY, 4, glassH);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(bx + bw * 0.5 - 6, glassY + glassH * 0.45, 2, 18);
      ctx.fillRect(bx + bw * 0.5 + 4, glassY + glassH * 0.45, 2, 18);
    }

    // Brushed aluminum storefront mullions
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, glassY, bw, glassH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createBuildingFacadeTexture(
  litNight: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  return createArchitecturalFacadeTexture('curtain_wall', litNight, maxAnisotropy);
}

export function createOceanWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(4411);

  ctx.fillStyle = '#0f4c5c';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 6) {
    const alpha = 0.08 + rand() * 0.14;
    ctx.fillStyle = `rgba(165, 243, 252, ${alpha.toFixed(2)})`;
    const x = rand() * 180;
    const w = 24 + rand() * 52;
    ctx.fillRect(x, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 22,
    repeatY: 22,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

/**
 * Animated coastal ocean GLSL shader with multi-wave swell displacement,
 * shallow turquoise-to-deep Pacific water absorption, shoreline breaking surf foam,
 * distance-attenuated ripples (zero far-horizon shimmer), Fresnel sky reflection,
 * solar glitter, and matched horizon fog.
 */
export function createOceanShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: {value: 0},
      uZenithColor: {value: new THREE.Color(0x1f6fb8)},
      uHorizonColor: {value: new THREE.Color(0xbce4f7)},
      uFogColor: {value: new THREE.Color(0xbbe0f4)},
      uFogDensity: {value: 0.0045},
      uSunDir: {value: new THREE.Vector3(0.45, 0.56, -0.68).normalize()},
      uSunColor: {value: new THREE.Color(0xfff4dc)},
      uSunIntensity: {value: 2.5},
      uShorelineX: {value: 14.5},
      uWaterTint: {value: new THREE.Color(0xffffff)},
      uWeatherRoughness: {value: 0.25},
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uShorelineX;
      uniform float uWeatherRoughness;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vShoreDist;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float shoreDist = max(0.0, worldPos.x - uShorelineX);
        float swellAmp = mix(0.035, 0.34 + uWeatherRoughness * 0.24, smoothstep(0.0, 26.0, shoreDist));

        float w1 = sin(worldPos.x * 0.28 - uTime * 1.45 + worldPos.z * 0.06);
        float w2 = cos(worldPos.z * 0.14 + uTime * 1.1 - worldPos.x * 0.12);
        float w3 = sin((worldPos.x + worldPos.z) * 0.42 - uTime * 2.1);

        float dispY = (w1 * 0.52 + w2 * 0.32 + w3 * 0.16) * swellAmp;
        worldPos.y += dispY;

        float dHx = (0.28 * cos(worldPos.x * 0.28 - uTime * 1.45 + worldPos.z * 0.06) * 0.52
                   + 0.12 * sin(worldPos.z * 0.14 + uTime * 1.1 - worldPos.x * 0.12) * 0.32
                   + 0.42 * cos((worldPos.x + worldPos.z) * 0.42 - uTime * 2.1) * 0.16) * swellAmp;
        float dHz = (0.06 * cos(worldPos.x * 0.28 - uTime * 1.45 + worldPos.z * 0.06) * 0.52
                   - 0.14 * sin(worldPos.z * 0.14 + uTime * 1.1 - worldPos.x * 0.12) * 0.32
                   + 0.42 * cos((worldPos.x + worldPos.z) * 0.42 - uTime * 2.1) * 0.16) * swellAmp;

        vNormalW = normalize(vec3(-dHx, 1.0, -dHz));
        vWorldPos = worldPos.xyz;
        vShoreDist = shoreDist;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uWaterTint;
      uniform float uWeatherRoughness;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vShoreDist;

      float waveRipple(vec2 p, float t) {
        return sin(p.x * 1.8 - t * 1.9 + sin(p.y * 0.7)) * 0.5
             + cos(p.y * 1.3 + t * 1.4) * 0.5;
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 V = viewVec / max(0.001, dist);
        vec3 L = normalize(uSunDir);

        // Distance-attenuated micro-ripple normals prevent far-water specular aliasing/flicker
        float rippleAtten = 1.0 - smoothstep(32.0, 210.0, dist);
        float r1 = 0.0;
        float r2 = 0.0;
        vec3 N = vNormalW;
        if (rippleAtten > 0.01) {
          r1 = waveRipple(vWorldPos.xz * 0.65, uTime);
          r2 = waveRipple(vWorldPos.zx * 1.25 + 4.2, uTime * 1.3);
          N = normalize(vNormalW + vec3(r1 * 0.11, 0.0, r2 * 0.11) * rippleAtten);
        }

        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 4.2);
        fresnel = clamp(0.04 + fresnel * 0.92, 0.04, 0.96);

        // Depth absorption & translucent shallow subsurface scatter
        float depthT = smoothstep(0.0, 28.0, vShoreDist);
        vec3 shallowColor = vec3(0.08, 0.58, 0.59);
        vec3 deepColor = vec3(0.02, 0.13, 0.27);
        vec3 waterBody = mix(shallowColor, deepColor, depthT) * uWaterTint;
        if (depthT < 0.98) {
          float sss = pow(clamp(dot(V, -L + vec3(0.0, 0.3, 0.0)), 0.0, 1.0), 3.0) * (1.0 - depthT * 0.7);
          waterBody += vec3(0.04, 0.34, 0.32) * sss * clamp(uSunIntensity * 0.4, 0.0, 1.2);
        }

        // Sky reflection tint
        vec3 R = reflect(-V, N);
        float skyT = pow(clamp(R.y, 0.0, 1.0), 0.55);
        vec3 skyRefl = mix(uHorizonColor, uZenithColor, skyT);
        vec3 color = mix(waterBody, skyRefl, fresnel * 0.8);

        // Solar / lunar glitter path + horizon angle sparkle boost
        vec3 H = normalize(L + V);
        float ndh = max(0.0, dot(N, H));
        if (ndh > 0.01) {
          float specExp = mix(205.0, 52.0, clamp(uWeatherRoughness, 0.0, 1.0));
          float spec = pow(ndh, specExp) * (0.28 + 0.72 * rippleAtten);
          float broadSpec = pow(ndh, 22.0) * 0.22;
          color += uSunColor * (spec * 2.25 + broadSpec) * clamp(uSunIntensity * 0.48, 0.18, 1.55);
        }

        // Organic breaking surf foam along the beach edge + subtle offshore crest whitecaps
        float whitecap = rippleAtten > 0.01
          ? smoothstep(0.73, 0.96, r1 * 0.55 + r2 * 0.45) * (0.16 + uWeatherRoughness * 0.34) * rippleAtten
          : 0.0;
        float foam = whitecap;
        if (vShoreDist < 20.0) {
          float shoreWobble = sin(vWorldPos.z * 0.14) * 1.5 + cos(vWorldPos.z * 0.065) * 0.95;
          float effShoreDist = max(0.0, vShoreDist + shoreWobble * 0.38);
          float surfWave = sin(effShoreDist * 0.92 - uTime * 2.25);
          float shoreLineFoam = smoothstep(4.8, 0.0, effShoreDist) * (0.60 + 0.40 * surfWave);
          float surfBand = smoothstep(0.42, 0.91, surfWave) * smoothstep(13.8, 1.1, effShoreDist);
          float secondSwash = smoothstep(0.55, 0.95, sin(effShoreDist * 1.45 - uTime * 2.95 + 1.2)) * smoothstep(8.5, 0.8, effShoreDist);
          float crestFoam = smoothstep(0.18, 0.34, vNormalW.x * 0.6 + abs(vNormalW.z) * 0.4) * smoothstep(4.0, 18.0, vShoreDist) * 0.44;
          foam = clamp(shoreLineFoam + surfBand * 0.66 + secondSwash * 0.38 + crestFoam + whitecap, 0.0, 0.96);
        }
        vec3 foamColor = mix(uHorizonColor, vec3(0.97, 0.99, 1.0), 0.84);
        color = mix(color, foamColor, foam);

        // Exponential squared fog matching scene.fog
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(color, 1.0);
      }
    `,
    fog: false,
  });
}

export function createHighwayGantryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A1 ARTERIAL  ·  EXPRESS', 256, 54);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('MANUAL SHIFT ZONE  |  250 KM/H', 256, 94);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export function createStartGantryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  // Checkered left & right wing blocks
  const sq = 16;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 64; x += sq) {
      const white = ((x / sq + y / sq) | 0) % 2 === 0;
      ctx.fillStyle = white ? '#f8fafc' : '#090d16';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(512 - 64 + x, y, sq, sq);
    }
  }

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4;
  ctx.strokeRect(68, 8, 376, 112);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CLUTCHCRAFT GP · START / FINISH', 256, 55, 350);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('HYPERCAR · SUPERCAR · LUXURY GT', 256, 92, 350);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export function createCheckeredLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const white = ((x / sq + y / sq) | 0) % 2 === 0;
      ctx.fillStyle = white ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 4, anisotropyLimit: 4});
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Soft outer elliptical penumbra + denser underbody core for chassis blob shadow grounding
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  ctx.scale(0.84, 1.0);
  const outer = ctx.createRadialGradient(0, 0, 18, 0, 0, size * 0.48);
  outer.addColorStop(0.0, 'rgba(2, 6, 14, 0.84)');
  outer.addColorStop(0.38, 'rgba(2, 6, 14, 0.62)');
  outer.addColorStop(0.72, 'rgba(2, 6, 14, 0.24)');
  outer.addColorStop(1.0, 'rgba(2, 6, 14, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(0.82, 0.84);
  const core = ctx.createRadialGradient(0, 0, 8, 0, 0, size * 0.40);
  core.addColorStop(0.0, 'rgba(0, 0, 0, 0.45)');
  core.addColorStop(0.7, 'rgba(0, 0, 0, 0.20)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.40, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 2, anisotropyLimit: 2});
}

export type BarkTextureKind =
  | 'pine'
  | 'broadleaf'
  | 'palm'
  | 'desert'
  | 'snow_pine'
  | 'winter_bare'
  | 'saguaro';

export function createBarkTexture(
  kind: BarkTextureKind,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(
    kind === 'pine'
      ? 1101
      : kind === 'broadleaf'
        ? 2202
        : kind === 'palm'
          ? 3303
          : kind === 'saguaro'
            ? 5505
            : kind === 'snow_pine' || kind === 'winter_bare'
              ? 6606
              : 4404
  );

  const baseFill: Record<BarkTextureKind, string> = {
    pine: '#614431',
    broadleaf: '#6e6051',
    palm: '#826e5a',
    desert: '#7b6754',
    snow_pine: '#625852',
    winter_bare: '#6b6866',
    saguaro: '#567844',
  };
  ctx.fillStyle = baseFill[kind];
  ctx.fillRect(0, 0, size, size);

  if (kind === 'saguaro') {
    // Vertical pleated cactus ribs & subtle areole spine flecks
    const ribs = 16;
    const ribW = size / ribs;
    for (let r = 0; r < ribs; r++) {
      const rx = r * ribW;
      const g = ctx.createLinearGradient(rx, 0, rx + ribW, 0);
      g.addColorStop(0, '#3a542d');
      g.addColorStop(0.48, '#6e9455');
      g.addColorStop(1, '#3a542d');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, ribW, size);

      ctx.fillStyle = 'rgba(232, 224, 190, 0.7)';
      for (let y = 14 + (r % 2) * 16; y < size; y += 34) {
        ctx.fillRect(rx + ribW * 0.48, y, 2.5, 4);
      }
    }
  } else if (kind === 'palm') {
    for (let y = 0; y < size; y += 22) {
      ctx.fillStyle = 'rgba(30, 20, 12, 0.5)';
      ctx.fillRect(0, y, size, 6);
      ctx.fillStyle = 'rgba(176, 152, 124, 0.28)';
      ctx.fillRect(0, y + 6, size, 4);
    }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(38,26,16,0.32)' : 'rgba(156,136,112,0.24)';
      ctx.fillRect(rand() * size, rand() * size, 7, 2.5);
    }
  } else {
    for (let i = 0; i < 1100; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2.5 + rand() * 9;
      const h = 28 + rand() * 96;
      const dark = i % 3 === 0;
      if (dark) {
        ctx.fillStyle = 'rgba(18, 12, 8, 0.48)';
      } else if (kind === 'pine') {
        ctx.fillStyle =
          i % 5 === 0 ? 'rgba(124, 78, 48, 0.38)' : 'rgba(88, 56, 36, 0.34)';
      } else if (kind === 'snow_pine' || kind === 'winter_bare') {
        ctx.fillStyle =
          i % 4 === 0 ? 'rgba(218, 228, 240, 0.38)' : 'rgba(116, 120, 126, 0.32)';
      } else if (kind === 'desert') {
        ctx.fillStyle = 'rgba(154, 132, 108, 0.36)';
      } else {
        ctx.fillStyle =
          i % 7 === 0 ? 'rgba(88, 108, 66, 0.26)' : 'rgba(130, 114, 96, 0.3)';
      }
      ctx.fillRect(x, y, w, h);
    }
    if (kind === 'broadleaf' || kind === 'winter_bare') {
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = 'rgba(30, 24, 18, 0.35)';
        ctx.fillRect(rand() * size, rand() * size, 10 + rand() * 18, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 3,
    maxAnisotropy,
    anisotropyLimit: 6,
  });
}

export function createBarkBumpTexture(
  kind: BarkTextureKind,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(kind === 'palm' ? 511 : 612);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (kind === 'palm') {
    for (let y = 0; y < size; y += 14) {
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, y, size, 4);
      ctx.fillStyle = '#bdbdbd';
      ctx.fillRect(0, y + 4, size, 4);
    }
  } else {
    for (let i = 0; i < 520; i++) {
      const v = i % 2 === 0 ? 48 : 196;
      ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 5, 16 + rand() * 48);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: 3,
    maxAnisotropy,
    anisotropyLimit: 4,
  });
}

export type FoliageTextureKind =
  | 'pine'
  | 'broadleaf'
  | 'sakura'
  | 'palm'
  | 'desert'
  | 'snow_pine'
  | 'winter_bare'
  | 'saguaro'
  | 'bush';

export function createFoliageTexture(
  kind: FoliageTextureKind,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const seed =
    kind === 'pine'
      ? 101
      : kind === 'broadleaf'
        ? 202
        : kind === 'sakura'
          ? 606
          : kind === 'palm'
            ? 303
            : kind === 'bush'
              ? 505
              : 404;
  const rand = seededRand(seed);

  if (kind === 'pine') {
    // Rich conifer branchlet twigs covered in layered evergreen needles
    const twigs = [
      {x0: 256, y0: 496, x1: 256, y1: 36},
      {x0: 256, y0: 405, x1: 72, y1: 248},
      {x0: 256, y0: 405, x1: 440, y1: 248},
      {x0: 256, y0: 300, x1: 78, y1: 152},
      {x0: 256, y0: 300, x1: 434, y1: 152},
      {x0: 256, y0: 196, x1: 120, y1: 78},
      {x0: 256, y0: 196, x1: 392, y1: 78},
      {x0: 165, y0: 326, x1: 92, y1: 310},
      {x0: 347, y0: 326, x1: 420, y1: 310},
    ];
    ctx.lineCap = 'round';
    for (const t of twigs) {
      ctx.strokeStyle = '#3f2c1c';
      ctx.lineWidth = t.x0 === t.x1 ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0);
      ctx.lineTo(t.x1, t.y1);
      ctx.stroke();

      const steps = t.x0 === t.x1 ? 68 : 44;
      const baseAngle = Math.atan2(t.y1 - t.y0, t.x1 - t.x0);
      for (let i = 0; i < steps; i++) {
        const frac = i / steps;
        const bx = t.x0 + (t.x1 - t.x0) * frac;
        const by = t.y0 + (t.y1 - t.y0) * frac;
        for (const side of [-1, 1]) {
          for (let layer = 0; layer < 2; layer++) {
            const nAngle = baseAngle + side * (0.4 + rand() * 0.52);
            const len = (28 + rand() * 32) * (1.05 - frac * 0.34);
            const r = 20 + Math.floor(rand() * 30 + layer * 8);
            const g = 56 + Math.floor(rand() * 64 + frac * 22 + layer * 14);
            const b = 22 + Math.floor(rand() * 24);
            ctx.strokeStyle = `rgb(${r},${g},${b})`;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(nAngle) * len, by + Math.sin(nAngle) * len);
            ctx.stroke();
          }
        }
      }
    }
  } else if (kind === 'broadleaf' || kind === 'bush') {
    const isBush = kind === 'bush';
    // Fine woody twigs behind dense sunlit botanical leaves
    ctx.strokeStyle = '#473628';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [
      [256, 488, 256, 130],
      [256, 370, 122, 224],
      [256, 340, 390, 210],
      [256, 236, 154, 102],
      [256, 236, 358, 102],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    const leafCount = isBush ? 340 : 320;
    const maxRadius = isBush ? 210 : 214;
    for (let i = 0; i < leafCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.56) * maxRadius;
      const cx = 256 + Math.cos(angle) * dist;
      const cy = 248 + Math.sin(angle) * dist * 0.92;
      const len = (isBush ? 26 : 30) + rand() * 22;
      const wid = (isBush ? 14 : 16) + rand() * 11;
      const rot = angle + (rand() - 0.5) * 1.15;

      const shade = 1 - dist / (maxRadius * 1.35) + (rand() - 0.35) * 0.38;
      const r = Math.max(24, Math.min(130, Math.round(42 + shade * 52)));
      const g = Math.max(54, Math.min(182, Math.round(82 + shade * 78)));
      const b = Math.max(20, Math.min(78, Math.round(28 + shade * 30)));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      // Pointed botanical leaf silhouette
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(-len * 0.55, 0);
      ctx.quadraticCurveTo(-len * 0.1, -wid * 0.85, len * 0.58, 0);
      ctx.quadraticCurveTo(-len * 0.1, wid * 0.85, -len * 0.55, 0);
      ctx.closePath();
      ctx.fill();

      // Sunlit center midrib vein
      ctx.strokeStyle = `rgba(${Math.min(255, r + 32)},${Math.min(255, g + 36)},${Math.min(255, b + 14)},0.48)`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-len * 0.45, 0);
      ctx.lineTo(len * 0.48, 0);
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'sakura') {
    // Delicate dark cherry twigs behind luminous sakura blossom clusters
    ctx.strokeStyle = '#5c4048';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [
      [256, 490, 256, 126],
      [256, 372, 120, 224],
      [256, 342, 392, 212],
      [256, 236, 150, 98],
      [256, 236, 362, 100],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    const blossomCount = 340;
    const maxRadius = 216;
    for (let i = 0; i < blossomCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.54) * maxRadius;
      const cx = 256 + Math.cos(angle) * dist;
      const cy = 248 + Math.sin(angle) * dist * 0.92;
      const len = 24 + rand() * 20;
      const wid = 16 + rand() * 11;
      const rot = angle + (rand() - 0.5) * 1.3;

      const shade = 1 - dist / (maxRadius * 1.4) + (rand() - 0.3) * 0.35;
      const r = Math.max(226, Math.min(255, Math.round(234 + shade * 20)));
      const g = Math.max(150, Math.min(232, Math.round(166 + shade * 52)));
      const b = Math.max(182, Math.min(242, Math.round(196 + shade * 40)));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.52, wid * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 240, 246, 0.55)`;
      ctx.beginPath();
      ctx.arc(-len * 0.12, -wid * 0.1, wid * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'palm') {
    // Graceful pinnate palm frond with spine and 42 pairs of long leaflets
    const grad = ctx.createLinearGradient(256, 502, 256, 14);
    grad.addColorStop(0, '#5a6b32');
    grad.addColorStop(0.5, '#3b6e2c');
    grad.addColorStop(1, '#689c42');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 504);
    ctx.lineTo(256, 24);
    ctx.stroke();

    const pairs = 42;
    for (let i = 1; i <= pairs; i++) {
      const t = i / pairs;
      const y = 488 - t * 452;
      const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 224 + 22;
      for (const side of [-1, 1]) {
        const tipX = 256 + side * span;
        const tipY = y - 44 - (1 - t) * 32;
        const midX = 256 + side * span * 0.55;
        const midY = y - 28 - (1 - t) * 18;

        const g = 92 + Math.floor(t * 48 + rand() * 24);
        const r = 42 + Math.floor(t * 30 + rand() * 14);
        const b = 24 + Math.floor(rand() * 16);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.moveTo(256, y + 5);
        ctx.quadraticCurveTo(midX, midY - 6, tipX, tipY);
        ctx.quadraticCurveTo(midX, midY + 6, 256, y - 5);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (kind === 'snow_pine') {
    // Dark charcoal winter twigs laden with heavy snow & pale ice needles (ZERO green)
    const twigs = [
      {x0: 256, y0: 496, x1: 256, y1: 36},
      {x0: 256, y0: 405, x1: 72, y1: 248},
      {x0: 256, y0: 405, x1: 440, y1: 248},
      {x0: 256, y0: 300, x1: 78, y1: 152},
      {x0: 256, y0: 300, x1: 434, y1: 152},
      {x0: 256, y0: 196, x1: 120, y1: 78},
      {x0: 256, y0: 196, x1: 392, y1: 78},
    ];
    ctx.lineCap = 'round';
    for (const t of twigs) {
      ctx.strokeStyle = '#3f3b38';
      ctx.lineWidth = t.x0 === t.x1 ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0);
      ctx.lineTo(t.x1, t.y1);
      ctx.stroke();

      const steps = t.x0 === t.x1 ? 64 : 42;
      const baseAngle = Math.atan2(t.y1 - t.y0, t.x1 - t.x0);
      for (let i = 0; i < steps; i++) {
        const frac = i / steps;
        const bx = t.x0 + (t.x1 - t.x0) * frac;
        const by = t.y0 + (t.y1 - t.y0) * frac;
        for (const side of [-1, 1]) {
          const nAngle = baseAngle + side * (0.4 + rand() * 0.52);
          const len = (26 + rand() * 30) * (1.05 - frac * 0.34);
          // Charcoal-slate shaded under-needle + bright frost snow needles on top
          const isSnowLayer = rand() > 0.22;
          const r = isSnowLayer ? 210 + Math.floor(rand() * 44) : 74 + Math.floor(rand() * 28);
          const g = isSnowLayer ? 222 + Math.floor(rand() * 32) : 82 + Math.floor(rand() * 28);
          const b = isSnowLayer ? 236 + Math.floor(rand() * 19) : 94 + Math.floor(rand() * 30);
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = isSnowLayer ? 4.2 : 3.0;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(nAngle) * len, by + Math.sin(nAngle) * len);
          ctx.stroke();
        }
      }
    }
  } else if (kind === 'winter_bare') {
    // Bare dark winter twigs dusted with crisp white rime frost (ZERO leaves or green)
    ctx.strokeStyle = '#47423e';
    ctx.lineCap = 'round';
    const branches = [
      [256, 496, 256, 110, 7],
      [256, 390, 112, 220, 5],
      [256, 360, 398, 198, 5],
      [256, 250, 148, 102, 4],
      [256, 230, 368, 92, 4],
      [168, 285, 92, 168, 3],
      [340, 265, 418, 152, 3],
    ];
    for (const [x0, y0, x1, y1, lw] of branches) {
      ctx.strokeStyle = '#4a4542';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Thin snow/frost ribbon along top side of twig
      ctx.strokeStyle = 'rgba(232, 242, 252, 0.85)';
      ctx.lineWidth = Math.max(1.5, lw * 0.45);
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 2);
      ctx.lineTo(x1, y1 - 2);
      ctx.stroke();
    }
  } else if (kind === 'saguaro') {
    ctx.fillStyle = '#5e7e46';
    ctx.beginPath();
    ctx.arc(256, 256, 200, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Arid desert dry chaparral / creosote scrub: tan woody twigs + dusty ochre-khaki sprigs (NO forest green)
    ctx.strokeStyle = '#63503e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 472);
    ctx.lineTo(256, 220);
    ctx.moveTo(256, 336);
    ctx.lineTo(138, 190);
    ctx.moveTo(256, 310);
    ctx.lineTo(374, 174);
    ctx.stroke();

    for (let i = 0; i < 240; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.58) * 184;
      const cx = 256 + Math.cos(angle) * dist;
      const cy = 244 + Math.sin(angle) * dist * 0.88;
      const base = 132 + Math.floor(rand() * 48);
      const r = base;
      const g = Math.floor(base * 0.86);
      const b = Math.floor(base * 0.56);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        8 + rand() * 10,
        4 + rand() * 6,
        rand() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {
    isColor: true,
    maxAnisotropy,
    anisotropyLimit: 8,
  });
}

export function createLicensePlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 18, 48);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 125, 45);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('XR 482A', 72, 25);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 2, anisotropyLimit: 2});
}

export function createHeadlightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Wide low-beam ambient road wash
  const wideGrad = ctx.createRadialGradient(128, 224, 10, 128, 126, 124);
  wideGrad.addColorStop(0.0, 'rgba(255, 249, 232, 0.56)');
  wideGrad.addColorStop(0.45, 'rgba(232, 242, 255, 0.24)');
  wideGrad.addColorStop(1.0, 'rgba(220, 235, 255, 0.0)');
  ctx.fillStyle = wideGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Twin crisp LED projector cores (left + right beam hotspots)
  for (const cx of [86, 170]) {
    ctx.save();
    ctx.translate(cx, 152);
    ctx.scale(0.58, 1.38);
    const beam = ctx.createRadialGradient(0, 44, 4, 0, 0, 84);
    beam.addColorStop(0.0, 'rgba(255, 252, 240, 0.88)');
    beam.addColorStop(0.35, 'rgba(244, 248, 255, 0.44)');
    beam.addColorStop(0.75, 'rgba(210, 230, 255, 0.14)');
    beam.addColorStop(1.0, 'rgba(200, 225, 255, 0.0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 4, anisotropyLimit: 4});
}

export function createTireSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
    [64, 66, 56, 0.42],
    [48, 58, 38, 0.34],
    [82, 60, 36, 0.32],
    [62, 46, 34, 0.30],
    [64, 78, 34, 0.24],
  ];
  for (const [cx, cy, r, a] of puffs) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.55, `rgba(245, 248, 252, ${(a * 0.48).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(240, 245, 250, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 2, anisotropyLimit: 2});
}

export function createSkidMarkTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Outer feathered rubber edge + twin shoulder tread bands
  const latGrad = ctx.createLinearGradient(0, 0, size, 0);
  latGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  latGrad.addColorStop(0.16, 'rgba(255,255,255,0.88)');
  latGrad.addColorStop(0.38, 'rgba(255,255,255,0.62)');
  latGrad.addColorStop(0.50, 'rgba(255,255,255,0.44)');
  latGrad.addColorStop(0.62, 'rgba(255,255,255,0.62)');
  latGrad.addColorStop(0.84, 'rgba(255,255,255,0.88)');
  latGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = latGrad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 4, anisotropyLimit: 4});
}

export function createStopSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const drawOctagon = (radius: number) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;
      const x = 128 + Math.cos(angle) * radius;
      const y = 128 + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Outer white reflective rim
  drawOctagon(120);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Inner highway red octagon
  drawOctagon(109);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  // Crisp highway gothic-style STOP text
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Inter", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 128, 132);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 4, anisotropyLimit: 4});
}

export function createRoadStopTextTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.font = '900 84px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  return configureWorldTexture(tex, {isColor: true, maxAnisotropy: 4, anisotropyLimit: 4});
}

export function createCarbonWeaveTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const diag = (ix + iy) % 4;
      const isWarp = diag < 2;
      const grad = isWarp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);
      if (isWarp) {
        grad.addColorStop(0, '#1e222a');
        grad.addColorStop(0.5, '#3b4250');
        grad.addColorStop(1, '#161920');
      } else {
        grad.addColorStop(0, '#12151b');
        grad.addColorStop(0.5, '#2a303b');
        grad.addColorStop(1, '#101217');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createPerforatedLeatherTexture(
  perforated = false,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Neutral bright-grey base so material.color tints leather cleanly across dark/tan/cream
  ctx.fillStyle = '#dadde2';
  ctx.fillRect(0, 0, size, size);

  let seed = perforated ? 719 : 313;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Fine natural leather pebble grain
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const shade = Math.floor(204 + rand() * 38);
    ctx.fillStyle = `rgb(${shade},${shade},${shade + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  if (perforated) {
    ctx.fillStyle = 'rgba(28, 32, 38, 0.58)';
    for (let y = 4; y < size; y += 8) {
      const offset = ((y / 8) | 0) % 2 === 0 ? 0 : 4;
      for (let x = 4 + offset; x < size; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBrushedMetalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f7785';
  ctx.fillRect(0, 0, size, size);

  let seed = 991;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const v = Math.floor(104 + rand() * 44);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBurlWalnutTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich bookmatched open-pore burl walnut base
  ctx.fillStyle = '#3b1e0f';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.085) * 16 + Math.cos(y * 0.032) * 9;
    const tone = Math.sin(y * 0.145 + wave * 0.085);
    const amber = Math.max(0, Math.cos(y * 0.065 - 0.5)) * 18;
    const r = Math.max(24, Math.min(132, Math.round(74 + tone * 30 + amber)));
    const g = Math.max(12, Math.min(76, Math.round(39 + tone * 17 + amber * 0.55)));
    const b = Math.max(7, Math.min(42, Math.round(19 + tone * 9 + amber * 0.2)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);
  }

  let seed = 557;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 56; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 10 + rand() * 28;
    const ry = 4 + rand() * 11;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(218, 160, 96, 0.22)' : 'rgba(22, 9, 4, 0.42)';
    ctx.lineWidth = i % 3 === 0 ? 1.2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle satin yacht-marquetry silver/maple pinstripe bands near upper & lower veneer borders
  for (const py of [14, size - 16]) {
    ctx.fillStyle = 'rgba(232, 204, 162, 0.42)';
    ctx.fillRect(0, py, size, 2);
    ctx.fillStyle = 'rgba(18, 8, 4, 0.55)';
    ctx.fillRect(0, py + 2, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Haute horology guilloche & engine-turned perlage metal texture
 * for hypercar machined titanium bridges.
 */
export function createGuillocheMetalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Uniform satin titanium base so U/V tile repeats have zero blocky edge seams
  ctx.fillStyle = '#aeb9c7';
  ctx.fillRect(0, 0, size, size);

  // Seamless periodic Côtes de Genève vertical brushed ribbons (16px period divides 256 cleanly)
  const bandW = 16;
  for (let x = 0; x < size; x += bandW) {
    const grad = ctx.createLinearGradient(x, 0, x + bandW, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.14)');
    grad.addColorStop(0.48, 'rgba(226,232,240,0.03)');
    grad.addColorStop(0.52, 'rgba(30,41,59,0.10)');
    grad.addColorStop(1, 'rgba(255,255,255,0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, bandW, size);
  }

  // Subtle horizontal fine satin hairlines (periodic across tile boundary)
  for (let y = 0; y < size; y += 2) {
    const alpha = ((y * 13) % 7) * 0.008 + 0.015;
    ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Ultra-fine watchmaker perlage arcs wrapped cleanly on 32px periodic grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 0.85;
  for (let y = 0; y <= size; y += 32) {
    const off = ((y / 32) | 0) % 2 === 0 ? 0 : 16;
    for (let x = off - 32; x <= size + 32; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 13.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Illuminated bespoke coachbuilt Crystal Gallery ribbon-wave artwork texture.
 */
export function createCrystalGalleryTexture(
  accentHex = '#38bdf8',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#090e18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sculptural flowing golden-champagne & ice-silver silk ribbons behind glass
  for (let layer = 0; layer < 9; layer++) {
    const t = layer / 8;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const u = x / w;
      const wave =
        Math.sin(u * Math.PI * 3.2 + layer * 0.42) * (20 + Math.sin(u * Math.PI) * 14) +
        Math.cos(u * Math.PI * 5.0 - layer * 0.3) * 7;
      const y = h * 0.52 + (t - 0.5) * 30 + wave * 0.55;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const strokeGrad = ctx.createLinearGradient(0, 0, w, 0);
    strokeGrad.addColorStop(0, 'rgba(245, 208, 138, 0.14)');
    strokeGrad.addColorStop(0.38, '#f5d08a');
    strokeGrad.addColorStop(0.68, accentHex);
    strokeGrad.addColorStop(1, 'rgba(226, 232, 240, 0.18)');
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = 2.6 - Math.abs(t - 0.5) * 1.4;
    ctx.stroke();
  }

  // Subtle luminous dust specks inside gallery showcase
  let seed = 883;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = `rgba(248, 250, 252, ${0.18 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 0.7 + rand() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createLeatherBumpTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const v = Math.floor(96 + rand() * 88);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(x + rand() * 1.4, y + rand() * 1.4, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createKnurledMetalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#707884';
  ctx.fillRect(0, 0, size, size);

  const step = 8;
  for (let i = -size; i < size * 2; i += step) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15,20,28,0.45)';
    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSpeakerMeshTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c434f';
  ctx.fillRect(0, 0, size, size);

  // Brushed aluminum outer ring
  ctx.strokeStyle = '#9aa3b2';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  // Inner acoustic mesh circle
  ctx.fillStyle = '#181c24';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.40, 0, Math.PI * 2);
  ctx.fill();

  // Concentric Fibonacci-like speaker perforations
  ctx.fillStyle = '#07090d';
  for (let r = 10; r < size * 0.38; r += 9) {
    const count = Math.max(6, Math.round((2 * Math.PI * r) / 9));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(
        size / 2 + Math.cos(a) * r,
        size / 2 + Math.sin(a) * r,
        2.3,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createShiftGatePlateTexture(
  accentHex = '#38bdf8',
  maxAnisotropy = 4,
  layout: ShifterLayoutSpec = getShifterLayoutByFamily('bottom_right_6')
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Satin machined billet aluminum gradient
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#6e7887');
  bg.addColorStop(0.45, '#a4aebf');
  bg.addColorStop(1, '#586170');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine CNC horizontal milling lines
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle =
      y % 4 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(0, y, size, 1);
  }

  // Chamfered outer perimeter bevel
  ctx.strokeStyle = 'rgba(15,23,42,0.48)';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, size - 24, size - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  const toPxX = (xM: number) => (0.5 + xM / SHIFTER_PLATE_WIDTH_M) * size;
  const toPxY = (zM: number) => (0.5 + zM / SHIFTER_PLATE_DEPTH_M) * size;
  const colInfos = layout.columns.map((c) => ({
    ...c,
    px: toPxX(c.x3d),
  }));
  const topY = toPxY(SHIFTER_ROW_TOP);
  const midY = toPxY(0);
  const botY = toPxY(SHIFTER_ROW_BOT);
  const minPx = colInfos[0].px;
  const maxPx = colInfos[colInfos.length - 1].px;
  const slotWidth = colInfos.length >= 5 ? 24 : 28;
  const halfSlot = slotWidth * 0.5 + 1;

  // Subtle crimson lockout dog-leg surround for whichever half holds Reverse
  for (const col of colInfos) {
    if (col.top === -1) {
      ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
      ctx.fillRect(col.px - 24, topY - 22, 48, midY - topY + 34);
    }
    if (col.bottom === -1) {
      ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
      ctx.fillRect(col.px - 24, midY - 12, 48, botY - midY + 34);
    }
  }

  // Machined H-gate dark recesses (neutral crossbar + occupied vertical legs)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = slotWidth;

  ctx.beginPath();
  ctx.moveTo(minPx, midY);
  ctx.lineTo(maxPx, midY);
  for (const col of colInfos) {
    const startY = col.top !== null ? topY : midY;
    const endY = col.bottom !== null ? botY : midY;
    ctx.moveTo(col.px, startY);
    ctx.lineTo(col.px, endY);
  }
  ctx.stroke();

  // Inner metallic chamfer bevel along each active slot wall
  ctx.lineWidth = 2;
  for (const col of colInfos) {
    const startY = col.top !== null ? topY : midY;
    const endY = col.bottom !== null ? botY : midY;
    const hasRev = col.top === -1 || col.bottom === -1;
    ctx.strokeStyle = hasRev
      ? 'rgba(248, 113, 113, 0.52)'
      : 'rgba(226, 232, 240, 0.36)';
    ctx.strokeRect(
      col.px - halfSlot,
      startY - halfSlot,
      halfSlot * 2,
      endY - startY + halfSlot * 2
    );
  }

  // Crisp engraved numerals directly aligned over each active slot
  const fontPx = colInfos.length >= 5 ? 26 : 31;
  ctx.font = `800 ${fontPx}px "Oxanium", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const col of colInfos) {
    if (col.top !== null) {
      const label = col.top === -1 ? 'R' : String(col.top);
      const y = topY - 48;
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillText(label, col.px, y + 2);
      ctx.fillStyle = col.top === -1 ? '#b91c1c' : '#0f172a';
      ctx.fillText(label, col.px, y);
    }
    if (col.bottom !== null) {
      const label = col.bottom === -1 ? 'R' : String(col.bottom);
      const y = botY + 50;
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillText(label, col.px, y + 2);
      ctx.fillStyle = col.bottom === -1 ? '#b91c1c' : '#0f172a';
      ctx.fillText(label, col.px, y);
    }
  }

  // Accent center pip on Neutral rest column
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(toPxX(layout.neutralX3d), midY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createShiftGateAOTexture(
  maxAnisotropy = 4,
  layout: ShifterLayoutSpec = getShifterLayoutByFamily('bottom_right_6')
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#6e6e6e';
  ctx.lineWidth = 12;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const toPxX = (xM: number) => (0.5 + xM / SHIFTER_PLATE_WIDTH_M) * size;
  const toPxY = (zM: number) => (0.5 + zM / SHIFTER_PLATE_DEPTH_M) * size;
  const colInfos = layout.columns.map((c) => ({
    ...c,
    px: toPxX(c.x3d),
  }));
  const topY = toPxY(SHIFTER_ROW_TOP);
  const midY = toPxY(0);
  const botY = toPxY(SHIFTER_ROW_BOT);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(28, 28, 28, 0.55)';
  ctx.lineWidth = colInfos.length >= 5 ? 20 : 24;
  ctx.beginPath();
  ctx.moveTo(colInfos[0].px, midY);
  ctx.lineTo(colInfos[colInfos.length - 1].px, midY);
  for (const col of colInfos) {
    const startY = col.top !== null ? topY : midY;
    const endY = col.bottom !== null ? botY : midY;
    ctx.moveTo(col.px, startY);
    ctx.lineTo(col.px, endY);
  }
  ctx.stroke();

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = colInfos.length >= 5 ? 12 : 14;
  ctx.stroke();

  for (const bx of [20, 236]) {
    for (const by of [20, 236]) {
      const grad = ctx.createRadialGradient(bx, by, 2, bx, by, 14);
      grad.addColorStop(0, 'rgba(30,30,30,0.8)');
      grad.addColorStop(1, 'rgba(240,240,240,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.channel = 0;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createShiftKnobCapTexture(
  accentHex = '#ef4444',
  maxAnisotropy = 4,
  layout: ShifterLayoutSpec = getShifterLayoutByFamily('bottom_right_6')
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const rad = ctx.createRadialGradient(cx, cy - 18, 12, cx, cy, 124);
  rad.addColorStop(0, '#222936');
  rad.addColorStop(0.84, '#0c1018');
  rad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  const count = layout.columns.length;
  const halfSpan = count <= 3 ? 48 : count === 4 ? 60 : 68;
  const xs = layout.columns.map((_, idx) =>
    count <= 1 ? cx : cx + ((idx / (count - 1)) * 2 - 1) * halfSpan
  );

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = count >= 5 ? 5 : 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xs[0], cy);
  ctx.lineTo(xs[xs.length - 1], cy);
  for (let i = 0; i < count; i++) {
    const col = layout.columns[i];
    const startY = col.top !== null ? 88 : cy;
    const endY = col.bottom !== null ? 168 : cy;
    ctx.moveTo(xs[i], startY);
    ctx.lineTo(xs[i], endY);
  }
  ctx.stroke();

  ctx.font = `800 ${count >= 5 ? 22 : 25}px "Oxanium", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const col = layout.columns[i];
    if (col.top !== null) {
      ctx.fillStyle = col.top === -1 ? accentHex : '#f8fafc';
      ctx.fillText(col.top === -1 ? 'R' : String(col.top), xs[i], 58);
    }
    if (col.bottom !== null) {
      ctx.fillStyle = col.bottom === -1 ? accentHex : '#f8fafc';
      ctx.fillText(col.bottom === -1 ? 'R' : String(col.bottom), xs[i], 198);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createRearviewReflectionTexture(
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Subtle tinted sky/horizon/road behind cabin for auto-dimming mirror realism
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#1e3a5f');
  sky.addColorStop(0.52, '#6485a8');
  sky.addColorStop(0.56, '#232832');
  sky.addColorStop(1.0, '#12151c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle receding lane perspective stripes in mirror
  ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.beginPath();
  ctx.moveTo(128, 54);
  ctx.lineTo(106, h);
  ctx.lineTo(112, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(128, 54);
  ctx.lineTo(148, h);
  ctx.lineTo(142, h);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export type SeatStitchStyle =
  | 'quilted_diamond'
  | 'ribbed_sport'
  | 'bolster'
  | 'smooth_nappa';

export interface SeatPBRTextureSet {
  colorMap: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function fract(x: number): number {
  return x - Math.floor(x);
}

/**
 * Generates a tileable 2D Worley/Voronoi organic leather pebble grain field in [0, 1].
 */
function sampleTileableLeatherPebbleGrid(size: number, seed: number): Float32Array {
  const cells = 38;
  const fx = new Float32Array(cells * cells);
  const fy = new Float32Array(cells * cells);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < cells * cells; i++) {
    fx[i] = 0.14 + rand() * 0.72;
    fy[i] = 0.14 + rand() * 0.72;
  }

  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cells;
    const iy = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells;
      const ix = Math.floor(gx);

      let d1Sq = 99;
      let d2Sq = 99;
      for (let oy = -1; oy <= 1; oy++) {
        const cy = (iy + oy + cells) % cells;
        for (let ox = -1; ox <= 1; ox++) {
          const cx = (ix + ox + cells) % cells;
          const idx = cy * cells + cx;
          const px = ix + ox + fx[idx];
          const py = iy + oy + fy[idx];
          const dx = px - gx;
          const dy = py - gy;
          const dSq = dx * dx + dy * dy;
          if (dSq < d1Sq) {
            d2Sq = d1Sq;
            d1Sq = dSq;
          } else if (dSq < d2Sq) {
            d2Sq = dSq;
          }
        }
      }

      const d1 = Math.sqrt(d1Sq);
      const d2 = Math.sqrt(d2Sq);
      const edgeGap = d2 - d1;
      // Fine rounded calfskin pebbles separated by natural dermis micro-creases
      const pebble = smoothstepRange(0.03, 0.34, edgeGap) * (1.0 - 0.24 * d1Sq);
      const microRipple =
        0.035 *
        Math.sin((x / size) * Math.PI * 2 * 24 + Math.cos((y / size) * Math.PI * 2 * 16)) *
        Math.cos((y / size) * Math.PI * 2 * 26);
      out[y * size + x] = clamp01(0.36 + pebble * 0.56 + microRipple);
    }
  }
  return out;
}

/**
 * Converts a continuous heightfield [0, 1] into a wrapping OpenGL tangent-space
 * normal map (`THREE.NoColorSpace`) using central differences.
 */
export function buildNormalMapFromHeightfield(
  heights: Float32Array,
  size: number,
  slopeStrength = 4.0,
  maxAnisotropy = 4
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const hL = heights[y * size + xm];
      const hR = heights[y * size + xp];
      const hD = heights[ym * size + x];
      const hU = heights[yp * size + x];

      const dx = (hR - hL) * 0.5 * slopeStrength;
      const dy = (hU - hD) * 0.5 * slopeStrength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round((nx * invLen * 0.5 + 0.5) * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * invLen * 0.5 + 0.5) * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * invLen * 0.5 + 0.5) * 255)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds matched PBR maps (sRGB colorMap, linear tangent-space normalMap, linear roughnessMap)
 * simulating luxury automotive seat leather grain, diamond quilting / sport ribbing,
 * micro-perforations, and raised stitched seam threads.
 */
export function createSeatLeatherPBRMaps(
  style: SeatStitchStyle,
  maxAnisotropy = 4
): SeatPBRTextureSet {
  const size = 256;
  const seedMap: Record<SeatStitchStyle, number> = {
    quilted_diamond: 4099,
    ribbed_sport: 6197,
    bolster: 8111,
    smooth_nappa: 9341,
  };
  const pebble = sampleTileableLeatherPebbleGrid(size, seedMap[style]);

  const heights = new Float32Array(size * size);
  const colorData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const grain = pebble[idx];

      let h = 0.48 + (grain - 0.5) * 0.14;
      let albedoLum = 0.87 + (grain - 0.5) * 0.09;
      let rough = 0.62 + (1.0 - grain) * 0.22;
      let stitchMask = 0;
      let seamShade = 0;
      let perfPit = 0;

      if (style === 'quilted_diamond') {
        const k = 3.0; // integer tiling for seamless edges
        const a = (u + v) * k;
        const b = (u - v + 4.0) * k;
        const fa = fract(a);
        const fb = fract(b);
        const da = Math.abs(fa - 0.5);
        const db = Math.abs(fb - 0.5);
        const dLine = Math.min(da, db);

        // Padded diamond pillow swell + pinched leather seam fold
        const dome = Math.pow(
          Math.max(0, Math.sin(Math.PI * fa) * Math.sin(Math.PI * fb)),
          0.42
        );
        const seamDitch = 1.0 - smoothstepRange(0.008, 0.058, dLine);
        h = 0.42 + dome * 0.34 + (grain - 0.5) * 0.10 - seamDitch * 0.22;
        seamShade = seamDitch * 0.24;

        // Angled thread stitches running along whichever diagonal seam is closer
        const along = da < db ? b : a;
        const dashPhase = fract(along * 9.0);
        const dashBell = Math.sin(Math.PI * dashPhase);
        const threadCore =
          (1.0 - smoothstepRange(0.006, 0.017, dLine)) *
          smoothstepRange(0.28, 0.72, dashBell);
        stitchMask = threadCore;

        // Subtle ventilated center micro-perforations inside each diamond pillow
        const pPhaseA = fract(a * 4.0) - 0.5;
        const pPhaseB = fract(b * 4.0) - 0.5;
        const perfDist = Math.hypot(pPhaseA, pPhaseB);
        const innerZone = smoothstepRange(0.08, 0.18, dLine);
        const perfHole = (1.0 - smoothstepRange(0.06, 0.14, perfDist)) * innerZone;
        perfPit = perfHole;
        h -= perfHole * 0.12;
        albedoLum -= perfHole * 0.18;
        rough += perfHole * 0.24;
      } else if (style === 'ribbed_sport') {
        const ribs = 4.0;
        const fv = fract(v * ribs);
        const ribDist = Math.min(fv, 1.0 - fv);
        const ribDome = Math.pow(Math.max(0, Math.sin(Math.PI * fv)), 0.38);
        const ribDitch = 1.0 - smoothstepRange(0.008, 0.065, ribDist);

        // Twin vertical French-stitch bolster seams near left/right panel margins
        const seamDistL = Math.abs(u - 0.09);
        const seamDistR = Math.abs(u - 0.91);
        const seamTwinL = Math.min(Math.abs(u - 0.072), Math.abs(u - 0.108));
        const seamTwinR = Math.min(Math.abs(u - 0.892), Math.abs(u - 0.928));
        const borderDitch =
          (1.0 - smoothstepRange(0.01, 0.045, Math.min(seamDistL, seamDistR))) * 0.75;

        h = 0.44 + ribDome * 0.28 + (grain - 0.5) * 0.11 - Math.max(ribDitch, borderDitch) * 0.20;
        seamShade = Math.max(ribDitch, borderDitch) * 0.22;

        // Horizontal stitches in rib valleys + vertical twin stitches along panel margins
        const hDash = Math.sin(Math.PI * fract(u * 26.0));
        const hThread =
          (1.0 - smoothstepRange(0.006, 0.016, ribDist)) *
          smoothstepRange(0.28, 0.72, hDash);
        const vDash = Math.sin(Math.PI * fract(v * 28.0));
        const vThread =
          (1.0 - smoothstepRange(0.005, 0.013, Math.min(seamTwinL, seamTwinR))) *
          smoothstepRange(0.28, 0.72, vDash);
        stitchMask = Math.max(hThread, vThread);

        // Perforated Alcantara-style center zone between twin seams
        if (u > 0.15 && u < 0.85) {
          const pu = fract(u * 24.0) - 0.5;
          const pv = fract(v * 24.0 + (Math.floor(u * 24.0) % 2) * 0.5) - 0.5;
          const hole =
            (1.0 - smoothstepRange(0.11, 0.22, Math.hypot(pu, pv))) *
            smoothstepRange(0.08, 0.16, ribDist);
          perfPit = hole;
          h -= hole * 0.09;
          albedoLum -= hole * 0.14;
          rough += hole * 0.20;
        }
      } else if (style === 'bolster') {
        // Seat bolster leather: fine Nappa grain + crisp twin-needle French seam edge
        const seamCenter = Math.min(Math.abs(u - 0.14), Math.abs(u - 0.86));
        const twinDist = Math.min(
          Math.abs(u - 0.118),
          Math.abs(u - 0.162),
          Math.abs(u - 0.838),
          Math.abs(u - 0.882)
        );
        const seamChannel = 1.0 - smoothstepRange(0.006, 0.036, seamCenter);
        const creaseWave =
          0.022 * Math.sin(v * Math.PI * 2 * 3 + u * 2.1) * (1.0 - seamChannel);
        h = 0.48 + (grain - 0.5) * 0.13 + creaseWave - seamChannel * 0.16;
        seamShade = seamChannel * 0.18;

        const vDash = Math.sin(Math.PI * fract(v * 30.0));
        stitchMask =
          (1.0 - smoothstepRange(0.004, 0.012, twinDist)) *
          smoothstepRange(0.26, 0.74, vDash);
      } else {
        // Seam-free fine Italian Nappa calfskin grain for dash cowl, door cards & console trim
        const suppleWave =
          0.024 * Math.sin(v * Math.PI * 2 * 2 + Math.cos(u * Math.PI * 2 * 2));
        h = 0.49 + (grain - 0.5) * 0.24 + suppleWave;
      }

      // Apply stitch bead relief, stitch thread luminance & matte roughness contrast
      h = clamp01(h + stitchMask * 0.21);
      albedoLum = clamp01(albedoLum * (1.0 - seamShade) + stitchMask * 0.22);
      rough = clamp01(rough * (1.0 - stitchMask * 0.25) + seamShade * 0.35);

      // Baked ambient occlusion: dermis grain valleys + deep seam ditches + perforation holes
      const ao = clamp01(
        0.84 + (grain - 0.5) * 0.28 - seamShade * 1.65 - perfPit * 0.45 + stitchMask * 0.10
      );

      heights[idx] = h;

      const c = Math.round(albedoLum * 255);
      const rVal = Math.round(rough * 255);
      const aoVal = Math.round(ao * 255);
      const pIdx = idx * 4;
      colorData[pIdx] = c;
      colorData[pIdx + 1] = c;
      colorData[pIdx + 2] = Math.min(255, c + 2);
      colorData[pIdx + 3] = 255;

      roughData[pIdx] = rVal;
      roughData[pIdx + 1] = rVal;
      roughData[pIdx + 2] = rVal;
      roughData[pIdx + 3] = 255;

      aoData[pIdx] = aoVal;
      aoData[pIdx + 1] = aoVal;
      aoData[pIdx + 2] = aoVal;
      aoData[pIdx + 3] = 255;
    }
  }

  const colorMap = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.generateMipmaps = true;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.needsUpdate = true;

  const roughMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughMap.colorSpace = THREE.NoColorSpace;
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.magFilter = THREE.LinearFilter;
  roughMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughMap.generateMipmaps = true;
  roughMap.anisotropy = Math.min(8, maxAnisotropy);
  roughMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.channel = 0;
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.generateMipmaps = true;
  aoMap.anisotropy = Math.min(8, maxAnisotropy);
  aoMap.needsUpdate = true;

  const slopeStrength =
    style === 'smooth_nappa' ? 3.2 : style === 'bolster' ? 3.8 : 4.8;
  const normalMap = buildNormalMapFromHeightfield(heights, size, slopeStrength, maxAnisotropy);

  const repeatX = style === 'smooth_nappa' ? 4.5 : style === 'bolster' ? 2 : 1.5;
  const repeatY = style === 'smooth_nappa' ? 4.5 : style === 'bolster' ? 3 : 2.2;
  colorMap.repeat.set(repeatX, repeatY);
  roughMap.repeat.set(repeatX, repeatY);
  normalMap.repeat.set(repeatX, repeatY);
  aoMap.repeat.set(repeatX, repeatY);

  return {colorMap, normalMap, roughnessMap: roughMap, aoMap};
}

/**
 * Procedural radial cross-drilled & J-hook slotted brake rotor texture.
 * Designed for circular RingGeometry / planar rotor faces with polar UVs
 * or cylindrical projection where u/v map centered around (0.5, 0.5).
 */
export function createBrakeRotorTexture(): THREE.CanvasTexture {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.49;

  // Metallic steel disc with subtle radial thermal heat-tempering gradient on swept track
  const baseGrad = ctx.createRadialGradient(cx, cy, maxR * 0.42, cx, cy, maxR);
  baseGrad.addColorStop(0, '#6e7782');
  baseGrad.addColorStop(0.28, '#9aa4b0');
  baseGrad.addColorStop(0.68, '#b4bec9');
  baseGrad.addColorStop(0.92, '#8d96a4');
  baseGrad.addColorStop(1, '#5d6672');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine concentric machine-turned pad scoring grooves
  for (let r = maxR * 0.45; r < maxR * 0.985; r += 2.0) {
    const tone = 148 + Math.round(Math.sin(r * 0.95) * 20 + Math.cos(r * 0.37) * 8);
    ctx.strokeStyle = `rgb(${tone}, ${tone + 3}, ${tone + 8})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Two-piece dark anodized aluminum rotor bell hat with chamfered rim
  const hatGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, maxR * 0.44);
  hatGrad.addColorStop(0, '#131924');
  hatGrad.addColorStop(0.76, '#242f40');
  hatGrad.addColorStop(0.92, '#3b485c');
  hatGrad.addColorStop(1, '#171f2b');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // Floating bell-to-disc titanium bobbins along hat perimeter
  for (let b = 0; b < 10; b++) {
    const ba = (b / 10) * Math.PI * 2;
    const bx = cx + Math.cos(ba) * maxR * 0.405;
    const by = cy + Math.sin(ba) * maxR * 0.405;
    ctx.fillStyle = '#0b1018';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Swept directional gas-evacuation slots + beveled cross-drilled cooling ports
  const spokes = 12;
  for (let s = 0; s < spokes; s++) {
    const baseA = (s / spokes) * Math.PI * 2;
    ctx.strokeStyle = '#18212f';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(baseA) * maxR * 0.49, cy + Math.sin(baseA) * maxR * 0.49);
    ctx.quadraticCurveTo(
      cx + Math.cos(baseA + 0.08) * maxR * 0.72,
      cy + Math.sin(baseA + 0.08) * maxR * 0.72,
      cx + Math.cos(baseA + 0.19) * maxR * 0.95,
      cy + Math.sin(baseA + 0.19) * maxR * 0.95
    );
    ctx.stroke();

    // 4 staggered cross-drilled holes with subtle chamfer highlight ring
    const holeStartA = baseA + 0.21;
    for (let h = 0; h < 4; h++) {
      const hr = maxR * (0.53 + h * 0.115);
      const ha = holeStartA + h * 0.075;
      const hx = cx + Math.cos(ha) * hr;
      const hy = cy + Math.sin(ha) * hr;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.38)';
      ctx.beginPath();
      ctx.arc(hx, hy, 4.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b111b';
      ctx.beginPath();
      ctx.arc(hx, hy, 2.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural performance tire tread & sidewall micro-relief bump/roughness map.
 */
export function createTireSidewallTexture(): THREE.CanvasTexture {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, size, size);

  // Circumferential asymmetric rain-evacuation grooves + angled lateral performance tread sipes
  for (const gx of [size * 0.26, size * 0.44, size * 0.56, size * 0.74]) {
    ctx.fillStyle = '#07090c';
    ctx.fillRect(gx - 3, 0, 6, size);
  }

  for (let y = 0; y < size; y += 18) {
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, y, size, 3);
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 4.5;
    for (let x = -36; x < size + 36; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16, y + 13);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 36, y);
      ctx.lineTo(x + 20, y + 13);
      ctx.stroke();
    }
  }

  // Molded outer shoulder rib & subtle sidewall compound grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(0, 0, size, 4);
  ctx.fillRect(0, size - 6, size, 4);

  for (let i = 0; i < 1100; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.11)';
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural chopped forged carbon composite texture (atelier hypercar style)
 * with anisotropic shard reflections for hypercar aero splitters & console trim.
 */
export function createForgedCarbonTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b212c';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 280; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const w = 8 + rand() * 22;
    const h = 4 + rand() * 11;
    const angle = rand() * Math.PI;
    const shade = Math.round(32 + rand() * 78);

    // Tile across edges for seamless wrapping
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.save();
        ctx.translate(cx + ox, cy + oy);
        ctx.rotate(angle);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 11})`;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates pure DataTexture PBR maps simulating genuine automotive Alcantara micro-suede
 * with directional velvet pile nap, high matte roughness (0.86-0.97), and crisp micro-relief.
 * Safe for headless Node unit tests without HTMLCanvasElement.
 */
export function createAlcantaraPBRMaps(maxAnisotropy = 4): SeatPBRTextureSet {
  const size = 256;
  const heights = new Float32Array(size * size);
  const colorData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  let s = 202611;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const n1 = rand();
      const brushSweep =
        0.06 * Math.sin(u * Math.PI * 2 * 6 + Math.cos(v * Math.PI * 2 * 4)) +
        0.04 * Math.cos(v * Math.PI * 2 * 10 - u * Math.PI * 2 * 3);
      const fiber = 0.5 + (n1 - 0.5) * 0.28 + brushSweep;
      const h = clamp01(fiber);
      heights[idx] = h;

      const albedoLum = clamp01(0.84 + (h - 0.5) * 0.14);
      const rough = clamp01(0.86 + (1.0 - h) * 0.11);
      const ao = clamp01(0.76 + h * 0.24);

      const c = Math.round(albedoLum * 255);
      const rVal = Math.round(rough * 255);
      const aoVal = Math.round(ao * 255);
      const pIdx = idx * 4;
      colorData[pIdx] = c;
      colorData[pIdx + 1] = c;
      colorData[pIdx + 2] = Math.min(255, c + 3);
      colorData[pIdx + 3] = 255;

      roughData[pIdx] = rVal;
      roughData[pIdx + 1] = rVal;
      roughData[pIdx + 2] = rVal;
      roughData[pIdx + 3] = 255;

      aoData[pIdx] = aoVal;
      aoData[pIdx + 1] = aoVal;
      aoData[pIdx + 2] = aoVal;
      aoData[pIdx + 3] = 255;
    }
  }

  const colorMap = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.generateMipmaps = true;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.repeat.set(5, 5);
  colorMap.needsUpdate = true;

  const roughMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughMap.colorSpace = THREE.NoColorSpace;
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.magFilter = THREE.LinearFilter;
  roughMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughMap.generateMipmaps = true;
  roughMap.anisotropy = Math.min(8, maxAnisotropy);
  roughMap.repeat.set(5, 5);
  roughMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.channel = 0;
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.generateMipmaps = true;
  aoMap.anisotropy = Math.min(8, maxAnisotropy);
  aoMap.repeat.set(5, 5);
  aoMap.needsUpdate = true;

  const normalMap = buildNormalMapFromHeightfield(heights, size, 2.2, maxAnisotropy);
  normalMap.repeat.set(5, 5);

  return {colorMap, normalMap, roughnessMap: roughMap, aoMap};
}

/**
 * Generates tileable PBR maps (sRGB color, tangent-space normal, linear roughness, linear AO)
 * simulating dense automotive loop-pile velour cabin carpeting.
 */
export function createCarpetPBRMaps(maxAnisotropy = 4): SeatPBRTextureSet {
  const size = 256;
  const heights = new Float32Array(size * size);
  const colorData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  let s = 51923;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const tuftRow = Math.sin(u * Math.PI * 2 * 42) * 0.5 + 0.5;
      const tuftCol = Math.sin(v * Math.PI * 2 * 42) * 0.5 + 0.5;
      const tuft = tuftRow * tuftCol;
      const grain = rand();
      const h = clamp01(0.28 + tuft * 0.44 + (grain - 0.5) * 0.28);
      heights[idx] = h;

      const albedoLum = clamp01(0.76 + (h - 0.5) * 0.22);
      const rough = clamp01(0.88 + (1.0 - tuft) * 0.08 + (grain - 0.5) * 0.04);
      const ao = clamp01(0.68 + tuft * 0.26 + grain * 0.06);

      const c = Math.round(albedoLum * 255);
      const rVal = Math.round(rough * 255);
      const aoVal = Math.round(ao * 255);
      const pIdx = idx * 4;
      colorData[pIdx] = c;
      colorData[pIdx + 1] = c;
      colorData[pIdx + 2] = Math.min(255, c + 2);
      colorData[pIdx + 3] = 255;

      roughData[pIdx] = rVal;
      roughData[pIdx + 1] = rVal;
      roughData[pIdx + 2] = rVal;
      roughData[pIdx + 3] = 255;

      aoData[pIdx] = aoVal;
      aoData[pIdx + 1] = aoVal;
      aoData[pIdx + 2] = aoVal;
      aoData[pIdx + 3] = 255;
    }
  }

  const colorMap = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.generateMipmaps = true;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.repeat.set(8, 8);
  colorMap.needsUpdate = true;

  const roughMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughMap.colorSpace = THREE.NoColorSpace;
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.magFilter = THREE.LinearFilter;
  roughMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughMap.generateMipmaps = true;
  roughMap.anisotropy = Math.min(8, maxAnisotropy);
  roughMap.repeat.set(8, 8);
  roughMap.needsUpdate = true;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.channel = 0;
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.generateMipmaps = true;
  aoMap.anisotropy = Math.min(8, maxAnisotropy);
  aoMap.repeat.set(8, 8);
  aoMap.needsUpdate = true;

  const normalMap = buildNormalMapFromHeightfield(heights, size, 3.0, maxAnisotropy);
  normalMap.repeat.set(8, 8);

  return {colorMap, normalMap, roughnessMap: roughMap, aoMap};
}

export type DashboardSurfaceKind =
  | 'polymer'
  | 'carbon'
  | 'forged_carbon'
  | 'walnut'
  | 'brushed_metal'
  | 'defroster';

export interface DashboardSurfaceMaps {
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

/**
 * Generates pure DataTexture tangent-space normalMap and baked crevice aoMap
 * (`THREE.NoColorSpace`, `channel = 0`) for cockpit dashboard polymers, inlays,
 * brushed switchgear, and defroster louvers without runtime shadow passes.
 */
export function createDashboardSurfaceMaps(
  kind: DashboardSurfaceKind,
  maxAnisotropy = 4
): DashboardSurfaceMaps {
  const size = 128;
  const heights = new Float32Array(size * size);
  const aoData = new Uint8Array(size * size * 4);
  const capAniso = Math.max(1, Math.min(8, maxAnisotropy));

  let s =
    kind === 'polymer'
      ? 14207
      : kind === 'carbon'
        ? 28411
        : kind === 'forged_carbon'
          ? 39103
          : kind === 'walnut'
            ? 47717
            : kind === 'brushed_metal'
              ? 59029
              : 67819;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const n = rand();

      let h = 0.5;
      let ao = 0.9;

      if (kind === 'polymer') {
        // Fine molded soft-touch dash stipple + subtle perimeter molding bezel AO
        const stipple =
          0.5 +
          0.25 * Math.sin(u * Math.PI * 2 * 32 + v * 7.0) * Math.cos(v * Math.PI * 2 * 32 - u * 5.0);
        const grain = 0.45 * stipple + 0.55 * n;
        const edgeX = Math.min(u, 1 - u);
        const edgeY = Math.min(v, 1 - v);
        const bezelJoint = 1.0 - smoothstepRange(0.0, 0.065, Math.min(edgeX, edgeY));
        h = clamp01(0.42 + grain * 0.28 - bezelJoint * 0.14);
        ao = clamp01(0.84 + grain * 0.14 - bezelJoint * 0.28);
      } else if (kind === 'carbon') {
        // 2x2 diagonal carbon twill fiber bundles + resin valley AO
        const cells = 16;
        const fx = fract(u * cells);
        const fy = fract(v * cells);
        const ix = Math.floor(u * cells);
        const iy = Math.floor(v * cells);
        const isWarp = (ix + iy) % 4 < 2;
        const arch = isWarp ? Math.sin(Math.PI * fx) : Math.sin(Math.PI * fy);
        const seam = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy));
        h = clamp01(0.35 + arch * 0.48 + (n - 0.5) * 0.06);
        ao = clamp01(0.76 + arch * 0.20 * smoothstepRange(0.0, 0.18, seam));
      } else if (kind === 'forged_carbon') {
        const facet =
          Math.sin(u * Math.PI * 2 * 5 + Math.cos(v * Math.PI * 2 * 4)) *
          Math.cos(v * Math.PI * 2 * 6 - Math.sin(u * Math.PI * 2 * 3));
        const shard = facet * 0.5 + 0.5;
        h = clamp01(0.32 + shard * 0.46 + (n - 0.5) * 0.14);
        ao = clamp01(0.75 + shard * 0.22);
      } else if (kind === 'walnut') {
        // Open-pore burl walnut swirl & dark wood vessel pores
        const wave = Math.sin(v * Math.PI * 2 * 4 + Math.sin(u * Math.PI * 2 * 2) * 1.4);
        const ring = wave * 0.5 + 0.5;
        const pore = n < 0.08 ? 1.0 : 0.0;
        h = clamp01(0.55 + (ring - 0.5) * 0.14 - pore * 0.26);
        ao = clamp01(0.88 + (ring - 0.5) * 0.08 - pore * 0.34);
      } else if (kind === 'brushed_metal') {
        // Fine horizontal CNC brushed micro-grooves
        const streak = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 48 + n * 1.2);
        h = clamp01(0.45 + (streak - 0.5) * 0.22 + (n - 0.5) * 0.08);
        ao = clamp01(0.85 + streak * 0.13);
      } else {
        // Defroster louver slats + deep manifold recessed grooves
        const slats = 5.0;
        const fv = fract(v * slats);
        const rib = smoothstepRange(0.18, 0.45, fv) * (1.0 - smoothstepRange(0.65, 0.88, fv));
        h = clamp01(0.18 + rib * 0.72);
        ao = clamp01(0.34 + rib * 0.64);
      }

      heights[idx] = h;
      const aoVal = Math.round(ao * 255);
      const pIdx = idx * 4;
      aoData[pIdx] = aoVal;
      aoData[pIdx + 1] = aoVal;
      aoData[pIdx + 2] = aoVal;
      aoData[pIdx + 3] = 255;
    }
  }

  const repeatX =
    kind === 'polymer'
      ? 6
      : kind === 'carbon'
        ? 8
        : kind === 'forged_carbon'
          ? 3
          : kind === 'walnut'
            ? 2
            : kind === 'brushed_metal'
              ? 3
              : 1;
  const repeatY =
    kind === 'polymer'
      ? 6
      : kind === 'carbon'
        ? 8
        : kind === 'forged_carbon'
          ? 3
          : kind === 'walnut'
            ? 1
            : kind === 'brushed_metal'
              ? 3
              : 1;

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat);
  aoMap.colorSpace = THREE.NoColorSpace;
  aoMap.channel = 0;
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.magFilter = THREE.LinearFilter;
  aoMap.minFilter = THREE.LinearMipmapLinearFilter;
  aoMap.generateMipmaps = true;
  aoMap.anisotropy = capAniso;
  aoMap.repeat.set(repeatX, repeatY);
  aoMap.needsUpdate = true;

  const slopeStrength =
    kind === 'polymer'
      ? 2.2
      : kind === 'carbon'
        ? 3.0
        : kind === 'forged_carbon'
          ? 2.6
          : kind === 'walnut'
            ? 1.8
            : kind === 'brushed_metal'
              ? 1.9
              : 4.5;
  const normalMap = buildNormalMapFromHeightfield(heights, size, slopeStrength, capAniso);
  normalMap.repeat.set(repeatX, repeatY);

  return {normalMap, aoMap};
}

/**
 * Crisp automotive windshield defroster plenum louver texture.
 */
export function createDefrosterGrilleTexture(
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1117';
  ctx.fillRect(0, 0, w, h);

  // Horizontal louver fins with crisp recessed shadow channels
  for (let y = 10; y <= 54; y += 10) {
    ctx.fillStyle = '#040507';
    ctx.fillRect(10, y - 3, w - 20, 6);
    ctx.fillStyle = '#1f2633';
    ctx.fillRect(10, y + 3, w - 20, 2);
  }

  // Vertical support ribs dividing the defroster manifold
  ctx.fillStyle = '#141821';
  for (let x = 24; x < w - 16; x += 32) {
    ctx.fillRect(x, 4, 4, h - 8);
  }

  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates a fine directional brushed aluminum texture (DataTexture, safe in headless tests)
 * for precision metallic window surrounds and billet trim.
 */
export function createBrushedAluminumTexture(maxAnisotropy = 4): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 88421;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Precompute fine horizontal grain streaks
  const rowBias = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    rowBias[y] = (rand() - 0.5) * 0.18;
  }

  for (let y = 0; y < size; y++) {
    const baseRow = rowBias[y];
    for (let x = 0; x < size; x++) {
      const micro =
        Math.sin((x / size) * Math.PI * 2 * 3 + y * 0.45) * 0.03 +
        (rand() - 0.5) * 0.05;
      const lum = clamp01(0.84 + baseRow + micro);
      const val = Math.round(lum * 255);
      const p = (y * size + x) * 4;
      data[p] = val;
      data[p + 1] = val;
      data[p + 2] = Math.min(255, val + 4);
      data[p + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.repeat.set(6, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a concentric radial-lathed anodized metal disc texture (Node/SSR-safe)
 * for the showroom turntable plinth so spotlights produce realistic circular sheen sweeps.
 */
export function createTurntableDeckTexture(maxAnisotropy = 4): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const half = size * 0.5;
  let seed = 44219;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const ringGroove = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    ringGroove[i] =
      Math.sin((i / size) * Math.PI * 36) * 0.055 + (rand() - 0.5) * 0.06;
  }

  for (let y = 0; y < size; y++) {
    const dy = (y + 0.5 - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const r = Math.min(1.0, Math.hypot(dx, dy));
      const rIdx = Math.min(size - 1, Math.floor(r * (size - 1)));
      const ang = Math.atan2(dy, dx);
      // Anisotropic radial lathe sheen + crisp outer bevel ring
      const anisoSheen = Math.cos(ang * 2) * 0.07 * Math.min(1, r * 1.8);
      const outerTrack = r > 0.91 && r < 0.965 ? -0.14 : r >= 0.965 ? 0.12 : 0;
      const lum = clamp01(0.76 + ringGroove[rIdx] + anisoSheen + outerTrack);
      const v = Math.round(lum * 255);
      const p = (y * size + x) * 4;
      data[p] = v;
      data[p + 1] = v;
      data[p + 2] = Math.min(255, v + 5);
      data[p + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a dark automotive design studio IBL equirectangular environment texture
 * featuring crisp overhead softbox light banks and horizontal rim-light reflection strips
 * that sharply trace sculpted bodywork creases, shoulder lines, and muscular haunches.
 */
export function createStudioCycloramaEnvMap(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture | null {
  try {
    const hdrEnv = prefilterEquirectangularHdrToScene(
      renderer,
      scene,
      renderStudioCycloramaHdrImage()
    );
    if (hdrEnv) return hdrEnv;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Deep obsidian design studio vertical gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0.0, '#0b101b');
    bgGrad.addColorStop(0.32, '#090d16');
    bgGrad.addColorStop(0.50, '#070a11');
    bgGrad.addColorStop(0.54, '#05070c');
    bgGrad.addColorStop(1.0, '#030408');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Twin overhead studio softbox diffuser banks (crisp specular bands across hood, roof & haunches)
    for (const [yTop, yBot, alpha] of [
      [14, 50, 1.0],
      [60, 86, 0.78],
    ] as const) {
      const softbox = ctx.createLinearGradient(0, yTop, 0, yBot);
      softbox.addColorStop(0.0, 'rgba(245, 250, 255, 0.0)');
      softbox.addColorStop(0.24, `rgba(252, 254, 255, ${alpha})`);
      softbox.addColorStop(0.74, `rgba(228, 240, 255, ${alpha * 0.94})`);
      softbox.addColorStop(1.0, 'rgba(200, 218, 245, 0.0)');
      ctx.fillStyle = softbox;
      ctx.fillRect(32, yTop, 448, yBot - yTop);
    }

    // Crisp dual rim-light horizon strips framing door creases, wheel arches & lower rocker edges
    const rimBand = ctx.createLinearGradient(0, 98, 0, 134);
    rimBand.addColorStop(0.0, 'rgba(220, 232, 250, 0.0)');
    rimBand.addColorStop(0.36, 'rgba(240, 248, 255, 0.82)');
    rimBand.addColorStop(0.54, 'rgba(176, 208, 248, 0.56)');
    rimBand.addColorStop(0.84, 'rgba(120, 146, 184, 0.28)');
    rimBand.addColorStop(1.0, 'rgba(120, 146, 184, 0.0)');
    ctx.fillStyle = rimBand;
    ctx.fillRect(0, 98, 512, 36);

    // Subtle satin floor reflection sheen for under-rocker & lower-bumper bevel definition
    const floorBounce = ctx.createLinearGradient(0, 144, 0, 212);
    floorBounce.addColorStop(0.0, 'rgba(38, 52, 78, 0.34)');
    floorBounce.addColorStop(1.0, 'rgba(3, 5, 10, 0.0)');
    ctx.fillStyle = floorBounce;
    ctx.fillRect(0, 144, 512, 68);

    // Asymmetric high-contrast studio key softbox & cool slate rim accent for 3D sculptural depth
    const keySpot = ctx.createRadialGradient(340, 70, 6, 340, 70, 96);
    keySpot.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    keySpot.addColorStop(0.42, 'rgba(228, 240, 255, 0.44)');
    keySpot.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = keySpot;
    ctx.fillRect(228, 0, 224, 176);

    const rimKick = ctx.createRadialGradient(132, 92, 6, 132, 92, 86);
    rimKick.addColorStop(0.0, 'rgba(204, 230, 255, 0.84)');
    rimKick.addColorStop(0.48, 'rgba(148, 192, 248, 0.32)');
    rimKick.addColorStop(1.0, 'rgba(148, 192, 248, 0.0)');
    ctx.fillStyle = rimKick;
    ctx.fillRect(36, 10, 192, 165);

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.colorSpace = THREE.SRGBColorSpace;
    equirect.mapping = THREE.EquirectangularReflectionMapping;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromEquirectangular(equirect).texture;
    scene.environment = envTex;
    equirect.dispose();
    pmrem.dispose();
    return envTex;
  } catch {
    return null;
  }
}

function hexToRgbTuple(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

function rgbaStr(hex: number, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function rgbStr(hex: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

const showroomFloorTexCache = new Map<ShowroomFloorKind, THREE.CanvasTexture>();

export function createShowroomFloorTexture(
  kind: ShowroomFloorKind,
  maxAnisotropy = 4
): THREE.CanvasTexture | null {
  const existing = showroomFloorTexCache.get(kind);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;

  try {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (kind === 'marble') {
      ctx.fillStyle = '#c8c3bd';
      ctx.fillRect(0, 0, size, size);
      // Subtle veined travertine / dark marble tiles
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.28)';
      ctx.lineWidth = 2.2;
      for (let v = 0; v < 7; v++) {
        ctx.beginPath();
        let x = (v * 39) % size;
        let y = 0;
        ctx.moveTo(x, y);
        for (let step = 1; step <= 8; step++) {
          x += Math.sin(v * 2.1 + step * 1.4) * 26;
          y = (step / 8) * size;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(30, 24, 20, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, 0);
      ctx.lineTo(size * 0.5, size);
      ctx.moveTo(0, size * 0.5);
      ctx.lineTo(size, size * 0.5);
      ctx.stroke();
    } else if (kind === 'coastal_deck') {
      ctx.fillStyle = '#d2c2a8';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 8; i++) {
        const y = i * 32;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,42,24,0.08)';
        ctx.fillRect(0, y, size, 30);
        ctx.fillStyle = 'rgba(40,30,18,0.22)';
        ctx.fillRect(0, y + 30, size, 2);
      }
    } else if (kind === 'paddock_asphalt' || kind === 'industrial_slab') {
      ctx.fillStyle = kind === 'paddock_asphalt' ? '#9aa3b2' : '#aba69e';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1600; i++) {
        const px = (i * 73) % size;
        const py = (i * 137) % size;
        const shade = (i % 5) * 14 + 120;
        ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 4}, 0.24)`;
        ctx.fillRect(px, py, 2, 2);
      }
      if (kind === 'industrial_slab') {
        ctx.strokeStyle = 'rgba(20, 18, 16, 0.28)';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
      }
    } else if (kind === 'wet_resin') {
      ctx.fillStyle = '#aeb9c9';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 10; i++) {
        const rx = ((i * 67) % 190) + 32;
        const ry = ((i * 97) % 190) + 32;
        const grad = ctx.createRadialGradient(rx, ry, 4, rx, ry, 48);
        grad.addColorStop(0, 'rgba(255,255,255,0.24)');
        grad.addColorStop(1, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
    } else if (kind === 'snow_stone' || kind === 'forest_slate') {
      ctx.fillStyle = kind === 'snow_stone' ? '#dce6f2' : '#9aa69e';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle =
        kind === 'snow_stone' ? 'rgba(148, 163, 184, 0.28)' : 'rgba(24, 34, 28, 0.28)';
      ctx.lineWidth = 2.5;
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        const offset = (r % 2) * 32;
        ctx.beginPath();
        ctx.moveTo((offset + 64) % size, y);
        ctx.lineTo((offset + 64) % size, y + 64);
        ctx.moveTo((offset + 192) % size, y);
        ctx.lineTo((offset + 192) % size, y + 64);
        ctx.stroke();
      }
    } else {
      // concrete / obsidian architectural joint grid
      ctx.fillStyle = kind === 'obsidian' ? '#b0bac8' : '#c4ccd6';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 900; i++) {
        const px = (i * 89) % size;
        const py = (i * 53) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    showroomFloorTexCache.set(kind, tex);
    return tex;
  } catch {
    return null;
  }
}

/**
 * Builds a tailored equirectangular PMREM reflection texture matched to the selected
 * showroom background so car bodywork clearcoat, windows, chrome, and rims reflect
 * the exact sky/ceiling softboxes, neon tubes, horizon lights, and ground bounce.
 */
export function createShowroomBackgroundEnvMap(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  spec: ShowroomBackgroundSpec
): THREE.Texture | null {
  try {
    const hdrEnv = prefilterEquirectangularHdrToScene(
      renderer,
      scene,
      renderShowroomBackgroundHdrImage(spec)
    );
    if (hdrEnv) return hdrEnv;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Base equirectangular gradient: sky ceiling -> horizon -> ground bounce
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0.0, rgbStr(spec.skyTopHex));
    bgGrad.addColorStop(0.46, rgbStr(spec.skyHorizonHex));
    bgGrad.addColorStop(0.51, rgbStr(spec.wallColorHex));
    bgGrad.addColorStop(0.56, rgbStr(spec.floorColorHex));
    bgGrad.addColorStop(1.0, rgbStr(spec.groundHex));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Overhead light reflections tuned to interior vs outdoor environments
    if (
      spec.environmentKind === 'cyclorama' ||
      spec.environmentKind === 'architectural_bay' ||
      spec.environmentKind === 'racing_paddock' ||
      spec.environmentKind === 'industrial_loft'
    ) {
      const stripAlpha = spec.id === 'dark_garage' ? 0.88 : 0.94;
      const bandColor = spec.id === 'luxury_garage' ? 0xfff3db : spec.accentGlowHex;
      for (const [yTop, yBot, aScale] of [
        [16, 46, stripAlpha],
        [62, 82, stripAlpha * 0.72],
      ] as const) {
        const box = ctx.createLinearGradient(0, yTop, 0, yBot);
        box.addColorStop(0.0, rgbaStr(bandColor, 0));
        box.addColorStop(0.3, rgbaStr(bandColor, aScale));
        box.addColorStop(0.7, rgbaStr(spec.keyLightHex, aScale * 0.88));
        box.addColorStop(1.0, rgbaStr(bandColor, 0));
        ctx.fillStyle = box;
        ctx.fillRect(32, yTop, 448, yBot - yTop);
      }

      if (spec.id === 'neon_garage') {
        // Bold left cyan + right magenta neon reflection ribbons
        const leftNeon = ctx.createLinearGradient(40, 20, 210, 128);
        leftNeon.addColorStop(0.0, rgbaStr(spec.accentGlowHex, 0.96));
        leftNeon.addColorStop(1.0, rgbaStr(spec.accentGlowHex, 0.0));
        ctx.fillStyle = leftNeon;
        ctx.fillRect(36, 48, 170, 74);

        const rightNeon = ctx.createLinearGradient(470, 20, 290, 128);
        rightNeon.addColorStop(0.0, rgbaStr(spec.secondaryGlowHex, 0.96));
        rightNeon.addColorStop(1.0, rgbaStr(spec.secondaryGlowHex, 0.0));
        ctx.fillStyle = rightNeon;
        ctx.fillRect(298, 48, 178, 74);
      }
    } else {
      // Open-air horizon glow, sun/moon reflection spot, and scenic bands
      const [sx, sy, sz] = spec.sunDirection;
      const az = Math.atan2(sx, sz);
      const uSun = (((az / (Math.PI * 2)) + 0.5) % 1) * 512;
      const vSun = Math.max(26, Math.min(118, (0.5 - Math.asin(Math.max(-0.95, Math.min(0.95, sy))) / Math.PI) * 256));
      const sunRadius = spec.id === 'sunset_garage' ? 92 : 66;
      const sunSpot = ctx.createRadialGradient(uSun, vSun, 4, uSun, vSun, sunRadius);
      sunSpot.addColorStop(0.0, rgbaStr(spec.keyLightHex, spec.nightFactor > 0.6 ? 0.72 : 0.98));
      sunSpot.addColorStop(0.35, rgbaStr(spec.accentGlowHex, 0.45));
      sunSpot.addColorStop(1.0, rgbaStr(spec.skyHorizonHex, 0));
      ctx.fillStyle = sunSpot;
      ctx.fillRect(Math.max(0, uSun - sunRadius), Math.max(0, vSun - sunRadius), sunRadius * 2, sunRadius * 2);

      // Subtle architectural canopy overhead strips for terrace overhang
      const canopy = ctx.createLinearGradient(0, 16, 0, 52);
      canopy.addColorStop(0.0, rgbaStr(spec.keyLightHex, 0.0));
      canopy.addColorStop(0.5, rgbaStr(spec.keyLightHex, spec.isBrightExterior ? 0.55 : 0.72));
      canopy.addColorStop(1.0, rgbaStr(spec.keyLightHex, 0.0));
      ctx.fillStyle = canopy;
      ctx.fillRect(96, 16, 320, 36);
    }

    // Horizon rim reflection band framing door creases & wheel arches
    const rimBand = ctx.createLinearGradient(0, 104, 0, 136);
    rimBand.addColorStop(0.0, rgbaStr(spec.rimLeftHex, 0));
    rimBand.addColorStop(0.42, rgbaStr(spec.rimLeftHex, 0.72));
    rimBand.addColorStop(0.65, rgbaStr(spec.rimRightHex, 0.48));
    rimBand.addColorStop(1.0, rgbaStr(spec.rimRightHex, 0));
    ctx.fillStyle = rimBand;
    ctx.fillRect(0, 104, 512, 32);

    // Night city skyscraper window glints across the horizon
    if (spec.outdoorScenery === 'city_skyline') {
      for (let i = 0; i < 42; i++) {
        const bx = (i * 12.2) % 512;
        const bh = 16 + ((i * 19) % 34);
        ctx.fillStyle = '#091122';
        ctx.fillRect(bx, 128 - bh, 9, bh);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.8)' : 'rgba(147, 197, 253, 0.8)';
        for (let wy = 128 - bh + 4; wy < 124; wy += 6) {
          ctx.fillRect(bx + 2, wy, 2, 2);
          ctx.fillRect(bx + 5, wy, 2, 2);
        }
      }
    }

    // Glossy wet / marble ground bounce
    const bounceStrength = spec.floorEnvIntensity >= 1.0 ? 0.45 : 0.25;
    const floorBounce = ctx.createLinearGradient(0, 144, 0, 214);
    floorBounce.addColorStop(0.0, rgbaStr(spec.accentGlowHex, bounceStrength));
    floorBounce.addColorStop(1.0, rgbaStr(spec.groundHex, 0));
    ctx.fillStyle = floorBounce;
    ctx.fillRect(0, 144, 512, 70);

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.colorSpace = THREE.SRGBColorSpace;
    equirect.mapping = THREE.EquirectangularReflectionMapping;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromEquirectangular(equirect).texture;
    scene.environment = envTex;
    equirect.dispose();
    pmrem.dispose();
    return envTex;
  } catch {
    return null;
  }
}

/**
 * Generates a tileable tangent-space micro orange-peel + delicate automotive wash-swirl
 * micro-scratch normal map for clearcoat paint (Node/SSR-safe DataTexture).
 */
export function createCarPaintOrangePeelNormalMap(maxAnisotropy = 4): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      // Seamless automotive lacquer micro-orange-peel ripples
      let h =
        Math.sin(tau * (nx * 9 + ny * 4)) * 0.30 +
        Math.cos(tau * (nx * 6 - ny * 11) + 1.1) * 0.26 +
        Math.sin(tau * (nx * 17 + ny * 13) + 2.4) * 0.20 +
        Math.cos(tau * (nx * 23 - ny * 19) + 0.7) * 0.14;

      // Subtle deterministic circular clearcoat micro-swirls (adds life to specular rolloff)
      for (let s = 0; s < 5; s++) {
        const cx = ((s * 0.37 + 0.19) % 1);
        const cy = ((s * 0.61 + 0.27) % 1);
        let dx = nx - cx;
        let dy = ny - cy;
        if (dx > 0.5) dx -= 1;
        if (dx < -0.5) dx += 1;
        if (dy > 0.5) dy -= 1;
        if (dy < -0.5) dy += 1;
        const r = Math.hypot(dx, dy);
        const ring = 0.16 + (s % 3) * 0.05;
        const dRing = Math.abs(r - ring);
        if (dRing < 0.008) {
          h -= (1 - dRing / 0.008) * 0.14;
        }
      }
      heights[y * size + x] = h;
    }
  }

  const strength = 0.24;
  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;
      const dx = (heights[y * size + xNext] - heights[y * size + xPrev]) * strength;
      const dy = (heights[yNext * size + x] - heights[yPrev * size + x]) * strength;

      const invLen = 1 / Math.hypot(-dx, -dy, 1.0);
      const r = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      const g = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      const b = Math.round(((1.0 * invLen) * 0.5 + 0.5) * 255);

      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.repeat.set(9, 9);
  tex.needsUpdate = true;
  return tex;
}

export interface CarWeatherSurfaceState {
  dirtLevel: number;
  wetness: number;
  snowFrost: number;
  dustLevel: number;
  scratchLevel: number;
  dirtColorHex: number;
}

export interface CarWeatherSurfaceUniforms {
  uCarDirtLevel: {value: number};
  uCarWetness: {value: number};
  uCarSnowFrost: {value: number};
  uCarDustLevel: {value: number};
  uCarScratchLevel: {value: number};
  uCarWeatherTime: {value: number};
  uCarDirtColor: {value: THREE.Color};
}

export function createCarWeatherUniforms(): CarWeatherSurfaceUniforms {
  return {
    uCarDirtLevel: {value: 0.14},
    uCarWetness: {value: 0.0},
    uCarSnowFrost: {value: 0.0},
    uCarDustLevel: {value: 0.04},
    uCarScratchLevel: {value: 0.22},
    uCarWeatherTime: {value: 0.0},
    uCarDirtColor: {value: new THREE.Color(0x3a3228)},
  };
}

export function resolveCarWeatherSurfaceState(
  weatherId: 'clear' | 'rain' | 'snow' | 'fog',
  backgroundId: string,
  showroomMode = false
): CarWeatherSurfaceState {
  if (showroomMode) {
    return {
      dirtLevel: 0.07,
      wetness: 0.0,
      snowFrost: 0.0,
      dustLevel: 0.02,
      scratchLevel: 0.15,
      dirtColorHex: 0x262930,
    };
  }
  const isDesert = backgroundId === 'desert_canyon';
  const isSnowEnv = weatherId === 'snow' || backgroundId === 'alpine_snow';
  const isCoastal = backgroundId === 'coastal_highway';
  if (weatherId === 'rain') {
    return {
      dirtLevel: isDesert ? 0.44 : 0.36,
      wetness: 0.92,
      snowFrost: 0.0,
      dustLevel: 0.06,
      scratchLevel: 0.24,
      dirtColorHex: isDesert ? 0x5c4632 : 0x2a2723,
    };
  }
  if (isSnowEnv) {
    return {
      dirtLevel: 0.32,
      wetness: weatherId === 'snow' ? 0.24 : 0.08,
      snowFrost: weatherId === 'snow' ? 0.78 : 0.32,
      dustLevel: 0.08,
      scratchLevel: 0.22,
      dirtColorHex: 0x7b8594,
    };
  }
  if (isDesert) {
    return {
      dirtLevel: 0.42,
      wetness: 0.0,
      snowFrost: 0.0,
      dustLevel: 0.62,
      scratchLevel: 0.30,
      dirtColorHex: 0x8a6d50,
    };
  }
  return {
    dirtLevel: weatherId === 'fog' ? 0.24 : 0.18,
    wetness: weatherId === 'fog' ? 0.22 : 0.0,
    snowFrost: 0.0,
    dustLevel: isCoastal ? 0.20 : 0.12,
    scratchLevel: 0.22,
    dirtColorHex: isCoastal ? 0x56544e : 0x3b352d,
  };
}

export function updateCarWeatherUniforms(
  uniforms: CarWeatherSurfaceUniforms,
  state: CarWeatherSurfaceState
): void {
  uniforms.uCarDirtLevel.value = state.dirtLevel;
  uniforms.uCarWetness.value = state.wetness;
  uniforms.uCarSnowFrost.value = state.snowFrost;
  uniforms.uCarDustLevel.value = state.dustLevel;
  uniforms.uCarScratchLevel.value = state.scratchLevel;
  uniforms.uCarDirtColor.value.setHex(state.dirtColorHex);
}

/**
 * Injects lightweight mobile-friendly procedural automotive surface realism into
 * standard/physical materials without extra texture samplers or draw calls:
 * - Lower-rocker & wheel-arch road grime splatter
 * - Desert dust & snow slush/frost rim accumulation
 * - Clearcoat micro-scratches & stone-chip edge wear
 * - Rain wet-gloss sheen & water beading droplets on upward panels
 */
export function applyCarSurfaceWeatheringShader<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(
  mat: T,
  role: 'body' | 'trim' | 'tire',
  uniforms: CarWeatherSurfaceUniforms
): T {
  const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () =>
    `${prevCacheKey ? prevCacheKey() : ''}_ccCarWear_${role}`;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer);
    shader.uniforms.uCarDirtLevel = uniforms.uCarDirtLevel;
    shader.uniforms.uCarWetness = uniforms.uCarWetness;
    shader.uniforms.uCarSnowFrost = uniforms.uCarSnowFrost;
    shader.uniforms.uCarDustLevel = uniforms.uCarDustLevel;
    shader.uniforms.uCarScratchLevel = uniforms.uCarScratchLevel;
    shader.uniforms.uCarWeatherTime = uniforms.uCarWeatherTime;
    shader.uniforms.uCarDirtColor = uniforms.uCarDirtColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vCarLocalPos;
        varying vec3 vCarLocalNormal;
        varying vec3 vCarViewX;
        varying vec3 vCarViewZ;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vCarLocalPos = position;
        vCarLocalNormal = normal;
        vCarViewX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vCarViewZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        `
      );

    const isTire = role === 'tire' ? 1.0 : 0.0;
    const isTrim = role === 'trim' ? 1.0 : 0.0;
    const isBody = role === 'body' ? 1.0 : 0.0;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uCarDirtLevel;
        uniform float uCarWetness;
        uniform float uCarSnowFrost;
        uniform float uCarDustLevel;
        uniform float uCarScratchLevel;
        uniform float uCarWeatherTime;
        uniform vec3 uCarDirtColor;
        varying vec3 vCarLocalPos;
        varying vec3 vCarLocalNormal;
        varying vec3 vCarViewX;
        varying vec3 vCarViewZ;

        float ccWearHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float ccWearNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = ccWearHash21(i);
          float b = ccWearHash21(i + vec2(1.0, 0.0));
          float c = ccWearHash21(i + vec2(0.0, 1.0));
          float d = ccWearHash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float ccIsBody = ${isBody.toFixed(1)};
        float ccIsTrim = ${isTrim.toFixed(1)};
        float ccIsTire = ${isTire.toFixed(1)};

        float ccSplatterNoise = ccWearNoise(vCarLocalPos.xz * 7.5 + vCarLocalPos.y * 9.0);
        float ccFineNoise = ccWearNoise(vCarLocalPos.xz * 24.0 + vec2(vCarLocalPos.y * 14.0, 0.0));
        float ccArchSpray = smoothstep(0.45, 2.05, abs(vCarLocalPos.z)) * 0.28;
        float ccLowerMask = smoothstep(0.56, 0.14, vCarLocalPos.y + (ccSplatterNoise - 0.5) * 0.14);
        float ccSideSpray = smoothstep(0.32, 0.88, abs(vCarLocalNormal.x) + abs(vCarLocalNormal.z) * 0.55);
        float ccUpFacing = smoothstep(0.28, 0.86, vCarLocalNormal.y);

        float ccGrimeMask = clamp(
          (ccLowerMask * (0.68 + ccArchSpray + ccSideSpray * 0.35) * (0.65 + 0.55 * ccFineNoise)) *
          uCarDirtLevel * mix(0.85, 1.25, ccIsTrim + ccIsTire * 0.45),
          0.0,
          0.76
        );
        float ccDustMask = clamp(
          (uCarDustLevel * 0.32 * (ccUpFacing * 0.55 + ccLowerMask * 0.75) * (0.6 + 0.5 * ccSplatterNoise)),
          0.0,
          0.48
        );
        float ccFrostMask = clamp(
          uCarSnowFrost * ((ccLowerMask * 0.58 + ccUpFacing * 0.18) * (0.55 + 0.65 * ccSplatterNoise)),
          0.0,
          0.62
        );

        // Micro-scratches & front/rocker stone-chip wear
        float ccStreak = ccWearNoise(vec2(vCarLocalPos.z * 32.0 + vCarLocalPos.x * 9.0, vCarLocalPos.y * 65.0));
        float ccScratchLine = smoothstep(0.86, 0.985, ccStreak) * uCarScratchLevel * ccIsBody;
        float ccNoseChipMask = smoothstep(-0.8, -2.05, vCarLocalPos.z) * smoothstep(0.55, 0.18, vCarLocalPos.y);
        float ccChipSpec = step(0.955, ccWearHash21(floor(vCarLocalPos.xy * 95.0))) * ccNoseChipMask * uCarScratchLevel * ccIsBody;

        vec3 ccTireMudTint = mix(uCarDirtColor, vec3(0.42, 0.40, 0.36), 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uCarDirtColor, ccTireMudTint, ccIsTire), ccGrimeMask * 0.62);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.57, 0.44), ccDustMask * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.87, 0.93), ccFrostMask * 0.48);
        diffuseColor.rgb += vec3(0.08, 0.085, 0.095) * (ccScratchLine * 0.42 + ccChipSpec * 0.55);
        if (uCarWetness > 0.05) {
          // Wetness subtly deepens dark crevices & lower paint saturation
          diffuseColor.rgb *= mix(1.0, 0.88, uCarWetness * (0.35 + ccLowerMask * 0.35));
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float ccWeatherDirtyRough = clamp(ccGrimeMask * 0.65 + ccDustMask * 0.45 + ccFrostMask * 0.35, 0.0, 0.82);
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.84), ccWeatherDirtyRough);
        roughnessFactor = mix(roughnessFactor, max(0.055, roughnessFactor * 0.42), uCarWetness * (1.0 - ccGrimeMask * 0.5));
        roughnessFactor = clamp(roughnessFactor + ccScratchLine * 0.24, 0.04, 1.0);
        `
      )
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        /* glsl */ `
        #include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
          if (uCarWetness > 0.06) {
            // Crisp specular water beading droplets on hood, roof & shoulder panels
            vec2 beadUv = vCarLocalPos.xz * 42.0 + vec2(0.0, -uCarWeatherTime * 0.45);
            vec2 beadCell = fract(beadUv) - 0.5;
            vec2 beadId = floor(beadUv);
            float beadSeed = ccWearHash21(beadId);
            vec2 beadOff = (vec2(beadSeed, fract(beadSeed * 17.3)) - 0.5) * 0.32;
            vec2 dBead = beadCell - beadOff;
            float r2 = dot(dBead, dBead);
            float beadMask = smoothstep(0.14, 0.03, r2) * step(0.32, beadSeed) * uCarWetness * (0.28 + 0.72 * ccUpFacing);
            clearcoatNormal = normalize(clearcoatNormal + (vCarViewX * dBead.x + vCarViewZ * dBead.y) * beadMask * 1.45);
          }
          if (ccScratchLine > 0.02) {
            clearcoatNormal = normalize(clearcoatNormal + vCarViewX * (ccScratchLine * 0.22));
          }
        #endif
        `
      )
      .replace(
        '#include <lights_physical_fragment>',
        /* glsl */ `
        #include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= (1.0 - ccGrimeMask * 0.78 - ccDustMask * 0.55);
          material.clearcoat = clamp(material.clearcoat + uCarWetness * (1.0 - ccGrimeMask) * 0.12, 0.0, 1.0);
          material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.024, uCarWetness * (1.0 - ccGrimeMask));
          material.clearcoatRoughness = clamp(material.clearcoatRoughness + ccScratchLine * 0.18 + ccDustMask * 0.24, 0.024, 1.0);
        #endif
        `
      );
  };
  return mat;
}


