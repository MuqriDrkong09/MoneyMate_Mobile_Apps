import { mapDatabaseError } from '@/services/supabase/errors';
import { mapBudget, monthKeyToDate, type BudgetRow } from '@/services/supabase/mappers';
import { supabase } from '@/services/supabase/client';
import type { CreateBudgetInput, MoneyBudget, UpdateBudgetInput } from '@/features/budgets/types';
import { AppError } from '@/utils/errors';

const BUDGET_COLUMNS = `
  id,
  user_id,
  category_id,
  amount,
  month,
  created_at,
  updated_at,
  categories ( name, icon )
`;

export async function listBudgets(userId: string, monthKey?: string): Promise<MoneyBudget[]> {
  let query = supabase
    .from('budgets')
    .select(BUDGET_COLUMNS)
    .eq('user_id', userId)
    .order('month', { ascending: false });

  if (monthKey) {
    query = query.eq('month', monthKeyToDate(monthKey));
  }

  const { data, error } = await query;

  if (error) {
    throw mapDatabaseError(error, 'Unable to load budgets.');
  }

  return ((data ?? []) as unknown as BudgetRow[]).map(mapBudget);
}

export async function getBudget(userId: string, id: string): Promise<MoneyBudget> {
  const { data, error } = await supabase
    .from('budgets')
    .select(BUDGET_COLUMNS)
    .eq('user_id', userId)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, 'Unable to load budget.');
  }

  if (!data) {
    throw new AppError('Budget not found.', 'BUDGET_NOT_FOUND');
  }

  return mapBudget(data as unknown as BudgetRow);
}

export async function createBudget(userId: string, input: CreateBudgetInput): Promise<MoneyBudget> {
  const { data, error } = await supabase
    .from('budgets')
    .insert({
      user_id: userId,
      category_id: input.category_id,
      amount: input.budget_amount,
      month: monthKeyToDate(input.month),
    })
    .select(BUDGET_COLUMNS)
    .single();

  if (error) {
    throw mapDatabaseError(error, 'Unable to create budget.');
  }

  return mapBudget(data as unknown as BudgetRow);
}

export async function updateBudget(
  userId: string,
  id: string,
  input: UpdateBudgetInput,
): Promise<MoneyBudget> {
  const { data, error } = await supabase
    .from('budgets')
    .update({
      category_id: input.category_id,
      amount: input.budget_amount,
      month: monthKeyToDate(input.month),
    })
    .eq('user_id', userId)
    .eq('id', id)
    .select(BUDGET_COLUMNS)
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error, 'Unable to update budget.');
  }

  if (!data) {
    throw new AppError('Budget not found.', 'BUDGET_NOT_FOUND');
  }

  return mapBudget(data as unknown as BudgetRow);
}

export async function deleteBudget(userId: string, id: string): Promise<void> {
  const { data, error } = await supabase
    .from('budgets')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id');

  if (error) {
    throw mapDatabaseError(error, 'Unable to delete budget.');
  }

  if (!data || data.length === 0) {
    throw new AppError('Budget not found.', 'BUDGET_NOT_FOUND');
  }
}
