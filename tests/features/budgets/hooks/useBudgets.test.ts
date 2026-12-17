import { renderHook } from '@testing-library/react-native';

import type { BudgetStatus } from '@/features/budgets/config/budgetThresholds';

const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();
const mockQueryClient = {
  setQueryData: jest.fn(),
  cancelQueries: jest.fn(),
};
const mockList = jest.fn();
const mockGet = jest.fn();
const mockHistory = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockInvalidate = jest.fn();
const mockAuthState: { user: { id: string } | null } = { user: { id: 'user-1' } };
const mockFilters: {
  monthKey: string;
  status: 'all' | BudgetStatus;
  sort: 'name' | 'utilization' | 'remaining';
} = {
  monthKey: '2026-06',
  status: 'all',
  sort: 'name',
};

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
  useMutation: (options: unknown) => mockUseMutation(options),
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/features/budgets/stores/budgetFiltersStore', () => ({
  useBudgetFiltersStore: (selector: (state: typeof mockFilters) => unknown) =>
    selector(mockFilters),
}));

jest.mock('@/features/finance/invalidateFinanceQueries', () => ({
  invalidateFinanceQueries: (...args: unknown[]) => mockInvalidate(...args),
}));

jest.mock('@/features/budgets/services/budgetService', () => {
  const actual = jest.requireActual('@/features/budgets/services/budgetQueryKeys');
  return {
    ...actual,
    listBudgetProgress: (...args: unknown[]) => mockList(...args),
    getBudget: (...args: unknown[]) => mockGet(...args),
    getBudgetHistory: (...args: unknown[]) => mockHistory(...args),
    createBudget: (...args: unknown[]) => mockCreate(...args),
    updateBudget: (...args: unknown[]) => mockUpdate(...args),
    deleteBudget: (...args: unknown[]) => mockDelete(...args),
  };
});

import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import {
  useBudgetDetail,
  useBudgetHistory,
  useBudgetsForMonth,
  useCreateBudget,
  useDeleteBudget,
  useUpdateBudget,
} from '@/features/budgets/hooks/useBudgets';
import type { BudgetProgress, CreateBudgetInput, MoneyBudget } from '@/features/budgets/types';

const input: CreateBudgetInput = {
  category_id: 'cat-food',
  budget_amount: 100,
  month: '2026-06',
};

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
};

