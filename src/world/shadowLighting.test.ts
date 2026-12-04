import assert from 'node:assert/strict';
import test from 'node:test';
import {BACKGROUND_ORDER, BACKGROUND_PRESETS} from './backgrounds';
import {
  computeShowroomKeyShadowConfig,
  computeSunShadowLightConfig,
  computeTexelSnappedShadowOffset,
  normalizeShadowDirection,
} from './shadowLighting';

test('normalizeShadowDirection enforces minimum elevation and unit length', () => {
  const lowSunset = normalizeShadowDirection(BACKGROUND_PRESETS.golden_sunset.sunDirection);
  const len = Math.hypot(lowSunset[0], lowSunset[1], lowSunset[2]);
  assert.ok(Math.abs(len - 1) < 1e-6);
  assert.ok(lowSunset[1] >= 0.279, `Expected elevated shadow vector, got y=${lowSunset[1]}`);
});

test('never activates both sun and showroom directional shadow casters simultaneously', () => {
  for (const bgId of BACKGROUND_ORDER) {
    const bg = BACKGROUND_PRESETS[bgId];
    for (const isShowroomMode of [true, false]) {
      for (const isSoftwareGl of [false, true]) {
        const sunCfg = computeSunShadowLightConfig({
          backgroundId: bgId,
          weatherId: 'clear',
          nightFactor: bg.nightFactor,
          isShowroomMode,
          isSoftwareGl,
        });
        const keyCfg = computeShowroomKeyShadowConfig({
          nightFactor: bg.nightFactor,
          isShowroomMode,
          isSoftwareGl,
        });

        const activeCasters = Number(sunCfg.castShadow) + Number(keyCfg.castShadow);
        assert.equal(
          activeCasters,
          1,
          `Exactly 1 directional shadow caster should be active for ${bgId} showroom=${isShowroomMode}`
        );
      }
    }
  }
});

test('shadow softness increases in diffused weather and covers forward driving corridor', () => {
  const clear = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
  });
  const fog = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'fog',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
  });

  assert.ok(fog.shadowRadius > clear.shadowRadius);
  assert.ok(clear.shadowRadius >= 3.0);
  assert.equal(clear.mapSize, 2048);
  assert.ok(clear.target[2] < -15, 'Driving shadow target should lead ahead of camera');
  assert.ok(clear.position[1] > clear.target[1] + 12);
});

test('dynamic sun direction and solar elevation adjust shadow light vector and penumbra', () => {
  const dawn = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0.22,
    sunDirection: [0.9, 0.13, -0.4],
    solarElevationDeg: 7.5,
    isShowroomMode: false,
    isSoftwareGl: false,
  });
  const noon = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    sunDirection: [0.04, 0.93, -0.37],
    solarElevationDeg: 68,
    isShowroomMode: false,
    isSoftwareGl: false,
  });

  assert.ok(noon.position[1] > dawn.position[1], 'Noon sun light sits much higher than dawn');
  assert.ok(dawn.position[0] > noon.position[0], 'Dawn sun sits east (+X) vs noon near center');
  assert.ok(dawn.shadowRadius > noon.shadowRadius, 'Low sun casts softer penumbra');
});

test('focused mobile shadowDistanceM tightens shadow frustum for sharper near-car shadows', () => {
  const desktop = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
    shadowMapSizeOverride: 2048,
    shadowDistanceM: 54,
  });
  const mobile = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
    shadowMapSizeOverride: 1024,
    shadowDistanceM: 34,
  });

  assert.ok(mobile.frustumHalfWidth < desktop.frustumHalfWidth);
  assert.ok(mobile.frustumHalfHeight < desktop.frustumHalfHeight);
  const mobilePxPerM = mobile.mapSize / (mobile.frustumHalfWidth * 2);
  assert.ok(mobilePxPerM >= 25, `Expected crisp >=25 px/m mobile shadow density, got ${mobilePxPerM}`);
});

