import { ProfileScreenView } from '@/features/settings';
import { useAuth } from '@/features/auth';
import { useAppStore } from '@/stores/appStore';

export default function ProfileScreen() {
  const currency = useAppStore((state) => state.currency);
  const { user, signOut, isAuthenticated } = useAuth();
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email || 'Guest';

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
