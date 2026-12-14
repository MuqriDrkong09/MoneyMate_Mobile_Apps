import { create } from 'zustand';

import type { SupportedCurrency } from '@/src/lib/currency';

interface AppState {
  currency: SupportedCurrency;
  setCurrency: (currency: SupportedCurrency) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currency: 'MYR',
  setCurrency: (currency) => set({ currency }),
}));
