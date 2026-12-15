import { create } from 'zustand';

import type { AnalyticsFilters, AnalyticsPeriod } from '@/features/analytics/types';
import { addMonths, parseMonthKey, toMonthKey } from '@/utils/date';

interface AnalyticsFiltersState extends AnalyticsFilters {
  setPeriod: (period: AnalyticsPeriod) => void;
  setMonthKey: (monthKey: string) => void;
  shiftMonth: (delta: number) => void;
  setYear: (year: number) => void;
  shiftYear: (delta: number) => void;
  setDateFrom: (dateFrom: string | null) => void;
  setDateTo: (dateTo: string | null) => void;
  resetFilters: () => void;
}

const now = new Date();

const initialFilters: AnalyticsFilters = {
  period: 'month',
  monthKey: toMonthKey(now),
  year: now.getFullYear(),
  dateFrom: null,
  dateTo: null,
};

export const useAnalyticsFiltersStore = create<AnalyticsFiltersState>((set, get) => ({
  ...initialFilters,
  setPeriod: (period) => set({ period }),
  setMonthKey: (monthKey) => set({ monthKey }),
  shiftMonth: (delta) => {
    const current = parseMonthKey(get().monthKey);
    set({ monthKey: toMonthKey(addMonths(current, delta)) });
  },
  setYear: (year) => set({ year }),
  shiftYear: (delta) => set({ year: get().year + delta }),
  setDateFrom: (dateFrom) => set({ dateFrom }),
  setDateTo: (dateTo) => set({ dateTo }),
  resetFilters: () => {
    const today = new Date();
    set({
      period: 'month',
      monthKey: toMonthKey(today),
      year: today.getFullYear(),
      dateFrom: null,
      dateTo: null,
    });
  },
}));
