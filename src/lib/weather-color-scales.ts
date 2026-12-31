import { getDisplayUnitMeta, formatCompactNumber } from '@/pages/station/features/station-utils';

import type { UnitSystem } from '@/pages/station/features/station-utils';
import type { CustomUnitsConfig } from '@/store/preferences.store';

export type ColorScaleKind = 'continuous' | 'bucket' | 'cyclic';

export interface ColorStop {
  value: number; // In canonical unit
  color: string; // #rrggbb
}

export interface ColorBucket {
  min: number; // Inclusive (first bucket can be -Infinity)
  max: number; // Exclusive (last bucket can be Infinity)
  color: string; // #rrggbb
  label: string; // Short category label (e.g. "Good", "LIFR")
  description?: string;
}

export interface ContinuousScaleSpec {
  id: string;
  kind: 'continuous';
  source: string; // Standard/convention badge (e.g. "NWS / ECMWF")
  canonicalUnit: string;
  domain: [number, number];
  ticks: number[]; // In canonical unit
  stops: ColorStop[];
  isDynamic?: boolean;
}

export interface CyclicScaleSpec {
  id: string;
  kind: 'cyclic';
  source: string;
  canonicalUnit: string;
  domain: [number, number]; // [0, 360]
  ticks: Array<{ value: number; label: string }>;
  stops: ColorStop[];
}

export interface BucketScaleSpec {
  id: string;
  kind: 'bucket';
  source: string;
  canonicalUnit: string;
  domain: [number, number]; // Visual axis span for pointer scrub & marker position
  buckets: ColorBucket[];
}

export type WeatherColorScale = ContinuousScaleSpec | CyclicScaleSpec | BucketScaleSpec;

type RGB = [number, number, number];

const lutCache = new Map<string, Uint8Array>();
const hexCache = new Map<string, string[]>();

const hexToRgb = (hex: string): RGB => {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
};

const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

/** Computes a WCAG-compliant ink color (#0f172a dark or #f8fafc light) against any solid #rrggbb marker background. */
export const getContrastTextColor = (hex: string): string => {
  const [r, g, b] = hexToRgb(hex);
  const linearize = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  return lum > 0.34 ? '#0f172a' : '#f8fafc';
};

/** Returns a slightly darkened or lightened border color derived from a marker fill hex. */
export const getMarkerBorderColor = (hex: string, isSelected: boolean): string => {
  const [r, g, b] = hexToRgb(hex);
  const factor = isSelected ? 0.45 : 0.72;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.55) {
    return rgbToHex(r * factor, g * factor, b * factor);
  }
  const lift = isSelected ? 90 : 40;
  return rgbToHex(r + lift, g + lift, b + lift);
};

/**
 * Precomputes and caches a 256-entry RGB Uint8Array lookup table for a continuous or cyclic scale. Guarantees O(1) marker color lookups and
 * pixel-identical canvas legend rendering.
 */
export const getScaleLut = (scale: ContinuousScaleSpec | CyclicScaleSpec): Uint8Array => {
  const cacheKey = scale.kind === 'continuous' && scale.isDynamic ? `${scale.id}:${scale.domain[0]}:${scale.domain[1]}` : scale.id;
  const existing = lutCache.get(cacheKey);
  if (existing) return existing;

  const [min, max] = scale.domain;
  const span = max - min || 1;
  const parsedStops = [...scale.stops]
    .sort((a, b) => a.value - b.value)
    .map((s) => ({ t: Math.max(0, Math.min(1, (s.value - min) / span)), rgb: hexToRgb(s.color) }));

  const lut = new Uint8Array(256 * 3);
  const hexArr: string[] = [];

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let left = parsedStops[0];
    let right = parsedStops[parsedStops.length - 1];

    for (let j = 0; j < parsedStops.length - 1; j++) {
      if (t >= parsedStops[j].t && t <= parsedStops[j + 1].t) {
        left = parsedStops[j];
        right = parsedStops[j + 1];
        break;
      }
    }

    const segSpan = right.t - left.t;
    const localT = segSpan > 0 ? (t - left.t) / segSpan : 0;
    const r = Math.round(left.rgb[0] + (right.rgb[0] - left.rgb[0]) * localT);
    const g = Math.round(left.rgb[1] + (right.rgb[1] - left.rgb[1]) * localT);
    const b = Math.round(left.rgb[2] + (right.rgb[2] - left.rgb[2]) * localT);

    const offset = i * 3;
    lut[offset] = r;
    lut[offset + 1] = g;
    lut[offset + 2] = b;
    hexArr[i] = rgbToHex(r, g, b);
  }

  lutCache.set(cacheKey, lut);
  hexCache.set(cacheKey, hexArr);
  return lut;
};

