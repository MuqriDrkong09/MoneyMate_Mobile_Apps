import {
  computeBudgetProgress,
  getBudgetStatus,
  sumCategoryExpensesForMonth,
} from '@/features/budgets/utils/budgetProgress';
import type { MoneyBudget } from '@/features/budgets/types';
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
});
