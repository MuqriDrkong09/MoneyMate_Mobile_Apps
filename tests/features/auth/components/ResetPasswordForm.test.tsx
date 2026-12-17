import type { ReactNode } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AUTH_REDIRECT } from '@/constants/app';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { AppError } from '@/utils/errors';

const mockEnv = { configured: true };
const mockUpdatePassword = jest.fn();
const mockReplace = jest.fn();
const mockLinks: { href: unknown }[] = [];

jest.mock('@/config/env', () => ({
  env: {
    get isSupabaseConfigured() {
      return mockEnv.configured;
    },
  },
}));

jest.mock('@/features/auth/services/authService', () => ({
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
  getSession: jest.fn(),
  refreshSession: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('@/services/supabase', () => ({
  supabase: {},
}));

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  return {
    router: {
      replace: (...args: unknown[]) => mockReplace(...args),
    },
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
        <ResetPasswordForm />
      </PaperProvider>
    </SafeAreaProvider>,
  );

  return {
    view,
    async fill(password: string, confirmPassword: string) {
      await fireEvent.changeText(view.getByLabelText('New password'), password);
      await fireEvent.changeText(view.getByLabelText('Confirm new password'), confirmPassword);
    },
    async submit() {
      await fireEvent.press(view.getByLabelText('Update password'));
    },
  };
}

describe('ResetPasswordForm', () => {
  beforeEach(() => {
    mockEnv.configured = true;
    mockUpdatePassword.mockReset();
    mockUpdatePassword.mockResolvedValue(undefined);
    mockReplace.mockReset();
    mockLinks.length = 0;
    useAuthStore.setState({ isPasswordRecovery: true });
  });

  it('shows both password fields and a link to request a new reset', async () => {
    const { view } = await renderForm();

    expect(view.getByText('Choose a new password')).toBeTruthy();
    expect(
      view.getByText('Your reset link was verified. Set a new password to continue.'),
    ).toBeTruthy();
    expect(view.getByLabelText('New password').props.textContentType).toBe('newPassword');
    expect(view.getByLabelText('Confirm new password').props.textContentType).toBe('newPassword');
    expect(view.getByLabelText('New password').props.secureTextEntry).toBe(true);
    expect(view.getByText('Need a new link?')).toBeTruthy();
    expect(view.getByLabelText('Request a new reset link')).toBeTruthy();
    expect(mockLinks).toContainEqual({ href: '/(auth)/forgot-password' });
  });

  it('requires a matching password of at least 8 characters', async () => {
    const { view, fill, submit } = await renderForm();

    await submit();

    expect(await view.findByText('Password must be at least 8 characters')).toBeTruthy();
    expect(view.getByText('Confirm your password')).toBeTruthy();
    expect(mockUpdatePassword).not.toHaveBeenCalled();

    await fill('short', 'short');
    await submit();

    expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
    expect(mockUpdatePassword).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);

    await fill('password-1', 'password-2');
    await submit();

    expect(await view.findByText('Passwords do not match')).toBeTruthy();
    expect(mockUpdatePassword).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('explains that Supabase is not configured', async () => {
    mockEnv.configured = false;
    const { view, fill, submit } = await renderForm();

    await fill('password-1', 'password-1');
    await submit();

    expect(await view.findByText('Supabase is not configured. Check your .env file.')).toBeTruthy();
    expect(mockUpdatePassword).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(view.getByLabelText('Update password')).not.toBeDisabled();
  });

  it('updates the password, ends recovery, and opens the app', async () => {
    const { view, fill, submit } = await renderForm();

    await fill('password-1', 'password-1');
    await submit();

    await waitFor(() => {
      expect(mockUpdatePassword).toHaveBeenCalledWith('password-1');
    });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    expect(mockReplace).toHaveBeenCalledWith(AUTH_REDIRECT.signedIn);
    expect(view.queryByText('Unable to update password.')).toBeNull();
    expect(view.getByLabelText('Update password')).not.toBeDisabled();
  });

  it('shows a service error and a fallback when the error has no message', async () => {
    mockUpdatePassword.mockRejectedValueOnce(new AppError('The reset link expired.'));
    const { view, fill, submit } = await renderForm();

    await fill('password-1', 'password-1');
    await submit();

    expect(await view.findByText('The reset link expired.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(view.getByLabelText('New password')).toHaveDisplayValue('password-1');

    mockUpdatePassword.mockRejectedValueOnce(new Error('   '));
    await submit();

    expect(await view.findByText('Unable to update password.')).toBeTruthy();
    expect(view.queryByText('The reset link expired.')).toBeNull();
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
  });

  it('waits to leave recovery until the update succeeds', async () => {
    let resolveRequest: (value?: void) => void = () => undefined;
    mockUpdatePassword.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRequest = resolve;
      }),
    );
    const { view, fill, submit } = await renderForm();

    await fill('password-1', 'password-1');
    await submit();

    await waitFor(() => {
      expect(view.getByLabelText('Update password')).toBeDisabled();
    });
    expect(useAuthStore.getState().isPasswordRecovery).toBe(true);
    expect(mockReplace).not.toHaveBeenCalled();

    resolveRequest();

    await waitFor(() => {
      expect(useAuthStore.getState().isPasswordRecovery).toBe(false);
    });
    expect(mockReplace).toHaveBeenCalledWith(AUTH_REDIRECT.signedIn);
    expect(view.getByLabelText('Update password')).not.toBeDisabled();
  });

  it('dismisses the error', async () => {
    mockUpdatePassword.mockRejectedValueOnce(new AppError('The reset link expired.'));
    const { view, fill, submit } = await renderForm();

    await fill('password-1', 'password-1');
    await submit();
    expect(await view.findByText('The reset link expired.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Dismiss error'));

    expect(view.queryByText('The reset link expired.')).toBeNull();
  });
});
