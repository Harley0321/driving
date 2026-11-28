import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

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
 * Generates an outdoor equirectangular IBL environment texture matched to the
 * active realistic background sky, sun highlight, and ground bounce.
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
    skyGrad.addColorStop(0.46, `#${horizon.getHexString()}`);
    skyGrad.addColorStop(0.505, `#${ground.clone().lerp(horizon, 0.25).getHexString()}`);
    skyGrad.addColorStop(1.0, `#${ground.getHexString()}`);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Crisp automotive horizon reflection strip & overhead softbox highlight
    const horizonBand = ctx.createLinearGradient(0, 114, 0, 134);
    horizonBand.addColorStop(0, 'rgba(255,255,255,0)');
    horizonBand.addColorStop(0.45, `rgba(255,255,255,${nightFactor > 0.6 ? 0.14 : 0.36})`);
    horizonBand.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = horizonBand;
    ctx.fillRect(0, 114, 512, 20);

    const overheadStrip = ctx.createLinearGradient(120, 14, 392, 54);
    overheadStrip.addColorStop(0, 'rgba(255,255,255,0)');
    overheadStrip.addColorStop(0.5, `rgba(255,255,255,${nightFactor > 0.6 ? 0.22 : 0.55})`);
    overheadStrip.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = overheadStrip;
    ctx.fillRect(110, 16, 290, 26);

    // Solar / urban specular highlight for metallic clearcoat reflections
    const sunGlow = ctx.createRadialGradient(296, 92, 4, 296, 92, 86);
    const alpha = nightFactor > 0.6 ? 0.35 : 0.78;
    sunGlow.addColorStop(0, `rgba(${Math.round(sun.r * 255)},${Math.round(sun.g * 255)},${Math.round(sun.b * 255)},${alpha})`);
    sunGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(180, 0, 240, 180);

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

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * valueNoise(p);
          p *= 2.04;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        float elev = dir.y;

        // Rayleigh atmospheric sky gradient + ground bounce below horizon
        float skyT = pow(clamp(elev, 0.0, 1.0), 0.52);
        vec3 sky = mix(uHorizonColor, uZenithColor, skyT);
        if (elev < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-elev * 4.0, 0.0, 1.0));
        }

        // Mie solar corona & crisp solar / lunar disc
        float sunCos = max(0.0, dot(dir, normalize(uSunDir)));
        float halo = pow(sunCos, 10.0) * 0.38 + pow(sunCos, 64.0) * 0.45;
        float disc = smoothstep(0.9985, 0.9994, sunCos);
        float celestialMask = smoothstep(-0.04, 0.06, elev);
        float sunVis = (1.0 - uFogBlend * 0.85) * celestialMask;
        float sunScale = clamp(uSunIntensity * 0.45, 0.25, 1.45);
        sky += uSunColor * (halo * sunScale + disc * (1.8 * sunScale)) * sunVis;

        // Crisp starfield at night (and twilight zenith)
        if (uNightFactor > 0.15 && elev > 0.04) {
          vec2 starUv = floor(dir.xz / max(0.18, elev + 0.15) * 185.0);
          float starRand = hash21(starUv);
          float starBright = smoothstep(0.992, 0.9995, starRand) * smoothstep(0.04, 0.28, elev);
          sky += vec3(0.85, 0.92, 1.0) * starBright * uNightFactor * (1.0 - uFogBlend * 0.9);
        }

        // Procedural drifting cloud deck projected onto upper hemisphere
        if (elev > 0.015 && uCloudDensity > 0.02) {
          vec2 cloudUv = (dir.xz / (elev + 0.16)) * 1.15 + vec2(uTime * 0.012, uTime * 0.004);
          float n = fbm(cloudUv);
          float threshold = mix(0.68, 0.34, clamp(uCloudDensity, 0.0, 1.0));
          float cloudAlpha = smoothstep(threshold, threshold + 0.26, n);
          cloudAlpha *= smoothstep(0.015, 0.14, elev) * clamp(uCloudDensity * 1.1, 0.0, 0.9);
          vec3 litCloud = mix(uCloudColor * 0.72, uCloudColor * 1.08, pow(sunCos, 3.0) * 0.65 + 0.35);
          sky = mix(sky, litCloud, cloudAlpha * (1.0 - uFogBlend * 0.5));
        }

        // Horizon atmospheric mist blend so ground/mountains dissolve cleanly into sky
        float horizonBand = exp(-abs(elev) * mix(16.0, 4.5, uFogBlend));
        sky = mix(sky, uFogColor, clamp(horizonBand * (0.28 + uFogBlend * 0.72), 0.0, 0.98));

        gl_FragColor = vec4(sky, 1.0);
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

  // Base dark asphalt
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate noise
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks per lane
  const laneWidth = 512 / lanes;
  for (let l = 0; l < lanes; l++) {
    const cx = l * laneWidth + laneWidth * 0.5;
    const grad = ctx.createLinearGradient(cx - 48, 0, cx + 48, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, 'rgba(12,14,18,0.28)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(0.72, 'rgba(12,14,18,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(l * laneWidth, 0, laneWidth, 512);
  }

  // Solid edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(10, 0, 10, 512);
  ctx.fillRect(492, 0, 10, 512);

  // Center / lane divider markings
  if (lanes === 2) {
    ctx.fillStyle = '#f59e0b';
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(250, y, 12, 74);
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createRaceRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich FIA Grade 1 tarmac
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 24 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubberized racing groove down the center & apexes
  const groove = ctx.createLinearGradient(80, 0, 432, 0);
  groove.addColorStop(0, 'rgba(0,0,0,0)');
  groove.addColorStop(0.25, 'rgba(8,10,14,0.34)');
  groove.addColorStop(0.5, 'rgba(8,10,14,0.22)');
  groove.addColorStop(0.75, 'rgba(8,10,14,0.34)');
  groove.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = groove;
  ctx.fillRect(60, 0, 392, 512);

  // Iconic FIA red-and-white rumble kerbs on outer shoulders
  const kerbWidth = 30;
  const blockH = 64;
  for (let y = 0; y < 512; y += blockH) {
    const isRed = ((y / blockH) | 0) % 2 === 0;
    ctx.fillStyle = isRed ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, y, kerbWidth, blockH);
    ctx.fillRect(512 - kerbWidth, y, kerbWidth, blockH);
  }

  // Crisp white track-limit boundary lines inside kerbs
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(kerbWidth, 0, 8, 512);
  ctx.fillRect(512 - kerbWidth - 8, 0, 8, 512);

  // Subtle racing center reference dashes
  ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(253, y, 6, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export type TerrainTextureKind = 'grass' | 'snow' | 'desert' | 'coastal' | 'urban';

export function createTerrainTexture(
  kind: TerrainTextureKind | boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const mode: TerrainTextureKind =
    typeof kind === 'boolean' ? (kind ? 'snow' : 'grass') : kind;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColors: Record<TerrainTextureKind, string> = {
    grass: '#354e34',
    snow: '#d8e2ec',
    desert: '#9e6b43',
    coastal: '#7e7657',
    urban: '#2b323d',
  };
  ctx.fillStyle = baseColors[mode];
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    if (mode === 'snow') {
      const v = 205 + Math.floor(Math.random() * 45);
      ctx.fillStyle = `rgb(${v},${v + 4},${Math.min(255, v + 8)})`;
    } else if (mode === 'desert') {
      const r = 138 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${r},${Math.floor(r * 0.68)},${Math.floor(r * 0.42)})`;
    } else if (mode === 'coastal') {
      const v = 104 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${v + 12},${v + 6},${Math.floor(v * 0.72)})`;
    } else if (mode === 'urban') {
      const v = 34 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    } else {
      const g = 65 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${Math.floor(g * 0.68)},${g},${Math.floor(g * 0.56)})`;
    }
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createBuildingFacadeTexture(
  litNight: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = litNight ? '#111827' : '#475569';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 14;
  const padX = 10;
  const padY = 8;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = Math.sin(r * 19.7 + c * 43.1) * 43758.5453;
      const frac = hash - Math.floor(hash);
      if (litNight) {
        if (frac > 0.36) {
          ctx.fillStyle =
            frac > 0.84 ? '#7dd3fc' : frac > 0.6 ? '#fde68a' : '#f59e0b';
        } else {
          ctx.fillStyle = '#0b1220';
        }
      } else {
        ctx.fillStyle = frac > 0.5 ? '#64748b' : '#94a3b8';
      }
      ctx.fillRect(
        c * cellW + padX * 0.5,
        r * cellH + padY * 0.5,
        cellW - padX,
        cellH - padY
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createOceanWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f4c5c';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 6) {
    const alpha = 0.08 + Math.random() * 0.14;
    ctx.fillStyle = `rgba(165, 243, 252, ${alpha.toFixed(2)})`;
    const x = Math.random() * 180;
    const w = 24 + Math.random() * 52;
    ctx.fillRect(x, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type BarkTextureKind = 'pine' | 'broadleaf' | 'palm' | 'desert';

export function createBarkTexture(
  kind: BarkTextureKind,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseFill: Record<BarkTextureKind, string> = {
    pine: '#4a3222',
    broadleaf: '#55493e',
    palm: '#6e5c49',
    desert: '#6a5644',
  };
  ctx.fillStyle = baseFill[kind];
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'palm') {
    // Horizontal diamond/ringed leaf-scar bands on palm trunk
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = 'rgba(32, 22, 14, 0.45)';
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = 'rgba(170, 148, 120, 0.25)';
      ctx.fillRect(0, y + 4, 256, 3);
    }
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(40,28,18,0.28)' : 'rgba(150,130,108,0.22)';
      ctx.fillRect(x, y, 5, 2);
    }
  } else {
    // Vertical bark plates, deep fissures, and subtle moss/lichen flecks
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 2 + Math.random() * 6;
      const h = 18 + Math.random() * 54;
      const dark = i % 3 === 0;
      if (dark) {
        ctx.fillStyle = 'rgba(20, 13, 9, 0.44)';
      } else if (kind === 'pine') {
        ctx.fillStyle = i % 5 === 0 ? 'rgba(112, 72, 46, 0.35)' : 'rgba(84, 54, 34, 0.32)';
      } else if (kind === 'desert') {
        ctx.fillStyle = 'rgba(145, 124, 102, 0.34)';
      } else {
        ctx.fillStyle = i % 7 === 0 ? 'rgba(92, 106, 72, 0.25)' : 'rgba(122, 108, 92, 0.28)';
      }
      ctx.fillRect(x, y, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export type FoliageTextureKind = 'pine' | 'broadleaf' | 'palm' | 'desert';

export function createFoliageTexture(
  kind: FoliageTextureKind,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Deterministic pseudo-random helper so foliage textures never flicker across builds
  let seed = kind === 'pine' ? 101 : kind === 'broadleaf' ? 202 : kind === 'palm' ? 303 : 404;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (kind === 'pine') {
    // Central woody twig + lateral branchlets covered in crisp evergreen needles
    const twigs = [
      {x0: 128, y0: 248, x1: 128, y1: 24},
      {x0: 128, y0: 196, x1: 42, y1: 118},
      {x0: 128, y0: 196, x1: 214, y1: 118},
      {x0: 128, y0: 144, x1: 46, y1: 72},
      {x0: 128, y0: 144, x1: 210, y1: 72},
      {x0: 128, y0: 94, x1: 70, y1: 38},
      {x0: 128, y0: 94, x1: 186, y1: 38},
    ];
    ctx.strokeStyle = '#3f2d1e';
    ctx.lineCap = 'round';
    for (const t of twigs) {
      ctx.lineWidth = t.x0 === t.x1 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0);
      ctx.lineTo(t.x1, t.y1);
      ctx.stroke();

      const steps = t.x0 === t.x1 ? 42 : 26;
      const baseAngle = Math.atan2(t.y1 - t.y0, t.x1 - t.x0);
      for (let i = 0; i < steps; i++) {
        const frac = i / steps;
        const bx = t.x0 + (t.x1 - t.x0) * frac;
        const by = t.y0 + (t.y1 - t.y0) * frac;
        for (const side of [-1, 1]) {
          const nAngle = baseAngle + side * (0.48 + rand() * 0.45);
          const len = (18 + rand() * 18) * (1.05 - frac * 0.38);
          const r = 22 + Math.floor(rand() * 28);
          const g = 58 + Math.floor(rand() * 54 + frac * 18);
          const b = 26 + Math.floor(rand() * 24);
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(nAngle) * len, by + Math.sin(nAngle) * len);
          ctx.stroke();
        }
      }
    }
  } else if (kind === 'broadleaf') {
    // Organic fine twigs + dense layered ovate leaves with sunlit highlights
    ctx.strokeStyle = '#47382b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [
      [128, 242, 128, 72],
      [128, 185, 62, 118],
      [128, 165, 194, 108],
      [128, 120, 82, 54],
      [128, 120, 174, 54],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    const leafCount = 135;
    for (let i = 0; i < leafCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.62) * 98;
      const cx = 128 + Math.cos(angle) * dist;
      const cy = 124 + Math.sin(angle) * dist * 0.94;
      const rx = 10 + rand() * 9;
      const ry = 6 + rand() * 5;
      const rot = angle + (rand() - 0.5) * 1.1;

      const shade = 1 - dist / 145 + (rand() - 0.4) * 0.35;
      const r = Math.max(24, Math.min(120, Math.round(38 + shade * 46)));
      const g = Math.max(48, Math.min(165, Math.round(74 + shade * 68)));
      const b = Math.max(20, Math.min(82, Math.round(28 + shade * 32)));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${Math.min(255, r + 24)},${Math.min(255, g + 28)},${b},0.45)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.75, 0);
      ctx.lineTo(rx * 0.75, 0);
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'palm') {
    // Graceful pinnate palm frond: central spine (bottom -> top) with tapering leaflets
    const grad = ctx.createLinearGradient(128, 250, 128, 8);
    grad.addColorStop(0, '#5a6b32');
    grad.addColorStop(0.5, '#3b6e2c');
    grad.addColorStop(1, '#5f8f3d');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 252);
    ctx.lineTo(128, 14);
    ctx.stroke();

    const pairs = 26;
    for (let i = 1; i <= pairs; i++) {
      const t = i / pairs;
      const y = 244 - t * 224;
      const span = Math.sin(Math.pow(t, 0.75) * Math.PI) * 112 + 12;
      for (const side of [-1, 1]) {
        const tipX = 128 + side * span;
        const tipY = y - 24 - (1 - t) * 18;
        const midX = 128 + side * span * 0.55;
        const midY = y - 16 - (1 - t) * 10;

        const g = 88 + Math.floor(t * 42 + rand() * 24);
        const r = 42 + Math.floor(t * 28 + rand() * 14);
        const b = 26 + Math.floor(rand() * 16);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.moveTo(128, y + 3);
        ctx.quadraticCurveTo(midX, midY - 4, tipX, tipY);
        ctx.quadraticCurveTo(midX, midY + 4, 128, y - 3);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    // Desert juniper / scrub cluster: airy dusty olive-sage needle sprays
    ctx.strokeStyle = '#5c4b3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 236);
    ctx.lineTo(128, 120);
    ctx.moveTo(128, 170);
    ctx.lineTo(74, 96);
    ctx.moveTo(128, 155);
    ctx.lineTo(182, 88);
    ctx.stroke();

    for (let i = 0; i < 115; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.6) * 86;
      const cx = 128 + Math.cos(angle) * dist;
      const cy = 122 + Math.sin(angle) * dist * 0.88;
      const r = 82 + Math.floor(rand() * 34);
      const g = 96 + Math.floor(rand() * 38);
      const b = 56 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5 + rand() * 6, 3 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeadlightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 118, 6, 64, 62, 62);
  grad.addColorStop(0, 'rgba(255, 248, 220, 0.72)');
  grad.addColorStop(0.45, 'rgba(255, 244, 204, 0.3)');
  grad.addColorStop(1, 'rgba(255, 244, 204, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

  ctx.fillStyle = '#3f2213';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.03) * 8;
    const tone = Math.sin(y * 0.14 + wave * 0.08);
    const r = Math.max(24, Math.min(110, Math.round(66 + tone * 26)));
    const g = Math.max(12, Math.min(62, Math.round(35 + tone * 15)));
    const b = Math.max(8, Math.min(38, Math.round(19 + tone * 9)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);
  }

  let seed = 557;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 10 + rand() * 26;
    const ry = 4 + rand() * 10;
    ctx.strokeStyle = 'rgba(20, 9, 4, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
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
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Satin machined billet aluminum gradient (calibrated luminance to preserve engraving contrast)
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#687180');
  bg.addColorStop(0.45, '#96a0b0');
  bg.addColorStop(1, '#586170');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Horizontal brushed milling lines
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle =
      y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(0, y, size, 1);
  }

  // Chamfered perimeter border bevel
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Machined H-gate dark recesses (channels align with 1-3-5 top, 2-4-6/R bottom)
  const cols = [132, 256, 380];
  const topY = 120;
  const midY = 256;
  const botY = 392;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090c12';
  ctx.lineWidth = 34;

  ctx.beginPath();
  ctx.moveTo(cols[0], midY);
  ctx.lineTo(cols[2], midY);
  for (const cx of cols) {
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, botY);
  }
  ctx.stroke();

  // Inner chamfer edge inside gate slots
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(113, topY - 19, 38, botY - topY + 38);
  ctx.strokeRect(237, topY - 19, 38, botY - topY + 38);
  ctx.strokeRect(361, topY - 19, 38, botY - topY + 38);

  // Engraved crisp gear numerals above/below slots
  const labels: Array<{text: string; x: number; y: number; color: string}> = [
    {text: '1', x: cols[0], y: 66, color: '#0f172a'},
    {text: '3', x: cols[1], y: 66, color: '#0f172a'},
    {text: '5', x: cols[2], y: 66, color: '#0f172a'},
    {text: '2', x: cols[0], y: 454, color: '#0f172a'},
    {text: '4', x: cols[1], y: 454, color: '#0f172a'},
    {text: '6 / R', x: cols[2], y: 454, color: '#b91c1c'},
  ];
  ctx.font = '800 34px "Oxanium", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const item of labels) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(item.text, item.x, item.y + 2);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, item.x, item.y);
  }

  // Subtle accent micro-dot on neutral crossbar
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(cols[1], midY, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createShiftGateAOTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, size, size);

  // Subtle recessed perimeter frame shadow
  ctx.strokeStyle = '#6e6e6e';
  ctx.lineWidth = 14;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // Soft ambient occlusion halos around H-gate slot channels
  const cols = [66, 128, 190];
  const topY = 60;
  const midY = 128;
  const botY = 196;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(28, 28, 28, 0.55)';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(cols[0], midY);
  ctx.lineTo(cols[2], midY);
  for (const cx of cols) {
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, botY);
  }
  ctx.stroke();

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 18;
  ctx.stroke();

  // Contact AO rings around the 4 corner Torx bolt pockets
  for (const bx of [22, 234]) {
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
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Satin black anodized medallion insert with brushed silver ring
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

  // Crisp classic 6-speed + R diagram on the knob cap
  const xs = [78, 128, 178];
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xs[0], cy);
  ctx.lineTo(xs[2], cy);
  for (const x of xs) {
    ctx.moveTo(x, 86);
    ctx.lineTo(x, 170);
  }
  ctx.stroke();

  ctx.font = '800 28px "Oxanium", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('1', xs[0], 56);
  ctx.fillText('3', xs[1], 56);
  ctx.fillText('5', xs[2], 56);
  ctx.fillText('2', xs[0], 198);
  ctx.fillText('4', xs[1], 198);
  ctx.fillStyle = accentHex;
  ctx.fillText('R', xs[2], 198);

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

      heights[idx] = h;

      const c = Math.round(albedoLum * 255);
      const rVal = Math.round(rough * 255);
      const pIdx = idx * 4;
      colorData[pIdx] = c;
      colorData[pIdx + 1] = c;
      colorData[pIdx + 2] = Math.min(255, c + 2);
      colorData[pIdx + 3] = 255;

      roughData[pIdx] = rVal;
      roughData[pIdx + 1] = rVal;
      roughData[pIdx + 2] = rVal;
      roughData[pIdx + 3] = 255;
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

  const slopeStrength =
    style === 'smooth_nappa' ? 3.2 : style === 'bolster' ? 3.8 : 4.8;
  const normalMap = buildNormalMapFromHeightfield(heights, size, slopeStrength, maxAnisotropy);

  const repeatX = style === 'smooth_nappa' ? 4.5 : style === 'bolster' ? 2 : 1.5;
  const repeatY = style === 'smooth_nappa' ? 4.5 : style === 'bolster' ? 3 : 2.2;
  colorMap.repeat.set(repeatX, repeatY);
  roughMap.repeat.set(repeatX, repeatY);
  normalMap.repeat.set(repeatX, repeatY);

  return {colorMap, normalMap, roughnessMap: roughMap};
}

/**
 * Procedural radial cross-drilled & J-hook slotted brake rotor texture.
 * Designed for circular RingGeometry / planar rotor faces with polar UVs
 * or cylindrical projection where u/v map centered around (0.5, 0.5).
 */
export function createBrakeRotorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.49;

  // Brushed metallic base
  ctx.fillStyle = '#8b949e';
  ctx.fillRect(0, 0, size, size);

  // Concentric machine-turned micro-grooves
  for (let r = maxR * 0.44; r < maxR; r += 2.2) {
    const tone = 128 + Math.round(Math.sin(r * 0.85) * 18);
    ctx.strokeStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dark anodized rotor hat core
  const hatGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, maxR * 0.43);
  hatGrad.addColorStop(0, '#1e293b');
  hatGrad.addColorStop(0.85, '#334155');
  hatGrad.addColorStop(1, '#475569');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.43, 0, Math.PI * 2);
  ctx.fill();

  // Radial swept cooling slots + spiral cross-drilled ventilation ports
  const spokes = 10;
  for (let s = 0; s < spokes; s++) {
    const baseA = (s / spokes) * Math.PI * 2;
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(baseA) * maxR * 0.49, cy + Math.sin(baseA) * maxR * 0.49);
    ctx.lineTo(
      cx + Math.cos(baseA + 0.16) * maxR * 0.94,
      cy + Math.sin(baseA + 0.16) * maxR * 0.94
    );
    ctx.stroke();

    // 3 staggered cross-drilled holes between slots
    const holeStartA = baseA + 0.24;
    for (let h = 0; h < 3; h++) {
      const hr = maxR * (0.56 + h * 0.15);
      const ha = holeStartA + h * 0.09;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ha) * hr, cy + Math.sin(ha) * hr, 3.0, 0, Math.PI * 2);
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
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#17191f';
  ctx.fillRect(0, 0, size, size);

  // Diagonal V-channel tread pattern along V coordinate
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, y, size, 4);
    ctx.strokeStyle = '#0a0c10';
    ctx.lineWidth = 4;
    for (let x = -32; x < size + 32; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14, y + 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 32, y);
      ctx.lineTo(x + 18, y + 12);
      ctx.stroke();
    }
  }

  // Fine sidewall grain & circumferential molding rib
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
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
 * Procedural chopped forged carbon composite texture (Lamborghini/Pagani style)
 * with anisotropic shard reflections for hypercar aero splitters & console trim.
 */
export function createForgedCarbonTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 260; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const w = 8 + rand() * 20;
    const h = 4 + rand() * 10;
    const angle = rand() * Math.PI;
    const shade = Math.round(14 + rand() * 34);

    // Tile across edges for seamless wrapping
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.save();
        ctx.translate(cx + ox, cy + oy);
        ctx.rotate(angle);
        ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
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


