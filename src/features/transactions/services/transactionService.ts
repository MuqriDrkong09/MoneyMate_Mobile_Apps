import { env } from '@/config/env';
import type { FinanceCategory } from '@/features/categories/types';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import {
  createMockTransaction,
  deleteMockTransaction,
  getMockTransaction,
  listMockCategories,
  listMockTransactions,
  updateMockTransaction,
} from '@/features/finance/mockFinanceRepository';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  UpdateTransactionInput,
} from '@/features/transactions/types';
import { AppError, toAppError } from '@/utils/errors';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getSupabaseTransactions(_userId: string): Promise<MoneyTransaction[]> {
  throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
}

export async function listTransactions(userId: string): Promise<MoneyTransaction[]> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      return await getSupabaseTransactions(userId);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return listMockTransactions();
  } catch (error) {
    throw toAppError(error, 'Unable to load transactions.');
  }
}

export async function getTransaction(userId: string, id: string): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      const items = await getSupabaseTransactions(userId);
      const found = items.find((tx) => tx.id === id);
      if (!found) {
        throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
      }
      return found;
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    const found = getMockTransaction(id);
    if (!found) {
      throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
    }
    return found;
  } catch (error) {
    throw toAppError(error, 'Unable to load transaction.');
  }
}

export async function createTransaction(
  _userId: string,
  input: CreateTransactionInput,
): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return createMockTransaction(input);
  } catch (error) {
    throw toAppError(error, 'Unable to create transaction.');
  }
}

export async function updateTransaction(
  _userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return updateMockTransaction(id, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update transaction.');
  }
}

export async function deleteTransaction(_userId: string, id: string): Promise<void> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    deleteMockTransaction(id);
  } catch (error) {
    throw toAppError(error, 'Unable to delete transaction.');
  }
}

export async function listCategories(
  _userId: string,
  type?: 'income' | 'expense',
): Promise<FinanceCategory[]> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(120);
    return listMockCategories(type);
  } catch (error) {
    throw toAppError(error, 'Unable to load categories.');
  }
}

export const transactionQueryKeys = {
  all: ['transactions'] as const,
  lists: () => [...transactionQueryKeys.all, 'list'] as const,
  list: (userId: string) => [...transactionQueryKeys.lists(), userId] as const,
  details: () => [...transactionQueryKeys.all, 'detail'] as const,
  detail: (userId: string, id: string) => [...transactionQueryKeys.details(), userId, id] as const,
};

export const categoryQueryKeys = {
  all: ['categories'] as const,
  list: (userId: string, type?: 'income' | 'expense') =>
    [...categoryQueryKeys.all, 'list', userId, type ?? 'all'] as const,
};

export { analyticsQueryKeys } from '@/features/analytics/services/analyticsService';

