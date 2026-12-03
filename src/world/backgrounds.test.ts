import test from 'node:test';
import assert from 'node:assert/strict';
import {WEATHER_PRESETS} from '../constants';
import type {WeatherId} from '../types';
import {
  BACKGROUND_ORDER,
  BACKGROUND_PRESETS,
  blendRidgeWithAtmosphere,
  computeEffectiveAtmosphere,
  computeRidgeColor,
  computeRidgeHeight,
} from './backgrounds';

test('all 8 realistic backgrounds have valid sun directions, colors, and distinct profiles', () => {
  assert.equal(BACKGROUND_ORDER.length, 8);
  const labels = new Set<string>();
  for (const id of BACKGROUND_ORDER) {
    const bg = BACKGROUND_PRESETS[id];
    assert.ok(bg, `missing preset ${id}`);
    assert.ok(!labels.has(bg.label), `duplicate label ${bg.label}`);
    labels.add(bg.label);

    const [sx, sy, sz] = bg.sunDirection;
    const mag = Math.hypot(sx, sy, sz);
    assert.ok(Math.abs(mag - 1) < 0.05, `${id} sunDirection must be near unit vector`);
    assert.ok(bg.sunIntensity > 0, `${id} sunIntensity > 0`);
    assert.ok(bg.ambientIntensity > 0, `${id} ambientIntensity > 0`);
  }
});

test('effective atmosphere blends cleanly across all 32 background x weather pairs', () => {
  const weathers: WeatherId[] = ['clear', 'rain', 'snow', 'fog'];
  for (const bgId of BACKGROUND_ORDER) {
    const bg = BACKGROUND_PRESETS[bgId];
    for (const wId of weathers) {
      const atm = computeEffectiveAtmosphere(bg, WEATHER_PRESETS[wId]);
      assert.ok(atm.fogDensity >= bg.fogBaseDensity, `${bgId}/${wId} fogDensity`);
      assert.ok(atm.cloudDensity >= bg.cloudDensity && atm.cloudDensity <= 1, `${bgId}/${wId} cloudDensity`);
      assert.ok(atm.sunIntensity > 0 && atm.ambientIntensity > 0, `${bgId}/${wId} lights`);
    }

    const clearAtm = computeEffectiveAtmosphere(bg, WEATHER_PRESETS.clear);
    const fogAtm = computeEffectiveAtmosphere(bg, WEATHER_PRESETS.fog);
    assert.ok(fogAtm.fogDensity > clearAtm.fogDensity, `${bgId} fog denser than clear`);
    assert.ok(fogAtm.sunIntensity < clearAtm.sunIntensity, `${bgId} fog dims sun`);
  }

  const nightAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.night_city,
    WEATHER_PRESETS.clear
  );
  const alpineAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.alpine_day,
    WEATHER_PRESETS.clear
  );
  assert.ok(nightAtm.headlightIntensity > alpineAtm.headlightIntensity);
  assert.ok(nightAtm.streetlampGlow > alpineAtm.streetlampGlow);
});

test('horizon ridge generator creates realistic mountains, cliffs, snow peaks, canyon mesas, and coastal ocean opening', () => {
  const alpineHeights = Array.from({length: 16}, (_, i) =>
    computeRidgeHeight((i / 16) * Math.PI * 2, 'alpine', 'outer')
  );
  assert.ok(Math.max(...alpineHeights) > 30, 'alpine outer peaks reach > 30m');

  const mountainCliffHeights = Array.from({length: 16}, (_, i) =>
    computeRidgeHeight((i / 16) * Math.PI * 2, 'mountain_cliff', 'outer')
  );
  assert.ok(Math.max(...mountainCliffHeights) > 36, 'mountain cliffs reach > 36m');

  const snowHeights = Array.from({length: 16}, (_, i) =>
    computeRidgeHeight((i / 16) * Math.PI * 2, 'snow_alpine', 'outer')
  );
  assert.ok(Math.max(...snowHeights) > 38, 'snow alpine peaks reach > 38m');

  // Coastal ocean opens up along positive sin(angleRad) (right/east side of coastal road)
  const eastOcean = computeRidgeHeight(Math.PI * 0.5, 'coastal_ocean', 'inner');
  const westCliff = computeRidgeHeight(Math.PI * 1.5, 'coastal_ocean', 'inner');
  assert.ok(eastOcean < 1, 'ocean side stays open water horizon');
  assert.ok(westCliff > 5, 'landward side forms coastal cliffs');

  // Ridge vertex colors stay within [0, 1] RGB
  for (const mode of [
    'alpine',
    'mountain_cliff',
    'snow_alpine',
    'sunset_ridge',
    'coastal_ocean',
    'skyline',
    'canyon',
    'misty_ridge',
  ] as const) {
    for (const h of [0, 0.5, 1]) {
      const [r, g, b] = computeRidgeColor(h, mode, false);
      assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1, `${mode} RGB in [0,1]`);
    }
  }
});

test('blendRidgeWithAtmosphere applies stronger aerial haze to outer ridges than inner foothills', () => {
  const baseRgb: [number, number, number] = [0.2, 0.25, 0.22];
  const inner = blendRidgeWithAtmosphere(baseRgb, 0xbfe0f7, 0xc5e0f5, 'inner', 0.0022, 0, 0.4);
  const outer = blendRidgeWithAtmosphere(baseRgb, 0xbfe0f7, 0xc5e0f5, 'outer', 0.0022, 0, 0.4);
  for (const c of [...inner, ...outer]) {
    assert.ok(c >= 0 && c <= 1, 'blended ridge RGB stays in [0, 1]');
  }
  assert.ok(outer[2] > inner[2] && inner[2] > baseRgb[2], 'outer ridge blends deeper toward horizon sky');
});

