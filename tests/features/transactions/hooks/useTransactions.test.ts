import { renderHook } from '@testing-library/react-native';

const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();
const mockQueryClient = {
  setQueryData: jest.fn(),
  cancelQueries: jest.fn(),
  getQueryData: jest.fn(),
};
const mockList = jest.fn();
const mockGet = jest.fn();
const mockListCategories = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockInvalidate = jest.fn();
const mockAuthState: { user: { id: string } | null } = { user: { id: 'user-1' } };
const mockFilterState = {
  search: '',
  type: 'all' as 'all' | 'income' | 'expense',
  categoryId: 'all',
  dateFrom: null as string | null,
  dateTo: null as string | null,
  sort: 'newest' as 'newest' | 'oldest',
};

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
  useMutation: (options: unknown) => mockUseMutation(options),
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/features/transactions/stores/transactionFiltersStore', () => ({
  useTransactionFiltersStore: (selector: (state: typeof mockFilterState) => unknown) =>
    selector(mockFilterState),
}));

jest.mock('@/features/finance/invalidateFinanceQueries', () => ({
  invalidateFinanceQueries: (...args: unknown[]) => mockInvalidate(...args),
}));

jest.mock('@/features/transactions/services/transactionService', () => {
  const actual = jest.requireActual('@/features/transactions/services/transactionService');
  return {
    ...actual,
    listTransactions: (...args: unknown[]) => mockList(...args),
    getTransaction: (...args: unknown[]) => mockGet(...args),
    listCategories: (...args: unknown[]) => mockListCategories(...args),
    createTransaction: (...args: unknown[]) => mockCreate(...args),
    updateTransaction: (...args: unknown[]) => mockUpdate(...args),
    deleteTransaction: (...args: unknown[]) => mockDelete(...args),
  };
});

import {
  categoryQueryKeys,
  transactionQueryKeys,
} from '@/features/transactions/services/transactionService';
import {
  useCategories,
  useCreateTransaction,
  useDeleteTransaction,
  useTransactionDetail,
  useTransactionsList,
  useUpdateTransaction,
} from '@/features/transactions/hooks/useTransactions';
import type { CreateTransactionInput, MoneyTransaction } from '@/features/transactions/types';

const input: CreateTransactionInput = {
  title: 'Rent',
  amount: 900,
  type: 'expense',
  category_id: 'cat-housing',
  transaction_date: '2026-12-02',
  payment_method: 'bank_transfer',
  description: null,
};

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: 'tx-rent',
    user_id: 'user-1',
    title: 'Rent',
    amount: 900,
    type: 'expense',
    category_id: 'cat-housing',
    description: 'December',
    transaction_date: '2026-12-02',
    payment_method: 'bank_transfer',
    created_at: '2026-12-02T00:00:00.000Z',
    updated_at: '2026-12-02T00:00:00.000Z',
    category_name: 'Housing',
    category_icon: 'home-outline',
    ...overrides,
  };
}

const rent = transaction();
const coffee = transaction({
  id: 'tx-coffee',
  title: 'Coffee',
  amount: 12,
  transaction_date: '2026-12-01',
  category_id: 'cat-food',
  category_name: 'Food',
  description: null,
});

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
  staleTime?: number;
};

