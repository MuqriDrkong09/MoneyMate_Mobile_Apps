import { type Href, router, useLocalSearchParams } from 'expo-router';

import { ProtectedRouteGate } from '@/features/auth';
import { BudgetFormScreenView } from '@/features/budgets/components/BudgetFormScreenView';
import { useCreateBudget } from '@/features/budgets/hooks/useBudgets';
import { toMonthKey } from '@/utils/date';

export default function NewBudgetScreen() {
  const params = useLocalSearchParams<{ month?: string }>();
  const defaultMonth =
    typeof params.month === 'string' && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : toMonthKey(new Date());
  const createMutation = useCreateBudget();

  return (
    <ProtectedRouteGate>
      <BudgetFormScreenView
        mode="create"
        title="Create budget"
        defaultMonth={defaultMonth}
        isSubmitting={createMutation.isPending}
        onCancel={() => router.back()}
        onSubmit={async (input) => {
          const created = await createMutation.mutateAsync(input);
          router.replace(`/budget/${created.id}` as Href);
        }}
      />
    </ProtectedRouteGate>
  );
}
