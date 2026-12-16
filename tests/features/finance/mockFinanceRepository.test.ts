import {
  __resetMockFinanceRepositoryForTests,
  createMockBudget,
  createMockTransaction,
  deleteMockTransaction,
  listMockBudgets,
  listMockCategories,
  listMockTransactions,
  updateMockTransaction,
} from '@/features/finance/mockFinanceRepository';

describe('mockFinanceRepository', () => {
  beforeEach(() => {
    __resetMockFinanceRepositoryForTests();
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
});
