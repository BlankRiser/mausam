import { TZDate } from '@date-fns/tz';
import { Conversion } from '@devhaven/unit-conversion';
import { format, formatDistanceToNowStrict } from 'date-fns';

import type { LatestStationResponse, MinMax, Station } from '@/types/station';
import type { MetadataStation } from '@/types/station-metadata';
import type { VariableLabelItems } from '@/types/variables';

export type UnitSystem = 'metric' | 'imperial';
export type TimeMode = 'local' | 'utc';

export type VariableCategory =
  | 'Temperature'
  | 'Wind'
  | 'Moisture & Precip'
  | 'Pressure'
  | 'Solar & Radiation'
  | 'Snow & Ice'
  | 'Soil & Fuel'
  | 'Air Quality'
  | 'Sky & Visibility'
  | 'Other';

export const CATEGORY_ORDER: VariableCategory[] = [
  'Temperature',
  'Wind',
  'Moisture & Precip',
  'Pressure',
  'Solar & Radiation',
  'Snow & Ice',
  'Soil & Fuel',
  'Air Quality',
  'Sky & Visibility',
  'Other',
];

const unitConverter = new Conversion({ isFloat: true, decimals: 4 });

export const isValidMetricValue = (value: unknown): boolean => {
  if (value === null || value === undefined || value === '') return false;
  if (typeof value === 'number') return Number.isFinite(value);
  return true;
};

export const isNumericValue = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

export const isCloudLayerObject = (value: unknown): value is { sky_condition?: string; height_agl?: number | string } => {
  return typeof value === 'object' && value !== null && ('sky_condition' in value || 'height_agl' in value);
};

export const getVariableCategory = (variable: string): VariableCategory => {
  const key = variable.toLowerCase();

  if (key.includes('temp') || key.includes('tmp') || key.includes('dew_point') || key.includes('heat_index') || key.includes('wind_chill')) {
    if (key.includes('soil')) return 'Soil & Fuel';
    if (key.includes('fuel')) return 'Soil & Fuel';
    return 'Temperature';
  }
  if (key.includes('wind') || key.includes('gust') || key.includes('friction_velocity') || key.includes('sonic_')) {
    return 'Wind';
  }
  if (key.includes('snow') || key.includes('ice') || key.includes('freez') || key.includes('grip')) {
    return 'Snow & Ice';
  }
  if (key.includes('precip') || key.includes('rain') || key.includes('humid') || key.includes('evapo') || key.includes('moisture_flux')) {
    return 'Moisture & Precip';
  }
  if (key.includes('press') || key.includes('altimeter')) {
    return 'Pressure';
  }
  if (key.includes('rad') || key.includes('sun') || key.includes('uv') || key.includes('photosynth')) {
    return 'Solar & Radiation';
  }
  if (key.includes('soil') || key.includes('fuel') || key.includes('fosberg')) {
    return 'Soil & Fuel';
  }
  if (key.includes('concentration') || key.includes('ozone') || key.includes('pm_') || key.includes('no2') || key.includes('nox')) {
    return 'Air Quality';
  }
  if (key.includes('cloud') || key.includes('ceiling') || key.includes('visib') || key.includes('weather_') || key.includes('metar')) {
    return 'Sky & Visibility';
  }
  return 'Other';
};

export const getPrecisionForUnit = (variable: string, displayUnit: string): number => {
  const key = variable.toLowerCase();
  const unit = displayUnit.toLowerCase();

  if (unit === '%' || unit === '°' || unit === 'deg' || key.includes('direction')) return 0;
  if (unit === 'w/m²' || unit === 'w/m**2') return 0;
  if (unit === 'inhg') return 2;
  if (unit === 'hpa' || unit === 'mb' || unit === 'kpa') return 1;
  if (unit === 'in' && key.includes('precip')) return 2;
  if (unit === 'mm' && key.includes('precip')) return 2;
  if (key.includes('temp') || key.includes('tmp') || key.includes('dew') || key.includes('heat') || key.includes('chill')) {
    return 1;
  }
  if (key.includes('wind') || key.includes('gust')) return 1;
  if (key.includes('volt')) return 2;
  if (unit === 'm' || unit === 'ft' || unit === 'meters' || unit === 'feet') {
    return key.includes('height') || key.includes('elev') || key.includes('ceiling') || key.includes('visib') ? 0 : 1;
  }
  return 2;
};

