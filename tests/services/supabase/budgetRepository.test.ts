import {
  createBudget,
  deleteBudget,
  getBudget,
  listBudgets,
  updateBudget,
} from '@/services/supabase/budgetRepository';
import { mapBudget, type BudgetRow } from '@/services/supabase/mappers';
import { AppError } from '@/utils/errors';

interface QueryResult {
  data: unknown;
  error: unknown;
}

interface Call {
  method: string;
  args: unknown[];
}

const mockFrom = jest.fn();

jest.mock('@/services/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => mockFrom(...args) },
}));

/**
 * A chainable stand-in for the Supabase query builder. Every call is recorded in order and
 * the builder resolves to `result`, both when awaited directly and via single()/maybeSingle().
 */
function createBuilder(result: QueryResult) {
  const calls: Call[] = [];
  const builder: Record<string, unknown> = {};

  for (const method of ['select', 'eq', 'order', 'insert', 'update', 'delete']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
  }
  builder.single = () => {
    calls.push({ method: 'single', args: [] });
    return Promise.resolve(result);
  };
  builder.maybeSingle = () => {
    calls.push({ method: 'maybeSingle', args: [] });
    return Promise.resolve(result);
  };
  builder.then = (resolve: (value: QueryResult) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);

  return { builder, calls };
}

function useResult(data: unknown, error: unknown = null) {
  const created = createBuilder({ data, error });
  mockFrom.mockReturnValue(created.builder);
  return created.calls;
}

function callsOf(calls: Call[], method: string): Call[] {
  return calls.filter((call) => call.method === method);
}

const row: BudgetRow = {
  id: 'budget-1',
  user_id: 'user-1',
  category_id: 'cat-1',
  amount: 500.5,
  month: '2026-12-01',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-02T00:00:00Z',
  categories: { name: 'Food', icon: 'food' },
} as unknown as BudgetRow;

