import type { ReactNode } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SignUpForm } from '@/features/auth/components/SignUpForm';
import { AppError } from '@/utils/errors';

const mockEnv = { configured: true };
const mockSignUp = jest.fn();
const mockLinks: { href: unknown }[] = [];

const CONFIRM_EMAIL = 'Account created. Check your email to confirm, then sign in.';

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  signUpWithPassword: (...args: unknown[]) => mockSignUp(...args),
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
      infoMessage,
      onDismissError,
      onDismissInfo,
    }: {
      errorMessage?: string | null;
      infoMessage?: string | null;
      onDismissError?: () => void;
      onDismissInfo?: () => void;
    }) =>
      React.createElement(
        React.Fragment,
        null,
        errorMessage ? React.createElement(Text, null, errorMessage) : null,
        infoMessage ? React.createElement(Text, null, infoMessage) : null,
        React.createElement(Pressable, {
          accessibilityLabel: 'Dismiss error',
          onPress: onDismissError,
        }),
        React.createElement(Pressable, {
          accessibilityLabel: 'Dismiss info',
          onPress: onDismissInfo,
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
        <SignUpForm />
      </PaperProvider>
    </SafeAreaProvider>,
  );

  return {
    view,
    async fill(fullName: string, email: string, password: string, confirmPassword = password) {
      await fireEvent.changeText(view.getByLabelText('Full name'), fullName);
      await fireEvent.changeText(view.getByLabelText('Email'), email);
      await fireEvent.changeText(view.getByLabelText('Password'), password);
      await fireEvent.changeText(view.getByLabelText('Confirm password'), confirmPassword);
    },
    async submit() {
      await fireEvent.press(view.getByLabelText('Create account'));
    },
  };
}

describe('SignUpForm', () => {
  beforeEach(() => {
    mockEnv.configured = true;
    mockSignUp.mockReset();
    mockSignUp.mockResolvedValue({ session: { user: { id: 'user-1' } } });
    mockLinks.length = 0;
  });

  it('shows the account fields and the sign-in link', async () => {
    const { view } = await renderForm();

    expect(view.getAllByText('Create account').length).toBeGreaterThan(0);
    expect(view.getByText('Start tracking your money in MYR')).toBeTruthy();
    expect(view.getByLabelText('Full name').props.autoCapitalize).toBe('words');
    expect(view.getByLabelText('Full name').props.textContentType).toBe('name');
    expect(view.getByLabelText('Email').props.keyboardType).toBe('email-address');
    expect(view.getByLabelText('Email').props.textContentType).toBe('emailAddress');
    expect(view.getByLabelText('Password').props.secureTextEntry).toBe(true);
    expect(view.getByLabelText('Password').props.textContentType).toBe('newPassword');
    expect(view.getByLabelText('Confirm password').props.textContentType).toBe('newPassword');
    expect(view.getByText('Already have an account?')).toBeTruthy();
    expect(view.getByLabelText('Sign in')).toBeTruthy();
    expect(mockLinks).toContainEqual({ href: '/(auth)/sign-in' });
  });

  it('requires a name, email, and matching password before creating an account', async () => {
    const { view, fill, submit } = await renderForm();

    await submit();

    expect(await view.findByText('Enter your name')).toBeTruthy();
    expect(view.getByText('Enter a valid email address')).toBeTruthy();
    expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
    expect(view.getByText('Confirm your password')).toBeTruthy();
    expect(mockSignUp).not.toHaveBeenCalled();

    await fill('A', 'not-an-email', 'short', 'short');
    await submit();

    expect(view.getByText('Enter your name')).toBeTruthy();
    expect(view.getByText('Enter a valid email address')).toBeTruthy();
    expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
    expect(mockSignUp).not.toHaveBeenCalled();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1', 'password-2');
    await submit();

    expect(await view.findByText('Passwords do not match')).toBeTruthy();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('explains that Supabase is not configured', async () => {
    mockEnv.configured = false;
    const { view, fill, submit } = await renderForm();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1');
    await submit();

    expect(await view.findByText('Supabase is not configured. Check your .env file.')).toBeTruthy();
    expect(mockSignUp).not.toHaveBeenCalled();
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();
    expect(view.getByLabelText('Create account')).not.toBeDisabled();
  });

  it('creates an account with the trimmed name and email when a session is returned', async () => {
    const { view, fill, submit } = await renderForm();

    await fill('  Ada Lovelace  ', '  ada@example.com  ', 'password-1');
    await submit();

    await waitFor(() => {
      expect(mockSignUp).toHaveBeenCalledWith({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'password-1',
      });
    });
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();
    expect(view.queryByText('Unable to create account.')).toBeNull();
    expect(view.getByLabelText('Create account')).not.toBeDisabled();
  });

  it('asks the user to confirm their email when signup does not return a session', async () => {
    mockSignUp.mockResolvedValue({ session: null });
    const { view, fill, submit } = await renderForm();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1');
    await submit();

    expect(await view.findByText(CONFIRM_EMAIL)).toBeTruthy();
    expect(view.getByLabelText('Create account')).not.toBeDisabled();
  });

  it('shows a service error and a fallback when the error has no message', async () => {
    mockSignUp.mockRejectedValueOnce(new AppError('This email is already registered.'));
    const { view, fill, submit } = await renderForm();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1');
    await submit();

    expect(await view.findByText('This email is already registered.')).toBeTruthy();
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();
    expect(view.getByLabelText('Full name')).toHaveDisplayValue('Ada Lovelace');

    mockSignUp.mockRejectedValueOnce(new Error('   '));
    await submit();

    expect(await view.findByText('Unable to create account.')).toBeTruthy();
    expect(view.queryByText('This email is already registered.')).toBeNull();
  });

  it('clears the previous message and disables the button while creating an account', async () => {
    let resolveRequest: (value?: unknown) => void = () => undefined;
    mockSignUp.mockResolvedValueOnce({ session: null }).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    const { view, fill, submit } = await renderForm();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1');
    await submit();
    expect(await view.findByText(CONFIRM_EMAIL)).toBeTruthy();

    await submit();

    await waitFor(() => {
      expect(view.getByLabelText('Create account')).toBeDisabled();
    });
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();

    resolveRequest({ session: { user: { id: 'user-1' } } });

    await waitFor(() => {
      expect(view.getByLabelText('Create account')).not.toBeDisabled();
    });
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();
    expect(mockSignUp).toHaveBeenCalledTimes(2);
  });

  it('dismisses the error and the confirmation', async () => {
    mockSignUp.mockRejectedValueOnce(new AppError('This email is already registered.'));
    const { view, fill, submit } = await renderForm();

    await fill('Ada Lovelace', 'ada@example.com', 'password-1');
    await submit();
    expect(await view.findByText('This email is already registered.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss error'));
    expect(view.queryByText('This email is already registered.')).toBeNull();

    mockSignUp.mockResolvedValueOnce({ session: null });
    await submit();
    expect(await view.findByText(CONFIRM_EMAIL)).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss info'));
    expect(view.queryByText(CONFIRM_EMAIL)).toBeNull();
  });
});
