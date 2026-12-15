import { type Href, router, useLocalSearchParams } from 'expo-router';

import { ProtectedRouteGate } from '@/features/auth';
import { TransactionFormScreenView } from '@/features/transactions/components/TransactionFormScreenView';
import { useCreateTransaction } from '@/features/transactions/hooks/useTransactions';
import type { MoneyTransactionType } from '@/features/transactions/types';

export default function NewTransactionScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const defaultType: MoneyTransactionType = params.type === 'income' ? 'income' : 'expense';
  const createMutation = useCreateTransaction();

  return (
    <ProtectedRouteGate>
      <TransactionFormScreenView
        mode="create"
        title="Add transaction"
        defaultType={defaultType}
        isSubmitting={createMutation.isPending}
        onCancel={() => router.back()}
        onSubmit={async (input) => {
          const created = await createMutation.mutateAsync(input);
          router.replace(`/transaction/${created.id}` as Href);
        }}
      />
    </ProtectedRouteGate>
  );
}
