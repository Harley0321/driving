import assert from 'node:assert/strict';
import test from 'node:test';
import {WEATHER_PRESETS} from '../constants';
import type {TimeOfDayId} from '../types';
import {BACKGROUND_ORDER, BACKGROUND_PRESETS, computeEffectiveAtmosphere} from './backgrounds';
import {
  TIME_OF_DAY_ORDER,
  TIME_OF_DAY_PRESETS,
  computeDynamicSunState,
  computeSolarDirection,
  kelvinToHex,
  resolveEffectiveTimeOfDayId,
} from './sunSystem';

function unpackRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

test('kelvinToHex produces warm amber for low Kelvin and cool crisp blue-white for high Kelvin', () => {
  const warmSunset = kelvinToHex(2200);
  const goldenHour = kelvinToHex(2700);
  const solarNoon = kelvinToHex(6200);
  const moonlight = kelvinToHex(8800);

  const [sr, sg, sb] = unpackRgb(warmSunset);
  const [gr, gg, gb] = unpackRgb(goldenHour);
  const [nr, ng, nb] = unpackRgb(solarNoon);
  const [mr, mg, mb] = unpackRgb(moonlight);

  assert.ok(sr > sg && sg > sb, `2200K must be red-amber (${sr},${sg},${sb})`);
  assert.ok(gb > sb && gr === 255, `2700K warmer gold than 2200K`);
  assert.ok(Math.abs(nr - nb) < 35 && ng > 235, `6200K must be neutral daylight white`);
  assert.ok(mb >= mg && mg >= mr, `8800K moonlight must shift cool blue (${mr},${mg},${mb})`);
});

test('computeSolarDirection sweeps solar elevation and east-to-west azimuth along unit sphere', () => {
  const dawnDir = computeSolarDirection(
    TIME_OF_DAY_PRESETS.dawn.elevationDeg,
    TIME_OF_DAY_PRESETS.dawn.azimuthDeg
  );
  const noonDir = computeSolarDirection(
    TIME_OF_DAY_PRESETS.noon.elevationDeg,
    TIME_OF_DAY_PRESETS.noon.azimuthDeg
  );
  const goldenDir = computeSolarDirection(
    TIME_OF_DAY_PRESETS.golden_hour.elevationDeg,
    TIME_OF_DAY_PRESETS.golden_hour.azimuthDeg
  );

  for (const [label, v] of [
    ['dawn', dawnDir],
    ['noon', noonDir],
    ['golden_hour', goldenDir],
  ] as const) {
    const len = Math.hypot(v[0], v[1], v[2]);
    assert.ok(Math.abs(len - 1) < 1e-3, `${label} solar vector must be unit length`);
  }

  assert.ok(noonDir[1] > goldenDir[1] && noonDir[1] > dawnDir[1], 'noon sun must sit higher than dawn/golden hour');
  assert.ok(dawnDir[0] > 0, 'dawn sun rises in eastern (+X) sky');
  assert.ok(goldenDir[0] < 0, 'golden hour sun sets toward western (-X) sky');
});

test('computeDynamicSunState creates realistic progression across all times of day and resolves auto deterministically', () => {
  for (const bgId of BACKGROUND_ORDER) {
    const resolved = resolveEffectiveTimeOfDayId('auto', bgId);
    assert.notEqual(resolved, 'auto');
    const autoState = computeDynamicSunState({
      timeOfDay: 'auto',
      background: BACKGROUND_PRESETS[bgId],
      weather: WEATHER_PRESETS.clear,
    });
    assert.equal(autoState.effectiveTimeId, resolved);
    assert.equal(autoState.sunHex, BACKGROUND_PRESETS[bgId].sunHex);
  }

  const alpine = BACKGROUND_PRESETS.alpine_day;
  const states: Record<TimeOfDayId, ReturnType<typeof computeDynamicSunState>> = Object.fromEntries(
    TIME_OF_DAY_ORDER.map((id) => [
      id,
      computeDynamicSunState({
        timeOfDay: id,
        background: alpine,
        weather: WEATHER_PRESETS.clear,
      }),
    ])
  ) as Record<TimeOfDayId, ReturnType<typeof computeDynamicSunState>>;

  assert.ok(states.noon.sunIntensity > states.morning.sunIntensity);
  assert.ok(states.morning.sunIntensity > states.golden_hour.sunIntensity);
  assert.ok(states.golden_hour.sunIntensity > states.dusk.sunIntensity);
  assert.ok(states.dusk.sunIntensity > states.night.sunIntensity);

  assert.ok(states.night.nightFactor > states.dusk.nightFactor);
  assert.ok(states.dusk.nightFactor > states.golden_hour.nightFactor);
  assert.equal(states.noon.nightFactor, 0);

  assert.ok(states.night.streetlampGlow > states.golden_hour.streetlampGlow);
  assert.equal(states.noon.streetlampGlow, 0);
  assert.ok(states.night.headlightDemand > states.noon.headlightDemand);
});

test('computeEffectiveAtmosphere integrates explicit TimeOfDay overrides with weather attenuation', () => {
  const alpine = BACKGROUND_PRESETS.alpine_day;
  const noonClear = computeEffectiveAtmosphere(alpine, WEATHER_PRESETS.clear, 'noon');
  const duskClear = computeEffectiveAtmosphere(alpine, WEATHER_PRESETS.clear, 'dusk');
  const nightClear = computeEffectiveAtmosphere(alpine, WEATHER_PRESETS.clear, 'night');
  const noonFog = computeEffectiveAtmosphere(alpine, WEATHER_PRESETS.fog, 'noon');

  assert.ok(noonClear.sunIntensity > duskClear.sunIntensity);
  assert.ok(duskClear.sunIntensity > nightClear.sunIntensity);
  assert.ok(nightClear.streetlampGlow > noonClear.streetlampGlow);
  assert.ok(noonClear.sunDirection[1] > duskClear.sunDirection[1]);
  assert.ok(noonClear.sunIntensity > noonFog.sunIntensity);
  assert.equal(noonClear.solarClockLabel, '12:30');
  assert.equal(nightClear.sunKelvin, 8800);
});
