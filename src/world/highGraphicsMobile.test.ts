import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  detectMobileDeviceTier,
  detectMobileOrTabletDevice,
  resolveGraphicsConfig,
  type GraphicsEnvironmentHint,
  type MobileDeviceTier,
  type ResolvedGraphicsConfig,
} from '../sim/drivingSettings';
import {
  AdaptiveGraphicsController,
  MAX_ADAPTIVE_GRAPHICS_LEVEL,
  RollingPerfTracker,
  applyAdaptiveLevelToConfig,
} from './performanceLod';
import {RoadWorld} from './RoadWorld';

function withMockCanvasDocument<T>(fn: () => T): T {
  const prevDoc = (globalThis as {document?: unknown}).document;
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
    return fn();
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as {document?: unknown}).document;
    } else {
      (globalThis as {document?: unknown}).document = prevDoc;
    }
  }
}

interface MobileDeviceCase {
  label: string;
  formFactor: 'phone' | 'tablet';
  expectedTier: MobileDeviceTier;
  deviceDetectEnv: Parameters<typeof detectMobileOrTabletDevice>[0];
  graphicsHint: GraphicsEnvironmentHint;
  /** Simulated avg frame ms per adaptive level [0..5] on this device under High graphics. */
  frameMsByLevel: readonly [number, number, number, number, number, number];
  expectedMinSettledLevel: number;
  expectedMaxSettledLevel: number;
  expectCarShadowsAtSettled: boolean;
}

const MOBILE_AND_TABLET_MATRIX: MobileDeviceCase[] = [
  {
    label: 'High-end phone (flagship 8-core, 8GB, DPR 3.0)',
    formFactor: 'phone',
    expectedTier: 'high',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 412,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) Mobile',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      devicePixelRatio: 3.0,
    },
    frameMsByLevel: [13.8, 12.2, 11.1, 10.1, 9.2, 8.4],
    expectedMinSettledLevel: 0,
    expectedMaxSettledLevel: 0,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Tablet with unknown GPU memory (8-core, DPR 2.5)',
    formFactor: 'tablet',
    expectedTier: 'mid',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 1024,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 8,
      devicePixelRatio: 2.5,
    },
    frameMsByLevel: [14.4, 12.6, 11.4, 10.4, 9.5, 8.7],
    expectedMinSettledLevel: 0,
    expectedMaxSettledLevel: 0,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Mid-range phone (6-core, 4GB, DPR 2.5)',
    formFactor: 'phone',
    expectedTier: 'mid',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 393,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Galaxy A54) Mobile',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 6,
      deviceMemoryGb: 4,
      devicePixelRatio: 2.5,
    },
    frameMsByLevel: [20.5, 18.4, 15.5, 13.7, 12.3, 11.2],
    expectedMinSettledLevel: 2,
    expectedMaxSettledLevel: 2,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Mid-range tablet (4-core, 4GB, DPR 2.0)',
    formFactor: 'tablet',
    expectedTier: 'mid',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 820,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Tab S6 Lite) Tablet',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 4,
      deviceMemoryGb: 4,
      devicePixelRatio: 2.0,
    },
    frameMsByLevel: [20.8, 15.8, 14.1, 12.8, 11.7, 10.6],
    expectedMinSettledLevel: 1,
    expectedMaxSettledLevel: 1,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Borderline 55 FPS mid-range phone (8-core, 4GB, DPR 2.625)',
    formFactor: 'phone',
    expectedTier: 'mid',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 412,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; MidPhone) Mobile',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 4,
      devicePixelRatio: 2.625,
    },
    // Level 0 runs at 55.2 FPS (18.1ms) -> must step down to Level 1 (63.3 FPS)
    frameMsByLevel: [18.1, 15.8, 14.3, 13.1, 12.0, 11.0],
    expectedMinSettledLevel: 1,
    expectedMaxSettledLevel: 1,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Low-end phone (4-core, 2GB, DPR 1.75)',
    formFactor: 'phone',
    expectedTier: 'low',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 360,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 11; Moto E) Mobile',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 4,
      deviceMemoryGb: 2,
      devicePixelRatio: 1.75,
    },
    frameMsByLevel: [26.4, 23.4, 21.0, 19.1, 15.4, 13.1],
    expectedMinSettledLevel: 4,
    expectedMaxSettledLevel: 4,
    expectCarShadowsAtSettled: true,
  },
  {
    label: 'Low-end tablet (2-core, 2GB, DPR 1.5)',
    formFactor: 'tablet',
    expectedTier: 'low',
    deviceDetectEnv: {
      maxTouchPoints: 5,
      viewportWidth: 800,
      coarsePointer: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 11; Fire HD) Tablet',
    },
    graphicsHint: {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 2,
      deviceMemoryGb: 2,
      devicePixelRatio: 1.5,
    },
    frameMsByLevel: [32.0, 28.2, 24.6, 21.7, 19.3, 15.6],
    expectedMinSettledLevel: 5,
    expectedMaxSettledLevel: 5,
    expectCarShadowsAtSettled: false,
  },
];

