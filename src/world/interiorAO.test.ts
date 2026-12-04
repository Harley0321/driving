import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CABIN_AO_BOUNDS,
  applyInteriorAOShader,
  createInteriorAOSharedUniforms,
  evaluateCabinAmbientOcclusion,
  updateInteriorAOUniforms,
} from './interiorAO';
import {
  createAsphaltSurfaceMaps,
  createDashboardSurfaceMaps,
  createSeatLeatherPBRMaps,
} from './materials';
import {RoadWorld} from './RoadWorld';
import {CAR_PRESETS} from '../constants';

async function withMockCanvasDocument<T>(fn: () => Promise<T> | T): Promise<T> {
  const prevDoc = (globalThis as {document?: unknown}).document;
  const prevWin = (globalThis as {window?: unknown}).window;
  if (!(globalThis as {window?: unknown}).window) {
    (globalThis as {window?: unknown}).window = {
      AudioContext: class {
        createGain() {
          return {gain: {value: 1}, connect: () => {}, disconnect: () => {}};
        }
        close() {
          return Promise.resolve();
        }
      },
      addEventListener: () => {},
      removeEventListener: () => {},
      location: {search: '', pathname: '/'},
      devicePixelRatio: 1,
    };
  }
  const makeNoopCtx2d = () => {
    const grad = {addColorStop: () => {}};
    return {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
      shadowColor: 'transparent',
      shadowBlur: 0,
      fillRect: () => {},
      strokeRect: () => {},
      clearRect: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      bezierCurveTo: () => {},
      arc: () => {},
      ellipse: () => {},
      rect: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      setLineDash: () => {},
      fillText: () => {},
      strokeText: () => {},
      measureText: () => ({width: 24}),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      }),
      putImageData: () => {},
    };
  };

  (globalThis as {document?: unknown}).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 256,
          height: 256,
          style: {},
          getContext: () => makeNoopCtx2d(),
        };
      }
      return {style: {}};
    },
  };
  try {
    return await fn();
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as {document?: unknown}).document;
    } else {
      (globalThis as {document?: unknown}).document = prevDoc;
    }
    if (prevWin === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      (globalThis as {window?: unknown}).window = prevWin;
    }
  }
}

test('cabin ambient occlusion stays smoothly bounded without crushing darks across all interior zones', () => {
  const samplePoints = [
    {x: 0.255, y: 0.708, z: -0.382}, // Shifter well center
    {x: 0.185, y: 0.708, z: -0.382}, // Shifter collar perimeter
    {x: 0.13, y: 0.52, z: -0.25}, // Console tunnel underside
    {x: 0.0, y: 0.94, z: -0.58}, // Under-binnacle hood
    {x: 0.22, y: 0.85, z: -0.82}, // Windshield cowl crevice
    {x: -0.04, y: 0.22, z: -0.58}, // Pedal footwell
    {x: 0.0, y: 0.24, z: 0.34}, // Driver seat cushion/back crease
    {x: 0.62, y: 0.24, z: 0.34}, // Passenger seat cushion/back crease
    {x: -0.45, y: 0.42, z: -0.35}, // Lower door card
    {x: 0.0, y: 0.92, z: -0.35}, // Open steering wheel top
  ];

  const normals = [
    {x: 0, y: 1, z: 0},
    {x: 0, y: -1, z: 0},
    {x: 1, y: 0, z: 0},
    {x: 0, y: 0, z: 1},
  ];

  for (const pos of samplePoints) {
    for (const norm of normals) {
      const ao = evaluateCabinAmbientOcclusion(pos, norm, 1.0);
      assert.ok(Number.isFinite(ao), 'AO must be finite');
      assert.ok(
        ao >= CABIN_AO_BOUNDS.minAo - 1e-6 && ao <= 1.0,
        `AO ${ao} out of bounds [${CABIN_AO_BOUNDS.minAo}, 1.0]`
      );
    }
  }
});