const getScaleHexLut = (scale: ContinuousScaleSpec | CyclicScaleSpec): string[] => {
  const cacheKey = scale.kind === 'continuous' && scale.isDynamic ? `${scale.id}:${scale.domain[0]}:${scale.domain[1]}` : scale.id;
  if (!hexCache.has(cacheKey)) {
    getScaleLut(scale);
  }
  return hexCache.get(cacheKey)!;
};

// ============================================================================
// Standard Operational Meteorological & Regulatory Color Scales
// All stops are defined in canonical SI/Synoptic API units so colors NEVER shift
// when the user toggles Metric <-> Imperial.
// ============================================================================

const TEMPERATURE_SCALE: ContinuousScaleSpec = {
  id: 'temperature',
  kind: 'continuous',
  source: 'NWS / ECMWF',
  canonicalUnit: 'Celsius',
  domain: [-30, 45],
  ticks: [-30, -15, 0, 15, 30, 45],
  stops: [
    { value: -30, color: '#6b21a8' }, // Extreme polar violet
    { value: -20, color: '#4338ca' }, // Deep indigo
    { value: -10, color: '#2563eb' }, // Cold royal blue
    { value: 0, color: '#0ea5e9' }, // Freezing cyan-blue
    { value: 10, color: '#10b981' }, // Cool emerald
    { value: 20, color: '#84cc16' }, // Mild lime-green
    { value: 27, color: '#facc15' }, // Warm gold
    { value: 34, color: '#f97316' }, // Hot orange
    { value: 40, color: '#dc2626' }, // Extreme crimson
    { value: 45, color: '#881337' }, // Dangerous maroon
  ],
};

const HUMIDITY_SCALE: ContinuousScaleSpec = {
  id: 'relative_humidity',
  kind: 'continuous',
  source: 'Fire / NWS',
  canonicalUnit: '%',
  domain: [0, 100],
  ticks: [0, 20, 40, 60, 80, 100],
  stops: [
    { value: 0, color: '#92400e' }, // Extremely arid brown
    { value: 15, color: '#d97706' }, // Dry amber (critical fire weather)
    { value: 30, color: '#eab308' }, // Low moisture yellow
    { value: 50, color: '#a3e635' }, // Comfortable yellow-green
    { value: 70, color: '#2dd4bf' }, // Moist teal
    { value: 85, color: '#0284c7' }, // Humid sky-blue
    { value: 100, color: '#1e3a8a' }, // Saturated deep blue
  ],
};

const WIND_SPEED_SCALE: ContinuousScaleSpec = {
  id: 'wind_speed',
  kind: 'continuous',
  source: 'Beaufort / ECMWF',
  canonicalUnit: 'kph',
  domain: [0, 120],
  ticks: [0, 20, 40, 60, 90, 120],
  stops: [
    { value: 0, color: '#94a3b8' }, // Calm slate
    { value: 10, color: '#38bdf8' }, // Light breeze cyan
    { value: 25, color: '#22c55e' }, // Moderate green
    { value: 45, color: '#facc15' }, // Fresh / strong yellow
    { value: 65, color: '#f97316' }, // High wind advisory orange
    { value: 90, color: '#dc2626' }, // Gale / storm red
    { value: 120, color: '#9333ea' }, // Hurricane-force violet
  ],
};

const WIND_DIRECTION_SCALE: CyclicScaleSpec = {
  id: 'wind_direction',
  kind: 'cyclic',
  source: 'Cyclic 360°',
  canonicalUnit: 'Degrees',
  domain: [0, 360],
  ticks: [
    { value: 0, label: 'N' },
    { value: 90, label: 'E' },
    { value: 180, label: 'S' },
    { value: 270, label: 'W' },
    { value: 360, label: 'N' },
  ],
  stops: [
    { value: 0, color: '#2563eb' }, // North (cool blue)
    { value: 45, color: '#06b6d4' }, // NE
    { value: 90, color: '#10b981' }, // East (teal/green)
    { value: 135, color: '#84cc16' }, // SE
    { value: 180, color: '#eab308' }, // South (warm gold)
    { value: 225, color: '#f97316' }, // SW
    { value: 270, color: '#ef4444' }, // West (coral/red)
    { value: 315, color: '#8b5cf6' }, // NW
    { value: 360, color: '#2563eb' }, // Wraps seamlessly back to North
  ],
};