function assertCarsAndTrackDetailed(cfg: ResolvedGraphicsConfig, context: string): void {
  assert.equal(cfg.tier, 'high', `${context}: tier stays high`);
  assert.equal(cfg.trafficUseClearcoat, true, `${context}: traffic/race car clearcoat preserved`);
  assert.equal(cfg.enableBumpMaps, true, `${context}: nearby track/terrain bump maps preserved`);
  assert.equal(cfg.cockpitLightBudget, 'full', `${context}: cockpit interior lighting preserved`);
  assert.ok(cfg.maxAnisotropyCap >= 4, `${context}: road texture anisotropy >= 4 preserved`);
  assert.ok(cfg.trafficLodDistanceM >= 46, `${context}: nearby cars stay in hero LOD (>= 46m)`);
  assert.ok(cfg.farCullDistanceM >= 105, `${context}: nearby track corridor stays visible (>= 105m)`);
}

function countVisibleRoadInstances(mesh: THREE.InstancedMesh): number {
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  let visible = 0;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(position, rotation, scale);
    if (scale.x > 0.5 && scale.y > 0.5 && scale.z > 0.5) visible++;
  }
  return visible;
}

test('High graphics on low-end, mid-range, and high-end phones & tablets sustains 60 FPS over 60s sessions', () => {
  for (const device of MOBILE_AND_TABLET_MATRIX) {
    assert.equal(
      detectMobileOrTabletDevice(device.deviceDetectEnv),
      true,
      `${device.label}: detected as mobile/tablet`
    );
    assert.equal(
      detectMobileDeviceTier({
        hardwareConcurrency: device.graphicsHint.hardwareConcurrency,
        deviceMemoryGb: device.graphicsHint.deviceMemoryGb,
        devicePixelRatio: device.graphicsHint.devicePixelRatio,
      }),
      device.expectedTier,
      `${device.label}: classified into expected device tier`
    );

    const base = resolveGraphicsConfig('high', device.graphicsHint);
    assertCarsAndTrackDetailed(base, `${device.label} baseline`);

    const tracker = new RollingPerfTracker(45);
    const ctrl = new AdaptiveGraphicsController(base, true);
    let nowMs = 0;

    // Simulate a full 60-second driving session (60_000 ms), evaluating every 450 ms
    let lastEvalMs = 0;
    while (nowMs < 60_000) {
      const level = ctrl.getLevel();
      const baseMs = device.frameMsByLevel[level];
      const jitter = Math.round(nowMs) % 7 === 0 ? 0.8 : -0.12;
      const frameMs = baseMs + jitter;
      tracker.recordFrame(frameMs);
      nowMs += frameMs;

      if (nowMs - lastEvalMs >= 450) {
        lastEvalMs = nowMs;
        const decision = ctrl.evaluate(tracker.getSnapshot(), nowMs);
        if (decision.changed) {
          tracker.reset();
        }
      }
    }

    const settledLevel = ctrl.getLevel();
    const settledCfg = ctrl.getCurrentConfig();
    const settledSnap = tracker.getSnapshot();

    assert.ok(
      settledLevel >= device.expectedMinSettledLevel &&
        settledLevel <= device.expectedMaxSettledLevel,
      `${device.label}: expected settled level in [${device.expectedMinSettledLevel}..${device.expectedMaxSettledLevel}], got ${settledLevel}`
    );
    assert.ok(
      settledSnap.fps >= 59.5,
      `${device.label}: expected >= 59.5 FPS after adaptation, got ${settledSnap.fps} FPS`
    );
    assert.equal(
      settledCfg.shadowsEnabled,
      device.expectCarShadowsAtSettled,
      `${device.label}: car shadow expectation at settled level ${settledLevel}`
    );
    assertCarsAndTrackDetailed(settledCfg, `${device.label} settled level ${settledLevel}`);

    if (settledLevel >= 1) {
      assert.equal(settledCfg.propShadowDetail, false, `${device.label}: prop shadows trimmed first`);
      assert.equal(settledCfg.cockpitDetailShadows, false, `${device.label}: tiny cockpit sub-shadows trimmed first`);
      assert.ok(settledCfg.grassCount < base.grassCount, `${device.label}: distant grass trimmed`);
    }
    if (settledLevel >= 2) {
      assert.equal(settledCfg.sceneryShadowsEnabled, false, `${device.label}: scenery shadows trimmed before car/road detail`);
      assert.ok(settledCfg.farCullDistanceM <= base.farCullDistanceM);
    }
  }
});

