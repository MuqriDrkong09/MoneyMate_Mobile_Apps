import type { FinanceBudgetRecord, FinanceTransactionRecord } from '@/features/dashboard/types';
import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import { formatMonthLabel, formatRelativeDate } from '@/utils/date';

const monthDate = new Date(2026, 11, 14, 12, 0, 0);

const transactions: FinanceTransactionRecord[] = [
  {
    id: '1',
    type: 'income',
    amount: 1000,
    note: 'Salary',
    categoryId: 'cat-salary',
    categoryName: 'Salary',
    categoryIcon: 'briefcase-outline',
    occurred_at: new Date(2026, 11, 2, 12, 0, 0).toISOString(),
  },
  {
    id: '2',
    type: 'expense',
    amount: 250,
    note: 'Groceries',
    categoryId: 'cat-groceries',
    categoryName: 'Groceries',
    categoryIcon: 'cart-outline',
    occurred_at: new Date(2026, 11, 5, 12, 0, 0).toISOString(),
  },
  {
    id: '3',
    type: 'expense',
    amount: 100,
    note: 'Fuel',
    categoryId: 'cat-transport',
    categoryName: 'Transport',
    categoryIcon: 'bus',
    occurred_at: new Date(2026, 11, 10, 12, 0, 0).toISOString(),
  },
  {
    id: '4',
    type: 'income',
    amount: 500,
    note: 'Old income',
    categoryId: 'cat-salary',
    categoryName: 'Salary',
    categoryIcon: 'briefcase-outline',
    occurred_at: new Date(2026, 10, 10, 12, 0, 0).toISOString(),
  },
  {
    id: '5',
    type: 'expense',
    amount: 200,
    note: 'Old expense',
    categoryId: 'cat-food',
    categoryName: 'Food',
    categoryIcon: 'food-outline',
    occurred_at: new Date(2026, 10, 12, 12, 0, 0).toISOString(),
  },
];

const budgets: FinanceBudgetRecord[] = [
  {
    id: 'b1',
    categoryId: 'cat-groceries',
    categoryName: 'Groceries',
    categoryIcon: 'cart-outline',
    amount: 400,
    month: '2026-12',
  },
];

function transaction(
  overrides: Partial<FinanceTransactionRecord> &
    Pick<FinanceTransactionRecord, 'id' | 'type' | 'amount' | 'occurred_at'>,
): FinanceTransactionRecord {
  return {
    note: 'Note',
    categoryId: 'cat-food',
    categoryName: 'Food',
    categoryIcon: 'food-outline',
    ...overrides,
  };
}

