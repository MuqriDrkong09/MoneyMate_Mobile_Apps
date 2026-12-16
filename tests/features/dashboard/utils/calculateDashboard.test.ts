import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import type { FinanceBudgetRecord, FinanceTransactionRecord } from '@/features/dashboard/types';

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
});