test('High-end phone handles transient thermal/rain spike and recovers cleanly when 60 FPS headroom returns', () => {
  const highPhoneBase = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 3.0,
  });
  const tracker = new RollingPerfTracker(36);
  const ctrl = new AdaptiveGraphicsController(highPhoneBase, true);

  let nowMs = 0;
  let lastEvalMs = 0;

  // Phase 1 (0..6s): Thermal / heavy rain spike forces Level 0 -> 21.5ms (46.5 FPS)
  while (nowMs < 6_000) {
    const lvl = ctrl.getLevel();
    const frameMs = lvl === 0 ? 21.5 : lvl === 1 ? 18.8 : 14.0;
    tracker.recordFrame(frameMs);
    nowMs += frameMs;
    if (nowMs - lastEvalMs >= 450) {
      lastEvalMs = nowMs;
      const d = ctrl.evaluate(tracker.getSnapshot(), nowMs);
      if (d.changed) tracker.reset();
    }
  }
  assert.equal(ctrl.getLevel(), 2);
  assert.ok(tracker.getSnapshot().fps >= 60);

  // Phase 2 (6..25s): Spike subsides; plenty of GPU headroom returns across levels -> recovers to Level 0
  while (nowMs < 25_000) {
    const lvl = ctrl.getLevel();
    const frameMs = lvl === 0 ? 13.8 : lvl === 1 ? 12.4 : 11.2;
    tracker.recordFrame(frameMs);
    nowMs += frameMs;
    if (nowMs - lastEvalMs >= 450) {
      lastEvalMs = nowMs;
      const d = ctrl.evaluate(tracker.getSnapshot(), nowMs);
      if (d.changed) tracker.reset();
    }
  }
  assert.equal(ctrl.getLevel(), 0);
  assert.ok(tracker.getSnapshot().fps >= 65);
});

