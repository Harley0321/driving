import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  AdaptiveGraphicsController,
  resolveAdaptiveResourceFloor,
  EnvironmentMapCache,
  MAX_ADAPTIVE_GRAPHICS_LEVEL,
  RollingPerfTracker,
  applyAdaptiveLevelToConfig,
  applyCriticalSmoothnessFloor,
  buildPerformanceMonitorSnapshot,
  computeDistanceFadeScale,
  evaluateObjectLod,
  formatLoadTimeLabel,
  formatMemoryUsageLabel,
  nextFastRandom,
} from './performanceLod';
import {resolveGraphicsConfig} from '../sim/drivingSettings';
import {configureWorldTexture} from './materials';

test('evaluateObjectLod keeps hero detail & shadows near player and downgrades/culls at distance', () => {
  const near = evaluateObjectLod({
    relS: 18,
    shadowDistanceM: 34,
    lodDistanceM: 62,
    cullDistanceM: 145,
    shadowsAllowed: true,
  });
  assert.deepEqual(near, {
    visible: true,
    detail: 'near',
    castShadow: true,
    animateDetail: true,
  });

  const midNoShadow = evaluateObjectLod({
    relS: 48,
    shadowDistanceM: 34,
    lodDistanceM: 62,
    cullDistanceM: 145,
    shadowsAllowed: true,
  });
  assert.deepEqual(midNoShadow, {
    visible: true,
    detail: 'near',
    castShadow: false,
    animateDetail: true,
  });

  const farLod = evaluateObjectLod({
    relS: 96,
    shadowDistanceM: 34,
    lodDistanceM: 62,
    cullDistanceM: 145,
    shadowsAllowed: true,
  });
  assert.deepEqual(farLod, {
    visible: true,
    detail: 'lod1',
    castShadow: false,
    animateDetail: false,
  });

  const culledAhead = evaluateObjectLod({
    relS: 160,
    shadowDistanceM: 34,
    lodDistanceM: 62,
    cullDistanceM: 145,
    shadowsAllowed: true,
  });
  assert.equal(culledAhead.visible, false);
  assert.equal(culledAhead.detail, 'culled');

  const culledBehind = evaluateObjectLod({
    relS: -35,
    shadowDistanceM: 34,
    lodDistanceM: 62,
    cullDistanceM: 145,
    shadowsAllowed: true,
  });
  assert.equal(culledBehind.visible, false);
  assert.equal(culledBehind.castShadow, false);
});

test('nextFastRandom stays strictly inside [0, 1) with high sequence diversity', () => {
  let state = 1337;
  const values = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const res = nextFastRandom(state);
    assert.ok(res.value >= 0 && res.value < 1);
    values.add(res.value);
    state = res.nextState;
  }
  assert.equal(values.size, 200);
});

test('EnvironmentMapCache reuses hits, promotes LRU, and disposes evicted textures', () => {
  const disposed: string[] = [];
  const makeTex = (label: string) => ({
    label,
    dispose: () => {
      disposed.push(label);
    },
  });

  const cache = new EnvironmentMapCache<ReturnType<typeof makeTex>>(2);
  const t1 = makeTex('studio');
  const t2 = makeTex('alpine');
  const t3 = makeTex('sunset');

  cache.set('studio', t1);
  cache.set('alpine', t2);
  // Access studio so alpine becomes least recently used
  assert.equal(cache.get('studio'), t1);

  cache.set('sunset', t3);
  assert.deepEqual(disposed, ['alpine']);
  assert.equal(cache.size, 2);
  assert.equal(cache.get('alpine'), null);
  assert.equal(cache.get('studio'), t1);

  cache.dispose();
  assert.deepEqual(disposed, ['alpine', 'sunset', 'studio']);
  assert.equal(cache.size, 0);
});

test('RollingPerfTracker computes accurate fps, avgFrameMs, and p95FrameMs', () => {
  const tracker = new RollingPerfTracker(10);
  for (let i = 0; i < 9; i++) tracker.recordFrame(16.0);
  tracker.recordFrame(32.0);
  const snap = tracker.getSnapshot();
  assert.equal(snap.sampleCount, 10);
  assert.equal(snap.avgFrameMs, 17.6);
  assert.equal(snap.p95FrameMs, 32.0);
  assert.ok(snap.fps > 56 && snap.fps < 57.5);
});

