import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from '@/services/supabase/transactionRepository';
import type { TransactionRow } from '@/services/supabase/mappers';
import { AppError } from '@/utils/errors';

interface QueryResult {
  data: unknown;
  error: unknown;
}

interface Call {
  table: string;
  method: string;
  args: unknown[];
}

const mockFrom = jest.fn();

jest.mock('@/services/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => mockFrom(...args) },
}));

/**
 * Chainable stand-in for the Supabase query builder. Every call is recorded with its table,
 * and the builder resolves to `result` both when awaited and via single()/maybeSingle().
 */
function builderFor(table: string, result: QueryResult, calls: Call[]) {
  const builder: Record<string, unknown> = {};

  for (const method of ['select', 'eq', 'order', 'in', 'insert', 'update', 'delete', 'limit']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ table, method, args });
      return builder;
    };
  }
  builder.single = () => {
    calls.push({ table, method: 'single', args: [] });
    return Promise.resolve(result);
  };
  builder.maybeSingle = () => {
    calls.push({ table, method: 'maybeSingle', args: [] });
    return Promise.resolve(result);
  };
  builder.then = (resolve: (value: QueryResult) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);

  return builder;
}

const tables = new Map<string, QueryResult[]>();
const calls: Call[] = [];

/** Queue a response. A second call queues the response for the next query on the same table. */
function useTable(table: string, data: unknown, error: unknown = null) {
  const queued = tables.get(table) ?? [];
  queued.push({ data, error });
  tables.set(table, queued);
}

function takeResult(table: string): QueryResult {
  const queued = tables.get(table);
  if (!queued || queued.length === 0) {
    return { data: null, error: null };
  }
  return queued.length === 1 ? queued[0] : (queued.shift() as QueryResult);
}

function callsOf(table: string, method: string): Call[] {
  return calls.filter((call) => call.table === table && call.method === method);
}

const row: TransactionRow = {
  id: 'tx-1',
  user_id: 'user-1',
  account_id: 'acc-1',
  category_id: 'cat-1',
  type: 'expense',
  amount: 86.4,
  title: 'Grocery Mart',
  description: 'Weekly shop',
  note: 'Weekly shop',
  payment_method: 'ewallet',
  occurred_at: '2026-12-15T12:00:00.000Z',
  created_at: '2026-12-15T12:00:00.000Z',
  updated_at: '2026-12-16T12:00:00.000Z',
  categories: { name: 'Groceries', icon: 'cart-outline' },
};

