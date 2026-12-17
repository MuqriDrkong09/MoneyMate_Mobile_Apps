jest.mock('@/features/finance/config', () => ({
  USE_LIVE_FINANCE_DATA: true,
  FINANCE_MOCK_LATENCY_MS: 0,
}));

const mockListTransactionRows = jest.fn();
const mockGetTransactionRow = jest.fn();
const mockCreateTransactionRow = jest.fn();
const mockUpdateTransactionRow = jest.fn();
const mockDeleteTransactionRow = jest.fn();
const mockListCategoryRows = jest.fn();

jest.mock('@/features/offline/network', () => ({
  isDeviceOnline: jest.fn(async () => true),
  isLikelyOfflineError: jest.fn(() => false),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  createTransaction: (...args: unknown[]) => mockCreateTransactionRow(...args),
  updateTransaction: (...args: unknown[]) => mockUpdateTransactionRow(...args),
  deleteTransaction: (...args: unknown[]) => mockDeleteTransactionRow(...args),
  listTransactions: (...args: unknown[]) => mockListTransactionRows(...args),
  getTransaction: (...args: unknown[]) => mockGetTransactionRow(...args),
}));

jest.mock('@/services/supabase/categoryRepository', () => ({
  listCategories: (...args: unknown[]) => mockListCategoryRows(...args),
}));

import { mapDatabaseError } from '@/services/supabase/errors';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listCategories,
  listTransactions,
  updateTransaction,
} from '@/features/transactions/services/transactionService';
import { AppError } from '@/utils/errors';

const input = {
  title: 'Rent',
  amount: 900,
  type: 'expense' as const,
  category_id: 'cat-housing',
  transaction_date: '2026-12-01',
  payment_method: 'bank_transfer' as const,
  description: null,
};

describe('transaction service database errors', () => {
  beforeEach(() => {
    mockListTransactionRows.mockReset();
    mockGetTransactionRow.mockReset();
    mockCreateTransactionRow.mockReset();
    mockUpdateTransactionRow.mockReset();
    mockDeleteTransactionRow.mockReset();
    mockListCategoryRows.mockReset();
  });

  it('preserves a permission error when creating a transaction', async () => {
    mockCreateTransactionRow.mockRejectedValue(
      mapDatabaseError(
        { code: '42501', message: 'permission denied' },
        'Unable to create transaction.',
      ),
    );

    await expect(createTransaction('user-1', input)).rejects.toMatchObject({
      code: 'DB_FORBIDDEN',
    });
  });

  it('preserves an expired session when updating a transaction', async () => {
    mockUpdateTransactionRow.mockRejectedValue(
      mapDatabaseError({ message: 'JWT expired' }, 'Unable to update transaction.'),
    );

    await expect(
      updateTransaction('user-1', 'tx-1', input, '2026-12-01T00:00:00.000Z'),
    ).rejects.toBeInstanceOf(AppError);
    await expect(updateTransaction('user-1', 'tx-1', input)).rejects.toMatchObject({
      code: 'DB_UNAUTHORIZED',
    });
  });

  it('preserves a permission error when listing transactions', async () => {
    mockListTransactionRows.mockRejectedValue(
      mapDatabaseError(
        { code: '42501', message: 'permission denied' },
        'Unable to load transactions.',
      ),
    );

    await expect(listTransactions('user-1')).rejects.toMatchObject({ code: 'DB_FORBIDDEN' });
  });

  it('preserves an expired session when loading one transaction', async () => {
    mockGetTransactionRow.mockRejectedValue(
      mapDatabaseError({ message: 'JWT expired' }, 'Unable to load transaction.'),
    );

    await expect(getTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      code: 'DB_UNAUTHORIZED',
    });
  });

  it('preserves a missing row when deleting a transaction', async () => {
    mockDeleteTransactionRow.mockRejectedValue(
      mapDatabaseError({ code: 'PGRST116', message: 'no rows' }, 'Unable to delete transaction.'),
    );

    await expect(deleteTransaction('user-1', 'missing')).rejects.toMatchObject({
      code: 'DB_NOT_FOUND',
    });
  });

  it('preserves a missing category list', async () => {
    mockListCategoryRows.mockRejectedValue(
      mapDatabaseError({ code: 'PGRST116', message: 'no rows' }, 'Unable to load categories.'),
    );

    await expect(listCategories('user-1', 'income')).rejects.toMatchObject({
      code: 'DB_NOT_FOUND',
    });
  });
});