test('RoadWorld applies High mobile tiers & adaptive levels 0..5 by cutting least-visible scenery/props while preserving cars and nearby track detail', () => {
  withMockCanvasDocument(() => {
    const scene = new THREE.Scene();
    const world = new RoadWorld(
      {
        onRedLightViolation: () => {},
        onStopSignViolation: () => {},
        onCollision: () => {},
      },
      4,
      true,
      false
    );
    world.attachToScene(scene);
    world.setShowroomMode(false);
    world.applyScenario('city');
    world.applyWeather('rain');

    const mobileTiers: Array<{name: string; hint: GraphicsEnvironmentHint}> = [
      {
        name: 'Low-end phone',
        hint: {
          isSoftwareGl: false,
          isMobileOrTablet: true,
          hardwareConcurrency: 4,
          deviceMemoryGb: 2,
          devicePixelRatio: 1.75,
        },
      },
      {
        name: 'Mid-range tablet',
        hint: {
          isSoftwareGl: false,
          isMobileOrTablet: true,
          hardwareConcurrency: 4,
          deviceMemoryGb: 4,
          devicePixelRatio: 2.0,
        },
      },
      {
        name: 'High-end phone',
        hint: {
          isSoftwareGl: false,
          isMobileOrTablet: true,
          hardwareConcurrency: 8,
          deviceMemoryGb: 8,
          devicePixelRatio: 3.0,
        },
      },
    ];

    const worldInternal = world as unknown as {
      roadMat: THREE.MeshStandardMaterial;
      terrainMat: THREE.MeshStandardMaterial;
      beachSandMat: THREE.MeshStandardMaterial;
      roadTex2Lane: THREE.Texture;
      roadTex3Lane: THREE.Texture;
      roadTexRace: THREE.Texture;
      roadSegmentInstances: THREE.InstancedMesh;
      raceRibbonGroup: THREE.Group;
      raceRoadRibbon: THREE.Mesh;
      grassInstancedMesh: THREE.InstancedMesh;
      flowerInstancedMesh: THREE.InstancedMesh;
      rainMesh: THREE.InstancedMesh;
      tireSmokeMesh: THREE.InstancedMesh;
      guardrailSteelInstanced: THREE.InstancedMesh;
      lampPoleInstanced: THREE.InstancedMesh;
      bldgInstancedPools: Map<string, {facadeMesh: THREE.InstancedMesh; roofMesh: THREE.InstancedMesh}>;
      treeInstancedPools: Map<string, {barkNear: THREE.InstancedMesh; foliageNear: THREE.InstancedMesh}>;
      trafficCars: Array<{
        group: THREE.Group;
        bodyMat: THREE.MeshPhysicalMaterial;
        detailMeshes: THREE.Object3D[];
        shadowCasters: THREE.Object3D[];
        agent: {s: number};
      }>;
      skyShaderMat: THREE.ShaderMaterial;
    };

    for (const tierCase of mobileTiers) {
      const base = resolveGraphicsConfig('high', tierCase.hint);
      world.applyGraphicsConfig(base, false);

      const baselineGrass = worldInternal.grassInstancedMesh.count;
      const baselineRain = worldInternal.rainMesh.count;
      const baselineSmoke = worldInternal.tireSmokeMesh.count;

      for (let level = 0; level <= MAX_ADAPTIVE_GRAPHICS_LEVEL; level++) {
        const cfg = applyAdaptiveLevelToConfig(base, level);
        world.applyGraphicsConfig(cfg, level > 0);
        world.updateWorld(0.016, 18, 0, true);

        // 1. Cars keep glossy clearcoat & hero detail near player
        for (const tc of worldInternal.trafficCars) {
          assert.ok(
            tc.bodyMat.clearcoat >= 0.9,
            `${tierCase.name} L${level}: traffic car body clearcoat must stay >= 0.9`
          );
          if (tc.group.visible) {
            const relS = tc.agent.s;
            if (relS >= -22 && relS <= cfg.trafficLodDistanceM) {
              assert.ok(
                tc.detailMeshes.every((dm) => dm.visible),
                `${tierCase.name} L${level}: near traffic car detailMeshes must remain visible`
              );
            }
          }
        }

        // 2. Nearby track keeps crisp road anisotropy, bump maps, and shadow reception
        assert.ok(
          worldInternal.roadTex2Lane.anisotropy >= 4 &&
            worldInternal.roadTex3Lane.anisotropy >= 4 &&
            worldInternal.roadTexRace.anisotropy >= 4,
          `${tierCase.name} L${level}: road texture anisotropy >= 4`
        );
        assert.ok(
          worldInternal.terrainMat.bumpMap !== null &&
            worldInternal.beachSandMat.bumpMap !== null,
          `${tierCase.name} L${level}: track-adjacent terrain bump maps stay enabled`
        );
        const visibleRoadCount = countVisibleRoadInstances(worldInternal.roadSegmentInstances);
        assert.ok(
          visibleRoadCount >= 6,
          `${tierCase.name} L${level}: nearby road segments must stay visible (${visibleRoadCount})`
        );
        assert.ok(
          worldInternal.roadSegmentInstances.receiveShadow,
          `${tierCase.name} L${level}: road segments must receive car shadows`
        );

        // 3. Least-visible settings are progressively reduced
        if (level >= 1) {
          assert.equal(worldInternal.lampPoleInstanced.castShadow, false);
          assert.equal(worldInternal.guardrailSteelInstanced.castShadow, false);
          assert.ok(worldInternal.grassInstancedMesh.count <= baselineGrass);
          assert.ok(worldInternal.rainMesh.count <= baselineRain);
          assert.ok(worldInternal.tireSmokeMesh.count <= baselineSmoke);
        }
        if (level >= 2) {
          for (const bPool of worldInternal.bldgInstancedPools.values()) {
            assert.equal(bPool.facadeMesh.castShadow, false);
            assert.equal(bPool.roofMesh.castShadow, false);
          }
          for (const tPool of worldInternal.treeInstancedPools.values()) {
            assert.equal(tPool.barkNear.castShadow, false);
            assert.equal(tPool.foliageNear.castShadow, false);
          }
          assert.ok(worldInternal.skyShaderMat.uniforms.uCloudOctaves.value <= 2);
        }
      }
    }

    // Verify race scenario (AI race cars + circuit track) also keeps car clearcoat & near detail at Level 4 & 5
    world.applyScenario('race');
    const lowTabletL4 = applyAdaptiveLevelToConfig(
      resolveGraphicsConfig('high', {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 2,
        deviceMemoryGb: 2,
        devicePixelRatio: 1.5,
      }),
      4
    );
    world.applyGraphicsConfig(lowTabletL4, true);
    world.updateWorld(0.016, 35, 0, true);
    assert.ok(worldInternal.roadTexRace.anisotropy >= 4);
    assert.ok(
      (worldInternal.raceRibbonGroup.visible &&
        worldInternal.raceRoadRibbon.visible &&
        worldInternal.raceRoadRibbon.receiveShadow) ||
        countVisibleRoadInstances(worldInternal.roadSegmentInstances) >= 6
    );

    world.dispose();
  });
});

