import { AlertTriangle, ArrowRight, CheckCircle2, History, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useStationContext } from './station-context';
import { formatStationTime, getTimezoneLabel } from './station-utils';
import { Badge } from '@/components/ui/badge';

export const StationHistoryQcPanel = () => {
  const { metadataStation, latestData, stationTimezone, timeMode } = useStationContext();
  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const historyEntries = useMemo(() => {
    const raw = metadataStation?.STATION_HISTORY ?? [];
    return [...raw].sort((a, b) => new Date(b.DATE_TIME).getTime() - new Date(a.DATE_TIME).getTime());
  }, [metadataStation?.STATION_HISTORY]);

  const qcSummary = latestData.QC_SUMMARY;
  const checksApplied = qcSummary?.QC_CHECKS_APPLIED ?? [];
  const totalFlagged = qcSummary?.TOTAL_OBSERVATIONS_FLAGGED ?? 0;
  const flaggedPct = qcSummary?.PERCENT_OF_TOTAL_OBSERVATIONS_FLAGGED ?? 0;

  return (
    <div className='h-full min-h-0 overflow-auto bg-card p-4'>
      <div className='space-y-6'>
        {/* Quality Control Summary */}
        <section className='space-y-2.5'>
          <div className='flex items-center gap-1.5'>
            <ShieldCheck className='size-3.5 text-muted-foreground' />
            <h3 className='text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'>Quality Control Summary</h3>
          </div>

          <div className='grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-background/60 p-3 tabular-nums'>
            <div>
              <p className='text-[11px] text-muted-foreground'>Flagged Observations</p>
              <div className='mt-0.5 flex items-center gap-1.5'>
                {totalFlagged > 0 ? (
                  <AlertTriangle className='size-3.5 text-amber-500' />
                ) : (
                  <CheckCircle2 className='size-3.5 text-green-600 dark:text-green-400' />
                )}
                <span className='text-sm font-semibold text-foreground'>{totalFlagged}</span>
                <span className='text-xs text-muted-foreground'>({flaggedPct.toFixed(1)}%)</span>
              </div>
            </div>
            <div>
              <p className='text-[11px] text-muted-foreground'>Checks Applied</p>
              <p className='mt-0.5 text-sm font-semibold text-foreground'>{checksApplied.length}</p>
            </div>
          </div>

          {checksApplied.length > 0 ? (
            <div className='space-y-1.5'>
              {checksApplied.map((code) => {
                const name = qcSummary?.QC_NAMES?.[code] ?? qcSummary?.QC_SHORTNAMES?.[code] ?? code;
                const source = qcSummary?.QC_SOURCENAMES?.[code];
                return (
                  <div
                    key={code}
                    className='flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background/40 px-2.5 py-1.5 text-xs'
                  >
                    <div className='min-w-0'>
                      <p className='truncate font-medium text-foreground'>{name}</p>
                      {source && <p className='truncate text-[11px] text-muted-foreground'>Source: {source}</p>}
                    </div>
                    <Badge variant='secondary' appearance='light' size='xs' className='shrink-0 font-mono'>
                      {code}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className='text-xs text-muted-foreground'>No QC check codes reported for the latest response.</p>
          )}
        </section>

        {/* Station History Timeline */}
        <section className='space-y-2.5 border-t border-border/70 pt-4'>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-1.5'>
              <History className='size-3.5 text-muted-foreground' />
              <h3 className='text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'>Station History</h3>
            </div>
            <span className='text-[11px] text-muted-foreground tabular-nums'>
              {historyEntries.length} event{historyEntries.length === 1 ? '' : 's'}
            </span>
          </div>

          {historyEntries.length === 0 ? (
            <div className='rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground'>
              No metadata or configuration change history recorded for this station.
            </div>
          ) : (
            <div className='divide-y divide-border/60 rounded-lg border border-border bg-background/60'>
              {historyEntries.map((entry, idx) => {
                const changeEntries = Object.entries(entry.CHANGES ?? {});
                return (
                  <div key={`${entry.API_TIME}-${idx}`} className='space-y-1.5 px-3 py-2.5 text-xs'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <span className='font-medium text-foreground tabular-nums'>
                        {formatStationTime(entry.DATE_TIME, {
                          timezone: stationTimezone,
                          timeMode,
                          formatString: 'MMM d, yyyy HH:mm',
                        })}{' '}
                        <span className='font-normal text-muted-foreground'>{tzLabel}</span>
                      </span>
                      {entry.DATA_AFFECTED && (
                        <Badge variant='warning' appearance='light' size='xs'>
                          Data affected
                        </Badge>
                      )}
                    </div>

                    {changeEntries.length > 0 && (
                      <div className='space-y-1'>
                        {changeEntries.map(([field, diff]) => {
                          if (!diff || typeof diff !== 'object') return null;
                          const fromVal = 'from' in diff ? String(diff.from ?? '—') : '—';
                          const toVal = 'to' in diff ? String(diff.to ?? '—') : '—';
                          return (
                            <div key={field} className='flex flex-wrap items-center gap-1.5 rounded bg-muted/50 px-2 py-1 text-[11px] tabular-nums'>
                              <span className='font-mono font-medium text-muted-foreground'>{field}</span>
                              <span className='text-muted-foreground line-through decoration-muted-foreground/50'>{fromVal || 'empty'}</span>
                              <ArrowRight className='size-3 text-muted-foreground' />
                              <span className='font-medium text-foreground'>{toVal || 'empty'}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
