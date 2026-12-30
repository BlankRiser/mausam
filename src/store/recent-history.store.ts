import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface RecentVisitItem {
  id: string;
  label?: string;
  visitedAt: number;
}

const MAX_STORED_ITEMS = 6;

const upsertVisit = (items: RecentVisitItem[], entry: { id: string; label?: string }): RecentVisitItem[] => {
  const cleanId = entry.id.trim();
  if (!cleanId) return items;

  const existing = items.find((item) => item.id.toLowerCase() === cleanId.toLowerCase());
  const nextLabel = entry.label?.trim() || existing?.label;
  const nextItem: RecentVisitItem = {
    id: cleanId,
    label: nextLabel,
    visitedAt: Date.now(),
  };

  return [nextItem, ...items.filter((item) => item.id.toLowerCase() !== cleanId.toLowerCase())].slice(0, MAX_STORED_ITEMS);
};

interface RecentHistoryState {
  stations: RecentVisitItem[];
  networks: RecentVisitItem[];
  recordStationVisit: (id: string, label?: string) => void;
  recordNetworkVisit: (id: string, label?: string) => void;
}

export const useRecentHistoryStore = create<RecentHistoryState>()(
  persist(
    (set) => ({
      stations: [],
      networks: [],
      recordStationVisit: (id, label) =>
        set((state) => ({
          stations: upsertVisit(state.stations, { id, label }),
        })),
      recordNetworkVisit: (id, label) =>
        set((state) => ({
          networks: upsertVisit(state.networks, { id, label }),
        })),
    }),
    {
      name: 'mausam-recent-history',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    }
  )
);
