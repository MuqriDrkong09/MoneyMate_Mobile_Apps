import { render } from '@testing-library/react-native';

import AnalyticsScreen from '@routes/(tabs)/analytics';

interface ViewProps {
  currency: string;
  report: unknown;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  onRefresh: () => void;
  onRetry: () => void;
}

const mockViewProps: ViewProps[] = [];
const mockRefetch = jest.fn();
const mockUseAnalytics = jest.fn();

jest.mock('@/features/analytics', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    AnalyticsScreenView: (props: ViewProps) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, 'analytics-view');
    },
  };
});

jest.mock('@/features/analytics/hooks/useAnalytics', () => ({
  useAnalytics: () => mockUseAnalytics(),
}));

function hookResult(overrides: Record<string, unknown> = {}) {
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

function lastProps(): ViewProps {
  const props = mockViewProps.at(-1);
  if (!props) {
    throw new Error('AnalyticsScreenView was not rendered');
  }
  return props;
}

describe('AnalyticsScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    mockRefetch.mockReset();
    mockRefetch.mockResolvedValue(undefined);
    mockUseAnalytics.mockReset();
    mockUseAnalytics.mockReturnValue(hookResult());
  });

  it('renders the analytics screen view', async () => {
    const view = await render(<AnalyticsScreen />);

    expect(view.getByText('analytics-view')).toBeTruthy();
  });

  it('passes the report, currency and status flags from useAnalytics', async () => {
    const report = { totalIncome: 100, totalExpense: 40 };
    const error = new Error('boom');
    mockUseAnalytics.mockReturnValue(
      hookResult({
        data: report,
        currency: 'USD',
        isLoading: true,
        isError: true,
        isRefetching: true,
        error,
      }),
    );

    await render(<AnalyticsScreen />);

    expect(lastProps()).toMatchObject({
      report,
      currency: 'USD',
      isLoading: true,
      isError: true,
      isRefetching: true,
      error,
    });
  });

  it('passes the idle state through unchanged', async () => {
    await render(<AnalyticsScreen />);

    expect(lastProps()).toMatchObject({
      report: undefined,
      currency: 'MYR',
      isLoading: false,
      isError: false,
      isRefetching: false,
      error: null,
    });
  });

  it('refetches when the user pulls to refresh', async () => {
    await render(<AnalyticsScreen />);

    lastProps().onRefresh();

    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('refetches when the user taps retry', async () => {
    await render(<AnalyticsScreen />);

    lastProps().onRetry();

    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('returns nothing from the handlers so they never leak the refetch promise', async () => {
    await render(<AnalyticsScreen />);

    expect(lastProps().onRefresh()).toBeUndefined();
    expect(lastProps().onRetry()).toBeUndefined();
  });

  it('does not refetch on its own when rendered', async () => {
    await render(<AnalyticsScreen />);

    expect(mockRefetch).not.toHaveBeenCalled();
  });
});