test('computeDistanceFadeScale smoothly fades behind and ahead without popping', () => {
  assert.equal(computeDistanceFadeScale(-30, -18, -28, 120, 140), 0);
  assert.equal(computeDistanceFadeScale(-28, -18, -28, 120, 140), 0);
  assert.equal(computeDistanceFadeScale(0, -18, -28, 120, 140), 1);
  assert.equal(computeDistanceFadeScale(80, -18, -28, 120, 140), 1);
  assert.equal(computeDistanceFadeScale(140, -18, -28, 120, 140), 0);
  assert.equal(computeDistanceFadeScale(160, -18, -28, 120, 140), 0);

  const behindMid = computeDistanceFadeScale(-23, -18, -28, 120, 140);
  const aheadMid = computeDistanceFadeScale(130, -18, -28, 120, 140);
  assert.ok(behindMid > 0.45 && behindMid < 0.55);
  assert.ok(aheadMid > 0.45 && aheadMid < 0.55);
  assert.ok(
    computeDistanceFadeScale(125, -18, -28, 120, 140) >
      computeDistanceFadeScale(135, -18, -28, 120, 140)
  );
});

test('configureWorldTexture enables trilinear mipmaps, colorSpace, wrapping, and clamped anisotropy', () => {
  const colorTex = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  configureWorldTexture(colorTex, {
    maxAnisotropy: 12,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 2,
    repeatY: 3,
  });
  assert.equal(colorTex.generateMipmaps, true);
  assert.equal(colorTex.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(colorTex.magFilter, THREE.LinearFilter);
  assert.equal(colorTex.wrapS, THREE.RepeatWrapping);
  assert.equal(colorTex.wrapT, THREE.RepeatWrapping);
  assert.equal(colorTex.repeat.x, 2);
  assert.equal(colorTex.repeat.y, 3);
  assert.equal(colorTex.colorSpace, THREE.SRGBColorSpace);
  assert.equal(colorTex.anisotropy, 8);
  colorTex.dispose();

  const bumpTex = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  configureWorldTexture(bumpTex, {isColor: false, maxAnisotropy: 4});
  assert.equal(bumpTex.colorSpace, THREE.NoColorSpace);
  assert.equal(bumpTex.anisotropy, 4);
  bumpTex.dispose();
});

test('applyAdaptiveLevelToConfig progressively scales least-visible settings while keeping cars and nearby track detailed', () => {
  const base = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 3,
  });

  const lvl0 = applyAdaptiveLevelToConfig(base, 0);
  assert.deepEqual(lvl0, base);

  const lvl1 = applyAdaptiveLevelToConfig(base, 1);
  assert.ok(lvl1.dprCap < base.dprCap);
  assert.equal(lvl1.propShadowDetail, false);
  assert.ok(lvl1.grassCount < base.grassCount);
  assert.ok(lvl1.tireVfxRatio < base.tireVfxRatio);
  assert.equal(lvl1.shadowsEnabled, true);
  assert.equal(lvl1.trafficUseClearcoat, true);
  assert.equal(lvl1.enableBumpMaps, true);
  assert.equal(lvl1.cockpitLightBudget, 'full');

  const lvl3 = applyAdaptiveLevelToConfig(base, 3);
  assert.ok(lvl3.dprCap <= 1.0);
  assert.equal(lvl3.sceneryShadowsEnabled, false);
  assert.equal(lvl3.propShadowDetail, false);
  assert.ok(lvl3.farCullDistanceM < base.farCullDistanceM);
  assert.ok(lvl3.shadowDistanceM < base.shadowDistanceM);
  assert.ok(lvl3.weatherParticleRatio <= 0.5);
  assert.equal(lvl3.shadowsEnabled, true);
  assert.ok(lvl3.maxShadowCastingCars >= 2);
  // Cars & nearby track stay High quality
  assert.equal(lvl3.trafficUseClearcoat, true);
  assert.equal(lvl3.enableBumpMaps, true);
  assert.equal(lvl3.cockpitLightBudget, 'full');
  assert.ok(lvl3.trafficLodDistanceM >= 60);
  assert.ok(lvl3.maxAnisotropyCap >= 4);

  const lvl5 = applyAdaptiveLevelToConfig(base, MAX_ADAPTIVE_GRAPHICS_LEVEL);
  assert.equal(lvl5.shadowsEnabled, false);
  assert.equal(lvl5.sceneryShadowsEnabled, false);
  assert.equal(lvl5.maxShadowCastingCars, 0);
  assert.ok(lvl5.dprCap <= 0.88);
  // Even at max fallback, hero cars & nearby track keep clearcoat, cockpit lighting, and crisp road anisotropy
  assert.equal(lvl5.trafficUseClearcoat, true);
  assert.equal(lvl5.enableBumpMaps, true);
  assert.equal(lvl5.cockpitLightBudget, 'full');
  assert.ok(lvl5.maxAnisotropyCap >= 4);
  assert.ok(lvl5.trafficLodDistanceM >= 46);
});

