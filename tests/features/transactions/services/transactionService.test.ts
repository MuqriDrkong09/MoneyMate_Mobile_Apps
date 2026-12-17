const mockFinanceConfig = { live: true, latency: 0 };
const mockIsOnline = jest.fn();
const mockIsOfflineError = jest.fn();
const mockListRows = jest.fn();
const mockGetRow = jest.fn();
const mockCreateRow = jest.fn();
const mockUpdateRow = jest.fn();
const mockDeleteRow = jest.fn();
const mockListCategories = jest.fn();
const mockListPending = jest.fn();
const mockReadCache = jest.fn();
const mockSaveCache = jest.fn();
const mockQueueCreate = jest.fn();
const mockQueueUpdate = jest.fn();
const mockQueueDelete = jest.fn();
const mockReplaceCreate = jest.fn();
const mockDiscard = jest.fn();
const mockFlush = jest.fn();
const mockListMockTransactions = jest.fn();
const mockGetMockTransaction = jest.fn();
const mockCreateMockTransaction = jest.fn();
const mockUpdateMockTransaction = jest.fn();
const mockDeleteMockTransaction = jest.fn();
const mockListMockCategories = jest.fn();

jest.mock('@/features/finance/config', () => ({
  get USE_LIVE_FINANCE_DATA() {
    return mockFinanceConfig.live;
  },
  get FINANCE_MOCK_LATENCY_MS() {
    return mockFinanceConfig.latency;
  },
}));

jest.mock('@/features/offline/network', () => ({
  isDeviceOnline: () => mockIsOnline(),
  isLikelyOfflineError: (error: unknown) => mockIsOfflineError(error),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  listTransactions: (...args: unknown[]) => mockListRows(...args),
  getTransaction: (...args: unknown[]) => mockGetRow(...args),
  createTransaction: (...args: unknown[]) => mockCreateRow(...args),
  updateTransaction: (...args: unknown[]) => mockUpdateRow(...args),
  deleteTransaction: (...args: unknown[]) => mockDeleteRow(...args),
}));

jest.mock('@/services/supabase/categoryRepository', () => ({
  listCategories: (...args: unknown[]) => mockListCategories(...args),
}));

jest.mock('@/features/offline/persistence', () => ({
  listPendingMutations: (...args: unknown[]) => mockListPending(...args),
  readTransactionCache: (...args: unknown[]) => mockReadCache(...args),
  saveTransactionCache: (...args: unknown[]) => mockSaveCache(...args),
}));

jest.mock('@/features/offline/syncEngine', () => ({
  queueOfflineCreate: (...args: unknown[]) => mockQueueCreate(...args),
  queueOfflineUpdate: (...args: unknown[]) => mockQueueUpdate(...args),
  queueOfflineDelete: (...args: unknown[]) => mockQueueDelete(...args),
  replaceQueuedCreate: (...args: unknown[]) => mockReplaceCreate(...args),
  discardQueuedMutation: (...args: unknown[]) => mockDiscard(...args),
  flushPendingMutations: (...args: unknown[]) => mockFlush(...args),
}));

jest.mock('@/features/finance/mockFinanceRepository', () => ({
  listMockTransactions: () => mockListMockTransactions(),
  getMockTransaction: (id: string) => mockGetMockTransaction(id),
  createMockTransaction: (input: unknown) => mockCreateMockTransaction(input),
  updateMockTransaction: (id: string, input: unknown) => mockUpdateMockTransaction(id, input),
  deleteMockTransaction: (id: string) => mockDeleteMockTransaction(id),
  listMockCategories: (type?: 'income' | 'expense') => mockListMockCategories(type),
}));

import type { PendingCreate } from '@/features/offline/persistence';
import { pendingCreateToTransaction } from '@/features/offline/pendingTransactions';
import { analyticsQueryKeys as analyticsKeys } from '@/features/analytics/services/analyticsService';
import {
  analyticsQueryKeys,
  categoryQueryKeys,
  createTransaction,
  deleteTransaction,
  getTransaction,
  listCategories,
  listTransactions,
  transactionQueryKeys,
  updateTransaction,
} from '@/features/transactions/services/transactionService';
import type { CreateTransactionInput, MoneyTransaction } from '@/features/transactions/types';
import { AppError } from '@/utils/errors';

