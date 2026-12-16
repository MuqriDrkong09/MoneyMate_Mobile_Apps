import { USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import { getMyProfile, updateMyProfile } from '@/services/supabase/profileRepository';
import type { Profile } from '@/types/database';
import { toAppError } from '@/utils/errors';

export const profileQueryKeys = {
  all: ['profile'] as const,
  detail: (userId: string) => [...profileQueryKeys.all, userId] as const,
};

export async function getProfile(userId: string): Promise<Profile | null> {
  if (!USE_LIVE_FINANCE_DATA) {
    return null;
  }

  try {
    return await getMyProfile(userId);
  } catch (error) {
    throw toAppError(error, 'Unable to load profile.');
  }
}

export async function updateProfile(
  userId: string,
  input: { full_name?: string | null; currency?: string },
): Promise<Profile> {
  try {
    return await updateMyProfile(userId, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update profile.');
  }
}
