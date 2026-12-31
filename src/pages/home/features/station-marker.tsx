import { Link } from '@tanstack/react-router';
import { Popup } from '@vis.gl/react-maplibre';
import { ArrowUpRight, X } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { MarkerLayer } from '@/components/map/marker-layer';
import { Button } from '@/components/ui/button';
import { type MarkerVariant } from '@/lib/canvas-utils';
import { type MarkerLayerItem, prepareStationMarkers } from '@/lib/layer-utils';
import { getVariableData } from '@/lib/synoptic-utils';
import { evaluateScaleColor, type WeatherColorScale } from '@/lib/weather-color-scales';
import { formatNumericValue, formatStationTime, getDisplayUnitMeta, getTimezoneLabel, isNumericValue } from '@/pages/station/features/station-utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { useCurrentState } from '@/store/station.store';

import type { Station } from '@/types/station';

export const StationMarker: React.FC<{
  stations: Array<Station>;
  units: Record<string, string>;
  colorScale: WeatherColorScale;
  variant?: MarkerVariant;
}> = ({ stations, units, colorScale, variant = 'rectangle' }) => {
  const currentStation = useCurrentState((state) => state.currentStation);
  const setCurrentStation = useCurrentState((state) => state.setCurrentStation);
  const currentVariable = useCurrentState((state) => state.currentVariable);
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const rawUnit = units?.[currentVariable] ?? variableLabels?.[currentVariable]?.unit ?? '';
  const unitMeta = useMemo(
    () => getDisplayUnitMeta(currentVariable, rawUnit, unitSystem, customUnits),
    [currentVariable, customUnits, rawUnit, unitSystem]
  );

  const markerItems = useMemo(
    () =>
      prepareStationMarkers(
        stations,
        currentVariable,
        (val) => {
          const converted = unitMeta.convert(val);
          return Math.round(converted).toString();
        },
        (val) => evaluateScaleColor(colorScale, val, rawUnit).color
      ),
    [stations, currentVariable, unitMeta, colorScale, rawUnit]
  );

  const selectedId = currentStation?.STID ?? null;

  const activeSelectedStation = useMemo(() => {
    if (!selectedId || !stations) return null;
    for (let i = 0; i < stations.length; i++) {
      if (stations[i].STID === selectedId) return stations[i];
    }
    return null;
  }, [selectedId, stations]);

  const handleSelect = useCallback(
    (item: MarkerLayerItem<Station>) => {
      setCurrentStation(item.data);
    },
    [setCurrentStation]
  );

  if (!stations) return null;

  return (
    <>
      <MarkerLayer items={markerItems} variant={variant} selectedId={selectedId} onSelect={handleSelect} />
      {activeSelectedStation && (
        <Popup
          latitude={+activeSelectedStation.LATITUDE}
          longitude={+activeSelectedStation.LONGITUDE}
          closeButton={false}
          closeOnClick={false}
          onClose={() => setCurrentStation(null)}
          offset={[0, -10]}
        >
          <MarkerTooltipContents station={activeSelectedStation} units={units} colorScale={colorScale} onClose={() => setCurrentStation(null)} />
        </Popup>
      )}
    </>
  );
};

const MarkerTooltipContents: React.FC<{
  station: Station;
  units: Record<string, string>;
  colorScale: WeatherColorScale;
  onClose: () => void;
}> = ({ station, units, colorScale, onClose }) => {
  const currentVariable = useCurrentState((state) => state.currentVariable);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const timeMode = usePreferencesStore((s) => s.timeMode);

  const variables = useMemo(() => getVariableData(station, currentVariable), [station, currentVariable]);
  const rawUnit = units?.[currentVariable] ?? variableLabels?.[currentVariable]?.unit ?? '';
  const unitMeta = useMemo(
    () => getDisplayUnitMeta(currentVariable, rawUnit, unitSystem, customUnits),
    [currentVariable, customUnits, rawUnit, unitSystem]
  );
  const tzLabel = getTimezoneLabel(station.TIMEZONE, timeMode);
  const reading = variables?.[0];

  const formattedValue = useMemo(() => {
    if (!reading || reading.value === '' || reading.value === null || reading.value === undefined) return '—';
    const num = Number(reading.value);
    if (isNumericValue(num)) {
      return formatNumericValue(unitMeta.convert(num), unitMeta.decimals);
    }
    return String(reading.value);
  }, [reading, unitMeta]);

  const readingColor = useMemo(() => {
    if (!reading || reading.value === '' || reading.value === null || reading.value === undefined) return null;
    const num = Number(reading.value);
    if (!isNumericValue(num)) return null;
    return evaluateScaleColor(colorScale, num, rawUnit).color;
  }, [colorScale, rawUnit, reading]);

  const formattedDate = reading?.dateTime
    ? formatStationTime(reading.dateTime, {
        timezone: station.TIMEZONE,
        timeMode,
        formatString: 'MMM d, HH:mm',
      })
    : null;

  return (
    <div className='w-64 rounded-lg border border-border bg-card p-3 text-xs text-card-foreground shadow-lg'>
      <div className='flex items-start justify-between gap-2'>
        <div className='min-w-0'>
          <div className='flex items-center gap-1.5'>
            <span className='font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400'>{station.STID}</span>
            {station.SHORTNAME && <span className='truncate text-[10px] text-muted-foreground'>{station.SHORTNAME}</span>}
          </div>
          <p className='truncate text-[13px] font-semibold text-foreground'>{station.NAME}</p>
        </div>
        <button
          type='button'
          onClick={onClose}
          aria-label='Close station popup'
          className='cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
        >
          <X className='size-3.5' />
        </button>
      </div>

      <div className='mt-2.5 flex items-end justify-between gap-2 border-t border-border/60 pt-2 tabular-nums'>
        <div>
          <div className='flex items-baseline gap-1.5'>
            {readingColor && (
              <span
                aria-hidden='true'
                className='size-2.5 shrink-0 self-center rounded-full border border-black/15 dark:border-white/20'
                style={{ backgroundColor: readingColor }}
              />
            )}
            <span className='text-lg font-semibold tracking-tight text-foreground'>{formattedValue}</span>
            {unitMeta.unit && formattedValue !== '—' && <span className='text-[11px] text-muted-foreground'>{unitMeta.unit}</span>}
          </div>
          {formattedDate && (
            <p className='text-[10px] text-muted-foreground'>
              {formattedDate} {tzLabel}
            </p>
          )}
        </div>

        <Button asChild variant='outline' size='sm' className='h-7 gap-1 px-2 text-[11px]'>
          <Link to='/station/$stationId' params={{ stationId: station.STID }} search={{ variable: currentVariable }}>
            <span>Details</span>
            <ArrowUpRight className='size-3' />
          </Link>
        </Button>
      </div>
    </div>
  );
};
