import { useQuery } from '@tanstack/react-query';
import { useMap } from '@vis.gl/react-maplibre';
import { useCallback } from 'react';
import { API } from './constants';
import { useKy } from '@/providers/ky-provider';
import { useKeysStore } from '@/store/env-keys.store';
import { buildSynopticUnitsParam, usePreferencesStore } from '@/store/preferences.store';
import { useCurrentState } from '@/store/station.store';
import { LatestStationResponse } from '@/types/station';

const NETWORK_IMPORTANCE = [1, 2, 28, 153, 185, 206, 210, 239, 240];

export const useStationMetadata = () => {
  // map is the "id" attribute of <Map/>
  // https://visgl.github.io/react-map-gl/docs/api-reference/use-map
  const query = useKy();
  const { map } = useMap();

  const getBoundingBox = useCallback(() => {
    if (!map) return null;
    const bounds = map.getBounds();
    return `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
  }, [map]);

  const { currentVariable } = useCurrentState();
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const unitsParam = buildSynopticUnitsParam(unitSystem, customUnits);
  const controller = new AbortController();

  const reactQuery = useQuery({
    enabled: !!map,
    queryKey: ['latest', map, currentVariable, unitsParam],
    placeholderData: (data) => data,
    queryFn: async () => {
      const boundingBox = getBoundingBox();
      if (!boundingBox) throw new Error('No map bounds available');

      const height = map?.getContainer().clientHeight;
      const width = map?.getContainer().clientWidth;
      const zoom = map?.getZoom();

      return await query
        .get(`${API.BaseUrl}/stations/latest`, {
          signal: controller.signal,
          searchParams: {
            height: height!,
            width: width!,
            spacing: transformZoom({ zoom: zoom! }),
            minmax: 2,
            bbox: boundingBox,
            networkimportance: NETWORK_IMPORTANCE.join(','),
            // sensorvars: 1,
            // fields: "stid,name,latitude,longitude,mnet_id",
            // timeformat: "%s",
            vars: currentVariable as string,
            obtimezone: 'utc',
            complete: 1,
            units: unitsParam,
            status: 'active',
            token: useKeysStore.getState().synopticToken,
          },
        })
        .json<LatestStationResponse>();
    },
    refetchInterval: 1000 * 60 * 1, // 1 minute
  });

  return reactQuery;
};

type transformParams = {
  zoom: number;
  zoomMin?: number;
  zoomMax?: number;
  spacingMin?: number;
  spacingMax?: number;
};

export const transformZoom = ({ zoom, zoomMin = 5, zoomMax = 8, spacingMin = 1, spacingMax = 37 }: transformParams) => {
  // Ensure that the input value is within the input range
  zoom = Math.min(Math.max(zoom, zoomMin), zoomMax);

  // Calculate the percentage of the input value within the input range
  const zoomRange = zoomMax - zoomMin;
  const spacingRange = spacingMax - spacingMin;
  const normalizedValue = 1 - (zoom - zoomMin) / zoomRange;

  // Map the normalized value to the output range
  const spacing = spacingMin + normalizedValue * spacingRange;

  return spacing.toFixed(0);
};
