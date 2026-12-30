import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { TimeMode, UnitSystem } from '@/pages/station/features/station-utils';

interface PreferencesState {
  unitSystem: UnitSystem;
  timeMode: TimeMode;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  setTimeMode: (timeMode: TimeMode) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      unitSystem: 'metric',
      timeMode: 'local',
      setUnitSystem: (unitSystem) => set({ unitSystem }),
      setTimeMode: (timeMode) => set({ timeMode }),
    }),
    {
      name: 'mausam-preferences',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    }
  )
);