const PRESSURE_SCALE: ContinuousScaleSpec = {
  id: 'pressure',
  kind: 'continuous',
  source: 'MSLP (1013 hPa)',
  canonicalUnit: 'mb',
  domain: [960, 1045],
  ticks: [960, 985, 1000, 1013, 1025, 1045],
  stops: [
    { value: 960, color: '#7e22ce' }, // Deep cyclone purple
    { value: 985, color: '#2563eb' }, // Strong low blue
    { value: 1002, color: '#38bdf8' }, // Low pressure cyan
    { value: 1013.25, color: '#e2e8f0' }, // Standard atmosphere neutral
    { value: 1025, color: '#f59e0b' }, // High pressure amber
    { value: 1045, color: '#b91c1c' }, // Strong ridge crimson
  ],
};

const SOLAR_RADIATION_SCALE: ContinuousScaleSpec = {
  id: 'solar_radiation',
  kind: 'continuous',
  source: 'Irradiance',
  canonicalUnit: 'W/m**2',
  domain: [0, 1200],
  ticks: [0, 250, 500, 750, 1000, 1200],
  stops: [
    { value: 0, color: '#1e293b' }, // Night / overcast slate
    { value: 150, color: '#3b82f6' }, // Dawn / diffuse blue
    { value: 400, color: '#fde047' }, // Moderate sun yellow
    { value: 700, color: '#f59e0b' }, // Bright amber
    { value: 950, color: '#ea580c' }, // Peak orange
    { value: 1200, color: '#991b1b' }, // Extreme insolation crimson
  ],
};

// EPA 2024 NAAQS 24-hr PM2.5 breakpoints (µg/m³)
const PM25_SCALE: BucketScaleSpec = {
  id: 'pm25',
  kind: 'bucket',
  source: 'EPA AQI',
  canonicalUnit: 'ug/m3',
  domain: [0, 300],
  buckets: [
    { min: -Infinity, max: 9.1, color: '#00e400', label: 'Good', description: 'Satisfactory air quality' },
    { min: 9.1, max: 35.5, color: '#facc15', label: 'Mod', description: 'Moderate' },
    { min: 35.5, max: 55.5, color: '#ff7e00', label: 'USG', description: 'Unhealthy for Sensitive Groups' },
    { min: 55.5, max: 125.5, color: '#ef4444', label: 'Unh', description: 'Unhealthy' },
    { min: 125.5, max: 225.5, color: '#8f3f97', label: 'V.Unh', description: 'Very Unhealthy' },
    { min: 225.5, max: Infinity, color: '#7e0023', label: 'Haz', description: 'Hazardous' },
  ],
};

// EPA PM10 breakpoints (µg/m³)
const PM10_SCALE: BucketScaleSpec = {
  id: 'pm10',
  kind: 'bucket',
  source: 'EPA AQI',
  canonicalUnit: 'ug/m3',
  domain: [0, 500],
  buckets: [
    { min: -Infinity, max: 55, color: '#00e400', label: 'Good' },
    { min: 55, max: 155, color: '#facc15', label: 'Mod' },
    { min: 155, max: 255, color: '#ff7e00', label: 'USG' },
    { min: 255, max: 355, color: '#ef4444', label: 'Unh' },
    { min: 355, max: 425, color: '#8f3f97', label: 'V.Unh' },
    { min: 425, max: Infinity, color: '#7e0023', label: 'Haz' },
  ],
};

// EPA 8-hr Ozone breakpoints (ppm)
const OZONE_SCALE: BucketScaleSpec = {
  id: 'ozone',
  kind: 'bucket',
  source: 'EPA AQI',
  canonicalUnit: 'ppm',
  domain: [0, 0.25],
  buckets: [
    { min: -Infinity, max: 0.055, color: '#00e400', label: 'Good' },
    { min: 0.055, max: 0.071, color: '#facc15', label: 'Mod' },
    { min: 0.071, max: 0.086, color: '#ff7e00', label: 'USG' },
    { min: 0.086, max: 0.106, color: '#ef4444', label: 'Unh' },
    { min: 0.106, max: 0.201, color: '#8f3f97', label: 'V.Unh' },
    { min: 0.201, max: Infinity, color: '#7e0023', label: 'Haz' },
  ],
};

