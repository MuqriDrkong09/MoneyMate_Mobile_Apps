import { HomeScreenView } from '@/features/dashboard';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { useAuth } from '@/features/auth';

export default function HomeScreen() {
  const { user } = useAuth();
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email?.split('@')[0] || 'there';

  const { data, currency, isLoading, isError, isRefetching, error, refetch } = useDashboard();

  return (
    <HomeScreenView
      displayName={displayName}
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
