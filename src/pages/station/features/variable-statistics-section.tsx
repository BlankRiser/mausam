import { useQuery } from '@tanstack/react-query';
import { BarChart3, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts';
import { useStationContext } from './station-context';
import {
  computeNumericDomain,
  formatCompactNumber,
  formatNumericValue,
  formatStationTime,
  type ConvertedUnitMeta,
  type TimeMode,
} from './station-utils';
import { stationStatisticsQueryOptions } from '@/api/query-factory';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';

import type { StationStatisticEntry, StationStatisticsResponse } from '@/types/station-analytics';

type StatsPeriod = 'day' | 'month';

interface NormalizedStatRow {
  key: string;
  label: string;
  min?: number;
  max?: number;
  mean?: number;
  count?: number;
  range?: [number, number];
  minTime?: string;
  maxTime?: string;
}

const formatPeriodLabel = (value: string | undefined, period: StatsPeriod, timezone: string, timeMode: TimeMode): string => {
  if (!value) return '—';
  // Month strings often come as "YYYY-MM"
  if (period === 'month' && /^\d{4}-\d{2}$/.test(value)) {
    const [yr, mo] = value.split('-').map(Number);
    const d = new Date(Date.UTC(yr, mo - 1, 15));
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  return formatStationTime(value, {
    timezone,
    timeMode,
    formatString: period === 'month' ? 'MMM yyyy' : 'MMM d',
  });
};

const parseStatisticsRows = (
  response: StationStatisticsResponse | undefined,
  variable: string,
  preferredSensorKey: string,
  unitMeta: ConvertedUnitMeta,
  period: StatsPeriod,
  timezone: string,
  timeMode: TimeMode
): NormalizedStatRow[] => {
  const rawStats = response?.STATION?.[0]?.STATISTICS;
  if (!rawStats) return [];

  const entries: StationStatisticEntry[] = [];

  if (Array.isArray(rawStats)) {
    for (const item of rawStats) {
      if (!item || typeof item !== 'object') continue;
      const key =
        preferredSensorKey && item[preferredSensorKey]
          ? preferredSensorKey
          : (Object.keys(item).find((k) => k === variable || k.startsWith(`${variable}_`)) ?? Object.keys(item)[0]);
      if (key && item[key]) entries.push(item[key]);
    }
  } else if (typeof rawStats === 'object') {
    const key =
      preferredSensorKey && rawStats[preferredSensorKey]
        ? preferredSensorKey
        : (Object.keys(rawStats).find((k) => k === variable || k.startsWith(`${variable}_`)) ?? Object.keys(rawStats)[0]);
    const match = key ? rawStats[key] : undefined;
    if (Array.isArray(match)) {
      entries.push(...match);
    } else if (match && typeof match === 'object') {
      entries.push(match);
    }
  }

  return entries
    .map((entry, idx) => {
      const periodVal = entry.time_period?.value ?? entry.max_time ?? entry.min_time;
      const minRaw = typeof entry.min === 'number' && Number.isFinite(entry.min) ? unitMeta.convert(entry.min) : undefined;
      const maxRaw = typeof entry.max === 'number' && Number.isFinite(entry.max) ? unitMeta.convert(entry.max) : undefined;
      const meanRaw =
        typeof entry.mean === 'number' && Number.isFinite(entry.mean)
          ? unitMeta.convert(entry.mean)
          : typeof entry.average === 'number' && Number.isFinite(entry.average)
            ? unitMeta.convert(entry.average)
            : undefined;
      const count = typeof entry.count === 'number' && Number.isFinite(entry.count) ? entry.count : undefined;
      const range: [number, number] | undefined =
        minRaw !== undefined && maxRaw !== undefined ? [Math.min(minRaw, maxRaw), Math.max(minRaw, maxRaw)] : undefined;

      return {
        key: `${periodVal ?? idx}-${idx}`,
        label: formatPeriodLabel(periodVal, period, timezone, timeMode),
        min: minRaw,
        max: maxRaw,
        mean: meanRaw,
        count,
        range,
        minTime: entry.min_time,
        maxTime: entry.max_time,
      };
    })
    .filter((r) => r.min !== undefined || r.max !== undefined || r.mean !== undefined);
};

export const VariableStatisticsSection = ({
  stationId,
  variable,
  preferredSensorKey,
  unitMeta,
  stationTimezone,
  timeMode,
}: {
  stationId: string;
  variable: string;
  preferredSensorKey: string;
  unitMeta: ConvertedUnitMeta;
  stationTimezone: string;
  timeMode: TimeMode;
}) => {
  const { unitsParam } = useStationContext();
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const chartAccent = definition.chartAccent[resolvedMode];
  const [period, setPeriod] = useState<StatsPeriod>('day');

  const { data, isPending, isError } = useQuery({
    ...stationStatisticsQueryOptions({ stid: stationId, variable, period, units: unitsParam }),
    enabled: Boolean(stationId && variable),
  });

  const rows = useMemo(
    () => parseStatisticsRows(data, variable, preferredSensorKey, unitMeta, period, stationTimezone, timeMode),
    [data, period, preferredSensorKey, stationTimezone, timeMode, unitMeta, variable]
  );

  const hasRangeBars = useMemo(() => rows.some((r) => r.range !== undefined), [rows]);
  const hasMean = useMemo(() => rows.some((r) => r.mean !== undefined), [rows]);

  const domain = useMemo(() => {
    const vals: number[] = [];
    for (const r of rows) {
      if (r.min !== undefined) vals.push(r.min);
      if (r.max !== undefined) vals.push(r.max);
      if (r.mean !== undefined) vals.push(r.mean);
    }
    return computeNumericDomain(vals, 0.14);
  }, [rows]);

  return (
    <section className='space-y-3 border-t border-border/70 pt-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-1.5'>
          <BarChart3 className='size-3.5 text-muted-foreground' />
          <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>Historical Statistics</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className='size-3.5 text-muted-foreground/70' />
            </TooltipTrigger>
            <TooltipContent className='max-w-xs text-xs'>
              Aggregated min, max, mean, and observation counts from Synoptic&apos;s Statistics service with quality control applied.
            </TooltipContent>
          </Tooltip>
        </div>

        <div
          role='group'
          aria-label='Statistics period'
          className='inline-flex h-6 items-center rounded-md border border-border bg-muted/60 p-0.5 text-[11px]'
        >
          <button
            type='button'
            onClick={() => setPeriod('day')}
            className={cn(
              'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
              period === 'day' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Daily (30d)
          </button>
          <button
            type='button'
            onClick={() => setPeriod('month')}
            className={cn(
              'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
              period === 'month' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Monthly (1y)
          </button>
        </div>
      </div>

      {isPending ? (
        <Skeleton className='h-48 w-full rounded-lg' />
      ) : isError ? (
        <div className='flex h-28 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
          Could not load historical statistics for this variable.
        </div>
      ) : rows.length === 0 ? (
        <div className='flex h-28 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
          No {period === 'day' ? 'daily' : 'monthly'} statistics returned for this variable.
        </div>
      ) : (
        <div className='space-y-3'>
          <div className='h-48 w-full'>
            <ResponsiveContainer width='100%' height='100%'>
              <ComposedChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke='var(--border)' strokeOpacity={0.5} strokeDasharray='3 3' vertical={false} />
                <XAxis dataKey='label' tickLine={false} axisLine={false} minTickGap={20} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                <YAxis
                  width={52}
                  domain={domain}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickFormatter={(v: number) => formatCompactNumber(v, unitMeta.decimals > 1 ? 2 : unitMeta.decimals)}
                  className='tabular-nums'
                />
                <RechartsTooltip
                  cursor={{ fill: 'var(--accent)', opacity: 0.4 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as NormalizedStatRow;
                    return (
                      <div className='rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-md'>
                        <p className='font-medium text-foreground'>{row.label}</p>
                        <div className='mt-1 space-y-0.5'>
                          {row.max !== undefined && (
                            <p className='flex justify-between gap-4'>
                              <span className='text-muted-foreground'>Max</span>
                              <span className='font-semibold text-foreground'>
                                {formatNumericValue(row.max, unitMeta.decimals)} {unitMeta.unit}
                              </span>
                            </p>
                          )}
                          {row.mean !== undefined && (
                            <p className='flex justify-between gap-4'>
                              <span className='text-muted-foreground'>Mean</span>
                              <span className='font-medium text-foreground'>
                                {formatNumericValue(row.mean, unitMeta.decimals)} {unitMeta.unit}
                              </span>
                            </p>
                          )}
                          {row.min !== undefined && (
                            <p className='flex justify-between gap-4'>
                              <span className='text-muted-foreground'>Min</span>
                              <span className='font-semibold text-foreground'>
                                {formatNumericValue(row.min, unitMeta.decimals)} {unitMeta.unit}
                              </span>
                            </p>
                          )}
                          {row.count !== undefined && (
                            <p className='flex justify-between gap-4 border-t border-border/60 pt-1 text-[11px] text-muted-foreground'>
                              <span>Observations</span>
                              <span>{row.count.toLocaleString()}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                {hasRangeBars ? (
                  <Bar dataKey='range' fill={chartAccent} fillOpacity={0.35} radius={[3, 3, 3, 3]} isAnimationActive={false} />
                ) : (
                  <Bar dataKey='max' fill={chartAccent} fillOpacity={0.55} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                )}
                {hasMean && (
                  <Line
                    type='monotone'
                    dataKey='mean'
                    stroke={chartAccent}
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: chartAccent }}
                    isAnimationActive={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className='max-h-56 overflow-auto rounded-md border border-border'>
            <table className='w-full text-xs tabular-nums'>
              <thead className='sticky top-0 border-b border-border bg-muted/60 text-muted-foreground backdrop-blur-xs'>
                <tr>
                  <th className='px-3 py-1.5 text-left font-medium'>Period</th>
                  <th className='px-2 py-1.5 text-right font-medium'>Min {unitMeta.unit && `(${unitMeta.unit})`}</th>
                  <th className='px-2 py-1.5 text-right font-medium'>Mean {unitMeta.unit && `(${unitMeta.unit})`}</th>
                  <th className='px-2 py-1.5 text-right font-medium'>Max {unitMeta.unit && `(${unitMeta.unit})`}</th>
                  <th className='px-3 py-1.5 text-right font-medium'>Count</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((row) => (
                  <tr key={row.key} className='border-b border-border/50 last:border-b-0 hover:bg-accent/40'>
                    <td className='px-3 py-1.5 font-medium whitespace-nowrap text-foreground'>{row.label}</td>
                    <td className='px-2 py-1.5 text-right text-muted-foreground'>
                      {row.min !== undefined ? formatNumericValue(row.min, unitMeta.decimals) : '—'}
                    </td>
                    <td className='px-2 py-1.5 text-right font-medium text-foreground'>
                      {row.mean !== undefined ? formatNumericValue(row.mean, unitMeta.decimals) : '—'}
                    </td>
                    <td className='px-2 py-1.5 text-right font-semibold text-foreground'>
                      {row.max !== undefined ? formatNumericValue(row.max, unitMeta.decimals) : '—'}
                    </td>
                    <td className='px-3 py-1.5 text-right text-muted-foreground'>{row.count !== undefined ? row.count.toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
