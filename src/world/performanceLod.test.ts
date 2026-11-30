import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EnvironmentMapCache,
  RollingPerfTracker,
  evaluateObjectLod,
  nextFastRandom,
} from './performanceLod';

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
