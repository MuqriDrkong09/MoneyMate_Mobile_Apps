import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '@/features/auth';
import {
  budgetQueryKeys,
  createBudget,
  deleteBudget,
  getBudget,
  getBudgetHistory,
  listBudgetProgress,
  updateBudget,
} from '@/features/budgets/services/budgetService';
import { useBudgetFiltersStore } from '@/features/budgets/stores/budgetFiltersStore';
import type {
  BudgetProgress,
  CreateBudgetInput,
  UpdateBudgetInput,
} from '@/features/budgets/types';
import { invalidateFinanceQueries } from '@/features/finance/invalidateFinanceQueries';

function sortBudgetProgress(
  items: BudgetProgress[],
  sort: 'name' | 'utilization' | 'remaining',
): BudgetProgress[] {
  return [...items].sort((a, b) => {
    if (sort === 'utilization') {
      const left = Number.isFinite(a.utilizationPercent) ? a.utilizationPercent : Number.MAX_VALUE;
      const right = Number.isFinite(b.utilizationPercent) ? b.utilizationPercent : Number.MAX_VALUE;
      return right - left;
    }
    if (sort === 'remaining') {
      return a.remaining - b.remaining;
    }
    return a.budget.category_name.localeCompare(b.budget.category_name);
  });
}

export function useBudgetsForMonth() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const monthKey = useBudgetFiltersStore((state) => state.monthKey);
  const status = useBudgetFiltersStore((state) => state.status);
  const sort = useBudgetFiltersStore((state) => state.sort);

  const query = useQuery({
    queryKey: budgetQueryKeys.progress(userId, monthKey),
    queryFn: () => listBudgetProgress(userId, monthKey),
    enabled: Boolean(user?.id),
  });

  const budgets = useMemo(() => {
    const items = query.data ?? [];
    const filtered = status === 'all' ? items : items.filter((item) => item.status === status);
    return sortBudgetProgress(filtered, sort);
  }, [query.data, status, sort]);

  return {
    ...query,
    monthKey,
    status,
    sort,
    budgets,
  };
}

export function useBudgetDetail(id: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  return useQuery({
    queryKey: budgetQueryKeys.detail(userId, id ?? ''),
    queryFn: () => getBudget(userId, id!),
    enabled: Boolean(user?.id && id),
  });
}

export function useBudgetHistory(categoryId: string | undefined) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  return useQuery({
    queryKey: budgetQueryKeys.history(userId, categoryId ?? ''),
    queryFn: () => getBudgetHistory(userId, categoryId!),
    enabled: Boolean(user?.id && categoryId),
  });
}

export function useCreateBudget() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateBudgetInput) => createBudget(userId, input),
    onSuccess: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
}

export function useUpdateBudget(id: string) {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateBudgetInput) => updateBudget(userId, id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(budgetQueryKeys.detail(userId, id), updated);
      invalidateFinanceQueries(queryClient);
    },
  });
}

export function useDeleteBudget() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteBudget(userId, id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: budgetQueryKeys.all });
      return { id };
    },
    onSettled: () => {
      invalidateFinanceQueries(queryClient);
    },
  });
}
