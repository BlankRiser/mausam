import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip as RechartsTooltip, YAxis } from 'recharts';
import { useStationContext } from './station-context';
import {
  CATEGORY_ORDER,
  computeNumericDomain,
  formatNumericValue,
  formatStationTime,
  getDisplayUnitMeta,
  getTimezoneLabel,
  getVariableCategory,
  humanizeVariableKey,
  isNumericValue,
  type VariableCategory,
} from './station-utils';
import { variableTimeseriesQueryOptions } from '@/api/query-factory';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getVariableIcon } from '@/data/variables';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';
import { useGlobalDataStore } from '@/store/global-data.store';

import type { SensorVariables } from '@/types/station';

export const StationAllVariables = () => {
  const { latestData, selectedVariable } = useStationContext();
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VariableCategory | 'All'>('All');

  const variables = useMemo(() => {
    const rawVars = Object.keys(latestData.STATION?.[0]?.SENSOR_VARIABLES ?? {});
    return rawVars
      .map((v) => ({
        key: v,
        label: variableLabels?.[v]?.long_name ?? humanizeVariableKey(v),
        category: getVariableCategory(v),
      }))
      .sort((a, b) => {
        const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
        if (catDiff !== 0) return catDiff;
        return a.label.localeCompare(b.label);
      });
  }, [latestData.STATION, variableLabels]);

  const categories = useMemo(() => {
    const set = new Set<VariableCategory>(variables.map((v) => v.category));
    return CATEGORY_ORDER.filter((c) => set.has(c));
  }, [variables]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return variables.filter((v) => {
      if (category !== 'All' && v.category !== category) return false;
      if (!q) return true;
      return v.label.toLowerCase().includes(q) || v.key.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
    });
  }, [category, query, variables]);

  return (
    <div className='flex h-full min-h-0 flex-col bg-card'>
      <div className='shrink-0 space-y-2 border-b border-border px-3 py-2.5'>
        <div className='flex items-center justify-between gap-2'>
          <div className='relative flex-1'>
            <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Filter variable charts...'
              className='h-8 bg-background pr-7 pl-8 text-xs'
              aria-label='Filter variable charts'
            />
            {query && (
              <button
                type='button'
                onClick={() => setQuery('')}
                className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground'
                aria-label='Clear filter'
              >
                <X className='size-3.5' />
              </button>
            )}
          </div>
          <span className='shrink-0 text-[11px] text-muted-foreground tabular-nums'>{filtered.length} variables</span>
        </div>

        <div className='flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
          <button
            type='button'
            onClick={() => setCategory('All')}
            className={cn(
              'shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
              category === 'All'
                ? 'border-foreground/20 bg-foreground text-background'
                : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type='button'
              onClick={() => setCategory(cat)}
              className={cn(
                'shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                category === cat
                  ? 'border-foreground/20 bg-foreground text-background'
                  : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className='@container min-h-0 flex-1 overflow-auto p-3'>
        <div className='grid grid-cols-1 gap-2.5 @md:grid-cols-2 @2xl:grid-cols-3'>
          {filtered.map((item) => (
            <LazyVariableSparkCard
              key={item.key}
              variable={item.key as keyof SensorVariables}
              label={item.label}
              selected={selectedVariable === item.key}
            />
          ))}
        </div>
        {filtered.length === 0 && <div className='py-12 text-center text-xs text-muted-foreground'>No matching variables found.</div>}
      </div>
    </div>
  );
};

const LazyVariableSparkCard = ({ variable, label, selected }: { variable: keyof SensorVariables; label: string; selected: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className='min-h-[146px]'>
      {visible ? <VariableSparkCard variable={variable} label={label} selected={selected} /> : <Skeleton className='h-[146px] w-full rounded-lg' />}
    </div>
  );
};

const VariableSparkCard = ({ variable, label, selected }: { variable: keyof SensorVariables; label: string; selected: boolean }) => {
  const { stationId, latestData, stationTimezone, unitSystem, customUnits, unitsParam, timeMode, selectVariable, focusInspector } =
    useStationContext();
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const chartAccent = definition.chartAccent[resolvedMode];

  const rawUnit = latestData.UNITS?.[variable as string] ?? '';
  const unitMeta = useMemo(
    () => getDisplayUnitMeta(variable as string, rawUnit, unitSystem, customUnits),
    [customUnits, rawUnit, unitSystem, variable]
  );
  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const { data, isPending } = useQuery(
    variableTimeseriesQueryOptions({
      stid: stationId,
      vars: [variable as string],
      units: unitsParam,
    })
  );

  const { points, min, max, last, domain } = useMemo(() => {
    const station = data?.STATION?.[0];
    if (!station) return { points: [], min: null, max: null, last: null, domain: ['auto', 'auto'] as ['auto', 'auto'] };

    const sensorKey = Object.keys(station.SENSOR_VARIABLES?.[variable] ?? {})[0];
    const obs = station.OBSERVATIONS;
    if (!sensorKey || !obs || !Array.isArray(obs['date_time']) || !Array.isArray(obs[sensorKey])) {
      return { points: [], min: null, max: null, last: null, domain: ['auto', 'auto'] as ['auto', 'auto'] };
    }

    const timestamps = obs['date_time'] as unknown as string[];
    const values = obs[sensorKey] as unknown as unknown[];
    const pts: Array<{ time: string; value: number }> = [];

    timestamps.forEach((ts, idx) => {
      const val = values[idx];
      if (!isNumericValue(val)) return;
      const ms = Number(ts) * 1000;
      pts.push({
        time: formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'MMM d, HH:mm' }),
        value: unitMeta.convert(val),
      });
    });

    if (pts.length === 0) {
      return { points: [], min: null, max: null, last: null, domain: ['auto', 'auto'] as ['auto', 'auto'] };
    }

    const nums = pts.map((p) => p.value);
    return {
      points: pts,
      min: Math.min(...nums),
      max: Math.max(...nums),
      last: pts[pts.length - 1].value,
      domain: computeNumericDomain(nums, 0.15),
    };
  }, [data?.STATION, stationTimezone, timeMode, unitMeta, variable]);

  const handleOpen = () => {
    selectVariable(variable as string);
    focusInspector();
  };

  return (
    <button
      type='button'
      onClick={handleOpen}
      className={cn(
        'group flex h-[146px] w-full cursor-pointer flex-col rounded-lg border bg-background p-3 text-left transition-colors hover:border-blue-500/40 hover:bg-accent/30',
        selected ? 'border-blue-500/50 bg-blue-500/5' : 'border-border'
      )}
    >
      <div className='flex items-start justify-between gap-2'>
        <div className='flex min-w-0 items-center gap-1.5'>
          <span className='text-muted-foreground'>{getVariableIcon(variable as string)}</span>
          <span className='truncate text-xs font-medium text-foreground'>{label}</span>
        </div>
        <ArrowUpRight className='size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100' />
      </div>

      <div className='mt-1 flex items-baseline justify-between gap-2 tabular-nums'>
        <div className='flex items-baseline gap-1'>
          <span className='text-base font-semibold tracking-tight text-foreground'>
            {last !== null ? formatNumericValue(last, unitMeta.decimals) : '—'}
          </span>
          {unitMeta.unit && last !== null && <span className='text-[11px] text-muted-foreground'>{unitMeta.unit}</span>}
        </div>
        {min !== null && max !== null && (
          <span className='text-[10px] text-muted-foreground'>
            {formatNumericValue(min, unitMeta.decimals)} – {formatNumericValue(max, unitMeta.decimals)}
          </span>
        )}
      </div>

      <div className='mt-2 min-h-0 flex-1'>
        {isPending ? (
          <Skeleton className='h-full w-full rounded' />
        ) : points.length === 0 ? (
          <div className='flex h-full items-center justify-center rounded border border-dashed border-border/70 text-[11px] text-muted-foreground'>
            Non-numeric or empty
          </div>
        ) : (
          <ResponsiveContainer width='100%' height='100%'>
            <AreaChart data={points} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
              <YAxis hide domain={domain} />
              <RechartsTooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as { time: string; value: number };
                  return (
                    <div className='rounded border border-border bg-popover px-2 py-1 text-[10px] text-popover-foreground tabular-nums shadow-sm'>
                      <p className='text-muted-foreground'>
                        {pt.time} {tzLabel}
                      </p>
                      <p className='font-semibold text-foreground'>
                        {formatNumericValue(pt.value, unitMeta.decimals)} {unitMeta.unit}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type='monotone'
                dataKey='value'
                stroke={chartAccent}
                strokeWidth={1.75}
                fill={chartAccent}
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </button>
  );
};
