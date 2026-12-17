import { budgetThresholds } from '@/features/budgets/config/budgetThresholds';
import type { MoneyBudget } from '@/features/budgets/types';
import {
  buildBudgetHistory,
  computeBudgetProgress,
  computeBudgetProgressList,
  deriveBudgetMetrics,
  formatUtilizationPercent,
  getBudgetProgressFill,
  getBudgetStatus,
  sumCategoryExpensesForMonth,
} from '@/features/budgets/utils/budgetProgress';
import type { MoneyTransaction } from '@/features/transactions/types';

const budget: MoneyBudget = {
  id: 'b1',
  user_id: 'u',
  category_id: 'cat-food',
  budget_amount: 100,
  month: '2026-12',
  year: 2026,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  category_name: 'Food',
  category_icon: 'food-outline',
};

const transactions: MoneyTransaction[] = [
  {
    id: '1',
    user_id: 'u',
    title: 'Lunch',
    amount: 40,
    type: 'expense',
    category_id: 'cat-food',
    description: null,
    transaction_date: '2026-12-05',
    payment_method: 'cash',
    created_at: '2026-12-05T00:00:00.000Z',
    updated_at: '2026-12-05T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'food-outline',
  },
  {
    id: '2',
    user_id: 'u',
    title: 'Salary',
    amount: 1000,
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
];

function transaction(
  overrides: Partial<MoneyTransaction> &
    Pick<MoneyTransaction, 'id' | 'amount' | 'type' | 'category_id' | 'transaction_date'>,
): MoneyTransaction {
  return {
    user_id: 'u',
    title: 'Item',
    description: null,
    payment_method: 'cash',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'food-outline',
    ...overrides,
  };
}

describe('budgetProgress', () => {
  it('classifies status by configurable thresholds', () => {
    expect(getBudgetStatus(50)).toBe('normal');
    expect(getBudgetStatus(70)).toBe('approaching');
    expect(getBudgetStatus(90)).toBe('critical');
    expect(getBudgetStatus(100)).toBe('critical');
    expect(getBudgetStatus(101)).toBe('over');
  });

  it('sums only matching category expenses for the month', () => {
    expect(sumCategoryExpensesForMonth(transactions, 'cat-food', '2026-12')).toBe(40);
  });

  it('computes remaining and utilization', () => {
    const progress = computeBudgetProgress(budget, transactions);
    expect(progress.spent).toBe(40);
    expect(progress.remaining).toBe(60);
    expect(progress.utilizationPercent).toBe(40);
    expect(progress.status).toBe('normal');
  });

  it('handles zero budget amount safely', () => {
    const zeroBudget = { ...budget, budget_amount: 0 };
    const progress = computeBudgetProgress(zeroBudget, transactions);
    expect(progress.status).toBe('over');
    expect(Number.isFinite(progress.utilizationPercent)).toBe(false);
    expect(progress.remaining).toBe(-40);
  });

  it('classifies the threshold boundaries and non-finite values', () => {
    expect(getBudgetStatus(69.9)).toBe('normal');
    expect(getBudgetStatus(89.9)).toBe('approaching');
    expect(getBudgetStatus(100, budgetThresholds)).toBe('critical');
    expect(getBudgetStatus(-10)).toBe('normal');
    expect(getBudgetStatus(Number.NaN)).toBe('normal');
    expect(getBudgetStatus(Number.POSITIVE_INFINITY)).toBe('over');
  });

  it('clamps the progress fill to an empty or full bar', () => {
    expect(getBudgetProgressFill(Number.NaN)).toBe(0);
    expect(getBudgetProgressFill(Number.POSITIVE_INFINITY)).toBe(0);
    expect(getBudgetProgressFill(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(getBudgetProgressFill(0)).toBe(0);
    expect(getBudgetProgressFill(-20)).toBe(0);
    expect(getBudgetProgressFill(40)).toBe(0.4);
    expect(getBudgetProgressFill(100)).toBe(1);
    expect(getBudgetProgressFill(250)).toBe(1);
  });

  it('ignores income, other categories, and other months', () => {
    const rows = [
      ...transactions,
      transaction({
        id: '3',
        amount: 15,
        type: 'expense',
        category_id: 'cat-food',
        transaction_date: '2026-12-20',
      }),
      transaction({
        id: '4',
        amount: 1000,
        type: 'income',
        category_id: 'cat-food',
        transaction_date: '2026-12-02',
      }),
      transaction({
        id: '5',
        amount: 30,
        type: 'expense',
        category_id: 'cat-transport',
        transaction_date: '2026-12-03',
      }),
      transaction({
        id: '6',
        amount: 25,
        type: 'expense',
        category_id: 'cat-food',
        transaction_date: '2026-11-30',
      }),
    ];

    expect(sumCategoryExpensesForMonth(rows, 'cat-food', '2026-12')).toBe(55);
    expect(sumCategoryExpensesForMonth([], 'cat-food', '2026-12')).toBe(0);
  });

  it('treats an unused or negative budget as normal until money is spent', () => {
    const untouched = computeBudgetProgress({ ...budget, budget_amount: 0 }, []);
    expect(untouched).toEqual(
      expect.objectContaining({
        spent: 0,
        utilizationPercent: 0,
        status: 'normal',
      }),
    );
    expect(Object.is(untouched.remaining, -0)).toBe(true);

    const negative = computeBudgetProgress(
      { ...budget, budget_amount: -5 },
      transactions,
      budgetThresholds,
    );
    expect(negative).toEqual(
      expect.objectContaining({
        spent: 40,
        remaining: -40,
        utilizationPercent: Number.POSITIVE_INFINITY,
        status: 'over',
      }),
    );
  });

  it('marks a positive budget over when spending passes the limit', () => {
    const over = computeBudgetProgress({ ...budget, budget_amount: 30 }, transactions);
    expect(over.spent).toBe(40);
    expect(over.remaining).toBe(-10);
    expect(over.utilizationPercent).toBeCloseTo((40 / 30) * 100);
    expect(over.status).toBe('over');
  });

  it('builds progress for every budget', () => {
    const transport = {
      ...budget,
      id: 'b2',
      category_id: 'cat-transport',
      category_name: 'Transport',
      budget_amount: 50,
    };
    const list = computeBudgetProgressList([budget, transport], transactions, budgetThresholds);

    expect(list.map((item) => item.budget.id)).toEqual(['b1', 'b2']);
    expect(list[0]?.spent).toBe(40);
    expect(list[1]?.spent).toBe(0);
    expect(list[1]?.remaining).toBe(50);
    expect(computeBudgetProgressList([], transactions)).toEqual([]);
  });

  it('builds category history from newest month to oldest', () => {
    const january = {
      ...budget,
      id: 'b-jan',
      month: '2026-01',
      year: 2026,
      budget_amount: 100,
    };
    const june = {
      ...budget,
      id: 'b-jun',
      month: '2026-06',
      year: 2026,
      budget_amount: 100,
    };
    const other = {
      ...budget,
      id: 'b-transport',
      category_id: 'cat-transport',
      month: '2026-12',
      budget_amount: 80,
    };
    const rows = [
      transaction({
        id: 'jan',
        amount: 20,
        type: 'expense',
        category_id: 'cat-food',
        transaction_date: '2026-01-10',
      }),
      transaction({
        id: 'jun',
        amount: 95,
        type: 'expense',
        category_id: 'cat-food',
        transaction_date: '2026-06-10',
      }),
      ...transactions,
    ];

    const history = buildBudgetHistory({
      budgets: [january, other, june, budget],
      transactions: rows,
      categoryId: 'cat-food',
    });

    expect(history.map((entry) => entry.month)).toEqual(['2026-12', '2026-06', '2026-01']);
    expect(history[0]).toEqual(
      expect.objectContaining({
        year: 2026,
        budget_amount: 100,
        spent: 40,
        remaining: 60,
        utilizationPercent: 40,
        status: 'normal',
      }),
    );
    expect(history[1]?.status).toBe('critical');
    expect(history[2]).toEqual(
      expect.objectContaining({ spent: 20, remaining: 80, status: 'normal' }),
    );

    expect(
      buildBudgetHistory({
        budgets: [january, june, budget],
        transactions: rows,
        categoryId: 'cat-food',
        thresholds: budgetThresholds,
      }).map((entry) => entry.status),
    ).toEqual(['normal', 'critical', 'normal']);
    expect(
      buildBudgetHistory({
        budgets: [other],
        transactions: rows,
        categoryId: 'cat-food',
      }),
    ).toEqual([]);
  });

  it('formats finite percentages and replaces non-finite values', () => {
    expect(formatUtilizationPercent(0)).toBe('0%');
    expect(formatUtilizationPercent(40.4)).toBe('40%');
    expect(formatUtilizationPercent(40.6)).toBe('41%');
    expect(formatUtilizationPercent(100)).toBe('100%');
    expect(formatUtilizationPercent(-12.4)).toBe('-12%');
    expect(formatUtilizationPercent(Number.NaN)).toBe('—');
    expect(formatUtilizationPercent(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatUtilizationPercent(Number.NEGATIVE_INFINITY)).toBe('—');
  });

  it('derives card metrics from a spent amount and a limit', () => {
    expect(deriveBudgetMetrics(0, 0)).toEqual({
      remaining: -0,
      utilizationPercent: 0,
      status: 'normal',
    });
    expect(deriveBudgetMetrics(25, 0)).toEqual({
      remaining: -25,
      utilizationPercent: Number.POSITIVE_INFINITY,
      status: 'over',
    });
    expect(deriveBudgetMetrics(15, -10, budgetThresholds)).toEqual({
      remaining: -15,
      utilizationPercent: Number.POSITIVE_INFINITY,
      status: 'over',
    });
    expect(deriveBudgetMetrics(40, 100)).toEqual({
      remaining: 60,
      utilizationPercent: 40,
      status: 'normal',
    });
    expect(deriveBudgetMetrics(130, 100).status).toBe('over');
    expect(deriveBudgetMetrics(130, 100).remaining).toBe(-30);
  });
});
