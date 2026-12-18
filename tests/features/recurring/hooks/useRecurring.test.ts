import { renderHook } from '@testing-library/react-native';

import type { SaveRecurringInput } from '@/services/supabase/recurringTransactionRepository';

const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();
const mockInvalidateQueries = jest.fn();
const mockQueryClient = {
  invalidateQueries: (...args: unknown[]) => mockInvalidateQueries(...args),
};
const mockInvalidateFinance = jest.fn();
const mockList = jest.fn();
const mockSave = jest.fn();
const mockSetActive = jest.fn();
const mockDelete = jest.fn();
const mockAuthState: { user: { id: string } | null | undefined } = { user: { id: 'user-1' } };

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
  useMutation: (options: unknown) => mockUseMutation(options),
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/features/finance/invalidateFinanceQueries', () => ({
  invalidateFinanceQueries: (client: unknown) => mockInvalidateFinance(client),
}));

jest.mock('@/services/supabase/recurringTransactionRepository', () => ({
  listRecurring: (userId: string) => mockList(userId),
  saveRecurring: (userId: string, input: unknown, id?: string) => mockSave(userId, input, id),
  setRecurringActive: (userId: string, id: string, isActive: boolean) =>
    mockSetActive(userId, id, isActive),
  deleteRecurring: (userId: string, id: string) => mockDelete(userId, id),
}));

import {
  recurringQueryKeys,
  useDeleteRecurring,
  useRecurringList,
  useSaveRecurring,
  useToggleRecurring,
} from '@/features/recurring/hooks/useRecurring';

const rows = [{ id: 'rec-1', title: 'Rent' }];
const queryResult = {
  data: rows,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
};
const mutationResult = { mutate: jest.fn(), isPending: false };

const input: SaveRecurringInput = {
  title: 'Rent',
  amount: 1450,
  type: 'expense',
  category_id: 'cat-housing',
  description: 'Monthly',
  payment_method: 'bank_transfer',
  frequency: 'monthly',
  start_date: '2026-12-01',
  end_date: null,
};

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
};

