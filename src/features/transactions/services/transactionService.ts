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
import * as categoryRepository from '@/services/supabase/categoryRepository';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import { AppError, toAppError } from '@/utils/errors';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function listTransactions(userId: string): Promise<MoneyTransaction[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await transactionRepository.listTransactions(userId);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return listMockTransactions();
  } catch (error) {
    throw toAppError(error, 'Unable to load transactions.');
  }
}

export async function getTransaction(userId: string, id: string): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await transactionRepository.getTransaction(userId, id);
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
  userId: string,
  input: CreateTransactionInput,
): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await transactionRepository.createTransaction(userId, input);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return createMockTransaction(input);
  } catch (error) {
    throw toAppError(error, 'Unable to create transaction.');
  }
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await transactionRepository.updateTransaction(userId, id, input);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return updateMockTransaction(id, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update transaction.');
  }
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      await transactionRepository.deleteTransaction(userId, id);
      return;
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    deleteMockTransaction(id);
  } catch (error) {
    throw toAppError(error, 'Unable to delete transaction.');
  }
}

export async function listCategories(
  userId: string,
  type?: 'income' | 'expense',
): Promise<FinanceCategory[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await categoryRepository.listCategories(userId, type);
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
