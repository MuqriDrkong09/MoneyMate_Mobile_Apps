import { type Href, router, useLocalSearchParams } from 'expo-router';

import { ErrorState, LoadingState, Screen } from '@/components';
import { ProtectedRouteGate } from '@/features/auth';
import { TransactionDetailsView } from '@/features/transactions/components/TransactionDetailsView';
import {
  useDeleteTransaction,
  useTransactionDetail,
} from '@/features/transactions/hooks/useTransactions';
import { useAppStore } from '@/stores/appStore';
import { getErrorMessage } from '@/utils/errors';

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useAppStore((state) => state.currency);
  const detailQuery = useTransactionDetail(id);
  const deleteMutation = useDeleteTransaction();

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
        <TransactionDetailsView
          transaction={detailQuery.data}
          currency={currency}
          isDeleting={deleteMutation.isPending}
          onEdit={() => router.push(`/transaction/${id}/edit` as Href)}
          onBack={() => router.back()}
          onDelete={async () => {
            if (!id) {
              throw new Error('Missing transaction id.');
            }
            await deleteMutation.mutateAsync({
              id,
              expectedUpdatedAt: detailQuery.data?.updated_at,
            });
            router.replace('/(tabs)/transactions');
          }}
        />
      )}
    </ProtectedRouteGate>
  );
}
