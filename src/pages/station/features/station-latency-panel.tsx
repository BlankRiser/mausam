import NumberFlow from '@number-flow/react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Clock, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts';
import { useStationContext } from './station-context';
import { computeNumericDomain, formatCompactNumber, formatNumericValue, formatStationTime, getTimezoneLabel } from './station-utils';
import { stationLatencyQueryOptions } from '@/api/query-factory';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';

import type { StationLatencyResponse } from '@/types/station-analytics';

type LatencyWindow = 6 | 24 | 168;

const WINDOWS: Array<{ hours: LatencyWindow; label: string }> = [
  { hours: 6, label: '6h' },
  { hours: 24, label: '24h' },
  { hours: 168, label: '7d' },
];

interface LatencyPoint {
  timestamp: number;
  label: string;
  fullLabel: string;
  value: number; // minutes
}

const formatLatencyMinutes = (minutes: number): { value: string; unit: string } => {
  if (!Number.isFinite(minutes)) return { value: '—', unit: '' };
  const abs = Math.abs(minutes);
  if (abs < 1 && abs > 0) {
    return { value: formatNumericValue(minutes * 60, 0), unit: 's' };
  }
  return { value: formatNumericValue(minutes, abs < 10 ? 1 : 0), unit: 'min' };
};

const parseLatencyPoints = (
  response: StationLatencyResponse | undefined,
  stationTimezone: string,
  timeMode: 'local' | 'utc',
  windowHours: LatencyWindow
): LatencyPoint[] => {
  const raw = response?.STATION?.[0]?.LATENCY;
  if (!raw) return [];

  const formatStr = windowHours >= 168 ? 'MMM d' : 'HH:mm';
  const points: LatencyPoint[] = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item?.DATE_TIME || typeof item.LATENCY !== 'number' || !Number.isFinite(item.LATENCY)) continue;
      const ms = new Date(item.DATE_TIME).getTime();
      if (!Number.isFinite(ms)) continue;
      points.push({
        timestamp: ms,
        label: formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: formatStr }),
        fullLabel: formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'MMM d, HH:mm' }),
        value: item.LATENCY,
      });
    }
  } else if (Array.isArray(raw.date_time) && Array.isArray(raw.values)) {
    raw.date_time.forEach((dt, idx) => {
      const val = raw.values?.[idx];
      if (!dt || typeof val !== 'number' || !Number.isFinite(val)) return;
      const ms = new Date(dt).getTime();
      if (!Number.isFinite(ms)) return;
      points.push({
        timestamp: ms,
        label: formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: formatStr }),
        fullLabel: formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'MMM d, HH:mm' }),
        value: val,
      });
    });
  }

  return points.sort((a, b) => a.timestamp - b.timestamp);
};

const computePercentile = (sorted: number[], p: number): number => {
  if (sorted.length === 0) return Number.NaN;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
};

