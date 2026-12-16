import { useAuth } from '@/features/auth';
import { useProfile } from '@/features/profile';
import { ProfileScreenView } from '@/features/settings';
import { useAppStore } from '@/stores/appStore';
import type { SupportedCurrency } from '@/types/currency';

export default function ProfileScreen() {
  const storeCurrency = useAppStore((state) => state.currency);
  const { user, signOut, isAuthenticated } = useAuth();
  const { data: profile } = useProfile();
  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email ||
    'Guest';
  const currency = (profile?.currency as SupportedCurrency | undefined) ?? storeCurrency;

  return (
    <ProfileScreenView
      email={user?.email}
      displayName={displayName}
      currency={currency}
      isAuthenticated={isAuthenticated}
      onSignOut={signOut}
    />
  );
}
