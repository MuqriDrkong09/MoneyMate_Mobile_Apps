import { AUTH_REDIRECT } from '@/constants/app';

export type AuthRouteDecision =
  | { type: 'loading' }
  | {
      type: 'redirect';
      href:
        | typeof AUTH_REDIRECT.signedIn
        | typeof AUTH_REDIRECT.signedOut
        | '/(auth)/reset-password'
        | '/(auth)/forgot-password';
    }
  | { type: 'allow' };

interface ResolveIndexRedirectInput {
  isInitialized: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSupabaseConfigured: boolean;
  isPasswordRecovery?: boolean;
}

/** Decide where the root index should send the user. */
export function resolveIndexRedirect({
  isInitialized,
  isLoading,
  isAuthenticated,
  isSupabaseConfigured,
  isPasswordRecovery = false,
}: ResolveIndexRedirectInput): AuthRouteDecision {
  if (!isInitialized || isLoading) {
    return { type: 'loading' };
  }

  if (isPasswordRecovery) {
    return { type: 'redirect', href: '/(auth)/reset-password' };
  }

  if (!isSupabaseConfigured) {
    return { type: 'redirect', href: AUTH_REDIRECT.signedIn };
  }

  if (isAuthenticated) {
    return { type: 'redirect', href: AUTH_REDIRECT.signedIn };
  }

  return { type: 'redirect', href: AUTH_REDIRECT.signedOut };
}

interface ResolveProtectedRouteInput {
  isInitialized: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSupabaseConfigured: boolean;
  isPasswordRecovery?: boolean;
}

/** Guard for authenticated app areas (tabs). */
export function resolveProtectedRouteAccess({
  isInitialized,
  isLoading,
  isAuthenticated,
  isSupabaseConfigured,
  isPasswordRecovery = false,
}: ResolveProtectedRouteInput): AuthRouteDecision {
  if (!isInitialized || isLoading) {
    return { type: 'loading' };
  }

  if (isPasswordRecovery) {
    return { type: 'redirect', href: '/(auth)/reset-password' };
  }

  if (isSupabaseConfigured && !isAuthenticated) {
    return { type: 'redirect', href: AUTH_REDIRECT.signedOut };
  }

  return { type: 'allow' };
}

interface ResolveGuestRouteInput {
  isInitialized: boolean;
  isAuthenticated: boolean;
  isPasswordRecovery?: boolean;
  /** Reset-password screen: only after opening the email recovery link. */
  requirePasswordRecovery?: boolean;
}

/** Guest-only screens (sign-in / sign-up / forgot). */
export function resolveGuestRouteAccess({
  isInitialized,
  isAuthenticated,
  isPasswordRecovery = false,
  requirePasswordRecovery = false,
}: ResolveGuestRouteInput): AuthRouteDecision {
  if (!isInitialized) {
    return { type: 'loading' };
  }

  if (requirePasswordRecovery) {
    if (isPasswordRecovery) {
      return { type: 'allow' };
    }
    if (isAuthenticated) {
      return { type: 'redirect', href: AUTH_REDIRECT.signedIn };
    }
    return { type: 'redirect', href: '/(auth)/forgot-password' };
  }

  if (isPasswordRecovery) {
    return { type: 'redirect', href: '/(auth)/reset-password' };
  }

  if (isAuthenticated) {
    return { type: 'redirect', href: AUTH_REDIRECT.signedIn };
  }

  return { type: 'allow' };
}
