import { type Href, router, useLocalSearchParams } from 'expo-router';

import { ErrorState, LoadingState, Screen } from '@/components';
import { ProtectedRouteGate } from '@/features/auth';
import { TransactionFormScreenView } from '@/features/transactions/components/TransactionFormScreenView';
import {
  useTransactionDetail,
  useUpdateTransaction,
} from '@/features/transactions/hooks/useTransactions';
import { getErrorMessage } from '@/utils/errors';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detailQuery = useTransactionDetail(id);
  const updateMutation = useUpdateTransaction(id ?? '', detailQuery.data?.updated_at);

  return (
    <ProtectedRouteGate>
      {detailQuery.isLoading ? (
        <LoadingState message="Loading transaction…" />
      ) : detailQuery.isError || !detailQuery.data ? (
        <Screen>
          <ErrorState
            title="Transaction unavailable"
            message={getErrorMessage(detailQuery.error, 'This transaction could not be found.')}
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        </Screen>
      ) : (
        <TransactionFormScreenView
          mode="edit"
          title="Edit transaction"
          initialValues={detailQuery.data}
          isSubmitting={updateMutation.isPending}
          onCancel={() => router.back()}
          onSubmit={async (input) => {
            await updateMutation.mutateAsync(input);
            router.replace(`/transaction/${id}` as Href);
          }}
        />
      )}
    </ProtectedRouteGate>
  );
}
