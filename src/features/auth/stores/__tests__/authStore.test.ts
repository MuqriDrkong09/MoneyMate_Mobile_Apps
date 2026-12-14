const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();
const mockSignOut = jest.fn();
const mockOnAuthStateChange = jest.fn();

jest.mock('@/config/env', () => ({
  env: {
    isSupabaseConfigured: true,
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
});
