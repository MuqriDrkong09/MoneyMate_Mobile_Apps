import { Redirect } from 'expo-router';
import { type ReactNode } from 'react';

import { LoadingState } from '@/components/common';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  resolveGuestRouteAccess,
  resolveProtectedRouteAccess,
} from '@/features/auth/utils/authNavigation';

interface GuestRouteGateProps {
  children: ReactNode;
  requirePasswordRecovery?: boolean;
}

export function GuestRouteGate({
  children,
  requirePasswordRecovery = false,
}: GuestRouteGateProps) {
  const { isAuthenticated, isInitialized, isPasswordRecovery } = useAuth();
  const decision = resolveGuestRouteAccess({
    isInitialized,
    isAuthenticated,
    isPasswordRecovery,
    requirePasswordRecovery,
  });

  if (decision.type === 'loading') {
    return <LoadingState message="Checking session…" />;
  }

  if (decision.type === 'redirect') {
    return <Redirect href={decision.href} />;
  }

  return children;
}

interface ProtectedRouteGateProps {
  children: ReactNode;
}

export function ProtectedRouteGate({ children }: ProtectedRouteGateProps) {
  const { isAuthenticated, isInitialized, isLoading, isPasswordRecovery } = useAuth();
  const decision = resolveProtectedRouteAccess({
    isInitialized,
    isLoading,
    isAuthenticated,
    isSupabaseConfigured: env.isSupabaseConfigured,
    isPasswordRecovery,
  });

  if (decision.type === 'loading') {
    return <LoadingState />;
  }

  if (decision.type === 'redirect') {
    return <Redirect href={decision.href} />;
  }

  return children;
}
