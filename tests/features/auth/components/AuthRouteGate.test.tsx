import { Text } from 'react-native';
import { render } from '@testing-library/react-native';

import { AUTH_REDIRECT } from '@/constants/app';
import { GuestRouteGate, ProtectedRouteGate } from '@/features/auth/components/AuthRouteGate';

const mockAuth = {
  isAuthenticated: false,
  isInitialized: true,
  isLoading: false,
  isPasswordRecovery: false,
};

const mockEnv = {
  configured: true,
};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RedirectText } = require('react-native');

  return {
    Redirect: ({ href }: { href: string }) =>
      React.createElement(RedirectText, { testID: 'redirect' }, href),
  };
});

jest.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

function signedOutForm() {
  return <Text>Sign in form</Text>;
}

describe('GuestRouteGate', () => {
  beforeEach(() => {
    mockAuth.isAuthenticated = false;
    mockAuth.isInitialized = true;
    mockAuth.isLoading = false;
    mockAuth.isPasswordRecovery = false;
  });

  it('shows a session check while auth is starting', async () => {
    mockAuth.isInitialized = false;
    mockAuth.isAuthenticated = true;
    const view = await render(<GuestRouteGate>{signedOutForm()}</GuestRouteGate>);

    expect(view.getByLabelText('Checking session…')).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
    expect(view.queryByTestId('redirect')).toBeNull();
  });

  it('shows the guest screen when the user is signed out', async () => {
    const view = await render(<GuestRouteGate>{signedOutForm()}</GuestRouteGate>);

    expect(view.getByText('Sign in form')).toBeTruthy();
    expect(view.queryByTestId('redirect')).toBeNull();
  });

  it('ignores the loading flag once auth is initialized', async () => {
    mockAuth.isLoading = true;
    const view = await render(<GuestRouteGate>{signedOutForm()}</GuestRouteGate>);

    expect(view.getByText('Sign in form')).toBeTruthy();
  });

  it('sends a signed-in user to the app', async () => {
    mockAuth.isAuthenticated = true;
    const view = await render(<GuestRouteGate>{signedOutForm()}</GuestRouteGate>);

    expect(view.getByText(AUTH_REDIRECT.signedIn)).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
  });

  it('sends a password recovery session to reset password', async () => {
    mockAuth.isPasswordRecovery = true;
    mockAuth.isAuthenticated = true;
    const view = await render(<GuestRouteGate>{signedOutForm()}</GuestRouteGate>);

    expect(view.getByText(AUTH_REDIRECT.resetPassword)).toBeTruthy();
  });

  it('allows the reset screen only during password recovery', async () => {
    mockAuth.isPasswordRecovery = true;
    const view = await render(
      <GuestRouteGate requirePasswordRecovery>{signedOutForm()}</GuestRouteGate>,
    );

    expect(view.getByText('Sign in form')).toBeTruthy();
  });

  it('sends a signed-in user away from the reset screen when recovery is over', async () => {
    mockAuth.isAuthenticated = true;
    const view = await render(
      <GuestRouteGate requirePasswordRecovery>{signedOutForm()}</GuestRouteGate>,
    );

    expect(view.getByText(AUTH_REDIRECT.signedIn)).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
  });

  it('sends a guest away from the reset screen to forgot password', async () => {
    const view = await render(
      <GuestRouteGate requirePasswordRecovery>{signedOutForm()}</GuestRouteGate>,
    );

    expect(view.getByText(AUTH_REDIRECT.forgotPassword)).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
  });
});

describe('ProtectedRouteGate', () => {
  beforeEach(() => {
    mockAuth.isAuthenticated = false;
    mockAuth.isInitialized = true;
    mockAuth.isLoading = false;
    mockAuth.isPasswordRecovery = false;
    mockEnv.configured = true;
  });

  it('shows the default loading state before auth is initialized', async () => {
    mockAuth.isInitialized = false;
    mockAuth.isAuthenticated = true;
    const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

    expect(view.getByLabelText('Loading…')).toBeTruthy();
    expect(view.queryByText('Checking session…')).toBeNull();
    expect(view.queryByText('Sign in form')).toBeNull();
  });

  it('keeps loading while a session request is in progress', async () => {
    mockAuth.isLoading = true;
    mockAuth.isPasswordRecovery = true;
    const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

    expect(view.getByLabelText('Loading…')).toBeTruthy();
    expect(view.queryByTestId('redirect')).toBeNull();
  });

  it('sends a password recovery session to reset password', async () => {
    mockAuth.isPasswordRecovery = true;
    mockAuth.isAuthenticated = true;
    const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

    expect(view.getByText(AUTH_REDIRECT.resetPassword)).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
  });

  it('sends a signed-out user to sign in when Supabase is configured', async () => {
    const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

    expect(view.getByText(AUTH_REDIRECT.signedOut)).toBeTruthy();
    expect(view.queryByText('Sign in form')).toBeNull();
  });

  it('shows the app to a signed-in user', async () => {
    mockAuth.isAuthenticated = true;
    const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

    expect(view.getByText('Sign in form')).toBeTruthy();
    expect(view.queryByTestId('redirect')).toBeNull();
  });

  it.each([false, true])(
    'shows the app without Supabase whether the user is signed in (%s)',
    async (isAuthenticated) => {
      mockEnv.configured = false;
      mockAuth.isAuthenticated = isAuthenticated;
      const view = await render(<ProtectedRouteGate>{signedOutForm()}</ProtectedRouteGate>);

      expect(view.getByText('Sign in form')).toBeTruthy();
      expect(view.queryByTestId('redirect')).toBeNull();
    },
  );
});