test('RoadWorld lazily loads non-active biome textures and skips static scenery rebuilds when stationary', () => {
  withMockCanvasDocument(() => {
    const scene = new THREE.Scene();
    const world = new RoadWorld(
      {
        onRedLightViolation: () => {},
        onStopSignViolation: () => {},
        onCollision: () => {},
      },
      2,
      false,
      false
    );
    world.attachToScene(scene);
    world.setShowroomMode(false);
    world.applyScenario('city');

    const internal = world as unknown as {
      mountainTex?: THREE.Texture;
      snowTex?: THREE.Texture;
      desertTex?: THREE.Texture;
      guardrailSteelInstanced: THREE.InstancedMesh;
      lampPoleInstanced: THREE.InstancedMesh;
    };

    // Unneeded terrain textures must stay unallocated on default city boot
    assert.equal(internal.mountainTex, undefined);
    assert.equal(internal.snowTex, undefined);
    assert.equal(internal.desertTex, undefined);

    // First frame sets up scenery matrices
    world.updateWorld(0.016, 0, 0, true);
    const initialGuardrailVer = internal.guardrailSteelInstanced.instanceMatrix.version;
    const initialLampVer = internal.lampPoleInstanced.instanceMatrix.version;

    // Subsequent stationary frames must skip rebuilding static guardrail & lamp matrices
    for (let i = 0; i < 12; i++) {
      world.updateWorld(0.016, 0, 0, true);
    }
    assert.equal(
      internal.guardrailSteelInstanced.instanceMatrix.version,
      initialGuardrailVer,
      'stationary car should skip guardrail instanceMatrix uploads'
    );
    assert.equal(
      internal.lampPoleInstanced.instanceMatrix.version,
      initialLampVer,
      'stationary car should skip lamp instanceMatrix uploads'
    );

    // Switching weather to snow materializes snowTex on demand without touching desertTex
    world.applyWeather('snow');
    assert.ok(internal.snowTex !== undefined);
    assert.equal(internal.desertTex, undefined);

    world.dispose();
  });
});

