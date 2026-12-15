import { create } from 'zustand';

import { toMonthKey } from '@/utils/date';

interface DashboardUiState {
  /** Selected overview month (`YYYY-MM`). Defaults to the current month. */
  selectedMonthKey: string;
  setSelectedMonthKey: (monthKey: string) => void;
  resetToCurrentMonth: () => void;
}

export const useDashboardUiStore = create<DashboardUiState>((set) => ({
  selectedMonthKey: toMonthKey(new Date()),
  setSelectedMonthKey: (monthKey) => set({ selectedMonthKey: monthKey }),
  resetToCurrentMonth: () => set({ selectedMonthKey: toMonthKey(new Date()) }),
}));
