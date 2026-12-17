import {
  deleteRecurring,
  listRecurring,
  saveRecurring,
  setRecurringActive,
  type SaveRecurringInput,
} from '@/services/supabase/recurringTransactionRepository';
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
const mockRpc = jest.fn();

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

/** Chainable stand-in that records every call and resolves to one queued result. */
function builderFor(table: string, result: QueryResult, calls: Call[]) {
  const builder: Record<string, unknown> = {};

  for (const method of ['select', 'eq', 'order', 'insert', 'update', 'delete', 'limit']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ table, method, args });
      return builder;
    };
  }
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

const row = {
  id: 'rec-1',
  user_id: 'user-1',
  account_id: 'acc-1',
  category_id: 'cat-1',
  type: 'expense',
  amount: '300.50',
  title: 'Family',
  description: 'Monthly support',
  payment_method: 'bank_transfer',
  frequency: 'monthly',
  start_date: '2026-12-31',
  end_date: null,
  next_run_at: '2026-12-31T12:00:00.000Z',
  is_active: true,
  categories: { name: 'Other' },
};

const input: SaveRecurringInput = {
  title: '  Credit Card  ',
  amount: 300,
  type: 'expense',
  category_id: 'cat-2',
  description: '  Statement  ',
  payment_method: 'card',
  frequency: 'monthly',
  start_date: '2027-01-31',
  end_date: '2027-12-31',
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('recurringTransactionRepository', () => {
  beforeEach(() => {
    tables.clear();
    calls.length = 0;
    mockFrom.mockReset();
    mockRpc.mockReset();
    mockRpc.mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) => builderFor(table, takeResult(table), calls));
  });

  describe('listRecurring', () => {
    it('generates due items before loading the list', async () => {
      useTable('recurring_transactions', [row]);

      await listRecurring('user-1');

      expect(mockRpc).toHaveBeenCalledWith('generate_my_recurring_transactions');
      expect(mockRpc.mock.invocationCallOrder[0]).toBeLessThan(
        mockFrom.mock.invocationCallOrder[0],
      );
    });

    it('loads the user rows soonest next run first and maps them', async () => {
      useTable('recurring_transactions', [row]);

      const records = await listRecurring('user-1');

      expect(mockFrom).toHaveBeenCalledWith('recurring_transactions');
      expect(callsOf('recurring_transactions', 'eq')).toEqual([
        { table: 'recurring_transactions', method: 'eq', args: ['user_id', 'user-1'] },
      ]);
      expect(callsOf('recurring_transactions', 'order')).toEqual([
        {
          table: 'recurring_transactions',
          method: 'order',
          args: ['next_run_at', { ascending: true }],
        },
      ]);
      expect(records).toEqual([
        {
          id: 'rec-1',
          user_id: 'user-1',
          account_id: 'acc-1',
          category_id: 'cat-1',
          type: 'expense',
          amount: 300.5,
          title: 'Family',
          description: 'Monthly support',
          payment_method: 'bank_transfer',
          frequency: 'monthly',
          start_date: '2026-12-31',
          end_date: null,
          next_run_at: '2026-12-31T12:00:00.000Z',
          is_active: true,
          category_name: 'Other',
        },
      ]);
    });

    it('selects the recurring columns and the category name', async () => {
      useTable('recurring_transactions', []);

      await listRecurring('user-1');

      const columns = callsOf('recurring_transactions', 'select')[0].args[0] as string;
      for (const column of ['id', 'next_run_at', 'is_active', 'categories']) {
        expect(columns).toContain(column);
      }
    });

    it('keeps income and uses the first category from an array join', async () => {
      useTable('recurring_transactions', [
        {
          ...row,
          type: 'income',
          amount: 100,
          categories: [{ name: 'Salary' }, { name: 'Other' }],
        },
      ]);

      const [record] = await listRecurring('user-1');

      expect(record.type).toBe('income');
      expect(record.amount).toBe(100);
      expect(record.category_name).toBe('Salary');
    });

    it('treats any non-income type as an expense', async () => {
      useTable('recurring_transactions', [{ ...row, type: 'transfer' }]);

      const [record] = await listRecurring('user-1');

      expect(record.type).toBe('expense');
    });

    it('uses defaults when the title or category is missing', async () => {
      useTable('recurring_transactions', [{ ...row, title: null, categories: null }]);

      const [record] = await listRecurring('user-1');

      expect(record.title).toBe('Recurring');
      expect(record.category_name).toBe('Category');
    });

    it('uses the default category name for an empty category array', async () => {
      useTable('recurring_transactions', [{ ...row, categories: [] }]);

      const [record] = await listRecurring('user-1');

      expect(record.category_name).toBe('Category');
    });

    it('returns an empty list when there are no rows', async () => {
      useTable('recurring_transactions', []);

      await expect(listRecurring('user-1')).resolves.toEqual([]);
    });

    it('returns an empty list when the data is null', async () => {
      useTable('recurring_transactions', null);

      await expect(listRecurring('user-1')).resolves.toEqual([]);
    });

    it('ignores a missing generate function and still loads the list', async () => {
      mockRpc.mockResolvedValue({ error: { code: 'PGRST202', message: 'function not found' } });
      useTable('recurring_transactions', [row]);

      await expect(listRecurring('user-1')).resolves.toHaveLength(1);
    });

    it('throws when generating due items fails for another reason', async () => {
      mockRpc.mockResolvedValue({ error: { code: '42501', message: 'permission denied' } });

      const error = await rejection(listRecurring('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe('DB_FORBIDDEN');
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('throws the generate fallback message for an unknown generate error', async () => {
      mockRpc.mockResolvedValue({ error: { message: 'boom' } });

      const error = await rejection(listRecurring('user-1'));

      expect(error.message).toBe('Unable to generate recurring transactions.');
    });

    it('throws the load fallback message when the query fails', async () => {
      useTable('recurring_transactions', null, { message: 'boom' });

      const error = await rejection(listRecurring('user-1'));

      expect(error.message).toBe('Unable to load recurring transactions.');
    });
  });

  describe('saveRecurring', () => {
    const payload = {
      title: 'Credit Card',
      amount: 300,
      type: 'expense',
      category_id: 'cat-2',
      description: 'Statement',
      note: 'Statement',
      payment_method: 'card',
      frequency: 'monthly',
      start_date: '2027-01-31',
      end_date: '2027-12-31',
      next_run_at: '2027-01-31T12:00:00.000Z',
      is_active: true,
    };

    it('updates an existing row without looking up an account', async () => {
      useTable('recurring_transactions', null);

      await expect(saveRecurring('user-1', input, 'rec-1')).resolves.toBeUndefined();

      expect(mockFrom).not.toHaveBeenCalledWith('accounts');
      expect(callsOf('recurring_transactions', 'update')).toEqual([
        { table: 'recurring_transactions', method: 'update', args: [payload] },
      ]);
      expect(callsOf('recurring_transactions', 'eq')).toEqual([
        { table: 'recurring_transactions', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'recurring_transactions', method: 'eq', args: ['id', 'rec-1'] },
      ]);
    });

    it('throws the update fallback message when the update fails', async () => {
      useTable('recurring_transactions', null, { message: 'boom' });

      const error = await rejection(saveRecurring('user-1', input, 'rec-1'));

      expect(error.message).toBe('Unable to update recurring transaction.');
    });

    it('creates a row on the oldest non-archived account', async () => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null);

      await saveRecurring('user-1', input);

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
      expect(callsOf('recurring_transactions', 'insert')).toEqual([
        {
          table: 'recurring_transactions',
          method: 'insert',
          args: [{ ...payload, user_id: 'user-1', account_id: 'acc-1' }],
        },
      ]);
    });

    it.each([
      ['blank', '   '],
      ['missing', undefined],
      ['null', null],
    ])('stores no description when it is %s', async (_label, description) => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null);

      await saveRecurring('user-1', { ...input, description });

      const saved = callsOf('recurring_transactions', 'insert')[0].args[0] as Record<
        string,
        unknown
      >;
      expect(saved.description).toBeNull();
      expect(saved.note).toBeNull();
    });

    it.each([
      ['missing', undefined],
      ['null', null],
      ['blank', ''],
    ])('stores no end date when it is %s', async (_label, endDate) => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null);

      await saveRecurring('user-1', { ...input, end_date: endDate });

      const saved = callsOf('recurring_transactions', 'insert')[0].args[0] as Record<
        string,
        unknown
      >;
      expect(saved.end_date).toBeNull();
    });

    it('always saves a new or edited row as active', async () => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null);

      await saveRecurring('user-1', input);

      const saved = callsOf('recurring_transactions', 'insert')[0].args[0] as Record<
        string,
        unknown
      >;
      expect(saved.is_active).toBe(true);
    });

    it('throws ACCOUNT_REQUIRED when the user has no account', async () => {
      useTable('accounts', null);

      const error = await rejection(saveRecurring('user-1', input));

      expect(error.message).toBe('Create an account before adding a recurring transaction.');
      expect(error.code).toBe('ACCOUNT_REQUIRED');
      expect(callsOf('recurring_transactions', 'insert')).toHaveLength(0);
    });

    it('throws the accounts error when the account lookup fails', async () => {
      useTable('accounts', null, { message: 'boom' });

      const error = await rejection(saveRecurring('user-1', input));

      expect(error.message).toBe('Unable to load accounts.');
    });

    it('throws the create fallback message when the insert fails', async () => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null, { code: '23514', message: 'check failed' });

      const error = await rejection(saveRecurring('user-1', input));

      expect(error.code).toBe('DB_CHECK');
    });

    it('throws the create fallback message for an unknown insert error', async () => {
      useTable('accounts', { id: 'acc-1' });
      useTable('recurring_transactions', null, { message: 'boom' });

      const error = await rejection(saveRecurring('user-1', input));

      expect(error.message).toBe('Unable to create recurring transaction.');
    });
  });

  describe('setRecurringActive', () => {
    it.each([true, false])('sets active to %s for that user and row', async (isActive) => {
      useTable('recurring_transactions', null);

      await expect(setRecurringActive('user-1', 'rec-1', isActive)).resolves.toBeUndefined();

      expect(callsOf('recurring_transactions', 'update')).toEqual([
        { table: 'recurring_transactions', method: 'update', args: [{ is_active: isActive }] },
      ]);
      expect(callsOf('recurring_transactions', 'eq')).toEqual([
        { table: 'recurring_transactions', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'recurring_transactions', method: 'eq', args: ['id', 'rec-1'] },
      ]);
    });

    it('throws the update fallback message when the query fails', async () => {
      useTable('recurring_transactions', null, { message: 'boom' });

      const error = await rejection(setRecurringActive('user-1', 'rec-1', false));

      expect(error.message).toBe('Unable to update recurring transaction.');
    });
  });

  describe('deleteRecurring', () => {
    it('deletes the row for that user and id', async () => {
      useTable('recurring_transactions', null);

      await expect(deleteRecurring('user-1', 'rec-1')).resolves.toBeUndefined();

      expect(callsOf('recurring_transactions', 'delete')).toHaveLength(1);
      expect(callsOf('recurring_transactions', 'eq')).toEqual([
        { table: 'recurring_transactions', method: 'eq', args: ['user_id', 'user-1'] },
        { table: 'recurring_transactions', method: 'eq', args: ['id', 'rec-1'] },
      ]);
    });

    it('throws the delete fallback message when the query fails', async () => {
      useTable('recurring_transactions', null, { message: 'boom' });

      const error = await rejection(deleteRecurring('user-1', 'rec-1'));

      expect(error.message).toBe('Unable to delete recurring transaction.');
    });
  });
});