test('recessed shifter well, binnacle cavity, footwell, and seat creases are deeper than open upper cabin surfaces', () => {
  const openUpperDash = evaluateCabinAmbientOcclusion(
    {x: 0.22, y: 0.88, z: -0.50},
    {x: 0, y: 1, z: 0},
    1.0
  );

  const shifterWell = evaluateCabinAmbientOcclusion(
    {x: 0.255, y: 0.706, z: -0.382},
    {x: 0, y: 1, z: 0},
    1.0
  );
  const footwell = evaluateCabinAmbientOcclusion(
    {x: -0.04, y: 0.22, z: -0.56},
    {x: 0, y: 1, z: 0},
    1.0
  );
  const binnacleRoof = evaluateCabinAmbientOcclusion(
    {x: 0.0, y: 0.94, z: -0.58},
    {x: 0, y: -1, z: 0},
    1.0
  );
  const seatCrease = evaluateCabinAmbientOcclusion(
    {x: 0.0, y: 0.24, z: 0.34},
    {x: 0, y: 1, z: 0},
    1.0
  );

  assert.ok(shifterWell < openUpperDash - 0.12, 'shifter well should have clear AO depth');
  assert.ok(footwell < openUpperDash - 0.25, 'footwell should have deeper AO than upper dash');
  assert.ok(binnacleRoof < openUpperDash - 0.15, 'under-binnacle hood should shade cluster recess');
  assert.ok(seatCrease < openUpperDash - 0.15, 'seat crease should show clear ambient occlusion');
});

test('applyInteriorAOShader injects cabin AO GLSL and updates cockpit inverse matrix cleanly', () => {
  const shared = createInteriorAOSharedUniforms();
  const group = new THREE.Group();
  group.position.set(1.5, 0.2, -2.0);
  updateInteriorAOUniforms(shared, group);

  const expectedInv = new THREE.Matrix4().makeTranslation(-1.5, -0.2, 2.0);
  assert.ok(shared.uCockpitInvMatrix.value.equals(expectedInv));

  const mat = new THREE.MeshStandardMaterial({color: 0x334155});
  applyInteriorAOShader(mat, shared, {
    strength: 0.9,
    directWeight: 0.4,
    variantKey: 'test-leather',
  });

  assert.match(mat.customProgramCacheKey(), /clutchcraft-interior-ao-test-leather/);

  const mockShader: THREE.WebGLProgramParametersWithUniforms = {
    uniforms: {},
    vertexShader: 'void main() {\n#include <project_vertex>\n}',
    fragmentShader: 'void main() {\n#include <aomap_fragment>\n}',
    defines: {},
  } as unknown as THREE.WebGLProgramParametersWithUniforms;

  mat.onBeforeCompile(mockShader, {} as THREE.WebGLRenderer);

  assert.equal(mockShader.uniforms.uCockpitInvMatrix, shared.uCockpitInvMatrix);
  assert.equal(mockShader.uniforms.uCabinAoStrength.value, 0.9);
  assert.equal(mockShader.uniforms.uCabinAoDirectWeight.value, 0.4);
  assert.match(mockShader.vertexShader, /vCabinPos/);
  assert.match(mockShader.vertexShader, /vCabinNormalY/);
  assert.match(mockShader.vertexShader, /uCockpitInvMatrix/);
  assert.match(mockShader.fragmentShader, /ccEvaluateCabinAO/);
  assert.match(mockShader.fragmentShader, /ccCabinAo/);
});

