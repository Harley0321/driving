import test from 'node:test';
import assert from 'node:assert/strict';
import {RACE_TRACK_ORDER} from './raceTracks';
import {
  RACE_ENVIRONMENTS,
  getRaceEnvironmentSpec,
  getRaceTreeSpecies,
} from './raceEnvironments';

test('Every race track has a distinct real-life location environment and landmark', () => {
  const landmarks = new Set<string>();
  for (const trackId of RACE_TRACK_ORDER) {
    const env = RACE_ENVIRONMENTS[trackId];
    assert.ok(env, `Missing environment spec for ${trackId}`);
    assert.ok(env.locationLabel.length > 4);
    assert.ok(env.landmarkLabel.length > 4);
    assert.ok(env.kerbPrimaryHex.startsWith('#'));
    assert.ok(env.kerbSecondaryHex.startsWith('#'));
    assert.equal(landmarks.has(env.landmarkId), false, `Duplicate landmark ${env.landmarkId}`);
    landmarks.add(env.landmarkId);
  }
});

test('Circuit-specific authentic attributes match real-life locations', () => {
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
