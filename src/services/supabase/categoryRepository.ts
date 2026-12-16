import { mapCategory } from '@/services/supabase/mappers';
import { mapDatabaseError } from '@/services/supabase/errors';
import { supabase } from '@/services/supabase/client';
import type { FinanceCategory } from '@/features/categories/types';
import type { CategoryType } from '@/types/database';

export async function listCategories(
  userId: string,
  type?: CategoryType,
): Promise<FinanceCategory[]> {
  let query = supabase
    .from('categories')
    .select('id, user_id, name, type, icon, color, is_system, created_at, updated_at')
    .eq('user_id', userId)
    .order('name', { ascending: true });

  if (type) {
    query = query.eq('type', type);
  }

  const { data, error } = await query;

  if (error) {
    throw mapDatabaseError(error, 'Unable to load categories.');
  }

  return (data ?? []).map(mapCategory);
}
