const mockFinanceConfig = { live: false, latency: 0 };
const mockOnline = jest.fn();
const mockOfflineError = jest.fn();
const mockRead = jest.fn();
const mockSave = jest.fn();
const mockCalculate = jest.fn();
const mockListTransactions = jest.fn();
const mockListBudgets = jest.fn();
const mockListMockTransactions = jest.fn();
const mockListMockBudgets = jest.fn();
const mockMapTx = jest.fn();
const mockMapBudget = jest.fn();

jest.mock('@/features/finance/config', () => ({
  get USE_LIVE_FINANCE_DATA() {
    return mockFinanceConfig.live;
  },
  get FINANCE_MOCK_LATENCY_MS() {
    return mockFinanceConfig.latency;
  },
}));

jest.mock('@/features/offline/network', () => ({
  isDeviceOnline: () => mockOnline(),
  isLikelyOfflineError: (error: unknown) => mockOfflineError(error),
}));

jest.mock('@/features/offline/persistence', () => ({
  readDashboardCache: (...args: unknown[]) => mockRead(...args),
  saveDashboardCache: (...args: unknown[]) => mockSave(...args),
}));

jest.mock('@/features/dashboard/utils/calculateDashboard', () => ({
  calculateDashboardSummary: (...args: unknown[]) => mockCalculate(...args),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  listTransactions: (...args: unknown[]) => mockListTransactions(...args),
}));

jest.mock('@/services/supabase/budgetRepository', () => ({
  listBudgets: (...args: unknown[]) => mockListBudgets(...args),
}));

jest.mock('@/features/finance/mockFinanceRepository', () => ({
  listMockTransactions: (...args: unknown[]) => mockListMockTransactions(...args),
  listMockBudgets: (...args: unknown[]) => mockListMockBudgets(...args),
  mapMoneyTransactionToFinanceRecord: (row: unknown) => mockMapTx(row),
  mapMoneyBudgetToFinanceRecord: (row: unknown) => mockMapBudget(row),
}));

import { DEFAULT_CURRENCY } from '@/constants/app';
import {
  dashboardQueryKeys,
  getDashboardSummary,
} from '@/features/dashboard/services/dashboardService';
import { AppError } from '@/utils/errors';
import { parseMonthKey, toMonthKey } from '@/utils/date';

const summary = { monthLabel: 'December 2026' };
const cached = { monthLabel: 'Cached June' };
const tx = { id: 'tx-1' };
const budget = { id: 'b1' };
const frozenNow = new Date(2026, 11, 18, 9, 30, 0);