test('resource load balancer derives conservative quality floors from exposed device and heap hints', () => {
  assert.equal(resolveAdaptiveResourceFloor({deviceMemoryGb: 8, hardwareConcurrency: 8}), 0);
  assert.equal(resolveAdaptiveResourceFloor({deviceMemoryGb: 4, hardwareConcurrency: 8}), 1);
  assert.equal(resolveAdaptiveResourceFloor({deviceMemoryGb: 2, hardwareConcurrency: 2}), 2);
  assert.equal(resolveAdaptiveResourceFloor({jsHeapUsedMb: 920, jsHeapLimitMb: 1000}), 3);
  assert.equal(resolveAdaptiveResourceFloor({jsHeapUsedMb: 760, jsHeapLimitMb: 1000}), 1);
  assert.equal(resolveAdaptiveResourceFloor({jsHeapUsedMb: 0, jsHeapLimitMb: 0}), 0);
});

test('adaptive graphics respects resource floor and does not recover below it', () => {
  const base = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    devicePixelRatio: 2,
  });
  const ctrl = new AdaptiveGraphicsController(base, true);
  const healthy = {sampleCount: 60, fps: 70, avgFrameMs: 14.2, p95FrameMs: 18};
  const constrained = ctrl.evaluate(healthy, 3000, 2);
  assert.equal(constrained.changed, true);
  assert.equal(constrained.level, 2);
  const heldAtFloor = ctrl.evaluate(healthy, 30000, 2);
  assert.equal(heldAtFloor.changed, false);
  assert.equal(heldAtFloor.level, 2);
  const recovered = ctrl.evaluate(healthy, 50000, 0);
  assert.equal(recovered.changed, true);
  assert.equal(recovered.level, 1);
});

test('AdaptiveGraphicsController steps down under lag/spikes and recovers smoothly without thrashing', () => {
  const base = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 8,
    devicePixelRatio: 3,
  });
  const ctrl = new AdaptiveGraphicsController(base, true);
  assert.equal(ctrl.getLevel(), 0);

  // Too few samples -> ignore
  const early = ctrl.evaluate({sampleCount: 10, fps: 40, avgFrameMs: 25, p95FrameMs: 32}, 1000);
  assert.equal(early.changed, false);
  assert.equal(early.level, 0);

  // Sustained lag -> step down
  const step1 = ctrl.evaluate({sampleCount: 30, fps: 48, avgFrameMs: 20.8, p95FrameMs: 25}, 2500);
  assert.equal(step1.changed, true);
  assert.equal(step1.level, 1);

  // Within cooldown -> do not oscillate
  const cooldownSkip = ctrl.evaluate({sampleCount: 40, fps: 42, avgFrameMs: 23.8, p95FrameMs: 30}, 3200);
  assert.equal(cooldownSkip.changed, false);
  assert.equal(cooldownSkip.level, 1);

  // Severe frame drop -> faster 2-level step-down
  const severeStep = ctrl.evaluate({sampleCount: 60, fps: 33, avgFrameMs: 30.0, p95FrameMs: 42}, 5000);
  assert.equal(severeStep.changed, true);
  assert.equal(severeStep.level, 3);

  // Immediate smooth frames right after step-down should wait out recovery hysteresis
  const tooEarlyRecover = ctrl.evaluate({sampleCount: 60, fps: 63, avgFrameMs: 15.8, p95FrameMs: 19}, 7000);
  assert.equal(tooEarlyRecover.changed, false);
  assert.equal(tooEarlyRecover.level, 3);

  // Sustained 60+ FPS past recovery cooldown -> step up by 1
  const recover1 = ctrl.evaluate({sampleCount: 60, fps: 63, avgFrameMs: 15.8, p95FrameMs: 19}, 11000);
  assert.equal(recover1.changed, true);
  assert.equal(recover1.level, 2);

  // Disabling adaptive graphics resets smoothly to level 0
  ctrl.setBaseline(base, false);
  assert.equal(ctrl.getLevel(), 0);
  const disabledEval = ctrl.evaluate({sampleCount: 60, fps: 35, avgFrameMs: 28, p95FrameMs: 36}, 20000);
  assert.equal(disabledEval.changed, false);
  assert.equal(disabledEval.level, 0);
});

