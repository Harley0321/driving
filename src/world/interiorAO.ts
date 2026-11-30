import * as THREE from 'three';

export interface InteriorAOSharedUniforms {
  uCockpitInvMatrix: {value: THREE.Matrix4};
}

export interface InteriorAOOptions {
  /** Overall ambient occlusion intensity (0 = off, 1 = full). */
  strength?: number;
  /** Subtle fraction applied to direct lighting so recesses stay grounded under key lights. */
  directWeight?: number;
  /** Cache key suffix to distinguish material variants cleanly. */
  variantKey?: string;
}

export const CABIN_AO_BOUNDS = {
  minAo: 0.46,
  shifterCenter: {x: 0.255, y: 0.708, z: -0.382},
  binnacleCenter: {x: 0.0, y: 0.905, z: -0.58},
  centerStackCenter: {x: 0.385, y: 0.794, z: -0.515},
  driverSeatX: 0.0,
  passengerSeatX: 0.62,
} as const;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure CPU mirror of the GLSL `computeCabinAO` function so cabin AO response
 * across the gear shifter, dashboard/footwell, and seats can be unit-tested
 * deterministically in Node without needing a WebGL context.
 */
export function evaluateCabinAmbientOcclusion(
  pos: {x: number; y: number; z: number},
  normal: {x: number; y: number; z: number},
  strength = 1.0
): number {
  const nx = normal.x;
  const ny = normal.y;
  const nz = normal.z;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const nY = ny / nLen;

  let ao = 1.0;

  // 1. Gear Shifter & Center Console Depth
  const sdx = (pos.x - 0.255) / 0.088;
  const sdz = (pos.z - -0.382) / 0.092;
  const shifterPlanarDist = Math.hypot(sdx, sdz);
  const shifterWellBand =
    (1 - smoothstep(0.55, 1.08, shifterPlanarDist)) *
    (1 - smoothstep(0.716, 0.755, pos.y)) *
    smoothstep(0.66, 0.695, pos.y);
  ao *= 1 - 0.26 * shifterWellBand;

  // Shifter collar perimeter ring occlusion where bezel/boot meets deck
  const collarRing =
    smoothstep(0.65, 0.88, shifterPlanarDist) *
    (1 - smoothstep(0.95, 1.32, shifterPlanarDist)) *
    (1 - smoothstep(0.708, 0.735, pos.y)) *
    smoothstep(0.675, 0.695, pos.y);
  ao *= 1 - 0.16 * collarRing;

  // Console tunnel / floating bridge underside cavity
  const tunnelSpanX = smoothstep(0.06, 0.13, Math.abs(pos.x - 0.27)) *
    (1 - smoothstep(0.18, 0.28, Math.abs(pos.x - 0.27)));
  const tunnelSpanZ =
    smoothstep(-0.62, -0.48, pos.z) * (1 - smoothstep(0.14, 0.30, pos.z));
  const tunnelUnder = (1 - smoothstep(0.42, 0.685, pos.y)) * tunnelSpanX * tunnelSpanZ;
  ao *= 1 - 0.30 * tunnelUnder;

  // Cupholder & handbrake contact recess behind shifter
  const cupDist = Math.hypot((pos.x - 0.32) / 0.055, (pos.z - -0.115) / 0.085);
  const cupOcc =
    (1 - smoothstep(0.45, 1.1, cupDist)) *
    (1 - smoothstep(0.695, 0.725, pos.y)) *
    smoothstep(0.655, 0.68, pos.y);
  ao *= 1 - 0.18 * cupOcc;

  // 2. Dashboard, Instrument Binnacle & Footwell Depth
  // Binnacle hood cavity
  const binnacleX = 1 - smoothstep(0.16, 0.23, Math.abs(pos.x));
  const binnacleY =
    smoothstep(0.83, 0.865, pos.y) * (1 - smoothstep(0.96, 1.01, pos.y));
  const binnacleZ = smoothstep(-0.48, -0.60, pos.z) * (1 - smoothstep(-0.66, -0.74, pos.z));
  const hoodShadow = binnacleX * binnacleY * binnacleZ * (1 - smoothstep(-0.2, 0.6, nY));
  ao *= 1 - 0.28 * hoodShadow;

  // Dash-to-windshield cowl corner crevice
  const cowlZ = smoothstep(-0.66, -0.82, pos.z) * (1 - smoothstep(-0.88, -0.98, pos.z));
  const cowlY = smoothstep(0.79, 0.84, pos.y) * (1 - smoothstep(0.89, 0.94, pos.y));
  const cowlX = 1 - smoothstep(0.55, 0.78, Math.abs(pos.x - 0.22));
  ao *= 1 - 0.22 * cowlZ * cowlY * cowlX;

  // Center stack bezel & switch pod perimeter recess
  const stackX = 1 - smoothstep(0.11, 0.155, Math.abs(pos.x - 0.385));
  const stackY = smoothstep(0.67, 0.71, pos.y) * (1 - smoothstep(0.89, 0.93, pos.y));
  const stackZ = smoothstep(-0.45, -0.515, pos.z) * (1 - smoothstep(-0.56, -0.62, pos.z));
  ao *= 1 - 0.16 * stackX * stackY * stackZ * (1 - smoothstep(0.1, 0.85, nY));

  // Pedal footwell depth under knee bolster
  const footwellDepth =
    (1 - smoothstep(0.14, 0.72, pos.y)) *
    smoothstep(-0.18, -0.65, pos.z) *
    (1 - smoothstep(0.45, 0.62, Math.abs(pos.x - 0.05)));
  ao *= 1 - 0.38 * footwellDepth;

  // 3. Seating & Door Areas
  const seatX = pos.x < 0.31 ? 0.0 : 0.62;
  const seatDx = Math.abs(pos.x - seatX);
  const seatCreaseZ =
    smoothstep(0.18, 0.36, pos.z) * (1 - smoothstep(0.46, 0.56, pos.z));
  const seatCreaseY =
    smoothstep(0.16, 0.25, pos.y) * (1 - smoothstep(0.38, 0.52, pos.y));
  const seatWidth = 1 - smoothstep(0.18, 0.26, seatDx);
  const bolsterSeam =
    smoothstep(0.12, 0.17, seatDx) *
    (1 - smoothstep(0.21, 0.26, seatDx)) *
    smoothstep(0.16, 0.24, pos.y) *
    (1 - smoothstep(0.32, 0.44, pos.y)) *
    smoothstep(-0.14, 0.02, pos.z) *
    (1 - smoothstep(0.36, 0.50, pos.z));
  ao *= 1 - 0.30 * Math.max(seatCreaseZ * seatCreaseY * seatWidth, bolsterSeam);

  // Lower door card & armrest underside
  const onDoor = Math.max(
    1 - smoothstep(-0.48, -0.34, pos.x),
    smoothstep(0.78, 0.92, pos.x)
  );
  const doorLower = (1 - smoothstep(0.22, 0.60, pos.y)) * onDoor;
  const underArmrest =
    onDoor *
    smoothstep(0.52, 0.58, pos.y) *
    (1 - smoothstep(0.61, 0.66, pos.y)) *
    smoothstep(-0.38, -0.24, pos.z) *
    (1 - smoothstep(0.02, 0.14, pos.z));
  ao *= 1 - 0.24 * Math.max(doorLower, underArmrest * 0.75);

  // Upper roof header & A-pillar corner vignette
  const headerShade =
    smoothstep(1.48, 1.65, pos.y) *
    smoothstep(-0.26, -0.52, pos.z) *
    (1 - smoothstep(-0.62, -0.78, pos.z));
  ao *= 1 - 0.16 * headerShade;

  // 4. Hemisphere normal orientation bias (undersides receive less sky dome bounce)
  const hemiBias = mix(0.82, 1.0, clamp(nY * 0.5 + 0.5, 0.0, 1.0));
  const rawAo = clamp(ao * hemiBias, CABIN_AO_BOUNDS.minAo, 1.0);
  return mix(1.0, rawAo, clamp(strength, 0.0, 1.0));
}