type MutationOptions<T> = {
  mutationFn: (value: T) => Promise<unknown>;
  onSuccess: () => void;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

function lastMutation<T>(): MutationOptions<T> {
  return mockUseMutation.mock.lastCall?.[0] as MutationOptions<T>;
}

describe('useRecurring', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockUseQuery.mockReset();
    mockUseMutation.mockReset();
    mockInvalidateQueries.mockReset();
    mockInvalidateFinance.mockReset();
    mockList.mockReset();
    mockSave.mockReset();
    mockSetActive.mockReset();
    mockDelete.mockReset();
    mockUseQuery.mockReturnValue(queryResult);
    mockUseMutation.mockReturnValue(mutationResult);
    mockList.mockResolvedValue(rows);
    mockSave.mockResolvedValue(rows[0]);
    mockSetActive.mockResolvedValue(undefined);
    mockDelete.mockResolvedValue(undefined);
    mockInvalidateQueries.mockResolvedValue(undefined);
  });

  describe('recurringQueryKeys', () => {
    it('builds a stable list root and a fresh user key', () => {
      expect(recurringQueryKeys.all).toEqual(['recurring']);
      expect(recurringQueryKeys.all).toBe(recurringQueryKeys.all);

      const first = recurringQueryKeys.list('user-1');
      const second = recurringQueryKeys.list('user-1');

      expect(first).toEqual(['recurring', 'user-1']);
      expect(second).toEqual(first);
      expect(second).not.toBe(first);
      expect(recurringQueryKeys.list('')).toEqual(['recurring', '']);
    });
  });

  describe('useRecurringList', () => {
    it('loads recurring transactions for the signed-in user', async () => {
      const hook = await renderHook(() => useRecurringList());

      expect(lastQuery()).toEqual(
        expect.objectContaining({
          enabled: true,
          queryKey: recurringQueryKeys.list('user-1'),
        }),
      );
      await expect(lastQuery().queryFn()).resolves.toBe(rows);
      expect(mockList).toHaveBeenCalledWith('user-1');
      expect(hook.result.current).toBe(queryResult);

      mockAuthState.user = { id: 'user-2' };
      await hook.rerender(undefined);

      expect(lastQuery().enabled).toBe(true);
      expect(lastQuery().queryKey).toEqual(recurringQueryKeys.list('user-2'));
      await lastQuery().queryFn();
      expect(mockList).toHaveBeenCalledWith('user-2');
    });

    it.each([
      ['signed out', null],
      ['missing', undefined],
      ['blank', { id: '' }],
    ])('does not fetch recurring transactions for a %s user', async (_label, user) => {
      mockAuthState.user = user;
      const hook = await renderHook(() => useRecurringList());

      expect(lastQuery().enabled).toBe(false);
      expect(lastQuery().queryKey).toEqual(recurringQueryKeys.list(''));
      expect(hook.result.current).toBe(queryResult);

      await lastQuery().queryFn();
      expect(mockList).toHaveBeenCalledWith('');
    });
  });

  describe('useSaveRecurring', () => {
    it('creates a recurring transaction and refreshes finance data', async () => {
      const hook = await renderHook(() => useSaveRecurring());

      expect(hook.result.current).toBe(mutationResult);
      await expect(lastMutation<SaveRecurringInput>().mutationFn(input)).resolves.toBe(rows[0]);
      expect(mockSave).toHaveBeenCalledWith('user-1', input, undefined);

      lastMutation<SaveRecurringInput>().onSuccess();

      expect(mockInvalidateFinance).toHaveBeenCalledWith(mockQueryClient);
      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: recurringQueryKeys.all });
      expect(mockInvalidateFinance.mock.invocationCallOrder[0]).toBeLessThan(
        mockInvalidateQueries.mock.invocationCallOrder[0],
      );
    });

    it('updates an existing recurring transaction for the current user', async () => {
      const hook = await renderHook(() => useSaveRecurring('rec-9'));
      await lastMutation<SaveRecurringInput>().mutationFn(input);
      expect(mockSave).toHaveBeenCalledWith('user-1', input, 'rec-9');

      mockAuthState.user = { id: 'user-2' };
      await hook.rerender(undefined);
      await lastMutation<SaveRecurringInput>().mutationFn(input);
      expect(mockSave).toHaveBeenCalledWith('user-2', input, 'rec-9');
    });

    it('throws when a save is attempted without a user', async () => {
      mockAuthState.user = null;
      await renderHook(() => useSaveRecurring('rec-9'));

      expect(() => lastMutation<SaveRecurringInput>().mutationFn(input)).toThrow(TypeError);
      expect(mockSave).not.toHaveBeenCalled();
    });
  });

  describe('useToggleRecurring', () => {
    it('sets the active flag and refreshes only the recurring list', async () => {
      const hook = await renderHook(() => useToggleRecurring());

      expect(hook.result.current).toBe(mutationResult);
      await lastMutation<{ id: string; isActive: boolean }>().mutationFn({
        id: 'rec-1',
        isActive: false,
      });
      await lastMutation<{ id: string; isActive: boolean }>().mutationFn({
        id: 'rec-1',
        isActive: true,
      });

      expect(mockSetActive).toHaveBeenNthCalledWith(1, 'user-1', 'rec-1', false);
      expect(mockSetActive).toHaveBeenNthCalledWith(2, 'user-1', 'rec-1', true);

      lastMutation<{ id: string; isActive: boolean }>().onSuccess();
      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: recurringQueryKeys.all });
      expect(mockInvalidateFinance).not.toHaveBeenCalled();
    });
  });

  describe('useDeleteRecurring', () => {
    it('deletes a recurring transaction and refreshes the recurring list', async () => {
      const hook = await renderHook(() => useDeleteRecurring());

      expect(hook.result.current).toBe(mutationResult);
      await lastMutation<string>().mutationFn('rec-1');
      expect(mockDelete).toHaveBeenCalledWith('user-1', 'rec-1');

      lastMutation<string>().onSuccess();
      expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: recurringQueryKeys.all });
      expect(mockInvalidateFinance).not.toHaveBeenCalled();
    });
  });
});
