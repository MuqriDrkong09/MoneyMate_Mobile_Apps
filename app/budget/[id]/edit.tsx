import { type Href, router, useLocalSearchParams } from 'expo-router';

import { ErrorState, LoadingState, Screen } from '@/components';
import { ProtectedRouteGate } from '@/features/auth';
import { BudgetFormScreenView } from '@/features/budgets/components/BudgetFormScreenView';
import { useBudgetDetail, useUpdateBudget } from '@/features/budgets/hooks/useBudgets';
import { getErrorMessage } from '@/utils/errors';
import { resolveRouteParam } from '@/utils/routeParams';

export default function EditBudgetScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = resolveRouteParam(params.id);
  const detailQuery = useBudgetDetail(id);
  const updateMutation = useUpdateBudget(id ?? '');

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
      ) : detailQuery.isLoading ? (
        <LoadingState message="Loading budget…" />
      ) : detailQuery.isError || !detailQuery.data ? (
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
        <BudgetFormScreenView
          mode="edit"
          title="Edit budget"
          initialValues={detailQuery.data}
          isSubmitting={updateMutation.isPending}
          onCancel={() => router.back()}
          onSubmit={async (input) => {
            await updateMutation.mutateAsync(input);
            router.replace(`/budget/${id}` as Href);
          }}
        />
      )}
    </ProtectedRouteGate>
  );
}
