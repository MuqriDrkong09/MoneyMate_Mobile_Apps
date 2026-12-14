import { useAuthStore } from '@/src/features/auth/stores/authStore';

export function useAuth() {
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const errorMessage = useAuthStore((state) => state.errorMessage);
  const signOut = useAuthStore((state) => state.signOut);
  const clearError = useAuthStore((state) => state.clearError);

  return {
    session,
    user,
    isAuthenticated: Boolean(session),
    isLoading,
    isInitialized,
    errorMessage,
    signOut,
    clearError,
  };
}