type MutationOptions = {
  mutationFn: (value: never) => Promise<unknown>;
  onSuccess?: (value: never) => void;
  onMutate?: (id: string) => Promise<{ id: string }>;
  onSettled?: () => void;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

function lastMutation(): MutationOptions {
  return mockUseMutation.mock.lastCall?.[0] as MutationOptions;
}

function budget(overrides: Partial<MoneyBudget> = {}): MoneyBudget {
  return {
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
    ...overrides,
  };
}

function progress(
  name: string,
  overrides: Partial<Omit<BudgetProgress, 'budget'>> & { budget?: Partial<MoneyBudget> } = {},
): BudgetProgress {
  const { budget: budgetOverrides, ...rest } = overrides;
  return {
    budget: budget({ id: name, category_name: name, ...budgetOverrides }),
    spent: 40,
    remaining: 60,
    utilizationPercent: 40,
    status: 'normal',
    ...rest,
  };
}

const food = progress('Food', { remaining: 60, utilizationPercent: 40, status: 'normal' });
const transport = progress('Transport', {
  remaining: 10,
  utilizationPercent: 90,
  status: 'critical',
});
const rent = progress('Rent', {
  remaining: 10,
  utilizationPercent: Number.NaN,
  status: 'over',
});
const zoo = progress('Zoo', {
  remaining: 5,
  utilizationPercent: Number.POSITIVE_INFINITY,
  status: 'approaching',
});
const rows = [food, transport, rent, zoo];

describe('useBudgets', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockFilters.monthKey = '2026-06';
    mockFilters.status = 'all';
    mockFilters.sort = 'name';
    mockUseQuery.mockReset();
    mockUseMutation.mockReset();
    mockQueryClient.setQueryData.mockReset();
    mockQueryClient.cancelQueries.mockReset();
    mockQueryClient.cancelQueries.mockResolvedValue(undefined);
    mockList.mockReset();
    mockGet.mockReset();
    mockHistory.mockReset();
    mockCreate.mockReset();
    mockUpdate.mockReset();
    mockDelete.mockReset();
    mockInvalidate.mockReset();
  });

  it('loads the signed-in month and keeps the sorted list until the inputs change', async () => {
    const refetch = jest.fn();
    mockUseQuery.mockReturnValue({ data: rows, isLoading: false, isError: false, refetch });
    const hook = await renderHook(() => useBudgetsForMonth());

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: budgetQueryKeys.progress('user-1', '2026-06'),
      }),
    );
    await lastQuery().queryFn();
    expect(mockList).toHaveBeenCalledWith('user-1', '2026-06');
    expect(hook.result.current.budgets.map((item) => item.budget.id)).toEqual([
      'Food',
      'Rent',
      'Transport',
      'Zoo',
    ]);
    expect(hook.result.current).toEqual(
      expect.objectContaining({
        monthKey: '2026-06',
        status: 'all',
        sort: 'name',
        isLoading: false,
        isError: false,
        refetch,
      }),
    );

    const budgets = hook.result.current.budgets;
    await hook.rerender(undefined);
    expect(hook.result.current.budgets).toBe(budgets);

    mockFilters.monthKey = '2026-07';
    await hook.rerender(undefined);
    expect(lastQuery().queryKey).toEqual(budgetQueryKeys.progress('user-1', '2026-07'));
    await lastQuery().queryFn();
    expect(mockList).toHaveBeenCalledWith('user-1', '2026-07');
  });

  it('filters by status and sorts by utilization, then remaining', async () => {
    mockUseQuery.mockReturnValue({ data: rows });
    mockFilters.status = 'normal';
    const hook = await renderHook(() => useBudgetsForMonth());

    expect(hook.result.current.budgets).toEqual([food]);

    mockFilters.status = 'over';
    await hook.rerender(undefined);
    expect(hook.result.current.budgets).toEqual([rent]);

    mockFilters.status = 'all';
    mockFilters.sort = 'utilization';
    await hook.rerender(undefined);
    expect(hook.result.current.budgets.map((item) => item.budget.id)).toEqual([
      'Rent',
      'Zoo',
      'Transport',
      'Food',
    ]);

    mockFilters.sort = 'remaining';
    await hook.rerender(undefined);
    expect(hook.result.current.budgets.map((item) => item.budget.id)).toEqual([
      'Zoo',
      'Transport',
      'Rent',
      'Food',
    ]);
  });

  it('returns no budgets when the query has no data', async () => {
    mockUseQuery.mockReturnValue({ data: undefined });
    const hook = await renderHook(() => useBudgetsForMonth());

    expect(hook.result.current.budgets).toEqual([]);

    mockUseQuery.mockReturnValue({ data: null });
    await hook.rerender(undefined);
    expect(hook.result.current.budgets).toEqual([]);
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('does not load budgets without a user id ($userId)', async ({ user, userId }) => {
    mockAuthState.user = user;
    mockUseQuery.mockReturnValue({ data: undefined });
    await renderHook(() => useBudgetsForMonth());

    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(budgetQueryKeys.progress(userId, '2026-06'));
    await lastQuery().queryFn();
    expect(mockList).toHaveBeenCalledWith(userId, '2026-06');
  });

  it('loads one budget only when the user and id are present', async () => {
    const detail = budget();
    mockUseQuery.mockReturnValue({ data: detail });
    const hook = await renderHook(() => useBudgetDetail('b1'));

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: budgetQueryKeys.detail('user-1', 'b1'),
      }),
    );
    await lastQuery().queryFn();
    expect(mockGet).toHaveBeenCalledWith('user-1', 'b1');
    expect(hook.result.current.data).toBe(detail);
  });

  it.each([
    { user: { id: 'user-1' } as { id: string } | null, id: undefined, userId: 'user-1', keyId: '' },
    { user: { id: 'user-1' } as { id: string } | null, id: '', userId: 'user-1', keyId: '' },
    { user: null, id: 'b1', userId: 'guest', keyId: 'b1' },
    { user: { id: '' }, id: 'b1', userId: '', keyId: 'b1' },
  ])(
    'does not load a detail for user $userId and id $keyId',
    async ({ user, id, userId, keyId }) => {
      mockAuthState.user = user;
      mockUseQuery.mockReturnValue({ data: undefined });
      await renderHook(() => useBudgetDetail(id));

      expect(lastQuery().enabled).toBe(false);
      expect(lastQuery().queryKey).toEqual(budgetQueryKeys.detail(userId, keyId));
      await lastQuery().queryFn();
      expect(mockGet).toHaveBeenCalledWith(userId, id);
    },
  );

  it('loads category history only when the user and category are present', async () => {
    const history = [{ month: '2026-06' }];
    mockUseQuery.mockReturnValue({ data: history });
    const hook = await renderHook(() => useBudgetHistory('cat-food'));

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: budgetQueryKeys.history('user-1', 'cat-food'),
      }),
    );
    await lastQuery().queryFn();
    expect(mockHistory).toHaveBeenCalledWith('user-1', 'cat-food');
    expect(hook.result.current.data).toBe(history);
  });

  it.each([
    {
      user: { id: 'user-1' } as { id: string } | null,
      categoryId: undefined,
      userId: 'user-1',
      keyId: '',
    },
    {
      user: { id: 'user-1' } as { id: string } | null,
      categoryId: '',
      userId: 'user-1',
      keyId: '',
    },
    { user: null, categoryId: 'cat-food', userId: 'guest', keyId: 'cat-food' },
    { user: { id: '' }, categoryId: 'cat-food', userId: '', keyId: 'cat-food' },
  ])(
    'does not load history for user $userId and category $keyId',
    async ({ user, categoryId, userId, keyId }) => {
      mockAuthState.user = user;
      mockUseQuery.mockReturnValue({ data: undefined });
      await renderHook(() => useBudgetHistory(categoryId));

      expect(lastQuery().enabled).toBe(false);
      expect(lastQuery().queryKey).toEqual(budgetQueryKeys.history(userId, keyId));
      await lastQuery().queryFn();
      expect(mockHistory).toHaveBeenCalledWith(userId, categoryId);
    },
  );

  it('creates a budget and refreshes finance queries', async () => {
    const created = budget({ id: 'b-new' });
    mockCreate.mockResolvedValue(created);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useCreateBudget());

    await expect(lastMutation().mutationFn(input as never)).resolves.toBe(created);
    expect(mockCreate).toHaveBeenCalledWith('user-1', input);

    lastMutation().onSuccess?.(created as never);
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('creates a budget as $userId when there is no signed-in id', async ({ user, userId }) => {
    mockAuthState.user = user;
    mockCreate.mockResolvedValue(budget());
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useCreateBudget());

    await lastMutation().mutationFn(input as never);
    expect(mockCreate).toHaveBeenCalledWith(userId, input);
  });

  it('replaces the detail cache after an update', async () => {
    const updated = budget({ budget_amount: 180 });
    mockUpdate.mockResolvedValue(updated);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useUpdateBudget('b1'));

    await expect(lastMutation().mutationFn(input as never)).resolves.toBe(updated);
    expect(mockUpdate).toHaveBeenCalledWith('user-1', 'b1', input);

    lastMutation().onSuccess?.(updated as never);
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      budgetQueryKeys.detail('user-1', 'b1'),
      updated,
    );
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('updates a budget as $userId when there is no signed-in id', async ({ user, userId }) => {
    mockAuthState.user = user;
    const updated = budget();
    mockUpdate.mockResolvedValue(updated);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useUpdateBudget('b1'));

    await lastMutation().mutationFn(input as never);
    expect(mockUpdate).toHaveBeenCalledWith(userId, 'b1', input);

    lastMutation().onSuccess?.(updated as never);
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      budgetQueryKeys.detail(userId, 'b1'),
      updated,
    );
  });

  it('cancels budget queries while deleting and refreshes when it settles', async () => {
    mockDelete.mockResolvedValue(undefined);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useDeleteBudget());

    await expect(lastMutation().mutationFn('b1' as never)).resolves.toBeUndefined();
    expect(mockDelete).toHaveBeenCalledWith('user-1', 'b1');

    await expect(lastMutation().onMutate?.('b1')).resolves.toEqual({ id: 'b1' });
    expect(mockQueryClient.cancelQueries).toHaveBeenCalledWith({
      queryKey: budgetQueryKeys.all,
    });

    lastMutation().onSettled?.();
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('deletes a budget as $userId when there is no signed-in id', async ({ user, userId }) => {
    mockAuthState.user = user;
    mockDelete.mockResolvedValue(undefined);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useDeleteBudget());

    await lastMutation().mutationFn('b1' as never);
    expect(mockDelete).toHaveBeenCalledWith(userId, 'b1');
    await lastMutation().onMutate?.('b1');
    expect(mockQueryClient.cancelQueries).toHaveBeenCalledWith({
      queryKey: budgetQueryKeys.all,
    });
  });
});
