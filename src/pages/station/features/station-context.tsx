import { createContext, useContext, type ReactNode } from 'react';

import type { TimeMode, UnitSystem } from './station-utils';
import type { CustomUnitsConfig } from '@/store/preferences.store';
import type { LatestStationResponse } from '@/types/station';
import type { MetadataStation, StationMetadata } from '@/types/station-metadata';

export interface StationContextValue {
  stationId: string;
  metadata: StationMetadata;
  metadataStation: MetadataStation | undefined;
  latestData: LatestStationResponse;
  stationTimezone: string;
  unitSystem: UnitSystem;
  customUnits: CustomUnitsConfig;
  unitsParam: string;
  setUnitSystem: (next: UnitSystem) => void;
  timeMode: TimeMode;
  setTimeMode: (next: TimeMode) => void;
  selectedVariable: string;
  selectedSensor: string | null;
  selectVariable: (variable: string, sensorKey?: string | null) => void;
  focusInspector: () => void;
  isRefreshing: boolean;
  refresh: () => void;
}

const StationContext = createContext<StationContextValue | null>(null);

export const StationProvider = ({ value, children }: { value: StationContextValue; children: ReactNode }) => {
  return <StationContext.Provider value={value}>{children}</StationContext.Provider>;
};

export const useStationContext = () => {
  const ctx = useContext(StationContext);
  if (!ctx) {
    throw new Error('useStationContext must be used within StationProvider');
  }
  return ctx;
};
