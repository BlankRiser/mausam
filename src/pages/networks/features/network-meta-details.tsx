import { useSuspenseQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { networkQueryOptions } from '@/api/query-factory';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatStationTime } from '@/pages/station/features/station-utils';
import { networkRoute } from '@/router/routes';
import { usePreferencesStore } from '@/store/preferences.store';

import type { ReactNode } from 'react';

export const NetworkMetaDetails = () => {
  const { networkId } = networkRoute.useParams();
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const { data } = useSuspenseQuery(
    networkQueryOptions({
      networkId,
    })
  );

  const network = data.MNET?.[0];
  if (!network) {
    return (
      <div className='flex h-full items-center justify-center bg-card p-6 text-xs text-muted-foreground'>
        No metadata found for network {networkId}.
      </div>
    );
  }

  const total = network.TOTAL_STATIONS ?? 0;
  const reporting = network.REPORTING_STATIONS ?? 0;
  const active = network.ACTIVE_STATIONS ?? 0;
  const reportingPct = typeof network.PERCENT_REPORTING === 'number' ? network.PERCENT_REPORTING : total > 0 ? (reporting / total) * 100 : 0;
  const activePct = typeof network.PERCENT_ACTIVE === 'number' ? network.PERCENT_ACTIVE : total > 0 ? (active / total) * 100 : 0;

  const barColor =
    reportingPct >= 75 ? 'bg-emerald-500' : reportingPct >= 40 ? 'bg-amber-500' : reportingPct > 0 ? 'bg-red-500/80' : 'bg-muted-foreground/30';

  return (
    <div className='h-full min-h-0 overflow-auto bg-card p-4'>
      <div className='space-y-5'>
        {/* Reporting health bar */}
        <section className='space-y-2 rounded-lg border border-border bg-background/60 p-3'>
          <div className='flex items-baseline justify-between gap-2 text-xs tabular-nums'>
            <span className='font-medium text-foreground'>Reporting Health</span>
            <span className='font-semibold text-foreground'>{reportingPct.toFixed(1)}%</span>
          </div>
          <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
            <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${Math.max(0, Math.min(100, reportingPct))}%` }} />
          </div>
          <div className='flex items-center justify-between text-[11px] text-muted-foreground tabular-nums'>
            <span>{reporting.toLocaleString()} reporting</span>
            <span>{total.toLocaleString()} total</span>
          </div>
        </section>

        <Section title='Identity'>
          <Row label='Network ID' value={<span className='font-mono tabular-nums'>{network.ID}</span>} />
          <Row label='Short Name' value={network.SHORTNAME || '—'} />
          <Row label='Full Name' value={network.LONGNAME || '—'} />
          <Row
            label='Category'
            value={
              network.CATEGORY ? (
                <Badge variant='secondary' appearance='light' size='xs'>
                  {network.CATEGORY}
                </Badge>
              ) : (
                '—'
              )
            }
          />
          <Row
            label='Website'
            value={
              network.URL ? (
                <a
                  href={network.URL}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400'
                >
                  <span className='max-w-[180px] truncate'>{network.URL.replace(/^https?:\/\//, '')}</span>
                  <ExternalLink className='size-3 shrink-0' />
                </a>
              ) : (
                '—'
              )
            }
          />
        </Section>

        <Section title='Station Coverage'>
          <Row label='Total Stations' value={<span className='tabular-nums'>{total.toLocaleString()}</span>} />
          <Row
            label='Active Stations'
            value={
              <span className='tabular-nums'>
                {active.toLocaleString()} <span className='text-muted-foreground'>({activePct.toFixed(1)}%)</span>
              </span>
            }
          />
          <Row
            label='Reporting Stations'
            value={
              <span className='tabular-nums'>
                {reporting.toLocaleString()} <span className='text-muted-foreground'>({reportingPct.toFixed(1)}%)</span>
              </span>
            }
          />
          <Row label='Restricted (Total)' value={<span className='tabular-nums'>{(network.TOTAL_RESTRICTED ?? 0).toLocaleString()}</span>} />
          {typeof network.ACTIVE_RESTRICTED === 'number' && (
            <Row label='Restricted (Active)' value={<span className='tabular-nums'>{network.ACTIVE_RESTRICTED.toLocaleString()}</span>} />
          )}
          {typeof network.PERIOD_CHECKED === 'number' && (
            <Row label='Period Checked' value={<span className='tabular-nums'>{network.PERIOD_CHECKED} min</span>} />
          )}
        </Section>

        <Section title='Record & Activity'>
          <Row
            label='Last Observation'
            value={
              <span className='tabular-nums'>
                {network.LAST_OBSERVATION
                  ? formatStationTime(network.LAST_OBSERVATION, {
                      timeMode,
                      formatString: 'MMM d, yyyy HH:mm',
                    })
                  : '—'}
              </span>
            }
          />
          <Row
            label='Record Start'
            value={
              <span className='tabular-nums'>
                {network.PERIOD_OF_RECORD?.start
                  ? formatStationTime(network.PERIOD_OF_RECORD.start, {
                      timeMode,
                      formatString: 'MMM d, yyyy',
                    })
                  : '—'}
              </span>
            }
          />
          <Row
            label='Record End'
            value={
              <span className='tabular-nums'>
                {network.PERIOD_OF_RECORD?.end
                  ? formatStationTime(network.PERIOD_OF_RECORD.end, {
                      timeMode,
                      formatString: 'MMM d, yyyy',
                    })
                  : '—'}
              </span>
            }
          />
        </Section>
      </div>
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className='space-y-1.5'>
    <h3 className='text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'>{title}</h3>
    <dl className='divide-y divide-border/60 rounded-lg border border-border bg-background/60 px-3'>{children}</dl>
  </section>
);

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className='flex items-baseline justify-between gap-4 py-2 text-xs'>
    <dt className='shrink-0 text-muted-foreground'>{label}</dt>
    <dd className='min-w-0 text-right font-medium text-foreground'>{value}</dd>
  </div>
);
