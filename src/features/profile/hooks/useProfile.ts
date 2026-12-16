import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';
import { getProfile, profileQueryKeys } from '@/features/profile/services/profileService';

export function useProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  return useQuery({
    queryKey: profileQueryKeys.detail(userId),
    queryFn: () => getProfile(userId),
    enabled: Boolean(user?.id),
  });
}
