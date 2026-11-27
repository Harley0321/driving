import test from 'node:test';
import assert from 'node:assert/strict';
import {WEATHER_PRESETS} from '../constants';
import {BACKGROUND_PRESETS, computeEffectiveAtmosphere} from './backgrounds';
import {computeDynamicInteriorLighting} from './interiorLighting';

test('dynamic interior lighting scales dome fill down and emissive cluster/buttons up from day to night', () => {
  const dayAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.alpine_day,
    WEATHER_PRESETS.clear
  );
  const sunsetAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.golden_sunset,
    WEATHER_PRESETS.clear
  );
  const nightAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.night_city,
    WEATHER_PRESETS.clear
  );

  const day = computeDynamicInteriorLighting({
    atmosphere: dayAtm,
    weatherId: 'clear',
    ambientHex: 0x38bdf8,
    dialAccentHex: '#38bdf8',
    engineRunning: true,
    timeSec: 1.0,
  });
  const sunset = computeDynamicInteriorLighting({
    atmosphere: sunsetAtm,
    weatherId: 'clear',
    ambientHex: 0x38bdf8,
    dialAccentHex: '#38bdf8',
    engineRunning: true,
    timeSec: 1.0,
  });
  const night = computeDynamicInteriorLighting({
    atmosphere: nightAtm,
    weatherId: 'clear',
    ambientHex: 0x38bdf8,
    dialAccentHex: '#38bdf8',
    engineRunning: true,
    timeSec: 1.0,
  });

  assert.ok(day.darknessFactor < sunset.darknessFactor);
  assert.ok(sunset.darknessFactor < night.darknessFactor);

  // Exterior cabin dome bounce drops at night while emissive instruments, ambient LEDs & buttons increase
  assert.ok(day.domeIntensity > sunset.domeIntensity);
  assert.ok(sunset.domeIntensity > night.domeIntensity);

  assert.ok(night.clusterEmissiveIntensity > sunset.clusterEmissiveIntensity);
  assert.ok(sunset.clusterEmissiveIntensity > day.clusterEmissiveIntensity);

  assert.ok(night.buttonBacklightIntensity > sunset.buttonBacklightIntensity);
  assert.ok(sunset.buttonBacklightIntensity > day.buttonBacklightIntensity);

  assert.ok(night.ambientStripIntensity > day.ambientStripIntensity);
  assert.ok(night.cabinAmbientFillIntensity > day.cabinAmbientFillIntensity);

  // Golden sunset retains strong warm dash bounce from low-angle sunlight
  assert.ok(sunset.dashBounceIntensity > night.dashBounceIntensity);
});

test('standby ignition dims screens and button backlights while pulsing start button subtly', () => {
  const nightAtm = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.night_city,
    WEATHER_PRESETS.clear
  );

  const running = computeDynamicInteriorLighting({
    atmosphere: nightAtm,
    weatherId: 'clear',
    ambientHex: 0xf59e0b,
    dialAccentHex: '#f59e0b',
    engineRunning: true,
    timeSec: 0,
  });
  const standbyA = computeDynamicInteriorLighting({
    atmosphere: nightAtm,
    weatherId: 'clear',
    ambientHex: 0xf59e0b,
    dialAccentHex: '#f59e0b',
    engineRunning: false,
    timeSec: 0,
  });
  const standbyB = computeDynamicInteriorLighting({
    atmosphere: nightAtm,
    weatherId: 'clear',
    ambientHex: 0xf59e0b,
    dialAccentHex: '#f59e0b',
    engineRunning: false,
    timeSec: Math.PI / (2 * 2.8),
  });

  assert.ok(running.clusterEmissiveIntensity > standbyA.clusterEmissiveIntensity);
  assert.ok(running.buttonBacklightIntensity > standbyA.buttonBacklightIntensity);
  assert.ok(running.ambientStripIntensity > standbyA.ambientStripIntensity);
  assert.equal(running.startButtonEmissiveHex, 0x10b981);
  assert.equal(standbyA.startButtonEmissiveHex, 0xef4444);
  assert.notEqual(standbyA.startButtonIntensity, standbyB.startButtonIntensity);
});

test('inclement weather (fog and rain) gently dims sky dome and elevates interior backlit readability', () => {
  const clearDay = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.alpine_day,
    WEATHER_PRESETS.clear
  );
  const fogDay = computeEffectiveAtmosphere(
    BACKGROUND_PRESETS.alpine_day,
    WEATHER_PRESETS.fog
  );

  const clearLighting = computeDynamicInteriorLighting({
    atmosphere: clearDay,
    weatherId: 'clear',
    ambientHex: 0x38bdf8,
    dialAccentHex: 0x38bdf8,
    engineRunning: true,
    timeSec: 2,
  });
  const fogLighting = computeDynamicInteriorLighting({
    atmosphere: fogDay,
    weatherId: 'fog',
    ambientHex: 0x38bdf8,
    dialAccentHex: 0x38bdf8,
    engineRunning: true,
    timeSec: 2,
  });

  assert.ok(fogLighting.domeIntensity < clearLighting.domeIntensity);
  assert.ok(fogLighting.buttonBacklightIntensity > clearLighting.buttonBacklightIntensity);
  assert.ok(fogLighting.clusterEmissiveIntensity > clearLighting.clusterEmissiveIntensity);
});