export function createInteriorAOSharedUniforms(): InteriorAOSharedUniforms {
  return {
    uCockpitInvMatrix: {value: new THREE.Matrix4()},
  };
}

export function updateInteriorAOUniforms(
  shared: InteriorAOSharedUniforms,
  cockpitObject: THREE.Object3D
): void {
  cockpitObject.updateWorldMatrix(true, false);
  shared.uCockpitInvMatrix.value.copy(cockpitObject.matrixWorld).invert();
}

const CABIN_AO_GLSL_FN = /* glsl */ `
float ccEvaluateCabinAO(vec3 pos, float nY, float strength) {
  float ao = 1.0;

  // 1. Gear Shifter & Center Console Depth
  if (pos.y > 0.40 && pos.y < 0.76 && abs(pos.x - 0.27) < 0.30 && pos.z > -0.64 && pos.z < 0.32) {
    vec2 sDelta = vec2((pos.x - 0.255) / 0.088, (pos.z - (-0.382)) / 0.092);
    float shifterPlanarDist = length(sDelta);
    float shifterWellBand =
      (1.0 - smoothstep(0.55, 1.08, shifterPlanarDist)) *
      (1.0 - smoothstep(0.716, 0.755, pos.y)) *
      smoothstep(0.66, 0.695, pos.y);
    ao *= 1.0 - 0.26 * shifterWellBand;

    float collarRing =
      smoothstep(0.65, 0.88, shifterPlanarDist) *
      (1.0 - smoothstep(0.95, 1.32, shifterPlanarDist)) *
      (1.0 - smoothstep(0.708, 0.735, pos.y)) *
      smoothstep(0.675, 0.695, pos.y);
    ao *= 1.0 - 0.16 * collarRing;

    float tunnelSpanX = smoothstep(0.06, 0.13, abs(pos.x - 0.27)) *
      (1.0 - smoothstep(0.18, 0.28, abs(pos.x - 0.27)));
    float tunnelSpanZ = smoothstep(-0.62, -0.48, pos.z) * (1.0 - smoothstep(0.14, 0.30, pos.z));
    float tunnelUnder = (1.0 - smoothstep(0.42, 0.685, pos.y)) * tunnelSpanX * tunnelSpanZ;
    ao *= 1.0 - 0.30 * tunnelUnder;

    float cupDist = length(vec2((pos.x - 0.32) / 0.055, (pos.z - (-0.115)) / 0.085));
    float cupOcc =
      (1.0 - smoothstep(0.45, 1.10, cupDist)) *
      (1.0 - smoothstep(0.695, 0.725, pos.y)) *
      smoothstep(0.655, 0.68, pos.y);
    ao *= 1.0 - 0.18 * cupOcc;
  }

  // 2. Dashboard, Instrument Binnacle & Footwell Depth
  if (pos.z < -0.17 && pos.y < 1.02) {
    float binnacleX = 1.0 - smoothstep(0.16, 0.23, abs(pos.x));
    float binnacleY = smoothstep(0.83, 0.865, pos.y) * (1.0 - smoothstep(0.96, 1.01, pos.y));
    float binnacleZ = smoothstep(-0.48, -0.60, pos.z) * (1.0 - smoothstep(-0.66, -0.74, pos.z));
    float hoodShadow = binnacleX * binnacleY * binnacleZ * (1.0 - smoothstep(-0.2, 0.6, nY));
    ao *= 1.0 - 0.28 * hoodShadow;

    float cowlZ = smoothstep(-0.66, -0.82, pos.z) * (1.0 - smoothstep(-0.88, -0.98, pos.z));
    float cowlY = smoothstep(0.79, 0.84, pos.y) * (1.0 - smoothstep(0.89, 0.94, pos.y));
    float cowlX = 1.0 - smoothstep(0.55, 0.78, abs(pos.x - 0.22));
    ao *= 1.0 - 0.22 * cowlZ * cowlY * cowlX;

    float stackX = 1.0 - smoothstep(0.11, 0.155, abs(pos.x - 0.385));
    float stackY = smoothstep(0.67, 0.71, pos.y) * (1.0 - smoothstep(0.89, 0.93, pos.y));
    float stackZ = smoothstep(-0.45, -0.515, pos.z) * (1.0 - smoothstep(-0.56, -0.62, pos.z));
    ao *= 1.0 - 0.16 * stackX * stackY * stackZ * (1.0 - smoothstep(0.1, 0.85, nY));

    float footwellDepth =
      (1.0 - smoothstep(0.14, 0.72, pos.y)) *
      smoothstep(-0.18, -0.65, pos.z) *
      (1.0 - smoothstep(0.45, 0.62, abs(pos.x - 0.05)));
    ao *= 1.0 - 0.38 * footwellDepth;
  }

  // 3. Seating & Door Areas
  if (pos.y > 0.15 && pos.y < 0.53 && pos.z > -0.15 && pos.z < 0.57) {
    float seatX = pos.x < 0.31 ? 0.0 : 0.62;
    float seatDx = abs(pos.x - seatX);
    float seatCreaseZ = smoothstep(0.18, 0.36, pos.z) * (1.0 - smoothstep(0.46, 0.56, pos.z));
    float seatCreaseY = smoothstep(0.16, 0.25, pos.y) * (1.0 - smoothstep(0.38, 0.52, pos.y));
    float seatWidth = 1.0 - smoothstep(0.18, 0.26, seatDx);
    float bolsterSeam =
      smoothstep(0.12, 0.17, seatDx) *
      (1.0 - smoothstep(0.21, 0.26, seatDx)) *
      smoothstep(0.16, 0.24, pos.y) *
      (1.0 - smoothstep(0.32, 0.44, pos.y)) *
      smoothstep(-0.14, 0.02, pos.z) *
      (1.0 - smoothstep(0.36, 0.50, pos.z));
    ao *= 1.0 - 0.30 * max(seatCreaseZ * seatCreaseY * seatWidth, bolsterSeam);
  }

  if (pos.x < -0.33 || pos.x > 0.77) {
    float onDoor = max(1.0 - smoothstep(-0.48, -0.34, pos.x), smoothstep(0.78, 0.92, pos.x));
    float doorLower = (1.0 - smoothstep(0.22, 0.60, pos.y)) * onDoor;
    float underArmrest =
      onDoor *
      smoothstep(0.52, 0.58, pos.y) *
      (1.0 - smoothstep(0.61, 0.66, pos.y)) *
      smoothstep(-0.38, -0.24, pos.z) *
      (1.0 - smoothstep(0.02, 0.14, pos.z));
    ao *= 1.0 - 0.24 * max(doorLower, underArmrest * 0.75);
  }

  if (pos.y > 1.47 && pos.z < -0.25 && pos.z > -0.79) {
    float headerShade =
      smoothstep(1.48, 1.65, pos.y) *
      smoothstep(-0.26, -0.52, pos.z) *
      (1.0 - smoothstep(-0.62, -0.78, pos.z));
    ao *= 1.0 - 0.16 * headerShade;
  }

  // 4. Hemisphere normal bias
  float hemiBias = mix(0.82, 1.0, clamp(nY * 0.5 + 0.5, 0.0, 1.0));
  float rawAo = clamp(ao * hemiBias, 0.46, 1.0);
  return mix(1.0, rawAo, clamp(strength, 0.0, 1.0));
}
`;