test('Low, Medium, High, and Ultra presets + adaptive downscaling keep low-end, mid-range, and high-end mobile devices stable >= 60 FPS', () => {
  const mobileTiers: Array<{
    name: string;
    hint: GraphicsEnvironmentHint;
    ultraFrameMsByLevel: readonly [number, number, number, number, number, number];
    mediumFrameMsByLevel: readonly [number, number, number, number, number, number];
    expectedUltraMaxLevel: number;
    expectedMediumMaxLevel: number;
  }> = [
    {
      name: 'Low-end mobile (2-core 2GB)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 2,
        deviceMemoryGb: 2,
        devicePixelRatio: 1.5,
      },
      // Struggling on Ultra & Medium -> steps down until hitting >= 60 FPS
      ultraFrameMsByLevel: [35.0, 30.0, 26.0, 22.5, 19.6, 15.8],
      mediumFrameMsByLevel: [26.0, 22.8, 20.5, 18.9, 17.6, 15.2],
      expectedUltraMaxLevel: 5,
      expectedMediumMaxLevel: 5,
    },
    {
      name: 'Mid-range mobile (6-core 4GB)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 6,
        deviceMemoryGb: 4,
        devicePixelRatio: 2.5,
      },
      ultraFrameMsByLevel: [24.2, 20.4, 18.2, 15.6, 14.0, 12.6],
      mediumFrameMsByLevel: [17.8, 15.4, 13.8, 12.6, 11.4, 10.2],
      expectedUltraMaxLevel: 3,
      expectedMediumMaxLevel: 1,
    },
    {
      name: 'High-end mobile (8-core 8GB)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 8,
        deviceMemoryGb: 8,
        devicePixelRatio: 3.0,
      },
      // High-end holds Ultra cleanly or trims slightly at Level 1 thermal throttling
      ultraFrameMsByLevel: [15.4, 13.8, 12.2, 11.1, 10.0, 9.1],
      mediumFrameMsByLevel: [11.6, 10.4, 9.5, 8.7, 8.0, 7.4],
      expectedUltraMaxLevel: 0,
      expectedMediumMaxLevel: 0,
    },
  ];

  for (const device of mobileTiers) {
    for (const preset of ['medium', 'ultra'] as const) {
      const base = resolveGraphicsConfig(preset, device.hint);
      const ctrl = new AdaptiveGraphicsController(base, true);
      const tracker = new RollingPerfTracker(36);
      const frameTable =
        preset === 'ultra' ? device.ultraFrameMsByLevel : device.mediumFrameMsByLevel;

      let nowMs = 0;
      let lastEvalMs = 0;
      while (nowMs < 40_000) {
        const frameMs = frameTable[ctrl.getLevel()];
        tracker.recordFrame(frameMs);
        nowMs += frameMs;
        if (nowMs - lastEvalMs >= 450) {
          lastEvalMs = nowMs;
          const decision = ctrl.evaluate(tracker.getSnapshot(), nowMs);
          if (decision.changed) tracker.reset();
        }
      }

      const settledSnap = tracker.getSnapshot();
      const maxExpected =
        preset === 'ultra' ? device.expectedUltraMaxLevel : device.expectedMediumMaxLevel;
      assert.ok(
        ctrl.getLevel() <= maxExpected,
        `${device.name} (${preset}): expected level <= ${maxExpected}, got ${ctrl.getLevel()}`
      );
      assert.ok(
        settledSnap.fps >= 59.5,
        `${device.name} (${preset}): expected settled FPS >= 59.5, got ${settledSnap.fps}`
      );
    }
  }

  // Verify player manual preset switching Ultra -> High -> Medium -> Low on RoadWorld
  withMockCanvasDocument(() => {
    const scene = new THREE.Scene();
    const world = new RoadWorld(
      {
        onRedLightViolation: () => {},
        onStopSignViolation: () => {},
        onCollision: () => {},
      },
      4,
      true,
      false
    );
    world.attachToScene(scene);
    world.setShowroomMode(false);
    world.applyScenario('race');

    const mobileHint: GraphicsEnvironmentHint = {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 6,
      deviceMemoryGb: 4,
      devicePixelRatio: 2.5,
    };
    const internal = world as unknown as {
      grassInstancedMesh: THREE.InstancedMesh;
      roadMat: THREE.MeshStandardMaterial;
      sunLight: THREE.DirectionalLight;
      shadowsEnabled: boolean;
    };

    world.applyGraphicsConfig(resolveGraphicsConfig('ultra', mobileHint), false);
    const ultraGrass = internal.grassInstancedMesh.count;
    assert.equal(internal.shadowsEnabled, true);
    assert.ok(internal.roadMat.bumpMap !== null);

    world.applyGraphicsConfig(resolveGraphicsConfig('high', mobileHint), false);
    assert.ok(internal.grassInstancedMesh.count < ultraGrass);
    assert.equal(internal.shadowsEnabled, true);

    world.applyGraphicsConfig(resolveGraphicsConfig('medium', mobileHint), false);
    assert.equal(internal.shadowsEnabled, true);

    // Player chooses Low quality for maximum frame rate
    world.applyGraphicsConfig(resolveGraphicsConfig('low', mobileHint), false);
    assert.equal(internal.shadowsEnabled, false);
    assert.equal(internal.sunLight.castShadow, false);
    assert.equal(internal.roadMat.bumpMap, null);
    assert.ok(internal.grassInstancedMesh.count < ultraGrass);

    world.dispose();
  });
});

