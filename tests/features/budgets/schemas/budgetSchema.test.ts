import { budgetFormSchema, toCreateBudgetInput } from '@/features/budgets/schemas/budgetSchema';

describe('budgetFormSchema', () => {
  const valid = {
    category_id: 'cat-food',
    budget_amount: '500',
    month: '2026-12',
  };

  it('accepts a valid budget', () => {
    expect(budgetFormSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects zero or negative amounts', () => {
    expect(budgetFormSchema.safeParse({ ...valid, budget_amount: '0' }).success).toBe(false);
    expect(budgetFormSchema.safeParse({ ...valid, budget_amount: '-10' }).success).toBe(false);
  });

  it('rejects invalid month keys', () => {
    expect(budgetFormSchema.safeParse({ ...valid, month: '12-2026' }).success).toBe(false);
  });

  it('maps form values to create input', () => {
    expect(toCreateBudgetInput(budgetFormSchema.parse(valid))).toEqual({
      category_id: 'cat-food',
      budget_amount: 500,
      month: '2026-12',
    });
  });
});
