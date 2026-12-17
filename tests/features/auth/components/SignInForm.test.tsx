import type { ReactNode } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { APP_NAME } from '@/constants/app';
import { SignInForm } from '@/features/auth/components/SignInForm';
import { AppError } from '@/utils/errors';

const mockEnv = { configured: true };
const mockSignIn = jest.fn();
const mockLinks: { href: unknown }[] = [];

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
}));

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  return {
    Link: ({ href, children }: { href: unknown; children?: ReactNode }) => {
      mockLinks.push({ href });
      return React.createElement(React.Fragment, null, children);
    },
  };
});

jest.mock('@/features/auth/components/AuthFeedback', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');

  return {
    AuthFeedback: ({
      errorMessage,
      onDismissError,
    }: {
      errorMessage?: string | null;
      onDismissError?: () => void;
    }) =>
      React.createElement(
        React.Fragment,
        null,
        errorMessage ? React.createElement(Text, null, errorMessage) : null,
        React.createElement(Pressable, {
          accessibilityLabel: 'Dismiss error',
          onPress: onDismissError,
        }),
      ),
  };
});

async function renderForm() {
  const view = await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <PaperProvider>
        <SignInForm />
      </PaperProvider>
    </SafeAreaProvider>,
  );

  return {
    view,
    async fill(email: string, password: string) {
      await fireEvent.changeText(view.getByLabelText('Email'), email);
      await fireEvent.changeText(view.getByLabelText('Password'), password);
    },
    async submit() {
      await fireEvent.press(view.getByLabelText('Sign in'));
    },
  };
}

describe('SignInForm', () => {
  beforeEach(() => {
    mockEnv.configured = true;
    mockSignIn.mockReset();
    mockSignIn.mockResolvedValue(undefined);
    mockLinks.length = 0;
  });

  it('shows the app name, credentials, and account links', async () => {
    const { view } = await renderForm();
    const email = view.getByLabelText('Email');

    expect(view.getByText(APP_NAME)).toBeTruthy();
    expect(view.getByText('Sign in to track your finances')).toBeTruthy();
    expect(email.props.keyboardType).toBe('email-address');
    expect(email.props.textContentType).toBe('emailAddress');
    expect(view.getByLabelText('Password').props.secureTextEntry).toBe(true);
    expect(view.getByLabelText('Forgot password')).toBeTruthy();
    expect(view.getByText('Forgot password?')).toBeTruthy();
    expect(view.getByText('New here?')).toBeTruthy();
    expect(view.getByLabelText('Create an account')).toBeTruthy();
    expect(mockLinks).toEqual(
      expect.arrayContaining([{ href: '/(auth)/forgot-password' }, { href: '/(auth)/sign-up' }]),
    );
  });

  it('requires a valid email and a password of at least 8 characters', async () => {
    const { view, fill, submit } = await renderForm();

    await submit();

    expect(await view.findByText('Enter a valid email address')).toBeTruthy();
    expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();

    await fill('not-an-email', 'short');
    await submit();

    expect(view.getByText('Enter a valid email address')).toBeTruthy();
    expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('explains that Supabase is not configured', async () => {
    mockEnv.configured = false;
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com', 'password-1');
    await submit();

    expect(await view.findByText('Supabase is not configured. Check your .env file.')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(view.getByLabelText('Sign in')).not.toBeDisabled();
  });

  it('signs in with the trimmed email and the typed password', async () => {
    const { view, fill, submit } = await renderForm();

    await fill('  ada@example.com  ', 'password-1');
    await submit();

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith({
        email: 'ada@example.com',
        password: 'password-1',
      });
    });
    expect(view.queryByText('Unable to sign in.')).toBeNull();
    expect(view.getByLabelText('Sign in')).not.toBeDisabled();
    expect(view.getByLabelText('Password')).toHaveDisplayValue('password-1');
  });

  it('shows a service error and a fallback when the error has no message', async () => {
    mockSignIn.mockRejectedValueOnce(new AppError('Email or password is incorrect.'));
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com', 'password-1');
    await submit();

    expect(await view.findByText('Email or password is incorrect.')).toBeTruthy();
    expect(view.getByLabelText('Email')).toHaveDisplayValue('ada@example.com');

    mockSignIn.mockRejectedValueOnce(new Error('   '));
    await submit();

    expect(await view.findByText('Unable to sign in.')).toBeTruthy();
    expect(view.queryByText('Email or password is incorrect.')).toBeNull();
  });

  it('clears the error and disables sign in while the request is in flight', async () => {
    let resolveRequest: (value?: void) => void = () => undefined;
    mockSignIn
      .mockRejectedValueOnce(new AppError('Email or password is incorrect.'))
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
      );
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com', 'password-1');
    await submit();
    expect(await view.findByText('Email or password is incorrect.')).toBeTruthy();

    await submit();

    await waitFor(() => {
      expect(view.getByLabelText('Sign in')).toBeDisabled();
    });
    expect(view.queryByText('Email or password is incorrect.')).toBeNull();

    resolveRequest();

    await waitFor(() => {
      expect(view.getByLabelText('Sign in')).not.toBeDisabled();
    });
    expect(mockSignIn).toHaveBeenCalledTimes(2);
  });

  it('dismisses the error', async () => {
    mockSignIn.mockRejectedValueOnce(new AppError('Email or password is incorrect.'));
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com', 'password-1');
    await submit();
    expect(await view.findByText('Email or password is incorrect.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss error'));

    expect(view.queryByText('Email or password is incorrect.')).toBeNull();
  });
});
