import { mapDatabaseError } from '@/services/supabase/errors';
import { supabase } from '@/services/supabase/client';
import type { Profile } from '@/types/database';
import { AppError } from '@/utils/errors';

export async function getMyProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, currency, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, 'Unable to load profile.');
  }

  if (!data) {
    throw new AppError('Profile not found.', 'PROFILE_NOT_FOUND');
  }

  return data;
}

export async function updateMyProfile(
  userId: string,
  input: { full_name?: string | null; currency?: string },
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(input)
    .eq('id', userId)
    .select('id, full_name, currency, created_at, updated_at')
    .single();

  if (error) {
    throw mapDatabaseError(error, 'Unable to update profile.');
  }

  return data;
}