const input = { category_id: 'cat-2', budget_amount: 750, month: '2027-01' };

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('budgetRepository', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  describe('listBudgets', () => {
    it('loads the user budgets newest month first and maps each row', async () => {
      const calls = useResult([row]);

      const budgets = await listBudgets('user-1');

      expect(mockFrom).toHaveBeenCalledWith('budgets');
      expect(callsOf(calls, 'eq')).toEqual([{ method: 'eq', args: ['user_id', 'user-1'] }]);
      expect(callsOf(calls, 'order')).toEqual([
        { method: 'order', args: ['month', { ascending: false }] },
      ]);
      expect(budgets).toEqual([mapBudget(row)]);
      expect(budgets[0]).toMatchObject({
        id: 'budget-1',
        category_name: 'Food',
        budget_amount: 500.5,
        month: '2026-12',
        year: 2026,
      });
    });

    it('selects the budget columns including the category join', async () => {
      const calls = useResult([]);

      await listBudgets('user-1');

      const columns = callsOf(calls, 'select')[0].args[0] as string;
      for (const column of ['id', 'user_id', 'category_id', 'amount', 'month', 'categories']) {
        expect(columns).toContain(column);
      }
    });

    it('filters to a single month when a month key is given', async () => {
      const calls = useResult([row]);

      await listBudgets('user-1', '2026-12');

      expect(callsOf(calls, 'eq')).toEqual([
        { method: 'eq', args: ['user_id', 'user-1'] },
        { method: 'eq', args: ['month', '2026-12-01'] },
      ]);
    });

    it.each([
      ['no month key', undefined],
      ['an empty month key', ''],
    ])('does not filter by month with %s', async (_label, monthKey) => {
      const calls = useResult([]);

      await listBudgets('user-1', monthKey);

      expect(callsOf(calls, 'eq')).toHaveLength(1);
    });

    it('returns an empty list when there are no rows', async () => {
      useResult([]);

      await expect(listBudgets('user-1')).resolves.toEqual([]);
    });

    it('returns an empty list when the data is null', async () => {
      useResult(null);

      await expect(listBudgets('user-1')).resolves.toEqual([]);
    });

    it('maps a missing category join to the default name', async () => {
      useResult([{ ...row, categories: null }]);

      const [budget] = await listBudgets('user-1');

      expect(budget.category_name).toBe('Category');
    });

    it('maps an array category join using the first entry', async () => {
      useResult([{ ...row, categories: [{ name: 'Travel', icon: null }] }]);

      const [budget] = await listBudgets('user-1');

      expect(budget.category_name).toBe('Travel');
    });

    it('throws a mapped error when the query fails', async () => {
      useResult(null, { code: '42501', message: 'permission denied' });

      const error = await rejection(listBudgets('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe('DB_FORBIDDEN');
    });

    it('throws the load fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(listBudgets('user-1'));

      expect(error.message).toBe('Unable to load budgets.');
    });
  });

  describe('getBudget', () => {
    it('loads one budget scoped to the user and id', async () => {
      const calls = useResult(row);

      const budget = await getBudget('user-1', 'budget-1');

      expect(mockFrom).toHaveBeenCalledWith('budgets');
      expect(callsOf(calls, 'eq')).toEqual([
        { method: 'eq', args: ['user_id', 'user-1'] },
        { method: 'eq', args: ['id', 'budget-1'] },
      ]);
      expect(callsOf(calls, 'maybeSingle')).toHaveLength(1);
      expect(budget).toEqual(mapBudget(row));
    });

    it('throws BUDGET_NOT_FOUND when no row matches', async () => {
      useResult(null);

      const error = await rejection(getBudget('user-1', 'missing'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Budget not found.');
      expect(error.code).toBe('BUDGET_NOT_FOUND');
    });

    it('throws a mapped error when the query fails', async () => {
      useResult(null, { code: 'PGRST301', message: 'jwt expired' });

      const error = await rejection(getBudget('user-1', 'budget-1'));

      expect(error.code).toBe('DB_UNAUTHORIZED');
    });

    it('throws the load fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(getBudget('user-1', 'budget-1'));

      expect(error.message).toBe('Unable to load budget.');
    });

    it('prefers the database error over a missing row', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(getBudget('user-1', 'budget-1'));

      expect(error.code).not.toBe('BUDGET_NOT_FOUND');
    });
  });

  describe('createBudget', () => {
    it('inserts the budget for the user with a first-of-month date', async () => {
      const calls = useResult(row);

      const budget = await createBudget('user-1', input);

      expect(mockFrom).toHaveBeenCalledWith('budgets');
      expect(callsOf(calls, 'insert')).toEqual([
        {
          method: 'insert',
          args: [
            {
              user_id: 'user-1',
              category_id: 'cat-2',
              amount: 750,
              month: '2027-01-01',
            },
          ],
        },
      ]);
      expect(callsOf(calls, 'single')).toHaveLength(1);
      expect(budget).toEqual(mapBudget(row));
    });

    it('returns the created row with its category joined', async () => {
      const calls = useResult(row);

      await createBudget('user-1', input);

      expect(callsOf(calls, 'select')).toHaveLength(1);
      expect(callsOf(calls, 'select')[0].args[0]).toContain('categories');
    });

    it('turns a duplicate budget into BUDGET_DUPLICATE', async () => {
      useResult(null, {
        code: '23505',
        message: 'duplicate key value violates unique constraint "budgets_user_category_month"',
      });

      const error = await rejection(createBudget('user-1', input));

      expect(error.code).toBe('BUDGET_DUPLICATE');
      expect(error.message).toBe('A budget already exists for this category and month.');
    });

    it('throws a mapped error for non-expense categories', async () => {
      useResult(null, { message: 'Budgets can only be assigned to expense categories' });

      const error = await rejection(createBudget('user-1', input));

      expect(error.code).toBe('BUDGET_CATEGORY_TYPE');
    });

    it('throws the create fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(createBudget('user-1', input));

      expect(error.message).toBe('Unable to create budget.');
    });
  });

  describe('updateBudget', () => {
    it('updates the budget scoped to the user and id', async () => {
      const calls = useResult(row);

      const budget = await updateBudget('user-1', 'budget-1', input);

      expect(mockFrom).toHaveBeenCalledWith('budgets');
      expect(callsOf(calls, 'update')).toEqual([
        {
          method: 'update',
          args: [{ category_id: 'cat-2', amount: 750, month: '2027-01-01' }],
        },
      ]);
      expect(callsOf(calls, 'eq')).toEqual([
        { method: 'eq', args: ['user_id', 'user-1'] },
        { method: 'eq', args: ['id', 'budget-1'] },
      ]);
      expect(callsOf(calls, 'maybeSingle')).toHaveLength(1);
      expect(budget).toEqual(mapBudget(row));
    });

    it('does not send the user id in the update payload', async () => {
      const calls = useResult(row);

      await updateBudget('user-1', 'budget-1', input);

      expect(Object.keys(callsOf(calls, 'update')[0].args[0] as object)).not.toContain('user_id');
    });

    it('throws BUDGET_NOT_FOUND when no row was updated', async () => {
      useResult(null);

      const error = await rejection(updateBudget('user-1', 'missing', input));

      expect(error.message).toBe('Budget not found.');
      expect(error.code).toBe('BUDGET_NOT_FOUND');
    });

    it('turns a duplicate budget into BUDGET_DUPLICATE', async () => {
      useResult(null, { code: '23505', message: 'duplicate key value in budgets' });

      const error = await rejection(updateBudget('user-1', 'budget-1', input));

      expect(error.code).toBe('BUDGET_DUPLICATE');
    });

    it('throws the update fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(updateBudget('user-1', 'budget-1', input));

      expect(error.message).toBe('Unable to update budget.');
    });
  });

  describe('deleteBudget', () => {
    it('deletes the budget scoped to the user and id', async () => {
      const calls = useResult([{ id: 'budget-1' }]);

      await expect(deleteBudget('user-1', 'budget-1')).resolves.toBeUndefined();

      expect(mockFrom).toHaveBeenCalledWith('budgets');
      expect(callsOf(calls, 'delete')).toHaveLength(1);
      expect(callsOf(calls, 'eq')).toEqual([
        { method: 'eq', args: ['user_id', 'user-1'] },
        { method: 'eq', args: ['id', 'budget-1'] },
      ]);
      expect(callsOf(calls, 'select')).toEqual([{ method: 'select', args: ['id'] }]);
    });

    it.each([
      ['an empty result', []],
      ['a null result', null],
    ])('throws BUDGET_NOT_FOUND for %s', async (_label, data) => {
      useResult(data);

      const error = await rejection(deleteBudget('user-1', 'missing'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Budget not found.');
      expect(error.code).toBe('BUDGET_NOT_FOUND');
    });

    it('throws a mapped error when the query fails', async () => {
      useResult(null, { code: '23503', message: 'foreign key violation' });

      const error = await rejection(deleteBudget('user-1', 'budget-1'));

      expect(error.code).toBe('DB_FOREIGN_KEY');
    });

    it('throws the delete fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(deleteBudget('user-1', 'budget-1'));

      expect(error.message).toBe('Unable to delete budget.');
    });
  });
});