describe('dashboardService', () => {
  beforeEach(() => {
    mockFinanceConfig.live = false;
    mockFinanceConfig.latency = 0;
    mockOnline.mockReset();
    mockOnline.mockResolvedValue(true);
    mockOfflineError.mockReset();
    mockOfflineError.mockReturnValue(false);
    mockRead.mockReset();
    mockRead.mockResolvedValue(null);
    mockSave.mockReset();
    mockSave.mockResolvedValue(undefined);
    mockCalculate.mockReset();
    mockCalculate.mockReturnValue(summary);
    mockListTransactions.mockReset();
    mockListBudgets.mockReset();
    mockListMockTransactions.mockReset();
    mockListMockTransactions.mockReturnValue([tx]);
    mockListMockBudgets.mockReset();
    mockListMockBudgets.mockReturnValue([budget]);
    mockMapTx.mockReset();
    mockMapTx.mockImplementation((row: unknown) => ({ mappedTx: row }));
    mockMapBudget.mockReset();
    mockMapBudget.mockImplementation((row: unknown) => ({ mappedBudget: row }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('builds dashboard query keys from the user and month', () => {
    expect(dashboardQueryKeys.all).toEqual(['dashboard']);
    expect(dashboardQueryKeys.summary('user-1', '2026-12')).toEqual([
      'dashboard',
      'summary',
      'user-1',
      '2026-12',
    ]);
    expect(dashboardQueryKeys.summary('', '')).toEqual(['dashboard', 'summary', '', '']);
    expect(dashboardQueryKeys.all).toBe(dashboardQueryKeys.all);
    expect(dashboardQueryKeys.summary('user-1', '2026-12')).not.toBe(
      dashboardQueryKeys.summary('user-1', '2026-12'),
    );
  });

  it('builds a mock summary after the mock latency', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(frozenNow);
    mockFinanceConfig.latency = 25;
    let settled = false;

    const pending = getDashboardSummary({ userId: 'user-1' }).then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();

    expect(settled).toBe(false);
    expect(mockCalculate).not.toHaveBeenCalled();
    expect(mockListTransactions).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(25);
    await expect(pending).resolves.toBe(summary);
    expect(mockListMockTransactions).toHaveBeenCalledTimes(1);
    expect(mockListMockBudgets).toHaveBeenCalledTimes(1);
    expect(mockCalculate).toHaveBeenCalledWith({
      transactions: [{ mappedTx: tx }],
      budgets: [{ mappedBudget: budget }],
      monthDate: frozenNow,
      currency: DEFAULT_CURRENCY,
    });
    expect(mockSave).not.toHaveBeenCalled();

    jest.useRealTimers();
    mockFinanceConfig.latency = 0;
    await expect(
      getDashboardSummary({ userId: 'user-1', monthKey: '2026-06', currency: 'MYR' }),
    ).resolves.toBe(summary);
    expect(mockCalculate).toHaveBeenLastCalledWith({
      transactions: [{ mappedTx: tx }],
      budgets: [{ mappedBudget: budget }],
      monthDate: parseMonthKey('2026-06'),
      currency: 'MYR',
    });
  });

  it('loads a live summary and saves it for the month', async () => {
    mockFinanceConfig.live = true;
    mockListTransactions.mockResolvedValue([tx]);
    mockListBudgets.mockResolvedValue([budget]);

    await expect(
      getDashboardSummary({ userId: 'user-9', monthKey: '2026-06', currency: 'MYR' }),
    ).resolves.toBe(summary);

    expect(mockListTransactions).toHaveBeenCalledWith('user-9');
    expect(mockListBudgets).toHaveBeenCalledWith('user-9');
    expect(mockMapTx).toHaveBeenCalledWith(tx);
    expect(mockMapBudget).toHaveBeenCalledWith(budget);
    expect(mockCalculate).toHaveBeenCalledWith({
      transactions: [{ mappedTx: tx }],
      budgets: [{ mappedBudget: budget }],
      monthDate: parseMonthKey('2026-06'),
      currency: 'MYR',
    });
    expect(mockSave).toHaveBeenCalledWith('user-9', toMonthKey(parseMonthKey('2026-06')), summary);
    expect(mockListMockTransactions).not.toHaveBeenCalled();
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('uses the current month and default currency for a live summary', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(frozenNow);
    mockFinanceConfig.live = true;
    mockListTransactions.mockResolvedValue([]);
    mockListBudgets.mockResolvedValue([]);

    await expect(getDashboardSummary({ userId: 'user-9', monthKey: '' })).resolves.toBe(summary);

    expect(mockCalculate).toHaveBeenCalledWith({
      transactions: [],
      budgets: [],
      monthDate: frozenNow,
      currency: DEFAULT_CURRENCY,
    });
    expect(mockSave).toHaveBeenCalledWith('user-9', '2026-12', summary);
    expect(mockMapTx).not.toHaveBeenCalled();
  });

  it('returns a saved month while the device is offline', async () => {
    mockFinanceConfig.live = true;
    mockOnline.mockResolvedValue(false);
    mockRead.mockResolvedValue(cached);

    await expect(getDashboardSummary({ userId: 'user-9', monthKey: '2026-06' })).resolves.toBe(
      cached,
    );

    expect(mockRead).toHaveBeenCalledWith('user-9', toMonthKey(parseMonthKey('2026-06')));
    expect(mockListTransactions).not.toHaveBeenCalled();
    expect(mockCalculate).not.toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('rejects an offline month that is not saved on the device', async () => {
    mockFinanceConfig.live = true;
    mockOnline.mockResolvedValue(false);

    await expect(
      getDashboardSummary({ userId: 'user-9', monthKey: '2026-06' }),
    ).rejects.toMatchObject({
      name: 'AppError',
      message: 'You are offline and this month is not saved on this device.',
      code: 'OFFLINE',
    });
    expect(mockRead).toHaveBeenCalledTimes(1);
    expect(mockOfflineError).toHaveBeenCalledTimes(1);
  });

  it('returns the saved month when a live request fails offline', async () => {
    mockFinanceConfig.live = true;
    const failure = new Error('Network request failed');
    mockListTransactions.mockRejectedValue(failure);
    mockOfflineError.mockReturnValue(true);
    mockRead.mockResolvedValue(cached);

    await expect(getDashboardSummary({ userId: 'user-9', monthKey: '2026-06' })).resolves.toBe(
      cached,
    );

    expect(mockOfflineError).toHaveBeenCalledWith(failure);
    expect(mockRead).toHaveBeenCalledWith('user-9', '2026-06');
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('wraps a live failure when the offline cache is empty or unavailable', async () => {
    mockFinanceConfig.live = true;
    mockListBudgets.mockRejectedValue(new Error('Database down'));
    mockListTransactions.mockResolvedValue([]);

    await expect(
      getDashboardSummary({ userId: 'user-9', monthKey: '2026-06' }),
    ).rejects.toMatchObject({ name: 'AppError', message: 'Database down' });
    expect(mockRead).not.toHaveBeenCalled();

    mockOfflineError.mockReturnValue(true);
    mockRead.mockResolvedValue(null);
    mockListTransactions.mockRejectedValue(new Error('   '));
    await expect(
      getDashboardSummary({ userId: 'user-9', monthKey: '2026-06' }),
    ).rejects.toMatchObject({
      name: 'AppError',
      message: 'Unable to load dashboard.',
      code: undefined,
    });
    expect(mockRead).toHaveBeenCalledWith('user-9', '2026-06');

    mockRead.mockClear();
    mockOfflineError.mockClear();
    mockListTransactions.mockRejectedValue(new Error('network down'));
    await expect(getDashboardSummary({ userId: 'user-9' })).rejects.toMatchObject({
      name: 'AppError',
      message: 'network down',
    });
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockOfflineError).not.toHaveBeenCalled();
  });

  it('preserves an app error from the mock summary', async () => {
    const error = new AppError('Session expired', 'DB_UNAUTHORIZED');
    mockCalculate.mockImplementation(() => {
      throw error;
    });

    await expect(getDashboardSummary({ userId: 'user-1', monthKey: '2026-06' })).rejects.toBe(
      error,
    );
    expect(mockRead).not.toHaveBeenCalled();
  });
});