test('High graphics simulation across low-end, mid-range, and high-end phones & tablets stabilizes at 60 FPS while protecting car and track detail', () => {
  interface DeviceSimProfile {
    name: string;
    hint: Parameters<typeof resolveGraphicsConfig>[1];
    frameMsByLevel: readonly number[];
    expectedMinLevel: number;
    expectedMaxLevel: number;
    expectCarShadowsAtSettled: boolean;
  }

  const profiles: DeviceSimProfile[] = [
    {
      name: 'High-end phone (8 cores, 8GB, DPR 3.0)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 8,
        deviceMemoryGb: 8,
        devicePixelRatio: 3.0,
      },
      frameMsByLevel: [14.2, 12.8, 11.5, 10.4, 9.6, 8.8],
      expectedMinLevel: 0,
      expectedMaxLevel: 0,
      expectCarShadowsAtSettled: true,
    },
    {
      name: 'High-end tablet (8 cores, 8GB, DPR 2.5)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 8,
        deviceMemoryGb: 8,
        devicePixelRatio: 2.5,
      },
      frameMsByLevel: [14.6, 13.0, 11.8, 10.7, 9.8, 9.0],
      expectedMinLevel: 0,
      expectedMaxLevel: 0,
      expectCarShadowsAtSettled: true,
    },
    {
      name: 'Mid-range phone (6 cores, 4GB, DPR 2.5)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 6,
        deviceMemoryGb: 4,
        devicePixelRatio: 2.5,
      },
      // Cannot hold 60 FPS at lvl 0 (20.4ms) or lvl 1 (19.0ms); hits 60 FPS once lvl 2 trims scenery shadows/far cull
      frameMsByLevel: [20.4, 19.0, 15.6, 13.9, 12.6, 11.5],
      expectedMinLevel: 2,
      expectedMaxLevel: 2,
      expectCarShadowsAtSettled: true,
    },
    {
      name: 'Mid-range tablet (4 cores, 4GB, DPR 2.0)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 4,
        deviceMemoryGb: 4,
        devicePixelRatio: 2.0,
      },
      frameMsByLevel: [20.8, 15.8, 14.2, 12.9, 11.8, 10.8],
      expectedMinLevel: 1,
      expectedMaxLevel: 1,
      expectCarShadowsAtSettled: true,
    },
    {
      name: 'Low-end phone (4 cores, 2GB, DPR 1.75)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 4,
        deviceMemoryGb: 2,
        devicePixelRatio: 1.75,
      },
      // Even with low-end High defaults, heavy scene runs ~26ms -> adapts smoothly to lvl 4 (512 car-only shadows) -> 60 FPS
      frameMsByLevel: [26.0, 23.2, 20.8, 19.2, 15.5, 13.2],
      expectedMinLevel: 4,
      expectedMaxLevel: 4,
      expectCarShadowsAtSettled: true,
    },
    {
      name: 'Low-end tablet (2 cores, 2GB, DPR 1.5)',
      hint: {
        isSoftwareGl: false,
        isMobileOrTablet: true,
        hardwareConcurrency: 2,
        deviceMemoryGb: 2,
        devicePixelRatio: 1.5,
      },
      // Weakest GPU requires emergency lvl 5 to hit <=16.6ms (60 FPS)
      frameMsByLevel: [31.5, 28.0, 24.5, 21.8, 19.4, 15.7],
      expectedMinLevel: 5,
      expectedMaxLevel: 5,
      expectCarShadowsAtSettled: false,
    },
  ];

  for (const device of profiles) {
    const base = resolveGraphicsConfig('high', device.hint);
    const tracker = new RollingPerfTracker(36);
    const ctrl = new AdaptiveGraphicsController(base, true);
    let nowMs = 0;

    for (let step = 0; step < 12; step++) {
      const level = ctrl.getLevel();
      const baseFrameMs = device.frameMsByLevel[level];
      for (let f = 0; f < 36; f++) {
        // Inject minor realistic frame jitter without changing average target
        const jitter = f % 9 === 0 ? 1.1 : -0.14;
        tracker.recordFrame(baseFrameMs + jitter);
        nowMs += baseFrameMs + jitter;
      }
      const decision = ctrl.evaluate(tracker.getSnapshot(), nowMs);
      if (decision.changed) {
        tracker.reset();
      }
    }

    const settledLevel = ctrl.getLevel();
    const settledCfg = ctrl.getCurrentConfig();
    const settledSnap = tracker.getSnapshot();

    assert.ok(
      settledLevel >= device.expectedMinLevel && settledLevel <= device.expectedMaxLevel,
      `${device.name}: expected adaptive level in [${device.expectedMinLevel}..${device.expectedMaxLevel}], got ${settledLevel}`
    );
    assert.ok(
      settledSnap.fps >= 59.5,
      `${device.name}: expected settled FPS >= 59.5, got ${settledSnap.fps}`
    );

    // Verify cars & nearby track remain detailed across ALL device classes
    assert.equal(settledCfg.trafficUseClearcoat, true, `${device.name}: keep car clearcoat`);
    assert.equal(settledCfg.enableBumpMaps, true, `${device.name}: keep nearby road bump maps`);
    assert.equal(settledCfg.cockpitLightBudget, 'full', `${device.name}: keep cockpit lighting`);
    assert.ok(settledCfg.maxAnisotropyCap >= 4, `${device.name}: keep sharp nearby road anisotropy`);
    assert.ok(settledCfg.trafficLodDistanceM >= 46, `${device.name}: keep near cars detailed`);
    assert.equal(
      settledCfg.shadowsEnabled,
      device.expectCarShadowsAtSettled,
      `${device.name}: car shadow expectation`
    );
    if (settledLevel >= 2) {
      assert.equal(
        settledCfg.sceneryShadowsEnabled,
        false,
        `${device.name}: peripheral scenery shadows disabled before touching car/road detail`
      );
      assert.equal(settledCfg.propShadowDetail, false);
    }
  }
});

