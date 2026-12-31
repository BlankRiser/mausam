import NumberFlow from '@number-flow/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Info } from 'lucide-react';
import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStationContext } from './station-context';
import {
  computeNumericDomain,
  degToCardinal,
  formatCompactNumber,
  formatNumericValue,
  formatStationTime,
  getDailyMinMaxSeries,
  getDisplayUnitMeta,
  getSensorKeysForVariable,
  getTimezoneLabel,
  humanizeVariableKey,
  isCloudLayerObject,
  isNumericValue,
} from './station-utils';
import { VariablePercentilesSection } from './variable-percentiles-section';
import { VariableStatisticsSection } from './variable-statistics-section';
import { variableTimeseriesQueryOptions } from '@/api/query-factory';
import { Compass } from '@/components/charts/compass';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getVariableIcon } from '@/data/variables';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { isPercentileSupportedVariable } from '@/types/station-analytics';

import type { LatestStationResponse, SensorVariables } from '@/types/station';

interface TimeseriesPoint {
  timestamp: number;
  label: string;
  fullLabel: string;
  value: number;
  rawValue: number;
}

interface NonNumericPoint {
  timestamp: number;
  fullLabel: string;
  value: unknown;
}

export const StationVariableInspector = () => {
  const { stationId, latestData, stationTimezone, unitSystem, customUnits, unitsParam, timeMode, selectedVariable, selectedSensor, selectVariable } =
    useStationContext();
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const chartAccent = definition.chartAccent[resolvedMode];

  const sensorKeys = useMemo(() => getSensorKeysForVariable(latestData, selectedVariable), [latestData, selectedVariable]);

  const activeSensorKey = useMemo(() => {
    if (selectedSensor && sensorKeys.includes(selectedSensor)) return selectedSensor;
    return sensorKeys[0] ?? '';
  }, [selectedSensor, sensorKeys]);

  const rawUnit = latestData.UNITS?.[selectedVariable] ?? variableLabels?.[selectedVariable]?.unit ?? '';
  const unitMeta = useMemo(
    () => getDisplayUnitMeta(selectedVariable, rawUnit, unitSystem, customUnits),
    [customUnits, rawUnit, selectedVariable, unitSystem]
  );
  const label = variableLabels?.[selectedVariable]?.long_name ?? humanizeVariableKey(selectedVariable || 'Variable');
  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const {
    data: tsData,
    isPending: tsPending,
    isError: tsError,
  } = useQuery({
    ...variableTimeseriesQueryOptions({
      stid: stationId,
      vars: selectedVariable ? [selectedVariable] : [],
      units: unitsParam,
    }),
    enabled: Boolean(stationId && selectedVariable),
  });

  // Extract latest reading for the active sensor
  const latestOb = activeSensorKey ? latestData.STATION?.[0]?.OBSERVATIONS?.[activeSensorKey] : undefined;
  const latestNumeric = isNumericValue(latestOb?.value) ? unitMeta.convert(latestOb.value) : null;

  // Build timeseries points
  const { numericPoints, nonNumericPoints, isMostlyNonNumeric } = useMemo(
    () =>
      buildTimeseriesPoints({
        data: tsData,
        variable: selectedVariable as keyof SensorVariables,
        preferredSensorKey: activeSensorKey,
        unitConvert: unitMeta.convert,
        stationTimezone,
        timeMode,
      }),
    [activeSensorKey, stationTimezone, timeMode, tsData, unitMeta.convert, selectedVariable]
  );

  // Stats summary from 24h series
  const stats = useMemo(() => {
    if (numericPoints.length === 0) return null;
    const values = numericPoints.map((p) => p.value);
    let minPoint = numericPoints[0];
    let maxPoint = numericPoints[0];
    let sum = 0;

    for (const p of numericPoints) {
      sum += p.value;
      if (p.value < minPoint.value) minPoint = p;
      if (p.value > maxPoint.value) maxPoint = p;
    }

    const avg = sum / numericPoints.length;
    const first = numericPoints[0];
    const last = numericPoints[numericPoints.length - 1];
    const delta = last.value - first.value;

    return {
      minPoint,
      maxPoint,
      avg,
      first,
      last,
      delta,
      count: numericPoints.length,
      min: minPoint.value,
      max: maxPoint.value,
      domain: computeNumericDomain(values, 0.16),
    };
  }, [numericPoints]);

  // 7-day min/max data for active sensor
  const dailyMinMax = useMemo(() => {
    const mmRecord = latestData.STATION?.[0]?.MINMAX?.[activeSensorKey];
    return getDailyMinMaxSeries(mmRecord, unitMeta);
  }, [activeSensorKey, latestData.STATION, unitMeta]);

  const minMaxDomain = useMemo(() => {
    if (dailyMinMax.length === 0) return null;
    const allVals = dailyMinMax.flatMap((d) => [d.min, d.max]);
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    return {
      min,
      max,
      domain: computeNumericDomain(allVals, 0.16),
    };
  }, [dailyMinMax]);

  const isWindDir = selectedVariable.includes('wind_direction') || selectedVariable.includes('peak_wind_direction');

  if (!selectedVariable) {
    return (
      <div className='flex h-full items-center justify-center bg-card p-8 text-center text-sm text-muted-foreground'>
        Select any variable from the Sensors table to inspect its 24-hour trend and 7-day envelope.
      </div>
    );
  }

  return (
    <div className='flex h-full min-h-0 flex-col overflow-auto bg-card'>
      {/* Header */}
      <div className='shrink-0 border-b border-border px-4 py-3'>
        <div className='flex flex-wrap items-start justify-between gap-2'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/70 text-foreground'>
              {getVariableIcon(selectedVariable)}
            </span>
            <div className='min-w-0'>
              <h2 className='truncate text-sm font-semibold text-foreground sm:text-base'>{label}</h2>
              <p className='truncate text-[11px] text-muted-foreground'>{unitMeta.unit ? `${unitMeta.unit} · ${tzLabel}` : tzLabel}</p>
            </div>
          </div>

          {sensorKeys.length > 1 && (
            <div className='flex flex-wrap items-center gap-1'>
              {sensorKeys.map((key, idx) => {
                const isActive = key === activeSensorKey;
                return (
                  <button
                    key={key}
                    type='button'
                    onClick={() => selectVariable(selectedVariable, key)}
                    className={cn(
                      'cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors',
                      isActive
                        ? 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                    )}
                  >
                    Sensor #{idx + 1}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* High-scannability KPI summary strip */}
        {!isMostlyNonNumeric && (
          <div className='mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-2.5 tabular-nums'>
            {isWindDir && latestNumeric !== null && (
              <div className='flex items-center gap-2 pr-2'>
                <Compass angle={Number(latestOb?.value ?? 0)} size={48} />
                <span className='rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-foreground'>
                  {degToCardinal(Number(latestOb?.value ?? 0))}
                </span>
              </div>
            )}

            <KpiStat
              label='Latest'
              value={latestNumeric ?? stats?.last.value ?? null}
              decimals={unitMeta.decimals}
              unit={unitMeta.unit}
              primary
              animated
              tooltip={
                latestOb?.date_time
                  ? formatStationTime(latestOb.date_time, { timezone: stationTimezone, timeMode, formatString: 'MMM d, yyyy HH:mm' })
                  : undefined
              }
            />

            {stats && (
              <>
                <KpiStat
                  label='24h Low'
                  value={stats.min}
                  decimals={unitMeta.decimals}
                  unit={unitMeta.unit}
                  tooltip={`Recorded ${stats.minPoint.fullLabel} ${tzLabel}`}
                />
                <KpiStat
                  label='24h High'
                  value={stats.max}
                  decimals={unitMeta.decimals}
                  unit={unitMeta.unit}
                  tooltip={`Recorded ${stats.maxPoint.fullLabel} ${tzLabel}`}
                />
                <KpiStat label='24h Avg' value={stats.avg} decimals={unitMeta.decimals} unit={unitMeta.unit} />
                <div className='flex flex-col'>
                  <span className='text-[11px] text-muted-foreground'>Δ 24h</span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 text-sm font-medium',
                      stats.delta > 0.001
                        ? 'text-amber-600 dark:text-amber-400'
                        : stats.delta < -0.001
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-muted-foreground'
                    )}
                  >
                    {stats.delta > 0.001 ? (
                      <ArrowUpRight className='size-3.5' />
                    ) : stats.delta < -0.001 ? (
                      <ArrowDownRight className='size-3.5' />
                    ) : (
                      <ArrowRight className='size-3.5' />
                    )}
                    {stats.delta > 0 ? '+' : ''}
                    {formatNumericValue(stats.delta, unitMeta.decimals)}
                    {unitMeta.unit && <span className='ml-0.5 text-xs font-normal text-muted-foreground'>{unitMeta.unit}</span>}
                  </span>
                </div>
                <div className='flex flex-col'>
                  <span className='text-[11px] text-muted-foreground'>Samples</span>
                  <span className='text-sm font-medium text-foreground'>{stats.count}</span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Charts body */}
      <div className='space-y-5 p-4'>
        {/* 24-Hour Timeseries Section */}
        <section className='space-y-2'>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-1.5'>
              <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>Last 24 Hours</h3>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className='size-3.5 text-muted-foreground/70' />
                </TooltipTrigger>
                <TooltipContent className='max-w-xs text-xs'>
                  Y-axis scales automatically to the 24-hour range so subtle shifts (like pressure) remain easy to scan. The dashed line shows the
                  24-hour mean.
                </TooltipContent>
              </Tooltip>
            </div>
            {stats && (
              <span className='text-[11px] text-muted-foreground tabular-nums'>
                Mean: {formatNumericValue(stats.avg, unitMeta.decimals)} {unitMeta.unit}
              </span>
            )}
          </div>

          {tsPending ? (
            <Skeleton className='h-60 w-full rounded-lg' />
          ) : tsError ? (
            <div className='flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
              Could not load 24-hour timeseries data for this variable.
            </div>
          ) : isMostlyNonNumeric ? (
            <NonNumericTimeline points={nonNumericPoints} tzLabel={tzLabel} />
          ) : numericPoints.length === 0 ? (
            <div className='flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
              No 24-hour timeseries observations available for {label}.
            </div>
          ) : (
            <div className='h-60 w-full'>
              <ResponsiveContainer width='100%' height='100%'>
                <AreaChart data={numericPoints} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id={`area-grad-${selectedVariable}`} x1='0' y1='0' x2='0' y2='1'>
                      <stop offset='0%' stopColor={chartAccent} stopOpacity={0.22} />
                      <stop offset='100%' stopColor={chartAccent} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke='var(--border)' strokeOpacity={0.5} strokeDasharray='3 3' vertical={false} />
                  <XAxis
                    dataKey='label'
                    tickLine={false}
                    axisLine={false}
                    minTickGap={28}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    className='tabular-nums'
                  />
                  <YAxis
                    width={52}
                    domain={stats?.domain ?? ['auto', 'auto']}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(v: number) => formatCompactNumber(v, unitMeta.decimals > 1 ? 2 : unitMeta.decimals)}
                    className='tabular-nums'
                  />
                  {stats && <ReferenceLine y={stats.avg} stroke='var(--muted-foreground)' strokeOpacity={0.5} strokeDasharray='4 4' />}
                  <RechartsTooltip
                    cursor={{ stroke: 'var(--muted-foreground)', strokeWidth: 1, strokeOpacity: 0.4 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as TimeseriesPoint;
                      const diffFromAvg = stats ? pt.value - stats.avg : null;
                      return (
                        <div className='rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-md'>
                          <p className='font-medium text-foreground'>
                            {pt.fullLabel} <span className='font-normal text-muted-foreground'>{tzLabel}</span>
                          </p>
                          <div className='mt-1 flex items-baseline justify-between gap-4'>
                            <span className='text-muted-foreground'>{label}</span>
                            <span className='font-semibold text-foreground'>
                              {formatNumericValue(pt.value, unitMeta.decimals)} {unitMeta.unit}
                            </span>
                          </div>
                          {diffFromAvg !== null && (
                            <p className='mt-0.5 text-[11px] text-muted-foreground'>
                              {diffFromAvg >= 0 ? '+' : ''}
                              {formatNumericValue(diffFromAvg, unitMeta.decimals)} {unitMeta.unit} vs 24h avg
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type='monotone'
                    dataKey='value'
                    stroke={chartAccent}
                    strokeWidth={2}
                    fill={`url(#area-grad-${selectedVariable})`}
                    isAnimationActive={false}
                    activeDot={{
                      r: 4.5,
                      fill: chartAccent,
                      stroke: 'var(--card)',
                      strokeWidth: 2,
                    }}
                    dot={(dotProps: { cx?: number; cy?: number; index?: number }) => {
                      if (dotProps.index === numericPoints.length - 1 && dotProps.cx != null && dotProps.cy != null) {
                        return (
                          <circle
                            key='latest-dot'
                            cx={dotProps.cx}
                            cy={dotProps.cy}
                            r={3.5}
                            fill={chartAccent}
                            stroke='var(--card)'
                            strokeWidth={2}
                          />
                        );
                      }
                      return <g key={`empty-${dotProps.index}`} />;
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 7-Day Min/Max Range Chart & Breakdown Table */}
        <section className='space-y-3 border-t border-border/70 pt-4'>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-1.5'>
              <h3 className='text-xs font-semibold tracking-wide text-muted-foreground uppercase'>7-Day Daily Range</h3>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className='size-3.5 text-muted-foreground/70' />
                </TooltipTrigger>
                <TooltipContent className='max-w-xs text-xs'>
                  Floating bars span each day&apos;s observed minimum to maximum so you can compare both level and daily volatility at a glance.
                </TooltipContent>
              </Tooltip>
            </div>
            {minMaxDomain && (
              <span className='text-[11px] text-muted-foreground tabular-nums'>
                Envelope: {formatNumericValue(minMaxDomain.min, unitMeta.decimals)} to {formatNumericValue(minMaxDomain.max, unitMeta.decimals)}{' '}
                {unitMeta.unit}
              </span>
            )}
          </div>

          {dailyMinMax.length === 0 ? (
            <div className='flex h-36 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
              No 7-day min/max summary returned for {activeSensorKey || label}.
            </div>
          ) : (
            <div className='space-y-3'>
              <div className='h-52 w-full'>
                <ResponsiveContainer width='100%' height='100%'>
                  <BarChart data={dailyMinMax} margin={{ top: 10, right: 12, left: 0, bottom: 4 }} barCategoryGap='30%'>
                    <CartesianGrid stroke='var(--border)' strokeOpacity={0.5} strokeDasharray='3 3' vertical={false} />
                    <XAxis
                      dataKey='date'
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      tickFormatter={(val: string) => formatStationTime(val, { timezone: stationTimezone, timeMode, formatString: 'MMM d' })}
                      className='tabular-nums'
                    />
                    <YAxis
                      width={52}
                      domain={minMaxDomain?.domain ?? ['auto', 'auto']}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      tickFormatter={(v: number) => formatCompactNumber(v, unitMeta.decimals > 1 ? 2 : unitMeta.decimals)}
                      className='tabular-nums'
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'var(--accent)', opacity: 0.45 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const day = payload[0].payload as (typeof dailyMinMax)[number];
                        return (
                          <div className='rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-md'>
                            <p className='font-medium text-foreground'>
                              {formatStationTime(day.date, {
                                timezone: stationTimezone,
                                timeMode,
                                formatString: 'EEE, MMM d, yyyy',
                              })}
                            </p>
                            <div className='mt-1.5 space-y-1'>
                              <div className='flex items-center justify-between gap-5'>
                                <span className='text-muted-foreground'>High</span>
                                <span className='font-semibold text-foreground'>
                                  {formatNumericValue(day.max, unitMeta.decimals)} {unitMeta.unit}
                                  {day.maxTime && (
                                    <span className='ml-1.5 font-normal text-muted-foreground'>
                                      @ {formatStationTime(day.maxTime, { timezone: stationTimezone, timeMode, formatString: 'HH:mm' })}
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className='flex items-center justify-between gap-5'>
                                <span className='text-muted-foreground'>Low</span>
                                <span className='font-semibold text-foreground'>
                                  {formatNumericValue(day.min, unitMeta.decimals)} {unitMeta.unit}
                                  {day.minTime && (
                                    <span className='ml-1.5 font-normal text-muted-foreground'>
                                      @ {formatStationTime(day.minTime, { timezone: stationTimezone, timeMode, formatString: 'HH:mm' })}
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className='flex items-center justify-between gap-5 border-t border-border/60 pt-1'>
                                <span className='text-muted-foreground'>Spread</span>
                                <span className='font-medium text-foreground'>
                                  {formatNumericValue(day.spread, unitMeta.decimals)} {unitMeta.unit}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey='range' radius={[4, 4, 4, 4]} isAnimationActive={false}>
                      {dailyMinMax.map((entry, idx) => (
                        <Cell key={entry.date} fill={chartAccent} fillOpacity={idx === dailyMinMax.length - 1 ? 1 : 0.45} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Scannable numeric daily table */}
              <div className='@container overflow-x-auto rounded-md border border-border'>
                <table className='w-full text-xs tabular-nums'>
                  <thead>
                    <tr className='border-b border-border bg-muted/40 text-muted-foreground'>
                      <th className='px-3 py-1.5 text-left font-medium'>Date</th>
                      <th className='px-2 py-1.5 text-right font-medium'>Low {unitMeta.unit && `(${unitMeta.unit})`}</th>
                      <th className='hidden px-2 py-1.5 text-right font-medium @md:table-cell'>Low at</th>
                      <th className='px-3 py-1.5 text-center font-medium'>Range</th>
                      <th className='px-2 py-1.5 text-right font-medium'>High {unitMeta.unit && `(${unitMeta.unit})`}</th>
                      <th className='hidden px-2 py-1.5 text-right font-medium @md:table-cell'>High at</th>
                      <th className='px-3 py-1.5 text-right font-medium'>Spread</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...dailyMinMax].reverse().map((day) => {
                      const envMin = minMaxDomain?.min ?? day.min;
                      const envMax = minMaxDomain?.max ?? day.max;
                      const envSpan = envMax - envMin;
                      const leftPct = envSpan > 0 ? ((day.min - envMin) / envSpan) * 100 : 0;
                      const widthPct = envSpan > 0 ? Math.max(4, ((day.max - day.min) / envSpan) * 100) : 100;

                      return (
                        <tr key={day.date} className='border-b border-border/50 last:border-b-0 hover:bg-accent/40'>
                          <td className='px-3 py-1.5 font-medium whitespace-nowrap text-foreground'>
                            {formatStationTime(day.date, {
                              timezone: stationTimezone,
                              timeMode,
                              formatString: 'EEE, MMM d',
                            })}
                          </td>
                          <td className='px-2 py-1.5 text-right text-blue-600 dark:text-blue-400'>
                            {formatNumericValue(day.min, unitMeta.decimals)}
                          </td>
                          <td className='hidden px-2 py-1.5 text-right text-muted-foreground @md:table-cell'>
                            {day.minTime
                              ? formatStationTime(day.minTime, {
                                  timezone: stationTimezone,
                                  timeMode,
                                  formatString: 'HH:mm',
                                })
                              : '—'}
                          </td>
                          <td className='w-28 px-3 py-1.5'>
                            <div className='relative h-1.5 w-full rounded-full bg-muted'>
                              <div
                                className='absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-blue-500 to-amber-500 opacity-85'
                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              />
                            </div>
                          </td>
                          <td className='px-2 py-1.5 text-right font-medium text-foreground'>{formatNumericValue(day.max, unitMeta.decimals)}</td>
                          <td className='hidden px-2 py-1.5 text-right text-muted-foreground @md:table-cell'>
                            {day.maxTime
                              ? formatStationTime(day.maxTime, {
                                  timezone: stationTimezone,
                                  timeMode,
                                  formatString: 'HH:mm',
                                })
                              : '—'}
                          </td>
                          <td className='px-3 py-1.5 text-right text-muted-foreground'>{formatNumericValue(day.spread, unitMeta.decimals)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Historical Statistics (daily 30d / monthly 1y) */}
        {!isMostlyNonNumeric && (
          <VariableStatisticsSection
            stationId={stationId}
            variable={selectedVariable}
            preferredSensorKey={activeSensorKey}
            unitMeta={unitMeta}
            stationTimezone={stationTimezone}
            timeMode={timeMode}
          />
        )}

        {/* Historical Percentiles (air_temp, wind_speed, wind_gust only) */}
        {isPercentileSupportedVariable(selectedVariable) && (
          <VariablePercentilesSection
            stationId={stationId}
            variable={selectedVariable}
            preferredSensorKey={activeSensorKey}
            unitMeta={unitMeta}
            latestValue={latestNumeric ?? stats?.last.value ?? null}
          />
        )}
      </div>
    </div>
  );
};

const KpiStat = ({
  label,
  value,
  decimals,
  unit,
  primary = false,
  animated = false,
  tooltip,
}: {
  label: string;
  value: number | null;
  decimals: number;
  unit: string;
  primary?: boolean;
  animated?: boolean;
  tooltip?: string;
}) => {
  const content = (
    <div className='flex flex-col'>
      <span className='text-[11px] text-muted-foreground'>{label}</span>
      <div className='flex items-baseline gap-1'>
        <span className={cn('font-semibold text-foreground', primary ? 'text-xl leading-tight tracking-tight' : 'text-sm font-medium')}>
          {value === null ? (
            '—'
          ) : animated ? (
            <NumberFlow value={value} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />
          ) : (
            formatNumericValue(value, decimals)
          )}
        </span>
        {unit && value !== null && <span className='text-xs text-muted-foreground'>{unit}</span>}
      </div>
    </div>
  );

  if (!tooltip) return content;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent className='tabular-nums'>{tooltip}</TooltipContent>
    </Tooltip>
  );
};

const NonNumericTimeline = ({ points, tzLabel }: { points: NonNumericPoint[]; tzLabel: string }) => {
  if (points.length === 0) {
    return (
      <div className='flex h-36 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
        No recent observations available.
      </div>
    );
  }

  return (
    <div className='max-h-72 overflow-y-auto rounded-md border border-border'>
      <table className='w-full text-xs tabular-nums'>
        <thead className='sticky top-0 border-b border-border bg-muted/60 text-muted-foreground backdrop-blur-xs'>
          <tr>
            <th className='px-3 py-1.5 text-left font-medium'>Timestamp ({tzLabel})</th>
            <th className='px-3 py-1.5 text-left font-medium'>Reading</th>
          </tr>
        </thead>
        <tbody>
          {[...points]
            .reverse()
            .slice(0, 60)
            .map((pt) => {
              let text = '';
              if (isCloudLayerObject(pt.value)) {
                text = `${pt.value.sky_condition ?? ''}${pt.value.height_agl != null ? ` at ${pt.value.height_agl}` : ''}`;
              } else if (typeof pt.value === 'object' && pt.value !== null) {
                text = JSON.stringify(pt.value);
              } else {
                text = String(pt.value ?? '—');
              }

              return (
                <tr key={pt.timestamp} className='border-b border-border/50 last:border-b-0 hover:bg-accent/40'>
                  <td className='px-3 py-1.5 whitespace-nowrap text-muted-foreground'>{pt.fullLabel}</td>
                  <td className='px-3 py-1.5 font-mono text-foreground'>{text}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
};

const buildTimeseriesPoints = ({
  data,
  variable,
  preferredSensorKey,
  unitConvert,
  stationTimezone,
  timeMode,
}: {
  data: LatestStationResponse | undefined;
  variable: keyof SensorVariables;
  preferredSensorKey: string;
  unitConvert: (v: number) => number;
  stationTimezone: string;
  timeMode: 'local' | 'utc';
}): {
  numericPoints: TimeseriesPoint[];
  nonNumericPoints: NonNumericPoint[];
  isMostlyNonNumeric: boolean;
} => {
  const station = data?.STATION?.[0];
  if (!station || !variable) {
    return { numericPoints: [], nonNumericPoints: [], isMostlyNonNumeric: false };
  }

  const variableSets = Object.keys(station.SENSOR_VARIABLES?.[variable] ?? {});
  const sensorKey = preferredSensorKey && variableSets.includes(preferredSensorKey) ? preferredSensorKey : variableSets[0];
  const observations = station.OBSERVATIONS;

  if (!observations || !sensorKey || !Array.isArray(observations['date_time'])) {
    return { numericPoints: [], nonNumericPoints: [], isMostlyNonNumeric: false };
  }

  const timestamps = observations['date_time'] as unknown as string[];
  const values = observations[sensorKey] as unknown as unknown[];
  if (!Array.isArray(values)) {
    return { numericPoints: [], nonNumericPoints: [], isMostlyNonNumeric: false };
  }

  const numericPoints: TimeseriesPoint[] = [];
  const nonNumericPoints: NonNumericPoint[] = [];
  let prevDayKey = '';

  timestamps.forEach((rawTs, i) => {
    const val = values[i];
    if (val === null || val === undefined || val === '') return;

    const seconds = Number(rawTs);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : new Date(rawTs).getTime();
    if (!Number.isFinite(ms)) return;

    const dayKey = formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'yyyy-MM-dd' });
    const label =
      dayKey !== prevDayKey && prevDayKey !== ''
        ? formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'MMM d HH:mm' })
        : formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'HH:mm' });
    prevDayKey = dayKey;

    const fullLabel = formatStationTime(ms, { timezone: stationTimezone, timeMode, formatString: 'MMM d, HH:mm' });

    if (isNumericValue(val)) {
      numericPoints.push({
        timestamp: ms,
        label,
        fullLabel,
        value: unitConvert(val),
        rawValue: val,
      });
    } else {
      nonNumericPoints.push({
        timestamp: ms,
        fullLabel,
        value: val,
      });
    }
  });

  const isMostlyNonNumeric = numericPoints.length === 0 && nonNumericPoints.length > 0;
  return { numericPoints, nonNumericPoints, isMostlyNonNumeric };
};
