import type { ComponentProps } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ProfileScreenView } from '@/features/settings/components/ProfileScreenView';
import { AppError } from '@/utils/errors';

const mockEnv = { appEnv: 'development', isSupabaseConfigured: true };
const mockConstants: { expoConfig: { version: string } | null } = {
  expoConfig: { version: '2.3.4' },
};

jest.mock('@/config/env', () => ({
  env: {
    get appEnv() {
      return mockEnv.appEnv;
    },
    get isSupabaseConfigured() {
      return mockEnv.isSupabaseConfigured;
    },
  },
}));

jest.mock('@/features/notifications/components/NotificationPreferencesCard', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    NotificationPreferencesCard: () => React.createElement(Text, null, 'Notification preferences'),
  };
});

jest.mock('@/features/settings/components/ChangePasswordForm', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');
  return {
    ChangePasswordForm: ({
      email,
      onSuccess,
      onCancel,
    }: {
      email: string;
      onSuccess: () => void;
      onCancel: () => void;
    }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, `Change password form for ${email}`),
        React.createElement(
          Pressable,
          { onPress: onSuccess, accessibilityLabel: 'Form success' },
          React.createElement(Text, null, 'finish'),
        ),
        React.createElement(
          Pressable,
          { onPress: onCancel, accessibilityLabel: 'Form cancel' },
          React.createElement(Text, null, 'cancel'),
        ),
      ),
  };
});

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockConstants.expoConfig;
    },
  },
}));

type ProfileProps = ComponentProps<typeof ProfileScreenView>;

const defaultProps: ProfileProps = {
  email: 'ada@example.com',
  displayName: 'Ada Lovelace',
  currency: 'MYR',
  isAuthenticated: true,
  onSignOut: async () => undefined,
};

async function renderProfile(overrides: Partial<ProfileProps> = {}) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <PaperProvider>
        <ProfileScreenView {...defaultProps} {...overrides} />
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

