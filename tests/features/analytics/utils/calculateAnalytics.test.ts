import {
  calculateAnalyticsReport,
  resolveAnalyticsRange,
} from '@/features/analytics/utils/calculateAnalytics';
import type { MoneyBudget } from '@/features/budgets/types';
import type { MoneyTransaction } from '@/features/transactions/types';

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
  });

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
    expect(report.hasActivity).toBe(true);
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
    expect(report.categoryBreakdown).toHaveLength(0);
    expect(report.highestSpendingCategory).toBeNull();
  });
});
