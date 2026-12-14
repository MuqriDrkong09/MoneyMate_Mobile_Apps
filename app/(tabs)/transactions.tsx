import { TransactionsScreenView } from '@/features/transactions';
import { useAppStore } from '@/stores/appStore';

export default function TransactionsScreen() {
  const currency = useAppStore((state) => state.currency);
  return <TransactionsScreenView currency={currency} />;
}
