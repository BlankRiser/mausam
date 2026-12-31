import { Layer, Source, useMap } from '@vis.gl/react-maplibre';
import { useEffect, useMemo } from 'react';
import { useTheme } from '@/hooks/use-theme';
import { MarkerVariant } from '@/lib/canvas-utils';
import {
  buildMarkerGeoJson,
  buildMarkerLookup,
  createMarkerSymbolLayerStyle,
  DEFAULT_MARKER_LAYER_ID,
  DEFAULT_MARKER_SOURCE_ID,
  MarkerLayerItem,
  registerMarkerLayerEvents,
  syncMapMarkerImages,
} from '@/lib/layer-utils';

export interface MarkerLayerProps<T = unknown> {
  items: Array<MarkerLayerItem<T>>;
  variant?: MarkerVariant;
  selectedId?: string | null;
  onSelect?: (item: MarkerLayerItem<T>) => void;
  sourceId?: string;
  layerId?: string;
  mapId?: string;
}

export function MarkerLayer<T = unknown>({
  items,
  variant = 'square',
  selectedId = null,
  onSelect,
  sourceId = DEFAULT_MARKER_SOURCE_ID,
  layerId = DEFAULT_MARKER_LAYER_ID,
  mapId,
}: MarkerLayerProps<T>) {
  const maps = useMap();
  const mapRef = mapId ? maps[mapId] : (maps.current ?? maps.map);
  const { preset, resolvedMode } = useTheme();

  const itemById = useMemo(() => buildMarkerLookup(items), [items]);

  const layerStyle = useMemo(() => createMarkerSymbolLayerStyle(layerId), [layerId]);

  const { geojson, uniqueIconOptions } = useMemo(
    () => buildMarkerGeoJson(items, variant, resolvedMode, selectedId, preset),
    [items, variant, resolvedMode, selectedId, preset]
  );

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    syncMapMarkerImages(map, uniqueIconOptions);
  }, [mapRef, uniqueIconOptions]);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    return registerMarkerLayerEvents(map, layerId, itemById, onSelect);
  }, [mapRef, layerId, itemById, onSelect]);

  return (
    <Source id={sourceId} type='geojson' data={geojson}>
      <Layer {...layerStyle} />
    </Source>
  );
}