test('Performance monitor snapshot formats FPS, memory, loading time, quality, and reduced subsystems accurately', () => {
  assert.equal(formatLoadTimeLabel(null), '--');
  assert.equal(formatLoadTimeLabel(642), '642 ms');
  assert.equal(formatLoadTimeLabel(1450), '1.45s');

  assert.equal(
    formatMemoryUsageLabel({jsHeapUsedMb: 128.4, textures: 34, geometries: 92}),
    '128 MB · 34T/92G'
  );
  assert.equal(
    formatMemoryUsageLabel({jsHeapUsedMb: null, textures: 34, geometries: 92}),
    '34 tex · 92 geo'
  );

  const base = resolveGraphicsConfig('ultra', {
    isSoftwareGl: false,
    isMobileOrTablet: false,
    hardwareConcurrency: 12,
    deviceMemoryGb: 16,
    devicePixelRatio: 2,
  });

  const fullSnap = buildPerformanceMonitorSnapshot({
    perf: {sampleCount: 60, fps: 60, avgFrameMs: 16.6, p95FrameMs: 18.2},
    baseConfig: base,
    activeConfig: base,
    adaptiveLevel: 0,
    criticalMode: false,
    dpr: 2,
    loadTimeMs: 780,
    jsHeapUsedMb: 142,
    jsHeapLimitMb: 2048,
    textures: 42,
    geometries: 110,
    drawCalls: 95,
  });
  assert.equal(fullSnap.fpsTone, 'smooth');
  assert.equal(fullSnap.loadTimeLabel, '780 ms');
  assert.equal(fullSnap.graphicsLabel, 'Ultra');
  assert.deepEqual(fullSnap.reducedSubsystems, []);
  assert.equal(fullSnap.reductionSummary, 'Full preset quality');

  const critical = applyCriticalSmoothnessFloor(base);
  const criticalSnap = buildPerformanceMonitorSnapshot({
    perf: {sampleCount: 40, fps: 35, avgFrameMs: 28.5, p95FrameMs: 36},
    baseConfig: base,
    activeConfig: critical,
    adaptiveLevel: MAX_ADAPTIVE_GRAPHICS_LEVEL,
    criticalMode: true,
    dpr: critical.dprCap,
    loadTimeMs: 1250,
    jsHeapUsedMb: null,
    textures: 40,
    geometries: 108,
    drawCalls: 72,
  });
  assert.equal(criticalSnap.fpsTone, 'low');
  assert.equal(criticalSnap.graphicsLabel, 'Ultra (Safe Mode)');
  assert.deepEqual(criticalSnap.reducedSubsystems, [
    'shadows',
    'reflections',
    'particles',
    'draw_distance',
    'textures',
  ]);
  assert.equal(
    criticalSnap.reductionSummary,
    'Trimmed: Shadows, Reflections, Particles, Draw Dist, Textures'
  );
});

