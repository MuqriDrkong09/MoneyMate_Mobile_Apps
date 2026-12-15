import { AnalyticsScreenView } from '@/features/analytics';
import { useAnalytics } from '@/features/analytics/hooks/useAnalytics';

export default function AnalyticsScreen() {
  const { data, currency, isLoading, isError, isRefetching, error, refetch } = useAnalytics();

  return (
    <AnalyticsScreenView
      currency={currency}
      report={data}
      isLoading={isLoading}
      isError={isError}
      isRefetching={isRefetching}
      error={error}
      onRefresh={() => {
        void refetch();
      }}
      onRetry={() => {
        void refetch();
      }}
    />
  );
}
