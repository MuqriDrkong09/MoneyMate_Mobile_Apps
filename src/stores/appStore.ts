import { create } from 'zustand';

import { DEFAULT_CURRENCY } from '@/constants/app';
import type { SupportedCurrency } from '@/types/currency';

interface AppState {
  currency: SupportedCurrency;
  setCurrency: (currency: SupportedCurrency) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currency: DEFAULT_CURRENCY,
  setCurrency: (currency) => set({ currency }),
}));
