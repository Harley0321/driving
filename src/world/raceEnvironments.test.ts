import test from 'node:test';
import assert from 'node:assert/strict';
import {BACKGROUND_PRESETS} from './backgrounds';
import {RACE_TRACK_ORDER, RACE_TRACK_PRESETS} from './raceTracks';
import {
  RACE_ENVIRONMENTS,
  getRaceEnvironmentSpec,
  getRaceTreeSpecies,
  resolveRaceBackgroundPreset,
  resolveRaceBushFoliageHex,
  resolveRaceTreeFoliageHex,
  shouldShowRaceStreetlamps,
} from './raceEnvironments';

test('Every race track has a distinct original environment and aligned biome preset', () => {
  const landmarks = new Set<string>();
  for (const trackId of RACE_TRACK_ORDER) {
    const env = RACE_ENVIRONMENTS[trackId];
    const track = RACE_TRACK_PRESETS[trackId];
    assert.ok(env, `Missing environment spec for ${trackId}`);
    assert.equal(
      track.defaultBackgroundId,
      env.backgroundId,
      `${trackId} defaultBackgroundId should match race environment biome`
    );
    assert.ok(env.locationLabel.length > 4);
    assert.ok(env.landmarkLabel.length > 4);
    assert.ok(env.kerbPrimaryHex.startsWith('#'));
    assert.ok(env.kerbSecondaryHex.startsWith('#'));
    assert.equal(landmarks.has(env.landmarkId), false, `Duplicate landmark ${env.landmarkId}`);
    landmarks.add(env.landmarkId);
  }
});

test('Circuit-specific attributes match each original biome environment', () => {
  assert.equal(getRaceEnvironmentSpec('interlagos').showLake, true);
  assert.equal(getRaceEnvironmentSpec('interlagos').showSkyline, true);
  assert.equal(getRaceEnvironmentSpec('interlagos').kerbPrimaryHex, '#16a34a');
  assert.equal(getRaceEnvironmentSpec('interlagos').kerbSecondaryHex, '#facc15');
  assert.equal(getRaceEnvironmentSpec('spa').kerbSecondaryHex, '#facc15');
  assert.equal(getRaceEnvironmentSpec('suzuka').landmarkId, 'suzuka_ferris_wheel');
  assert.equal(getRaceEnvironmentSpec('cota').landmarkId, 'cota_observation_spire');
  assert.equal(getRaceEnvironmentSpec('lemans').landmarkId, 'lemans_dunlop_bridge');
  assert.equal(getRaceTreeSpecies('spa', 0, 1), 'pine');
});

test('resolveRaceBackgroundPreset preserves authentic biome defaults and respects night override', () => {
  const bathurst = resolveRaceBackgroundPreset(BACKGROUND_PRESETS, 'desert_canyon', 'bathurst');
  assert.equal(bathurst.bg.id, 'desert_canyon');
  assert.equal(bathurst.bg.zenithHex, RACE_ENVIRONMENTS.bathurst.zenithHex);
  assert.equal(bathurst.bg.nightFactor, 0);

  const nightRace = resolveRaceBackgroundPreset(BACKGROUND_PRESETS, 'night_city', 'spa');
  assert.equal(nightRace.bg.id, 'night_city');
  assert.ok(nightRace.bg.nightFactor >= 0.8);
  assert.equal(nightRace.bg.zenithHex, BACKGROUND_PRESETS.night_city.zenithHex);
});

test('Helix Loop keeps cherry blossoms on broadleaf trees while pines and bushes stay evergreen', () => {
  const helixLoop = getRaceEnvironmentSpec('suzuka');
  assert.equal(resolveRaceTreeFoliageHex(helixLoop, 'broadleaf', 'clear', 0xffffff), 0xffe2ec);
  assert.equal(resolveRaceTreeFoliageHex(helixLoop, 'pine', 'clear', 0xffffff), 0x356137);
  assert.equal(resolveRaceBushFoliageHex(helixLoop, 'clear', 0xffffff), 0x46733f);
  assert.equal(resolveRaceTreeFoliageHex(helixLoop, 'broadleaf', 'snow', 0xe2e8f0), 0xe2e8f0);
});

test('Rural daytime circuits hide highway streetlamps while night and fog show track lighting', () => {
  assert.equal(shouldShowRaceStreetlamps(true, 0, 'clear'), false);
  assert.equal(shouldShowRaceStreetlamps(true, 0.85, 'clear'), true);
  assert.equal(shouldShowRaceStreetlamps(true, 0, 'fog'), true);
  assert.equal(shouldShowRaceStreetlamps(false, 0, 'clear'), true);
});
