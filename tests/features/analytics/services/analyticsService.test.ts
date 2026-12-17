const mockFinanceConfig = { live: false, latency: 0 };
const mockCalculate = jest.fn();
const mockListTransactions = jest.fn();
const mockListBudgets = jest.fn();
const mockListMockTransactions = jest.fn();
const mockListMockBudgets = jest.fn();

jest.mock('@/features/finance/config', () => ({
  get USE_LIVE_FINANCE_DATA() {
    return mockFinanceConfig.live;
  },
  get FINANCE_MOCK_LATENCY_MS() {
    return mockFinanceConfig.latency;
  },
}));

jest.mock('@/features/analytics/utils/calculateAnalytics', () => ({
  calculateAnalyticsReport: (...args: unknown[]) => mockCalculate(...args),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  listTransactions: (...args: unknown[]) => mockListTransactions(...args),
}));

jest.mock('@/services/supabase/budgetRepository', () => ({
  listBudgets: (...args: unknown[]) => mockListBudgets(...args),
}));

jest.mock('@/features/finance/mockFinanceRepository', () => ({
  listMockTransactions: () => mockListMockTransactions(),
  listMockBudgets: () => mockListMockBudgets(),
}));

import { AppError } from '@/utils/errors';
import type { AnalyticsFilters } from '@/features/analytics/types';
import {
  analyticsQueryKeys,
  getAnalyticsReport,
} from '@/features/analytics/services/analyticsService';

const filters: AnalyticsFilters = {
  period: 'month',
  monthKey: '2026-06',
  year: 2026,
  dateFrom: null,
  dateTo: null,
};

const report = { rangeLabel: 'Jun 2026' };

describe('analyticsService', () => {
  beforeEach(() => {
    mockFinanceConfig.live = false;
    mockFinanceConfig.latency = 0;
    mockCalculate.mockReset();
    mockCalculate.mockReturnValue(report);
    mockListTransactions.mockReset();
    mockListBudgets.mockReset();
    mockListMockTransactions.mockReset();
    mockListMockTransactions.mockReturnValue([{ id: 'mock-tx' }]);
    mockListMockBudgets.mockReset();
    mockListMockBudgets.mockReturnValue([{ id: 'mock-budget' }]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('builds report query keys from the user and every filter', () => {
    expect(analyticsQueryKeys.all).toEqual(['analytics']);
    expect(analyticsQueryKeys.report('user-1', filters)).toEqual([
      'analytics',
      'report',
      'user-1',
      'month',
      '2026-06',
      2026,
      null,
      null,
    ]);

    const custom = analyticsQueryKeys.report('user-2', {
      ...filters,
      period: 'custom',
      dateFrom: '2026-06-01',
      dateTo: '2026-06-15',
    });
    expect(custom).toEqual([
      'analytics',
      'report',
      'user-2',
      'custom',
      '2026-06',
      2026,
      '2026-06-01',
      '2026-06-15',
    ]);
    expect(analyticsQueryKeys.report('user-1', filters)).not.toBe(
      analyticsQueryKeys.report('user-1', filters),
    );
  });

  it('calculates a report from mock finance data after the mock latency', async () => {
    jest.useFakeTimers();
    mockFinanceConfig.latency = 25;
    let settled = false;

    const pending = getAnalyticsReport('user-1', filters).then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();

    expect(settled).toBe(false);
    expect(mockCalculate).not.toHaveBeenCalled();
    expect(mockListTransactions).not.toHaveBeenCalled();
    expect(mockListBudgets).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(25);
    await expect(pending).resolves.toBe(report);
    expect(mockListMockTransactions).toHaveBeenCalledTimes(1);
    expect(mockListMockBudgets).toHaveBeenCalledTimes(1);
    expect(mockCalculate).toHaveBeenCalledWith({
      transactions: [{ id: 'mock-tx' }],
      budgets: [{ id: 'mock-budget' }],
      filters,
    });
  });

  it('calculates a report from the live transaction and budget rows', async () => {
    mockFinanceConfig.live = true;
    mockListTransactions.mockResolvedValue([{ id: 'live-tx' }]);
    mockListBudgets.mockResolvedValue([{ id: 'live-budget' }]);

    await expect(getAnalyticsReport('user-9', filters)).resolves.toBe(report);

    expect(mockListTransactions).toHaveBeenCalledWith('user-9');
    expect(mockListBudgets).toHaveBeenCalledWith('user-9');
    expect(mockListMockTransactions).not.toHaveBeenCalled();
    expect(mockListMockBudgets).not.toHaveBeenCalled();
    expect(mockCalculate).toHaveBeenCalledWith({
      transactions: [{ id: 'live-tx' }],
      budgets: [{ id: 'live-budget' }],
      filters,
    });
  });

  it('preserves an AppError thrown while loading', async () => {
    const error = new AppError('Session expired', 'DB_UNAUTHORIZED');
    mockCalculate.mockImplementation(() => {
      throw error;
    });

    await expect(getAnalyticsReport('user-1', filters)).rejects.toBe(error);
  });

  it('wraps other failures with the analytics fallback', async () => {
    mockFinanceConfig.live = true;
    mockListTransactions.mockRejectedValue(new Error('   '));
    mockListBudgets.mockResolvedValue([]);

    await expect(getAnalyticsReport('user-1', filters)).rejects.toEqual(
      expect.objectContaining({
        name: 'AppError',
        message: 'Unable to load analytics.',
        code: undefined,
      }),
    );

    mockListTransactions.mockRejectedValue('offline');
    await expect(getAnalyticsReport('user-1', filters)).rejects.toEqual(
      expect.objectContaining({ name: 'AppError', message: 'offline' }),
    );
  });
});
