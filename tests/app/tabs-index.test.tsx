import { render } from '@testing-library/react-native';

import HomeScreen from '@routes/(tabs)/index';

interface ViewProps {
  displayName: string;
  currency: string;
  summary: unknown;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  onRefresh: () => void;
  onRetry: () => void;
}

const mockViewProps: ViewProps[] = [];
const mockRefetch = jest.fn();
const mockUseAuth = jest.fn();
const mockUseDashboard = jest.fn();

jest.mock('@/features/dashboard', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    HomeScreenView: (props: ViewProps) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, 'home-view');
    },
  };
});

jest.mock('@/features/dashboard/hooks/useDashboard', () => ({
  useDashboard: () => mockUseDashboard(),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

function dashboardResult(overrides: Record<string, unknown> = {}) {
  return {
    data: undefined,
    currency: 'MYR',
    isLoading: false,
    isError: false,
    isRefetching: false,
    error: null,
    refetch: mockRefetch,
    ...overrides,
  };
}

function authResult(user: unknown) {
  return { user };
}

function lastProps(): ViewProps {
  const props = mockViewProps.at(-1);
  if (!props) {
    throw new Error('HomeScreenView was not rendered');
  }
  return props;
}

async function renderWithUser(user: unknown): Promise<string> {
  mockUseAuth.mockReturnValue(authResult(user));
  await render(<HomeScreen />);
  return lastProps().displayName;
}

describe('HomeScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    mockRefetch.mockReset();
    mockRefetch.mockResolvedValue(undefined);
    mockUseDashboard.mockReset();
    mockUseDashboard.mockReturnValue(dashboardResult());
    mockUseAuth.mockReset();
    mockUseAuth.mockReturnValue(authResult({ email: 'sam@example.com' }));
  });

  it('renders the home screen view', async () => {
    const view = await render(<HomeScreen />);

    expect(view.getByText('home-view')).toBeTruthy();
  });

  describe('display name', () => {
    it('prefers the full name from the profile metadata', async () => {
      const name = await renderWithUser({
        email: 'sam@example.com',
        user_metadata: { full_name: 'Samantha Lee' },
      });

      expect(name).toBe('Samantha Lee');
    });

    it('falls back to the part of the email before the @ when the full name is empty', async () => {
      const name = await renderWithUser({
        email: 'sam@example.com',
        user_metadata: { full_name: '' },
      });

      expect(name).toBe('sam');
    });

    it('falls back to the email name when there is no full name', async () => {
      expect(await renderWithUser({ email: 'sam@example.com', user_metadata: {} })).toBe('sam');
    });

    it('falls back to the email name when there is no metadata at all', async () => {
      expect(await renderWithUser({ email: 'sam.lee@example.com' })).toBe('sam.lee');
    });

    it('uses the whole email when it has no @', async () => {
      expect(await renderWithUser({ email: 'sam' })).toBe('sam');
    });

    it('says "there" when the user has neither a name nor an email', async () => {
      expect(await renderWithUser({ user_metadata: {} })).toBe('there');
      expect(await renderWithUser({ email: '', user_metadata: { full_name: '' } })).toBe('there');
    });

    it('says "there" when the email has nothing before the @', async () => {
      expect(await renderWithUser({ email: '@example.com' })).toBe('there');
    });

    it('says "there" when there is no signed-in user', async () => {
      expect(await renderWithUser(null)).toBe('there');
      expect(await renderWithUser(undefined)).toBe('there');
    });
  });

  it('passes the summary, currency and status flags from useDashboard', async () => {
    const summary = { balance: 1200, income: 2000, expense: 800 };
    const error = new Error('boom');
    mockUseDashboard.mockReturnValue(
      dashboardResult({
        data: summary,
        currency: 'USD',
        isLoading: true,
        isError: true,
        isRefetching: true,
        error,
      }),
    );

    await render(<HomeScreen />);

    expect(lastProps()).toMatchObject({
      summary,
      currency: 'USD',
      isLoading: true,
      isError: true,
      isRefetching: true,
      error,
    });
  });

  it('passes the idle state through unchanged', async () => {
    await render(<HomeScreen />);

    expect(lastProps()).toMatchObject({
      summary: undefined,
      currency: 'MYR',
      isLoading: false,
      isError: false,
      isRefetching: false,
      error: null,
    });
  });

  it('refetches when the user pulls to refresh', async () => {
    await render(<HomeScreen />);

    lastProps().onRefresh();

    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('refetches when the user taps retry', async () => {
    await render(<HomeScreen />);

    lastProps().onRetry();

    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('returns nothing from the handlers so they never leak the refetch promise', async () => {
    await render(<HomeScreen />);

    expect(lastProps().onRefresh()).toBeUndefined();
    expect(lastProps().onRetry()).toBeUndefined();
  });

  it('does not refetch on its own when rendered', async () => {
    await render(<HomeScreen />);

    expect(mockRefetch).not.toHaveBeenCalled();
  });
});