describe('ProfileScreenView', () => {
  beforeEach(() => {
    mockEnv.appEnv = 'development';
    mockEnv.isSupabaseConfigured = true;
    mockConstants.expoConfig = { version: '2.3.4' };
  });

  describe('header', () => {
    it('shows the initial, name and email', async () => {
      const view = await renderProfile();

      expect(view.getByText('A')).toBeTruthy();
      expect(view.getByText('Ada Lovelace')).toBeTruthy();
      expect(view.getByText('ada@example.com')).toBeTruthy();
    });

    it('uses an upper-case initial from a trimmed, lower-case name', async () => {
      const view = await renderProfile({ displayName: '  grace' });

      expect(view.getByText('G')).toBeTruthy();
    });

    it('falls back to "M" when the name is blank', async () => {
      const view = await renderProfile({ displayName: '   ' });

      expect(view.getByText('M')).toBeTruthy();
    });

    it.each([null, undefined])('hides the email line when email is %s', async (email) => {
      const view = await renderProfile({ email });

      expect(view.queryByText('ada@example.com')).toBeNull();
      expect(view.getByText('Ada Lovelace')).toBeTruthy();
    });
  });

  describe('preferences', () => {
    it('shows the currency and appearance rows', async () => {
      const view = await renderProfile();

      expect(view.getByText('Preferences')).toBeTruthy();
      expect(view.getByText('Currency')).toBeTruthy();
      expect(view.getByText('MYR')).toBeTruthy();
      expect(view.getByText('Appearance')).toBeTruthy();
      expect(view.getByText('Follows system light / dark')).toBeTruthy();
    });

    it('shows notification preferences only for signed-in users', async () => {
      const signedIn = await renderProfile();
      expect(signedIn.getByText('Notification preferences')).toBeTruthy();
      await signedIn.unmount();

      const guest = await renderProfile({ isAuthenticated: false });
      expect(guest.queryByText('Notification preferences')).toBeNull();
    });
  });

  describe('security', () => {
    it('offers to change the password for a signed-in user with an email', async () => {
      const view = await renderProfile();

      expect(view.getByText('Security')).toBeTruthy();
      expect(view.getByLabelText('Change password')).toBeTruthy();
      expect(view.getByText('Update your password while signed in')).toBeTruthy();
    });

    it('hides the security section when signed out', async () => {
      const view = await renderProfile({ isAuthenticated: false });

      expect(view.queryByText('Security')).toBeNull();
      expect(view.queryByLabelText('Change password')).toBeNull();
    });

    it('hides the security section when there is no email', async () => {
      const view = await renderProfile({ email: null });

      expect(view.queryByText('Security')).toBeNull();
    });

    it('opens the change-password form with the user email', async () => {
      const view = await renderProfile();

      await fireEvent.press(view.getByLabelText('Change password'));

      expect(view.getByText('Change password form for ada@example.com')).toBeTruthy();
      expect(view.queryByLabelText('Change password')).toBeNull();
    });

    it('closes the form again when it is cancelled', async () => {
      const view = await renderProfile();
      await fireEvent.press(view.getByLabelText('Change password'));

      await fireEvent.press(view.getByLabelText('Form cancel'));

      expect(view.queryByText('Change password form for ada@example.com')).toBeNull();
      expect(view.getByLabelText('Change password')).toBeTruthy();
    });

    it('closes the form and confirms when the password was updated', async () => {
      const view = await renderProfile();
      await fireEvent.press(view.getByLabelText('Change password'));

      await fireEvent.press(view.getByLabelText('Form success'));

      expect(view.queryByText('Change password form for ada@example.com')).toBeNull();
      expect(await view.findByText('Password updated successfully.')).toBeTruthy();
    });
  });

  describe('about section', () => {
    it('shows the app version in every environment', async () => {
      mockEnv.appEnv = 'production';

      const view = await renderProfile();

      expect(view.getByText('Version')).toBeTruthy();
      expect(view.getByText('2.3.4')).toBeTruthy();
    });

    it('falls back to version 1.0.0 when the config has no version', async () => {
      mockConstants.expoConfig = null;

      const view = await renderProfile();

      expect(view.getByText('1.0.0')).toBeTruthy();
    });

    it('shows developer diagnostics outside production', async () => {
      mockEnv.appEnv = 'preview';

      const view = await renderProfile();

      expect(view.getByText('Environment')).toBeTruthy();
      expect(view.getByText('preview')).toBeTruthy();
      expect(view.getByText('Supabase')).toBeTruthy();
      expect(view.getByText('Configured')).toBeTruthy();
    });

    it('reports when Supabase is not configured', async () => {
      mockEnv.isSupabaseConfigured = false;

      const view = await renderProfile();

      expect(view.getByText('Not configured')).toBeTruthy();
    });

    it('hides developer diagnostics in production', async () => {
      mockEnv.appEnv = 'production';

      const view = await renderProfile();

      expect(view.queryByText('Environment')).toBeNull();
      expect(view.queryByText('Supabase')).toBeNull();
    });
  });

  describe('sign out', () => {
    it('is hidden for signed-out users', async () => {
      const view = await renderProfile({ isAuthenticated: false });

      expect(view.queryByLabelText('Sign out')).toBeNull();
    });

    it('calls onSignOut when pressed', async () => {
      const onSignOut = jest.fn().mockResolvedValue(undefined);
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));

      await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(1));
    });

    it('is disabled while signing out and enabled afterwards', async () => {
      let finish: () => void = () => undefined;
      const onSignOut = jest.fn().mockReturnValue(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      );
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));

      await waitFor(() => expect(view.getByLabelText('Sign out')).toBeDisabled());

      await act(async () => {
        finish();
      });

      await waitFor(() => expect(view.getByLabelText('Sign out')).not.toBeDisabled());
    });

    it('shows the error message when signing out fails', async () => {
      const onSignOut = jest.fn().mockRejectedValue(new AppError('Network is down.'));
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));

      expect(await view.findByText('Network is down.')).toBeTruthy();
      expect(view.getByLabelText('Sign out')).not.toBeDisabled();
    });

    it('falls back to a generic message for an unreadable error', async () => {
      const onSignOut = jest.fn().mockRejectedValue({ code: 'weird' });
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));

      expect(await view.findByText('Unable to sign out.')).toBeTruthy();
    });

    it('hides the previous error when the next attempt succeeds', async () => {
      const onSignOut = jest
        .fn()
        .mockRejectedValueOnce(new AppError('Network is down.'))
        .mockResolvedValueOnce(undefined);
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));
      expect(await view.findByText('Network is down.')).toBeTruthy();

      await fireEvent.press(view.getByLabelText('Sign out'));

      await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(view.queryByText('Network is down.')).toBeNull());
    });
  });

  describe('snackbars', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('dismisses the error message after its timeout', async () => {
      jest.useFakeTimers();
      const onSignOut = jest.fn().mockRejectedValue(new AppError('Network is down.'));
      const view = await renderProfile({ onSignOut });

      await fireEvent.press(view.getByLabelText('Sign out'));
      expect(await view.findByText('Network is down.')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => expect(view.queryByText('Network is down.')).toBeNull());
    });

    it('dismisses the success message after its timeout', async () => {
      jest.useFakeTimers();
      const view = await renderProfile();
      await fireEvent.press(view.getByLabelText('Change password'));
      await fireEvent.press(view.getByLabelText('Form success'));
      expect(await view.findByText('Password updated successfully.')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => expect(view.queryByText('Password updated successfully.')).toBeNull());
    });
  });
});