test('RoadWorld circuit keeps road ribbons and scenery locked with zero lap-wrap teleport across Low and High graphics tiers', () => {
  withMockCanvasDocument(() => {
    const scene = new THREE.Scene();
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
    world.attachToScene(scene);
    world.setShowroomMode(false, true);
    world.setRaceConfig('spa', 'mixed', 'veltari_solen', 3, {
      modeId: 'circuit',
      difficulty: 'pro',
    }, false);
    world.applyScenario('race');

    const lowHint: GraphicsEnvironmentHint = {
      isSoftwareGl: false,
      isMobileOrTablet: true,
      hardwareConcurrency: 2,
      deviceMemoryGb: 2,
      devicePixelRatio: 1.5,
    };
    world.applyGraphicsConfig(resolveGraphicsConfig('low', lowHint), false);

    const internal = world as unknown as {
      carS: number;
      worldRoot: THREE.Group;
      raceRoadRibbon: THREE.Mesh;
      guardrailSteelInstanced: THREE.InstancedMesh;
      cliffInstancedMesh: THREE.InstancedMesh;
      raceState: {loopLengthM: number; raceStarted: boolean; countdownSec: number};
    };
    internal.raceState.raceStarted = true;
    internal.raceState.countdownSec = 0;

    // 1. Small step (~0.08m < 0.28m) on Low tier must keep road ribbon locked to worldRoot (no sliding)
    internal.carS = 120;
    world.updateWorld(0.016, 5, 0, true);
    const roadPosAttr = internal.raceRoadRibbon.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sampleRingIdx = 30 * 3 + 1; // center vertex of ring ~14m ahead of player
    const zBeforeStep = internal.worldRoot.position.z + roadPosAttr.getZ(sampleRingIdx);

    world.updateWorld(0.016, 5, 0, true); // advances ~0.08m
    const zAfterStep = internal.worldRoot.position.z + roadPosAttr.getZ(sampleRingIdx);
    assert.ok(
      Math.abs(zAfterStep - zBeforeStep) < 0.25,
      `Expected Low-tier road ribbon to stay locked to worldRoot, drifted by ${Math.abs(zAfterStep - zBeforeStep).toFixed(3)}m`
    );

    // 2. Crossing the lap finish line (1799.9 -> 1800.1m) must update ribbon & scenery so world Z never teleports by loopLengthM
    const loopLen = internal.raceState.loopLengthM;
    internal.carS = loopLen - 0.1;
    world.updateWorld(0.016, 12, 0, true);
    internal.carS = loopLen + 0.1; // +0.2m (< Low-tier 0.28m & biome 0.35m thresholds!), wrappedS wraps -1800m
    world.updateWorld(0.016, 12, 0, true);

    const ribbonWorldZ = internal.worldRoot.position.z + roadPosAttr.getZ(sampleRingIdx);
    assert.ok(
      ribbonWorldZ >= -40 && ribbonWorldZ <= 20,
      `Expected road ribbon world Z near player after lap wrap, got ${ribbonWorldZ.toFixed(2)}m`
    );

    const railMat = new THREE.Matrix4();
    let maxRailAbsWorldZ = 0;
    for (let i = 0; i < internal.guardrailSteelInstanced.count; i++) {
      internal.guardrailSteelInstanced.getMatrixAt(i, railMat);
      const railWorldZ = internal.worldRoot.position.z + railMat.elements[14];
      maxRailAbsWorldZ = Math.max(maxRailAbsWorldZ, Math.abs(railWorldZ));
    }
    assert.ok(
      maxRailAbsWorldZ < 320,
      `Expected guardrails near player corridor after lap wrap, found max |Z|=${maxRailAbsWorldZ.toFixed(1)}m`
    );

    world.dispose();
  });
});


