import { useAuthStore } from '@/features/auth/stores/authStore';

export function useAuth() {
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const isPasswordRecovery = useAuthStore((state) => state.isPasswordRecovery);
  const errorMessage = useAuthStore((state) => state.errorMessage);
  const signOut = useAuthStore((state) => state.signOut);
  const clearError = useAuthStore((state) => state.clearError);
  const setPasswordRecovery = useAuthStore((state) => state.setPasswordRecovery);
  const handleExpiredSession = useAuthStore((state) => state.handleExpiredSession);

  return {
    session,
    user,
    isAuthenticated: Boolean(session),
    isLoading,
    isInitialized,
    isPasswordRecovery,
    errorMessage,
    signOut,
    clearError,
    setPasswordRecovery,
    handleExpiredSession,
  };
}
