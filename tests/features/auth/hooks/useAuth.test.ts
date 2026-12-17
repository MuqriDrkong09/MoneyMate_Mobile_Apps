import { act, renderHook } from '@testing-library/react-native';

import { useAuth } from '@/features/auth/hooks/useAuth';
import { useAuthStore } from '@/features/auth/stores/authStore';

const session = {
  access_token: 'access',
  refresh_token: 'refresh',
  user: { id: 'user-1', email: 'ada@example.com' },
};

describe('useAuth', () => {
  beforeEach(() => {
    useAuthStore.setState({
      session: null,
      user: null,
      isLoading: false,
      isInitialized: true,
      isPasswordRecovery: false,
      errorMessage: null,
    });
  });

  it('reports a signed-out user and the store actions', async () => {
    const hook = await renderHook(() => useAuth());
    const state = useAuthStore.getState();

    expect(hook.result.current.session).toBeNull();
    expect(hook.result.current.user).toBeNull();
    expect(hook.result.current.isAuthenticated).toBe(false);
    expect(hook.result.current.isLoading).toBe(false);
    expect(hook.result.current.isInitialized).toBe(true);
    expect(hook.result.current.isPasswordRecovery).toBe(false);
    expect(hook.result.current.errorMessage).toBeNull();
    expect(hook.result.current.signOut).toBe(state.signOut);
    expect(hook.result.current.clearError).toBe(state.clearError);
    expect(hook.result.current.setPasswordRecovery).toBe(state.setPasswordRecovery);
    expect(hook.result.current.handleExpiredSession).toBe(state.handleExpiredSession);
  });

  it('treats a session as authenticated even when the user is missing', async () => {
    useAuthStore.setState({
      session: { ...session, user: null } as never,
      user: null,
    });
    const hook = await renderHook(() => useAuth());

    expect(hook.result.current.isAuthenticated).toBe(true);
    expect(hook.result.current.session).toEqual(
      expect.objectContaining({ access_token: 'access' }),
    );
    expect(hook.result.current.user).toBeNull();
  });

  it('stays signed out when a user is stored without a session', async () => {
    useAuthStore.setState({
      session: null,
      user: session.user as never,
      isLoading: true,
      isInitialized: false,
      isPasswordRecovery: true,
      errorMessage: 'Session expired',
    });
    const hook = await renderHook(() => useAuth());

    expect(hook.result.current.isAuthenticated).toBe(false);
    expect(hook.result.current.user).toEqual(session.user);
    expect(hook.result.current.isLoading).toBe(true);
    expect(hook.result.current.isInitialized).toBe(false);
    expect(hook.result.current.isPasswordRecovery).toBe(true);
    expect(hook.result.current.errorMessage).toBe('Session expired');
  });

  it('follows store updates from the returned actions', async () => {
    useAuthStore.setState({
      session: session as never,
      user: session.user as never,
      errorMessage: 'Try again',
      isPasswordRecovery: true,
    });
    const hook = await renderHook(() => useAuth());

    expect(hook.result.current.isAuthenticated).toBe(true);
    expect(hook.result.current.user).toEqual(session.user);

    await act(async () => {
      hook.result.current.clearError();
      hook.result.current.setPasswordRecovery(false);
    });

    expect(hook.result.current.errorMessage).toBeNull();
    expect(hook.result.current.isPasswordRecovery).toBe(false);
    expect(hook.result.current.isAuthenticated).toBe(true);
    expect(useAuthStore.getState().errorMessage).toBeNull();
  });
});
