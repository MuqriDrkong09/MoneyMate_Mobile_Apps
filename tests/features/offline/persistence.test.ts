import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DashboardSummary } from '@/features/dashboard/types';
import {
  enqueueMutation,
  listPendingMutations,
  readDashboardCache,
  readTransactionCache,
  removeMutation,
  replaceMutation,
  saveDashboardCache,
  saveTransactionCache,
  type PendingCreate,
  type PendingDelete,
  type PendingMutation,
  type PendingUpdate,
} from '@/features/offline/persistence';
import type { CreateTransactionInput, MoneyTransaction } from '@/features/transactions/types';

const ISO = '2026-12-18T03:04:05.000Z';
const QUEUE_KEY = 'moneymate.sync.queue.v1';

const input: CreateTransactionInput = {
  title: 'Lunch',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  description: 'Nasi',
  transaction_date: '2026-12-18',
  payment_method: 'cash',
};

const transaction: MoneyTransaction = {
  id: 'tx-1',
  user_id: 'user-1',
  title: 'Lunch',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  description: null,
  transaction_date: '2026-12-18',
  payment_method: 'cash',
  created_at: ISO,
  updated_at: ISO,
  category_name: 'Food',
  category_icon: 'food-outline',
};

const summary: DashboardSummary = {
  monthKey: '2026-12',
  monthLabel: 'December 2026',
  currency: 'MYR',
  totalBalance: 10,
  monthlyIncome: 20,
  monthlyExpenses: 10,
  balanceTrendPercent: null,
  chart: [{ label: 'W1', income: 20, expense: 10 }],
  recentTransactions: [
    {
      id: 'tx-1',
      title: 'Lunch',
      category: 'Food',
      amount: 12.5,
      type: 'expense',
      occurredAt: ISO,
      dateLabel: 'Today',
      icon: 'food-outline',
    },
  ],
  budgets: [{ id: 'bdg-1', name: 'Food', spent: 12.5, limit: 100, icon: 'food-outline' }],
};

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
    createdAt: ISO,
    ...overrides,
  };
}

function pendingUpdate(overrides: Partial<PendingUpdate> = {}): PendingUpdate {
  return {
    kind: 'update',
    id: 'pending-2',
    userId: 'user-1',
    transactionId: 'tx-1',
    baseUpdatedAt: ISO,
    input,
    attempts: 1,
    lastError: 'timeout',
    status: 'pending',
    createdAt: ISO,
    ...overrides,
  };
}

function pendingDelete(overrides: Partial<PendingDelete> = {}): PendingDelete {
  return {
    kind: 'delete',
    id: 'pending-3',
    userId: 'user-2',
    transactionId: 'tx-2',
    baseUpdatedAt: ISO,
    attempts: 2,
    lastError: null,
    status: 'conflict',
    createdAt: ISO,
    ...overrides,
  };
}

