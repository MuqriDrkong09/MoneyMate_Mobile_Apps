import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ProfileScreenView } from '@/features/settings/components/ProfileScreenView';

const mockEnv = { appEnv: 'development', isSupabaseConfigured: true };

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

jest.mock('@/features/notifications/components/NotificationPreferencesCard', () => ({
  NotificationPreferencesCard: () => null,
}));

jest.mock('@/features/settings/components/ChangePasswordForm', () => ({
  ChangePasswordForm: () => null,
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '2.3.4' } },
}));

async function renderProfile() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <PaperProvider>
        <ProfileScreenView
          email="ada@example.com"
          displayName="Ada"
          currency="MYR"
          isAuthenticated
          onSignOut={async () => undefined}
        />
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

describe('ProfileScreenView about section', () => {
  beforeEach(() => {
    mockEnv.appEnv = 'development';
    mockEnv.isSupabaseConfigured = true;
  });

  it('shows the app version in every environment', async () => {
    mockEnv.appEnv = 'production';

    const view = await renderProfile();

    expect(view.getByText('Version')).toBeTruthy();
    expect(view.getByText('2.3.4')).toBeTruthy();
  });

  it('shows developer diagnostics outside production', async () => {
    mockEnv.appEnv = 'preview';

    const view = await renderProfile();

    expect(view.getByText('Environment')).toBeTruthy();
    expect(view.getByText('preview')).toBeTruthy();
    expect(view.getByText('Supabase')).toBeTruthy();
    expect(view.getByText('Configured')).toBeTruthy();
  });

  it('hides developer diagnostics in production', async () => {
    mockEnv.appEnv = 'production';

    const view = await renderProfile();

    expect(view.queryByText('Environment')).toBeNull();
    expect(view.queryByText('Supabase')).toBeNull();
  });
});
