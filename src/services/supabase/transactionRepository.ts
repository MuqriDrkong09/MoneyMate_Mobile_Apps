import { mapDatabaseError } from '@/services/supabase/errors';
import { dateOnlyToIso, mapTransaction, type TransactionRow } from '@/services/supabase/mappers';
import { supabase } from '@/services/supabase/client';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  UpdateTransactionInput,
} from '@/features/transactions/types';
import { AppError } from '@/utils/errors';

const TRANSACTION_COLUMNS = `
  id,
  user_id,
  account_id,
  category_id,
  type,
  amount,
  title,
  description,
  note,
  payment_method,
  occurred_at,
  created_at,
  updated_at,
  categories ( name, icon )
`;

function transactionText(input: CreateTransactionInput) {
  const title = input.title.trim();
  const description = input.description?.trim() ? input.description.trim() : null;
  return {
    title,
    description,
    note: description,
  };
}

async function getDefaultAccountId(userId: string): Promise<string> {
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
    throw new AppError('Create an account before adding transactions.', 'ACCOUNT_REQUIRED');
  }

  return data.id;
}

async function selectTransactions(userId: string, id?: string): Promise<TransactionRow[]> {
  let query = supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .eq('user_id', userId)
    .in('type', ['income', 'expense'])
    .order('occurred_at', { ascending: false });

  if (id) {
    query = query.eq('id', id);
  }

  const { data, error } = await query;

  if (error) {
    throw mapDatabaseError(error, 'Unable to load transactions.');
  }

  return (data ?? []) as unknown as TransactionRow[];
}

export async function listTransactions(userId: string): Promise<MoneyTransaction[]> {
  const rows = await selectTransactions(userId);
  return rows.map(mapTransaction);
}

export async function getTransaction(userId: string, id: string): Promise<MoneyTransaction> {
  const rows = await selectTransactions(userId, id);
  const row = rows[0];

  if (!row) {
    throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }

  return mapTransaction(row);
}

async function findByClientId(userId: string, clientId: string): Promise<MoneyTransaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select('id')
    .eq('user_id', userId)
    .eq('client_id', clientId)
    .maybeSingle();

  if (error || !data?.id) {
    return null;
  }

  return getTransaction(userId, data.id);
}

export async function createTransaction(
  userId: string,
  input: CreateTransactionInput,
  clientId?: string,
): Promise<MoneyTransaction> {
  const accountId = await getDefaultAccountId(userId);
  const payload = {
    user_id: userId,
    account_id: accountId,
    category_id: input.category_id,
    type: input.type,
    amount: input.amount,
    ...transactionText(input),
    payment_method: input.payment_method,
    occurred_at: dateOnlyToIso(input.transaction_date),
    ...(clientId ? { client_id: clientId } : {}),
  };

  const { data, error } = await supabase.from('transactions').insert(payload).select('id').single();

  if (error) {
    if (clientId && error.code === '23505') {
      const existing = await findByClientId(userId, clientId);
      if (existing) {
        return existing;
      }
    }
    throw mapDatabaseError(error, 'Unable to create transaction.');
  }

  return getTransaction(userId, data.id);
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: UpdateTransactionInput,
  expectedUpdatedAt?: string,
): Promise<MoneyTransaction> {
  if (expectedUpdatedAt) {
    const current = await getTransaction(userId, id);
    if (current.updated_at !== expectedUpdatedAt) {
      throw new AppError(
        'This transaction changed on the server. Review it before saving over it.',
        'SYNC_CONFLICT',
      );
    }
  }

  const payload = {
    category_id: input.category_id,
    type: input.type,
    amount: input.amount,
    ...transactionText(input),
    payment_method: input.payment_method,
    occurred_at: dateOnlyToIso(input.transaction_date),
  };

  const { data, error } = await supabase
    .from('transactions')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', id)
    .select('id');

  if (error) {
    throw mapDatabaseError(error, 'Unable to update transaction.');
  }

  if (!data || data.length === 0) {
    throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }

  return getTransaction(userId, id);
}

export async function deleteTransaction(
  userId: string,
  id: string,
  expectedUpdatedAt?: string,
): Promise<void> {
  if (expectedUpdatedAt) {
    const current = await getTransaction(userId, id).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'TRANSACTION_NOT_FOUND') {
        return null;
      }
      throw error;
    });
    if (!current) {
      return;
    }
    if (current.updated_at !== expectedUpdatedAt) {
      throw new AppError(
        'This transaction changed on the server. Review it before deleting it.',
        'SYNC_CONFLICT',
      );
    }
  }

  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id');

  if (error) {
    throw mapDatabaseError(error, 'Unable to delete transaction.');
  }

  if (!data || data.length === 0) {
    throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }
}
