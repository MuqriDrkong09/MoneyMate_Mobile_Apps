import type { QueryClient } from '@tanstack/react-query';

import { analyticsQueryKeys } from '@/features/analytics/services/analyticsService';
import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import { dashboardQueryKeys } from '@/features/dashboard/services/dashboardService';
import { invalidateFinanceQueries } from '@/features/finance/invalidateFinanceQueries';
import { profileQueryKeys } from '@/features/profile/services/profileService';
import {
  categoryQueryKeys,
  transactionQueryKeys,
} from '@/features/transactions/services/transactionService';

describe('invalidateFinanceQueries', () => {
  it('refreshes every finance query group and ignores the refresh promises', () => {
    const invalidateQueries = jest.fn().mockResolvedValue(undefined);
    const queryClient = { invalidateQueries } as unknown as QueryClient;

    expect(invalidateFinanceQueries(queryClient)).toBeUndefined();

    expect(invalidateQueries.mock.calls.map((call) => call[0])).toEqual([
      { queryKey: transactionQueryKeys.all },
      { queryKey: categoryQueryKeys.all },
      { queryKey: budgetQueryKeys.all },
      { queryKey: dashboardQueryKeys.all },
      { queryKey: analyticsQueryKeys.all },
      { queryKey: profileQueryKeys.all },
    ]);
  });
});
