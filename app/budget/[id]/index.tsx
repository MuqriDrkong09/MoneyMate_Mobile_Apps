import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { ErrorState, LoadingState, Screen } from '@/components';
import { ProtectedRouteGate } from '@/features/auth';
import { BudgetDetailsView } from '@/features/budgets/components/BudgetDetailsView';
import {
  useBudgetDetail,
  useBudgetHistory,
  useDeleteBudget,
} from '@/features/budgets/hooks/useBudgets';
import { computeBudgetProgress } from '@/features/budgets/utils/budgetProgress';
import { useTransactionsList } from '@/features/transactions/hooks/useTransactions';
import { useAppStore } from '@/stores/appStore';
import { getErrorMessage } from '@/utils/errors';
import { resolveRouteParam } from '@/utils/routeParams';

export default function BudgetDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = resolveRouteParam(params.id);
  const currency = useAppStore((state) => state.currency);
  const detailQuery = useBudgetDetail(id);
  const historyQuery = useBudgetHistory(detailQuery.data?.category_id);
  const { allTransactions, isLoading: transactionsLoading } = useTransactionsList();
  const deleteMutation = useDeleteBudget();

  const progress = useMemo(() => {
    if (!detailQuery.data) {
      return null;
    }
    return computeBudgetProgress(detailQuery.data, allTransactions);
  }, [detailQuery.data, allTransactions]);

  return (
    <ProtectedRouteGate>
      {!id ? (
        <Screen>
          <ErrorState
            title="Budget unavailable"
            message="Missing budget id in the route."
            onRetry={() => router.replace('/(tabs)/budgets')}
            retryLabel="Back to budgets"
          />
        </Screen>
      ) : detailQuery.isLoading || (detailQuery.data && transactionsLoading && !progress) ? (
        <LoadingState message="Loading budget…" />
      ) : detailQuery.isError || !detailQuery.data || !progress ? (
        <Screen>
          <ErrorState
            title="Budget unavailable"
            message={getErrorMessage(detailQuery.error, 'This budget could not be found.')}
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        </Screen>
      ) : (
        <BudgetDetailsView
          progress={progress}
          history={historyQuery.data ?? []}
          historyLoading={historyQuery.isLoading}
          currency={currency}
          isDeleting={deleteMutation.isPending}
          onEdit={() => router.push(`/budget/${id}/edit` as Href)}
          onBack={() => router.back()}
          onDelete={async () => {
            await deleteMutation.mutateAsync(id);
            router.replace('/(tabs)/budgets');
          }}
        />
      )}
    </ProtectedRouteGate>
  );
}