// EPA 1-hr NO2 breakpoints (ppb)
const NO2_SCALE: BucketScaleSpec = {
  id: 'no2',
  kind: 'bucket',
  source: 'EPA AQI',
  canonicalUnit: 'ppb',
  domain: [0, 1400],
  buckets: [
    { min: -Infinity, max: 54, color: '#00e400', label: 'Good' },
    { min: 54, max: 101, color: '#facc15', label: 'Mod' },
    { min: 101, max: 361, color: '#ff7e00', label: 'USG' },
    { min: 361, max: 650, color: '#ef4444', label: 'Unh' },
    { min: 650, max: 1250, color: '#8f3f97', label: 'V.Unh' },
    { min: 1250, max: Infinity, color: '#7e0023', label: 'Haz' },
  ],
};

// Precipitation accumulation buckets (mm) inspired by NWS QPF / radar
const PRECIP_SCALE: BucketScaleSpec = {
  id: 'precip',
  kind: 'bucket',
  source: 'NWS QPE',
  canonicalUnit: 'mm',
  domain: [0, 60],
  buckets: [
    { min: -Infinity, max: 0.01, color: '#94a3b8', label: 'Dry' },
    { min: 0.01, max: 0.5, color: '#7dd3fc', label: 'Trace' },
    { min: 0.5, max: 2.5, color: '#22c55e', label: 'Light' },
    { min: 2.5, max: 10, color: '#facc15', label: 'Mod' },
    { min: 10, max: 25, color: '#f97316', label: 'Heavy' },
    { min: 25, max: 50, color: '#dc2626', label: 'V.Hvy' },
    { min: 50, max: Infinity, color: '#a21caf', label: 'Extrm' },
  ],
};

// Snow depth / accumulation buckets (mm)
const SNOW_SCALE: BucketScaleSpec = {
  id: 'snow',
  kind: 'bucket',
  source: 'NOHRSC',
  canonicalUnit: 'mm',
  domain: [0, 800],
  buckets: [
    { min: -Infinity, max: 1, color: '#94a3b8', label: 'None' },
    { min: 1, max: 50, color: '#bae6fd', label: 'Trace' },
    { min: 50, max: 150, color: '#38bdf8', label: 'Light' },
    { min: 150, max: 300, color: '#2563eb', label: 'Mod' },
    { min: 300, max: 600, color: '#7c3aed', label: 'Deep' },
    { min: 600, max: Infinity, color: '#c026d3', label: 'Extrm' },
  ],
};

// FAA / NWS Flight Categories — Visibility (canonical: meters)
const VISIBILITY_SCALE: BucketScaleSpec = {
  id: 'visibility',
  kind: 'bucket',
  source: 'FAA Flight Cat',
  canonicalUnit: 'm',
  domain: [0, 16093],
  buckets: [
    { min: -Infinity, max: 1609.34, color: '#c026d3', label: 'LIFR', description: '< 1 mi' },
    { min: 1609.34, max: 4828.03, color: '#dc2626', label: 'IFR', description: '1 – 3 mi' },
    { min: 4828.03, max: 8046.72, color: '#2563eb', label: 'MVFR', description: '3 – 5 mi' },
    { min: 8046.72, max: Infinity, color: '#16a34a', label: 'VFR', description: '> 5 mi' },
  ],
};

// FAA / NWS Flight Categories — Ceiling (canonical: meters)
const CEILING_SCALE: BucketScaleSpec = {
  id: 'ceiling',
  kind: 'bucket',
  source: 'FAA Flight Cat',
  canonicalUnit: 'm',
  domain: [0, 1500],
  buckets: [
    { min: -Infinity, max: 152.4, color: '#c026d3', label: 'LIFR', description: '< 500 ft' },
    { min: 152.4, max: 304.8, color: '#dc2626', label: 'IFR', description: '500 – 1,000 ft' },
    { min: 304.8, max: 914.4, color: '#2563eb', label: 'MVFR', description: '1,000 – 3,000 ft' },
    { min: 914.4, max: Infinity, color: '#16a34a', label: 'VFR', description: '> 3,000 ft' },
  ],
};

// Station battery / DC voltage health buckets (Volts)
const VOLTAGE_SCALE: BucketScaleSpec = {
  id: 'voltage',
  kind: 'bucket',
  source: 'Station Health',
  canonicalUnit: 'V',
  domain: [11, 15.5],
  buckets: [
    { min: -Infinity, max: 11.5, color: '#dc2626', label: 'Crit', description: 'Critical battery' },
    { min: 11.5, max: 12.1, color: '#f97316', label: 'Low', description: 'Low battery' },
    { min: 12.1, max: 12.5, color: '#facc15', label: 'Fair', description: 'Fair charge' },
    { min: 12.5, max: 13.4, color: '#16a34a', label: 'Good', description: 'Healthy voltage' },
    { min: 13.4, max: 14.8, color: '#0284c7', label: 'Chrg', description: 'Solar charging' },
    { min: 14.8, max: Infinity, color: '#7c3aed', label: 'High', description: 'Over-voltage' },
  ],
};

