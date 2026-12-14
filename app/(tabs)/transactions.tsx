import { EmptyState } from '@/components/common';

export default function TransactionsScreen() {
  return (
    <EmptyState
      title="No transactions yet"
      description="Income and expense tracking will appear here."
    />
  );
}
