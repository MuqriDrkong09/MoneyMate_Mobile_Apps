const mockFinanceConfig = { live: false, latency: 0 };
const mockListBudgets = jest.fn();
const mockGetBudget = jest.fn();
const mockCreateBudget = jest.fn();
const mockUpdateBudget = jest.fn();
const mockDeleteBudget = jest.fn();
const mockListTransactions = jest.fn();
const mockListMockBudgets = jest.fn();
const mockGetMockBudget = jest.fn();
const mockCreateMockBudget = jest.fn();
const mockUpdateMockBudget = jest.fn();
const mockDeleteMockBudget = jest.fn();
const mockListMockTransactions = jest.fn();
const mockCompute = jest.fn();
const mockBuildHistory = jest.fn();

jest.mock('@/features/finance/config', () => ({
  get USE_LIVE_FINANCE_DATA() {
    return mockFinanceConfig.live;
  },
  get FINANCE_MOCK_LATENCY_MS() {
    return mockFinanceConfig.latency;
  },
}));

jest.mock('@/services/supabase/budgetRepository', () => ({
  listBudgets: (...args: unknown[]) => mockListBudgets(...args),
  getBudget: (...args: unknown[]) => mockGetBudget(...args),
  createBudget: (...args: unknown[]) => mockCreateBudget(...args),
  updateBudget: (...args: unknown[]) => mockUpdateBudget(...args),
  deleteBudget: (...args: unknown[]) => mockDeleteBudget(...args),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  listTransactions: (...args: unknown[]) => mockListTransactions(...args),
}));

jest.mock('@/features/finance/mockFinanceRepository', () => ({
  listMockBudgets: (...args: unknown[]) => mockListMockBudgets(...args),
  getMockBudget: (...args: unknown[]) => mockGetMockBudget(...args),
  createMockBudget: (...args: unknown[]) => mockCreateMockBudget(...args),
  updateMockBudget: (...args: unknown[]) => mockUpdateMockBudget(...args),
  deleteMockBudget: (...args: unknown[]) => mockDeleteMockBudget(...args),
  listMockTransactions: (...args: unknown[]) => mockListMockTransactions(...args),
}));

jest.mock('@/features/budgets/utils/budgetProgress', () => ({
  computeBudgetProgressList: (...args: unknown[]) => mockCompute(...args),
  buildBudgetHistory: (...args: unknown[]) => mockBuildHistory(...args),
}));

import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import {
  budgetQueryKeys as serviceQueryKeys,
  createBudget,
  deleteBudget,
  getBudget,
  getBudgetHistory,
  listBudgetProgress,
  listBudgets,
  updateBudget,
} from '@/features/budgets/services/budgetService';
import type { CreateBudgetInput, MoneyBudget } from '@/features/budgets/types';
import { AppError } from '@/utils/errors';

const budget: MoneyBudget = {
  id: 'b1',
  user_id: 'user-1',
  category_id: 'cat-food',
  budget_amount: 100,
  month: '2026-06',
  year: 2026,
  created_at: '2026-06-01T00:00:00.000Z',
  updated_at: '2026-06-01T00:00:00.000Z',
  category_name: 'Food',
  category_icon: 'cart-outline',
};

const input: CreateBudgetInput = {
  category_id: 'cat-food',
  budget_amount: 100,
  month: '2026-06',
};

const transactions = [{ id: 'tx-1' }];
const progress = [{ budget, spent: 40, remaining: 60, utilizationPercent: 40, status: 'normal' }];
const history = [
  {
    month: '2026-06',
    year: 2026,
    budget_amount: 100,
    spent: 40,
    remaining: 60,
    utilizationPercent: 40,
    status: 'normal',
  },
];

