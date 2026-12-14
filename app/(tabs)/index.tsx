import { HomeScreenView } from '@/features/dashboard';
import { useAuth } from '@/features/auth';
import { useAppStore } from '@/stores/appStore';

export default function HomeScreen() {
  const currency = useAppStore((state) => state.currency);
  const { user } = useAuth();
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email || 'there';

  return <HomeScreenView displayName={displayName} currency={currency} />;
}
