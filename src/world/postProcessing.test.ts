import assert from 'node:assert/strict';
import test from 'node:test';
import {computeBloomProfile} from './postProcessing';

test('bloom profile disables post-processing on software WebGL and low tier', () => {
  const software = computeBloomProfile({
    isShowroom: false,
    nightFactor: 0,
    weatherId: 'clear',
    fogBlend: 0.08,
    tier: 'high',
    isSoftwareGl: true,
  });
  assert.equal(software.enabled, false);
  assert.equal(software.samples, 0);

  const low = computeBloomProfile({
    isShowroom: false,
    nightFactor: 1,
    weatherId: 'clear',
    fogBlend: 0.08,
    tier: 'low',
    isSoftwareGl: false,
  });
  assert.equal(low.enabled, false);
});

test('bloom profile scales subtly between showroom, daytime sun glare, and night/fog headlights', () => {
  const showroom = computeBloomProfile({
    isShowroom: true,
    nightFactor: 0,
    weatherId: 'clear',
    fogBlend: 0.08,
    tier: 'high',
    isSoftwareGl: false,
  });
  const day = computeBloomProfile({
    isShowroom: false,
    nightFactor: 0,
    weatherId: 'clear',
    fogBlend: 0.08,
    tier: 'high',
    isSoftwareGl: false,
  });
  const fog = computeBloomProfile({
    isShowroom: false,
    nightFactor: 0,
    weatherId: 'fog',
    fogBlend: 0.74,
    tier: 'medium',
    isSoftwareGl: false,
  });
  const night = computeBloomProfile({
    isShowroom: false,
    nightFactor: 1.0,
    weatherId: 'clear',
    fogBlend: 0.08,
    tier: 'ultra',
    isSoftwareGl: false,
  });

  assert.equal(showroom.enabled, true);
  assert.equal(day.enabled, true);
  assert.equal(day.samples, 4);
  assert.equal(fog.samples, 2);
  assert.ok(day.threshold > night.threshold);
  assert.ok(night.strength > day.strength);
  assert.ok(fog.strength > day.strength);
  assert.ok(night.strength <= 0.45, 'Bloom strength must stay subtle');
});