type MutationOptions = {
  mutationFn: (value: never) => Promise<unknown>;
  onSuccess?: (...args: never[]) => void;
  onMutate?: (value: never) => Promise<{ previous?: MoneyTransaction[] } | undefined>;
  onError?: (error: unknown, value: unknown, context?: { previous?: MoneyTransaction[] }) => void;
  onSettled?: () => void;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

function lastMutation(): MutationOptions {
  return mockUseMutation.mock.lastCall?.[0] as MutationOptions;
}

describe('useTransactions', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockFilterState.search = '';
    mockFilterState.type = 'all';
    mockFilterState.categoryId = 'all';
    mockFilterState.dateFrom = null;
    mockFilterState.dateTo = null;
    mockFilterState.sort = 'newest';
    mockUseQuery.mockReset();
    mockUseMutation.mockReset();
    mockQueryClient.setQueryData.mockReset();
    mockQueryClient.cancelQueries.mockReset();
    mockQueryClient.cancelQueries.mockResolvedValue(undefined);
    mockQueryClient.getQueryData.mockReset();
    mockList.mockReset();
    mockGet.mockReset();
    mockListCategories.mockReset();
    mockCreate.mockReset();
    mockUpdate.mockReset();
    mockDelete.mockReset();
    mockInvalidate.mockReset();
    jest.useRealTimers();
  });

  it('loads and filters the signed-in transaction list', async () => {
    mockUseQuery.mockReturnValue({
      data: [coffee, rent],
      isLoading: false,
      error: null,
    });
    const hook = await renderHook(() => useTransactionsList());

    expect(lastQuery().enabled).toBe(true);
    expect(lastQuery().queryKey).toEqual(transactionQueryKeys.list('user-1'));
    await lastQuery().queryFn();
    expect(mockList).toHaveBeenCalledWith('user-1');
    expect(hook.result.current.transactions.map((tx) => tx.id)).toEqual(['tx-rent', 'tx-coffee']);
    expect(hook.result.current.allTransactions).toEqual([coffee, rent]);
    expect(hook.result.current.filters).toEqual({
      search: '',
      type: 'all',
      categoryId: 'all',
      dateFrom: null,
      dateTo: null,
      sort: 'newest',
    });
    expect(hook.result.current.isLoading).toBe(false);
  });

  it('keeps the same filters object until a filter changes', async () => {
    mockUseQuery.mockReturnValue({ data: [rent] });
    const hook = await renderHook(() => useTransactionsList());
    const filters = hook.result.current.filters;

    const transactions = hook.result.current.transactions;
    await hook.rerender(undefined);
    expect(hook.result.current.filters).toBe(filters);
    expect(hook.result.current.transactions).toBe(transactions);

    mockFilterState.search = 'rent';
    mockFilterState.sort = 'oldest';
    await hook.rerender(undefined);

    expect(hook.result.current.filters).not.toBe(filters);
    expect(hook.result.current.transactions.map((tx) => tx.id)).toEqual(['tx-rent']);
    expect(lastQuery().queryKey).toEqual(transactionQueryKeys.list('user-1'));
  });

  it('applies the type, category, and date filters from the store', async () => {
    mockUseQuery.mockReturnValue({ data: [coffee, rent] });
    mockFilterState.type = 'expense';
    mockFilterState.categoryId = 'cat-housing';
    mockFilterState.dateFrom = '2026-12-02';
    mockFilterState.dateTo = '2026-12-02';
    const hook = await renderHook(() => useTransactionsList());

    expect(hook.result.current.transactions.map((tx) => tx.id)).toEqual(['tx-rent']);

    mockFilterState.type = 'income';
    await hook.rerender(undefined);
    expect(hook.result.current.transactions).toEqual([]);
  });

  it('returns empty lists when the query has no data', async () => {
    mockUseQuery.mockReturnValue({ data: undefined });
    const hook = await renderHook(() => useTransactionsList());

    expect(hook.result.current.transactions).toEqual([]);
    expect(hook.result.current.allTransactions).toEqual([]);
  });

  it.each([
    { user: null, userId: 'guest' },
    { user: { id: '' }, userId: '' },
  ])('does not load a list without a user id ($userId)', async ({ user, userId }) => {
    mockAuthState.user = user;
    mockUseQuery.mockReturnValue({ data: undefined });
    await renderHook(() => useTransactionsList());

    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(transactionQueryKeys.list(userId));
  });

  it('loads one transaction only when the user and id are present', async () => {
    mockUseQuery.mockReturnValue({ data: rent });
    const hook = await renderHook(() => useTransactionDetail('tx-rent'));

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: transactionQueryKeys.detail('user-1', 'tx-rent'),
      }),
    );
    await lastQuery().queryFn();
    expect(mockGet).toHaveBeenCalledWith('user-1', 'tx-rent');
    expect(hook.result.current.data).toBe(rent);
  });

  it.each([
    { user: { id: 'user-1' } as { id: string } | null, id: undefined, userId: 'user-1', keyId: '' },
    { user: { id: 'user-1' } as { id: string } | null, id: '', userId: 'user-1', keyId: '' },
    { user: null, id: 'tx-rent', userId: 'guest', keyId: 'tx-rent' },
    { user: { id: '' }, id: 'tx-rent', userId: '', keyId: 'tx-rent' },
  ])(
    'does not load a detail for user $userId and id $keyId',
    async ({ user, id, userId, keyId }) => {
      mockAuthState.user = user;
      mockUseQuery.mockReturnValue({ data: undefined });
      await renderHook(() => useTransactionDetail(id));

      expect(lastQuery().enabled).toBe(false);
      expect(lastQuery().queryKey).toEqual(transactionQueryKeys.detail(userId, keyId));
      await lastQuery().queryFn();
      expect(mockGet).toHaveBeenCalledWith(userId, id);
    },
  );

  it('loads categories for five minutes and passes through the type', async () => {
    mockUseQuery.mockReturnValue({ data: [{ id: 'cat-housing' }] });
    const hook = await renderHook(() => useCategories('expense'));

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        staleTime: 300_000,
        queryKey: categoryQueryKeys.list('user-1', 'expense'),
      }),
    );
    await lastQuery().queryFn();
    expect(mockListCategories).toHaveBeenCalledWith('user-1', 'expense');
    expect(hook.result.current.data).toEqual([{ id: 'cat-housing' }]);

    await renderHook(() => useCategories('income'));
    expect(lastQuery().queryKey).toEqual(categoryQueryKeys.list('user-1', 'income'));
    await lastQuery().queryFn();
    expect(mockListCategories).toHaveBeenCalledWith('user-1', 'income');

    mockAuthState.user = { id: '' };
    await renderHook(() => useCategories('income'));
    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(categoryQueryKeys.list('', 'income'));

    mockAuthState.user = null;
    await renderHook(() => useCategories());
    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(categoryQueryKeys.list('guest'));
    await lastQuery().queryFn();
    expect(mockListCategories).toHaveBeenCalledWith('guest', undefined);
  });

  it('prepends a created transaction and refreshes finance queries', async () => {
    const created = transaction({ id: 'tx-new' });
    mockCreate.mockResolvedValue(created);
    mockUseMutation.mockImplementation((options: unknown) => options);
    const hook = await renderHook(() => useCreateTransaction());
    const options = hook.result.current as unknown as MutationOptions;

    await expect(options.mutationFn(input as never)).resolves.toBe(created);
    expect(mockCreate).toHaveBeenCalledWith('user-1', input);

    options.onSuccess?.(created as never);
    const updater = mockQueryClient.setQueryData.mock.lastCall?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(mockQueryClient.setQueryData.mock.lastCall?.[0]).toEqual(
      transactionQueryKeys.list('user-1'),
    );
    expect(updater([rent])).toEqual([created, rent]);
    expect(updater([])).toEqual([created]);
    expect(updater(undefined)).toEqual([created]);
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it('creates with the guest id when nobody is signed in', async () => {
    mockAuthState.user = null;
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useCreateTransaction());

    await lastMutation().mutationFn(input as never);
    expect(mockCreate).toHaveBeenCalledWith('guest', input);

    lastMutation().onSuccess?.(transaction({ id: 'tx-new' }) as never);
    expect(mockQueryClient.setQueryData.mock.lastCall?.[0]).toEqual(
      transactionQueryKeys.list('guest'),
    );
  });

  it('updates the cached list optimistically and rolls it back on failure', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-17T03:00:00.000Z'));
    const previous = [rent, coffee];
    mockQueryClient.getQueryData.mockReturnValue(previous);
    mockUpdate.mockResolvedValue(rent);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useUpdateTransaction('tx-rent', rent.updated_at));

    await expect(lastMutation().mutationFn(input as never)).resolves.toBe(rent);
    expect(mockUpdate).toHaveBeenCalledWith('user-1', 'tx-rent', input, rent.updated_at);

    const context = await lastMutation().onMutate?.(input as never);
    expect(mockQueryClient.cancelQueries).toHaveBeenCalledWith({
      queryKey: transactionQueryKeys.list('user-1'),
    });
    expect(context).toEqual({ previous });
    const optimistic = mockQueryClient.setQueryData.mock.lastCall?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(optimistic(previous)).toEqual([
      {
        ...rent,
        ...input,
        description: null,
        updated_at: '2026-12-17T03:00:00.000Z',
      },
      coffee,
    ]);
    expect(optimistic(undefined)).toEqual([]);
    expect(optimistic([rent, coffee]).find((tx) => tx.id === 'tx-coffee')).toBe(coffee);

    const withNote = { ...input, description: 'Note' };
    await lastMutation().onMutate?.(withNote as never);
    const noted = mockQueryClient.setQueryData.mock.lastCall?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(noted([rent])[0]?.description).toBe('Note');

    const blank = { ...input, description: '' };
    await lastMutation().onMutate?.(blank as never);
    const blanked = mockQueryClient.setQueryData.mock.lastCall?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(blanked([rent])[0]?.description).toBe('');

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), input, { previous });
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      transactionQueryKeys.list('user-1'),
      previous,
    );

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), input, { previous: [] });
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      transactionQueryKeys.list('user-1'),
      [],
    );

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), input, { previous: undefined });
    lastMutation().onError?.(new Error('failed'), input, undefined);
    expect(mockQueryClient.setQueryData).not.toHaveBeenCalled();
  });

  it('replaces the detail and list cache after an update settles', async () => {
    const updated = transaction({ title: 'Edited rent', description: 'Paid' });
    mockUpdate.mockResolvedValue(updated);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useUpdateTransaction('tx-rent'));

    await expect(lastMutation().mutationFn(input as never)).resolves.toBe(updated);
    expect(mockUpdate).toHaveBeenCalledWith('user-1', 'tx-rent', input, undefined);

    lastMutation().onSuccess?.(updated as never);
    expect(mockQueryClient.setQueryData).toHaveBeenNthCalledWith(
      1,
      transactionQueryKeys.detail('user-1', 'tx-rent'),
      updated,
    );
    const replace = mockQueryClient.setQueryData.mock.calls[1]?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(replace([coffee, rent])).toEqual([coffee, updated]);
    expect(replace(undefined)).toEqual([]);

    lastMutation().onSettled?.();
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it('removes a transaction optimistically and restores it when deletion fails', async () => {
    const previous = [rent, coffee];
    mockQueryClient.getQueryData.mockReturnValue(previous);
    mockDelete.mockResolvedValue(undefined);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });
    await renderHook(() => useDeleteTransaction());

    await expect(
      lastMutation().mutationFn({ id: 'tx-rent', expectedUpdatedAt: rent.updated_at } as never),
    ).resolves.toBeUndefined();
    expect(mockDelete).toHaveBeenCalledWith('user-1', 'tx-rent', rent.updated_at);
    await lastMutation().mutationFn({ id: 'tx-coffee' } as never);
    expect(mockDelete).toHaveBeenCalledWith('user-1', 'tx-coffee', undefined);

    const context = await lastMutation().onMutate?.({ id: 'tx-rent' } as never);
    expect(context).toEqual({ previous });
    const remove = mockQueryClient.setQueryData.mock.lastCall?.[1] as (
      current?: MoneyTransaction[],
    ) => MoneyTransaction[];
    expect(remove(previous)).toEqual([coffee]);
    expect(remove(undefined)).toEqual([]);
    expect(remove([coffee])).toEqual([coffee]);

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), { id: 'tx-rent' }, { previous });
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      transactionQueryKeys.list('user-1'),
      previous,
    );

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), { id: 'tx-rent' }, { previous: [] });
    expect(mockQueryClient.setQueryData).toHaveBeenCalledWith(
      transactionQueryKeys.list('user-1'),
      [],
    );

    mockQueryClient.setQueryData.mockClear();
    lastMutation().onError?.(new Error('failed'), { id: 'tx-rent' }, undefined);
    expect(mockQueryClient.setQueryData).not.toHaveBeenCalled();

    lastMutation().onSettled?.();
    expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient);
  });

  it('updates and deletes as the guest when nobody is signed in', async () => {
    mockAuthState.user = null;
    mockUpdate.mockResolvedValue(rent);
    mockDelete.mockResolvedValue(undefined);
    mockUseMutation.mockReturnValue({ mutate: jest.fn() });

    await renderHook(() => useUpdateTransaction('tx-rent'));
    await lastMutation().mutationFn(input as never);
    expect(mockUpdate).toHaveBeenCalledWith('guest', 'tx-rent', input, undefined);

    await renderHook(() => useDeleteTransaction());
    await lastMutation().mutationFn({ id: 'tx-rent' } as never);
    expect(mockDelete).toHaveBeenCalledWith('guest', 'tx-rent', undefined);
    await lastMutation().onMutate?.({ id: 'tx-rent' } as never);
    expect(mockQueryClient.cancelQueries).toHaveBeenCalledWith({
      queryKey: transactionQueryKeys.list('guest'),
    });
  });
});
