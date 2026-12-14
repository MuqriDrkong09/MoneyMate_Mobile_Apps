import { Redirect } from 'expo-router';

import { LoadingState } from '@/components/common';
import { AUTH_REDIRECT } from '@/constants/app';
import { useAuth } from '@/features/auth';
import { env } from '@/config/env';

export default function IndexScreen() {
  const { isAuthenticated, isInitialized, isLoading } = useAuth();

  if (!isInitialized || isLoading) {
    return <LoadingState message="Starting MoneyMate…" />;
  }

  if (!env.isSupabaseConfigured) {
    return <Redirect href={AUTH_REDIRECT.signedIn} />;
  }

  if (isAuthenticated) {
    return <Redirect href={AUTH_REDIRECT.signedIn} />;
  }

  return <Redirect href={AUTH_REDIRECT.signedOut} />;
}
