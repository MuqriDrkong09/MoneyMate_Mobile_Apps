import { EmptyState } from '@/components/common';

export default function BudgetsScreen() {
  return (
    <EmptyState
      title="No budgets yet"
      description="Monthly budgets and spending limits will appear here."
    />
  );
}
