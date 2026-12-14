import { Redirect } from 'expo-router';

import { LoadingState } from '@/components/common';
import { env } from '@/config/env';
import { resolveIndexRedirect, useAuth } from '@/features/auth';

export default function IndexScreen() {
  const { isAuthenticated, isInitialized, isLoading, isPasswordRecovery } = useAuth();

  const decision = resolveIndexRedirect({
    isInitialized,
    isLoading,
    isAuthenticated,
    isSupabaseConfigured: env.isSupabaseConfigured,
    isPasswordRecovery,
  });

  if (decision.type === 'loading') {
    return <LoadingState message="Starting MoneyMate…" />;
  }

  if (decision.type === 'redirect') {
    return <Redirect href={decision.href} />;
  }

  return <LoadingState message="Starting MoneyMate…" />;
}
