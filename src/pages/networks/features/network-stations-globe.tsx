import { useSuspenseQuery } from '@tanstack/react-query';
import { type COBEOptions, type Marker } from 'cobe';
import { useMemo } from 'react';
import { networksMetadataQueryOptions } from '@/api/query-factory';
import { Globe } from '@/components/ui/globe';
import { useActiveThemeDefinition } from '@/lib/trellis-theme';
import { networkRoute } from '@/router/routes';

export const NetworkStationsGlobe = () => {
  const { networkId } = networkRoute.useParams();
  const { preset, resolvedMode, definition } = useActiveThemeDefinition();
  const { data } = useSuspenseQuery(
    networksMetadataQueryOptions({
      network: networkId,
    })
  );

  const validStations = useMemo(() => {
    return (data.STATION ?? []).filter((stn) => {
      const lat = Number(stn.LATITUDE);
      const lon = Number(stn.LONGITUDE);
      return Number.isFinite(lat) && Number.isFinite(lon);
    });
  }, [data.STATION]);

  const globeConfig = useMemo(() => {
    const markers: Array<Marker> = validStations.map((stn) => ({
      location: [Number(stn.LATITUDE), Number(stn.LONGITUDE)],
      size: 0.045,
    }));

    const globePalette = definition.globe[resolvedMode];

    return {
      width: 800,
      height: 800,
      onRender: () => void 0,
      devicePixelRatio: 2,
      phi: 0,
      theta: 0.3,
      dark: globePalette.dark,
      diffuse: globePalette.diffuse,
      mapSamples: 16000,
      mapBrightness: globePalette.mapBrightness,
      baseColor: globePalette.baseColor,
      markerColor: globePalette.markerColor,
      glowColor: globePalette.glowColor,
      markers,
    } satisfies COBEOptions;
  }, [definition.globe, resolvedMode, validStations]);

  return (
    <div className='relative flex h-full min-h-72 w-full flex-col items-center justify-center overflow-hidden bg-card p-4'>
      <div className='relative aspect-square w-full max-w-[360px]'>
        <Globe key={`${preset}-${resolvedMode}`} config={globeConfig} />
      </div>
      <p className='mt-2 text-[11px] text-muted-foreground tabular-nums'>
        Plotting <strong className='font-medium text-foreground'>{validStations.length.toLocaleString()}</strong> station
        {validStations.length === 1 ? '' : 's'} with coordinates · drag to rotate
      </p>
    </div>
  );
};
