import NumberFlow from '@number-flow/react';
import { useMediaQuery } from '@uidotdev/usehooks';
import { NavigationControl } from '@vis.gl/react-maplibre';
import { RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { MapColorLegend } from './map-color-legend';
import { StationMarker } from './station-marker';
import { VariableSelector } from './variable-selector';
import { GlobalErrorBoundary } from '@/components/common/GlobalErrorBoundary';
import { MapWrapper } from '@/components/common/map-wrapper';
import { getVariableIcon } from '@/data/variables';
import { getSensorVariableDetails } from '@/lib/layer-utils';
import { cn } from '@/lib/utils';
import { getColorScaleForVariable } from '@/lib/weather-color-scales';
import { getDisplayUnitMeta, isNumericValue } from '@/pages/station/features/station-utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { useCurrentState } from '@/store/station.store';

import type { LatestStationResponse, Station } from '@/types/station';

export const MapContainer = ({
  data,
  isFetching,
  refetch,
}: {
  data: LatestStationResponse | undefined;
  isFetching: boolean;
  refetch: () => void;
}) => {
  const isSmallDevice = useMediaQuery('only screen and (max-width : 768px)');
  const currentVariable = useCurrentState((s) => s.currentVariable);
  const currentStation = useCurrentState((s) => s.currentStation);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const setUnitSystem = usePreferencesStore((s) => s.setUnitSystem);
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const setTimeMode = usePreferencesStore((s) => s.setTimeMode);

  const stations = data?.STATION;
  const stationCount = stations?.length ?? 0;
  const rawUnit = data?.UNITS?.[currentVariable] ?? variableLabels?.[currentVariable]?.unit ?? '';
  const unitMeta = useMemo(() => getDisplayUnitMeta(currentVariable, rawUnit, unitSystem), [currentVariable, rawUnit, unitSystem]);
  const variableName = variableLabels?.[currentVariable]?.long_name ?? currentVariable;

  // Build canonical color scale once per variable/data change (unit-invariant!)
  const colorScale = useMemo(() => {
    // Only scan stations for min/max when falling back to dynamic Viridis
    const baseScale = getColorScaleForVariable(currentVariable, rawUnit);
    if (!('isDynamic' in baseScale) || !baseScale.isDynamic || !stations?.length) {
      return baseScale;
    }

    const nums: number[] = [];
    for (let i = 0; i < stations.length; i++) {
      const details = getSensorVariableDetails(stations[i], currentVariable as keyof Station['SENSOR_VARIABLES']);
      const v = details?.latest?.value;
      if (isNumericValue(v)) nums.push(v);
    }
    return getColorScaleForVariable(currentVariable, rawUnit, nums);
  }, [currentVariable, rawUnit, stations]);

  // Selected station raw value for the live canvas legend indicator
  const selectedStationValue = useMemo(() => {
    if (!currentStation) return null;
    const details = getSensorVariableDetails(currentStation, currentVariable as keyof Station['SENSOR_VARIABLES']);
    const v = details?.latest?.value;
    return isNumericValue(v) ? v : null;
  }, [currentStation, currentVariable]);

  return (
    <GlobalErrorBoundary>
      <div className='relative h-full w-full'>
        <MapWrapper
          id='map'
          hash='map'
          reuseMaps={true}
          onMoveEnd={() => {
            refetch();
          }}
          initialViewState={{
            longitude: -113.698,
            latitude: 37.155,
            zoom: 7,
          }}
        >
          {!isSmallDevice && <NavigationControl position='bottom-left' />}
          {!!data && <StationMarker stations={data.STATION} units={data.UNITS} colorScale={colorScale} />}
        </MapWrapper>

        {/* Top-left live variable pill + HiDPI canvas color legend */}
        <div className='pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-2'>
          <div className='pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-card/92 px-2.5 py-1.5 text-xs tabular-nums shadow-sm backdrop-blur-md'>
            <span className='flex size-5 items-center justify-center text-blue-600 dark:text-blue-400'>{getVariableIcon(currentVariable)}</span>
            <div className='flex items-baseline gap-1.5'>
              <span className='max-w-[160px] truncate font-medium text-foreground'>{variableName}</span>
              {unitMeta.unit && <span className='text-[11px] text-muted-foreground'>({unitMeta.unit})</span>}
            </div>
            <span className='h-3.5 w-px bg-border' aria-hidden='true' />
            <span className='inline-flex items-center gap-1 text-[11px] text-muted-foreground'>
              <strong className='font-semibold text-foreground'>
                <NumberFlow value={stationCount} />
              </strong>
              <span className='hidden sm:inline'>stations</span>
            </span>
            {isFetching && <RefreshCw className='size-3 animate-spin text-blue-500' aria-label='Updating stations' />}
          </div>

          <MapColorLegend
            scale={colorScale}
            variableKey={currentVariable}
            variableName={variableName}
            rawUnit={rawUnit}
            unitSystem={unitSystem}
            selectedValue={selectedStationValue}
          />
        </div>

        {/* Top-right compact unit / time / refresh controls */}
        <div className='pointer-events-auto absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5'>
          <div
            role='group'
            aria-label='Unit system'
            className='inline-flex h-7 items-center rounded-md border border-border bg-card/92 p-0.5 text-[11px] shadow-sm backdrop-blur-md'
          >
            <button
              type='button'
              onClick={() => setUnitSystem('metric')}
              className={cn(
                'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                unitSystem === 'metric' ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Metric
            </button>
            <button
              type='button'
              onClick={() => setUnitSystem('imperial')}
              className={cn(
                'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                unitSystem === 'imperial' ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Imperial
            </button>
          </div>

          <div
            role='group'
            aria-label='Timezone display'
            className='hidden h-7 items-center rounded-md border border-border bg-card/92 p-0.5 text-[11px] shadow-sm backdrop-blur-md sm:inline-flex'
          >
            <button
              type='button'
              onClick={() => setTimeMode('local')}
              className={cn(
                'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                timeMode === 'local' ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Local
            </button>
            <button
              type='button'
              onClick={() => setTimeMode('utc')}
              className={cn(
                'cursor-pointer rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                timeMode === 'utc' ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              UTC
            </button>
          </div>

          <button
            type='button'
            onClick={refetch}
            disabled={isFetching}
            aria-label='Refresh map stations'
            title='Refresh map stations'
            className='inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card/92 text-muted-foreground shadow-sm backdrop-blur-md transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50'
          >
            <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} />
          </button>
        </div>

        {/* Bottom variable dock */}
        <div className='pointer-events-none absolute inset-x-0 bottom-3 z-10 grid place-items-center px-2'>
          <div className='pointer-events-auto max-w-full overflow-x-auto'>
            <VariableSelector />
          </div>
        </div>
      </div>
    </GlobalErrorBoundary>
  );
};