export const StationLatencyPanel = () => {
  const { stationId, stationTimezone, timeMode } = useStationContext();
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const chartAccent = definition.chartAccent[resolvedMode];
  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const [windowHours, setWindowHours] = useState<LatencyWindow>(24);

  const { data, isPending, isError } = useQuery(stationLatencyQueryOptions({ stid: stationId, hours: windowHours }));

  const points = useMemo(() => parseLatencyPoints(data, stationTimezone, timeMode, windowHours), [data, stationTimezone, timeMode, windowHours]);

  const stats = useMemo(() => {
    if (points.length === 0) return null;
    const vals = points.map((p) => p.value);
    const sorted = [...vals].sort((a, b) => a - b);
    const sum = vals.reduce((acc, v) => acc + v, 0);
    const mean = sum / vals.length;
    const median = computePercentile(sorted, 50);
    const p95 = computePercentile(sorted, 95);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const latest = points[points.length - 1].value;
    const hasNegative = min < 0;

    return {
      latest,
      min,
      max,
      mean,
      median,
      p95,
      count: vals.length,
      hasNegative,
      domain: computeNumericDomain(vals, 0.16),
    };
  }, [points]);

  const health = useMemo(() => {
    if (!stats) return null;
    if (stats.hasNegative && stats.median < 0) {
      return { label: 'Clock drift', variant: 'warning' as const };
    }
    if (stats.median <= 5) {
      return { label: 'Real-time', variant: 'success' as const };
    }
    if (stats.median <= 15) {
      return { label: 'Normal', variant: 'primary' as const };
    }
    return { label: 'Delayed', variant: 'warning' as const };
  }, [stats]);

  const maxAbsScale = useMemo(() => {
    if (!stats) return 1;
    return Math.max(1, stats.max, Math.abs(stats.min));
  }, [stats]);

  return (
    <div className='flex h-full min-h-0 flex-col overflow-auto bg-card'>
      {/* Header */}
      <div className='shrink-0 border-b border-border px-4 py-3'>
        <div className='flex flex-wrap items-start justify-between gap-2'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/70 text-foreground'>
              <Clock className='size-4' />
            </span>
            <div className='min-w-0'>
              <div className='flex flex-wrap items-center gap-2'>
                <h2 className='truncate text-sm font-semibold text-foreground sm:text-base'>Ingest Latency</h2>
                {health && (
                  <Badge variant={health.variant} appearance='light' size='xs' shape='circle'>
                    {health.label}
                  </Badge>
                )}
              </div>
              <p className='truncate text-[11px] text-muted-foreground'>Delay between observation time & Synoptic server arrival · {tzLabel}</p>
            </div>
          </div>

          {/* Time window selector */}
          <div
            role='group'
            aria-label='Latency time range'
            className='inline-flex h-7 items-center rounded-md border border-border bg-muted/60 p-0.5 text-xs'
          >
            {WINDOWS.map((w) => (
              <button
                key={w.hours}
                type='button'
                onClick={() => setWindowHours(w.hours)}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  windowHours === w.hours ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI strip */}
        {stats && (
          <div className='mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-2.5 tabular-nums'>
            <LatencyKpi label='Latest' value={stats.latest} primary animated />
            <LatencyKpi label='Median' value={stats.median} />
            <LatencyKpi label='Mean' value={stats.mean} />
            <LatencyKpi label='P95' value={stats.p95} />
            <LatencyKpi label='Min' value={stats.min} />
            <LatencyKpi label='Max' value={stats.max} />
            <div className='flex flex-col'>
              <span className='text-[11px] text-muted-foreground'>Reports</span>
              <span className='text-sm font-medium text-foreground'>{stats.count.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className='space-y-4 p-4'>
        {isPending ? (
          <div className='space-y-3'>
            <Skeleton className='h-56 w-full rounded-lg' />
            <Skeleton className='h-40 w-full rounded-lg' />
          </div>
        ) : isError ? (
          <div className='flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
            Could not load latency data for {stationId}.
          </div>
        ) : points.length === 0 ? (
          <div className='flex h-48 items-center justify-center rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground'>
            No ingest latency samples were returned for the last {windowHours === 168 ? '7 days' : `${windowHours} hours`}.
          </div>
        ) : (
          <>
            {stats?.hasNegative && (
              <div className='flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300'>
                <AlertTriangle className='mt-0.5 size-3.5 shrink-0' />
                <p>
                  Negative latency values were detected. This typically indicates minor clock drift where the station reports a timestamp slightly
                  ahead of the Synoptic ingest server.
                </p>
              </div>
            )}

            {/* Chart */}
            <section className='space-y-2'>
              <div className='flex items-center justify-between gap-2'>
                <div className='flex items-center gap-1.5'>
                  <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>Transmission Delay Over Time</h3>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className='size-3.5 text-muted-foreground/70' />
                    </TooltipTrigger>
                    <TooltipContent className='max-w-xs text-xs'>
                      Measured in minutes between the reported observation timestamp and receipt at Synoptic ingest servers. Dashed line shows the
                      median delay.
                    </TooltipContent>
                  </Tooltip>
                </div>
                {stats && (
                  <span className='text-[11px] text-muted-foreground tabular-nums'>
                    Median: {formatLatencyMinutes(stats.median).value} {formatLatencyMinutes(stats.median).unit}
                  </span>
                )}
              </div>

              <div className='h-56 w-full'>
                <ResponsiveContainer width='100%' height='100%'>
                  <AreaChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id='latency-area-grad' x1='0' y1='0' x2='0' y2='1'>
                        <stop offset='0%' stopColor={chartAccent} stopOpacity={0.22} />
                        <stop offset='100%' stopColor={chartAccent} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke='var(--border)' strokeOpacity={0.5} strokeDasharray='3 3' vertical={false} />
                    <XAxis
                      dataKey='label'
                      tickLine={false}
                      axisLine={false}
                      minTickGap={30}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      className='tabular-nums'
                    />
                    <YAxis
                      width={48}
                      domain={stats?.domain ?? ['auto', 'auto']}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      tickFormatter={(v: number) => `${formatCompactNumber(v, 1)}m`}
                      className='tabular-nums'
                    />
                    {stats?.hasNegative && <ReferenceLine y={0} stroke='var(--destructive)' strokeOpacity={0.6} strokeDasharray='3 3' />}
                    {stats && <ReferenceLine y={stats.median} stroke='var(--muted-foreground)' strokeOpacity={0.55} strokeDasharray='4 4' />}
                    <RechartsTooltip
                      cursor={{ stroke: 'var(--muted-foreground)', strokeWidth: 1, strokeOpacity: 0.4 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as LatencyPoint;
                        const fmt = formatLatencyMinutes(pt.value);
                        return (
                          <div className='rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-md'>
                            <p className='font-medium text-foreground'>
                              {pt.fullLabel} <span className='font-normal text-muted-foreground'>{tzLabel}</span>
                            </p>
                            <div className='mt-1 flex items-baseline justify-between gap-4'>
                              <span className='text-muted-foreground'>Latency</span>
                              <span className='font-semibold text-foreground'>
                                {fmt.value} {fmt.unit}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type='monotone'
                      dataKey='value'
                      stroke={chartAccent}
                      strokeWidth={2}
                      fill='url(#latency-area-grad)'
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Recent readings table */}
            <section className='space-y-2 border-t border-border/70 pt-4'>
              <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>Recent Arrivals</h3>
              <div className='max-h-64 overflow-auto rounded-md border border-border'>
                <table className='w-full text-xs tabular-nums'>
                  <thead className='sticky top-0 border-b border-border bg-muted/60 text-muted-foreground backdrop-blur-xs'>
                    <tr>
                      <th className='px-3 py-1.5 text-left font-medium'>Timestamp ({tzLabel})</th>
                      <th className='px-3 py-1.5 text-center font-medium'>Relative Delay</th>
                      <th className='px-3 py-1.5 text-right font-medium'>Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...points]
                      .reverse()
                      .slice(0, 60)
                      .map((pt) => {
                        const fmt = formatLatencyMinutes(pt.value);
                        const pct = Math.min(100, (Math.abs(pt.value) / maxAbsScale) * 100);
                        const barColor =
                          pt.value < 0 ? 'bg-amber-500' : pt.value <= 5 ? 'bg-emerald-500' : pt.value <= 15 ? 'bg-sky-500' : 'bg-amber-500';
                        return (
                          <tr key={pt.timestamp} className='border-b border-border/50 last:border-b-0 hover:bg-accent/40'>
                            <td className='px-3 py-1.5 whitespace-nowrap text-foreground'>{pt.fullLabel}</td>
                            <td className='w-32 px-3 py-1.5'>
                              <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                                <div className={cn('h-full rounded-full', barColor)} style={{ width: `${Math.max(4, pct)}%` }} />
                              </div>
                            </td>
                            <td className='px-3 py-1.5 text-right font-medium whitespace-nowrap text-foreground'>
                              {fmt.value} <span className='font-normal text-muted-foreground'>{fmt.unit}</span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

const LatencyKpi = ({ label, value, primary = false, animated = false }: { label: string; value: number; primary?: boolean; animated?: boolean }) => {
  const fmt = formatLatencyMinutes(value);
  const numericDisplay = Number(fmt.value.replace(/,/g, ''));

  return (
    <div className='flex flex-col'>
      <span className='text-[11px] text-muted-foreground'>{label}</span>
      <div className='flex items-baseline gap-1'>
        <span className={cn('font-semibold text-foreground', primary ? 'text-xl leading-tight tracking-tight' : 'text-sm font-medium')}>
          {animated && Number.isFinite(numericDisplay) ? <NumberFlow value={numericDisplay} format={{ maximumFractionDigits: 1 }} /> : fmt.value}
        </span>
        {fmt.unit && <span className='text-xs text-muted-foreground'>{fmt.unit}</span>}
      </div>
    </div>
  );
};
