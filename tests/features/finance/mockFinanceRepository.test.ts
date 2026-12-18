jest.mock('@/utils/date', () => {
  const actual = jest.requireActual('@/utils/date');
  return {
    ...actual,
    localNoonIso: jest.fn((days, now) => actual.localNoonIso(days, now)),
  };
});

import { addMonths, localNoonIso, toMonthKey } from '@/utils/date';
import { AppError } from '@/utils/errors';
import {
  __resetMockFinanceRepositoryForTests,
  createMockBudget,
  createMockTransaction,
  deleteMockBudget,
  deleteMockTransaction,
  ensureMockFinanceSeeded,
  getMockBudget,
  getMockTransaction,
  listMockBudgets,
  listMockCategories,
  listMockTransactions,
  mapMoneyBudgetToFinanceRecord,
  mapMoneyTransactionToFinanceRecord,
  updateMockBudget,
  updateMockTransaction,
} from '@/features/finance/mockFinanceRepository';

const mockNoonIso = jest.mocked(localNoonIso);
const realNoon = jest.requireActual('@/utils/date').localNoonIso as typeof localNoonIso;

function dateOnlyFromIso(iso: string): string {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function expectAppError(run: () => void, code: string, message: string) {
  let caught: unknown;
  try {
    run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AppError);
  expect((caught as AppError).code).toBe(code);
  expect((caught as AppError).message).toBe(message);
}

describe('mockFinanceRepository', () => {
  beforeEach(() => {
    mockNoonIso.mockReset();
    mockNoonIso.mockImplementation((days: number, now?: Date) => realNoon(days, now));
    __resetMockFinanceRepositoryForTests();
    jest.useRealTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('seeds transactions and supports create/update/delete', () => {
    const seeded = listMockTransactions();
    expect(seeded.length).toBeGreaterThan(0);

    const created = createMockTransaction({
      title: 'Test lunch',
      amount: 25,
      type: 'expense',
      category_id: 'cat-food',
      transaction_date: '2026-12-15',
      payment_method: 'cash',
      description: 'Nasi lemak',
    });

    expect(listMockTransactions()[0].id).toBe(created.id);

    const updated = updateMockTransaction(created.id, {
      title: 'Updated lunch',
      amount: 28,
      type: 'expense',
      category_id: 'cat-food',
      transaction_date: '2026-12-15',
      payment_method: 'card',
      description: null,
    });
    expect(updated.title).toBe('Updated lunch');
    expect(updated.payment_method).toBe('card');

    deleteMockTransaction(created.id);
    expect(listMockTransactions().some((tx) => tx.id === created.id)).toBe(false);
  });

  it('keeps budget icons aligned with category icons', () => {
    const categories = listMockCategories();
    const budgets = listMockBudgets();

    for (const budget of budgets) {
      const category = categories.find((item) => item.id === budget.category_id);
      expect(category).toBeDefined();
      expect(budget.category_icon).toBe(category?.icon);
    }
  });

  it('prevents duplicate budgets for the same category and month', () => {
    const month = listMockBudgets().find((budget) => budget.category_id === 'cat-groceries')?.month;
    expect(month).toBeTruthy();
    expect(() =>
      createMockBudget({
        category_id: 'cat-groceries',
        budget_amount: 100,
        month: month!,
      }),
    ).toThrow(/already exists/i);
  });

  it('seeds categories, transactions, and budgets for the given day', () => {
    const now = new Date(2026, 11, 18, 8, 0, 0);
    ensureMockFinanceSeeded(now);

    const categories = listMockCategories();
    const transactions = listMockTransactions();
    const budgets = listMockBudgets();
    const currentMonth = toMonthKey(now);
    const previousMonth = toMonthKey(addMonths(now, -1));

    expect(categories).toHaveLength(10);
    expect(listMockCategories('income').map((category) => category.name)).toEqual([
      'Salary',
      'Freelance',
    ]);
    expect(listMockCategories('expense')).toHaveLength(8);
    expect(categories[0]).toEqual(
      expect.objectContaining({
        user_id: 'mock-user',
        color: null,
        is_system: true,
        created_at: now.toISOString(),
      }),
    );
    expect(listMockCategories()).not.toBe(categories);

    expect(transactions).toHaveLength(15);
    expect(transactions.find((tx) => tx.id === 'tx-grocery-1')).toEqual(
      expect.objectContaining({
        title: 'Grocery Mart',
        amount: 86.4,
        description: null,
        payment_method: 'ewallet',
        category_name: 'Groceries',
        category_icon: 'cart-outline',
        transaction_date: dateOnlyFromIso(realNoon(0, now)),
      }),
    );
    expect(transactions.find((tx) => tx.id === 'tx-payroll')?.description).toBe('Monthly salary');
    expect(listMockTransactions()).not.toBe(transactions);

    expect(budgets).toHaveLength(7);
    expect(listMockBudgets(currentMonth).map((budget) => budget.id)).toEqual([
      'bdg-groceries',
      'bdg-transport',
      'bdg-housing',
      'bdg-shopping',
      'bdg-entertainment',
    ]);
    expect(listMockBudgets(previousMonth).map((budget) => budget.id)).toEqual([
      'bdg-prev-groceries',
      'bdg-prev-food',
    ]);
    expect(listMockBudgets('1999-01')).toEqual([]);
    expect(getMockBudget('bdg-housing')).toEqual(
      expect.objectContaining({
        budget_amount: 1600,
        year: Number(currentMonth.slice(0, 4)),
        category_name: 'Housing',
      }),
    );
    expect(getMockTransaction('tx-coffee')?.title).toBe('Coffee House');
    expect(getMockTransaction('missing')).toBeNull();
    expect(getMockBudget('missing')).toBeNull();
  });

  it('does not seed again after the first load', () => {
    ensureMockFinanceSeeded();
    const created = createMockTransaction({
      title: 'Kept',
      amount: 1,
      type: 'expense',
      category_id: 'cat-food',
      transaction_date: '2026-12-01',
      payment_method: 'cash',
    });

    ensureMockFinanceSeeded(new Date(2020, 0, 1));

    expect(getMockTransaction(created.id)?.title).toBe('Kept');
    expect(listMockTransactions()).toHaveLength(16);
  });

  it('keeps a date-only transaction date when the seeded instant is already a date', () => {
    mockNoonIso.mockReturnValue('2026-12-18');
    ensureMockFinanceSeeded(new Date(2026, 11, 18, 8, 0, 0));

    expect(listMockTransactions().every((tx) => tx.transaction_date === '2026-12-18')).toBe(true);
  });

  it('creates, updates, and deletes a budget', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-18T03:04:05.000Z'));
    ensureMockFinanceSeeded();

    const created = createMockBudget({
      category_id: 'cat-food',
      budget_amount: 80.5,
      month: '2026-08',
    });

    expect(created).toEqual(
      expect.objectContaining({
        user_id: 'mock-user',
        category_id: 'cat-food',
        budget_amount: 80.5,
        month: '2026-08',
        year: 2026,
        category_name: 'Food',
        category_icon: 'food-outline',
        created_at: '2026-12-18T03:04:05.000Z',
        updated_at: '2026-12-18T03:04:05.000Z',
      }),
    );
    expect(created.id.startsWith('bdg-')).toBe(true);
    expect(listMockBudgets('2026-08')[0]).toBe(created);

    jest.setSystemTime(new Date('2026-12-19T00:00:00.000Z'));
    const updated = updateMockBudget(created.id, {
      category_id: 'cat-utilities',
      budget_amount: 90,
      month: '2026-09',
    });
    expect(updated).toEqual(
      expect.objectContaining({
        id: created.id,
        created_at: created.created_at,
        category_name: 'Utilities',
        category_icon: 'flash-outline',
        budget_amount: 90,
        month: '2026-09',
        year: 2026,
        updated_at: '2026-12-19T00:00:00.000Z',
      }),
    );
    expect(listMockBudgets()[0]?.id).toBe(created.id);

    const groceries = getMockBudget('bdg-groceries');
    expect(groceries).not.toBeNull();
    updateMockBudget(groceries!.id, {
      category_id: groceries!.category_id,
      budget_amount: 700,
      month: groceries!.month,
    });
    expect(getMockBudget(groceries!.id)?.budget_amount).toBe(700);

    deleteMockBudget(created.id);
    expect(getMockBudget(created.id)).toBeNull();
  });

  it('rejects invalid budget changes', () => {
    ensureMockFinanceSeeded();
    const month = getMockBudget('bdg-groceries')?.month ?? '';

    expectAppError(
      () =>
        createMockBudget({
          category_id: 'missing',
          budget_amount: 10,
          month: '2026-08',
        }),
      'CATEGORY_NOT_FOUND',
      'Category not found.',
    );
    expectAppError(
      () =>
        createMockBudget({
          category_id: 'cat-salary',
          budget_amount: 10,
          month: '2026-08',
        }),
      'BUDGET_CATEGORY_TYPE',
      'Budgets can only be assigned to expense categories.',
    );
    expectAppError(
      () => updateMockBudget('missing', { category_id: 'cat-food', budget_amount: 10, month }),
      'BUDGET_NOT_FOUND',
      'Budget not found.',
    );
    expectAppError(
      () =>
        updateMockBudget('bdg-groceries', {
          category_id: 'cat-salary',
          budget_amount: 10,
          month,
        }),
      'BUDGET_CATEGORY_TYPE',
      'Budgets can only be assigned to expense categories.',
    );
    expectAppError(
      () =>
        updateMockBudget('bdg-groceries', {
          category_id: 'cat-transport',
          budget_amount: 10,
          month,
        }),
      'BUDGET_DUPLICATE',
      'A budget already exists for this category and month.',
    );
    expect(getMockBudget('bdg-groceries')?.category_id).toBe('cat-groceries');

    expectAppError(() => deleteMockBudget('missing'), 'BUDGET_NOT_FOUND', 'Budget not found.');
  });

  it('trims transaction text and rejects a mismatched or missing category', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-18T03:04:05.000Z'));
    ensureMockFinanceSeeded();

    const created = createMockTransaction({
      title: '  Lunch  ',
      amount: 25,
      type: 'expense',
      category_id: 'cat-food',
      transaction_date: '2026-12-15',
      payment_method: 'cash',
      description: '  Nasi lemak  ',
    });
    expect(created.title).toBe('Lunch');
    expect(created.description).toBe('Nasi lemak');
    expect(created.created_at).toBe('2026-12-18T03:04:05.000Z');
    expect(created.id.startsWith('tx-')).toBe(true);

    const blank = createMockTransaction({
      title: 'Blank',
      amount: 1,
      type: 'income',
      category_id: 'cat-salary',
      transaction_date: '2026-12-15',
      payment_method: 'other',
      description: '   ',
    });
    expect(blank.description).toBeNull();

    const omitted = createMockTransaction({
      title: 'Omitted',
      amount: 2,
      type: 'income',
      category_id: 'cat-freelance',
      transaction_date: '2026-12-16',
      payment_method: 'bank_transfer',
    });
    expect(omitted.description).toBeNull();

    const empty = createMockTransaction({
      title: 'Empty',
      amount: 3,
      type: 'expense',
      category_id: 'cat-other',
      transaction_date: '2026-12-16',
      payment_method: 'cash',
      description: '',
    });
    expect(empty.description).toBeNull();

    const explicitNull = createMockTransaction({
      title: 'Null note',
      amount: 4,
      type: 'expense',
      category_id: 'cat-food',
      transaction_date: '2026-12-16',
      payment_method: 'cash',
      description: null,
    });
    expect(explicitNull.description).toBeNull();

    expectAppError(
      () =>
        createMockTransaction({
          title: 'Bad',
          amount: 1,
          type: 'income',
          category_id: 'cat-food',
          transaction_date: '2026-12-15',
          payment_method: 'cash',
        }),
      'CATEGORY_TYPE_MISMATCH',
      'Category does not match transaction type.',
    );
    expectAppError(
      () =>
        createMockTransaction({
          title: 'Missing',
          amount: 1,
          type: 'expense',
          category_id: 'missing',
          transaction_date: '2026-12-15',
          payment_method: 'cash',
        }),
      'CATEGORY_NOT_FOUND',
      'Category not found.',
    );

    jest.setSystemTime(new Date('2026-12-19T00:00:00.000Z'));
    const fuelBefore = getMockTransaction('tx-fuel');
    const fuelIndex = listMockTransactions().findIndex((tx) => tx.id === 'tx-fuel');
    const updated = updateMockTransaction('tx-fuel', {
      title: '  Petrol  ',
      amount: 110,
      type: 'expense',
      category_id: 'cat-transport',
      transaction_date: '2026-12-02',
      payment_method: 'ewallet',
      description: '  Fill up  ',
    });
    expect(updated).toEqual(
      expect.objectContaining({
        id: 'tx-fuel',
        title: 'Petrol',
        description: 'Fill up',
        amount: 110,
        payment_method: 'ewallet',
        created_at: fuelBefore?.created_at,
        updated_at: '2026-12-19T00:00:00.000Z',
      }),
    );
    expect(listMockTransactions().findIndex((tx) => tx.id === 'tx-fuel')).toBe(fuelIndex);

    const cleared = updateMockTransaction('tx-fuel', {
      title: 'Petrol',
      amount: 110,
      type: 'expense',
      category_id: 'cat-transport',
      transaction_date: '2026-12-02',
      payment_method: 'ewallet',
      description: null,
    });
    expect(cleared.description).toBeNull();

    const blanked = updateMockTransaction('tx-fuel', {
      title: 'Petrol',
      amount: 110,
      type: 'expense',
      category_id: 'cat-transport',
      transaction_date: '2026-12-02',
      payment_method: 'ewallet',
      description: '   ',
    });
    expect(blanked.description).toBeNull();

    expectAppError(
      () =>
        updateMockTransaction('missing', {
          title: 'Nope',
          amount: 1,
          type: 'expense',
          category_id: 'cat-food',
          transaction_date: '2026-12-02',
          payment_method: 'cash',
        }),
      'TRANSACTION_NOT_FOUND',
      'Transaction not found.',
    );
    expectAppError(
      () =>
        updateMockTransaction('tx-fuel', {
          title: 'Nope',
          amount: 1,
          type: 'income',
          category_id: 'cat-food',
          transaction_date: '2026-12-02',
          payment_method: 'cash',
        }),
      'CATEGORY_TYPE_MISMATCH',
      'Category does not match transaction type.',
    );
    expect(getMockTransaction('tx-fuel')?.type).toBe('expense');

    expectAppError(
      () => deleteMockTransaction('missing'),
      'TRANSACTION_NOT_FOUND',
      'Transaction not found.',
    );
  });

  it('maps mock rows into dashboard finance records', () => {
    ensureMockFinanceSeeded(new Date(2026, 11, 18, 8, 0, 0));
    const tx = getMockTransaction('tx-coffee');
    const budget = getMockBudget('bdg-shopping');
    expect(tx).not.toBeNull();
    expect(budget).not.toBeNull();

    const [year, month, day] = tx!.transaction_date.split('-').map(Number);
    expect(mapMoneyTransactionToFinanceRecord(tx!)).toEqual({
      id: tx!.id,
      type: tx!.type,
      amount: tx!.amount,
      note: tx!.title,
      categoryId: tx!.category_id,
      categoryName: tx!.category_name,
      categoryIcon: tx!.category_icon,
      occurred_at: new Date(year, month - 1, day, 12, 0, 0, 0).toISOString(),
    });
    expect(mapMoneyBudgetToFinanceRecord(budget!)).toEqual({
      id: budget!.id,
      categoryId: budget!.category_id,
      categoryName: budget!.category_name,
      categoryIcon: budget!.category_icon,
      amount: budget!.budget_amount,
      month: budget!.month,
    });
  });
});
