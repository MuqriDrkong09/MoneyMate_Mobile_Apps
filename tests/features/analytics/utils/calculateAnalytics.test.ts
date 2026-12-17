import type { AnalyticsFilters } from '@/features/analytics/types';
import { colorForCategoryIndex } from '@/features/analytics/utils/analyticsColors';
import {
  calculateAnalyticsReport,
  resolveAnalyticsRange,
} from '@/features/analytics/utils/calculateAnalytics';
import type { MoneyBudget } from '@/features/budgets/types';
import type { MoneyTransaction } from '@/features/transactions/types';
import { formatMonthLabel, parseMonthKey } from '@/utils/date';

const transactions: MoneyTransaction[] = [
  {
    id: '1',
    user_id: 'u',
    title: 'Salary',
    amount: 5000,
    type: 'income',
    category_id: 'cat-salary',
    description: null,
    transaction_date: '2026-12-01',
    payment_method: 'bank_transfer',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    category_name: 'Salary',
    category_icon: 'briefcase-outline',
  },
  {
    id: '2',
    user_id: 'u',
    title: 'Groceries',
    amount: 300,
    type: 'expense',
    category_id: 'cat-groceries',
    description: null,
    transaction_date: '2026-12-05',
    payment_method: 'card',
    created_at: '2026-12-05T00:00:00.000Z',
    updated_at: '2026-12-05T00:00:00.000Z',
    category_name: 'Groceries',
    category_icon: 'cart-outline',
  },
  {
    id: '3',
    user_id: 'u',
    title: 'Fuel',
    amount: 100,
    type: 'expense',
    category_id: 'cat-transport',
    description: null,
    transaction_date: '2026-12-10',
    payment_method: 'card',
    created_at: '2026-12-10T00:00:00.000Z',
    updated_at: '2026-12-10T00:00:00.000Z',
    category_name: 'Transport',
    category_icon: 'bus',
  },
];

const budgets: MoneyBudget[] = [
  {
    id: 'b1',
    user_id: 'u',
    category_id: 'cat-groceries',
    budget_amount: 600,
    month: '2026-12',
    year: 2026,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    category_name: 'Groceries',
    category_icon: 'cart-outline',
  },
];

function filters(overrides: Partial<AnalyticsFilters> = {}): AnalyticsFilters {
  return {
    period: 'month',
    monthKey: '2026-12',
    year: 2026,
    dateFrom: null,
    dateTo: null,
    ...overrides,
  };
}

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: 'tx',
    user_id: 'u',
    title: 'Item',
    amount: 10,
    type: 'expense',
    category_id: 'cat-groceries',
    description: null,
    transaction_date: '2026-12-05',
    payment_method: 'card',
    created_at: '2026-12-05T00:00:00.000Z',
    updated_at: '2026-12-05T00:00:00.000Z',
    category_name: 'Groceries',
    category_icon: 'cart-outline',
    ...overrides,
  };
}

function budget(overrides: Partial<MoneyBudget> = {}): MoneyBudget {
  return {
    id: 'budget',
    user_id: 'u',
    category_id: 'cat-groceries',
    budget_amount: 100,
    month: '2026-12',
    year: 2026,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    category_name: 'Groceries',
    category_icon: 'cart-outline',
    ...overrides,
  };
}

function shortMonth(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, { month: 'short' });
}

