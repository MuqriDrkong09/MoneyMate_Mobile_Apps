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
import { isDeviceOnline, isLikelyOfflineError } from '@/features/offline/network';
import {
  mergePendingTransactions,
  pendingCreateToTransaction,
} from '@/features/offline/pendingTransactions';
import {
  listPendingMutations,
  readTransactionCache,
  saveTransactionCache,
} from '@/features/offline/persistence';
import {
  discardQueuedMutation,
  flushPendingMutations,
  queueOfflineCreate,
  queueOfflineDelete,
  queueOfflineUpdate,
  replaceQueuedCreate,
} from '@/features/offline/syncEngine';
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

async function withPending(userId: string, transactions: MoneyTransaction[]) {
  const pending = (await listPendingMutations(userId)).filter(
    (item): item is Extract<typeof item, { kind: 'create' }> => item.kind === 'create',
  );
  return mergePendingTransactions(transactions, pending);
}

export async function listTransactions(userId: string): Promise<MoneyTransaction[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      if (!(await isDeviceOnline())) {
        const cached = await readTransactionCache(userId);
        return withPending(userId, cached ?? []);
      }
      const transactions = await transactionRepository.listTransactions(userId);
      await saveTransactionCache(userId, transactions);
      return withPending(userId, transactions);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return listMockTransactions();
  } catch (error) {
    if (USE_LIVE_FINANCE_DATA && isLikelyOfflineError(error)) {
      const cached = await readTransactionCache(userId);
      if (cached) {
        return withPending(userId, cached);
      }
    }
    throw toAppError(error, 'Unable to load transactions.');
  }
}

export async function getTransaction(userId: string, id: string): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      if (id.startsWith('pending-')) {
        const pending = (await listPendingMutations(userId)).find((item) => item.id === id);
        if (!pending || pending.kind !== 'create') {
          throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
        }
        return pendingCreateToTransaction(pending);
      }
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
      if (!(await isDeviceOnline())) {
        const queued = await queueOfflineCreate(userId, input);
        return pendingCreateToTransaction(queued);
      }
      try {
        const created = await transactionRepository.createTransaction(userId, input);
        void flushPendingMutations(userId);
        return created;
      } catch (error) {
        if (!isLikelyOfflineError(error)) {
          throw error;
        }
        const queued = await queueOfflineCreate(userId, input);
        return pendingCreateToTransaction(queued);
      }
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
  expectedUpdatedAt?: string,
): Promise<MoneyTransaction> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      if (id.startsWith('pending-')) {
        const queued = await replaceQueuedCreate(id, input);
        return pendingCreateToTransaction(queued);
      }
      if (!(await isDeviceOnline())) {
        if (!expectedUpdatedAt) {
          throw new AppError('Reconnect to edit this transaction.', 'OFFLINE');
        }
        await queueOfflineUpdate({
          userId,
          transactionId: id,
          baseUpdatedAt: expectedUpdatedAt,
          input,
        });
        const current = await transactionRepository.getTransaction(userId, id).catch(() => null);
        return current
          ? { ...current, ...input, description: input.description ?? null }
          : {
              id,
              user_id: userId,
              ...input,
              description: input.description ?? null,
              created_at: expectedUpdatedAt,
              updated_at: expectedUpdatedAt,
              category_name: 'Pending sync',
              category_icon: 'cloud-upload-outline',
            };
      }
      return await transactionRepository.updateTransaction(userId, id, input, expectedUpdatedAt);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return updateMockTransaction(id, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update transaction.');
  }
}

export async function deleteTransaction(
  userId: string,
  id: string,
  expectedUpdatedAt?: string,
): Promise<void> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      if (id.startsWith('pending-')) {
        await discardQueuedMutation(userId, id);
        return;
      }
      if (!(await isDeviceOnline())) {
        if (!expectedUpdatedAt) {
          throw new AppError('Reconnect to delete this transaction.', 'OFFLINE');
        }
        await queueOfflineDelete({ userId, transactionId: id, baseUpdatedAt: expectedUpdatedAt });
        return;
      }
      await transactionRepository.deleteTransaction(userId, id, expectedUpdatedAt);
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
