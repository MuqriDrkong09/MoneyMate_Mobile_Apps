import { renderHook, waitFor } from '@testing-library/react-native';

import { useAuthDeepLink } from '@/features/auth/hooks/useAuthDeepLink';
import { useAuthStore } from '@/features/auth/stores/authStore';

const mockEnv = { configured: true };
const mockSetSessionFromTokens = jest.fn();
const mockVerifyRecoveryTokenHash = jest.fn();
const mockReplace = jest.fn();

let mockInitialUrl: string | null = null;
const mockListeners: {
  event: string;
  handler: (event: { url: string }) => void;
  remove: jest.Mock;
}[] = [];

const recoveredSession = {
  access_token: 'access',
  refresh_token: 'refresh',
  user: { id: 'user-1' },
};

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  setSessionFromTokens: (...args: unknown[]) => mockSetSessionFromTokens(...args),
  verifyRecoveryTokenHash: (...args: unknown[]) => mockVerifyRecoveryTokenHash(...args),
  getSession: jest.fn(),
  refreshSession: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('@/services/supabase', () => ({
  supabase: {},
}));

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockReplace(...args),
  },
}));

jest.mock('expo-linking', () => ({
  getInitialURL: () => Promise.resolve(mockInitialUrl),
  addEventListener: (event: string, handler: (event: { url: string }) => void) => {
    const remove = jest.fn();
    mockListeners.push({ event, handler, remove });
    return { remove };
  },
  parse: (url: string) => {
    const queryIndex = url.indexOf('?');
    const query = queryIndex >= 0 ? url.slice(queryIndex + 1) : '';
    const queryParams: Record<string, string> = {};
    if (query) {
      for (const part of query.split('&')) {
        const [key, value = ''] = part.split('=');
        queryParams[key] = value;
      }
    }
    return { queryParams };
  },
}));

function openUrl(url: string) {
  const listener = mockListeners.find((item) => item.event === 'url');
  if (!listener) {
    throw new Error('Auth deep link listener was not registered');
  }
  listener.handler({ url });
}

describe('useAuthDeepLink', () => {
  beforeEach(() => {
    mockEnv.configured = true;
    mockInitialUrl = null;
    mockListeners.length = 0;
    mockSetSessionFromTokens.mockReset();
    mockVerifyRecoveryTokenHash.mockReset();
    mockReplace.mockReset();
    mockSetSessionFromTokens.mockResolvedValue(recoveredSession);
    mockVerifyRecoveryTokenHash.mockResolvedValue(recoveredSession);
    useAuthStore.setState({
      session: null,
      user: null,
      isLoading: false,
      isInitialized: true,
      isPasswordRecovery: false,
      errorMessage: null,
    });
  });

  it('ignores an empty launch url and removes the listener on cleanup', async () => {
    mockInitialUrl = '';
    const hook = await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(mockListeners).toEqual([expect.objectContaining({ event: 'url' })]);
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();
    expect(mockVerifyRecoveryTokenHash).not.toHaveBeenCalled();

    await hook.unmount();

    expect(mockListeners[0]?.remove).toHaveBeenCalledTimes(1);
  });

  it('ignores a recovery link when Supabase is not configured', async () => {
    mockEnv.configured = false;
    mockInitialUrl = 'moneymate://reset#access_token=access&refresh_token=refresh&type=recovery';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(mockListeners).toHaveLength(1);
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
  });

  it('stores a decoded error from the callback and does not open a session', async () => {
    mockInitialUrl = 'moneymate://reset?error_description=Email+link%20expired%2Bnow';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(useAuthStore.getState().errorMessage).toBe('Email link expired+now');
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('reads the error param when no error description is present', async () => {
    mockInitialUrl = 'moneymate://reset?error=Access+denied';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(useAuthStore.getState().errorMessage).toBe('Access denied');
    });
  });

  it('opens the reset screen from access and refresh tokens', async () => {
    mockInitialUrl =
      'moneymate://reset#access_token=access&refresh_token=refresh&type=recovery&token_hash=ignored';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/(auth)/reset-password');
    });
    expect(mockSetSessionFromTokens).toHaveBeenCalledWith('access', 'refresh');
    expect(mockVerifyRecoveryTokenHash).not.toHaveBeenCalled();
    expect(useAuthStore.getState().session).toEqual(recoveredSession);
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(useAuthStore.getState().user).toEqual({ id: 'user-1' });
  });

  it('opens the reset screen from a recovery token hash', async () => {
    mockInitialUrl = 'moneymate://reset?token=hash-1&type=recovery';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(mockVerifyRecoveryTokenHash).toHaveBeenCalledWith('hash-1');
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/reset-password');
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(useAuthStore.getState().session).toEqual(recoveredSession);
  });

  it('ignores links that are not a complete recovery callback', async () => {
    mockInitialUrl = 'moneymate://reset#access_token=access&refresh_token=refresh&type=signup';
    const hook = await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(mockListeners).toHaveLength(1);
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();

    openUrl('moneymate://reset#access_token=access&type=recovery');
    await waitFor(() => {
      expect(mockListeners[0]?.handler).toBeDefined();
    });
    expect(mockSetSessionFromTokens).not.toHaveBeenCalled();
    expect(mockVerifyRecoveryTokenHash).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    await hook.unmount();
  });

  it('handles a recovery link that arrives after launch', async () => {
    mockInitialUrl = null;
    await renderHook(() => useAuthDeepLink());
    await waitFor(() => {
      expect(mockListeners).toHaveLength(1);
    });

    openUrl('moneymate://reset?token_hash=hash-2&type=recovery');

    await waitFor(() => {
      expect(mockVerifyRecoveryTokenHash).toHaveBeenCalledWith('hash-2');
    });
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/reset-password');
  });

  it('stores the error message when opening the reset link fails', async () => {
    mockSetSessionFromTokens.mockRejectedValue(new Error('Token expired'));
    mockInitialUrl = 'moneymate://reset#access_token=access&refresh_token=refresh&type=recovery';
    await renderHook(() => useAuthDeepLink());

    await waitFor(() => {
      expect(useAuthStore.getState().errorMessage).toBe('Token expired');
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);

    mockVerifyRecoveryTokenHash.mockRejectedValueOnce('nope');
    openUrl('moneymate://reset?token_hash=hash-3&type=recovery');

    await waitFor(() => {
      expect(useAuthStore.getState().errorMessage).toBe(
        'Unable to open password reset link. Request a new one.',
      );
    });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
  });
});