export interface ConvertedUnitMeta {
  unit: string;
  convert: (value: number) => number;
  decimals: number;
}

const normalizeRawUnit = (rawUnit?: string): string => {
  if (!rawUnit) return '';
  return rawUnit.trim().toLowerCase();
};

export const getDisplayUnitMeta = (variable: string, rawUnit: string | undefined, unitSystem: UnitSystem): ConvertedUnitMeta => {
  const raw = rawUnit?.trim() ?? '';
  const lower = normalizeRawUnit(raw);

  if (!raw || lower === 'text' || lower === 'code' || lower === 'n/a' || lower === 'none') {
    return { unit: '', convert: (v) => v, decimals: 2 };
  }

  // Temperature
  if (lower === 'celsius' || lower === 'c' || lower === '°c') {
    if (unitSystem === 'imperial') {
      return {
        unit: '°F',
        convert: (v) => Number(unitConverter.value(v).from('celsius').to('fahrenheit').value),
        decimals: 1,
      };
    }
    return { unit: '°C', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'fahrenheit' || lower === 'f' || lower === '°f') {
    if (unitSystem === 'metric') {
      return {
        unit: '°C',
        convert: (v) => Number(unitConverter.value(v).from('fahrenheit').to('celsius').value),
        decimals: 1,
      };
    }
    return { unit: '°F', convert: (v) => v, decimals: 1 };
  }

  // Speed
  if (lower === 'kph' || lower === 'km/h' || lower === 'kmh') {
    if (unitSystem === 'imperial') {
      return { unit: 'mph', convert: (v) => v * 0.621371192, decimals: 1 };
    }
    return { unit: 'km/h', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'm/s' || lower === 'meters/second' || lower === 'mps') {
    if (unitSystem === 'imperial') {
      return { unit: 'mph', convert: (v) => v * 2.23693629, decimals: 1 };
    }
    return { unit: 'km/h', convert: (v) => v * 3.6, decimals: 1 };
  }
  if (lower === 'mph' || lower === 'mi/h') {
    if (unitSystem === 'metric') {
      return { unit: 'km/h', convert: (v) => v / 0.621371192, decimals: 1 };
    }
    return { unit: 'mph', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'kts' || lower === 'knots' || lower === 'kt') {
    if (unitSystem === 'imperial') {
      return { unit: 'mph', convert: (v) => v * 1.15077945, decimals: 1 };
    }
    return { unit: 'km/h', convert: (v) => v * 1.852, decimals: 1 };
  }

  // Pressure / Altimeter
  if (lower === 'pascals' || lower === 'pascal' || lower === 'pa') {
    if (unitSystem === 'imperial') {
      return { unit: 'inHg', convert: (v) => (v / 100) * 0.0295299831, decimals: 2 };
    }
    return {
      unit: 'hPa',
      convert: (v) => Number(unitConverter.value(v).from('pascal').to('kilopascal').value) * 10,
      decimals: 1,
    };
  }
  if (lower === 'millibars' || lower === 'millibar' || lower === 'mb' || lower === 'hpa' || lower === 'hectopascals') {
    if (unitSystem === 'imperial') {
      return { unit: 'inHg', convert: (v) => v * 0.0295299831, decimals: 2 };
    }
    return { unit: 'hPa', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'inhg') {
    if (unitSystem === 'metric') {
      return { unit: 'hPa', convert: (v) => v / 0.0295299831, decimals: 1 };
    }
    return { unit: 'inHg', convert: (v) => v, decimals: 2 };
  }

  // Length / Height / Precip
  if (lower === 'millimeters' || lower === 'millimeter' || lower === 'mm') {
    if (unitSystem === 'imperial') {
      return {
        unit: 'in',
        convert: (v) => Number(unitConverter.value(v).from('millimeter').to('inch').value),
        decimals: 2,
      };
    }
    return { unit: 'mm', convert: (v) => v, decimals: getPrecisionForUnit(variable, 'mm') };
  }
  if (lower === 'centimeters' || lower === 'centimeter' || lower === 'cm') {
    if (unitSystem === 'imperial') {
      return {
        unit: 'in',
        convert: (v) => Number(unitConverter.value(v).from('centimeter').to('inch').value),
        decimals: 1,
      };
    }
    return { unit: 'cm', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'meters' || lower === 'meter' || lower === 'm') {
    if (unitSystem === 'imperial') {
      return {
        unit: 'ft',
        convert: (v) => Number(unitConverter.value(v).from('meter').to('foot').value),
        decimals: getPrecisionForUnit(variable, 'ft'),
      };
    }
    return { unit: 'm', convert: (v) => v, decimals: getPrecisionForUnit(variable, 'm') };
  }
  if (lower === 'feet' || lower === 'foot' || lower === 'ft') {
    if (unitSystem === 'metric') {
      return {
        unit: 'm',
        convert: (v) => Number(unitConverter.value(v).from('foot').to('meter').value),
        decimals: getPrecisionForUnit(variable, 'm'),
      };
    }
    return { unit: 'ft', convert: (v) => v, decimals: 0 };
  }
  if (lower === 'kilometers' || lower === 'kilometer' || lower === 'km') {
    if (unitSystem === 'imperial') {
      return {
        unit: 'mi',
        convert: (v) => Number(unitConverter.value(v).from('kilometer').to('mile').value),
        decimals: 1,
      };
    }
    return { unit: 'km', convert: (v) => v, decimals: 1 };
  }
  if (lower === 'statute miles' || lower === 'miles' || lower === 'mile' || lower === 'mi') {
    if (unitSystem === 'metric') {
      return {
        unit: 'km',
        convert: (v) => Number(unitConverter.value(v).from('mile').to('kilometer').value),
        decimals: 1,
      };
    }
    return { unit: 'mi', convert: (v) => v, decimals: 1 };
  }

  // Common symbolic display cleanups
  if (lower === 'degrees' || lower === 'deg') {
    return { unit: '°', convert: (v) => v, decimals: 0 };
  }
  if (lower === '%' || lower === 'percent') {
    return { unit: '%', convert: (v) => v, decimals: 0 };
  }
  if (lower === 'w/m**2' || lower === 'w/m2') {
    return { unit: 'W/m²', convert: (v) => v, decimals: 0 };
  }
  if (lower === 'volts' || lower === 'volt' || lower === 'v') {
    return { unit: 'V', convert: (v) => v, decimals: 2 };
  }

  return { unit: raw, convert: (v) => v, decimals: getPrecisionForUnit(variable, raw) };
};

export const formatNumericValue = (value: number, decimals: number): string => {
  if (!Number.isFinite(value)) return '—';
  // Avoid displaying "-0.0"
  const normalized = Math.abs(value) < 10 ** -(decimals + 1) ? 0 : value;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(normalized);
};

export const formatCompactNumber = (value: number, maxDecimals = 1): string => {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 10000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
};

export const degToCardinal = (degrees: number): string => {
  if (!Number.isFinite(degrees)) return '';
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = ((degrees % 360) + 360) % 360;
  return directions[Math.round(normalized / 22.5) % 16];
};

export const getTimezoneLabel = (stationTimezone: string | undefined, timeMode: TimeMode): string => {
  if (timeMode === 'utc' || !stationTimezone) return 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: stationTimezone,
      timeZoneName: 'short',
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? stationTimezone;
  } catch {
    return stationTimezone;
  }
};

export const formatStationTime = (
  dateInput: string | number | Date | undefined,
  options: {
    timezone?: string;
    timeMode: TimeMode;
    formatString?: string;
  }
): string => {
  if (!dateInput || dateInput === 'N/A') return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';

  const fmt = options.formatString ?? 'MMM d, HH:mm';

  try {
    if (options.timeMode === 'utc') {
      return format(new TZDate(date.getTime(), 'UTC'), fmt);
    }
    if (options.timezone) {
      return format(new TZDate(date.getTime(), options.timezone), fmt);
    }
  } catch {
    // Fall back to browser locale formatting if TZ identifier is unsupported
  }

  return format(date, fmt);
};

export const formatRelativeObservation = (dateInput: string | undefined): string => {
  if (!dateInput || dateInput === 'N/A') return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return `${formatDistanceToNowStrict(date)} ago`;
  } catch {
    return '';
  }
};

export interface SensorRowMinMaxSummary {
  min: number;
  max: number;
  days: number;
  minDate?: string;
  maxDate?: string;
}

export interface SensorObservationRow {
  id: string;
  variable: string;
  label: string;
  category: VariableCategory;
  sensorKey: string;
  sensorIndex: number;
  hasMultipleSensors: boolean;
  position: number | string | null;
  positionUnit: string;
  dateTime: string | null;
  value: number | string | { sky_condition?: string; height_agl?: number | string } | null;
  rawUnit: string;
  hasObservation: boolean;
  periodStart?: string;
  periodEnd?: string;
  minMaxSummary: SensorRowMinMaxSummary | null;
  minMaxRecord: MinMax | null;
}

export const extractSensorRows = (
  latestData: LatestStationResponse,
  variableLabels: Record<string, VariableLabelItems>,
  metadataStation?: MetadataStation
): SensorObservationRow[] => {
  const station: Station | undefined = latestData.STATION?.[0];
  if (!station) return [];

  const sensorVariables = station.SENSOR_VARIABLES ?? {};
  const observations = station.OBSERVATIONS ?? {};
  const minMaxMap = station.MINMAX ?? {};
  const positionUnit = station.UNITS?.position ?? metadataStation?.UNITS?.position ?? '';

  const rows: SensorObservationRow[] = [];

  for (const [variable, sensors] of Object.entries(sensorVariables)) {
    if (!sensors || typeof sensors !== 'object') continue;
    const sensorEntries = Object.entries(sensors);
    const hasMultipleSensors = sensorEntries.length > 1;
    const label = variableLabels?.[variable]?.long_name ?? humanizeVariableKey(variable);
    const category = getVariableCategory(variable);
    const rawUnit = latestData.UNITS?.[variable] ?? variableLabels?.[variable]?.unit ?? '';

    sensorEntries.forEach(([sensorKey, sensorMeta], idx) => {
      const ob = observations[sensorKey];
      const hasObservation = Boolean(ob && isValidMetricValue(ob.value));
      const mmRecord = minMaxMap[sensorKey] ?? null;

      let minMaxSummary: SensorRowMinMaxSummary | null = null;
      if (mmRecord) {
        const mins = (mmRecord.value_min_utc ?? mmRecord.value_min_local ?? []).filter(isNumericValue);
        const maxs = (mmRecord.value_max_utc ?? mmRecord.value_max_local ?? []).filter(isNumericValue);
        if (mins.length > 0 && maxs.length > 0) {
          const allMin = Math.min(...mins);
          const allMax = Math.max(...maxs);
          const minIdx = (mmRecord.value_min_utc ?? mmRecord.value_min_local ?? []).indexOf(allMin);
          const maxIdx = (mmRecord.value_max_utc ?? mmRecord.value_max_local ?? []).indexOf(allMax);
          minMaxSummary = {
            min: allMin,
            max: allMax,
            days: mmRecord.dates?.length ?? Math.max(mins.length, maxs.length),
            minDate: (mmRecord.datetime_min_utc ?? mmRecord.datetime_min_local)?.[minIdx] ?? mmRecord.dates?.[minIdx],
            maxDate: (mmRecord.datetime_max_utc ?? mmRecord.datetime_max_local)?.[maxIdx] ?? mmRecord.dates?.[maxIdx],
          };
        }
      }

      const rawValue = ob?.value;
      const value = isValidMetricValue(rawValue) ? (rawValue as SensorObservationRow['value']) : null;

      rows.push({
        id: `${variable}|${sensorKey}`,
        variable,
        label,
        category,
        sensorKey,
        sensorIndex: idx + 1,
        hasMultipleSensors,
        position: sensorMeta?.position ?? null,
        positionUnit,
        dateTime: ob?.date_time ?? null,
        value,
        rawUnit,
        hasObservation,
        periodStart: sensorMeta?.PERIOD_OF_RECORD?.start,
        periodEnd: sensorMeta?.PERIOD_OF_RECORD?.end,
        minMaxSummary,
        minMaxRecord: mmRecord,
      });
    });
  }

  // Sort reporting sensors first, then by category order, then label
  return rows.sort((a, b) => {
    if (a.hasObservation !== b.hasObservation) return a.hasObservation ? -1 : 1;
    const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    const labelDiff = a.label.localeCompare(b.label);
    if (labelDiff !== 0) return labelDiff;
    return a.sensorIndex - b.sensorIndex;
  });
};

export const humanizeVariableKey = (key: string): string => {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

export const getLatestObservationTimestamp = (latestData?: LatestStationResponse): string | null => {
  const obs = latestData?.STATION?.[0]?.OBSERVATIONS;
  if (!obs) return null;

  let latestMs = -1;
  let latestStr: string | null = null;
  for (const ob of Object.values(obs)) {
    if (!ob?.date_time) continue;
    const ms = new Date(ob.date_time).getTime();
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestStr = ob.date_time;
    }
  }
  return latestStr;
};

export const formatElevation = (value: string | number | undefined, rawUnit: string | undefined, unitSystem: UnitSystem) => {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const meta = getDisplayUnitMeta('elevation', rawUnit || 'm', unitSystem);
  const converted = meta.convert(num);
  return {
    value: converted,
    formatted: formatNumericValue(converted, 0),
    unit: meta.unit || 'm',
  };
};

export const getSensorKeysForVariable = (latestData: LatestStationResponse | undefined, variable: string): string[] => {
  const sensorGroup = latestData?.STATION?.[0]?.SENSOR_VARIABLES?.[variable as keyof Station['SENSOR_VARIABLES']];
  if (!sensorGroup || typeof sensorGroup !== 'object') return [];
  return Object.keys(sensorGroup);
};

export const getDailyMinMaxSeries = (
  minMax: MinMax | null | undefined,
  unitMeta: ConvertedUnitMeta
): Array<{
  date: string;
  min: number;
  max: number;
  spread: number;
  range: [number, number];
  minTime?: string;
  maxTime?: string;
}> => {
  if (!minMax?.dates?.length) return [];

  const mins = minMax.value_min_utc ?? minMax.value_min_local ?? [];
  const maxs = minMax.value_max_utc ?? minMax.value_max_local ?? [];
  const minTimes = minMax.datetime_min_utc ?? minMax.datetime_min_local ?? [];
  const maxTimes = minMax.datetime_max_utc ?? minMax.datetime_max_local ?? [];

  const series: Array<{
    date: string;
    min: number;
    max: number;
    spread: number;
    range: [number, number];
    minTime?: string;
    maxTime?: string;
  }> = [];

  minMax.dates.forEach((date, i) => {
    const rawMin = mins[i];
    const rawMax = maxs[i];
    if (!isNumericValue(rawMin) || !isNumericValue(rawMax)) return;
    const min = unitMeta.convert(rawMin);
    const max = unitMeta.convert(rawMax);
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    series.push({
      date,
      min: lo,
      max: hi,
      spread: hi - lo,
      range: [lo, hi],
      minTime: minTimes[i],
      maxTime: maxTimes[i],
    });
  });

  return series;
};

export const computeNumericDomain = (values: number[], paddingFraction = 0.12): [number, number] | ['auto', 'auto'] => {
  const valid = values.filter(Number.isFinite);
  if (valid.length === 0) return ['auto', 'auto'];
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.05, 1);
    return [min - pad, max + pad];
  }
  const span = max - min;
  return [min - span * paddingFraction, max + span * paddingFraction];
};