// Soil moisture buckets (%)
const SOIL_MOISTURE_SCALE: BucketScaleSpec = {
  id: 'soil_moisture',
  kind: 'bucket',
  source: 'Ag / Drought',
  canonicalUnit: '%',
  domain: [0, 100],
  buckets: [
    { min: -Infinity, max: 10, color: '#92400e', label: 'Dry' },
    { min: 10, max: 25, color: '#d97706', label: 'Low' },
    { min: 25, max: 45, color: '#84cc16', label: 'Opt' },
    { min: 45, max: 65, color: '#0d9488', label: 'Moist' },
    { min: 65, max: Infinity, color: '#1d4ed8', label: 'Sat' },
  ],
};

// Perceptually uniform Viridis fallback for any other numeric variable
const createDynamicViridisScale = (rawUnit: string, min: number, max: number): ContinuousScaleSpec => {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 1;
  const step = (safeMax - safeMin) / 4;
  return {
    id: 'dynamic-viridis',
    kind: 'continuous',
    source: 'Viridis (Auto)',
    canonicalUnit: rawUnit,
    domain: [safeMin, safeMax],
    ticks: [safeMin, safeMin + step, safeMin + step * 2, safeMin + step * 3, safeMax],
    isDynamic: true,
    stops: [
      { value: safeMin, color: '#440154' },
      { value: safeMin + (safeMax - safeMin) * 0.25, color: '#3b528b' },
      { value: safeMin + (safeMax - safeMin) * 0.5, color: '#21918c' },
      { value: safeMin + (safeMax - safeMin) * 0.75, color: '#5ec962' },
      { value: safeMax, color: '#fde725' },
    ],
  };
};

/**
 * Normalizes any incoming raw API numeric value into the scale's canonical unit so marker/legend colors stay invariant regardless of source unit
 * quirks.
 */
export const normalizeValueToCanonical = (value: number, rawUnit: string | undefined, canonicalUnit: string): number => {
  const raw = (rawUnit ?? '').trim().toLowerCase();
  const canon = canonicalUnit.trim().toLowerCase();
  if (!raw || raw === canon) return value;

  // Temperature
  if (canon === 'celsius') {
    if (raw === 'fahrenheit' || raw === '°f' || raw === 'f') {
      return ((value - 32) * 5) / 9;
    }
    if (raw === 'kelvin' || raw === 'k' || raw === '°k') {
      return value - 273.15;
    }
  }
  // Speed
  if (canon === 'kph') {
    if (raw === 'm/s' || raw === 'mps' || raw === 'meters/second') return value * 3.6;
    if (raw === 'mph' || raw === 'mi/h') return value / 0.621371192;
    if (raw === 'kts' || raw === 'knots' || raw === 'kt') return value * 1.852;
  }
  // Pressure
  if (canon === 'mb') {
    if (raw === 'hpa' || raw === 'hectopascals' || raw === 'millibars' || raw === 'millibar') return value;
    if (raw === 'pascals' || raw === 'pascal' || raw === 'pa') return value / 100;
    if (raw === 'inhg') return value / 0.0295299831;
    if (raw === 'kpa') return value * 10;
  }
  // Precip / Snow (canonical mm)
  if (canon === 'mm') {
    if (raw === 'cm' || raw === 'centimeters' || raw === 'centimeter') return value * 10;
    if (raw === 'in' || raw === 'inches' || raw === 'inch') return value * 25.4;
    if (raw === 'm' || raw === 'meters' || raw === 'meter') return value * 1000;
  }
  // Visibility / Ceiling (canonical m)
  if (canon === 'm') {
    if (raw === 'km' || raw === 'kilometers' || raw === 'kilometer') return value * 1000;
    if (raw === 'ft' || raw === 'feet' || raw === 'foot') return value * 0.3048;
    if (raw === 'mi' || raw === 'miles' || raw === 'mile' || raw === 'statute miles') return value * 1609.344;
  }

  return value;
};

