import { Panel, Split, Stage, View, ViewType, Workspace, WorkspaceProvider, useOptionalWorkspace } from '@danfessler/trellis-react';
import { useMediaQuery } from '@uidotdev/usehooks';
import { List, MapPin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { HomeStationsList } from './features/home-stations-list';
import { MapContainer } from './features/MapContainer';
import { StationSummary } from './features/station-summary';
import { useStationMetadata } from '@/api/use-station-data';
import { getMausamTrellisTokens, useActiveThemeDefinition } from '@/lib/trellis-theme';
import { useCurrentState } from '@/store/station.store';

const StationSummaryController = ({ onRegisterFocusSummary }: { onRegisterFocusSummary: (fn: () => void) => void }) => {
  const currentStation = useCurrentState((state) => state.currentStation);
  const workspace = useOptionalWorkspace();

  useEffect(() => {
    onRegisterFocusSummary(() => {
      workspace?.open('station-summary', {
        placement: 'side',
        reuse: 'type',
      });
    });
  }, [onRegisterFocusSummary, workspace]);

  useEffect(() => {
    if (currentStation && workspace) {
      workspace.open('station-summary', {
        placement: 'side',
        reuse: 'type',
      });
    }
  }, [currentStation, workspace]);

  return null;
};

export const Home = () => {
  const { preset, resolvedMode: resolvedTheme } = useActiveThemeDefinition();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { data, refetch, isFetching } = useStationMetadata();
  const focusSummaryRef = useRef<() => void>(() => {});

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  const workspaceTokens = useMemo(() => getMausamTrellisTokens(resolvedTheme, preset), [preset, resolvedTheme]);
  const stations = data?.STATION ?? [];
  const units = data?.UNITS ?? {};

  return (
    <section className='flex h-[calc(100dvh-var(--nav-height))] flex-col overflow-hidden bg-background'>
      <Banner />
      <div className='relative min-h-0 flex-1'>
        {isDesktop ? (
          <WorkspaceProvider>
            <Workspace
              theme={resolvedTheme}
              tokens={workspaceTokens}
              motion='system'
              storageKey='mausam-home-workspace'
              version={3}
              tabs={{ inset: 4 }}
              label='Live weather map workspace'
            >
              <ViewType id='map' closable={false} tabbar='never'>
                <MapContainer data={data} isFetching={isFetching} refetch={handleRefetch} />
              </ViewType>
              <ViewType id='stations-list' title='Stations' icon={<List className='size-3.5' />} closable={false} singleton={true}>
                <HomeStationsList stations={stations} units={units} onSelectStation={() => focusSummaryRef.current()} />
              </ViewType>
              <ViewType id='station-summary' title='Summary' icon={<MapPin className='size-3.5' />} closable={false} singleton={true}>
                <StationSummary units={units} />
              </ViewType>

              <Split axis='x' weights={[70, 30]}>
                <Stage>
                  <View type='map' />
                </Stage>
                <Panel id='home-side-pane' selected={0}>
                  <View type='stations-list' />
                  <View type='station-summary' />
                </Panel>
              </Split>
            </Workspace>
            <StationSummaryController
              onRegisterFocusSummary={(fn) => {
                focusSummaryRef.current = fn;
              }}
            />
          </WorkspaceProvider>
        ) : (
          <div className='relative h-full w-full'>
            <MapContainer data={data} isFetching={isFetching} refetch={handleRefetch} />
            <StationSummary units={units} />
          </div>
        )}
      </div>
    </section>
  );
};

const Banner = () => {
  return (
    <div className='flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-b border-border bg-card px-3 py-1.5 text-xs text-muted-foreground'>
      <a
        className='transition-colors hover:text-foreground hover:underline'
        href='https://docs.synopticdata.com/services/weather-data-api'
        target='_blank'
        rel='noopener noreferrer'
      >
        Powered by Synoptic Weather API
      </a>
      <span aria-hidden='true' className='text-border'>
        ·
      </span>
      <a
        href='https://viewer.synopticdata.com/'
        target='_blank'
        rel='noopener noreferrer'
        className='text-blue-600 transition-colors hover:underline dark:text-blue-400'
      >
        Open Synoptic Viewer
      </a>
    </div>
  );
};
