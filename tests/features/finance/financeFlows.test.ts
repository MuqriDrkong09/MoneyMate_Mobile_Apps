jest.mock('@/features/finance/config', () => ({
  USE_LIVE_FINANCE_DATA: false,
  FINANCE_MOCK_LATENCY_MS: 0,
}));

import { createBudget, listBudgets } from '@/features/budgets/services/budgetService';
import { getDashboardSummary } from '@/features/dashboard/services/dashboardService';
import { __resetMockFinanceRepositoryForTests } from '@/features/finance/mockFinanceRepository';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '@/features/transactions/services/transactionService';

const input = {
  title: 'Test lunch',
  amount: 25,
  type: 'expense' as const,
  category_id: 'cat-food',
  transaction_date: '2026-12-15',
  payment_method: 'cash' as const,
  description: 'Nasi lemak',
};

describe('finance flows on the local data source', () => {
  beforeEach(() => {
    __resetMockFinanceRepositoryForTests();
  });

  it('creates, updates, and deletes a transaction and refreshes dashboard totals', async () => {
    const before = await getDashboardSummary({ userId: 'user-1', monthKey: '2026-12' });
    const created = await createTransaction('user-1', input);

    expect((await listTransactions('user-1')).some((tx) => tx.id === created.id)).toBe(true);

    const afterCreate = await getDashboardSummary({ userId: 'user-1', monthKey: '2026-12' });
    expect(afterCreate.monthlyExpenses).toBe(before.monthlyExpenses + 25);
    expect(afterCreate.totalBalance).toBe(before.totalBalance - 25);

    const updated = await updateTransaction('user-1', created.id, {
      ...input,
      title: 'Updated lunch',
      amount: 40,
    });
    expect(updated.title).toBe('Updated lunch');

    const afterUpdate = await getDashboardSummary({ userId: 'user-1', monthKey: '2026-12' });
    expect(afterUpdate.monthlyExpenses).toBe(before.monthlyExpenses + 40);

    await deleteTransaction('user-1', created.id);
    expect((await listTransactions('user-1')).some((tx) => tx.id === created.id)).toBe(false);

    const afterDelete = await getDashboardSummary({ userId: 'user-1', monthKey: '2026-12' });
    expect(afterDelete.monthlyExpenses).toBe(before.monthlyExpenses);
  });

  it('creates a budget that appears in the monthly list', async () => {
    const created = await createBudget('user-1', {
      category_id: 'cat-food',
      budget_amount: 180,
      month: '2026-12',
    });

    const budgets = await listBudgets('user-1', '2026-12');
    expect(budgets.some((budget) => budget.id === created.id && budget.budget_amount === 180)).toBe(
      true,
    );
  });
});