const input: CreateTransactionInput = {
  title: 'Rent',
  amount: 900,
  type: 'expense',
  category_id: 'cat-housing',
  transaction_date: '2026-12-01',
  payment_method: 'bank_transfer',
  description: null,
};

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: 'tx-1',
    user_id: 'user-1',
    title: 'Rent',
    amount: 900,
    type: 'expense',
    category_id: 'cat-housing',
    description: null,
    transaction_date: '2026-12-01',
    payment_method: 'bank_transfer',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-02T00:00:00.000Z',
    category_name: 'Housing',
    category_icon: 'home-outline',
    ...overrides,
  };
}

function pendingCreate(overrides: Partial<PendingCreate> = {}): PendingCreate {
  return {
    kind: 'create',
    id: 'pending-1',
    userId: 'user-1',
    clientId: 'client-1',
    input,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('transactionService', () => {
  beforeEach(() => {
    mockFinanceConfig.live = true;
    mockFinanceConfig.latency = 0;
    mockIsOnline.mockReset();
    mockIsOnline.mockResolvedValue(true);
    mockIsOfflineError.mockReset();
    mockIsOfflineError.mockReturnValue(false);
    mockListRows.mockReset();
    mockGetRow.mockReset();
    mockCreateRow.mockReset();
    mockUpdateRow.mockReset();
    mockDeleteRow.mockReset();
    mockListCategories.mockReset();
    mockListPending.mockReset();
    mockListPending.mockResolvedValue([]);
    mockReadCache.mockReset();
    mockReadCache.mockResolvedValue(null);
    mockSaveCache.mockReset();
    mockSaveCache.mockResolvedValue(undefined);
    mockQueueCreate.mockReset();
    mockQueueUpdate.mockReset();
    mockQueueDelete.mockReset();
    mockReplaceCreate.mockReset();
    mockDiscard.mockReset();
    mockFlush.mockReset();
    mockFlush.mockResolvedValue(undefined);
    mockListMockTransactions.mockReset();
    mockGetMockTransaction.mockReset();
    mockCreateMockTransaction.mockReset();
    mockUpdateMockTransaction.mockReset();
    mockDeleteMockTransaction.mockReset();
    mockListMockCategories.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('builds transaction, category, and analytics query keys', () => {
    expect(transactionQueryKeys.all).toEqual(['transactions']);
    expect(transactionQueryKeys.lists()).toEqual(['transactions', 'list']);
    expect(transactionQueryKeys.list('user-1')).toEqual(['transactions', 'list', 'user-1']);
    expect(transactionQueryKeys.details()).toEqual(['transactions', 'detail']);
    expect(transactionQueryKeys.detail('user-1', 'tx-1')).toEqual([
      'transactions',
      'detail',
      'user-1',
      'tx-1',
    ]);
    expect(categoryQueryKeys.all).toEqual(['categories']);
    expect(categoryQueryKeys.list('user-1')).toEqual(['categories', 'list', 'user-1', 'all']);
    expect(categoryQueryKeys.list('user-1', 'income')).toEqual([
      'categories',
      'list',
      'user-1',
      'income',
    ]);
    expect(categoryQueryKeys.list('user-1', 'expense')).toEqual([
      'categories',
      'list',
      'user-1',
      'expense',
    ]);
    expect(analyticsQueryKeys).toBe(analyticsKeys);
  });

  it('returns mock transactions after the mock latency', async () => {
    jest.useFakeTimers();
    mockFinanceConfig.live = false;
    mockFinanceConfig.latency = 25;
    const rows = [transaction()];
    mockListMockTransactions.mockReturnValue(rows);
    let settled = false;

    const pending = listTransactions('user-1').then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();

    expect(settled).toBe(false);
    expect(mockIsOnline).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(25);
    await expect(pending).resolves.toBe(rows);
    expect(mockListRows).not.toHaveBeenCalled();
  });

  it('returns one mock transaction and rejects a missing mock transaction', async () => {
    mockFinanceConfig.live = false;
    const row = transaction();
    mockGetMockTransaction.mockReturnValueOnce(row).mockReturnValueOnce(undefined);

    await expect(getTransaction('user-1', 'tx-1')).resolves.toBe(row);
    await expect(getTransaction('user-1', 'missing')).rejects.toMatchObject({
      message: 'Transaction not found.',
      code: 'TRANSACTION_NOT_FOUND',
    });
    expect(mockGetMockTransaction).toHaveBeenNthCalledWith(1, 'tx-1');
  });

  it('creates, updates, and deletes mock transactions', async () => {
    mockFinanceConfig.live = false;
    const created = transaction({ id: 'created' });
    const updated = transaction({ title: 'Updated rent' });
    mockCreateMockTransaction.mockReturnValue(created);
    mockUpdateMockTransaction.mockReturnValue(updated);

    await expect(createTransaction('user-1', input)).resolves.toBe(created);
    await expect(updateTransaction('user-1', 'tx-1', input)).resolves.toBe(updated);
    await expect(deleteTransaction('user-1', 'tx-1')).resolves.toBeUndefined();

    expect(mockCreateMockTransaction).toHaveBeenCalledWith(input);
    expect(mockUpdateMockTransaction).toHaveBeenCalledWith('tx-1', input);
    expect(mockDeleteMockTransaction).toHaveBeenCalledWith('tx-1');
    expect(mockCreateRow).not.toHaveBeenCalled();
  });

  it('wraps mock finance failures without reading the offline cache', async () => {
    jest.useFakeTimers();
    mockFinanceConfig.live = false;
    mockListMockTransactions.mockImplementation(() => {
      throw new Error('   ');
    });
    const listed = expect(listTransactions('user-1')).rejects.toMatchObject({
      message: 'Unable to load transactions.',
    });
    await jest.advanceTimersByTimeAsync(0);
    await listed;
    expect(mockReadCache).not.toHaveBeenCalled();
    expect(mockIsOfflineError).not.toHaveBeenCalled();

    mockGetMockTransaction.mockImplementation(() => {
      throw new Error('missing row');
    });
    const loaded = expect(getTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      message: 'missing row',
    });
    await jest.advanceTimersByTimeAsync(0);
    await loaded;

    const denied = new AppError('Mock down', 'MOCK');
    mockCreateMockTransaction.mockImplementation(() => {
      throw denied;
    });
    const created = expect(createTransaction('user-1', input)).rejects.toBe(denied);
    await jest.advanceTimersByTimeAsync(0);
    await created;

    mockUpdateMockTransaction.mockImplementation(() => {
      throw new Error('   ');
    });
    const updated = expect(updateTransaction('user-1', 'tx-1', input)).rejects.toMatchObject({
      message: 'Unable to update transaction.',
    });
    await jest.advanceTimersByTimeAsync(0);
    await updated;

    mockDeleteMockTransaction.mockImplementation(() => {
      throw new Error('disk');
    });
    const deleted = expect(deleteTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      message: 'disk',
    });
    await jest.advanceTimersByTimeAsync(0);
    await deleted;

    mockListMockCategories.mockImplementation(() => {
      throw new Error('   ');
    });
    const categories = expect(listCategories('user-1')).rejects.toMatchObject({
      message: 'Unable to load categories.',
    });
    await jest.advanceTimersByTimeAsync(120);
    await categories;
    expect(mockListMockCategories).toHaveBeenCalledWith(undefined);
  });

  it('waits before returning mock categories for the requested type', async () => {
    jest.useFakeTimers();
    mockFinanceConfig.live = false;
    mockListMockCategories.mockReturnValue([{ id: 'food' }]);
    let settled = false;

    const pending = listCategories('user-1', 'expense').then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();

    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(119);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toEqual([{ id: 'food' }]);
    expect(mockListMockCategories).toHaveBeenCalledWith('expense');
    expect(mockListCategories).not.toHaveBeenCalled();
  });

  it('lists cached transactions with only pending creates while offline', async () => {
    mockIsOnline.mockResolvedValue(false);
    const cached = [transaction()];
    const create = pendingCreate();
    mockReadCache.mockResolvedValue(cached);
    mockListPending.mockResolvedValue([
      create,
      { kind: 'update', id: 'pending-update' },
      { kind: 'delete', id: 'pending-delete' },
    ]);

    await expect(listTransactions('user-1')).resolves.toEqual([
      pendingCreateToTransaction(create),
      ...cached,
    ]);
    expect(mockReadCache).toHaveBeenCalledWith('user-1');
    expect(mockListRows).not.toHaveBeenCalled();
    expect(mockSaveCache).not.toHaveBeenCalled();
  });

  it('uses an empty cache when the device is offline and nothing is stored', async () => {
    mockIsOnline.mockResolvedValue(false);
    const create = pendingCreate();
    mockListPending.mockResolvedValue([create]);

    await expect(listTransactions('user-1')).resolves.toEqual([pendingCreateToTransaction(create)]);
    expect(mockReadCache).toHaveBeenCalledWith('user-1');
  });

  it('saves the live list and places pending creates first', async () => {
    const rows = [transaction()];
    const create = pendingCreate({ status: 'conflict' });
    mockListRows.mockResolvedValue(rows);
    mockListPending.mockResolvedValue([create]);

    await expect(listTransactions('user-1')).resolves.toEqual([
      pendingCreateToTransaction(create),
      ...rows,
    ]);
    expect(mockListRows).toHaveBeenCalledWith('user-1');
    expect(mockSaveCache).toHaveBeenCalledWith('user-1', rows);
  });

  it('falls back to a cached list when a live load fails offline', async () => {
    const cached = [transaction({ id: 'cached' })];
    mockListRows.mockRejectedValue(new Error('network down'));
    mockIsOfflineError.mockReturnValue(true);
    mockReadCache.mockResolvedValue(cached);

    await expect(listTransactions('user-1')).resolves.toEqual(cached);

    mockReadCache.mockResolvedValue([]);
    await expect(listTransactions('user-1')).resolves.toEqual([]);
  });

  it('wraps a live list failure when there is no cached list', async () => {
    mockListRows.mockRejectedValue(new Error('network down'));
    mockIsOfflineError.mockReturnValueOnce(true).mockReturnValueOnce(false);

    await expect(listTransactions('user-1')).rejects.toMatchObject({
      name: 'AppError',
      message: 'network down',
    });

    mockListRows.mockRejectedValue(null);
    await expect(listTransactions('user-1')).rejects.toMatchObject({
      message: 'Unable to load transactions.',
    });
  });

  it('loads a pending create without calling the transaction repository', async () => {
    mockIsOnline.mockResolvedValue(false);
    const create = pendingCreate();
    mockListPending.mockResolvedValue([create, { kind: 'update', id: 'pending-1' }]);

    await expect(getTransaction('user-1', 'pending-1')).resolves.toEqual(
      pendingCreateToTransaction(create),
    );
    expect(mockGetRow).not.toHaveBeenCalled();
  });

  it('rejects a pending id that is missing or is not a create', async () => {
    mockListPending.mockResolvedValue([{ kind: 'delete', id: 'pending-9' }]);

    await expect(getTransaction('user-1', 'pending-9')).rejects.toMatchObject({
      message: 'Transaction not found.',
      code: 'TRANSACTION_NOT_FOUND',
    });

    mockListPending.mockResolvedValue([]);
    await expect(getTransaction('user-1', 'pending-missing')).rejects.toMatchObject({
      code: 'TRANSACTION_NOT_FOUND',
    });
  });

  it('loads a live transaction and wraps a repository failure', async () => {
    const row = transaction();
    mockGetRow.mockResolvedValueOnce(row);
    await expect(getTransaction('user-1', 'tx-1')).resolves.toBe(row);
    expect(mockGetRow).toHaveBeenCalledWith('user-1', 'tx-1');

    const failure = new AppError('Session expired', 'DB_UNAUTHORIZED');
    mockGetRow.mockRejectedValueOnce(failure);
    await expect(getTransaction('user-1', 'tx-1')).rejects.toBe(failure);

    mockGetRow.mockRejectedValueOnce(new Error('   '));
    await expect(getTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      message: 'Unable to load transaction.',
    });
  });

  it('queues a create while offline and does not flush', async () => {
    mockIsOnline.mockResolvedValue(false);
    const queued = pendingCreate();
    mockQueueCreate.mockResolvedValue(queued);

    await expect(createTransaction('user-1', input)).resolves.toEqual(
      pendingCreateToTransaction(queued),
    );
    expect(mockQueueCreate).toHaveBeenCalledWith('user-1', input);
    expect(mockCreateRow).not.toHaveBeenCalled();
    expect(mockFlush).not.toHaveBeenCalled();
  });

  it('creates online and flushes the queue without waiting for it', async () => {
    let releaseFlush: (value?: void) => void = () => undefined;
    mockFlush.mockReturnValue(
      new Promise<void>((resolve) => {
        releaseFlush = resolve;
      }),
    );
    const created = transaction({ id: 'created' });
    mockCreateRow.mockResolvedValue(created);

    await expect(createTransaction('user-1', input)).resolves.toBe(created);
    expect(mockFlush).toHaveBeenCalledWith('user-1');
    expect(mockQueueCreate).not.toHaveBeenCalled();
    releaseFlush();
  });

  it('queues a create when the live insert fails because the device is offline', async () => {
    const queued = pendingCreate({ id: 'pending-2' });
    mockCreateRow.mockRejectedValue(new Error('failed to fetch'));
    mockIsOfflineError.mockReturnValue(true);
    mockQueueCreate.mockResolvedValue(queued);

    await expect(createTransaction('user-1', input)).resolves.toEqual(
      pendingCreateToTransaction(queued),
    );
    expect(mockFlush).not.toHaveBeenCalled();
  });

  it('wraps a live create failure that is not an offline error', async () => {
    const forbidden = new AppError('Not allowed', 'DB_FORBIDDEN');
    mockCreateRow.mockRejectedValueOnce(forbidden);
    await expect(createTransaction('user-1', input)).rejects.toBe(forbidden);

    mockCreateRow.mockRejectedValueOnce('offline');
    await expect(createTransaction('user-1', input)).rejects.toMatchObject({ message: 'offline' });

    mockCreateRow.mockRejectedValueOnce(new Error('   '));
    await expect(createTransaction('user-1', input)).rejects.toMatchObject({
      message: 'Unable to create transaction.',
    });
  });

  it('replaces a queued create even while the device is offline', async () => {
    mockIsOnline.mockResolvedValue(false);
    const queued = pendingCreate({ id: 'pending-3', input: { ...input, title: 'Edited' } });
    mockReplaceCreate.mockResolvedValue(queued);

    await expect(updateTransaction('user-1', 'pending-3', input)).resolves.toEqual(
      pendingCreateToTransaction(queued),
    );
    expect(mockReplaceCreate).toHaveBeenCalledWith('pending-3', input);
    expect(mockUpdateRow).not.toHaveBeenCalled();
  });

  it('requires a known revision before queueing an offline edit', async () => {
    mockIsOnline.mockResolvedValue(false);

    await expect(updateTransaction('user-1', 'tx-1', input)).rejects.toMatchObject({
      message: 'Reconnect to edit this transaction.',
      code: 'OFFLINE',
    });
    expect(mockQueueUpdate).not.toHaveBeenCalled();
  });

  it('queues an offline edit and overlays it on the current transaction', async () => {
    mockIsOnline.mockResolvedValue(false);
    const current = transaction();
    const edited = { ...input, title: 'Edited rent', description: 'December' };
    mockGetRow.mockResolvedValue(current);

    await expect(
      updateTransaction('user-1', 'tx-1', edited, '2026-12-02T00:00:00.000Z'),
    ).resolves.toEqual({ ...current, ...edited });
    expect(mockQueueUpdate).toHaveBeenCalledWith({
      userId: 'user-1',
      transactionId: 'tx-1',
      baseUpdatedAt: '2026-12-02T00:00:00.000Z',
      input: edited,
    });
    expect(mockUpdateRow).not.toHaveBeenCalled();
  });

  it('clears the saved description when an offline edit sends null', async () => {
    mockIsOnline.mockResolvedValue(false);
    const current = transaction({ description: 'Keep me' });
    const edited = { ...input, description: null };
    mockGetRow.mockResolvedValue(current);

    await expect(updateTransaction('user-1', 'tx-1', edited, current.updated_at)).resolves.toEqual({
      ...current,
      ...edited,
      description: null,
    });
  });

  it('returns a pending local transaction when the offline edit has no saved row', async () => {
    mockIsOnline.mockResolvedValue(false);
    const edited = { ...input, description: undefined };
    mockGetRow.mockRejectedValue(new Error('missing'));

    await expect(
      updateTransaction('user-1', 'tx-1', edited, '2026-12-02T00:00:00.000Z'),
    ).resolves.toEqual({
      id: 'tx-1',
      user_id: 'user-1',
      ...edited,
      description: null,
      created_at: '2026-12-02T00:00:00.000Z',
      updated_at: '2026-12-02T00:00:00.000Z',
      category_name: 'Pending sync',
      category_icon: 'cloud-upload-outline',
    });

    mockGetRow.mockResolvedValue(null);
    await expect(
      updateTransaction('user-1', 'tx-1', edited, '2026-12-02T00:00:00.000Z'),
    ).resolves.toEqual({
      id: 'tx-1',
      user_id: 'user-1',
      ...edited,
      description: null,
      created_at: '2026-12-02T00:00:00.000Z',
      updated_at: '2026-12-02T00:00:00.000Z',
      category_name: 'Pending sync',
      category_icon: 'cloud-upload-outline',
    });
  });

  it('updates a live transaction and wraps other update failures', async () => {
    const updated = transaction({ title: 'Edited rent' });
    mockUpdateRow.mockResolvedValueOnce(updated);

    await expect(
      updateTransaction('user-1', 'tx-1', input, '2026-12-02T00:00:00.000Z'),
    ).resolves.toBe(updated);
    expect(mockUpdateRow).toHaveBeenCalledWith('user-1', 'tx-1', input, '2026-12-02T00:00:00.000Z');

    mockUpdateRow.mockRejectedValueOnce(new Error('   '));
    await expect(updateTransaction('user-1', 'tx-1', input)).rejects.toMatchObject({
      message: 'Unable to update transaction.',
    });
  });

  it('discards a queued create when that pending transaction is deleted', async () => {
    mockIsOnline.mockResolvedValue(false);

    await expect(deleteTransaction('user-1', 'pending-1')).resolves.toBeUndefined();
    expect(mockDiscard).toHaveBeenCalledWith('user-1', 'pending-1');
    expect(mockDeleteRow).not.toHaveBeenCalled();
  });

  it('requires a known revision before queueing an offline delete', async () => {
    mockIsOnline.mockResolvedValue(false);

    await expect(deleteTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      message: 'Reconnect to delete this transaction.',
      code: 'OFFLINE',
    });
    expect(mockQueueDelete).not.toHaveBeenCalled();
  });

  it('queues an offline delete and deletes online when the device is connected', async () => {
    mockIsOnline.mockResolvedValueOnce(false);
    await expect(
      deleteTransaction('user-1', 'tx-1', '2026-12-02T00:00:00.000Z'),
    ).resolves.toBeUndefined();
    expect(mockQueueDelete).toHaveBeenCalledWith({
      userId: 'user-1',
      transactionId: 'tx-1',
      baseUpdatedAt: '2026-12-02T00:00:00.000Z',
    });

    mockIsOnline.mockResolvedValueOnce(true);
    mockDeleteRow.mockResolvedValue(undefined);
    await expect(deleteTransaction('user-1', 'tx-9')).resolves.toBeUndefined();
    expect(mockDeleteRow).toHaveBeenCalledWith('user-1', 'tx-9', undefined);

    await expect(
      deleteTransaction('user-1', 'tx-9', '2026-12-02T00:00:00.000Z'),
    ).resolves.toBeUndefined();
    expect(mockDeleteRow).toHaveBeenCalledWith('user-1', 'tx-9', '2026-12-02T00:00:00.000Z');
  });

  it('wraps a live delete failure', async () => {
    mockDeleteRow.mockRejectedValue(new Error('   '));

    await expect(deleteTransaction('user-1', 'tx-1')).rejects.toMatchObject({
      message: 'Unable to delete transaction.',
    });
  });

  it('lists live categories with and without a type filter', async () => {
    mockListCategories.mockResolvedValueOnce([{ id: 'salary' }]).mockResolvedValueOnce([]);

    await expect(listCategories('user-1', 'income')).resolves.toEqual([{ id: 'salary' }]);
    await expect(listCategories('user-1')).resolves.toEqual([]);
    expect(mockListCategories).toHaveBeenNthCalledWith(1, 'user-1', 'income');
    expect(mockListCategories).toHaveBeenNthCalledWith(2, 'user-1', undefined);
  });

  it('wraps a category load failure', async () => {
    mockListCategories.mockRejectedValue(new Error('   '));

    await expect(listCategories('user-1', 'expense')).rejects.toMatchObject({
      message: 'Unable to load categories.',
    });
  });
});
