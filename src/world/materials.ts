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

  ctx.fillStyle = '#d4d8df';
  ctx.fillRect(0, 0, size, size);

  let seed = 991;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const v = Math.floor(196 + rand() * 44);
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




