import { Layer, NavigationControl, Source } from '@vis.gl/react-maplibre';
import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { MapWrapper } from '@/components/common/map-wrapper';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';

import type { StationMetadata } from '@/types/station-metadata';
import type { FeatureCollection, Point } from 'geojson';
import type { CircleLayerSpecification } from 'maplibre-gl';

export const StationMap = ({ data }: { data: StationMetadata }) => {
  const { definition, resolvedMode } = useActiveThemeDefinition();
  const markerPalette = definition.marker[resolvedMode];
  const station = data?.STATION?.[0];
  const lat = Number(station?.LATITUDE);
  const lon = Number(station?.LONGITUDE);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);

  const stationGeoJson = useMemo<FeatureCollection<Point>>(
    () => ({
      type: 'FeatureCollection',
      features: hasCoords
        ? [
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [lon, lat],
              },
              properties: {
                id: station.STID,
                name: station.NAME,
              },
            },
          ]
        : [],
    }),
    [hasCoords, lat, lon, station?.NAME, station?.STID]
  );

  const haloLayer = useMemo<Omit<CircleLayerSpecification, 'source'>>(
    () => ({
      id: 'station-location-halo',
      type: 'circle',
      paint: {
        'circle-radius': 18,
        'circle-color': markerPalette.dot,
        'circle-opacity': resolvedMode === 'dark' ? 0.24 : 0.2,
      },
    }),
    [markerPalette.dot, resolvedMode]
  );

  const dotLayer = useMemo<Omit<CircleLayerSpecification, 'source'>>(
    () => ({
      id: 'station-location-dot',
      type: 'circle',
      paint: {
        'circle-radius': 7,
        'circle-color': markerPalette.dot,
        'circle-stroke-width': 2.5,
        'circle-stroke-color': markerPalette.dotStroke,
      },
    }),
    [markerPalette.dot, markerPalette.dotStroke]
  );

  if (!hasCoords) {
    return (
      <div className='flex h-full w-full items-center justify-center rounded-md border border-dashed border-border bg-card text-xs text-muted-foreground'>
        Coordinates unavailable for this station.
      </div>
    );
  }

  return (
    <div className='relative h-full w-full overflow-hidden bg-card'>
      <MapWrapper
        key={station.STID}
        id={`station-map-${station.STID}`}
        reuseMaps={false}
        initialViewState={{
          longitude: lon,
          latitude: lat,
          zoom: 11,
        }}
        style={{
          width: '100%',
          height: '100%',
        }}
      >
        <NavigationControl position='top-right' showCompass={true} />
        <Source id='station-location-source' type='geojson' data={stationGeoJson}>
          <Layer {...haloLayer} />
          <Layer {...dotLayer} />
        </Source>
      </MapWrapper>

      <div className='pointer-events-auto absolute bottom-3 left-3 flex items-center gap-2 rounded-md border border-border bg-card/92 px-2.5 py-1.5 text-[11px] tabular-nums shadow-sm backdrop-blur-xs'>
        <span className='font-mono font-medium text-foreground'>
          {lat.toFixed(5)}, {lon.toFixed(5)}
        </span>
        {station.ELEVATION && (
          <>
            <span className='text-border'>|</span>
            <span className='text-muted-foreground'>
              {station.ELEVATION} {station.UNITS?.elevation ?? 'm'}
            </span>
          </>
        )}
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400'
        >
          <span>Google Maps</span>
          <ExternalLink className='size-3' />
        </a>
      </div>
    </div>
  );
};
