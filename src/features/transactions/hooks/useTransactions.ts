import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '@/features/auth';
import { dashboardQueryKeys } from '@/features/dashboard/services/dashboardService';
import {
  analyticsQueryKeys,
  categoryQueryKeys,
  createTransaction,
  deleteTransaction,
  getTransaction,
  listCategories,
  listTransactions,
  transactionQueryKeys,
  updateTransaction,
} from '@/features/transactions/services/transactionService';
import { useTransactionFiltersStore } from '@/features/transactions/stores/transactionFiltersStore';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  UpdateTransactionInput,
} from '@/features/transactions/types';
import { filterTransactions } from '@/features/transactions/utils/filterTransactions';

function invalidateFinanceQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: transactionQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.all });
}

export function useTransactionsList() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const search = useTransactionFiltersStore((state) => state.search);
  const type = useTransactionFiltersStore((state) => state.type);
  const categoryId = useTransactionFiltersStore((state) => state.categoryId);
  const dateFrom = useTransactionFiltersStore((state) => state.dateFrom);
  const dateTo = useTransactionFiltersStore((state) => state.dateTo);
  const sort = useTransactionFiltersStore((state) => state.sort);

  const filters = useMemo(
    () => ({ search, type, categoryId, dateFrom, dateTo, sort }),
    [search, type, categoryId, dateFrom, dateTo, sort],
  );

  const query = useQuery({
    queryKey: transactionQueryKeys.list(userId),
    queryFn: () => listTransactions(userId),
    enabled: Boolean(user?.id),
  });

  const filteredTransactions = useMemo(
    () => filterTransactions(query.data ?? [], filters),
    [query.data, filters],
  );

  return {
    ...query,
    filters,
    transactions: filteredTransactions,
    allTransactions: query.data ?? [],
  };
}

export function useTransactionDetail(id: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  return useQuery({
    queryKey: transactionQueryKeys.detail(userId, id ?? ''),
    queryFn: () => getTransaction(userId, id!),
    enabled: Boolean(user?.id && id),
  });
}

export function useCategories(type?: 'income' | 'expense') {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  return useQuery({
    queryKey: categoryQueryKeys.list(userId, type),
    queryFn: () => listCategories(userId, type),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });
}

export function useCreateTransaction() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateTransactionInput) => createTransaction(userId, input),
    onSuccess: (created) => {
      queryClient.setQueryData<MoneyTransaction[]>(transactionQueryKeys.list(userId), (current) =>
        current ? [created, ...current] : [created],
      );
      invalidateFinanceQueries(queryClient);
    },
  });
}

export function useUpdateTransaction(id: string) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateTransactionInput) => updateTransaction(userId, id, input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: transactionQueryKeys.list(userId) });
      const previous = queryClient.getQueryData<MoneyTransaction[]>(
        transactionQueryKeys.list(userId),
      );

      queryClient.setQueryData<MoneyTransaction[]>(transactionQueryKeys.list(userId), (current) =>
        (current ?? []).map((tx) =>
          tx.id === id
            ? {
                ...tx,
                ...input,
                description: input.description ?? null,
                updated_at: new Date().toISOString(),
              }
            : tx,
        ),
      );

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(transactionQueryKeys.list(userId), context.previous);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(transactionQueryKeys.detail(userId, id), updated);
      queryClient.setQueryData<MoneyTransaction[]>(transactionQueryKeys.list(userId), (current) =>
        (current ?? []).map((tx) => (tx.id === id ? updated : tx)),
      );
    },
    onSettled: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
}

export function useDeleteTransaction() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteTransaction(userId, id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: transactionQueryKeys.list(userId) });
      const previous = queryClient.getQueryData<MoneyTransaction[]>(
        transactionQueryKeys.list(userId),
      );
      queryClient.setQueryData<MoneyTransaction[]>(transactionQueryKeys.list(userId), (current) =>
        (current ?? []).filter((tx) => tx.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(transactionQueryKeys.list(userId), context.previous);
      }
    },
    onSettled: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
}
