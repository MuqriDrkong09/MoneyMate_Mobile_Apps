import { renderHook } from '@testing-library/react-native';

const mockUseQuery = jest.fn();
const mockGetAnalyticsReport = jest.fn();
const mockAuthState: { user: { id: string } | null } = { user: { id: 'user-1' } };
const mockAppState: { currency: 'MYR' } = { currency: 'MYR' };
const mockFilterState = {
  period: 'month' as 'month' | 'year' | 'custom',
  monthKey: '2026-06',
  year: 2026,
  dateFrom: null as string | null,
  dateTo: null as string | null,
};

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/stores/appStore', () => ({
  useAppStore: (selector: (state: typeof mockAppState) => unknown) => selector(mockAppState),
}));

jest.mock('@/features/analytics/stores/analyticsFiltersStore', () => ({
  useAnalyticsFiltersStore: (selector: (state: typeof mockFilterState) => unknown) =>
    selector(mockFilterState),
}));

jest.mock('@/features/analytics/services/analyticsService', () => {
  const actual = jest.requireActual('@/features/analytics/services/analyticsService');
  return {
    ...actual,
    getAnalyticsReport: (...args: unknown[]) => mockGetAnalyticsReport(...args),
  };
});

import { analyticsQueryKeys } from '@/features/analytics/services/analyticsService';
import { useAnalytics } from '@/features/analytics/hooks/useAnalytics';

const queryResult = {
  data: { rangeLabel: 'Jun 2026' },
  isLoading: false,
  isError: false,
  isRefetching: true,
  error: null,
  refetch: jest.fn(),
};

describe('useAnalytics', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockAppState.currency = 'MYR';
    mockFilterState.period = 'month';
    mockFilterState.monthKey = '2026-06';
    mockFilterState.year = 2026;
    mockFilterState.dateFrom = null;
    mockFilterState.dateTo = null;
    mockGetAnalyticsReport.mockReset();
    mockGetAnalyticsReport.mockResolvedValue(queryResult.data);
    mockUseQuery.mockReset();
    mockUseQuery.mockReturnValue(queryResult);
  });

  it('loads the signed-in user report for the current filters', async () => {
    const hook = await renderHook(() => useAnalytics());
    const options = mockUseQuery.mock.calls[0][0] as {
      queryKey: readonly unknown[];
      queryFn: () => Promise<unknown>;
      enabled: boolean;
    };

    expect(options.enabled).toBe(true);
    expect(options.queryKey).toEqual(
      analyticsQueryKeys.report('user-1', hook.result.current.filters),
    );
    await expect(options.queryFn()).resolves.toEqual(queryResult.data);
    expect(mockGetAnalyticsReport).toHaveBeenCalledWith('user-1', {
      period: 'month',
      monthKey: '2026-06',
      year: 2026,
      dateFrom: null,
      dateTo: null,
    });
    expect(hook.result.current).toEqual(
      expect.objectContaining({
        ...queryResult,
        currency: 'MYR',
        filters: {
          period: 'month',
          monthKey: '2026-06',
          year: 2026,
          dateFrom: null,
          dateTo: null,
        },
      }),
    );
  });

  it('keeps the same filters object until a filter value changes', async () => {
    const hook = await renderHook(() => useAnalytics());
    const filters = hook.result.current.filters;

    await hook.rerender(undefined);
    expect(hook.result.current.filters).toBe(filters);

    mockFilterState.period = 'year';
    mockFilterState.dateFrom = '2026-01-01';
    mockFilterState.dateTo = '2026-12-31';
    await hook.rerender(undefined);

    expect(hook.result.current.filters).not.toBe(filters);
    expect(hook.result.current.filters).toEqual({
      period: 'year',
      monthKey: '2026-06',
      year: 2026,
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
    });
    expect(mockUseQuery.mock.lastCall?.[0].queryKey).toEqual(
      analyticsQueryKeys.report('user-1', hook.result.current.filters),
    );
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('does not fetch when there is no user id ($userId)', async ({ user, userId }) => {
    mockAuthState.user = user;
    const hook = await renderHook(() => useAnalytics());
    const options = mockUseQuery.mock.lastCall?.[0] as {
      queryKey: readonly unknown[];
      enabled: boolean;
    };

    expect(options.enabled).toBe(false);
    expect(options.queryKey).toEqual(
      analyticsQueryKeys.report(userId, hook.result.current.filters),
    );
  });
});