describe('calculateDashboardSummary', () => {
  it('computes balance as all-time income minus expenses', () => {
    const summary = calculateDashboardSummary({
      transactions,
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.totalBalance).toBe(1000 + 500 - 250 - 100 - 200);
    expect(summary.monthlyIncome).toBe(1000);
    expect(summary.monthlyExpenses).toBe(350);
  });

  it('aggregates budget spent from matching monthly expenses', () => {
    const summary = calculateDashboardSummary({
      transactions,
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.budgets).toHaveLength(1);
    expect(summary.budgets[0].spent).toBe(250);
    expect(summary.budgets[0].limit).toBe(400);
  });

  it('ignores expenses without a categoryId even when names match', () => {
    const summary = calculateDashboardSummary({
      transactions: [
        {
          id: 'orphan',
          type: 'expense',
          amount: 999,
          note: 'Uncategorized',
          categoryId: null,
          categoryName: 'Groceries',
          categoryIcon: 'cart-outline',
          occurred_at: new Date(2026, 11, 5, 12, 0, 0).toISOString(),
        },
      ],
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.budgets[0].spent).toBe(0);
  });

  it('returns recent transactions newest first', () => {
    const summary = calculateDashboardSummary({
      transactions,
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.recentTransactions[0].id).toBe('3');
  });

  it('uses signed 100% when previous net is zero and current net is a deficit', () => {
    const summary = calculateDashboardSummary({
      transactions: [
        {
          id: 'deficit',
          type: 'expense',
          amount: 400,
          note: 'Overspend',
          categoryId: 'cat-shopping',
          categoryName: 'Shopping',
          categoryIcon: 'shopping-outline',
          occurred_at: new Date(2026, 11, 8, 12, 0, 0).toISOString(),
        },
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.balanceTrendPercent).toBe(-100);
  });

  it('uses signed 100% when previous net is zero and current net is a surplus', () => {
    const summary = calculateDashboardSummary({
      transactions: [
        {
          id: 'surplus',
          type: 'income',
          amount: 400,
          note: 'Bonus',
          categoryId: 'cat-salary',
          categoryName: 'Salary',
          categoryIcon: 'briefcase-outline',
          occurred_at: new Date(2026, 11, 8, 12, 0, 0).toISOString(),
        },
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.balanceTrendPercent).toBe(100);
  });

  it('compares this month with the previous month and labels the summary', () => {
    const summary = calculateDashboardSummary({
      transactions,
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.monthKey).toBe('2026-12');
    expect(summary.monthLabel).toBe(formatMonthLabel(monthDate));
    expect(summary.currency).toBe('MYR');
    expect(summary.balanceTrendPercent).toBeCloseTo(((650 - 300) / 300) * 100);
    expect(summary.recentTransactions.map((tx) => tx.id)).toEqual(['3', '2', '1', '5', '4']);
    expect(summary.recentTransactions[0]).toEqual(
      expect.objectContaining({
        title: 'Fuel',
        category: 'Transport',
        amount: 100,
        type: 'expense',
        dateLabel: formatRelativeDate(summary.recentTransactions[0].occurredAt, monthDate),
        icon: 'bus',
      }),
    );
  });

  it('builds the weekly chart and drops an empty fifth week', () => {
    const summary = calculateDashboardSummary({
      transactions,
      budgets,
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.chart).toEqual([
      { label: 'W1', income: 1000, expense: 250 },
      { label: 'W2', income: 0, expense: 100 },
      { label: 'W3', income: 0, expense: 0 },
      { label: 'W4', income: 0, expense: 0 },
    ]);
  });

  it('keeps the fifth week when the end of the month has income or expenses', () => {
    const withIncome = calculateDashboardSummary({
      transactions: [
        transaction({
          id: 'late-income',
          type: 'income',
          amount: 10,
          occurred_at: new Date(2026, 11, 29, 12, 0, 0).toISOString(),
        }),
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });
    expect(withIncome.chart[4]).toEqual({ label: 'W5', income: 10, expense: 0 });

    const withExpense = calculateDashboardSummary({
      transactions: [
        transaction({
          id: 'late-expense',
          type: 'expense',
          amount: 5,
          occurred_at: new Date(2026, 11, 31, 12, 0, 0).toISOString(),
        }),
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });
    expect(withExpense.chart[4]).toEqual({ label: 'W5', income: 0, expense: 5 });
  });

  it('measures a trend against a previous deficit and leaves breakeven months unchanged', () => {
    const recovered = calculateDashboardSummary({
      transactions: [
        transaction({
          id: 'prev-expense',
          type: 'expense',
          amount: 400,
          occurred_at: new Date(2026, 10, 10, 12, 0, 0).toISOString(),
        }),
        transaction({
          id: 'current-income',
          type: 'income',
          amount: 100,
          occurred_at: new Date(2026, 11, 10, 12, 0, 0).toISOString(),
        }),
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });
    expect(recovered.balanceTrendPercent).toBeCloseTo(((100 - -400) / 400) * 100);

    const quiet = calculateDashboardSummary({
      transactions: [],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });
    expect(quiet.balanceTrendPercent).toBeNull();
    expect(quiet.totalBalance).toBe(0);
    expect(quiet.monthlyIncome).toBe(0);
    expect(quiet.monthlyExpenses).toBe(0);
    expect(quiet.budgets).toEqual([]);
    expect(quiet.recentTransactions).toEqual([]);
  });

  it('maps recent rows, skips other record types, and limits the list to five', () => {
    const rows = [
      transaction({
        id: 'blank',
        type: 'expense',
        amount: 1,
        note: '   ',
        categoryIcon: null,
        occurred_at: new Date(2026, 11, 1, 12, 0, 0).toISOString(),
      }),
      transaction({
        id: 'missing-note',
        type: 'income',
        amount: 2,
        note: null,
        occurred_at: new Date(2026, 11, 2, 12, 0, 0).toISOString(),
      }),
      transaction({
        id: 'padded',
        type: 'expense',
        amount: 3,
        note: '  Lunch  ',
        occurred_at: new Date(2026, 11, 3, 12, 0, 0).toISOString(),
      }),
      transaction({
        id: 'day-4',
        type: 'expense',
        amount: 4,
        note: '   ',
        occurred_at: new Date(2026, 11, 4, 12, 0, 0).toISOString(),
      }),
      transaction({
        id: 'day-6',
        type: 'expense',
        amount: 6,
        occurred_at: new Date(2026, 11, 6, 12, 0, 0).toISOString(),
      }),
      transaction({
        id: 'day-7',
        type: 'income',
        amount: 7,
        occurred_at: new Date(2026, 11, 7, 12, 0, 0).toISOString(),
      }),
      {
        ...transaction({
          id: 'other',
          type: 'expense',
          amount: 999,
          occurred_at: new Date(2026, 11, 20, 12, 0, 0).toISOString(),
        }),
        type: 'transfer',
      } as unknown as FinanceTransactionRecord,
    ];

    const summary = calculateDashboardSummary({
      transactions: rows,
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.recentTransactions.map((tx) => tx.id)).toEqual([
      'day-7',
      'day-6',
      'day-4',
      'padded',
      'missing-note',
    ]);
    expect(summary.recentTransactions.map((tx) => tx.title)).toEqual([
      'Note',
      'Note',
      'Food',
      'Lunch',
      'Food',
    ]);
    expect(summary.totalBalance).toBe(2 + 7 - 1 - 3 - 4 - 6);
    expect(summary.recentTransactions.find((tx) => tx.id === 'blank')).toBeUndefined();
  });

  it('uses the category name when a note is missing and drops a null icon', () => {
    const summary = calculateDashboardSummary({
      transactions: [
        transaction({
          id: 'no-note',
          type: 'expense',
          amount: 12,
          note: null,
          categoryName: 'Groceries',
          categoryIcon: null,
          occurred_at: new Date(2026, 11, 9, 8, 0, 0).toISOString(),
        }),
      ],
      budgets: [],
      monthDate,
      currency: 'MYR',
      now: new Date(2026, 11, 9, 18, 0, 0),
    });

    expect(summary.recentTransactions[0]).toEqual(
      expect.objectContaining({
        title: 'Groceries',
        category: 'Groceries',
        dateLabel: 'Today',
        icon: undefined,
      }),
    );
  });

  it('counts only this month’s expenses for the matching budget', () => {
    const summary = calculateDashboardSummary({
      transactions: [
        ...transactions,
        transaction({
          id: 'grocery-income',
          type: 'income',
          amount: 80,
          categoryId: 'cat-groceries',
          categoryName: 'Groceries',
          occurred_at: new Date(2026, 11, 6, 12, 0, 0).toISOString(),
        }),
        transaction({
          id: 'old-groceries',
          type: 'expense',
          amount: 70,
          categoryId: 'cat-groceries',
          categoryName: 'Groceries',
          occurred_at: new Date(2026, 10, 6, 12, 0, 0).toISOString(),
        }),
        transaction({
          id: 'extra-groceries',
          type: 'expense',
          amount: 15,
          categoryId: 'cat-groceries',
          categoryName: 'Different name',
          occurred_at: new Date(2026, 11, 16, 12, 0, 0).toISOString(),
        }),
      ],
      budgets: [
        ...budgets,
        {
          id: 'b-old',
          categoryId: 'cat-groceries',
          categoryName: 'Groceries',
          categoryIcon: 'cart-outline',
          amount: 50,
          month: '2026-11',
        },
      ],
      monthDate,
      currency: 'MYR',
      now: monthDate,
    });

    expect(summary.budgets).toEqual([
      {
        id: 'b1',
        name: 'Groceries',
        spent: 265,
        limit: 400,
        icon: 'cart-outline',
      },
    ]);
  });

  it('labels recent transactions from the current time when now is omitted', () => {
    jest.useFakeTimers();
    jest.setSystemTime(monthDate);
    try {
      const summary = calculateDashboardSummary({
        transactions,
        budgets,
        monthDate,
        currency: 'MYR',
      });
      const newest = summary.recentTransactions[0];

      expect(newest.dateLabel).toBe(formatRelativeDate(newest.occurredAt, monthDate));
    } finally {
      jest.useRealTimers();
    }
  });
});
