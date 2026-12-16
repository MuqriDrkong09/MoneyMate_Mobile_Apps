import { mapDatabaseError } from '@/services/supabase/errors';
import { dateOnlyToIso } from '@/services/supabase/mappers';
import { supabase } from '@/services/supabase/client';
import type { RecurringFrequency } from '@/types/database';
import { AppError } from '@/utils/errors';

export interface RecurringRecord {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: 'income' | 'expense';
  amount: number;
  title: string;
  description: string | null;
  payment_method: string | null;
  frequency: RecurringFrequency;
  start_date: string;
  end_date: string | null;
  next_run_at: string;
  is_active: boolean;
  category_name: string;
}

export interface SaveRecurringInput {
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category_id: string;
  description?: string | null;
  payment_method: string;
  frequency: RecurringFrequency;
  start_date: string;
  end_date?: string | null;
}

const COLUMNS = `
  id,
  user_id,
  account_id,
  category_id,
  type,
  amount,
  title,
  description,
  payment_method,
  frequency,
  start_date,
  end_date,
  next_run_at,
  is_active,
  categories ( name )
`;

function mapRow(row: {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: string;
  amount: number | string;
  title: string | null;
  description: string | null;
  payment_method: string | null;
  frequency: RecurringFrequency;
  start_date: string;
  end_date: string | null;
  next_run_at: string;
  is_active: boolean;
  categories: { name: string } | { name: string }[] | null;
}): RecurringRecord {
  const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return {
    id: row.id,
    user_id: row.user_id,
    account_id: row.account_id,
    category_id: row.category_id,
    type: row.type === 'income' ? 'income' : 'expense',
    amount: Number(row.amount),
    title: row.title ?? 'Recurring',
    description: row.description,
    payment_method: row.payment_method,
    frequency: row.frequency,
    start_date: row.start_date,
    end_date: row.end_date,
    next_run_at: row.next_run_at,
    is_active: row.is_active,
    category_name: category?.name ?? 'Category',
  };
}

async function defaultAccountId(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('accounts')
    .select('id')
    .eq('user_id', userId)
    .eq('is_archived', false)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, 'Unable to load accounts.');
  }
  if (!data) {
    throw new AppError(
      'Create an account before adding a recurring transaction.',
      'ACCOUNT_REQUIRED',
    );
  }
  return data.id;
}

export async function listRecurring(userId: string): Promise<RecurringRecord[]> {
  const { error: generateError } = await supabase.rpc('generate_my_recurring_transactions');
  if (generateError && generateError.code !== 'PGRST202') {
    throw mapDatabaseError(generateError, 'Unable to generate recurring transactions.');
  }

  const { data, error } = await supabase
    .from('recurring_transactions')
    .select(COLUMNS)
    .eq('user_id', userId)
    .order('next_run_at', { ascending: true });

  if (error) {
    throw mapDatabaseError(error, 'Unable to load recurring transactions.');
  }

  return (data ?? []).map((row) => mapRow(row as never));
}

export async function saveRecurring(
  userId: string,
  input: SaveRecurringInput,
  id?: string,
): Promise<void> {
  const description = input.description?.trim() ? input.description.trim() : null;
  const payload = {
    title: input.title.trim(),
    amount: input.amount,
    type: input.type,
    category_id: input.category_id,
    description,
    note: description,
    payment_method: input.payment_method,
    frequency: input.frequency,
    start_date: input.start_date,
    end_date: input.end_date || null,
    next_run_at: dateOnlyToIso(input.start_date),
    is_active: true,
  };

  if (id) {
    const { error } = await supabase
      .from('recurring_transactions')
      .update(payload)
      .eq('user_id', userId)
      .eq('id', id);
    if (error) {
      throw mapDatabaseError(error, 'Unable to update recurring transaction.');
    }
    return;
  }

  const accountId = await defaultAccountId(userId);
  const { error } = await supabase.from('recurring_transactions').insert({
    ...payload,
    user_id: userId,
    account_id: accountId,
  });
  if (error) {
    throw mapDatabaseError(error, 'Unable to create recurring transaction.');
  }
}

export async function setRecurringActive(userId: string, id: string, isActive: boolean) {
  const { error } = await supabase
    .from('recurring_transactions')
    .update({ is_active: isActive })
    .eq('user_id', userId)
    .eq('id', id);
  if (error) {
    throw mapDatabaseError(error, 'Unable to update recurring transaction.');
  }
}

export async function deleteRecurring(userId: string, id: string) {
  const { error } = await supabase
    .from('recurring_transactions')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
  if (error) {
    throw mapDatabaseError(error, 'Unable to delete recurring transaction.');
  }
}
