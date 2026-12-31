import NumberFlow from '@number-flow/react';
import { Link } from '@tanstack/react-router';
import { useMediaQuery } from '@uidotdev/usehooks';
import { AlertTriangle, ArrowUpRight, Check, Clock, Copy, ExternalLink, Lock, MapPin } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Compass } from '@/components/charts/compass';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent } from '@/components/ui/drawer';
import { getVariableIcon } from '@/data/variables';
import {
  degToCardinal,
  formatElevation,
  formatNumericValue,
  formatRelativeObservation,
  formatStationTime,
  getDisplayUnitMeta,
  getTimezoneLabel,
  isNumericValue,
} from '@/pages/station/features/station-utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { useCurrentState } from '@/store/station.store';

import type { Station } from '@/types/station';

export const StationSummary = ({ units = {} }: { units?: Record<string, string> }) => {
  const currentStation = useCurrentState((s) => s.currentStation);
  const isSmallDevice = useMediaQuery('only screen and (max-width : 1023px)');

  if (isSmallDevice) {
    return (
      <Drawer open={!!currentStation} onOpenChange={(open) => !open && useCurrentState.getState().setCurrentStation(null)}>
        <DrawerContent className='max-h-[85dvh] p-0'>
          <div className='overflow-y-auto'>
            <SummaryContent units={units} />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <div className='h-full min-h-0 overflow-y-auto bg-card'>
      <SummaryContent units={units} />
    </div>
  );
};

const SummaryContent = ({ units }: { units: Record<string, string> }) => {
  const currentStation = useCurrentState((s) => s.currentStation);
  const currentVariable = useCurrentState((s) => s.currentVariable);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const activeReading = useMemo(() => {
    if (!currentStation) return null;
    const sensorGroup = currentStation.SENSOR_VARIABLES?.[currentVariable as keyof Station['SENSOR_VARIABLES']];
    const firstKey = sensorGroup && typeof sensorGroup === 'object' ? Object.keys(sensorGroup)[0] : undefined;
    const ob = firstKey ? currentStation.OBSERVATIONS?.[firstKey] : undefined;
    const rawUnit = units?.[currentVariable] ?? variableLabels?.[currentVariable]?.unit ?? '';
    const unitMeta = getDisplayUnitMeta(currentVariable, rawUnit, unitSystem, customUnits);
    const numericValue = isNumericValue(ob?.value) ? unitMeta.convert(ob.value) : null;

    // Extract recent min/max envelope when available
    const mm = firstKey ? currentStation.MINMAX?.[firstKey] : undefined;
    const mins = (mm?.value_min_utc ?? mm?.value_min_local ?? []).filter(isNumericValue);
    const maxs = (mm?.value_max_utc ?? mm?.value_max_local ?? []).filter(isNumericValue);
    const minMax =
      mins.length > 0 && maxs.length > 0
        ? {
            min: unitMeta.convert(Math.min(...mins)),
            max: unitMeta.convert(Math.max(...maxs)),
            days: mm?.dates?.length ?? Math.max(mins.length, maxs.length),
          }
        : null;

    return {
      sensorKey: firstKey,
      dateTime: ob?.date_time,
      rawValue: ob?.value,
      numericValue,
      unitMeta,
      minMax,
      label: variableLabels?.[currentVariable]?.long_name ?? currentVariable,
    };
  }, [currentStation, currentVariable, customUnits, unitSystem, units, variableLabels]);

  const elevation = useMemo(() => {
    if (!currentStation) return null;
    return formatElevation(currentStation.ELEVATION, currentStation.UNITS?.elevation ?? 'm', unitSystem, customUnits);
  }, [currentStation, customUnits, unitSystem]);

  const elevDem = useMemo(() => {
    if (!currentStation?.ELEV_DEM) return null;
    return formatElevation(currentStation.ELEV_DEM, currentStation.UNITS?.elevation ?? 'm', unitSystem, customUnits);
  }, [currentStation, customUnits, unitSystem]);

  if (!currentStation) {
    return (
      <div className='flex h-full min-h-56 flex-col items-center justify-center gap-2 p-6 text-center'>
        <MapPin className='size-6 text-muted-foreground/50' />
        <p className='text-sm font-medium text-foreground'>No station selected</p>
        <p className='max-w-xs text-xs text-muted-foreground'>
          Click any marker on the map or pick a row from the Stations tab to inspect its details.
        </p>
      </div>
    );
  }

  const isActive = currentStation.STATUS === 'ACTIVE';
  const tz = currentStation.TIMEZONE || 'UTC';
  const tzLabel = getTimezoneLabel(tz, timeMode);
  const lat = Number(currentStation.LATITUDE);
  const lon = Number(currentStation.LONGITUDE);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);
  const locationParts = [currentStation.COUNTY, currentStation.STATE, currentStation.COUNTRY].filter(Boolean);
  const isWindDir = currentVariable.includes('wind_direction') || currentVariable.includes('peak_wind_direction');

  const sensorVarCount = Object.keys(currentStation.SENSOR_VARIABLES ?? {}).length;
  const sensorStreamCount = Object.values(currentStation.SENSOR_VARIABLES ?? {}).reduce(
    (sum, group) => sum + (group && typeof group === 'object' ? Object.keys(group).length : 0),
    0
  );
  const providers = currentStation.PROVIDERS ?? [];

  const recordStart = currentStation.PERIOD_OF_RECORD?.start
    ? formatStationTime(currentStation.PERIOD_OF_RECORD.start, {
        timezone: tz,
        timeMode,
        formatString: 'MMM d, yyyy',
      })
    : null;
  const recordEnd = currentStation.PERIOD_OF_RECORD?.end
    ? formatStationTime(currentStation.PERIOD_OF_RECORD.end, {
        timezone: tz,
        timeMode,
        formatString: 'MMM d, yyyy',
      })
    : null;
  const recordDisplay = recordStart || recordEnd ? `${recordStart ?? '—'} – ${recordEnd ?? 'Present'}` : '—';

  const handleCopyCoords = async () => {
    if (!hasCoords) return;
    try {
      await navigator.clipboard.writeText(`${lat.toFixed(5)}, ${lon.toFixed(5)}`);
      setCopiedCoords(true);
      toast.success('Coordinates copied');
      setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      toast.error('Could not copy coordinates');
    }
  };

  return (
    <div className='flex flex-col gap-4 p-4'>
      {/* Identity */}
      <div className='space-y-1.5'>
        <div className='flex flex-wrap items-center gap-1.5'>
          <span className='rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground'>{currentStation.STID}</span>
          <Badge variant={isActive ? 'success' : 'destructive'} appearance='light' size='xs' shape='circle'>
            {isActive ? 'Active' : currentStation.STATUS}
          </Badge>
          {currentStation.RESTRICTED && (
            <Badge variant='warning' appearance='light' size='xs' shape='circle'>
              <Lock className='size-2.5' />
              Restricted
            </Badge>
          )}
          {currentStation.QC_FLAGGED && (
            <Badge variant='warning' appearance='outline' size='xs' shape='circle'>
              <AlertTriangle className='size-2.5' />
              QC flagged
            </Badge>
          )}
        </div>
        <h2 className='text-base font-semibold tracking-tight text-foreground'>{currentStation.NAME}</h2>
        {locationParts.length > 0 && (
          <p className='flex items-center gap-1 text-xs text-muted-foreground'>
            <MapPin className='size-3.5 shrink-0 opacity-70' />
            <span>{locationParts.join(', ')}</span>
          </p>
        )}
      </div>

      {/* Active variable reading */}
      {activeReading && (
        <div className='rounded-lg border border-border bg-background/70 p-3 tabular-nums'>
          <div className='flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground'>
            <span>{getVariableIcon(currentVariable)}</span>
            <span className='truncate'>{activeReading.label}</span>
          </div>

          <div className='mt-1.5 flex items-center justify-between gap-3'>
            <div>
              <div className='flex items-baseline gap-1'>
                <span className='text-2xl font-semibold tracking-tight text-foreground'>
                  {activeReading.numericValue !== null ? (
                    <NumberFlow
                      value={activeReading.numericValue}
                      format={{
                        minimumFractionDigits: activeReading.unitMeta.decimals,
                        maximumFractionDigits: activeReading.unitMeta.decimals,
                      }}
                    />
                  ) : activeReading.rawValue !== undefined && activeReading.rawValue !== null ? (
                    String(activeReading.rawValue)
                  ) : (
                    '—'
                  )}
                </span>
                {activeReading.unitMeta.unit && activeReading.numericValue !== null && (
                  <span className='text-xs text-muted-foreground'>{activeReading.unitMeta.unit}</span>
                )}
              </div>
              {activeReading.dateTime && (
                <p className='mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground'>
                  <Clock className='size-3 opacity-70' />
                  <span>
                    {formatStationTime(activeReading.dateTime, {
                      timezone: tz,
                      timeMode,
                      formatString: 'MMM d, HH:mm',
                    })}{' '}
                    {tzLabel}
                  </span>
                  {formatRelativeObservation(activeReading.dateTime) && <span>({formatRelativeObservation(activeReading.dateTime)})</span>}
                </p>
              )}
            </div>

            {isWindDir && isNumericValue(activeReading.rawValue) && (
              <div className='flex flex-col items-center gap-0.5'>
                <Compass angle={activeReading.rawValue} size={46} />
                <span className='text-[10px] font-medium text-muted-foreground'>{degToCardinal(activeReading.rawValue)}</span>
              </div>
            )}
          </div>

          {activeReading.minMax && (
            <div className='mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground'>
              <span>{activeReading.minMax.days}d range</span>
              <span className='font-medium text-foreground'>
                {formatNumericValue(activeReading.minMax.min, activeReading.unitMeta.decimals)} –{' '}
                {formatNumericValue(activeReading.minMax.max, activeReading.unitMeta.decimals)} {activeReading.unitMeta.unit}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Primary action */}
      <Button asChild size='sm' className='w-full gap-1.5'>
        <Link to='/station/$stationId' params={{ stationId: currentStation.STID }} search={{ variable: currentVariable }}>
          <span>Open full station details</span>
          <ArrowUpRight className='size-3.5' />
        </Link>
      </Button>

      {/* Structured details */}
      <div className='space-y-4'>
        <DetailSection title='Identity & Network'>
          <SummaryRow
            label='Network'
            value={
              currentStation.MNET_ID ? (
                <Link
                  to='/networks/$networkId'
                  params={{ networkId: String(currentStation.MNET_ID) }}
                  className='font-medium text-blue-600 hover:underline dark:text-blue-400'
                >
                  <span>{currentStation.SHORTNAME ?? currentStation.MNET_SHORTNAME ?? currentStation.MNET_ID}</span>
                  {currentStation.MNET_LONGNAME && currentStation.MNET_LONGNAME !== currentStation.SHORTNAME && (
                    <span className='ml-1 font-normal text-muted-foreground'>({currentStation.MNET_LONGNAME})</span>
                  )}
                </Link>
              ) : (
                '—'
              )
            }
          />
          {currentStation.ID && <SummaryRow label='Internal ID' value={<span className='font-mono tabular-nums'>{currentStation.ID}</span>} />}
          {currentStation.SGID && <SummaryRow label='SGID' value={<span className='font-mono'>{currentStation.SGID}</span>} />}
          {currentStation.WIMS_ID && <SummaryRow label='WIMS ID' value={<span className='font-mono'>{currentStation.WIMS_ID}</span>} />}
          <SummaryRow
            label='Sensors'
            value={
              <span className='tabular-nums'>
                {sensorVarCount} variables{sensorStreamCount > sensorVarCount ? ` (${sensorStreamCount} streams)` : ''}
              </span>
            }
          />
          <SummaryRow label='Record' value={<span className='tabular-nums'>{recordDisplay}</span>} />
        </DetailSection>

        <DetailSection title='Location & Zones'>
          <SummaryRow
            label='Elevation'
            value={
              elevation ? (
                <span className='tabular-nums'>
                  {elevation.formatted} {elevation.unit}
                  {elevDem && (
                    <span className='ml-1 font-normal text-muted-foreground'>
                      (DEM {elevDem.formatted} {elevDem.unit})
                    </span>
                  )}
                </span>
              ) : (
                '—'
              )
            }
          />
          <SummaryRow
            label='Coordinates'
            value={
              hasCoords ? (
                <div className='flex items-center justify-end gap-1'>
                  <button
                    type='button'
                    onClick={handleCopyCoords}
                    className='inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-accent'
                  >
                    <span>
                      {lat.toFixed(4)}, {lon.toFixed(4)}
                    </span>
                    {copiedCoords ? <Check className='size-3 text-green-600 dark:text-green-400' /> : <Copy className='size-3 opacity-60' />}
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground'
                    aria-label='Open in Google Maps'
                  >
                    <ExternalLink className='size-3' />
                  </a>
                </div>
              ) : (
                '—'
              )
            }
          />
          <SummaryRow label='Timezone' value={<span className='font-mono text-[11px]'>{tz}</span>} />
          {currentStation.CWA && <SummaryRow label='CWA' value={currentStation.CWA} />}
          {currentStation.NWSZONE && <SummaryRow label='NWS Zone' value={currentStation.NWSZONE} />}
          {currentStation.NWSFIREZONE && <SummaryRow label='NWS Fire Zone' value={currentStation.NWSFIREZONE} />}
          {currentStation.GACC && <SummaryRow label='GACC' value={currentStation.GACC} />}
        </DetailSection>

        {providers.length > 0 && (
          <DetailSection title='Data Providers'>
            {providers.map((provider, idx) => (
              <div key={`${provider.name}-${idx}`} className='flex items-center justify-between gap-2 py-2 text-xs'>
                {provider.url ? (
                  <a
                    href={provider.url}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400'
                  >
                    <span>{provider.name}</span>
                    <ExternalLink className='size-3' />
                  </a>
                ) : (
                  <span className='font-medium text-foreground'>{provider.name}</span>
                )}
              </div>
            ))}
          </DetailSection>
        )}
      </div>
    </div>
  );
};

const DetailSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className='space-y-1.5'>
    <h3 className='text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'>{title}</h3>
    <dl className='divide-y divide-border/60 rounded-lg border border-border bg-background/50 px-3'>{children}</dl>
  </section>
);

const SummaryRow = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className='flex items-baseline justify-between gap-3 py-2 text-xs'>
    <dt className='shrink-0 text-muted-foreground'>{label}</dt>
    <dd className='min-w-0 text-right font-medium text-foreground'>{value}</dd>
  </div>
);
