import { Panel, Split, View, ViewType, Workspace } from '@danfessler/trellis-react';
import NumberFlow from '@number-flow/react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMediaQuery } from '@uidotdev/usehooks';
import { ArrowLeft, ExternalLink, Globe as GlobeIcon, Info, Table2 } from 'lucide-react';
import { type ReactNode, Suspense, useEffect, useMemo, useState } from 'react';
import { networkQueryOptions } from '@/api/query-factory';
import { RecentIdCombobox } from '@/components/common/recent-id-combobox';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getMausamTrellisTokens, useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';
import { NetworkMetaDetails } from '@/pages/networks/features/network-meta-details';
import { NetworkStationsGlobe } from '@/pages/networks/features/network-stations-globe';
import { NetworkStationsTable } from '@/pages/networks/features/network-stations-table';
import { networkRoute } from '@/router/routes';
import { usePreferencesStore } from '@/store/preferences.store';
import { useRecentHistoryStore } from '@/store/recent-history.store';

type MobileTab = 'stations' | 'globe' | 'overview';

export const NetworkDetailsPage = () => {
  return (
    <Suspense fallback={<NetworkDetailsFallback />}>
      <NetworkDetailsContent />
    </Suspense>
  );
};

const NetworkDetailsContent = () => {
  const { networkId } = networkRoute.useParams();
  const navigate = useNavigate({ from: '/networks/$networkId' });
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { preset, resolvedMode: resolvedTheme } = useActiveThemeDefinition();
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const setUnitSystem = usePreferencesStore((s) => s.setUnitSystem);
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const setTimeMode = usePreferencesStore((s) => s.setTimeMode);
  const recentNetworks = useRecentHistoryStore((s) => s.networks);
  const recordNetworkVisit = useRecentHistoryStore((s) => s.recordNetworkVisit);

  const [mobileTab, setMobileTab] = useState<MobileTab>('stations');

  const { data } = useSuspenseQuery(networkQueryOptions({ networkId }));
  const network = data.MNET?.[0];
  const workspaceTokens = useMemo(() => getMausamTrellisTokens(resolvedTheme, preset), [preset, resolvedTheme]);

  useEffect(() => {
    const label = network?.SHORTNAME ?? network?.LONGNAME;
    recordNetworkVisit(networkId, label);
  }, [network?.LONGNAME, network?.SHORTNAME, networkId, recordNetworkVisit]);

  const total = network?.TOTAL_STATIONS ?? 0;
  const reporting = network?.REPORTING_STATIONS ?? 0;
  const active = network?.ACTIVE_STATIONS ?? 0;
  const restricted = network?.TOTAL_RESTRICTED ?? 0;
  const reportingPct = typeof network?.PERCENT_REPORTING === 'number' ? network.PERCENT_REPORTING : total > 0 ? (reporting / total) * 100 : 0;

  return (
    <div
      className={cn(
        'flex flex-col bg-background',
        isDesktop ? 'h-[calc(100dvh-var(--nav-height))] overflow-hidden' : 'min-h-[calc(100dvh-var(--nav-height))]'
      )}
    >
      {/* Header */}
      <header className='shrink-0 border-b border-border bg-card px-3 py-2.5 sm:px-4'>
        <div className='flex flex-col gap-2'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground'>
              <Link
                to='/networks'
                className='inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground'
              >
                <ArrowLeft className='size-3.5' />
                <span>Networks</span>
              </Link>
              <span aria-hidden='true' className='text-border'>
                /
              </span>
              <RecentIdCombobox
                currentId={networkId}
                displayText={network?.SHORTNAME ?? networkId}
                items={recentNetworks}
                onSelect={(nextId) => {
                  void navigate({
                    to: '/networks/$networkId',
                    params: { networkId: nextId },
                  });
                }}
                placeholder='Network ID...'
                heading='Recent networks'
                emptyText='Type a network ID and press Enter.'
                browseAllTo='/networks'
                browseAllLabel='Browse all networks'
                ariaLabel='Switch network ID'
              />
            </div>

            <div className='flex items-center gap-1.5'>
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
            </div>
          </div>

          <div className='flex flex-col justify-between gap-2 md:flex-row md:items-center'>
            <div className='flex min-w-0 flex-wrap items-center gap-2'>
              <h1 className='truncate text-base font-semibold tracking-tight text-foreground sm:text-lg'>
                {network?.LONGNAME ?? network?.SHORTNAME ?? `Network ${networkId}`}
              </h1>
              <Badge variant='secondary' appearance='light' size='sm' className='font-mono'>
                ID {network?.ID ?? networkId}
              </Badge>
              {network?.CATEGORY && (
                <Badge variant='info' appearance='light' size='sm' shape='circle'>
                  {network.CATEGORY}
                </Badge>
              )}
              {network?.URL && (
                <a
                  href={network.URL}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400'
                >
                  <span>Website</span>
                  <ExternalLink className='size-3' />
                </a>
              )}
            </div>

            <div className='flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs tabular-nums'>
              <HeaderStat
                label='Reporting'
                value={reporting}
                suffix={`${reportingPct.toFixed(0)}%`}
                accent='text-emerald-600 dark:text-emerald-400'
              />
              <HeaderStat label='Active' value={active} />
              <HeaderStat label='Total' value={total} />
              {restricted > 0 && <HeaderStat label='Restricted' value={restricted} accent='text-amber-600 dark:text-amber-400' />}
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      {isDesktop ? (
        <div className='min-h-0 flex-1'>
          <Workspace
            theme={resolvedTheme}
            tokens={workspaceTokens}
            motion='system'
            storageKey='mausam-network-workspace'
            version={1}
            tabs={{ inset: 4 }}
            label='Network details workspace'
          >
            <ViewType id='stations' title='Stations' icon={<Table2 className='size-3.5' />} closable={false}>
              <Suspense fallback={<Skeleton className='h-full w-full' />}>
                <NetworkStationsTable />
              </Suspense>
            </ViewType>
            <ViewType id='globe' title='Globe' icon={<GlobeIcon className='size-3.5' />} closable={false}>
              <Suspense fallback={<Skeleton className='h-full w-full' />}>
                <NetworkStationsGlobe />
              </Suspense>
            </ViewType>
            <ViewType id='overview' title='Overview' icon={<Info className='size-3.5' />} closable={false}>
              <NetworkMetaDetails />
            </ViewType>

            <Split axis='x' weights={[65, 35]}>
              <Panel id='net-left' selected={0}>
                <View type='stations' />
              </Panel>
              <Panel id='net-right' selected={0}>
                <View type='globe' />
                <View type='overview' />
              </Panel>
            </Split>
          </Workspace>
        </div>
      ) : (
        <div className='flex flex-1 flex-col'>
          <div className='sticky top-0 z-20 flex items-center gap-1 border-b border-border bg-card/95 px-2 py-1.5 backdrop-blur-xs'>
            <MobileTabButton
              active={mobileTab === 'stations'}
              onClick={() => setMobileTab('stations')}
              icon={<Table2 className='size-3.5' />}
              label='Stations'
            />
            <MobileTabButton
              active={mobileTab === 'globe'}
              onClick={() => setMobileTab('globe')}
              icon={<GlobeIcon className='size-3.5' />}
              label='Globe'
            />
            <MobileTabButton
              active={mobileTab === 'overview'}
              onClick={() => setMobileTab('overview')}
              icon={<Info className='size-3.5' />}
              label='Overview'
            />
          </div>

          <div className='flex-1'>
            <Suspense fallback={<Skeleton className='h-96 w-full' />}>
              {mobileTab === 'stations' && <NetworkStationsTable />}
              {mobileTab === 'globe' && <NetworkStationsGlobe />}
              {mobileTab === 'overview' && <NetworkMetaDetails />}
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
};

const HeaderStat = ({ label, value, suffix, accent }: { label: string; value: number; suffix?: string; accent?: string }) => (
  <div className='flex items-baseline gap-1.5'>
    <span className='text-muted-foreground'>{label}</span>
    <span className={cn('text-sm font-semibold text-foreground', accent)}>
      <NumberFlow value={value} format={{ useGrouping: true }} />
    </span>
    {suffix && <span className='text-[11px] text-muted-foreground'>({suffix})</span>}
  </div>
);

const MobileTabButton = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) => (
  <button
    type='button'
    onClick={onClick}
    className={cn(
      'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
      active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
    )}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const NetworkDetailsFallback = () => (
  <div className='flex h-[calc(100dvh-var(--nav-height))] flex-col gap-2 bg-background p-3'>
    <Skeleton className='h-20 w-full rounded-lg' />
    <div className='grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-12'>
      <Skeleton className='h-full w-full rounded-lg lg:col-span-8' />
      <Skeleton className='hidden h-full w-full rounded-lg lg:col-span-4 lg:block' />
    </div>
  </div>
);
