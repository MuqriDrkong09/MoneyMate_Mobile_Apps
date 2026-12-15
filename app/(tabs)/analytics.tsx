import { AnalyticsScreenView } from '@/features/analytics';
import { useDashboard } from '@/features/dashboard';

export default function AnalyticsScreen() {
  const { data, currency, isLoading, isError, isRefetching, error, refetch } = useDashboard();

  return (
    <AnalyticsScreenView
      currency={currency}
      summary={data}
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