/** Selects the canonical meteorological color scale for any Synoptic variable key. */
export const getColorScaleForVariable = (variableKey: string, rawUnit: string | undefined, visibleNumericValues?: number[]): WeatherColorScale => {
  const key = variableKey.toLowerCase();

  // Air quality (discrete EPA AQI buckets)
  if (key.includes('pm_25') || key.includes('pm25')) return PM25_SCALE;
  if (key.includes('pm_10') || key.includes('pm10')) return PM10_SCALE;
  if (key.includes('ozone')) return OZONE_SCALE;
  if (key.includes('no2')) return NO2_SCALE;

  // Direction (cyclic 360°)
  if (key.includes('direction')) return WIND_DIRECTION_SCALE;

  // Wind speed & gusts
  if (key.includes('wind') || key.includes('gust')) return WIND_SPEED_SCALE;

  // Moisture & soil
  if (key.includes('soil_moist')) return SOIL_MOISTURE_SCALE;
  if (key.includes('relative_humidity') || key.includes('humid')) return HUMIDITY_SCALE;

  // Temperature family (including dew point, wet bulb, heat index, wind chill, fuel, soil, water, road)
  if (key.includes('temp') || key.includes('tmp') || key.includes('dew_point') || key.includes('heat_index') || key.includes('wind_chill')) {
    return TEMPERATURE_SCALE;
  }

  // Pressure & altimeter
  if (key.includes('press') || key.includes('altimeter')) return PRESSURE_SCALE;

  // Solar / radiation
  if (key.includes('rad') || key.includes('photosynth')) return SOLAR_RADIATION_SCALE;

  // Precipitation & snow
  if (key.includes('snow')) return SNOW_SCALE;
  if (key.includes('precip') || key.includes('rain')) return PRECIP_SCALE;

  // Aviation visibility & ceiling
  if (key.includes('visib')) return VISIBILITY_SCALE;
  if (key.includes('ceiling')) return CEILING_SCALE;

  // Station power / voltage
  if (key.includes('volt')) return VOLTAGE_SCALE;

  // Dynamic perceptually-uniform fallback for any other numeric variable
  let min = 0;
  let max = 100;
  if (visibleNumericValues && visibleNumericValues.length > 0) {
    min = visibleNumericValues[0];
    max = visibleNumericValues[0];
    for (let i = 1; i < visibleNumericValues.length; i++) {
      const v = visibleNumericValues[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return createDynamicViridisScale(rawUnit ?? '', min, max);
};

/** Resolves a #rrggbb color in O(1) for a raw observation value against the scale. */
export const evaluateScaleColor = (
  scale: WeatherColorScale,
  rawValue: number,
  rawUnit?: string
): { color: string; bucket?: ColorBucket; normalizedPosition: number } => {
  const canonicalValue = normalizeValueToCanonical(rawValue, rawUnit, scale.canonicalUnit);

  if (scale.kind === 'bucket') {
    const idx = Math.max(
      0,
      scale.buckets.findIndex((b) => canonicalValue >= b.min && canonicalValue < b.max)
    );
    const bucket = scale.buckets[idx] ?? scale.buckets[scale.buckets.length - 1];
    // Position within equal-width visual bucket layout
    const normalizedPosition = (idx + 0.5) / scale.buckets.length;
    return { color: bucket.color, bucket, normalizedPosition };
  }

  const [min, max] = scale.domain;
  const span = max - min || 1;
  let t: number;

  if (scale.kind === 'cyclic') {
    const wrapped = ((canonicalValue % 360) + 360) % 360;
    t = wrapped / 360;
  } else {
    t = Math.max(0, Math.min(1, (canonicalValue - min) / span));
  }

  const lut = getScaleHexLut(scale);
  const lutIndex = Math.max(0, Math.min(255, Math.round(t * 255)));
  return { color: lut[lutIndex], normalizedPosition: t };
};

/** Converts a canonical tick value into the user's active display unit for legend labels ONLY (never affects color mapping!). */
export const formatScaleTickLabel = (
  canonicalValue: number,
  variableKey: string,
  scale: WeatherColorScale,
  unitSystem: UnitSystem,
  customUnits?: CustomUnitsConfig
): string => {
  const meta = getDisplayUnitMeta(variableKey, scale.canonicalUnit, unitSystem, customUnits);
  const converted = meta.convert(canonicalValue);
  if (Math.abs(converted) < 1 && converted !== 0) {
    return formatCompactNumber(converted, 2);
  }
  return formatCompactNumber(converted, meta.decimals >= 2 && Math.abs(converted) < 10 ? 1 : 0);
};
