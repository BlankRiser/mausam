import { queryOptions } from '@tanstack/react-query';
import { api } from './api';

import type { PercentileDataset, PercentileVariable } from '@/types/station-analytics';

export const DEFAULT_SYNOPTIC_UNITS = 'temp|c,speed|kph,pres|mb,height|m,precip|mm,alti|pa,fuel_moisture|%,visibility|km';

const formatUtcSynopticParam = (date: Date): string => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}${hh}${min}`;
};

const formatUtcYearMonthDay = (date: Date): string => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
};

const formatUtcYearMonth = (date: Date): string => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${yyyy}${mm}`;
};

export const variablesQueryOptions = () => {
  return queryOptions({
    queryKey: ['persist', 'variables'],
    queryFn: async () => {
      return await api.variables.getAllVariables();
    },
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  });
};

export const networksQueryOptions = () => {
  return queryOptions({
    queryKey: ['persist', 'networks'],
    queryFn: async () => {
      return await api.networks.getAllNetworks();
    },
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  });
};

export const networkQueryOptions = ({ networkId }: { networkId: string }) => {
  return queryOptions({
    queryKey: ['networks', networkId],
    queryFn: async () => {
      return await api.networks.getNetwork({
        searchParams: {
          id: networkId,
        },
      });
    },
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  });
};

export const networksMetadataQueryOptions = ({ network }: { network: string }) => {
  return queryOptions({
    queryKey: ['networks', 'metadata', network],
    queryFn: async () => {
      return await api.stations.getMetadata({
        searchParams: {
          network: network,
          complete: 1,
          sensorvars: 1,
          stationhistory: 1,
        },
      });
    },
  });
};

export const stationMetadataQueryOptions = ({ stid }: { stid: string | string[] }) => {
  return queryOptions({
    queryKey: ['stations', 'metadata', stid],
    queryFn: async () => {
      return await api.stations.getMetadata({
        searchParams: {
          stid: typeof stid === 'string' ? stid : stid.join(','),
          complete: 1,
          sensorvars: 1,
          stationhistory: 1,
        },
      });
    },
  });
};

export const stationLatestQueryOptions = ({ stid, units = DEFAULT_SYNOPTIC_UNITS }: { stid: string; units?: string }) => {
  return queryOptions({
    queryKey: ['stations', 'latest', stid, units],
    queryFn: async () => {
      return await api.stations.getLatest({
        searchParams: {
          stid,
          complete: 1,
          sensorvars: 1,
          minmax: 7,
          status: 'active',
          obtimezone: 'utc',
          minmaxtype: 'utc',
          minmaxtimezone: 'utc',
          units,
          within: 1 * 24 * 60, // 1 day
          // vars: "air_temp,relative_humidity,wind_speed,wind_gust,wind_direction,solar_radiation,precip_accum",
        },
      });
    },
  });
};

export const variableTimeseriesQueryOptions = ({
  stid,
  vars,
  units = DEFAULT_SYNOPTIC_UNITS,
}: {
  stid: string;
  vars: Array<string>;
  units?: string;
}) => {
  return queryOptions({
    queryKey: ['stations', 'timeseries', stid, vars, units],
    queryFn: async () => {
      return await api.stations.getTimeSeries({
        searchParams: {
          stid,
          vars: vars.join(','),
          units,
          timeformat: '%s',
          recent: 24 * 60, // last 24 hours
        },
      });
    },
  });
};

export const stationLatencyQueryOptions = ({ stid, hours }: { stid: string; hours: number }) => {
  return queryOptions({
    queryKey: ['stations', 'latency', stid, hours],
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const end = new Date();
      const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
      return await api.stations.getLatency({
        searchParams: {
          stid,
          start: formatUtcSynopticParam(start),
          end: formatUtcSynopticParam(end),
          obtimezone: 'UTC',
        },
      });
    },
  });
};

export const stationStatisticsQueryOptions = ({
  stid,
  variable,
  period,
  units = DEFAULT_SYNOPTIC_UNITS,
}: {
  stid: string;
  variable: string;
  period: 'day' | 'month';
  units?: string;
}) => {
  return queryOptions({
    queryKey: ['stations', 'statistics', stid, variable, period, units],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const end = new Date();
      const daysBack = period === 'month' ? 365 : 30;
      const start = new Date(end.getTime() - daysBack * 24 * 60 * 60 * 1000);
      const formatParam = period === 'month' ? formatUtcYearMonth : formatUtcYearMonthDay;
      return await api.stations.getStatistics({
        searchParams: {
          stid,
          vars: variable,
          period,
          statistic: 'all',
          start: formatParam(start),
          end: formatParam(end),
          units,
        },
      });
    },
  });
};

export const stationPercentilesQueryOptions = ({
  stid,
  variable,
  dataset,
  units = DEFAULT_SYNOPTIC_UNITS,
}: {
  stid: string;
  variable: PercentileVariable;
  dataset: PercentileDataset;
  units?: string;
}) => {
  return queryOptions({
    queryKey: ['stations', 'percentiles', stid, variable, dataset, units],
    staleTime: 1000 * 60 * 60 * 6, // Historical percentiles update monthly
    queryFn: async () => {
      return await api.stations.getPercentiles({
        searchParams: {
          stid,
          vars: variable,
          data: dataset,
          units,
        },
      });
    },
  });
};
