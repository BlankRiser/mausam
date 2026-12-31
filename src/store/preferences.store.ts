import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { TimeMode } from '@/pages/station/features/station-utils';

export type UnitSystem = 'metric' | 'imperial' | 'custom';

export interface CustomUnitsConfig {
  temp: 'c' | 'f' | 'k';
  speed: 'mps' | 'mph' | 'kph' | 'kts';
  pres: 'pa' | 'mb' | 'inhg';
  height: 'm' | 'ft';
  precip: 'mm' | 'cm' | 'in';
  alti: 'pa' | 'inhg';
  fuel_moisture: 'gm' | '%';
  visibility: 'km' | 'mi';
}

export const METRIC_UNITS: CustomUnitsConfig = {
  temp: 'c',
  speed: 'kph',
  pres: 'mb',
  height: 'm',
  precip: 'mm',
  alti: 'pa',
  fuel_moisture: '%',
  visibility: 'km',
};

export const IMPERIAL_UNITS: CustomUnitsConfig = {
  temp: 'f',
  speed: 'mph',
  pres: 'inhg',
  height: 'ft',
  precip: 'in',
  alti: 'inhg',
  fuel_moisture: '%',
  visibility: 'mi',
};

export interface UnitGroupDefinition<K extends keyof CustomUnitsConfig = keyof CustomUnitsConfig> {
  key: K;
  label: string;
  options: Array<{ value: CustomUnitsConfig[K]; label: string }>;
}

export const SYNOPTIC_UNIT_GROUPS: UnitGroupDefinition[] = [
  {
    key: 'temp',
    label: 'Temperature',
    options: [
      { value: 'c', label: '°C' },
      { value: 'f', label: '°F' },
      { value: 'k', label: 'K' },
    ],
  },
  {
    key: 'speed',
    label: 'Wind Speed',
    options: [
      { value: 'mps', label: 'm/s' },
      { value: 'mph', label: 'mph' },
      { value: 'kph', label: 'km/h' },
      { value: 'kts', label: 'kts' },
    ],
  },
  {
    key: 'pres',
    label: 'Pressure',
    options: [
      { value: 'pa', label: 'Pa' },
      { value: 'mb', label: 'mb' },
      { value: 'inhg', label: 'inHg' },
    ],
  },
  {
    key: 'height',
    label: 'Height / Elev',
    options: [
      { value: 'm', label: 'm' },
      { value: 'ft', label: 'ft' },
    ],
  },
  {
    key: 'precip',
    label: 'Precipitation',
    options: [
      { value: 'mm', label: 'mm' },
      { value: 'cm', label: 'cm' },
      { value: 'in', label: 'in' },
    ],
  },
  {
    key: 'alti',
    label: 'Altimeter',
    options: [
      { value: 'pa', label: 'Pa' },
      { value: 'inhg', label: 'inHg' },
    ],
  },
  {
    key: 'fuel_moisture',
    label: 'Fuel Moisture',
    options: [
      { value: 'gm', label: 'gm' },
      { value: '%', label: '%' },
    ],
  },
  {
    key: 'visibility',
    label: 'Visibility',
    options: [
      { value: 'km', label: 'km' },
      { value: 'mi', label: 'mi' },
    ],
  },
];

export const resolveEffectiveUnits = (unitSystem: UnitSystem, customUnits: CustomUnitsConfig): CustomUnitsConfig => {
  if (unitSystem === 'metric') return METRIC_UNITS;
  if (unitSystem === 'imperial') return IMPERIAL_UNITS;
  return customUnits;
};

export const buildSynopticUnitsParam = (unitSystem: UnitSystem, customUnits: CustomUnitsConfig): string => {
  const effective = resolveEffectiveUnits(unitSystem, customUnits);
  return `temp|${effective.temp},speed|${effective.speed},pres|${effective.pres},height|${effective.height},precip|${effective.precip},alti|${effective.alti},fuel_moisture|${effective.fuel_moisture},visibility|${effective.visibility}`;
};

interface PreferencesState {
  unitSystem: UnitSystem;
  customUnits: CustomUnitsConfig;
  timeMode: TimeMode;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  setCustomUnit: <K extends keyof CustomUnitsConfig>(group: K, value: CustomUnitsConfig[K]) => void;
  setCustomUnits: (next: CustomUnitsConfig) => void;
  setTimeMode: (timeMode: TimeMode) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      unitSystem: 'metric',
      customUnits: { ...METRIC_UNITS },
      timeMode: 'local',
      setUnitSystem: (unitSystem) => set({ unitSystem }),
      setCustomUnit: (group, value) =>
        set((state) => ({
          unitSystem: 'custom',
          customUnits: {
            ...state.customUnits,
            [group]: value,
          },
        })),
      setCustomUnits: (customUnits) => set({ customUnits }),
      setTimeMode: (timeMode) => set({ timeMode }),
    }),
    {
      name: 'mausam-preferences',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persistedState: unknown) => {
        const s = (persistedState ?? {}) as Partial<PreferencesState>;
        return {
          unitSystem: s.unitSystem === 'imperial' || s.unitSystem === 'custom' ? s.unitSystem : 'metric',
          customUnits: {
            ...METRIC_UNITS,
            ...s.customUnits,
          },
          timeMode: s.timeMode === 'utc' ? 'utc' : 'local',
        };
      },
    }
  )
);
