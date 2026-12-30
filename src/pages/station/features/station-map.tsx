import { Marker, NavigationControl } from '@vis.gl/react-maplibre';
import { ExternalLink } from 'lucide-react';
import { LocationMarker } from '@/assets/icons';
import { MapWrapper } from '@/components/common/map-wrapper';

import type { StationMetadata } from '@/types/station-metadata';

export const StationMap = ({ data }: { data: StationMetadata }) => {
  const station = data?.STATION?.[0];
  const lat = Number(station?.LATITUDE);
  const lon = Number(station?.LONGITUDE);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);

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
        <Marker longitude={lon} latitude={lat}>
          <LocationMarker className='size-8 text-blue-600 drop-shadow-md dark:text-blue-400' />
        </Marker>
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
