import type {WeatherId} from '../types';
import {lerpHexColor, type EffectiveAtmosphere} from './backgrounds';

export interface InteriorLightingInput {
  atmosphere: EffectiveAtmosphere;
  weatherId: WeatherId;
  ambientHex: number;
  dialAccentHex: number | string;
  engineRunning: boolean;
  timeSec: number;
}

export interface InteriorLightingState {
  /** Normalized 0 (bright clear midday) -> 1 (deep night / dense gloom). */
  darknessFactor: number;
  /** Overhead sky/dome fill light inside the cabin. */
  domeColorHex: number;
  domeIntensity: number;
  /** Lower dash / windshield bounce light. */
  dashBounceColorHex: number;
  dashBounceIntensity: number;
  /** Soft indirect ambient LED / instrument spill light over console & footwell. */
  cabinAmbientFillColorHex: number;
  cabinAmbientFillIntensity: number;
  /** Instrument cluster backlit emissive strength. */
  clusterEmissiveIntensity: number;
  /** Center infotainment display backlit emissive strength. */
  infotainmentEmissiveIntensity: number;
  /** Analog dash chronometer backlit emissive strength. */
  chronoEmissiveIntensity: number;
  /** Dashboard rotary dial halos, toggle LEDs, and steering-wheel button backlight color & intensity. */
  buttonBacklightColorHex: number;
  buttonBacklightIntensity: number;
  /** Door trim, dash under-strip, console & footwell ambient LED strip intensity. */
  ambientStripIntensity: number;
  /** Start/Stop button base albedo, emissive color & intensity. */
  startButtonColorHex: number;
  startButtonEmissiveHex: number;
  startButtonIntensity: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function parseHexColor(hex: number | string, fallback = 0x38bdf8): number {
  if (typeof hex === 'number' && Number.isFinite(hex)) {
    return hex & 0xffffff;
  }
  if (typeof hex === 'string') {
    const cleaned = hex.trim().replace(/^#/, '');
    const parsed = Number.parseInt(cleaned, 16);
    if (Number.isFinite(parsed)) {
      return parsed & 0xffffff;
    }
  }
  return fallback;
}

/**
 * Pure dynamic interior lighting solver that adapts cabin fill lights,
 * ambient LED strips, instrument cluster luminescence, and tactile switchgear
 * backlighting to time of day, sky/sun atmosphere, weather, and ignition state.
 */
export function computeDynamicInteriorLighting(
  input: InteriorLightingInput
): InteriorLightingState {
  const {atmosphere, weatherId, ambientHex, dialAccentHex, engineRunning, timeSec} =
    input;

  const night = clamp(atmosphere.nightFactor, 0, 1);
  const sunNorm = clamp(atmosphere.sunIntensity / 2.8, 0, 1);
  const ambientNorm = clamp(atmosphere.ambientIntensity / 1.45, 0, 1);
  const weatherOvercast =
    weatherId === 'fog'
      ? 0.55
      : weatherId === 'rain'
        ? 0.42
        : weatherId === 'snow'
          ? 0.28
          : 0.0;

  // Sunset has low sun angle (streetlampGlow ~0.65, nightFactor ~0.18)
  const duskWeight = clamp(atmosphere.streetlampGlow * (1 - night * 0.5), 0, 1);

  const darknessFactor = clamp(
    night * 0.78 +
      (1 - sunNorm) * 0.34 +
      weatherOvercast * 0.24 +
      atmosphere.streetlampGlow * 0.14,
    0,
    1
  );

  // 1. Overhead Dome Light: crisp sky-tinted daylight -> warm dusk -> deep cool night spill
  const dayDomeColor = lerpHexColor(0xf1f5f9, atmosphere.hemiSkyHex, 0.35);
  const duskDomeColor = lerpHexColor(
    atmosphere.hemiSkyHex,
    atmosphere.sunHex,
    0.45
  );
  const nightDomeColor = lerpHexColor(atmosphere.hemiSkyHex, 0x60a5fa, 0.25);

  const baseDomeColor = lerpHexColor(
    dayDomeColor,
    duskDomeColor,
    clamp(duskWeight * 0.85, 0, 1)
  );
  const domeColorHex = lerpHexColor(baseDomeColor, nightDomeColor, night);

  const domeIntensity = Number(
    clamp(
      0.34 + sunNorm * 0.72 + ambientNorm * 0.44 - night * 0.14,
      0.32,
      1.55
    ).toFixed(3)
  );

  // 2. Dashboard Windshield Bounce Light: strong warm low-sun bounce at sunset, gentle cool reflection at night
  const accentNum = parseHexColor(dialAccentHex, ambientHex);
  const dayBounceColor = lerpHexColor(0xfef3c7, atmosphere.sunHex, 0.58);
  const nightBounceColor = lerpHexColor(0x94a3b8, ambientHex, 0.42);
  const dashBounceColorHex = lerpHexColor(
    dayBounceColor,
    nightBounceColor,
    clamp(night * 0.92 + weatherOvercast * 0.35, 0, 1)
  );

  const sunsetLowSunBoost =
    duskWeight * (1 - night) * (1 - weatherOvercast * 0.7) * 0.28;
  const dashBounceIntensity = Number(
    clamp(
      0.18 + sunNorm * 0.36 + sunsetLowSunBoost - night * 0.04,
      0.16,
      0.86
    ).toFixed(3)
  );

  // 3. Soft Cockpit Ambient Fill Light (interior LED & screen spill over shifter & footwell)
  const cabinAmbientFillColorHex = lerpHexColor(ambientHex, accentNum, 0.25);
  const activeFillTarget = 0.08 + darknessFactor * 0.44;
  const cabinAmbientFillIntensity = Number(
    (engineRunning ? activeFillTarget : activeFillTarget * 0.34).toFixed(3)
  );

  // 4. Emissive Screens (Instrument Cluster, Infotainment, Analog Chronometer)
  // Stay crisp against daylight glare without over-saturating; ramp smoothly at dusk/night.
  const clusterEmissiveIntensity = Number(
    (engineRunning
      ? 0.62 + darknessFactor * 0.48
      : 0.20 + darknessFactor * 0.18
    ).toFixed(3)
  );
  const infotainmentEmissiveIntensity = Number(
    (engineRunning
      ? 0.54 + darknessFactor * 0.42
      : 0.16 + darknessFactor * 0.16
    ).toFixed(3)
  );
  const chronoEmissiveIntensity = Number(
    (engineRunning
      ? 0.58 + darknessFactor * 0.46
      : 0.18 + darknessFactor * 0.16
    ).toFixed(3)
  );

  // 5. Switchgear & Button Backlighting (rotary dial halos, toggle indicators, steering wheel pods)
  const buttonBacklightColorHex = lerpHexColor(0xe2e8f0, accentNum, 0.48);
  const runningButtonGlow = 0.18 + darknessFactor * 0.98;
  const buttonBacklightIntensity = Number(
    (engineRunning ? runningButtonGlow : 0.06 + darknessFactor * 0.28).toFixed(3)
  );

  // 6. Ambient Door / Dash / Console / Footwell LED Strips
  const runningStripGlow = 0.30 + darknessFactor * 1.02;
  const ambientStripIntensity = Number(
    (engineRunning ? runningStripGlow : 0.12 + darknessFactor * 0.24).toFixed(3)
  );

  // 7. Start/Stop Ignition Button (gentle heartbeat pulse in standby; crisp emerald when running)
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.8);
  const startButtonColorHex = engineRunning ? 0x10b981 : 0xdc2626;
  const startButtonEmissiveHex = engineRunning ? 0x10b981 : 0xef4444;
  const startButtonIntensity = Number(
    (engineRunning
      ? 0.64 + darknessFactor * 0.42
      : 0.38 + pulse * (0.18 + darknessFactor * 0.22) + darknessFactor * 0.16
    ).toFixed(3)
  );

  return {
    darknessFactor: Number(darknessFactor.toFixed(3)),
    domeColorHex,
    domeIntensity,
    dashBounceColorHex,
    dashBounceIntensity,
    cabinAmbientFillColorHex,
    cabinAmbientFillIntensity,
    clusterEmissiveIntensity,
    infotainmentEmissiveIntensity,
    chronoEmissiveIntensity,
    buttonBacklightColorHex,
    buttonBacklightIntensity,
    ambientStripIntensity,
    startButtonColorHex,
    startButtonEmissiveHex,
    startButtonIntensity,
  };
}
