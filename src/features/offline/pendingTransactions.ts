import type { PendingCreate } from '@/features/offline/persistence';
import type { MoneyTransaction } from '@/features/transactions/types';

export function pendingCreateToTransaction(item: PendingCreate): MoneyTransaction {
  return {
    id: item.id,
    user_id: item.userId,
    title: item.input.title,
    amount: item.input.amount,
    type: item.input.type,
    category_id: item.input.category_id,
    description: item.input.description ?? null,
    transaction_date: item.input.transaction_date,
    payment_method: item.input.payment_method,
    created_at: item.createdAt,
    updated_at: item.createdAt,
    category_name: item.status === 'conflict' ? 'Sync conflict' : 'Pending sync',
    category_icon: 'cloud-upload-outline',
  };
}

export function mergePendingTransactions(
  remote: MoneyTransaction[],
  pendingCreates: PendingCreate[],
): MoneyTransaction[] {
  const pending = pendingCreates.map(pendingCreateToTransaction);
  return [...pending, ...remote];
}
