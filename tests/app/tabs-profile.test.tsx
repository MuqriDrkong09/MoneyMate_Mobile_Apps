import { render } from '@testing-library/react-native';

import ProfileScreen from '@routes/(tabs)/profile';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

interface ViewProps {
  email?: string | null;
  displayName: string;
  currency: string;
  isAuthenticated: boolean;
  onSignOut: () => Promise<void>;
}

const mockViewProps: ViewProps[] = [];
const mockUseAuth = jest.fn();
const mockUseProfile = jest.fn();
const mockSignOut = jest.fn();

jest.mock('@/features/settings', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    ProfileScreenView: (props: ViewProps) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, 'profile-view');
    },
  };
});

jest.mock('@/features/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('@/features/profile', () => ({
  useProfile: () => mockUseProfile(),
}));

function setAuth(user: unknown, isAuthenticated = true) {
  mockUseAuth.mockReturnValue({ user, signOut: mockSignOut, isAuthenticated });
}

function setProfile(profile: unknown) {
  mockUseProfile.mockReturnValue({ data: profile });
}

function lastProps(): ViewProps {
  const props = mockViewProps.at(-1);
  if (!props) {
    throw new Error('ProfileScreenView was not rendered');
  }
  return props;
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    mockSignOut.mockReset();
    mockUseAuth.mockReset();
    mockUseProfile.mockReset();
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
    setAuth({ email: 'sam@example.com' });
    setProfile(undefined);
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('renders the profile screen view', async () => {
    const view = await render(<ProfileScreen />);

    expect(view.getByText('profile-view')).toBeTruthy();
  });

  describe('display name', () => {
    it('prefers the full name saved in the profile', async () => {
      setAuth({ email: 'sam@example.com', user_metadata: { full_name: 'Auth Name' } });
      setProfile({ full_name: 'Profile Name' });

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('Profile Name');
    });

    it('falls back to the auth metadata name when the profile has none', async () => {
      setAuth({ email: 'sam@example.com', user_metadata: { full_name: 'Auth Name' } });
      setProfile({ full_name: '' });

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('Auth Name');
    });

    it('falls back to the metadata name while the profile is still loading', async () => {
      setAuth({ email: 'sam@example.com', user_metadata: { full_name: 'Auth Name' } });
      setProfile(undefined);

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('Auth Name');
    });

    it('falls back to the full email when there is no name', async () => {
      setAuth({ email: 'sam@example.com', user_metadata: {} });

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('sam@example.com');
    });

    it('falls back to the email when the user has no metadata', async () => {
      setAuth({ email: 'sam@example.com' });

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('sam@example.com');
    });

    it('shows "Guest" when there is no profile name, metadata name or email', async () => {
      setAuth({ user_metadata: {} });

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('Guest');
    });

    it('shows "Guest" when nobody is signed in', async () => {
      setAuth(null, false);

      await render(<ProfileScreen />);

      expect(lastProps().displayName).toBe('Guest');
    });
  });

  describe('currency', () => {
    it('uses the currency saved in the profile', async () => {
      setProfile({ currency: 'USD' });

      await render(<ProfileScreen />);

      expect(lastProps().currency).toBe('USD');
    });

    it('prefers the profile currency over the store currency', async () => {
      useAppStore.setState({ currency: 'EUR' as never });
      setProfile({ currency: 'USD' });

      await render(<ProfileScreen />);

      expect(lastProps().currency).toBe('USD');
    });

    it('falls back to the store currency when the profile has none', async () => {
      useAppStore.setState({ currency: 'EUR' as never });
      setProfile({ full_name: 'Sam' });

      await render(<ProfileScreen />);

      expect(lastProps().currency).toBe('EUR');
    });

    it('uses the default store currency while the profile is loading', async () => {
      setProfile(undefined);

      await render(<ProfileScreen />);

      expect(lastProps().currency).toBe(DEFAULT_CURRENCY);
    });
  });

  describe('account props', () => {
    it('passes the user email', async () => {
      await render(<ProfileScreen />);

      expect(lastProps().email).toBe('sam@example.com');
    });

    it('passes an undefined email when nobody is signed in', async () => {
      setAuth(null, false);

      await render(<ProfileScreen />);

      expect(lastProps().email).toBeUndefined();
    });

    it('passes the authentication state', async () => {
      setAuth({ email: 'sam@example.com' }, true);
      await render(<ProfileScreen />);
      expect(lastProps().isAuthenticated).toBe(true);

      setAuth(null, false);
      await render(<ProfileScreen />);
      expect(lastProps().isAuthenticated).toBe(false);
    });

    it('passes signOut straight through as onSignOut', async () => {
      await render(<ProfileScreen />);

      expect(lastProps().onSignOut).toBe(mockSignOut);
    });
  });
});
