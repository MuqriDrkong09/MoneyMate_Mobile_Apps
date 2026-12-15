import { create } from 'zustand';

import type { BudgetListFilters } from '@/features/budgets/types';
import { addMonths, parseMonthKey, toMonthKey } from '@/utils/date';

interface BudgetFiltersState extends BudgetListFilters {
  setMonthKey: (monthKey: string) => void;
  shiftMonth: (delta: number) => void;
  setStatus: (status: BudgetListFilters['status']) => void;
  setSort: (sort: BudgetListFilters['sort']) => void;
  resetFilters: () => void;
}

const initialFilters: BudgetListFilters = {
  monthKey: toMonthKey(new Date()),
  status: 'all',
  sort: 'name',
};

export const useBudgetFiltersStore = create<BudgetFiltersState>((set, get) => ({
  ...initialFilters,
  setMonthKey: (monthKey) => set({ monthKey }),
  shiftMonth: (delta) => {
    const current = parseMonthKey(get().monthKey);
    set({ monthKey: toMonthKey(addMonths(current, delta)) });
  },
  setStatus: (status) => set({ status }),
  setSort: (sort) => set({ sort }),
  resetFilters: () => set({ ...initialFilters, monthKey: toMonthKey(new Date()) }),
}));
