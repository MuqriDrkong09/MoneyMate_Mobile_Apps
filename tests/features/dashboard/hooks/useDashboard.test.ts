import { renderHook } from '@testing-library/react-native';

const mockUseQuery = jest.fn();
const mockGetSummary = jest.fn();
const mockAuthState: { user: { id: string } | null } = { user: { id: 'user-1' } };
const mockAppState: { currency: 'MYR' } = { currency: 'MYR' };
const mockUiState = { selectedMonthKey: '2026-12' };

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/stores/appStore', () => ({
  useAppStore: (selector: (state: typeof mockAppState) => unknown) => selector(mockAppState),
}));

jest.mock('@/features/dashboard/stores/dashboardUiStore', () => ({
  useDashboardUiStore: (selector: (state: typeof mockUiState) => unknown) => selector(mockUiState),
}));

jest.mock('@/features/dashboard/services/dashboardService', () => {
  const actual = jest.requireActual('@/features/dashboard/services/dashboardService');
  return {
    ...actual,
    getDashboardSummary: (...args: unknown[]) => mockGetSummary(...args),
  };
});

import { dashboardQueryKeys } from '@/features/dashboard/services/dashboardService';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';

const summary = { monthLabel: 'December 2026' };
const queryResult = {
  data: summary,
  isLoading: false,
  isError: false,
  isRefetching: true,
  error: null,
  refetch: jest.fn(),
};

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

describe('useDashboard', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockAppState.currency = 'MYR';
    mockUiState.selectedMonthKey = '2026-12';
    mockGetSummary.mockReset();
    mockGetSummary.mockResolvedValue(summary);
    mockUseQuery.mockReset();
    mockUseQuery.mockReturnValue(queryResult);
  });

  it('loads the signed-in dashboard for the selected month and currency', async () => {
    const hook = await renderHook(() => useDashboard());

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: dashboardQueryKeys.summary('user-1', '2026-12'),
      }),
    );
    await expect(lastQuery().queryFn()).resolves.toBe(summary);
    expect(mockGetSummary).toHaveBeenCalledWith({
      userId: 'user-1',
      monthKey: '2026-12',
      currency: 'MYR',
    });
    expect(hook.result.current).toEqual(
      expect.objectContaining({
        ...queryResult,
        selectedMonthKey: '2026-12',
        currency: 'MYR',
      }),
    );

    mockUiState.selectedMonthKey = '2026-11';
    await hook.rerender(undefined);

    expect(hook.result.current.selectedMonthKey).toBe('2026-11');
    expect(lastQuery().queryKey).toEqual(dashboardQueryKeys.summary('user-1', '2026-11'));
    await lastQuery().queryFn();
    expect(mockGetSummary).toHaveBeenCalledWith({
      userId: 'user-1',
      monthKey: '2026-11',
      currency: 'MYR',
    });
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('does not fetch a dashboard without a user id ($userId)', async ({ user, userId }) => {
    mockAuthState.user = user;
    const hook = await renderHook(() => useDashboard());

    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(dashboardQueryKeys.summary(userId, '2026-12'));
    expect(hook.result.current.currency).toBe('MYR');

    await lastQuery().queryFn();
    expect(mockGetSummary).toHaveBeenCalledWith({
      userId,
      monthKey: '2026-12',
      currency: 'MYR',
    });
  });
});
