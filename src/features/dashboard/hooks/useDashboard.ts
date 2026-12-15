import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';
import {
  dashboardQueryKeys,
  getDashboardSummary,
} from '@/features/dashboard/services/dashboardService';
import { useDashboardUiStore } from '@/features/dashboard/stores/dashboardUiStore';
import { useAppStore } from '@/stores/appStore';

export function useDashboard() {
  const { user } = useAuth();
  const currency = useAppStore((state) => state.currency);
  const selectedMonthKey = useDashboardUiStore((state) => state.selectedMonthKey);
  const userId = user?.id ?? 'guest';

  const query = useQuery({
    queryKey: dashboardQueryKeys.summary(userId, selectedMonthKey),
    queryFn: () =>
      getDashboardSummary({
        userId,
        monthKey: selectedMonthKey,
        currency,
      }),
    enabled: Boolean(user?.id),
  });

  return {
    ...query,
    selectedMonthKey,
    currency,
  };
}
