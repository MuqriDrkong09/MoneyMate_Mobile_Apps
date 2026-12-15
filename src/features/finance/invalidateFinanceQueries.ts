import type { QueryClient } from '@tanstack/react-query';

import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import { dashboardQueryKeys } from '@/features/dashboard/services/dashboardService';
import {
  analyticsQueryKeys,
  transactionQueryKeys,
} from '@/features/transactions/services/transactionService';

export function invalidateFinanceQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: transactionQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: budgetQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.all });
}
