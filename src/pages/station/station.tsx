import { Panel, Split, View, ViewType, Workspace, WorkspaceProvider, useOptionalWorkspace } from '@danfessler/trellis-react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMediaQuery } from '@uidotdev/usehooks';
import { Activity, Clock, History, Info, LayoutGrid, LineChart as LineChartIcon, Map as MapIcon, Table2 } from 'lucide-react';
import { type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StationAllVariables } from './features/station-all-variables';
import { StationProvider, useStationContext } from './features/station-context';
import { StationHeader } from './features/station-header';
import { StationHistoryQcPanel } from './features/station-history-qc-panel';
import { StationLatencyPanel } from './features/station-latency-panel';
import { StationMap } from './features/station-map';
import { StationMetadataPanel } from './features/station-metadata-panel';
import { StationObservationsTable } from './features/station-observations-table';
import { getSensorKeysForVariable } from './features/station-utils';
import { StationVariableInspector } from './features/station-variable-inspector';
import { stationLatestQueryOptions, stationMetadataQueryOptions } from '@/api/query-factory';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getMausamTrellisTokens, useActiveThemeDefinition } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';
import { stationRoute } from '@/router/routes';
import { buildSynopticUnitsParam, usePreferencesStore } from '@/store/preferences.store';

type MobileTab = 'sensors' | 'inspector' | 'all' | 'latency' | 'metadata' | 'history' | 'map';

export const StationDetailsPage = () => {
  return (
    <Suspense fallback={<StationPageFallback />}>
      <StationDetailsContent />
    </Suspense>
  );
};

