import { create } from 'zustand';

export type SyncPhase = 'synced' | 'offline' | 'syncing' | 'conflict';

interface SyncState {
  phase: SyncPhase;
  pendingCount: number;
  conflictCount: number;
  lastError: string | null;
  setStatus: (status: {
    phase: SyncPhase;
    pendingCount: number;
    conflictCount: number;
    lastError?: string | null;
  }) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  phase: 'synced',
  pendingCount: 0,
  conflictCount: 0,
  lastError: null,
  setStatus: ({ phase, pendingCount, conflictCount, lastError = null }) =>
    set({ phase, pendingCount, conflictCount, lastError }),
}));
