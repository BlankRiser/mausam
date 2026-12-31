import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Info, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts';
import { useStationContext } from './station-context';
import { computeNumericDomain, formatCompactNumber, formatNumericValue, type ConvertedUnitMeta } from './station-utils';
import { stationPercentilesQueryOptions } from '@/api/query-factory';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';

import type { PercentileDataset, PercentileEntry, PercentilePoint, PercentileVariable, StationPercentilesResponse } from '@/types/station-analytics';

const DATASET_OPTIONS: Array<{ id: PercentileDataset; label: string }> = [
  { id: 'complete', label: 'All obs' },
  { id: 'daily_min', label: 'Daily min' },
  { id: 'daily_max', label: 'Daily max' },
];

const KEY_BENCHMARKS = [5, 25, 50, 75, 95, 99];

const pickEntry = (rawEntry: PercentileEntry | PercentileEntry[] | undefined, dataset: PercentileDataset): PercentileEntry | undefined => {
  if (!rawEntry) return undefined;
  if (Array.isArray(rawEntry)) {
    return rawEntry.find((item) => item?.percentile_data === dataset) ?? rawEntry[0];
  }
  return rawEntry;
};

const parsePercentilePoints = (
  response: StationPercentilesResponse | undefined,
  variable: PercentileVariable,
  dataset: PercentileDataset,
  preferredSensorKey: string | undefined,
  unitMeta: ConvertedUnitMeta
): PercentilePoint[] => {
  const raw = response?.STATION?.[0]?.PERCENTILES;
  if (!raw) return [];

  let entry: PercentileEntry | undefined;

  if (Array.isArray(raw)) {
    for (const group of raw) {
      if (!group || typeof group !== 'object') continue;
      const keys = Object.keys(group);
      const key =
        (preferredSensorKey && preferredSensorKey in group ? preferredSensorKey : undefined) ??
        keys.find((k) => k === variable || k.startsWith(`${variable}_`)) ??
        keys[0];
      if (key) {
        entry = pickEntry(group[key], dataset);
        if (entry) break;
      }
    }
  } else if (typeof raw === 'object') {
    const keys = Object.keys(raw);
    const key =
      (preferredSensorKey && preferredSensorKey in raw ? preferredSensorKey : undefined) ??
      keys.find((k) => k === variable || k.startsWith(`${variable}_`)) ??
      keys[0];
    if (key) {
      entry = pickEntry(raw[key], dataset);
    }
  }

  if (!entry) return [];

  const points: PercentilePoint[] = [];

  if (Array.isArray(entry.percentiles)) {
    for (const p of entry.percentiles) {
      if (typeof p?.percentile !== 'number' || typeof p?.value !== 'number' || !Number.isFinite(p.value)) continue;
      points.push({ percentile: p.percentile, value: unitMeta.convert(p.value) });
    }
  } else if (entry.values && typeof entry.values === 'object') {
    for (const [k, v] of Object.entries(entry.values)) {
      const pNum = Number(k);
      if (!Number.isFinite(pNum) || typeof v !== 'number' || !Number.isFinite(v)) continue;
      points.push({ percentile: pNum, value: unitMeta.convert(v) });
    }
  }

  return points.sort((a, b) => a.percentile - b.percentile);
};

const estimatePercentileRank = (points: PercentilePoint[], currentVal: number): number | null => {
  if (points.length < 2 || !Number.isFinite(currentVal)) return null;
  if (currentVal <= points[0].value) return points[0].percentile;
  if (currentVal >= points[points.length - 1].value) return points[points.length - 1].percentile;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (currentVal >= a.value && currentVal <= b.value) {
      const span = b.value - a.value;
      const t = span > 0 ? (currentVal - a.value) / span : 0;
      return a.percentile + t * (b.percentile - a.percentile);
    }
  }
  return null;
};

