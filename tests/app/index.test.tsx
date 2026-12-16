import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import IndexScreen from '@routes/index';

interface MockAuthState {
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  isPasswordRecovery: boolean;
}

const mockUseAuth = jest.fn<MockAuthState, []>();
const mockEnv = { isSupabaseConfigured: true };
const mockRedirect = jest.fn();
const mockResolveOverride = jest.fn();

jest.mock('expo-router', () => ({
  Redirect: (props: { href: string }) => {
    mockRedirect(props);
    return null;
  },
}));

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.isSupabaseConfigured;
    },
  },
}));

jest.mock('@/features/auth', () => {
  const actual = jest.requireActual('@/features/auth/utils/authNavigation');

  return {
    useAuth: () => mockUseAuth(),
    // Uses the real resolver unless a test supplies an override decision.
    resolveIndexRedirect: (input: unknown) => {
      const override = mockResolveOverride() as unknown;
      return override ?? actual.resolveIndexRedirect(input);
    },
  };
});

const STARTING_MESSAGE = 'Starting MoneyMate…';

function authState(overrides: Partial<MockAuthState> = {}): MockAuthState {
  return {
    isAuthenticated: false,
    isInitialized: true,
    isLoading: false,
    isPasswordRecovery: false,
    ...overrides,
  };
}

async function renderIndex() {
  return render(
    <PaperProvider>
      <IndexScreen />
    </PaperProvider>,
  );
}

describe('IndexScreen', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    mockResolveOverride.mockReset();
    mockEnv.isSupabaseConfigured = true;
    mockUseAuth.mockReturnValue(authState());
  });

  it('shows the loading state while auth is not initialized', async () => {
    mockUseAuth.mockReturnValue(authState({ isInitialized: false }));

    const view = await renderIndex();

    expect(view.getByText(STARTING_MESSAGE)).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('shows the loading state while auth is loading', async () => {
    mockUseAuth.mockReturnValue(authState({ isLoading: true }));

    const view = await renderIndex();

    expect(view.getByText(STARTING_MESSAGE)).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('redirects signed-in users to the tabs', async () => {
    mockUseAuth.mockReturnValue(authState({ isAuthenticated: true }));

    await renderIndex();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(tabs)' });
  });

  it('redirects signed-out users to sign in', async () => {
    await renderIndex();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(auth)/sign-in' });
  });

  it('sends users to the tabs when Supabase is not configured', async () => {
    mockEnv.isSupabaseConfigured = false;

    await renderIndex();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(tabs)' });
  });

  it('redirects to reset password during password recovery', async () => {
    mockUseAuth.mockReturnValue(authState({ isAuthenticated: true, isPasswordRecovery: true }));

    await renderIndex();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/(auth)/reset-password' });
  });

  it('falls back to the loading state when the decision is "allow"', async () => {
    mockResolveOverride.mockReturnValue({ type: 'allow' });

    const view = await renderIndex();

    expect(view.getByText(STARTING_MESSAGE)).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
