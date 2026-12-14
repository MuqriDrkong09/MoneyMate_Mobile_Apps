import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { env } from '@/config/env';
import {
  setSessionFromTokens,
  verifyRecoveryTokenHash,
} from '@/features/auth/services/authService';
import { useAuthStore } from '@/features/auth/stores/authStore';
import {
  isPasswordRecoveryCallback,
  parseAuthCallbackUrl,
} from '@/features/auth/utils/parseAuthCallbackUrl';

async function handleAuthUrl(url: string | null) {
  if (!url || !env.isSupabaseConfigured) {
    return;
  }

  const params = parseAuthCallbackUrl(url);

  if (params.errorDescription) {
    useAuthStore.setState({
      errorMessage: decodeURIComponent(params.errorDescription.replace(/\+/g, ' ')),
    });
    return;
  }

  try {
    if (isPasswordRecoveryCallback(params)) {
      const session = await setSessionFromTokens(params.accessToken!, params.refreshToken!);
      useAuthStore.getState().setSession(session);
      useAuthStore.getState().setPasswordRecovery(true);
      router.replace('/(auth)/reset-password');
      return;
    }

    // Some Supabase flows pass token_hash instead of access/refresh tokens.
    if (params.type === 'recovery' && params.tokenHash) {
      const session = await verifyRecoveryTokenHash(params.tokenHash);
      useAuthStore.getState().setSession(session);
      useAuthStore.getState().setPasswordRecovery(true);
      router.replace('/(auth)/reset-password');
    }
  } catch (error) {
    useAuthStore.setState({
      errorMessage:
        error instanceof Error
          ? error.message
          : 'Unable to open password reset link. Request a new one.',
    });
  }
}

/** Listen for Supabase recovery deep links from the default reset email. */
export function useAuthDeepLink() {
  useEffect(() => {
    void Linking.getInitialURL().then((url) => {
      void handleAuthUrl(url);
    });

    const subscription = Linking.addEventListener('url', ({ url }) => {
      void handleAuthUrl(url);
    });

    return () => {
      subscription.remove();
    };
  }, []);
}