const input = {
  title: '  Rent  ',
  amount: 1200,
  type: 'expense' as const,
  category_id: 'cat-2',
  description: '  December rent  ',
  transaction_date: '2026-12-01',
  payment_method: 'bank_transfer' as const,
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('transactionRepository', () => {
  beforeEach(() => {
    tables.clear();
    calls.length = 0;
    mockFrom.mockReset();
    mockFrom.mockImplementation((table: string) => builderFor(table, takeResult(table), calls));
  });

  describe('listTransactions', () => {
    it('loads the user income and expense transactions, newest first', async () => {
      useTable('transactions', [row]);

      const transactions = await listTransactions('user-1');

      expect(mockFrom).toHaveBeenCalledWith('transactions');
      expect(callsOf('transactions', 'eq')).toEqual([
        { table: 'transactions', method: 'eq', args: ['user_id', 'user-1'] },
      ]);
      expect(callsOf('transactions', 'in')).toEqual([
        { table: 'transactions', method: 'in', args: ['type', ['income', 'expense']] },
      ]);
      expect(callsOf('transactions', 'order')).toEqual([
        { table: 'transactions', method: 'order', args: ['occurred_at', { ascending: false }] },
      ]);
      expect(transactions).toHaveLength(1);
      expect(transactions[0]).toMatchObject({
        id: 'tx-1',
        title: 'Grocery Mart',
        amount: 86.4,
        category_name: 'Groceries',
      });
    });

    it('selects the transaction columns including the category join', async () => {
      useTable('transactions', []);

      await listTransactions('user-1');

      const columns = callsOf('transactions', 'select')[0].args[0] as string;
      for (const column of ['id', 'user_id', 'occurred_at', 'categories']) {
        expect(columns).toContain(column);
      }
    });

    it('returns an empty list when there are no rows', async () => {
      useTable('transactions', []);

      await expect(listTransactions('user-1')).resolves.toEqual([]);
    });

    it('returns an empty list when the data is null', async () => {
      useTable('transactions', null);

      await expect(listTransactions('user-1')).resolves.toEqual([]);
    });

    it('throws the load fallback message when the query fails', async () => {
      useTable('transactions', null, { message: 'boom' });

      const error = await rejection(listTransactions('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Unable to load transactions.');
    });
  });

  describe('getTransaction', () => {
    it('loads one transaction scoped to the user and id', async () => {
      useTable('transactions', [row]);

      const transaction = await getTransaction('user-1', 'tx-1');

      expect(callsOf('transactions', 'eq')).toEqual([
        { table: 'transactions', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'transactions', method: 'eq', args: ['id', 'tx-1'] },
      ]);
      expect(transaction.id).toBe('tx-1');
    });

    it('throws TRANSACTION_NOT_FOUND when no row matches', async () => {
      useTable('transactions', []);

      const error = await rejection(getTransaction('user-1', 'missing'));

      expect(error.message).toBe('Transaction not found.');
      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('throws TRANSACTION_NOT_FOUND when the data is null', async () => {
      useTable('transactions', null);

      const error = await rejection(getTransaction('user-1', 'missing'));

      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('throws the load error before the not-found error', async () => {
      useTable('transactions', null, { code: '42501', message: 'permission denied' });

      const error = await rejection(getTransaction('user-1', 'tx-1'));

      expect(error.code).toBe('DB_FORBIDDEN');
    });
  });

  describe('createTransaction', () => {
    beforeEach(() => {
      useTable('accounts', { id: 'acc-1' });
      // The insert returns the new id, then the saved row is loaded back.
      useTable('transactions', { id: 'tx-9' });
      useTable('transactions', [row]);
    });

    it('uses the oldest non-archived account', async () => {
      await createTransaction('user-1', input);

      expect(mockFrom).toHaveBeenCalledWith('accounts');
      expect(callsOf('accounts', 'eq')).toEqual([
        { table: 'accounts', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'accounts', method: 'eq', args: ['is_archived', false] },
      ]);
      expect(callsOf('accounts', 'order')).toEqual([
        { table: 'accounts', method: 'order', args: ['created_at', { ascending: true }] },
      ]);
      expect(callsOf('accounts', 'limit')).toEqual([
        { table: 'accounts', method: 'limit', args: [1] },
      ]);
    });

    it('inserts the transaction for that account and returns the saved row', async () => {
      const created = await createTransaction('user-1', input);

      expect(callsOf('transactions', 'insert')).toEqual([
        {
          table: 'transactions',
          method: 'insert',
          args: [
            {
              user_id: 'user-1',
              account_id: 'acc-1',
              category_id: 'cat-2',
              type: 'expense',
              amount: 1200,
              title: 'Rent',
              description: 'December rent',
              note: 'December rent',
              payment_method: 'bank_transfer',
              occurred_at: '2026-12-01T12:00:00.000Z',
            },
          ],
        },
      ]);
      expect(callsOf('transactions', 'single')).toHaveLength(1);
      expect(created.id).toBe('tx-1');
    });

    it('stores no description when it is blank', async () => {
      await createTransaction('user-1', { ...input, description: '   ' });

      const payload = callsOf('transactions', 'insert')[0].args[0] as Record<string, unknown>;
      expect(payload.description).toBeNull();
      expect(payload.note).toBeNull();
    });

    it('stores no description when none is given', async () => {
      const { description: _description, ...withoutDescription } = input;
      await createTransaction('user-1', withoutDescription);

      const payload = callsOf('transactions', 'insert')[0].args[0] as Record<string, unknown>;
      expect(payload.description).toBeNull();
    });

    it('does not send a client id when none is given', async () => {
      await createTransaction('user-1', input);

      const payload = callsOf('transactions', 'insert')[0].args[0] as Record<string, unknown>;
      expect(payload).not.toHaveProperty('client_id');
    });

    it('stores the client id when one is given', async () => {
      await createTransaction('user-1', input, 'client-1');

      const payload = callsOf('transactions', 'insert')[0].args[0] as Record<string, unknown>;
      expect(payload.client_id).toBe('client-1');
    });

    it('returns the existing transaction when the client id was already saved', async () => {
      tables.delete('transactions');
      // The insert collides, the client id lookup finds the earlier row, then it is loaded.
      useTable('transactions', null, { code: '23505', message: 'duplicate key' });
      useTable('transactions', { id: 'tx-1' });
      useTable('transactions', [row]);

      const created = await createTransaction('user-1', input, 'client-1');

      expect(callsOf('transactions', 'eq')).toContainEqual({
        table: 'transactions',
        method: 'eq',
        args: ['client_id', 'client-1'],
      });
      expect(created.id).toBe('tx-1');
    });

    it('throws the create error when the duplicate client id cannot be found', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { code: '23505', message: 'duplicate key' });
      useTable('transactions', null);

      const error = await rejection(createTransaction('user-1', input, 'client-1'));

      expect(error.code).toBe('DB_UNIQUE');
    });

    it('does not look for an existing row when a duplicate has no client id', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { code: '23505', message: 'duplicate key' });

      const error = await rejection(createTransaction('user-1', input));

      expect(callsOf('transactions', 'maybeSingle')).toHaveLength(0);
      expect(error.code).toBe('DB_UNIQUE');
    });

    it('throws the create fallback message for an unknown error', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { message: 'boom' });

      const error = await rejection(createTransaction('user-1', input));

      expect(error.message).toBe('Unable to create transaction.');
    });

    it('throws ACCOUNT_REQUIRED when the user has no account', async () => {
      tables.delete('accounts');
      useTable('accounts', null);

      const error = await rejection(createTransaction('user-1', input));

      expect(error.message).toBe('Create an account before adding transactions.');
      expect(error.code).toBe('ACCOUNT_REQUIRED');
      expect(callsOf('transactions', 'insert')).toHaveLength(0);
    });

    it('throws the accounts error when the account lookup fails', async () => {
      tables.delete('accounts');
      useTable('accounts', null, { message: 'boom' });

      const error = await rejection(createTransaction('user-1', input));

      expect(error.message).toBe('Unable to load accounts.');
    });
  });

  describe('updateTransaction', () => {
    beforeEach(() => {
      // The update confirms a row changed, then the saved row is loaded back.
      useTable('transactions', [{ id: 'tx-1' }]);
      useTable('transactions', [row]);
    });

    it('updates the transaction without touching ownership fields', async () => {
      await updateTransaction('user-1', 'tx-1', input);

      expect(callsOf('transactions', 'update')).toEqual([
        {
          table: 'transactions',
          method: 'update',
          args: [
            {
              category_id: 'cat-2',
              type: 'expense',
              amount: 1200,
              title: 'Rent',
              description: 'December rent',
              note: 'December rent',
              payment_method: 'bank_transfer',
              occurred_at: '2026-12-01T12:00:00.000Z',
            },
          ],
        },
      ]);
      const payload = callsOf('transactions', 'update')[0].args[0] as Record<string, unknown>;
      expect(payload).not.toHaveProperty('user_id');
      expect(payload).not.toHaveProperty('account_id');
    });

    it('scopes the update to the user and id and returns the saved transaction', async () => {
      const updated = await updateTransaction('user-1', 'tx-1', input);

      expect(callsOf('transactions', 'eq')).toContainEqual({
        table: 'transactions',
        method: 'eq',
        args: ['user_id', 'user-1'],
      });
      expect(callsOf('transactions', 'eq')).toContainEqual({
        table: 'transactions',
        method: 'eq',
        args: ['id', 'tx-1'],
      });
      expect(updated.id).toBe('tx-1');
    });

    it('saves when the server row still has the expected timestamp', async () => {
      tables.delete('transactions');
      // The conflict check reads the row, the update confirms it, then it is loaded back.
      useTable('transactions', [row]);
      useTable('transactions', [{ id: 'tx-1' }]);
      useTable('transactions', [row]);

      await expect(
        updateTransaction('user-1', 'tx-1', input, '2026-12-16T12:00:00.000Z'),
      ).resolves.toMatchObject({ id: 'tx-1' });

      expect(callsOf('transactions', 'update')).toHaveLength(1);
    });

    it('refuses to save over a transaction that changed on the server', async () => {
      tables.delete('transactions');
      useTable('transactions', [row]);

      const error = await rejection(
        updateTransaction('user-1', 'tx-1', input, '2026-12-01T00:00:00.000Z'),
      );

      expect(error.code).toBe('SYNC_CONFLICT');
      expect(error.message).toMatch(/changed on the server/i);
      expect(callsOf('transactions', 'update')).toHaveLength(0);
    });

    it('skips the conflict check when no timestamp is given', async () => {
      await updateTransaction('user-1', 'tx-1', input);

      expect(callsOf('transactions', 'update')).toHaveLength(1);
    });

    it('throws TRANSACTION_NOT_FOUND when no row was updated', async () => {
      tables.delete('transactions');
      useTable('transactions', []);

      const error = await rejection(updateTransaction('user-1', 'missing', input));

      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('throws TRANSACTION_NOT_FOUND when the update returns null', async () => {
      tables.delete('transactions');
      useTable('transactions', null);

      const error = await rejection(updateTransaction('user-1', 'missing', input));

      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('throws the update fallback message when the query fails', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { message: 'boom' });

      const error = await rejection(updateTransaction('user-1', 'tx-1', input));

      expect(error.message).toBe('Unable to update transaction.');
    });
  });

  describe('deleteTransaction', () => {
    beforeEach(() => {
      useTable('transactions', [{ id: 'tx-1' }]);
    });

    function useSyncedRow() {
      tables.delete('transactions');
      useTable('transactions', [row]);
      useTable('transactions', [{ id: 'tx-1' }]);
    }

    it('deletes the transaction scoped to the user and id', async () => {
      await expect(deleteTransaction('user-1', 'tx-1')).resolves.toBeUndefined();

      expect(callsOf('transactions', 'delete')).toHaveLength(1);
      expect(callsOf('transactions', 'eq')).toEqual([
        { table: 'transactions', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'transactions', method: 'eq', args: ['id', 'tx-1'] },
      ]);
      expect(callsOf('transactions', 'select')).toEqual([
        { table: 'transactions', method: 'select', args: ['id'] },
      ]);
    });

    it('deletes when the server row still has the expected timestamp', async () => {
      useSyncedRow();

      await expect(
        deleteTransaction('user-1', 'tx-1', '2026-12-16T12:00:00.000Z'),
      ).resolves.toBeUndefined();

      expect(callsOf('transactions', 'delete')).toHaveLength(1);
    });

    it('does nothing when the transaction is already gone during a sync delete', async () => {
      tables.delete('transactions');
      useTable('transactions', []);

      await expect(
        deleteTransaction('user-1', 'tx-1', '2026-12-16T12:00:00.000Z'),
      ).resolves.toBeUndefined();

      expect(callsOf('transactions', 'delete')).toHaveLength(0);
    });

    it('refuses to delete a transaction that changed on the server', async () => {
      tables.delete('transactions');
      useTable('transactions', [row]);

      const error = await rejection(
        deleteTransaction('user-1', 'tx-1', '2026-12-01T00:00:00.000Z'),
      );

      expect(error.code).toBe('SYNC_CONFLICT');
      expect(error.message).toMatch(/before deleting/i);
      expect(callsOf('transactions', 'delete')).toHaveLength(0);
    });

    it('rethrows errors other than not-found during the sync check', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { code: '42501', message: 'permission denied' });

      const error = await rejection(
        deleteTransaction('user-1', 'tx-1', '2026-12-16T12:00:00.000Z'),
      );

      expect(error.code).toBe('DB_FORBIDDEN');
      expect(callsOf('transactions', 'delete')).toHaveLength(0);
    });

    it.each([
      ['an empty result', []],
      ['a null result', null],
    ])('throws TRANSACTION_NOT_FOUND for %s', async (_label, data) => {
      tables.delete('transactions');
      useTable('transactions', data);

      const error = await rejection(deleteTransaction('user-1', 'missing'));

      expect(error.message).toBe('Transaction not found.');
      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('throws the delete fallback message when the query fails', async () => {
      tables.delete('transactions');
      useTable('transactions', null, { message: 'boom' });

      const error = await rejection(deleteTransaction('user-1', 'tx-1'));

      expect(error.message).toBe('Unable to delete transaction.');
    });
  });
});
