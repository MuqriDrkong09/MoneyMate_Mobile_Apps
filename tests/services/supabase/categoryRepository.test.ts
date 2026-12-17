import { listCategories } from '@/services/supabase/categoryRepository';
import { mapCategory } from '@/services/supabase/mappers';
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

/** Chainable stand-in for the Supabase query builder that records calls and resolves to `result`. */
function useResult(data: unknown, error: unknown = null): Call[] {
  const calls: Call[] = [];
  const builder: Record<string, unknown> = {};

  for (const method of ['select', 'eq', 'order']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
  }
  builder.then = (resolve: (value: QueryResult) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve({ data, error }).then(resolve, reject);

  mockFrom.mockReturnValue(builder);
  return calls;
}

function callsOf(calls: Call[], method: string): Call[] {
  return calls.filter((call) => call.method === method);
}

const expenseRow = {
  id: 'cat-1',
  user_id: 'user-1',
  name: 'Food',
  type: 'expense',
  icon: 'food',
  color: '#FF0000',
  is_system: false,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-02T00:00:00Z',
};

const incomeRow = {
  ...expenseRow,
  id: 'cat-2',
  name: 'Salary',
  type: 'income',
  icon: null,
  is_system: true,
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('categoryRepository.listCategories', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  it('loads the user categories sorted by name', async () => {
    const calls = useResult([expenseRow]);

    await listCategories('user-1');

    expect(mockFrom).toHaveBeenCalledWith('categories');
    expect(callsOf(calls, 'eq')).toEqual([{ method: 'eq', args: ['user_id', 'user-1'] }]);
    expect(callsOf(calls, 'order')).toEqual([
      { method: 'order', args: ['name', { ascending: true }] },
    ]);
  });

  it('selects exactly the columns the category mapper needs', async () => {
    const calls = useResult([]);

    await listCategories('user-1');

    const columns = (callsOf(calls, 'select')[0].args[0] as string)
      .split(',')
      .map((column) => column.trim());
    expect(columns).toEqual([
      'id',
      'user_id',
      'name',
      'type',
      'icon',
      'color',
      'is_system',
      'created_at',
      'updated_at',
    ]);
  });

  it('does not filter by type when none is given', async () => {
    const calls = useResult([]);

    await listCategories('user-1');

    expect(callsOf(calls, 'eq')).toHaveLength(1);
  });

  it.each(['expense', 'income'] as const)('filters by the %s type when given', async (type) => {
    const calls = useResult([]);

    await listCategories('user-1', type);

    expect(callsOf(calls, 'eq')).toEqual([
      { method: 'eq', args: ['user_id', 'user-1'] },
      { method: 'eq', args: ['type', type] },
    ]);
  });

  it('applies the type filter after the sort so the order is preserved', async () => {
    const calls = useResult([]);

    await listCategories('user-1', 'expense');

    expect(calls.map((call) => call.method)).toEqual(['select', 'eq', 'order', 'eq']);
  });

  it('maps every returned row', async () => {
    useResult([expenseRow, incomeRow]);

    const categories = await listCategories('user-1');

    expect(categories).toEqual([mapCategory(expenseRow as never), mapCategory(incomeRow as never)]);
    expect(categories.map((category) => category.name)).toEqual(['Food', 'Salary']);
  });

  it('keeps the order returned by the database', async () => {
    useResult([incomeRow, expenseRow]);

    const categories = await listCategories('user-1');

    expect(categories.map((category) => category.id)).toEqual(['cat-2', 'cat-1']);
  });

  it('uses the fallback icon when a category has none', async () => {
    useResult([incomeRow]);

    const [category] = await listCategories('user-1');

    expect(category.icon).toBe('dots-horizontal');
  });

  it('returns an empty list when there are no rows', async () => {
    useResult([]);

    await expect(listCategories('user-1')).resolves.toEqual([]);
  });

  it('returns an empty list when the data is null', async () => {
    useResult(null);

    await expect(listCategories('user-1')).resolves.toEqual([]);
  });

  it('throws a mapped error when the query fails', async () => {
    useResult(null, { code: '42501', message: 'permission denied' });

    const error = await rejection(listCategories('user-1'));

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe('DB_FORBIDDEN');
  });

  it('throws the load fallback message for an unknown error', async () => {
    useResult(null, { message: 'boom' });

    const error = await rejection(listCategories('user-1'));

    expect(error.message).toBe('Unable to load categories.');
  });

  it('throws instead of returning data when the response has both data and an error', async () => {
    useResult([expenseRow], { message: 'boom' });

    const error = await rejection(listCategories('user-1'));

    expect(error.message).toBe('Unable to load categories.');
  });
});
