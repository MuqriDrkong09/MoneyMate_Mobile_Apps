import { AUTH_REDIRECT } from '@/constants/app';
import {
  resolveGuestRouteAccess,
  resolveIndexRedirect,
  resolveProtectedRouteAccess,
} from '@/features/auth/utils/authNavigation';

describe('auth navigation helpers', () => {
  describe('resolveIndexRedirect', () => {
    it('shows loading before init', () => {
      expect(
        resolveIndexRedirect({
          isInitialized: false,
          isLoading: true,
          isAuthenticated: false,
          isSupabaseConfigured: true,
        }),
      ).toEqual({ type: 'loading' });
    });

    it('sends authenticated users to tabs', () => {
      expect(
        resolveIndexRedirect({
          isInitialized: true,
          isLoading: false,
          isAuthenticated: true,
          isSupabaseConfigured: true,
        }),
      ).toEqual({ type: 'redirect', href: AUTH_REDIRECT.signedIn });
    });

    it('prioritizes password recovery', () => {
      expect(
        resolveIndexRedirect({
          isInitialized: true,
          isLoading: false,
          isAuthenticated: true,
          isSupabaseConfigured: true,
          isPasswordRecovery: true,
        }),
      ).toEqual({ type: 'redirect', href: '/(auth)/reset-password' });
    });
  });

  describe('resolveProtectedRouteAccess', () => {
    it('blocks unauthenticated users when Supabase is configured', () => {
      expect(
        resolveProtectedRouteAccess({
          isInitialized: true,
          isLoading: false,
          isAuthenticated: false,
          isSupabaseConfigured: true,
        }),
      ).toEqual({ type: 'redirect', href: AUTH_REDIRECT.signedOut });
    });
  });

  describe('resolveGuestRouteAccess', () => {
    it('redirects signed-in users away from guest screens', () => {
      expect(
        resolveGuestRouteAccess({
          isInitialized: true,
          isAuthenticated: true,
        }),
      ).toEqual({ type: 'redirect', href: AUTH_REDIRECT.signedIn });
    });

    it('allows reset password only during recovery', () => {
      expect(
        resolveGuestRouteAccess({
          isInitialized: true,
          isAuthenticated: true,
          isPasswordRecovery: true,
          requirePasswordRecovery: true,
        }),
      ).toEqual({ type: 'allow' });

      expect(
        resolveGuestRouteAccess({
          isInitialized: true,
          isAuthenticated: false,
          isPasswordRecovery: false,
          requirePasswordRecovery: true,
        }),
      ).toEqual({ type: 'redirect', href: '/(auth)/forgot-password' });
    });
  });
});