test('computeTexelSnappedShadowOffset keeps moving world locked to exact light-space texel grid', () => {
  const dir = normalizeShadowDirection([0.42, 0.56, -0.71]);
  const frustumHalfW = 28;
  const frustumHalfH = 30;
  const mapSize = 1024;
  const texelX = (frustumHalfW * 2) / mapSize;
  const texelY = (frustumHalfH * 2) / mapSize;

  // Orthonormal light basis matching computeTexelSnappedShadowOffset
  let rx = -dir[2];
  let rz = dir[0];
  const rLen = Math.hypot(rx, rz);
  rx /= rLen;
  rz /= rLen;
  const ux = -dir[1] * rz;
  const uy = dir[0] * rz - dir[2] * rx;
  const uz = dir[1] * rx;
  const uLen = Math.hypot(ux, uy, uz);
  const nux = ux / uLen;
  const nuy = uy / uLen;
  const nuz = uz / uLen;

  for (const s of [0, 3.17, 18.42, 127.89, 412.63]) {
    const worldShiftX = -1.73;
    const worldShiftY = -0.84;
    const [ox, oy, oz] = computeTexelSnappedShadowOffset({
      worldShiftX,
      worldShiftY,
      worldShiftZ: s,
      sunDirection: dir,
      frustumHalfWidth: frustumHalfW,
      frustumHalfHeight: frustumHalfH,
      mapSize,
    });
    const relX = worldShiftX - ox;
    const relY = worldShiftY - oy;
    const relZ = s - oz;
    const snappedU = (relX * rx + relZ * rz) / texelX;
    const snappedV = (relX * nux + relY * nuy + relZ * nuz) / texelY;
    assert.ok(Math.abs(snappedU - Math.round(snappedU)) < 1e-6);
    assert.ok(Math.abs(snappedV - Math.round(snappedV)) < 1e-6);
  }
});

test('mobile enforces single directional sun light with <=1024 shadow map and tight near-car frustum', () => {
  const mobileHigh = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
    isMobile: true,
    shadowMapSizeOverride: 2048,
    shadowDistanceM: 38,
  });
  const desktop = computeSunShadowLightConfig({
    backgroundId: 'alpine_day',
    weatherId: 'clear',
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
    isMobile: false,
    shadowMapSizeOverride: 2048,
    shadowDistanceM: 54,
  });

  assert.equal(mobileHigh.castShadow, true);
  assert.ok(mobileHigh.mapSize <= 1024, `Expected mobile mapSize <= 1024, got ${mobileHigh.mapSize}`);
  assert.ok(mobileHigh.frustumHalfWidth <= 16, `Expected tight mobile frustum width, got ${mobileHigh.frustumHalfWidth}`);
  assert.ok(mobileHigh.frustumHalfHeight <= 18, `Expected tight mobile frustum height, got ${mobileHigh.frustumHalfHeight}`);
  assert.equal(mobileHigh.target[2], -10);
  assert.ok(mobileHigh.frustumHalfWidth < desktop.frustumHalfWidth);

  const keyCfg = computeShowroomKeyShadowConfig({
    nightFactor: 0,
    isShowroomMode: false,
    isSoftwareGl: false,
  });
  assert.equal(Number(mobileHigh.castShadow) + Number(keyCfg.castShadow), 1);
});


test('computeTexelSnappedShadowOffset reuses a supplied output tuple', () => {
  const params = {
    worldShiftX: -1.73,
    worldShiftY: -0.84,
    worldShiftZ: 127.89,
    sunDirection: BACKGROUND_PRESETS.golden_sunset.sunDirection,
    frustumHalfWidth: 18,
    frustumHalfHeight: 20,
    mapSize: 1024,
  };
  const expected = computeTexelSnappedShadowOffset(params);
  const out: [number, number, number] = [0, 0, 0];
  const actual = computeTexelSnappedShadowOffset({...params, out});
  assert.equal(actual, out);
  assert.deepEqual(actual, expected);
});
