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
