import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';

import { env } from '@/config/env';
import {
  getSession,
  refreshSession,
  signOut as signOutRequest,
} from '@/features/auth/services/authService';
import { supabase } from '@/services/supabase';
import { getErrorMessage } from '@/utils/errors';

let authListenerAttached = false;

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  isPasswordRecovery: boolean;
  errorMessage: string | null;
  initialize: () => Promise<void>;
  setSession: (session: Session | null) => void;
  setPasswordRecovery: (value: boolean) => void;
  signOut: () => Promise<void>;
  clearError: () => void;
  handleExpiredSession: () => Promise<void>;
}

function applySession(
  set: (partial: Partial<AuthState>) => void,
  session: Session | null,
  extras: Partial<AuthState> = {},
) {
  set({
    session,
    user: session?.user ?? null,
    isLoading: false,
    isInitialized: true,
    ...extras,
  });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  isLoading: true,
  isInitialized: false,
  isPasswordRecovery: false,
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
        isPasswordRecovery: false,
        errorMessage: 'Supabase is not configured.',
      });
      return;
    }

    try {
      const session = await getSession();

      if (session?.expires_at) {
        const expiresAtMs = session.expires_at * 1000;
        if (expiresAtMs <= Date.now()) {
          try {
            const refreshed = await refreshSession();
            applySession(set, refreshed, { errorMessage: null, isPasswordRecovery: false });
          } catch {
            applySession(set, null, {
              errorMessage: 'Your session has expired. Please sign in again.',
              isPasswordRecovery: false,
            });
          }
        } else {
          applySession(set, session, { errorMessage: null });
        }
      } else {
        applySession(set, session, { errorMessage: null });
      }

      if (!authListenerAttached) {
        authListenerAttached = true;
        supabase.auth.onAuthStateChange((event: AuthChangeEvent, nextSession) => {
          if (event === 'PASSWORD_RECOVERY') {
            applySession(set, nextSession, { isPasswordRecovery: true, errorMessage: null });
            return;
          }

          if (event === 'SIGNED_OUT') {
            applySession(set, null, { isPasswordRecovery: false, errorMessage: null });
            return;
          }

          if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
            applySession(set, nextSession, {
              isPasswordRecovery: get().isPasswordRecovery,
              errorMessage: null,
            });
            return;
          }

          applySession(set, nextSession);
        });
      }
    } catch (error) {
      set({
        session: null,
        user: null,
        isLoading: false,
        isInitialized: true,
        isPasswordRecovery: false,
        errorMessage: getErrorMessage(error, 'Failed to initialize auth.'),
      });
    }
  },

  setSession: (session) => {
    applySession(set, session);
  },

  setPasswordRecovery: (value) => {
    set({ isPasswordRecovery: value });
  },

  signOut: async () => {
    set({ isLoading: true, errorMessage: null });
    try {
      await signOutRequest();
      set({
        session: null,
        user: null,
        isLoading: false,
        isPasswordRecovery: false,
      });
    } catch (error) {
      set({
        isLoading: false,
        errorMessage: getErrorMessage(error, 'Failed to sign out.'),
      });
      throw error;
    }
  },

  clearError: () => set({ errorMessage: null }),

  handleExpiredSession: async () => {
    try {
      const refreshed = await refreshSession();
      applySession(set, refreshed, { errorMessage: null, isPasswordRecovery: false });
    } catch {
      applySession(set, null, {
        errorMessage: 'Your session has expired. Please sign in again.',
        isPasswordRecovery: false,
      });
    }
  },
}));

/** Test-only helper to reset module listener flag between suites. */
export function __resetAuthListenerForTests() {
  authListenerAttached = false;
}
