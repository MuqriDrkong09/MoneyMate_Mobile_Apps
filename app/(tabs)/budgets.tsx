import { BudgetsScreenView } from '@/features/budgets';
import { useAppStore } from '@/stores/appStore';

export default function BudgetsScreen() {
  const currency = useAppStore((state) => state.currency);
  return <BudgetsScreenView currency={currency} />;
}