describe('resolveAnalyticsRange', () => {
  it('uses the selected month and the previous month', () => {
    const range = resolveAnalyticsRange({
      period: 'month',
      monthKey: '2026-12',
      year: 2026,
      dateFrom: null,
      dateTo: null,
    });

    expect(range.start.getMonth()).toBe(11);
    expect(range.start.getDate()).toBe(1);
    expect(range.end.getDate()).toBe(31);
    expect(range.previousStart.getMonth()).toBe(10);
    expect(range.previousEnd.getMonth()).toBe(10);
    expect(range.start.getHours()).toBe(0);
    expect(range.end.getHours()).toBe(23);
    expect(range.end.getMilliseconds()).toBe(999);
    expect(range.rangeLabel).toBe(formatMonthLabel(parseMonthKey('2026-12')));
  });

  it('uses the previous December when the selected month is January', () => {
    const range = resolveAnalyticsRange(filters({ monthKey: '2026-01' }));

    expect(range.previousStart.getFullYear()).toBe(2025);
    expect(range.previousStart.getMonth()).toBe(11);
    expect(range.previousEnd.getDate()).toBe(31);
    expect(range.rangeLabel).toBe(formatMonthLabel(parseMonthKey('2026-01')));
  });

  it('uses a custom range and an equal previous window', () => {
    const range = resolveAnalyticsRange({
      period: 'custom',
      monthKey: '2026-12',
      year: 2026,
      dateFrom: '2026-12-10',
      dateTo: '2026-12-12',
    });

    expect(range.start.getDate()).toBe(10);
    expect(range.end.getDate()).toBe(12);
    expect(range.previousEnd.getDate()).toBe(9);
    expect(range.previousStart.getDate()).toBe(7);
    expect(range.start.getHours()).toBe(0);
    expect(range.end.getHours()).toBe(23);
    expect(range.rangeLabel).toBe('2026-12-10 → 2026-12-12');
  });

  it('uses the previous day when the custom range is a single day', () => {
    const range = resolveAnalyticsRange(
      filters({ period: 'custom', dateFrom: '2026-12-10', dateTo: '2026-12-10' }),
    );

    expect(range.previousStart.getDate()).toBe(9);
    expect(range.previousEnd.getDate()).toBe(9);
    expect(range.previousStart.getHours()).toBe(0);
    expect(range.previousEnd.getMilliseconds()).toBe(999);
  });

  it('keeps a zero-length previous window when the custom end is before the start', () => {
    const range = resolveAnalyticsRange(
      filters({ period: 'custom', dateFrom: '2026-12-12', dateTo: '2026-12-10' }),
    );

    expect(range.previousStart.getTime()).toBe(range.previousEnd.getTime());
    expect(range.previousEnd.getDate()).toBe(11);
    expect(range.rangeLabel).toBe('2026-12-12 → 2026-12-10');
  });

  it.each([
    { dateFrom: '2026-12-01', dateTo: null },
    { dateFrom: null, dateTo: '2026-12-31' },
    { dateFrom: null, dateTo: null },
  ])(
    'falls back to the selected month when the custom range is incomplete',
    ({ dateFrom, dateTo }) => {
      const range = resolveAnalyticsRange(filters({ period: 'custom', dateFrom, dateTo }));

      expect(range.start.getMonth()).toBe(11);
      expect(range.end.getDate()).toBe(31);
      expect(range.rangeLabel).toBe(formatMonthLabel(parseMonthKey('2026-12')));
    },
  );

  it('uses the calendar year', () => {
    const range = resolveAnalyticsRange({
      period: 'year',
      monthKey: '2026-12',
      year: 2026,
      dateFrom: null,
      dateTo: null,
    });

    expect(range.start.getFullYear()).toBe(2026);
    expect(range.start.getMonth()).toBe(0);
    expect(range.end.getMonth()).toBe(11);
    expect(range.previousStart.getFullYear()).toBe(2025);
    expect(range.start.getDate()).toBe(1);
    expect(range.end.getDate()).toBe(31);
    expect(range.end.getHours()).toBe(23);
    expect(range.previousEnd.getFullYear()).toBe(2025);
    expect(range.previousEnd.getMonth()).toBe(11);
    expect(range.rangeLabel).toBe('2026');
  });
});

