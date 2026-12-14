import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';

import { env } from '@/config/env';
import { getSession, signOut as signOutRequest } from '@/features/auth/services/authService';
import { supabase } from '@/services/supabase';
import { getErrorMessage } from '@/utils/errors';

let authListenerAttached = false;

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  errorMessage: string | null;
  initialize: () => Promise<void>;
  setSession: (session: Session | null) => void;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  isLoading: true,
  isInitialized: false,
  errorMessage: null,

  initialize: async () => {
    if (get().isInitialized) {
      return;
    }

    if (!env.isSupabaseConfigured) {
      set({
        session: null,
        user: null,
        isLoading: false,
        isInitialized: true,
        errorMessage: 'Supabase is not configured.',
      });
      return;
    }

    try {
      const session = await getSession();
      set({
        session,
        user: session?.user ?? null,
        isLoading: false,
        isInitialized: true,
        errorMessage: null,
      });

      if (!authListenerAttached) {
        authListenerAttached = true;
        supabase.auth.onAuthStateChange((_event, nextSession) => {
          set({
            session: nextSession,
            user: nextSession?.user ?? null,
            isLoading: false,
            isInitialized: true,
          });
        });
      }
    } catch (error) {
      set({
        session: null,
        user: null,
        isLoading: false,
        isInitialized: true,
        errorMessage: getErrorMessage(error, 'Failed to initialize auth.'),
      });
    }
  },

  setSession: (session) => {
    set({
      session,
      user: session?.user ?? null,
      isLoading: false,
      isInitialized: true,
    });
  },

  signOut: async () => {
    set({ isLoading: true, errorMessage: null });
    try {
      await signOutRequest();
      set({ session: null, user: null, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        errorMessage: getErrorMessage(error, 'Failed to sign out.'),
      });
      throw error;
    }
  },

  clearError: () => set({ errorMessage: null }),
}));
