import type { SUMMARY } from './common';

export interface LatencySeriesData {
  date_time?: string[];
  values?: Array<number | null>;
}

export interface LatencyStationData {
  STID?: string;
  NAME?: string;
  TIMEZONE?: string;
  LATENCY?: LatencySeriesData | Array<{ DATE_TIME?: string; LATENCY?: number }>;
  STATISTICS?: {
    LATENCY?: {
      MIN?: { VALUE?: number; DATE_TIME?: string };
      MAX?: { VALUE?: number; DATE_TIME?: string };
      MEAN?: number;
      MEDIAN?: number;
      COUNT?: number;
      STDEV?: number;
    };
  };
}

export interface StationLatencyResponse {
  STATION: LatencyStationData[];
  SUMMARY: Partial<SUMMARY>;
}

export interface StationStatisticEntry {
  min?: number;
  min_time?: string;
  max?: number;
  max_time?: string;
  mean?: number;
  average?: number;
  median?: number;
  count?: number;
  time_period?: {
    type?: string;
    value?: string;
    timezone?: string;
  };
}

export interface StatisticsStationData {
  STID?: string;
  NAME?: string;
  TIMEZONE?: string;
  STATISTICS?: Array<Record<string, StationStatisticEntry>> | Record<string, StationStatisticEntry | Array<StationStatisticEntry>>;
}

export interface StationStatisticsResponse {
  STATION: StatisticsStationData[];
  SUMMARY: Partial<SUMMARY>;
  UNITS?: Record<string, string>;
}

export type PercentileVariable = 'air_temp' | 'wind_speed' | 'wind_gust';
export type PercentileDataset = 'complete' | 'daily_min' | 'daily_max';

export interface PercentilePoint {
  percentile: number;
  value: number;
}

export interface PercentileEntry {
  timezone?: string;
  percentile_data?: PercentileDataset | 'hourly';
  percentiles?: PercentilePoint[];
  count?: number;
  values?: Record<string, number>;
}

export interface PercentilesStationData {
  STID?: string;
  NAME?: string;
  TIMEZONE?: string;
  PERCENTILES?: Record<string, PercentileEntry[] | PercentileEntry> | Array<Record<string, PercentileEntry | PercentileEntry[]>>;
}

export interface StationPercentilesResponse {
  STATION: PercentilesStationData[];
  SUMMARY: Partial<SUMMARY>;
  UNITS?: Record<string, string>;
}

export const PERCENTILE_SUPPORTED_VARS: readonly PercentileVariable[] = ['air_temp', 'wind_speed', 'wind_gust'];

export const isPercentileSupportedVariable = (variable: string): variable is PercentileVariable => {
  return (PERCENTILE_SUPPORTED_VARS as readonly string[]).includes(variable);
};