async function seedQueue(items: PendingMutation[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

describe('offline persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(ISO);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('pending mutations', () => {
    it('returns an empty queue when nothing is stored', async () => {
      await expect(listPendingMutations()).resolves.toEqual([]);
      await expect(listPendingMutations('user-1')).resolves.toEqual([]);
    });

    it.each([
      ['empty', ''],
      ['null', 'null'],
      ['an object', '{}'],
      ['a number', '4'],
    ])('returns an empty queue when the stored value is %s', async (_label, raw) => {
      await AsyncStorage.setItem(QUEUE_KEY, raw);

      await expect(listPendingMutations()).resolves.toEqual([]);
    });

    it('rejects when the stored queue is not valid json', async () => {
      await AsyncStorage.setItem(QUEUE_KEY, '{');

      await expect(listPendingMutations()).rejects.toThrow(SyntaxError);
    });

    it('rejects when the queue cannot be read or written', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read failed'));
      await expect(listPendingMutations()).rejects.toThrow('read failed');

      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('write failed'));
      await expect(enqueueMutation(pendingCreate())).rejects.toThrow('write failed');
    });

    it('keeps every kind and filters by a user id', async () => {
      const created = pendingCreate();
      const updated = pendingUpdate();
      const deleted = pendingDelete();
      await seedQueue([created, updated, deleted]);

      await expect(listPendingMutations()).resolves.toEqual([created, updated, deleted]);
      await expect(listPendingMutations('')).resolves.toEqual([created, updated, deleted]);
      await expect(listPendingMutations('user-1')).resolves.toEqual([created, updated]);
      await expect(listPendingMutations('user-2')).resolves.toEqual([deleted]);
      await expect(listPendingMutations('missing')).resolves.toEqual([]);
    });

    it('prepends a mutation and replaces an existing id', async () => {
      const original = pendingCreate();
      const other = pendingUpdate();
      const duplicate = pendingCreate({ id: original.id });
      await seedQueue([original, other, duplicate]);

      const replacement = pendingCreate({
        id: original.id,
        attempts: 3,
        lastError: 'offline',
        status: 'conflict',
      });
      await enqueueMutation(replacement);

      await expect(listPendingMutations()).resolves.toEqual([replacement, other]);
      await expect(AsyncStorage.getItem(QUEUE_KEY)).resolves.toBe(
        JSON.stringify([replacement, other]),
      );
    });

    it('replaces one mutation and leaves the others in place', async () => {
      const created = pendingCreate();
      const updated = pendingUpdate();
      const deleted = pendingDelete();
      await seedQueue([created, updated, deleted]);
      const next = pendingUpdate({ id: updated.id, attempts: 4, status: 'conflict' });

      await replaceMutation(updated.id, next);

      await expect(listPendingMutations()).resolves.toEqual([created, next, deleted]);

      await replaceMutation('missing', pendingCreate({ id: 'missing' }));

      await expect(listPendingMutations()).resolves.toEqual([created, next, deleted]);
    });

    it('removes one mutation and leaves the others in place', async () => {
      const created = pendingCreate();
      const updated = pendingUpdate();
      const duplicate = pendingCreate({ clientId: 'client-2' });
      await seedQueue([created, updated, duplicate]);

      await removeMutation(created.id);

      await expect(listPendingMutations()).resolves.toEqual([updated]);

      await removeMutation('missing');

      await expect(listPendingMutations()).resolves.toEqual([updated]);
    });
  });

  describe('transaction cache', () => {
    it('saves and reads transactions for a user', async () => {
      await saveTransactionCache('user-1', [transaction]);

      await expect(AsyncStorage.getItem('moneymate.cache.v1.transactions.user-1')).resolves.toBe(
        JSON.stringify({ savedAt: ISO, transactions: [transaction] }),
      );
      await expect(readTransactionCache('user-1')).resolves.toEqual([transaction]);
      await expect(readTransactionCache('user-2')).resolves.toBeNull();
    });

    it('uses the user id as part of the cache key', async () => {
      await saveTransactionCache('', []);

      await expect(AsyncStorage.getItem('moneymate.cache.v1.transactions.')).resolves.toBe(
        JSON.stringify({ savedAt: ISO, transactions: [] }),
      );
      await expect(readTransactionCache('')).resolves.toEqual([]);
    });

    it.each([
      ['missing', null],
      ['empty', ''],
    ])('returns null when the transaction cache is %s', async (_label, raw) => {
      if (raw !== null) {
        await AsyncStorage.setItem('moneymate.cache.v1.transactions.user-1', raw);
      }

      await expect(readTransactionCache('user-1')).resolves.toBeNull();
    });

    it.each([
      ['missing', { savedAt: ISO }],
      ['null', { transactions: null }],
    ])('returns null when the transaction list is %s', async (_label, stored) => {
      await AsyncStorage.setItem('moneymate.cache.v1.transactions.user-1', JSON.stringify(stored));

      await expect(readTransactionCache('user-1')).resolves.toBeNull();
    });

    it('returns a non-list transaction payload unchanged', async () => {
      await AsyncStorage.setItem(
        'moneymate.cache.v1.transactions.user-1',
        JSON.stringify({ transactions: { id: 'tx-1' } }),
      );

      await expect(readTransactionCache('user-1')).resolves.toEqual({ id: 'tx-1' });
    });

    it('rejects when the transaction cache is not valid json', async () => {
      await AsyncStorage.setItem('moneymate.cache.v1.transactions.user-1', '{');

      await expect(readTransactionCache('user-1')).rejects.toThrow(SyntaxError);
    });
  });

  describe('dashboard cache', () => {
    it('saves and reads a month summary', async () => {
      await saveDashboardCache('user-1', '2026-12', summary);

      await expect(
        AsyncStorage.getItem('moneymate.cache.v1.dashboard.user-1.2026-12'),
      ).resolves.toBe(JSON.stringify({ savedAt: ISO, summary }));
      await expect(readDashboardCache('user-1', '2026-12')).resolves.toEqual(summary);
      await expect(readDashboardCache('user-1', '2026-11')).resolves.toBeNull();
      await expect(readDashboardCache('user-2', '2026-12')).resolves.toBeNull();
    });

    it('keeps a blank user id and month in the cache key', async () => {
      await saveDashboardCache('', '', summary);

      await expect(AsyncStorage.getItem('moneymate.cache.v1.dashboard..')).resolves.toBe(
        JSON.stringify({ savedAt: ISO, summary }),
      );
      await expect(readDashboardCache('', '')).resolves.toEqual(summary);
    });

    it.each([
      ['missing', null],
      ['empty', ''],
    ])('returns null when the dashboard cache is %s', async (_label, raw) => {
      if (raw !== null) {
        await AsyncStorage.setItem('moneymate.cache.v1.dashboard.user-1.2026-12', raw);
      }

      await expect(readDashboardCache('user-1', '2026-12')).resolves.toBeNull();
    });

    it.each([
      ['missing', { savedAt: ISO }],
      ['null', { summary: null }],
    ])('returns null when the summary is %s', async (_label, stored) => {
      await AsyncStorage.setItem(
        'moneymate.cache.v1.dashboard.user-1.2026-12',
        JSON.stringify(stored),
      );

      await expect(readDashboardCache('user-1', '2026-12')).resolves.toBeNull();
    });

    it('returns a non-object summary unchanged', async () => {
      await AsyncStorage.setItem(
        'moneymate.cache.v1.dashboard.user-1.2026-12',
        JSON.stringify({ summary: 0 }),
      );

      await expect(readDashboardCache('user-1', '2026-12')).resolves.toBe(0);
    });

    it('rejects when the dashboard cache is not valid json', async () => {
      await AsyncStorage.setItem('moneymate.cache.v1.dashboard.user-1.2026-12', '{');

      await expect(readDashboardCache('user-1', '2026-12')).rejects.toThrow(SyntaxError);
    });
  });
});
