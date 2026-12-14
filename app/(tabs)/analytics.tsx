import { AnalyticsScreenView } from '@/features/analytics';
import { useAppStore } from '@/stores/appStore';

export default function AnalyticsScreen() {
  const currency = useAppStore((state) => state.currency);
  return <AnalyticsScreenView currency={currency} />;
}
