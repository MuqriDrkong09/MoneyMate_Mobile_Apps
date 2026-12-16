import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';
import { invalidateFinanceQueries } from '@/features/finance/invalidateFinanceQueries';
import {
  deleteRecurring,
  listRecurring,
  saveRecurring,
  setRecurringActive,
  type SaveRecurringInput,
} from '@/services/supabase/recurringTransactionRepository';

export const recurringQueryKeys = {
  all: ['recurring'] as const,
  list: (userId: string) => [...recurringQueryKeys.all, userId] as const,
};

export function useRecurringList() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  return useQuery({
    queryKey: recurringQueryKeys.list(userId),
    queryFn: () => listRecurring(userId),
    enabled: Boolean(user?.id),
  });
}

export function useSaveRecurring(id?: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveRecurringInput) => saveRecurring(user!.id, input, id),
    onSuccess: () => {
      invalidateFinanceQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: recurringQueryKeys.all });
    },
  });
}

export function useToggleRecurring() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; isActive: boolean }) =>
      setRecurringActive(user!.id, params.id, params.isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recurringQueryKeys.all });
    },
  });
}

export function useDeleteRecurring() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRecurring(user!.id, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recurringQueryKeys.all });
    },
  });
}
