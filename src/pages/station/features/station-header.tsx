import NumberFlow from '@number-flow/react';
import { Link, useNavigate } from '@tanstack/react-router';
import { AlertTriangle, ArrowLeft, Check, Clock, Copy, ExternalLink, Lock, MapPin, Mountain, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useStationContext } from './station-context';
import { formatElevation, formatRelativeObservation, formatStationTime, getLatestObservationTimestamp, getTimezoneLabel } from './station-utils';
import { RecentIdCombobox } from '@/components/common/recent-id-combobox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useRecentHistoryStore } from '@/store/recent-history.store';

export const StationHeader = () => {
  const { stationId, metadataStation, latestData, stationTimezone, unitSystem, setUnitSystem, timeMode, setTimeMode, isRefreshing, refresh } =
    useStationContext();

  const navigate = useNavigate({ from: '/station/$stationId' });
  const recentStations = useRecentHistoryStore((s) => s.stations);
  const recordStationVisit = useRecentHistoryStore((s) => s.recordStationVisit);

  const [copiedCoords, setCopiedCoords] = useState(false);

  const latestStation = latestData.STATION?.[0];
  const name = metadataStation?.NAME ?? latestStation?.NAME ?? stationId;

  useEffect(() => {
    recordStationVisit(stationId, name !== stationId ? name : undefined);
  }, [name, recordStationVisit, stationId]);
  const status = (metadataStation?.STATUS ?? latestStation?.STATUS ?? 'UNKNOWN').toUpperCase();
  const isActive = status === 'ACTIVE';
  const networkId = metadataStation?.MNET_ID ?? latestStation?.MNET_ID;
  const networkName = metadataStation?.SHORTNAME ?? latestStation?.MNET_SHORTNAME ?? latestStation?.SHORTNAME;
  const isRestricted = metadataStation?.RESTRICTED ?? latestStation?.RESTRICTED ?? false;
  const qcSummary = latestData.QC_SUMMARY;
  const qcFlaggedCount = qcSummary?.TOTAL_OBSERVATIONS_FLAGGED ?? 0;
  const qcFlaggedPct = qcSummary?.PERCENT_OF_TOTAL_OBSERVATIONS_FLAGGED ?? 0;
  const isQcFlagged = Boolean(latestStation?.QC_FLAGGED || qcFlaggedCount > 0);

  const lat = metadataStation?.LATITUDE ?? latestStation?.LATITUDE;
  const lon = metadataStation?.LONGITUDE ?? latestStation?.LONGITUDE;
  const latNum = lat !== undefined ? Number(lat) : Number.NaN;
  const lonNum = lon !== undefined ? Number(lon) : Number.NaN;
  const hasCoords = Number.isFinite(latNum) && Number.isFinite(lonNum);

  const elevUnit = metadataStation?.UNITS?.elevation ?? latestStation?.UNITS?.elevation ?? 'm';
  const elevation = useMemo(
    () => formatElevation(metadataStation?.ELEVATION ?? latestStation?.ELEVATION, elevUnit, unitSystem),
    [elevUnit, latestStation?.ELEVATION, metadataStation?.ELEVATION, unitSystem]
  );

  const demElevation = useMemo(
    () => formatElevation(metadataStation?.ELEV_DEM ?? latestStation?.ELEV_DEM, elevUnit, unitSystem),
    [elevUnit, latestStation?.ELEV_DEM, metadataStation?.ELEV_DEM, unitSystem]
  );

  const locationParts = [
    metadataStation?.COUNTY ?? latestStation?.COUNTY,
    metadataStation?.STATE ?? latestStation?.STATE,
    metadataStation?.COUNTRY ?? latestStation?.COUNTRY,
  ].filter(Boolean);

  const latestObTime = useMemo(() => getLatestObservationTimestamp(latestData), [latestData]);
  const formattedLatestOb = latestObTime
    ? formatStationTime(latestObTime, {
        timezone: stationTimezone,
        timeMode,
        formatString: 'MMM d, HH:mm',
      })
    : null;
  const relativeLatestOb = formatRelativeObservation(latestObTime ?? undefined);
  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const sensorCount = Object.keys(latestStation?.SENSOR_VARIABLES ?? metadataStation?.SENSOR_VARIABLES ?? {}).length;

  const handleCopyCoords = async () => {
    if (!hasCoords) return;
    const text = `${latNum.toFixed(5)}, ${lonNum.toFixed(5)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      toast.success('Coordinates copied');
      setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      toast.error('Could not copy coordinates');
    }
  };

  return (
    <header className='shrink-0 border-b border-border bg-card px-3 py-2.5 sm:px-4'>
      <div className='flex flex-col gap-2'>
        {/* Top row: breadcrumb + controls */}
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground'>
            <Link to='/' className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground'>
              <ArrowLeft className='size-3.5' />
              <span>Map</span>
            </Link>
            <span aria-hidden='true' className='text-border'>
              /
            </span>
            {networkId && networkName ? (
              <>
                <Link
                  to='/networks/$networkId'
                  params={{ networkId: String(networkId) }}
                  className='truncate rounded px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground'
                >
                  {networkName}
                </Link>
                <span aria-hidden='true' className='text-border'>
                  /
                </span>
              </>
            ) : null}
            <RecentIdCombobox
              currentId={stationId}
              items={recentStations}
              onSelect={(nextId) => {
                void navigate({
                  to: '/station/$stationId',
                  params: { stationId: nextId },
                });
              }}
              placeholder='Station ID...'
              heading='Recent stations'
              emptyText='Type a station ID and press Enter.'
              browseAllTo='/station'
              browseAllLabel='Browse station finder'
              ariaLabel='Switch station ID'
            />
          </div>

          <div className='flex items-center gap-1.5'>
            {/* Unit system toggle */}
            <div
              role='group'
              aria-label='Unit system'
              className='inline-flex h-7 items-center rounded-md border border-border bg-muted/60 p-0.5 text-xs'
            >
              <button
                type='button'
                onClick={() => setUnitSystem('metric')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  unitSystem === 'metric' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Metric
              </button>
              <button
                type='button'
                onClick={() => setUnitSystem('imperial')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  unitSystem === 'imperial' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Imperial
              </button>
            </div>

            {/* Timezone mode toggle */}
            <div
              role='group'
              aria-label='Timezone display'
              className='inline-flex h-7 items-center rounded-md border border-border bg-muted/60 p-0.5 text-xs'
            >
              <button
                type='button'
                onClick={() => setTimeMode('local')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  timeMode === 'local' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
                title={`Station local time (${stationTimezone || 'UTC'})`}
              >
                Local
              </button>
              <button
                type='button'
                onClick={() => setTimeMode('utc')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  timeMode === 'utc' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                UTC
              </button>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type='button'
                  variant='outline'
                  size='icon'
                  className='size-7'
                  onClick={refresh}
                  disabled={isRefreshing}
                  aria-label='Refresh station data'
                >
                  <RefreshCw className={cn('size-3.5', isRefreshing && 'animate-spin')} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh station data</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Main row: Station identity + key quick-scan facts */}
        <div className='flex flex-col justify-between gap-2 md:flex-row md:items-center'>
          <div className='flex min-w-0 flex-wrap items-center gap-2'>
            <h1 className='truncate text-base font-semibold tracking-tight text-foreground sm:text-lg'>{name}</h1>
            <Badge variant={isActive ? 'success' : 'destructive'} appearance='light' size='sm' shape='circle' className='gap-1.5 font-medium'>
              <span className={cn('size-1.5 rounded-full', isActive ? 'bg-green-600 dark:bg-green-400' : 'bg-red-600 dark:bg-red-400')} />
              {isActive ? 'Active' : status}
            </Badge>

            {isRestricted && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant='warning' appearance='light' size='sm' shape='circle'>
                    <Lock className='size-3' />
                    Restricted
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>Station data access is restricted by provider.</TooltipContent>
              </Tooltip>
            )}

            {isQcFlagged && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant='warning' appearance='outline' size='sm' shape='circle' className='tabular-nums'>
                    <AlertTriangle className='size-3' />
                    QC {qcFlaggedCount > 0 ? `${qcFlaggedCount} flagged` : 'flagged'}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  {qcFlaggedCount > 0
                    ? `${qcFlaggedCount} observation${qcFlaggedCount === 1 ? '' : 's'} flagged (${qcFlaggedPct.toFixed(1)}%). Open History & QC for details.`
                    : 'One or more observations on this station carry a quality-control flag.'}
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Scannable metadata line */}
          <div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums'>
            {locationParts.length > 0 && (
              <span className='inline-flex items-center gap-1'>
                <MapPin className='size-3.5 shrink-0 opacity-70' />
                <span className='text-foreground/85'>{locationParts.join(', ')}</span>
              </span>
            )}

            {elevation && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className='inline-flex items-center gap-1'>
                    <Mountain className='size-3.5 shrink-0 opacity-70' />
                    <span className='font-medium text-foreground'>
                      <NumberFlow value={Math.round(elevation.value)} format={{ useGrouping: true }} />
                    </span>
                    <span>{elevation.unit}</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Station elevation{demElevation ? ` (DEM model: ${demElevation.formatted} ${demElevation.unit})` : ''}</TooltipContent>
              </Tooltip>
            )}

            {hasCoords && (
              <span className='inline-flex items-center gap-1'>
                <button
                  type='button'
                  onClick={handleCopyCoords}
                  className='inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-accent hover:text-foreground'
                  title='Copy coordinates'
                >
                  <span>
                    {latNum.toFixed(4)}, {lonNum.toFixed(4)}
                  </span>
                  {copiedCoords ? <Check className='size-3 text-green-600 dark:text-green-400' /> : <Copy className='size-3 opacity-60' />}
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${latNum},${lonNum}`}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='rounded p-0.5 transition-colors hover:bg-accent hover:text-foreground'
                  aria-label='Open coordinates in Google Maps'
                  title='Open in Google Maps'
                >
                  <ExternalLink className='size-3' />
                </a>
              </span>
            )}

            {formattedLatestOb && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className='inline-flex items-center gap-1'>
                    <Clock className='size-3.5 shrink-0 opacity-70' />
                    <span className='text-foreground/85'>
                      {formattedLatestOb} {tzLabel}
                    </span>
                    {relativeLatestOb && <span className='text-muted-foreground'>({relativeLatestOb})</span>}
                  </span>
                </TooltipTrigger>
                <TooltipContent>Latest observation timestamp ({timeMode === 'utc' ? 'UTC' : stationTimezone || 'Local'})</TooltipContent>
              </Tooltip>
            )}

            <span className='hidden text-border sm:inline'>|</span>
            <span className='hidden sm:inline'>
              <strong className='font-medium text-foreground'>{sensorCount}</strong> variables
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