describe('budgetService', () => {
  beforeEach(() => {
    mockFinanceConfig.live = false;
    mockFinanceConfig.latency = 0;
    mockListBudgets.mockReset();
    mockGetBudget.mockReset();
    mockCreateBudget.mockReset();
    mockUpdateBudget.mockReset();
    mockDeleteBudget.mockReset();
    mockListTransactions.mockReset();
    mockListMockBudgets.mockReset();
    mockGetMockBudget.mockReset();
    mockCreateMockBudget.mockReset();
    mockUpdateMockBudget.mockReset();
    mockDeleteMockBudget.mockReset();
    mockListMockTransactions.mockReset();
    mockCompute.mockReset();
    mockBuildHistory.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('re-exports the budget query keys', () => {
    expect(serviceQueryKeys).toBe(budgetQueryKeys);
  });

  it('returns mock budgets after the mock latency', async () => {
    jest.useFakeTimers();
    mockFinanceConfig.latency = 25;
    mockListMockBudgets.mockReturnValue([budget]);
    let settled = false;

    const pending = listBudgets('user-1', '2026-06').then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();

    expect(settled).toBe(false);
    expect(mockListMockBudgets).not.toHaveBeenCalled();
    expect(mockListBudgets).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(25);
    await expect(pending).resolves.toEqual([budget]);
    expect(mockListMockBudgets).toHaveBeenCalledWith('2026-06');

    mockFinanceConfig.latency = 0;
    jest.useRealTimers();
    mockListMockBudgets.mockReturnValue([budget]);
    await expect(listBudgets('user-1')).resolves.toEqual([budget]);
    expect(mockListMockBudgets).toHaveBeenCalledWith(undefined);
  });

  it('loads live budgets for the user and month', async () => {
    mockFinanceConfig.live = true;
    mockListBudgets.mockResolvedValue([budget]);

    await expect(listBudgets('user-9', '2026-07')).resolves.toEqual([budget]);
    await expect(listBudgets('user-9')).resolves.toEqual([budget]);

    expect(mockListBudgets).toHaveBeenNthCalledWith(1, 'user-9', '2026-07');
    expect(mockListBudgets).toHaveBeenNthCalledWith(2, 'user-9', undefined);
    expect(mockListMockBudgets).not.toHaveBeenCalled();
  });

  it('returns a mock budget and rejects a missing one', async () => {
    mockGetMockBudget.mockReturnValueOnce(budget).mockReturnValueOnce(undefined);

    await expect(getBudget('user-1', 'b1')).resolves.toBe(budget);
    expect(mockGetMockBudget).toHaveBeenCalledWith('b1');
    expect(mockGetBudget).not.toHaveBeenCalled();

    await expect(getBudget('user-1', 'missing')).rejects.toMatchObject({
      name: 'AppError',
      message: 'Budget not found.',
      code: 'BUDGET_NOT_FOUND',
    });
  });

  it('loads one live budget', async () => {
    mockFinanceConfig.live = true;
    mockGetBudget.mockResolvedValue(budget);

    await expect(getBudget('user-9', 'b1')).resolves.toBe(budget);
    expect(mockGetBudget).toHaveBeenCalledWith('user-9', 'b1');
    expect(mockGetMockBudget).not.toHaveBeenCalled();
  });

  it('creates a mock or live budget from the form input', async () => {
    mockCreateMockBudget.mockReturnValue(budget);
    await expect(createBudget('user-1', input)).resolves.toBe(budget);
    expect(mockCreateMockBudget).toHaveBeenCalledWith(input);
    expect(mockCreateBudget).not.toHaveBeenCalled();

    mockFinanceConfig.live = true;
    mockCreateBudget.mockResolvedValue(budget);
    await expect(createBudget('user-9', input)).resolves.toBe(budget);
    expect(mockCreateBudget).toHaveBeenCalledWith('user-9', input);
  });

  it('updates a mock or live budget', async () => {
    const updated = { ...budget, budget_amount: 180 };
    mockUpdateMockBudget.mockReturnValue(updated);
    await expect(updateBudget('user-1', 'b1', input)).resolves.toBe(updated);
    expect(mockUpdateMockBudget).toHaveBeenCalledWith('b1', input);
    expect(mockUpdateBudget).not.toHaveBeenCalled();

    mockFinanceConfig.live = true;
    mockUpdateBudget.mockResolvedValue(updated);
    await expect(updateBudget('user-9', 'b1', input)).resolves.toBe(updated);
    expect(mockUpdateBudget).toHaveBeenCalledWith('user-9', 'b1', input);
  });

  it('deletes a mock or live budget', async () => {
    await expect(deleteBudget('user-1', 'b1')).resolves.toBeUndefined();
    expect(mockDeleteMockBudget).toHaveBeenCalledWith('b1');
    expect(mockDeleteBudget).not.toHaveBeenCalled();

    mockFinanceConfig.live = true;
    mockDeleteBudget.mockResolvedValue(undefined);
    await expect(deleteBudget('user-9', 'b1')).resolves.toBeUndefined();
    expect(mockDeleteBudget).toHaveBeenCalledWith('user-9', 'b1');
  });

  it('builds mock and live budget progress for the month', async () => {
    mockListMockBudgets.mockReturnValue([budget]);
    mockListMockTransactions.mockReturnValue(transactions);
    mockCompute.mockReturnValue(progress);

    await expect(listBudgetProgress('user-1', '2026-06')).resolves.toBe(progress);
    expect(mockListMockBudgets).toHaveBeenCalledWith('2026-06');
    expect(mockListMockTransactions).toHaveBeenCalledWith();
    expect(mockCompute).toHaveBeenCalledWith([budget], transactions);
    expect(mockListBudgets).not.toHaveBeenCalled();
    expect(mockListTransactions).not.toHaveBeenCalled();

    mockFinanceConfig.live = true;
    mockListBudgets.mockResolvedValue([budget]);
    mockListTransactions.mockResolvedValue(transactions);
    await expect(listBudgetProgress('user-9', '2026-07')).resolves.toBe(progress);
    expect(mockListBudgets).toHaveBeenCalledWith('user-9', '2026-07');
    expect(mockListTransactions).toHaveBeenCalledWith('user-9');
    expect(mockCompute).toHaveBeenLastCalledWith([budget], transactions);
  });

  it('builds mock and live budget history for a category', async () => {
    mockListMockBudgets.mockReturnValue([budget]);
    mockListMockTransactions.mockReturnValue(transactions);
    mockBuildHistory.mockReturnValue(history);

    await expect(getBudgetHistory('user-1', 'cat-food')).resolves.toBe(history);
    expect(mockListMockBudgets).toHaveBeenCalledWith();
    expect(mockListMockTransactions).toHaveBeenCalledWith();
    expect(mockBuildHistory).toHaveBeenCalledWith({
      budgets: [budget],
      transactions,
      categoryId: 'cat-food',
    });
    expect(mockListBudgets).not.toHaveBeenCalled();

    mockFinanceConfig.live = true;
    mockListBudgets.mockResolvedValue([budget]);
    mockListTransactions.mockResolvedValue(transactions);
    await expect(getBudgetHistory('user-9', 'cat-rent')).resolves.toBe(history);
    expect(mockListBudgets).toHaveBeenCalledWith('user-9');
    expect(mockListTransactions).toHaveBeenCalledWith('user-9');
    expect(mockBuildHistory).toHaveBeenLastCalledWith({
      budgets: [budget],
      transactions,
      categoryId: 'cat-rent',
    });
  });

  it('preserves an AppError from the budget source', async () => {
    const error = new AppError('Session expired', 'DB_UNAUTHORIZED');
    mockGetMockBudget.mockImplementation(() => {
      throw error;
    });

    await expect(getBudget('user-1', 'b1')).rejects.toBe(error);
  });

  it.each<[string, () => Promise<unknown>, () => void]>([
    [
      'Unable to load budgets.',
      () => listBudgets('user-1'),
      () =>
        mockListMockBudgets.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to load budget.',
      () => getBudget('user-1', 'b1'),
      () =>
        mockGetMockBudget.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to create budget.',
      () => createBudget('user-1', input),
      () =>
        mockCreateMockBudget.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to update budget.',
      () => updateBudget('user-1', 'b1', input),
      () =>
        mockUpdateMockBudget.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to delete budget.',
      () => deleteBudget('user-1', 'b1'),
      () =>
        mockDeleteMockBudget.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to load budget progress.',
      () => listBudgetProgress('user-1', '2026-06'),
      () =>
        mockCompute.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
    [
      'Unable to load budget history.',
      () => getBudgetHistory('user-1', 'cat-food'),
      () =>
        mockBuildHistory.mockImplementation(() => {
          throw new Error('   ');
        }),
    ],
  ])('wraps a blank failure as %s', async (message, run, fail) => {
    fail();
    await expect(run()).rejects.toMatchObject({ name: 'AppError', message, code: undefined });
  });

  it('keeps a useful thrown message instead of the fallback', async () => {
    mockFinanceConfig.live = true;
    mockListBudgets.mockRejectedValue('offline');

    await expect(listBudgets('user-1', '2026-06')).rejects.toMatchObject({
      name: 'AppError',
      message: 'offline',
    });
  });
});
