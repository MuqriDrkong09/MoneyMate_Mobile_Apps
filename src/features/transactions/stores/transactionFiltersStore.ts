import { create } from 'zustand';

import type { TransactionListFilters } from '@/features/transactions/types';

interface TransactionFiltersState extends TransactionListFilters {
  setSearch: (search: string) => void;
  setType: (type: TransactionListFilters['type']) => void;
  setCategoryId: (categoryId: string | 'all') => void;
  setDateFrom: (dateFrom: string | null) => void;
  setDateTo: (dateTo: string | null) => void;
  setSort: (sort: TransactionListFilters['sort']) => void;
  resetFilters: () => void;
}

const initialFilters: TransactionListFilters = {
  search: '',
  type: 'all',
  categoryId: 'all',
  dateFrom: null,
  dateTo: null,
  sort: 'newest',
};

export const useTransactionFiltersStore = create<TransactionFiltersState>((set) => ({
  ...initialFilters,
  setSearch: (search) => set({ search }),
  setType: (type) => set({ type }),
  setCategoryId: (categoryId) => set({ categoryId }),
  setDateFrom: (dateFrom) => set({ dateFrom }),
  setDateTo: (dateTo) => set({ dateTo }),
  setSort: (sort) => set({ sort }),
  resetFilters: () => set({ ...initialFilters }),
}));