test('dashboard, leather, and asphalt surface sets provide baked AO and normal maps on primary UV channel', () => {
  const asphalt = createAsphaltSurfaceMaps(4);
  assert.ok(asphalt.normalMap instanceof THREE.DataTexture);
  assert.ok(asphalt.aoMap instanceof THREE.DataTexture);
  assert.equal(asphalt.aoMap.colorSpace, THREE.NoColorSpace);
  assert.equal(asphalt.aoMap.channel, 0);

  for (const kind of [
    'polymer',
    'carbon',
    'forged_carbon',
    'walnut',
    'brushed_metal',
    'defroster',
  ] as const) {
    const dash = createDashboardSurfaceMaps(kind, 4);
    assert.ok(dash.normalMap instanceof THREE.DataTexture, `${kind} should provide normalMap`);
    assert.ok(dash.aoMap instanceof THREE.DataTexture, `${kind} should provide aoMap`);
    assert.equal(dash.aoMap.colorSpace, THREE.NoColorSpace);
    assert.equal(dash.aoMap.channel, 0);
  }

  for (const pattern of ['quilted_diamond', 'ribbed_sport', 'bolster', 'smooth_nappa'] as const) {
    const leather = createSeatLeatherPBRMaps(pattern, 4);
    assert.ok(leather.normalMap, `${pattern} should provide normalMap`);
    assert.ok(leather.aoMap, `${pattern} should provide aoMap`);
    assert.equal(leather.aoMap.colorSpace, THREE.NoColorSpace);
    assert.equal(leather.aoMap.channel, 0);
  }
});

test('CockpitRig disables all real-time interior shadows and binds baked AO/normal maps across dash and leather', async () => {
  await withMockCanvasDocument(async () => {
    const {CockpitRig} = await import('./CockpitRig');
    const cockpit = new CockpitRig({
      onIgnitionClick: () => {},
      onShiftUp: () => {},
      onShiftDown: () => {},
      onCycleWeather: () => {},
      onCycleCar: () => {},
      onWheelSteerOverride: () => {},
    });

    cockpit.setGraphicsProfile('full', true, 1.0);
    for (const car of Object.values(CAR_PRESETS).slice(0, 4)) {
      cockpit.applyCar(car);
    }

    let shadowCastingOrReceivingMeshes = 0;
    cockpit.traverse((obj) => {
      if (obj instanceof THREE.Mesh && (obj.castShadow || obj.receiveShadow)) {
        shadowCastingOrReceivingMeshes++;
      }
    });
    assert.equal(
      shadowCastingOrReceivingMeshes,
      0,
      'CockpitRig must keep real-time shadows off inside the cabin'
    );

    const internal = cockpit as unknown as {
      upholsteryMat: THREE.MeshStandardMaterial;
      secondaryLeatherMat: THREE.MeshStandardMaterial;
      seatBolsterMat: THREE.MeshStandardMaterial;
      seatInsertMat: THREE.MeshStandardMaterial;
      alcantaraMat: THREE.MeshStandardMaterial;
      structuralTrimMat: THREE.MeshStandardMaterial;
      trimInlayMat: THREE.MeshPhysicalMaterial;
      metalTrimMat: THREE.MeshStandardMaterial;
      cabinFloorSurfaceMat: THREE.MeshStandardMaterial;
    };

    for (const mat of [
      internal.upholsteryMat,
      internal.secondaryLeatherMat,
      internal.seatBolsterMat,
      internal.seatInsertMat,
      internal.alcantaraMat,
      internal.structuralTrimMat,
      internal.trimInlayMat,
      internal.metalTrimMat,
      internal.cabinFloorSurfaceMat,
    ]) {
      assert.ok(mat.normalMap !== null, 'Interior material must bind normalMap');
      assert.ok(mat.aoMap !== null, 'Interior material must bind aoMap');
      assert.ok(mat.aoMapIntensity > 0, 'Interior material aoMapIntensity should be > 0');
    }

    cockpit.dispose();
  });
});

test('RoadWorld asphalt material keeps baked normalMap and aoMap enabled', async () => {
  await withMockCanvasDocument(() => {
    const world = new RoadWorld(
      {
        onRedLightViolation: () => {},
        onStopSignViolation: () => {},
        onCollision: () => {},
      },
      4,
      false,
      false
    );
    const internal = world as unknown as {
      roadMat: THREE.MeshStandardMaterial;
    };
    assert.ok(internal.roadMat.normalMap !== null);
    assert.ok(internal.roadMat.aoMap !== null);
    assert.ok(internal.roadMat.aoMapIntensity > 0);
    world.dispose();
  });
});