const StationDetailsContent = () => {
  const { stationId } = stationRoute.useParams();
  const { variable: urlVariable } = stationRoute.useSearch();
  const navigate = useNavigate({ from: '/station/$stationId' });
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const setUnitSystem = usePreferencesStore((s) => s.setUnitSystem);
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const setTimeMode = usePreferencesStore((s) => s.setTimeMode);
  const unitsParam = useMemo(() => buildSynopticUnitsParam(unitSystem, customUnits), [customUnits, unitSystem]);

  const metadataQuery = useSuspenseQuery(stationMetadataQueryOptions({ stid: stationId }));
  const latestQuery = useSuspenseQuery(stationLatestQueryOptions({ stid: stationId, units: unitsParam }));

  const metadata = metadataQuery.data;
  const latestData = latestQuery.data;
  const metadataStation = metadata.STATION?.[0];
  const latestStation = latestData.STATION?.[0];

  const [selectedSensor, setSelectedSensor] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('sensors');
  const focusInspectorRef = useRef<() => void>(() => {});

  const availableVariables = useMemo(() => {
    return Object.keys(latestStation?.SENSOR_VARIABLES ?? {});
  }, [latestStation?.SENSOR_VARIABLES]);

  const preferredDefaultVariable = useMemo(() => {
    if (availableVariables.includes('air_temp')) return 'air_temp';
    if (availableVariables.includes('wind_speed')) return 'wind_speed';
    return availableVariables[0] ?? '';
  }, [availableVariables]);

  // Only initialize URL variable if absent or invalid for this station (never clobber user choice)
  useEffect(() => {
    if (availableVariables.length === 0) return;
    if (!urlVariable || !availableVariables.includes(urlVariable)) {
      void navigate({
        to: '/station/$stationId',
        params: { stationId },
        search: { variable: preferredDefaultVariable },
        replace: true,
      });
    }
  }, [availableVariables, navigate, preferredDefaultVariable, stationId, urlVariable]);

  // Reset selected sensor when station changes
  useEffect(() => {
    setSelectedSensor(null);
  }, [stationId]);

  const selectedVariable = urlVariable && availableVariables.includes(urlVariable) ? urlVariable : preferredDefaultVariable;

  // Keep selectedSensor aligned with selectedVariable
  const resolvedSensor = useMemo(() => {
    const keys = getSensorKeysForVariable(latestData, selectedVariable);
    if (selectedSensor && keys.includes(selectedSensor)) return selectedSensor;
    return keys[0] ?? null;
  }, [latestData, selectedSensor, selectedVariable]);

  const focusInspector = useCallback(() => {
    if (isDesktop) {
      focusInspectorRef.current();
    } else {
      setMobileTab('inspector');
    }
  }, [isDesktop]);

  const selectVariable = useCallback(
    (variable: string, sensorKey?: string | null) => {
      setSelectedSensor(sensorKey ?? null);
      void navigate({
        to: '/station/$stationId',
        params: { stationId },
        search: { variable },
        replace: true,
      });
      if (isDesktop) {
        focusInspectorRef.current();
      } else {
        setMobileTab('inspector');
      }
    },
    [isDesktop, navigate, stationId]
  );

  const isRefreshing = metadataQuery.isFetching || latestQuery.isFetching;
  const refresh = useCallback(() => {
    void metadataQuery.refetch();
    void latestQuery.refetch();
  }, [latestQuery, metadataQuery]);

  const stationTimezone = metadataStation?.TIMEZONE ?? latestStation?.TIMEZONE ?? 'UTC';

  const contextValue = useMemo(
    () => ({
      stationId,
      metadata,
      metadataStation,
      latestData,
      stationTimezone,
      unitSystem,
      customUnits,
      unitsParam,
      setUnitSystem,
      timeMode,
      setTimeMode,
      selectedVariable,
      selectedSensor: resolvedSensor,
      selectVariable,
      focusInspector,
      isRefreshing,
      refresh,
    }),
    [
      customUnits,
      focusInspector,
      isRefreshing,
      latestData,
      metadata,
      metadataStation,
      refresh,
      resolvedSensor,
      selectVariable,
      selectedVariable,
      setTimeMode,
      setUnitSystem,
      stationId,
      stationTimezone,
      timeMode,
      unitSystem,
      unitsParam,
    ]
  );

  if (!metadataStation && !latestStation) {
    return (
      <div className='flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center'>
        <Activity className='size-8 text-muted-foreground/60' />
        <h1 className='text-base font-semibold text-foreground'>Station &ldquo;{stationId}&rdquo; not found</h1>
        <p className='max-w-md text-xs text-muted-foreground'>
          No metadata or recent observations were returned for this station ID. Check the ID or pick a station from the map.
        </p>
        <div className='flex items-center gap-2'>
          <Button asChild variant='outline' size='sm'>
            <Link to='/station'>Try another ID</Link>
          </Button>
          <Button asChild size='sm'>
            <Link to='/'>Back to map</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <StationProvider value={contextValue}>
      {isDesktop ? (
        <div className='flex h-[calc(100dvh-var(--nav-height))] flex-col overflow-hidden bg-background'>
          <StationHeader />
          <div className='min-h-0 flex-1'>
            <DesktopTrellisWorkspace
              onRegisterFocusInspector={(fn) => {
                focusInspectorRef.current = fn;
              }}
            />
          </div>
        </div>
      ) : (
        <div className='flex min-h-[calc(100dvh-var(--nav-height))] flex-col bg-background'>
          <StationHeader />
          <MobileStationLayout activeTab={mobileTab} onTabChange={setMobileTab} />
        </div>
      )}
    </StationProvider>
  );
};

const DesktopTrellisWorkspace = ({ onRegisterFocusInspector }: { onRegisterFocusInspector: (fn: () => void) => void }) => {
  const { preset, resolvedMode: resolvedTheme } = useActiveThemeDefinition();

  const workspaceTokens = useMemo(() => getMausamTrellisTokens(resolvedTheme, preset), [preset, resolvedTheme]);

  return (
    <WorkspaceProvider>
      <WorkspaceFocusBridge onRegister={onRegisterFocusInspector} />
      <Workspace
        theme={resolvedTheme}
        tokens={workspaceTokens}
        motion='system'
        storageKey='mausam-station-workspace'
        version={2}
        tabs={{ inset: 4 }}
        label='Station details workspace'
      >
        <ViewType id='sensors' title='Sensors' icon={<Table2 className='size-3.5' />} closable={false}>
          <StationObservationsTable />
        </ViewType>

        <ViewType id='inspector' title='Inspector' icon={<LineChartIcon className='size-3.5' />} closable={false}>
          <StationVariableInspector />
        </ViewType>

        <ViewType id='all-variables' title='All Variables' icon={<LayoutGrid className='size-3.5' />} closable={false}>
          <StationAllVariables />
        </ViewType>

        <ViewType id='latency' title='Latency' icon={<Clock className='size-3.5' />} closable={false}>
          <StationLatencyPanel />
        </ViewType>

        <ViewType id='metadata' title='Metadata' icon={<Info className='size-3.5' />} closable={false}>
          <StationMetadataPanel />
        </ViewType>

        <ViewType id='history-qc' title='History & QC' icon={<History className='size-3.5' />} closable={false}>
          <StationHistoryQcPanel />
        </ViewType>

        <ViewType id='station-map' title='Map' icon={<MapIcon className='size-3.5' />} closable={false}>
          <StationMapView />
        </ViewType>

        <Split axis='x' weights={[43, 57]}>
          <Panel id='left-pane' selected={0}>
            <View type='sensors' />
            <View type='metadata' />
            <View type='history-qc' />
          </Panel>
          <Panel id='right-pane' selected={0}>
            <View type='inspector' />
            <View type='all-variables' />
            <View type='latency' />
            <View type='station-map' />
          </Panel>
        </Split>
      </Workspace>
    </WorkspaceProvider>
  );
};

const WorkspaceFocusBridge = ({ onRegister }: { onRegister: (fn: () => void) => void }) => {
  const workspace = useOptionalWorkspace();

  useEffect(() => {
    onRegister(() => {
      workspace?.open('inspector', { reuse: 'type' });
    });
  }, [onRegister, workspace]);

  return null;
};

const StationMapView = () => {
  const { metadata } = useStationContext();
  return <StationMap data={metadata} />;
};

const MOBILE_TABS: Array<{ id: MobileTab; label: string; icon: ReactNode }> = [
  { id: 'sensors', label: 'Sensors', icon: <Table2 className='size-3.5' /> },
  { id: 'inspector', label: 'Charts', icon: <LineChartIcon className='size-3.5' /> },
  { id: 'all', label: 'All', icon: <LayoutGrid className='size-3.5' /> },
  { id: 'latency', label: 'Latency', icon: <Clock className='size-3.5' /> },
  { id: 'metadata', label: 'Info', icon: <Info className='size-3.5' /> },
  { id: 'history', label: 'History', icon: <History className='size-3.5' /> },
  { id: 'map', label: 'Map', icon: <MapIcon className='size-3.5' /> },
];

const MobileStationLayout = ({ activeTab, onTabChange }: { activeTab: MobileTab; onTabChange: (tab: MobileTab) => void }) => {
  const { metadata } = useStationContext();

  return (
    <div className='flex flex-1 flex-col'>
      <div className='sticky top-0 z-20 flex items-center gap-1 overflow-x-auto border-b border-border bg-card/95 px-2 py-1.5 backdrop-blur-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
        {MOBILE_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type='button'
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                isActive ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className='flex-1'>
        {activeTab === 'sensors' && <StationObservationsTable />}
        {activeTab === 'inspector' && <StationVariableInspector />}
        {activeTab === 'all' && <StationAllVariables />}
        {activeTab === 'latency' && <StationLatencyPanel />}
        {activeTab === 'metadata' && <StationMetadataPanel />}
        {activeTab === 'history' && <StationHistoryQcPanel />}
        {activeTab === 'map' && (
          <div className='h-[70dvh] w-full'>
            <StationMap data={metadata} />
          </div>
        )}
      </div>
    </div>
  );
};

const StationPageFallback = () => (
  <div className='flex h-[calc(100dvh-var(--nav-height))] flex-col gap-2 bg-background p-3'>
    <div className='space-y-2 rounded-lg border border-border bg-card p-3'>
      <div className='flex items-center justify-between'>
        <Skeleton className='h-5 w-40' />
        <Skeleton className='h-7 w-44' />
      </div>
      <div className='flex items-center gap-3'>
        <Skeleton className='h-6 w-64' />
        <Skeleton className='h-4 w-48' />
      </div>
    </div>
    <div className='grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-12'>
      <Skeleton className='h-full w-full rounded-lg lg:col-span-5' />
      <Skeleton className='hidden h-full w-full rounded-lg lg:col-span-7 lg:block' />
    </div>
  </div>
);
