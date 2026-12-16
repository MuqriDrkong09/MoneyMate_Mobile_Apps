import { mapDatabaseError } from '@/services/supabase/errors';
import { supabase } from '@/services/supabase/client';
import type { RecurringTransaction } from '@/types/database';

const RECURRING_COLUMNS = `
  id,
  user_id,
  account_id,
  category_id,
  type,
  amount,
  note,
  frequency,
  next_run_at,
  is_active,
  created_at,
  updated_at
`;

export async function listRecurringTransactions(userId: string): Promise<RecurringTransaction[]> {
  const { data, error } = await supabase
    .from('recurring_transactions')
    .select(RECURRING_COLUMNS)
    .eq('user_id', userId)
    .order('next_run_at', { ascending: true });

  if (error) {
    throw mapDatabaseError(error, 'Unable to load recurring transactions.');
  }

  return (data ?? []).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}