const formatOrdinal = (n: number): string => {
  const rounded = Math.round(n);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rounded}th`;
  switch (rounded % 10) {
    case 1:
      return `${rounded}st`;
    case 2:
      return `${rounded}nd`;
    case 3:
      return `${rounded}rd`;
    default:
      return `${rounded}th`;
  }
};

export const VariablePercentilesSection = ({
  stationId,
  variable,
  preferredSensorKey,
  unitMeta,
  latestValue,
}: {
  stationId: string;
  variable: PercentileVariable;
  preferredSensorKey?: string;
  unitMeta: ConvertedUnitMeta;
  latestValue: number | null; // Already in display unit
}) => {
  const { unitsParam } = useStationContext();
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const chartAccent = definition.chartAccent[resolvedMode];

  const [dataset, setDataset] = useState<PercentileDataset>('complete');
  const [showFullTable, setShowFullTable] = useState(false);

  const { data, isPending, isError } = useQuery({
    ...stationPercentilesQueryOptions({ stid: stationId, variable, dataset, units: unitsParam }),
    enabled: Boolean(stationId && variable),
  });

  const points = useMemo(
    () => parsePercentilePoints(data, variable, dataset, preferredSensorKey, unitMeta),
    [data, dataset, preferredSensorKey, unitMeta, variable]
  );

  const benchmarks = useMemo(() => {
    return KEY_BENCHMARKS.map((target) => {
      const exact = points.find((p) => p.percentile === target);
      return exact ? { percentile: target, value: exact.value } : null;
    }).filter((b): b is { percentile: number; value: number } => b !== null);
  }, [points]);

  const estimatedRank = useMemo(() => {
    if (latestValue === null) return null;
    return estimatePercentileRank(points, latestValue);
  }, [latestValue, points]);

  const domain = useMemo(
    () =>
      computeNumericDomain(
        points.map((p) => p.value),
        0.1
      ),
    [points]
  );

  return (
    <section className='space-y-3 border-t border-border/70 pt-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-1.5'>
          <TrendingUp className='size-3.5 text-muted-foreground' />
          <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>Historical Percentiles</h3>
          {estimatedRank !== null && (
            <Badge variant='primary' appearance='light' size='xs' shape='circle' className='tabular-nums'>
              Current ~{formatOrdinal(estimatedRank)} pct
            </Badge>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className='size-3.5 text-muted-foreground/70' />
            </TooltipTrigger>
            <TooltipContent className='max-w-xs text-xs'>
              Period-of-record percentile distribution from Synoptic&apos;s Percentiles service (supported for air temperature, wind speed, and wind
              gust).
            </TooltipContent>
          </Tooltip>
        </div>

        <div
          role='group'
          aria-label='Percentile dataset'
          className='inline-flex h-6 items-center rounded-md border border-border bg-muted/60 p-0.5 text-[11px]'
        >
          {DATASET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type='button'
              onClick={() => setDataset(opt.id)}
              className={cn(
                'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                dataset === opt.id ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <Skeleton className='h-44 w-full rounded-lg' />
      ) : isError ? (
        <div className='flex h-28 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
          Could not load percentile data for this variable.
        </div>
      ) : points.length === 0 ? (
        <div className='flex h-28 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
          No historical percentile distribution available for this dataset.
        </div>
      ) : (
        <div className='space-y-3'>
          {/* Benchmark strip */}
          {benchmarks.length > 0 && (
            <div className='grid grid-cols-3 gap-2 rounded-lg border border-border bg-background/60 p-2.5 tabular-nums sm:grid-cols-6'>
              {benchmarks.map((b) => (
                <div key={b.percentile} className='flex flex-col'>
                  <span className='text-[10px] font-medium text-muted-foreground'>P{b.percentile}</span>
                  <span className='text-sm font-semibold text-foreground'>
                    {formatNumericValue(b.value, unitMeta.decimals)}
                    {unitMeta.unit && <span className='ml-0.5 text-[10px] font-normal text-muted-foreground'>{unitMeta.unit}</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Distribution curve */}
          <div className='h-44 w-full'>
            <ResponsiveContainer width='100%' height='100%'>
              <AreaChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id={`pct-grad-${variable}`} x1='0' y1='0' x2='0' y2='1'>
                    <stop offset='0%' stopColor={chartAccent} stopOpacity={0.2} />
                    <stop offset='100%' stopColor={chartAccent} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke='var(--border)' strokeOpacity={0.5} strokeDasharray='3 3' vertical={false} />
                <XAxis
                  dataKey='value'
                  type='number'
                  domain={domain}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickFormatter={(v: number) =>
                    `${formatCompactNumber(v, unitMeta.decimals > 1 ? 2 : unitMeta.decimals)}${unitMeta.unit ? ` ${unitMeta.unit}` : ''}`
                  }
                  className='tabular-nums'
                />
                <YAxis
                  width={44}
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickFormatter={(v: number) => `P${v}`}
                  className='tabular-nums'
                />
                {latestValue !== null && <ReferenceLine x={latestValue} stroke='var(--foreground)' strokeOpacity={0.65} strokeDasharray='4 4' />}
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload as PercentilePoint;
                    return (
                      <div className='rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-md'>
                        <p className='font-medium text-foreground'>
                          {formatNumericValue(pt.value, unitMeta.decimals)} {unitMeta.unit}
                        </p>
                        <p className='mt-0.5 text-muted-foreground'>{formatOrdinal(pt.percentile)} percentile</p>
                      </div>
                    );
                  }}
                />
                <Area
                  type='monotone'
                  dataKey='percentile'
                  stroke={chartAccent}
                  strokeWidth={2}
                  fill={`url(#pct-grad-${variable})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Toggleable full P0-P100 table */}
          <div>
            <button
              type='button'
              onClick={() => setShowFullTable((prev) => !prev)}
              className='inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground'
            >
              {showFullTable ? <ChevronUp className='size-3.5' /> : <ChevronDown className='size-3.5' />}
              <span>{showFullTable ? 'Hide full percentile table' : `Show all ${points.length} percentile thresholds`}</span>
            </button>

            {showFullTable && (
              <div className='mt-2 max-h-56 overflow-auto rounded-md border border-border'>
                <table className='w-full text-xs tabular-nums'>
                  <thead className='sticky top-0 border-b border-border bg-muted/60 text-muted-foreground backdrop-blur-xs'>
                    <tr>
                      <th className='px-3 py-1.5 text-left font-medium'>Percentile</th>
                      <th className='px-3 py-1.5 text-right font-medium'>Value {unitMeta.unit && `(${unitMeta.unit})`}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((pt) => (
                      <tr key={pt.percentile} className='border-b border-border/50 last:border-b-0 hover:bg-accent/40'>
                        <td className='px-3 py-1.5 font-medium text-foreground'>P{pt.percentile}</td>
                        <td className='px-3 py-1.5 text-right text-foreground'>{formatNumericValue(pt.value, unitMeta.decimals)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
