import { RecurringScreenView } from '@/features/recurring/components/RecurringScreenView';
import { useAppStore } from '@/stores/appStore';

export default function RecurringScreen() {
  const currency = useAppStore((state) => state.currency);
  return <RecurringScreenView currency={currency} />;
}
