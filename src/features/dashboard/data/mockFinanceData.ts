import type { FinanceBudgetRecord, FinanceTransactionRecord } from '@/features/dashboard/types';
import { localNoonIso, toMonthKey } from '@/utils/date';

/**
 * Realistic MYR fixtures anchored to "today" so monthly totals stay current.
 * Shaped like Supabase rows (+ joined category fields for the mock layer).
 */
export function createMockFinanceData(now: Date = new Date()): {
  transactions: FinanceTransactionRecord[];
  budgets: FinanceBudgetRecord[];
} {
  const monthKey = toMonthKey(now);

  const transactions: FinanceTransactionRecord[] = [
    {
      id: 'tx-payroll',
      type: 'income',
      amount: 5200,
      note: 'Payroll Deposit',
      categoryName: 'Salary',
      categoryIcon: 'briefcase-outline',
      occurred_at: localNoonIso(-1, now),
    },
    {
      id: 'tx-freelance',
      type: 'income',
      amount: 850,
      note: 'Freelance Invoice',
      categoryName: 'Side income',
      categoryIcon: 'cash-plus',
      occurred_at: localNoonIso(-5, now),
    },
    {
      id: 'tx-transfer-in',
      type: 'income',
      amount: 200,
      note: 'Family transfer',
      categoryName: 'Transfers',
      categoryIcon: 'bank-transfer-in',
      occurred_at: localNoonIso(-12, now),
    },
    {
      id: 'tx-grocery-1',
      type: 'expense',
      amount: 86.4,
      note: 'Grocery Mart',
      categoryName: 'Groceries',
      categoryIcon: 'cart-outline',
      occurred_at: localNoonIso(0, now),
    },
    {
      id: 'tx-coffee',
      type: 'expense',
      amount: 14.2,
      note: 'Coffee House',
      categoryName: 'Food',
      categoryIcon: 'coffee-outline',
      occurred_at: localNoonIso(0, now),
    },
    {
      id: 'tx-transit',
      type: 'expense',
      amount: 12.5,
      note: 'City Transit',
      categoryName: 'Transport',
      categoryIcon: 'bus',
      occurred_at: localNoonIso(-1, now),
    },
    {
      id: 'tx-fuel',
      type: 'expense',
      amount: 95,
      note: 'Petrol station',
      categoryName: 'Transport',
      categoryIcon: 'gas-station-outline',
      occurred_at: localNoonIso(-3, now),
    },
    {
      id: 'tx-electric',
      type: 'expense',
      amount: 98.75,
      note: 'Electric Bill',
      categoryName: 'Utilities',
      categoryIcon: 'flash-outline',
      occurred_at: localNoonIso(-4, now),
    },
    {
      id: 'tx-rent',
      type: 'expense',
      amount: 1450,
      note: 'Monthly rent',
      categoryName: 'Housing',
      categoryIcon: 'home-city-outline',
      occurred_at: localNoonIso(-6, now),
    },
    {
      id: 'tx-shopping',
      type: 'expense',
      amount: 129.9,
      note: 'Weekend shopping',
      categoryName: 'Shopping',
      categoryIcon: 'shopping-outline',
      occurred_at: localNoonIso(-7, now),
    },
    {
      id: 'tx-streaming',
      type: 'expense',
      amount: 29.9,
      note: 'Streaming',
      categoryName: 'Entertainment',
      categoryIcon: 'play-circle-outline',
      occurred_at: localNoonIso(-8, now),
    },
    {
      id: 'tx-dining',
      type: 'expense',
      amount: 64.5,
      note: 'Dinner out',
      categoryName: 'Food',
      categoryIcon: 'food-outline',
      occurred_at: localNoonIso(-10, now),
    },
    {
      id: 'tx-grocery-2',
      type: 'expense',
      amount: 152.3,
      note: 'Weekly groceries',
      categoryName: 'Groceries',
      categoryIcon: 'cart-outline',
      occurred_at: localNoonIso(-11, now),
    },
    // Prior-month activity for trend comparison.
    {
      id: 'tx-prev-salary',
      type: 'income',
      amount: 5200,
      note: 'Payroll Deposit',
      categoryName: 'Salary',
      categoryIcon: 'briefcase-outline',
      occurred_at: localNoonIso(-32, now),
    },
    {
      id: 'tx-prev-rent',
      type: 'expense',
      amount: 1450,
      note: 'Monthly rent',
      categoryName: 'Housing',
      categoryIcon: 'home-city-outline',
      occurred_at: localNoonIso(-35, now),
    },
    {
      id: 'tx-prev-food',
      type: 'expense',
      amount: 610.25,
      note: 'Groceries & dining',
      categoryName: 'Food',
      categoryIcon: 'food-outline',
      occurred_at: localNoonIso(-38, now),
    },
  ];

  const budgets: FinanceBudgetRecord[] = [
    {
      id: 'bdg-groceries',
      categoryName: 'Groceries',
      categoryIcon: 'food',
      amount: 600,
      month: monthKey,
      spent: 0,
    },
    {
      id: 'bdg-transport',
      categoryName: 'Transport',
      categoryIcon: 'car',
      amount: 250,
      month: monthKey,
      spent: 0,
    },
    {
      id: 'bdg-housing',
      categoryName: 'Housing',
      categoryIcon: 'home-city-outline',
      amount: 1600,
      month: monthKey,
      spent: 0,
    },
    {
      id: 'bdg-shopping',
      categoryName: 'Shopping',
      categoryIcon: 'shopping-outline',
      amount: 300,
      month: monthKey,
      spent: 0,
    },
    {
      id: 'bdg-entertainment',
      categoryName: 'Entertainment',
      categoryIcon: 'gamepad-variant-outline',
      amount: 200,
      month: monthKey,
      spent: 0,
    },
  ];

  return { transactions, budgets };
}
