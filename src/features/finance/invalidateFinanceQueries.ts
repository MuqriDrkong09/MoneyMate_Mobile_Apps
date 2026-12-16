import type { QueryClient } from '@tanstack/react-query';

import { analyticsQueryKeys } from '@/features/analytics/services/analyticsService';
import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import { dashboardQueryKeys } from '@/features/dashboard/services/dashboardService';
import { profileQueryKeys } from '@/features/profile/services/profileService';
import {
  categoryQueryKeys,
  transactionQueryKeys,
} from '@/features/transactions/services/transactionService';

export function invalidateFinanceQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: transactionQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: categoryQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: budgetQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.all });
  void queryClient.invalidateQueries({ queryKey: profileQueryKeys.all });
}
