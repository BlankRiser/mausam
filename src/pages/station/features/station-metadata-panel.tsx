import { Link } from '@tanstack/react-router';
import { ExternalLink } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { useStationContext } from './station-context';
import { formatElevation, formatStationTime } from './station-utils';
import { Badge } from '@/components/ui/badge';

export const StationMetadataPanel = () => {
  const { stationId, metadataStation, latestData, stationTimezone, timeMode, unitSystem, customUnits } = useStationContext();
  const latestStation = latestData.STATION?.[0];

  const elevUnit = metadataStation?.UNITS?.elevation ?? latestStation?.UNITS?.elevation ?? 'm';
  const elev = useMemo(
    () => formatElevation(metadataStation?.ELEVATION ?? latestStation?.ELEVATION, elevUnit, unitSystem, customUnits),
    [customUnits, elevUnit, latestStation?.ELEVATION, metadataStation?.ELEVATION, unitSystem]
  );
  const elevDem = useMemo(
    () => formatElevation(metadataStation?.ELEV_DEM ?? latestStation?.ELEV_DEM, elevUnit, unitSystem, customUnits),
    [customUnits, elevUnit, latestStation?.ELEV_DEM, metadataStation?.ELEV_DEM, unitSystem]
  );

  const networkId = metadataStation?.MNET_ID ?? latestStation?.MNET_ID;
  const networkShort = metadataStation?.SHORTNAME ?? latestStation?.MNET_SHORTNAME ?? latestStation?.SHORTNAME;
  const networkLong = latestStation?.MNET_LONGNAME;

  const lat = metadataStation?.LATITUDE ?? latestStation?.LATITUDE;
  const lon = metadataStation?.LONGITUDE ?? latestStation?.LONGITUDE;
  const periodStart = metadataStation?.PERIOD_OF_RECORD?.start ?? latestStation?.PERIOD_OF_RECORD?.start;
  const periodEnd = metadataStation?.PERIOD_OF_RECORD?.end ?? latestStation?.PERIOD_OF_RECORD?.end;
  const providers = metadataStation?.PROVIDERS ?? latestStation?.PROVIDERS ?? [];

  const status = metadataStation?.STATUS ?? latestStation?.STATUS ?? 'UNKNOWN';
  const isRestricted = metadataStation?.RESTRICTED ?? latestStation?.RESTRICTED ?? false;

  const sensorVarCount = Object.keys(latestStation?.SENSOR_VARIABLES ?? metadataStation?.SENSOR_VARIABLES ?? {}).length;
  const totalSensorStreams = Object.values(latestStation?.SENSOR_VARIABLES ?? metadataStation?.SENSOR_VARIABLES ?? {}).reduce(
    (sum, group) => sum + (group && typeof group === 'object' ? Object.keys(group).length : 0),
    0
  );
  const historyCount = metadataStation?.STATION_HISTORY?.length ?? 0;

  return (
    <div className='h-full min-h-0 overflow-auto bg-card p-4'>
      <div className='space-y-5'>
        <MetadataSection title='Identity & Network'>
          <MetadataRow label='Station Name' value={metadataStation?.NAME ?? latestStation?.NAME ?? '—'} />
          <MetadataRow label='STID' value={<span className='font-mono'>{stationId}</span>} />
          <MetadataRow
            label='Internal ID'
            value={<span className='font-mono tabular-nums'>{metadataStation?.ID ?? latestStation?.ID ?? '—'}</span>}
          />
          <MetadataRow
            label='Status'
            value={
              <div className='flex items-center gap-1.5'>
                <Badge variant={status === 'ACTIVE' ? 'success' : 'destructive'} appearance='light' size='xs'>
                  {status}
                </Badge>
                {isRestricted && (
                  <Badge variant='warning' appearance='light' size='xs'>
                    Restricted
                  </Badge>
                )}
              </div>
            }
          />
          <MetadataRow
            label='Network'
            value={
              networkId && networkShort ? (
                <Link
                  to='/networks/$networkId'
                  params={{ networkId: String(networkId) }}
                  className='inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400'
                >
                  <span>{networkShort}</span>
                  {networkLong && <span className='font-normal text-muted-foreground'>({networkLong})</span>}
                </Link>
              ) : (
                '—'
              )
            }
          />
          <MetadataRow label='SGID' value={<span className='font-mono'>{metadataStation?.SGID ?? latestStation?.SGID ?? '—'}</span>} />
          {(metadataStation?.WIMS_ID ?? latestStation?.WIMS_ID) && (
            <MetadataRow label='WIMS ID' value={<span className='font-mono'>{metadataStation?.WIMS_ID ?? latestStation?.WIMS_ID}</span>} />
          )}
        </MetadataSection>

        <MetadataSection title='Location & Forecast Zones'>
          <MetadataRow
            label='Coordinates'
            value={
              lat && lon ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 font-mono text-blue-600 tabular-nums hover:underline dark:text-blue-400'
                >
                  <span>
                    {Number(lat).toFixed(5)}, {Number(lon).toFixed(5)}
                  </span>
                  <ExternalLink className='size-3' />
                </a>
              ) : (
                '—'
              )
            }
          />
          <MetadataRow
            label='Elevation'
            value={
              elev ? (
                <span className='tabular-nums'>
                  {elev.formatted} {elev.unit}
                  {elevDem && (
                    <span className='ml-1.5 text-muted-foreground'>
                      (DEM {elevDem.formatted} {elevDem.unit})
                    </span>
                  )}
                </span>
              ) : (
                '—'
              )
            }
          />
          <MetadataRow label='County' value={metadataStation?.COUNTY ?? latestStation?.COUNTY ?? '—'} />
          <MetadataRow
            label='State / Country'
            value={
              [metadataStation?.STATE ?? latestStation?.STATE, metadataStation?.COUNTRY ?? latestStation?.COUNTRY].filter(Boolean).join(', ') || '—'
            }
          />
          <MetadataRow label='Timezone' value={<span className='font-mono'>{stationTimezone || '—'}</span>} />
          <MetadataRow label='CWA' value={metadataStation?.CWA ?? latestStation?.CWA ?? '—'} />
          <MetadataRow label='NWS Zone' value={metadataStation?.NWSZONE ?? latestStation?.NWSZONE ?? '—'} />
          <MetadataRow label='NWS Fire Zone' value={metadataStation?.NWSFIREZONE ?? latestStation?.NWSFIREZONE ?? '—'} />
          <MetadataRow label='GACC' value={metadataStation?.GACC ?? latestStation?.GACC ?? '—'} />
        </MetadataSection>

        <MetadataSection title='Record & Inventory'>
          <MetadataRow
            label='Period Start'
            value={
              <span className='tabular-nums'>
                {periodStart ? formatStationTime(periodStart, { timezone: stationTimezone, timeMode, formatString: 'MMM d, yyyy HH:mm' }) : '—'}
              </span>
            }
          />
          <MetadataRow
            label='Period End'
            value={
              <span className='tabular-nums'>
                {periodEnd ? formatStationTime(periodEnd, { timezone: stationTimezone, timeMode, formatString: 'MMM d, yyyy HH:mm' }) : '—'}
              </span>
            }
          />
          <MetadataRow
            label='Sensors'
            value={
              <span className='tabular-nums'>
                {sensorVarCount} variables ({totalSensorStreams} streams)
              </span>
            }
          />
          <MetadataRow label='History Entries' value={<span className='tabular-nums'>{historyCount}</span>} />
        </MetadataSection>

        <MetadataSection title='Data Providers'>
          {providers.length > 0 ? (
            <div className='space-y-1.5 py-1'>
              {providers.map((provider, idx) => (
                <div key={`${provider.name}-${idx}`} className='flex items-center justify-between gap-2 text-xs'>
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
                    <span className='text-foreground'>{provider.name}</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className='py-1 text-xs text-muted-foreground'>No provider details available.</p>
          )}
        </MetadataSection>
      </div>
    </div>
  );
};

const MetadataSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className='space-y-1.5'>
    <h3 className='text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'>{title}</h3>
    <dl className='divide-y divide-border/60 rounded-lg border border-border bg-background/60 px-3'>{children}</dl>
  </section>
);

const MetadataRow = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className='flex items-baseline justify-between gap-4 py-2 text-xs'>
    <dt className='shrink-0 text-muted-foreground'>{label}</dt>
    <dd className='min-w-0 text-right font-medium text-foreground'>{value || '—'}</dd>
  </div>
);
