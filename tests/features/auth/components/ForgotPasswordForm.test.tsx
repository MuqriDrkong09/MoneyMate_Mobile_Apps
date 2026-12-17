import type { ReactNode } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';
import { AppError } from '@/utils/errors';

const mockEnv = { configured: true };
const mockRequestPasswordReset = jest.fn();
const mockLinks: { href: unknown }[] = [];

const RESET_SENT =
  'If an account exists for that email, we sent a reset link. Open the link on this device to choose a new password.';

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  requestPasswordReset: (...args: unknown[]) => mockRequestPasswordReset(...args),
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
        <ForgotPasswordForm />
      </PaperProvider>
    </SafeAreaProvider>,
  );

  return {
    view,
    async fill(email: string) {
      await fireEvent.changeText(view.getByLabelText('Email'), email);
    },
    async submit() {
      await fireEvent.press(view.getByLabelText('Send reset link'));
    },
  };
}

describe('ForgotPasswordForm', () => {
  beforeEach(() => {
    mockEnv.configured = true;
    mockRequestPasswordReset.mockReset();
    mockRequestPasswordReset.mockResolvedValue(undefined);
    mockLinks.length = 0;
  });

  it('shows the reset instructions, email field, and sign-in link', async () => {
    const { view } = await renderForm();
    const email = view.getByLabelText('Email');

    expect(view.getByText('Forgot password')).toBeTruthy();
    expect(view.getByText('Enter your email and we will send a reset link')).toBeTruthy();
    expect(email.props.keyboardType).toBe('email-address');
    expect(email.props.textContentType).toBe('emailAddress');
    expect(email.props.autoCapitalize).toBe('none');
    expect(view.getByText('Remembered it?')).toBeTruthy();
    expect(view.getByLabelText('Back to sign in')).toBeTruthy();
    expect(mockLinks).toContainEqual({ href: '/(auth)/sign-in' });
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();
  });

  it('asks for a valid email and does not send a reset', async () => {
    const { view, submit, fill } = await renderForm();

    await submit();

    expect(await view.findByText('Enter a valid email address')).toBeTruthy();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();

    await fill('not-an-email');
    await submit();

    expect(view.getByText('Enter a valid email address')).toBeTruthy();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();
  });

  it('explains that Supabase is not configured', async () => {
    mockEnv.configured = false;
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com');
    await submit();

    expect(await view.findByText('Supabase is not configured. Check your .env file.')).toBeTruthy();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();
    expect(view.getByLabelText('Send reset link')).not.toBeDisabled();
  });

  it('sends a trimmed email and shows the confirmation', async () => {
    const { view, fill, submit } = await renderForm();

    await fill('  ada@example.com  ');
    await submit();

    expect(await view.findByText(RESET_SENT)).toBeTruthy();
    expect(mockRequestPasswordReset).toHaveBeenCalledTimes(1);
    expect(mockRequestPasswordReset).toHaveBeenCalledWith('ada@example.com');
    expect(view.getByLabelText('Send reset link')).not.toBeDisabled();
  });

  it('shows a service error and a fallback when the error has no message', async () => {
    mockRequestPasswordReset.mockRejectedValueOnce(new AppError('Reset is unavailable.'));
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com');
    await submit();

    expect(await view.findByText('Reset is unavailable.')).toBeTruthy();
    expect(view.queryByText(RESET_SENT)).toBeNull();

    mockRequestPasswordReset.mockRejectedValueOnce(new Error('   '));
    await submit();

    expect(await view.findByText('Unable to send password reset email.')).toBeTruthy();
    expect(view.queryByText('Reset is unavailable.')).toBeNull();
    expect(view.queryByText(RESET_SENT)).toBeNull();
  });

  it('clears the previous message when the next request starts', async () => {
    let resolveRequest: (value?: void) => void = () => undefined;
    mockRequestPasswordReset
      .mockRejectedValueOnce(new AppError('Reset is unavailable.'))
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
      );
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com');
    await submit();
    expect(await view.findByText('Reset is unavailable.')).toBeTruthy();

    await submit();

    await waitFor(() => {
      expect(view.getByLabelText('Send reset link')).toBeDisabled();
    });
    expect(view.queryByText('Reset is unavailable.')).toBeNull();

    resolveRequest();

    expect(await view.findByText(RESET_SENT)).toBeTruthy();
    await waitFor(() => {
      expect(view.getByLabelText('Send reset link')).not.toBeDisabled();
    });
  });

  it('dismisses the error and the confirmation', async () => {
    mockRequestPasswordReset.mockRejectedValueOnce(new AppError('Reset is unavailable.'));
    const { view, fill, submit } = await renderForm();

    await fill('ada@example.com');
    await submit();
    expect(await view.findByText('Reset is unavailable.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss error'));
    expect(view.queryByText('Reset is unavailable.')).toBeNull();

    mockRequestPasswordReset.mockResolvedValueOnce(undefined);
    await submit();
    expect(await view.findByText(RESET_SENT)).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss info'));
    expect(view.queryByText(RESET_SENT)).toBeNull();
  });
});