test('AdaptiveGraphicsController engages critical smoothness safe mode below ~41 FPS at Level 5 and recovers when headroom returns', () => {
  const base = resolveGraphicsConfig('high', {
    isSoftwareGl: false,
    isMobileOrTablet: true,
    hardwareConcurrency: 6,
    deviceMemoryGb: 4,
    devicePixelRatio: 2.5,
  });
  const ctrl = new AdaptiveGraphicsController(base, true);
  let now = 0;

  // Step down rapidly under sustained heavy GPU load to Level 5 (0 -> 2 -> 4 -> 5)
  for (let i = 0; i < 3; i++) {
    now += 2200;
    ctrl.evaluate({sampleCount: 30, fps: 30, avgFrameMs: 33.3, p95FrameMs: 44}, now);
  }
  assert.equal(ctrl.getLevel(), MAX_ADAPTIVE_GRAPHICS_LEVEL);
  assert.equal(ctrl.isCriticalMode(), false);

  // Device still struggles below 41 FPS -> engage critical smoothness floor
  now += 2200;
  const criticalDecision = ctrl.evaluate(
    {sampleCount: 30, fps: 34, avgFrameMs: 29.4, p95FrameMs: 38},
    now
  );
  assert.equal(criticalDecision.changed, true);
  assert.equal(criticalDecision.criticalMode, true);
  assert.equal(criticalDecision.config.shadowsEnabled, false);
  assert.equal(criticalDecision.config.trafficUseClearcoat, false);
  assert.equal(criticalDecision.config.enableBumpMaps, false);
  assert.equal(criticalDecision.config.maxAnisotropyCap, 1);
  assert.ok(criticalDecision.config.reflectionScale <= 0.12);
  assert.ok(criticalDecision.config.weatherParticleRatio <= 0.16);
  assert.ok(criticalDecision.config.farCullDistanceM <= 80);

  // Sustained smooth 64 FPS past recovery cooldown exits safe mode cleanly back to Level 5
  now += 20000;
  const recoverDecision = ctrl.evaluate(
    {sampleCount: 40, fps: 64, avgFrameMs: 15.6, p95FrameMs: 19.0},
    now
  );
  assert.equal(recoverDecision.changed, true);
  assert.equal(recoverDecision.criticalMode, false);
  assert.equal(recoverDecision.level, MAX_ADAPTIVE_GRAPHICS_LEVEL);
});