/**
 * Enhances a Three.js MeshStandardMaterial or MeshPhysicalMaterial with a custom
 * cabin-space ambient occlusion shader injected at `#include <aomap_fragment>`,
 * darkening recessed shifter wells, dash hoods, footwells, and seat creases while
 * preserving full PBR lighting, specular highlights, and environment reflections.
 */
export function applyInteriorAOShader<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(
  material: T,
  sharedUniforms: InteriorAOSharedUniforms,
  options: InteriorAOOptions = {}
): T {
  const strength = options.strength ?? 0.92;
  const directWeight = options.directWeight ?? 0.42;
  const variantKey = options.variantKey ?? 'default';

  material.customProgramCacheKey = () =>
    `clutchcraft-interior-ao-${variantKey}-${strength.toFixed(2)}-${directWeight.toFixed(2)}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCockpitInvMatrix = sharedUniforms.uCockpitInvMatrix;
    shader.uniforms.uCabinAoStrength = {value: strength};
    shader.uniforms.uCabinAoDirectWeight = {value: directWeight};

    shader.vertexShader =
      `uniform mat4 uCockpitInvMatrix;\nvarying vec3 vCabinPos;\nvarying float vCabinNormalY;\n` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 ccWorldPos = modelMatrix * vec4( transformed, 1.0 );
        vCabinPos = ( uCockpitInvMatrix * ccWorldPos ).xyz;
        vCabinNormalY = normalize( ( uCockpitInvMatrix * modelMatrix * vec4( objectNormal, 0.0 ) ).xyz ).y;`
      );

    shader.fragmentShader =
      `uniform float uCabinAoStrength;\nuniform float uCabinAoDirectWeight;\nvarying vec3 vCabinPos;\nvarying float vCabinNormalY;\n${CABIN_AO_GLSL_FN}\n` +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        float ccCabinAo = ccEvaluateCabinAO( vCabinPos, vCabinNormalY, uCabinAoStrength );
        reflectedLight.indirectDiffuse *= ccCabinAo;
        reflectedLight.directDiffuse *= mix( 1.0, ccCabinAo, uCabinAoDirectWeight );
        #if defined( USE_CLEARCOAT )
          clearcoatSpecularIndirect *= ccCabinAo;
        #endif
        #if defined( USE_ENVMAP ) && defined( STANDARD )
          float ccDotNV = saturate( dot( geometryNormal, geometryViewDir ) );
          reflectedLight.indirectSpecular *= computeSpecularOcclusion( ccDotNV, ccCabinAo, material.roughness );
        #endif`
      );
  };
  material.needsUpdate = true;
  return material;
}
