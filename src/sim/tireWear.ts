import type {WeatherId} from '../types';

export type TireConditionTone = 'good' | 'warn' | 'worn' | 'critical';
export type TireTempTone = 'cold' | 'optimal' | 'hot' | 'overheat';

export const TIRE_TEMP_MIN_C = 15;
export const TIRE_TEMP_MAX_C = 135;
export const TIRE_TEMP_OPTIMAL_LOW_C = 55;
export const TIRE_TEMP_OPTIMAL_HIGH_C = 95;
export const INITIAL_TIRE_TEMP_C = 32;

export interface TireConditionSummary {
  pct: number;
  pctRounded: number;
  tone: TireConditionTone;
  statusLabel: string;
  gripFactor: number;
}

export interface TireTempSummary {
  tempC: number;
  tempRounded: number;
  tone: TireTempTone;
  statusLabel: string;
  gripFactor: number;
  barPct: number;
}

export interface TireWearStepParams {
  currentPct: number;
  speedMs: number;
  dt: number;
  absActive: boolean;
  tractionSlip: boolean;
  steer: number;
  weatherGripMultiplier: number;
  massKg: number;
  tireTempC?: number;
}

export interface TireTempStepParams {
  currentTempC: number;
  speedMs: number;
  dt: number;
  absActive: boolean;
  tractionSlip: boolean;
  brake: number;
  steer: number;
  weatherId: WeatherId;
  massKg: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function getAmbientTireTempC(weatherId: WeatherId): number {
  switch (weatherId) {
    case 'snow':
      return 2;
    case 'rain':
      return 15;
    case 'fog':
      return 19;
    case 'clear':
    default:
      return 25;
  }
}

export function classifyTireCondition(rawPct: number): TireConditionSummary {
  const pct = clamp(rawPct, 0, 100);
  const pctRounded = Math.round(pct);

  let tone: TireConditionTone;
  let statusLabel: string;
  if (pct >= 70) {
    tone = 'good';
    statusLabel = 'OPTIMAL';
  } else if (pct >= 45) {
    tone = 'warn';
    statusLabel = 'WEARING';
  } else if (pct >= 20) {
    tone = 'worn';
    statusLabel = 'WORN';
  } else {
    tone = 'critical';
    statusLabel = 'CRITICAL';
  }

  // Fresh/healthy tires retain full grip down to 85%; below that, grip tapers
  // gradually to 0.78 at 0% so long-session wear is felt without distorting
  // short high-speed acceleration tests.
  const gripFactor = pct >= 85 ? 1.0 : 0.78 + 0.22 * (pct / 85);

  return {
    pct,
    pctRounded,
    tone,
    statusLabel,
    gripFactor,
  };
}

export function classifyTireTemperature(rawTempC: number): TireTempSummary {
  const tempC = clamp(rawTempC, 0, 150);
  const tempRounded = Math.round(tempC);

  let tone: TireTempTone;
  let statusLabel: string;
  if (tempC < TIRE_TEMP_OPTIMAL_LOW_C) {
    tone = 'cold';
    statusLabel = 'COLD';
  } else if (tempC <= TIRE_TEMP_OPTIMAL_HIGH_C) {
    tone = 'optimal';
    statusLabel = 'PEAK';
  } else if (tempC <= 115) {
    tone = 'hot';
    statusLabel = 'HOT';
  } else {
    tone = 'overheat';
    statusLabel = 'OVERHEAT';
  }

  // Compound grip curve: cold tires sit slightly below peak (~0.97 at 25C),
  // warm into 1.015 peak grip inside 55-95C, and grease off when overheating (>95C).
  let gripFactor: number;
  if (tempC < TIRE_TEMP_OPTIMAL_LOW_C) {
    const t = clamp(tempC / TIRE_TEMP_OPTIMAL_LOW_C, 0, 1);
    gripFactor = 0.95 + 0.05 * t;
  } else if (tempC <= TIRE_TEMP_OPTIMAL_HIGH_C) {
    const mid = (TIRE_TEMP_OPTIMAL_LOW_C + TIRE_TEMP_OPTIMAL_HIGH_C) * 0.5;
    const dist = Math.abs(tempC - mid) / 20;
    gripFactor = 1.015 - 0.015 * dist;
  } else {
    const overRatio = clamp((tempC - TIRE_TEMP_OPTIMAL_HIGH_C) / 40, 0, 1);
    gripFactor = 1.0 - 0.12 * overRatio;
  }

  const barPct =
    ((clamp(tempC, TIRE_TEMP_MIN_C, TIRE_TEMP_MAX_C) - TIRE_TEMP_MIN_C) /
      (TIRE_TEMP_MAX_C - TIRE_TEMP_MIN_C)) *
    100;

  return {
    tempC,
    tempRounded,
    tone,
    statusLabel,
    gripFactor,
    barPct,
  };
}

export function computeTireTempStep(params: TireTempStepParams): number {
  const current = clamp(params.currentTempC, 0, 150);
  if (params.dt <= 0) return current;

  const dt = clamp(params.dt, 0, 0.25);
  const absSpeed = Math.abs(params.speedMs);
  const ambient = getAmbientTireTempC(params.weatherId);
  const massScale = clamp(params.massKg / 1500, 0.82, 1.35);

  // Heat generation (C/sec) from rolling hysteresis, high-speed carcass flex,
  // lateral cornering scrub, braking energy, and slip events.
  const rollingHeat = absSpeed * 0.024;
  const highSpeedRatio = Math.max(0, absSpeed - 20) / 50;
  const aeroLoadHeat = Math.pow(highSpeedRatio, 1.3) * 0.55;
  const steerMag = clamp(Math.abs(params.steer), 0, 1);
  const cornerHeat = steerMag * clamp(absSpeed / 18, 0, 2.2) * 2.2;
  const brakeAmount = clamp(params.brake, 0, 1);
  const brakeHeat =
    (brakeAmount > 0.05 ? brakeAmount * clamp(absSpeed / 20, 0, 1.8) * 3.0 : 0) +
    (params.absActive ? 5.2 : 0);
  const wheelspinHeat = params.tractionSlip ? 6.5 : 0;

  const heatRate =
    (rollingHeat + aeroLoadHeat + cornerHeat + brakeHeat + wheelspinHeat) *
    massScale;

  // Convective airflow + wet/snow surface cooling toward ambient temperature.
  const coolingMultiplier =
    params.weatherId === 'snow'
      ? 1.55
      : params.weatherId === 'rain'
        ? 1.4
        : 1.0;
  const coolRate =
    (current - ambient) * (0.015 + absSpeed * 0.0014) * coolingMultiplier;

  return clamp(current + (heatRate - coolRate) * dt, Math.min(ambient, 0), 145);
}

export function computeTireWearStep(params: TireWearStepParams): number {
  const current = clamp(params.currentPct, 0, 100);
  if (current <= 0 || params.dt <= 0) return current;

  const dt = clamp(params.dt, 0, 0.25);
  const absSpeed = Math.abs(params.speedMs);
  if (absSpeed < 0.2 && !params.tractionSlip) {
    return current;
  }

  // Base rolling wear (~1.2% per km at steady cruise)
  const rollingWear = absSpeed * dt * 0.0012;
  // High-speed thermal degradation above 90 km/h (25 m/s)
  const highSpeedRatio = Math.max(0, absSpeed - 25) / 55;
  const thermalWear = Math.pow(highSpeedRatio, 1.4) * dt * 0.035;
  // Lateral cornering scrub scaled by steering input & speed
  const steerMag = clamp(Math.abs(params.steer), 0, 1);
  const cornerSpeedFactor = clamp(absSpeed / 18, 0, 2.2);
  const corneringWear = steerMag * cornerSpeedFactor * dt * 0.095;
  // Hard wheelspin or ABS lockup scrub
  const slipWear =
    ((params.tractionSlip ? 0.24 : 0) + (params.absActive ? 0.28 : 0)) * dt;

  const massScale = clamp(params.massKg / 1500, 0.8, 1.35);
  const weatherScale = clamp(1.18 - params.weatherGripMultiplier * 0.22, 0.85, 1.15);
  const tempOver =
    params.tireTempC !== undefined
      ? Math.max(0, params.tireTempC - TIRE_TEMP_OPTIMAL_HIGH_C)
      : 0;
  const tempWearScale = clamp(1 + tempOver * 0.024, 1.0, 2.0);

  const delta =
    (rollingWear + thermalWear + corneringWear + slipWear) *
    massScale *
    weatherScale *
    tempWearScale;

  return clamp(current - delta, 0, 100);
}
