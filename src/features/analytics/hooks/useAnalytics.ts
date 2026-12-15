import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '@/features/auth';
import {
  analyticsQueryKeys,
  getAnalyticsReport,
} from '@/features/analytics/services/analyticsService';
import { useAnalyticsFiltersStore } from '@/features/analytics/stores/analyticsFiltersStore';
import { useAppStore } from '@/stores/appStore';

export function useAnalytics() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';
  const currency = useAppStore((state) => state.currency);

  const period = useAnalyticsFiltersStore((state) => state.period);
  const monthKey = useAnalyticsFiltersStore((state) => state.monthKey);
  const year = useAnalyticsFiltersStore((state) => state.year);
  const dateFrom = useAnalyticsFiltersStore((state) => state.dateFrom);
  const dateTo = useAnalyticsFiltersStore((state) => state.dateTo);

  const filters = useMemo(
    () => ({ period, monthKey, year, dateFrom, dateTo }),
    [period, monthKey, year, dateFrom, dateTo],
  );

  const query = useQuery({
    queryKey: analyticsQueryKeys.report(userId, filters),
    queryFn: () => getAnalyticsReport(userId, filters),
    enabled: Boolean(user?.id),
  });

  return {
    ...query,
    filters,
    currency,
  };
}
