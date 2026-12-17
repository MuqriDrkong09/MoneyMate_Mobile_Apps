const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();
const mockSignOut = jest.fn();
const mockOnAuthStateChange = jest.fn();
const mockEnv = { configured: true };

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  getSession: (...args: unknown[]) => mockGetSession(...args),
  refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (...args: unknown[]) => mockOnAuthStateChange(...args),
    },
  },
}));

import { __resetAuthListenerForTests, useAuthStore } from '@/features/auth/stores/authStore';

describe('authStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.configured = true;
    __resetAuthListenerForTests();
    useAuthStore.setState({
      session: null,
      user: null,
      isLoading: true,
      isInitialized: false,
      isPasswordRecovery: false,
      errorMessage: null,
    });
    mockOnAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } });
  });

  it('loads a valid session on initialize', async () => {
    const session = {
      access_token: 'a',
      refresh_token: 'b',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'user-1', email: 'a@b.com' },
    };
    mockGetSession.mockResolvedValue(session);

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().session).toBeTruthy();
    expect(useAuthStore.getState().session).toEqual(session);
    expect(useAuthStore.getState().isInitialized).toBe(true);
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(mockOnAuthStateChange).toHaveBeenCalled();
  });

  it('refreshes an expired session', async () => {
    const expired = {
      access_token: 'old',
      refresh_token: 'r',
      expires_at: Math.floor(Date.now() / 1000) - 10,
      user: { id: 'user-1' },
    };
    const refreshed = {
      access_token: 'new',
      refresh_token: 'r2',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'user-1' },
    };
    mockGetSession.mockResolvedValue(expired);
    mockRefreshSession.mockResolvedValue(refreshed);

    await useAuthStore.getState().initialize();

    expect(mockRefreshSession).toHaveBeenCalled();
    expect(useAuthStore.getState().session).toEqual(refreshed);
  });

  it('clears state when refresh fails for expired session', async () => {
    mockGetSession.mockResolvedValue({
      access_token: 'old',
      refresh_token: 'r',
      expires_at: Math.floor(Date.now() / 1000) - 10,
      user: { id: 'user-1' },
    });
    mockRefreshSession.mockRejectedValue(new Error('expired'));

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().errorMessage).toMatch(/expired/i);
  });

  it('signs out and clears session', async () => {
    useAuthStore.setState({
      session: { access_token: 'a' } as never,
      user: { id: '1' } as never,
      isInitialized: true,
      isLoading: false,
    });
    mockSignOut.mockResolvedValue(undefined);

    await useAuthStore.getState().signOut();

    expect(mockSignOut).toHaveBeenCalled();
    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
  });

  it('marks password recovery from auth events', async () => {
    mockGetSession.mockResolvedValue(null);
    let listener: ((event: string, session: unknown) => void) | undefined;
    mockOnAuthStateChange.mockImplementation((cb) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    });

    await useAuthStore.getState().initialize();
    listener?.('PASSWORD_RECOVERY', { access_token: 'x', user: { id: '1' } });

    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(useAuthStore.getState().session).toBeTruthy();
  });

  it('does nothing when auth is already initialized', async () => {
    useAuthStore.setState({ isInitialized: true, isLoading: false, errorMessage: 'keep' });

    await useAuthStore.getState().initialize();

    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockOnAuthStateChange).not.toHaveBeenCalled();
    expect(useAuthStore.getState().errorMessage).toBe('keep');
  });

  it('stops initialization when Supabase is not configured', async () => {
    mockEnv.configured = false;

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState()).toEqual(
      expect.objectContaining({
        session: null,
        user: null,
        isLoading: false,
        isInitialized: true,
        isPasswordRecovery: false,
        errorMessage: 'Supabase is not configured.',
      }),
    );
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockOnAuthStateChange).not.toHaveBeenCalled();
  });

  it('keeps a session that has no expiry and attaches the listener once', async () => {
    const session = { access_token: 'open', user: { id: 'user-1' } };
    mockGetSession.mockResolvedValue(session);

    await useAuthStore.getState().initialize();
    useAuthStore.setState({ isInitialized: false });
    await useAuthStore.getState().initialize();

    expect(mockGetSession).toHaveBeenCalledTimes(2);
    expect(mockRefreshSession).not.toHaveBeenCalled();
    expect(mockOnAuthStateChange).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().session).toEqual(session);
    expect(useAuthStore.getState().user).toEqual({ id: 'user-1' });
    expect(useAuthStore.getState().errorMessage).toBeNull();
  });

  it('stores the initialization error and skips the listener', async () => {
    useAuthStore.setState({ isPasswordRecovery: true });
    mockGetSession.mockRejectedValueOnce(new Error('Auth is offline'));

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState()).toEqual(
      expect.objectContaining({
        session: null,
        user: null,
        isLoading: false,
        isInitialized: true,
        isPasswordRecovery: false,
        errorMessage: 'Auth is offline',
      }),
    );
    expect(mockOnAuthStateChange).not.toHaveBeenCalled();

    __resetAuthListenerForTests();
    useAuthStore.setState({ isInitialized: false });
    mockGetSession.mockRejectedValueOnce({ code: 'unknown' });
    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().errorMessage).toBe('Failed to initialize auth.');
  });

  it('replaces, clears, and preserves recovery across auth events', async () => {
    mockGetSession.mockResolvedValue(null);
    let listener: ((event: string, session: unknown) => void) | undefined;
    mockOnAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    });

    await useAuthStore.getState().initialize();
    const emit = (event: string, session: unknown) => {
      if (!listener) {
        throw new Error('Auth listener was not registered');
      }
      listener(event, session);
    };

    useAuthStore.setState({ errorMessage: 'old', isPasswordRecovery: true });
    emit('TOKEN_REFRESHED', { access_token: 'refreshed', user: { id: 'user-1' } });
    expect(useAuthStore.getState().session).toEqual({
      access_token: 'refreshed',
      user: { id: 'user-1' },
    });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(useAuthStore.getState().errorMessage).toBeNull();

    emit('SIGNED_IN', { access_token: 'signed', user: { id: 'user-2' } });
    expect(useAuthStore.getState().user).toEqual({ id: 'user-2' });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);

    emit('USER_UPDATED', { access_token: 'updated', user: null });
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);

    emit('INITIAL_SESSION', { access_token: 'initial', user: { id: 'user-3' } });
    expect(useAuthStore.getState().session).toEqual({
      access_token: 'initial',
      user: { id: 'user-3' },
    });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);

    emit('SIGNED_OUT', { access_token: 'ignored' });
    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    expect(useAuthStore.getState().errorMessage).toBeNull();
  });

  it('sets and clears the session without the other auth flags', () => {
    useAuthStore.getState().setPasswordRecovery(true);
    useAuthStore.getState().setSession({
      access_token: 'direct',
      user: { id: 'user-4' },
    } as never);

    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(useAuthStore.getState().user).toEqual({ id: 'user-4' });

    useAuthStore.getState().setSession(null);
    useAuthStore.getState().setPasswordRecovery(false);

    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
  });

  it('clears a stored error', () => {
    useAuthStore.setState({ errorMessage: 'Try again' });

    useAuthStore.getState().clearError();

    expect(useAuthStore.getState().errorMessage).toBeNull();
  });

  it('keeps the session and rethrows when sign out fails', async () => {
    useAuthStore.setState({
      session: { access_token: 'a' } as never,
      user: { id: '1' } as never,
      isInitialized: true,
      isLoading: false,
      errorMessage: 'previous',
    });
    mockSignOut.mockRejectedValueOnce(new Error('   '));

    await expect(useAuthStore.getState().signOut()).rejects.toThrow('   ');

    expect(useAuthStore.getState().session).toEqual({ access_token: 'a' });
    expect(useAuthStore.getState().user).toEqual({ id: '1' });
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().errorMessage).toBe('Failed to sign out.');
  });

  it('replaces an expired session from the refresh handler', async () => {
    const refreshed = { access_token: 'new', user: { id: 'user-5' } };
    useAuthStore.setState({
      session: { access_token: 'old' } as never,
      isPasswordRecovery: true,
      errorMessage: 'stale',
    });
    mockRefreshSession.mockResolvedValue(refreshed);

    await useAuthStore.getState().handleExpiredSession();

    expect(useAuthStore.getState().session).toEqual(refreshed);
    expect(useAuthStore.getState().user).toEqual({ id: 'user-5' });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    expect(useAuthStore.getState().errorMessage).toBeNull();
    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it('clears the session when a refresh from the expiry handler fails', async () => {
    useAuthStore.setState({
      session: { access_token: 'old', user: { id: 'user-5' } } as never,
      user: { id: 'user-5' } as never,
      isPasswordRecovery: true,
    });
    mockRefreshSession.mockRejectedValue(new Error('refresh failed'));

    await useAuthStore.getState().handleExpiredSession();

    expect(useAuthStore.getState().session).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    expect(useAuthStore.getState().errorMessage).toBe(
      'Your session has expired. Please sign in again.',
    );
  });
});