describe('calculateAnalyticsReport', () => {
  it('builds monthly income, expenses, and category breakdown from transactions', () => {
    const report = calculateAnalyticsReport({
      transactions,
      budgets,
      filters: {
        period: 'month',
        monthKey: '2026-12',
        year: 2026,
        dateFrom: null,
        dateTo: null,
      },
    });

    expect(report.income).toBe(5000);
    expect(report.expenses).toBe(400);
    expect(report.net).toBe(4600);
    expect(report.highestSpendingCategory?.name).toBe('Groceries');
    expect(report.categoryBreakdown).toHaveLength(2);
    expect(report.budgetUtilization[0].spent).toBe(300);
    expect(report.budgetUtilization[0].utilizationPercent).toBe(50);
    expect(report.budgetUtilization[0].status).toBe('normal');
    expect(report.hasActivity).toBe(true);
    expect(report.hasIncome).toBe(true);
    expect(report.hasExpenses).toBe(true);
    expect(report.hasBudgets).toBe(true);
    expect(report.incomeChangePercent).toBeNull();
    expect(report.expenseChangePercent).toBeNull();
    expect(report.startDate).toBe('2026-12-01');
    expect(report.endDate).toBe('2026-12-31');
    expect(report.period).toBe('month');
    expect(report.categoryBreakdown.map((item) => item.percent)).toEqual([75, 25]);
    expect(report.incomeExpenseComparison.map((point) => point.label)).toEqual(['W1', 'W2']);
    expect(report.incomeExpenseComparison[0]).toEqual(
      expect.objectContaining({ income: 5000, expense: 300 }),
    );
    expect(report.incomeExpenseComparison[1]).toEqual(
      expect.objectContaining({ income: 0, expense: 100 }),
    );
    expect(report.spendingTrend.map((point) => point.value)).toEqual([300, 100]);
    expect(report.recentActivity.map((tx) => tx.id)).toEqual(['3', '2', '1']);
  });

  it('returns empty chart-friendly flags when there is no activity', () => {
    const report = calculateAnalyticsReport({
      transactions: [],
      budgets: [],
      filters: {
        period: 'month',
        monthKey: '2026-12',
        year: 2026,
        dateFrom: null,
        dateTo: null,
      },
    });

    expect(report.hasActivity).toBe(false);
    expect(report.hasIncome).toBe(false);
    expect(report.hasExpenses).toBe(false);
    expect(report.hasBudgets).toBe(false);
    expect(report.categoryBreakdown).toHaveLength(0);
    expect(report.highestSpendingCategory).toBeNull();
    expect(report.incomeChangePercent).toBe(0);
    expect(report.expenseChangePercent).toBe(0);
    expect(report.net).toBe(0);
    expect(report.previousNet).toBe(0);
    expect(report.incomeExpenseComparison).toEqual([
      expect.objectContaining({ label: 'W1', income: 0, expense: 0 }),
    ]);
  });

  it('compares the selected month with the previous month', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        ...transactions,
        transaction({
          id: 'prev-income',
          type: 'income',
          amount: 2500,
          transaction_date: '2026-11-15',
          category_id: 'cat-salary',
          category_name: 'Salary',
        }),
        transaction({
          id: 'prev-expense',
          amount: -100,
          transaction_date: '2026-11-20',
          category_id: 'cat-transport',
          category_name: 'Transport',
        }),
      ],
      budgets,
      filters: filters(),
    });

    expect(report.previousIncome).toBe(2500);
    expect(report.previousExpenses).toBe(-100);
    expect(report.previousNet).toBe(2600);
    expect(report.incomeChangePercent).toBe(100);
    expect(report.expenseChangePercent).toBe(((400 - -100) / 100) * 100);
  });

  it('combines repeated categories, keeps zero-percent slices, and limits recent activity', () => {
    const rows = [
      transaction({ id: 'g1', amount: 0, transaction_date: '2026-12-02' }),
      transaction({ id: 'g2', amount: 0, transaction_date: '2026-12-03' }),
      transaction({
        id: 'outside',
        amount: 80,
        transaction_date: '2026-11-01',
        category_id: 'cat-old',
        category_name: 'Old',
      }),
      transaction({ id: 'd28', amount: 1, transaction_date: '2026-12-28', category_id: 'cat-a' }),
      transaction({ id: 'd20', amount: 1, transaction_date: '2026-12-20', category_id: 'cat-b' }),
      transaction({ id: 'd15a', amount: 1, transaction_date: '2026-12-15', category_id: 'cat-c' }),
      transaction({ id: 'd15b', amount: 1, transaction_date: '2026-12-15', category_id: 'cat-d' }),
      transaction({ id: 'd10', amount: 1, transaction_date: '2026-12-10', category_id: 'cat-e' }),
      transaction({ id: 'd02', amount: 1, transaction_date: '2026-12-02', category_id: 'cat-f' }),
    ];
    const report = calculateAnalyticsReport({
      transactions: rows,
      budgets: [],
      filters: filters(),
    });
    const groceries = report.categoryBreakdown.find((item) => item.categoryId === 'cat-groceries');

    expect(groceries).toEqual(
      expect.objectContaining({
        amount: 0,
        percent: 0,
        name: 'Groceries',
        icon: 'cart-outline',
        color: colorForCategoryIndex(0),
      }),
    );
    expect(report.expenses).toBe(6);
    expect(report.highestSpendingCategory?.categoryId).not.toBe('cat-old');
    expect(report.recentActivity.map((tx) => tx.id)).toEqual(['d28', 'd20', 'd15a', 'd15b', 'd10']);
    expect(report.hasBudgets).toBe(false);
  });

  it('uses a zero category percent when every expense amount is zero', () => {
    const report = calculateAnalyticsReport({
      transactions: [transaction({ id: 'zero', amount: 0 })],
      budgets: [],
      filters: filters(),
    });

    expect(report.categoryBreakdown).toEqual([expect.objectContaining({ amount: 0, percent: 0 })]);
    expect(report.hasExpenses).toBe(false);
    expect(report.hasActivity).toBe(false);
  });

  it('assigns category colors by first appearance and sorts slices by amount', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        transaction({ id: 'small', amount: 20, category_id: 'cat-small', category_name: 'Small' }),
        transaction({
          id: 'large',
          amount: 80,
          category_id: 'cat-large',
          category_name: 'Large',
          category_icon: 'bus',
        }),
      ],
      budgets: [],
      filters: filters(),
    });

    expect(report.categoryBreakdown.map((item) => item.name)).toEqual(['Large', 'Small']);
    expect(report.categoryBreakdown[0]?.color).toBe(colorForCategoryIndex(1));
    expect(report.categoryBreakdown[1]?.color).toBe(colorForCategoryIndex(0));
    expect(report.highestSpendingCategory?.name).toBe('Large');
  });

  it('groups a month into weeks and keeps a week that has only income or a late expense', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        transaction({
          id: 'week-start',
          type: 'income',
          amount: 40,
          transaction_date: '2026-12-01',
          category_id: 'cat-salary',
        }),
        transaction({
          id: 'week-two',
          type: 'income',
          amount: 15,
          transaction_date: '2026-12-08',
          category_id: 'cat-salary',
        }),
        transaction({ id: 'week-four', amount: 7, transaction_date: '2026-12-22' }),
        transaction({ id: 'month-end', amount: 9, transaction_date: '2026-12-31' }),
        transaction({
          id: 'ignored-type',
          type: 'transfer' as MoneyTransaction['type'],
          amount: 500,
          transaction_date: '2026-12-03',
        }),
        transaction({ id: 'before', amount: 4, transaction_date: '2026-11-30' }),
        transaction({ id: 'after', amount: 4, transaction_date: '2027-01-01' }),
      ],
      budgets: [],
      filters: filters(),
    });

    expect(report.incomeExpenseComparison).toEqual([
      { label: 'W1', income: 40, expense: 0 },
      { label: 'W2', income: 15, expense: 0 },
      { label: 'W3', income: 0, expense: 0 },
      { label: 'W4', income: 0, expense: 7 },
      { label: 'W5', income: 0, expense: 9 },
    ]);
    expect(report.income).toBe(55);
    expect(report.expenses).toBe(16);
    expect(report.hasIncome).toBe(true);
    expect(report.hasExpenses).toBe(true);
  });

  it('reports only income when the range has no expenses', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        transaction({
          id: 'pay',
          type: 'income',
          amount: 20,
          transaction_date: '2026-12-04',
          category_id: 'cat-salary',
          category_name: 'Salary',
        }),
      ],
      budgets: [],
      filters: filters(),
    });

    expect(report.hasIncome).toBe(true);
    expect(report.hasExpenses).toBe(false);
    expect(report.hasActivity).toBe(true);
    expect(report.highestSpendingCategory).toBeNull();
    expect(report.net).toBe(20);
  });

  it('builds monthly points through November for a calendar year', () => {
    const report = calculateAnalyticsReport({
      transactions,
      budgets: [...budgets, budget({ id: 'november', month: '2026-11', budget_amount: 50 })],
      filters: filters({ period: 'year', year: 2026 }),
    });

    expect(report.incomeExpenseComparison).toHaveLength(11);
    expect(report.incomeExpenseComparison[0]).toEqual({
      label: shortMonth(2026, 0),
      income: 0,
      expense: 0,
    });
    expect(report.incomeExpenseComparison[10]).toEqual({
      label: shortMonth(2026, 10),
      income: 0,
      expense: 0,
    });
    expect(report.expenses).toBe(400);
    expect(report.income).toBe(5000);
    expect(report.spendingTrend).toEqual(
      report.incomeExpenseComparison.map((point) => ({
        label: point.label,
        value: point.expense,
      })),
    );
    expect(report.budgetUtilization.map((item) => item.id)).toEqual(['november']);
    expect(report.rangeLabel).toBe('2026');
  });

  it('clips partial months and switches the spending trend after 45 days', () => {
    const rows = [
      transaction({ id: 'early-jan', amount: 5, transaction_date: '2026-01-05' }),
      transaction({ id: 'late-jan', amount: 8, transaction_date: '2026-01-25' }),
      transaction({ id: 'early-mar', amount: 3, transaction_date: '2026-03-01' }),
      transaction({ id: 'late-mar', amount: 9, transaction_date: '2026-03-15' }),
    ];
    const wide = calculateAnalyticsReport({
      transactions: rows,
      budgets: [],
      filters: filters({ period: 'custom', dateFrom: '2026-01-20', dateTo: '2026-03-10' }),
    });
    const within45 = calculateAnalyticsReport({
      transactions: rows,
      budgets: [],
      filters: filters({ period: 'custom', dateFrom: '2026-01-01', dateTo: '2026-02-14' }),
    });

    expect(wide.incomeExpenseComparison).toEqual([
      { label: shortMonth(2026, 0), income: 0, expense: 8 },
      { label: shortMonth(2026, 1), income: 0, expense: 0 },
    ]);
    expect(wide.spendingTrend.map((point) => point.value)).toEqual([8, 0]);
    expect(wide.expenses).toBe(11);
    expect(within45.spendingTrend[0]?.label).toBe('W1');
    expect(within45.incomeExpenseComparison[0]?.label).toBe(shortMonth(2026, 0));
  });

  it('clips both ends when a custom range stays inside one month', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        transaction({ id: 'before-start', amount: 4, transaction_date: '2026-01-19' }),
        transaction({ id: 'range-expense', amount: 6, transaction_date: '2026-01-20' }),
        transaction({
          id: 'range-income',
          type: 'income',
          amount: 11,
          transaction_date: '2026-01-25',
          category_id: 'cat-salary',
          category_name: 'Salary',
        }),
        transaction({ id: 'after-end', amount: 8, transaction_date: '2026-01-26' }),
      ],
      budgets: [budget({ id: 'january', month: '2026-01' })],
      filters: filters({ period: 'custom', dateFrom: '2026-01-20', dateTo: '2026-01-25' }),
    });

    expect(report.startDate).toBe('2026-01-20');
    expect(report.endDate).toBe('2026-01-25');
    expect(report.rangeLabel).toBe('2026-01-20 → 2026-01-25');
    expect(report.income).toBe(11);
    expect(report.expenses).toBe(6);
    expect(report.net).toBe(5);
    expect(report.incomeExpenseComparison).toEqual([
      { label: shortMonth(2026, 0), income: 11, expense: 6 },
    ]);
    expect(report.recentActivity.map((tx) => tx.id)).toEqual(['range-income', 'range-expense']);
    expect(report.categoryBreakdown).toEqual([
      expect.objectContaining({ categoryId: 'cat-groceries', amount: 6, percent: 100 }),
    ]);
    expect(report.budgetUtilization.map((item) => item.id)).toEqual(['january']);
    expect(report.spendingTrend[0]?.label).toBe('W1');
  });

  it('sorts budgets by utilization and places a non-finite budget first', () => {
    const report = calculateAnalyticsReport({
      transactions: [
        transaction({ id: 'food', amount: 10, category_id: 'cat-food' }),
        transaction({ id: 'travel', amount: 90, category_id: 'cat-travel' }),
        transaction({ id: 'open', amount: 5, category_id: 'cat-open' }),
      ],
      budgets: [
        budget({
          id: 'low',
          category_id: 'cat-food',
          category_name: 'Food',
          budget_amount: 100,
        }),
        budget({
          id: 'high',
          category_id: 'cat-travel',
          category_name: 'Travel',
          budget_amount: 100,
        }),
        budget({
          id: 'infinite',
          category_id: 'cat-open',
          category_name: 'Open',
          budget_amount: 0,
        }),
        budget({
          id: 'unused',
          category_id: 'cat-none',
          category_name: 'None',
          budget_amount: 0,
        }),
        budget({ id: 'other-month', month: '2026-11' }),
      ],
      filters: filters(),
    });

    expect(report.budgetUtilization.map((item) => item.id)).toEqual([
      'infinite',
      'high',
      'low',
      'unused',
    ]);
    expect(report.budgetUtilization[0]?.utilizationPercent).toBe(Number.POSITIVE_INFINITY);
    expect(report.budgetUtilization[3]?.utilizationPercent).toBe(0);
    expect(report.hasBudgets).toBe(true);
  });
});
