import type {WeatherId} from '../types';
import {lerpHexColor, type EffectiveAtmosphere} from './backgrounds';

export interface InteriorLightingInput {
  atmosphere: EffectiveAtmosphere;
  weatherId: WeatherId;
  ambientHex: number;
  ambientSecondaryHex?: number;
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
  /** Secondary upper cove / door sill ambient blade color & intensity (two-zone harmony). */
  secondaryAmbientColorHex: number;
  secondaryAmbientIntensity: number;
  /** Bespoke coachbuilt luxury Crystal Gallery fascia backlight intensity. */
  galleryGlowIntensity: number;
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
 * two-zone ambient LED blades, gallery illumination, instrument cluster
 * luminescence, and tactile switchgear backlighting to time of day,
 * sky/sun atmosphere, weather, and ignition state.
 */
export function computeDynamicInteriorLighting(
  input: InteriorLightingInput
): InteriorLightingState {
  const {
    atmosphere,
    weatherId,
    ambientHex,
    ambientSecondaryHex,
    dialAccentHex,
    engineRunning,
    timeSec,
  } = input;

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
  // Stay crisp against daylight glare without blooming gauge text; ramp smoothly at dusk/night.
  const clusterEmissiveIntensity = Number(
    (engineRunning
      ? 1.04 + darknessFactor * 0.12
      : 0.72 + darknessFactor * 0.16
    ).toFixed(3)
  );
  const infotainmentEmissiveIntensity = Number(
    (engineRunning
      ? 1.06 + darknessFactor * 0.11
      : 0.72 + darknessFactor * 0.16
    ).toFixed(3)
  );
  const chronoEmissiveIntensity = Number(
    (engineRunning
      ? 1.04 + darknessFactor * 0.11
      : 0.70 + darknessFactor * 0.16
    ).toFixed(3)
  );

  // 5. Switchgear & Button Backlighting (rotary dial halos, toggle indicators, steering wheel pods)
  const buttonBacklightColorHex = lerpHexColor(0xe2e8f0, accentNum, 0.48);
  const runningButtonGlow = 0.18 + darknessFactor * 0.98;
  const buttonBacklightIntensity = Number(
    (engineRunning ? runningButtonGlow : 0.06 + darknessFactor * 0.28).toFixed(3)
  );

  // 6. Two-Zone Ambient Door / Dash / Console / Footwell LED Blades & Crystal Gallery Fascia
  const runningStripGlow = 0.30 + darknessFactor * 1.02;
  const ambientStripIntensity = Number(
    (engineRunning ? runningStripGlow : 0.12 + darknessFactor * 0.24).toFixed(3)
  );
  const secondaryAmbientColorHex =
    ambientSecondaryHex !== undefined && Number.isFinite(ambientSecondaryHex)
      ? ambientSecondaryHex & 0xffffff
      : lerpHexColor(ambientHex, 0xf8fafc, 0.35);
  const secondaryAmbientIntensity = Number(
    (engineRunning
      ? 0.22 + darknessFactor * 0.72
      : 0.08 + darknessFactor * 0.18
    ).toFixed(3)
  );
  const galleryGlowIntensity = Number(
    (engineRunning
      ? 0.42 + darknessFactor * 0.48
      : 0.24 + darknessFactor * 0.22
    ).toFixed(3)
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
    secondaryAmbientColorHex,
    secondaryAmbientIntensity,
    galleryGlowIntensity,
    startButtonColorHex,
    startButtonEmissiveHex,
    startButtonIntensity,
  };
}

export interface FunctionalCabinCueInput {
  baseAmbientHex: number;
  baseStripIntensity: number;
  baseFillColorHex: number;
  baseFillIntensity: number;
  engineRunning: boolean;
  stalled: boolean;
  gearGrindTimer: number;
  rpmRatio: number;
  clutchBite: number;
  gear: number;
  turnSignal: 'none' | 'left' | 'right';
  turnSignalPhaseOn: boolean;
  darknessFactor: number;
  timeSec: number;
}

export interface FunctionalCabinCueState {
  mode: 'idle' | 'bite_zone' | 'shift_alert' | 'stall_grind' | 'signal';
  stripColorHex: number;
  stripIntensity: number;
  fillColorHex: number;
  fillIntensity: number;
  phudAccentHex: number;
  phudOpacity: number;
}

/**
 * Computes 2025-2026 "functional ambient lighting" overrides where interior
 * LED light blades communicate tactile vehicle telemetry (clutch bite zone,
 * high-RPM shift threshold, turn-signal sweep, or stall/grind alerts) alongside
 * Panoramic Windshield HUD opacity and accent coloring.
 */
export function computeFunctionalCabinCue(
  input: FunctionalCabinCueInput
): FunctionalCabinCueState {
  const {
    baseAmbientHex,
    baseStripIntensity,
    baseFillColorHex,
    baseFillIntensity,
    engineRunning,
    stalled,
    gearGrindTimer,
    rpmRatio,
    clutchBite,
    gear,
    turnSignal,
    turnSignalPhaseOn,
    darknessFactor,
    timeSec,
  } = input;

  const phudOpacity = Number(
    clamp(engineRunning ? 0.94 + darknessFactor * 0.05 : 0.28, 0.22, 0.99).toFixed(3)
  );

  if (stalled || gearGrindTimer > 0) {
    const flash = 0.65 + 0.35 * Math.sin(timeSec * 14.0);
    return {
      mode: 'stall_grind',
      stripColorHex: 0xef4444,
      stripIntensity: Number(clamp(baseStripIntensity * (1.25 + flash * 0.45), 0.45, 2.2).toFixed(3)),
      fillColorHex: 0xef4444,
      fillIntensity: Number(clamp(baseFillIntensity * 1.45, 0.12, 0.9).toFixed(3)),
      phudAccentHex: 0xef4444,
      phudOpacity,
    };
  }

  if (engineRunning && rpmRatio >= 0.86 && gear !== 0) {
    const urgent = clamp((rpmRatio - 0.86) / 0.14, 0, 1);
    const pulse = 0.72 + 0.28 * Math.sin(timeSec * 16.0);
    const alertHex = lerpHexColor(0xf59e0b, 0xef4444, urgent);
    return {
      mode: 'shift_alert',
      stripColorHex: lerpHexColor(baseAmbientHex, alertHex, 0.75 + urgent * 0.25),
      stripIntensity: Number(clamp(baseStripIntensity * (1.15 + urgent * 0.55 * pulse), 0.35, 2.1).toFixed(3)),
      fillColorHex: lerpHexColor(baseFillColorHex, alertHex, 0.55),
      fillIntensity: Number(clamp(baseFillIntensity * (1.1 + urgent * 0.28), 0.08, 0.85).toFixed(3)),
      phudAccentHex: alertHex,
      phudOpacity,
    };
  }

  if (engineRunning && clutchBite >= 0.25 && gear !== 0) {
    const biteBlend = clamp((clutchBite - 0.25) / 0.75, 0, 1);
    const pulse = 0.8 + 0.2 * Math.sin(timeSec * 7.5);
    return {
      mode: 'bite_zone',
      stripColorHex: lerpHexColor(baseAmbientHex, 0x10b981, 0.55 + biteBlend * 0.45),
      stripIntensity: Number(clamp(baseStripIntensity * (1.08 + biteBlend * 0.36 * pulse), 0.32, 1.85).toFixed(3)),
      fillColorHex: lerpHexColor(baseFillColorHex, 0x10b981, 0.45 * biteBlend),
      fillIntensity: Number(clamp(baseFillIntensity * (1.05 + biteBlend * 0.2), 0.06, 0.8).toFixed(3)),
      phudAccentHex: 0x10b981,
      phudOpacity,
    };
  }

  if (turnSignal !== 'none' && turnSignalPhaseOn) {
    return {
      mode: 'signal',
      stripColorHex: lerpHexColor(baseAmbientHex, 0xf59e0b, 0.55),
      stripIntensity: Number(clamp(baseStripIntensity * 1.18, 0.3, 1.8).toFixed(3)),
      fillColorHex: lerpHexColor(baseFillColorHex, 0xf59e0b, 0.35),
      fillIntensity: Number(clamp(baseFillIntensity * 1.08, 0.06, 0.8).toFixed(3)),
      phudAccentHex: 0xf59e0b,
      phudOpacity,
    };
  }

  return {
    mode: 'idle',
    stripColorHex: baseAmbientHex,
    stripIntensity: Number(baseStripIntensity.toFixed(3)),
    fillColorHex: baseFillColorHex,
    fillIntensity: Number(baseFillIntensity.toFixed(3)),
    phudAccentHex: baseAmbientHex,
    phudOpacity,
  };
}

