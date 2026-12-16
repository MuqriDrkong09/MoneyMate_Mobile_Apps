import {
  transactionFormSchema,
  toCreateTransactionInput,
} from '@/features/transactions/schemas/transactionSchema';

describe('transactionFormSchema', () => {
  const valid = {
    title: 'Grocery Mart',
    amount: '86.40',
    type: 'expense' as const,
    category_id: 'cat-groceries',
    transaction_date: '2026-12-15',
    payment_method: 'card' as const,
    description: 'Weekly shop',
  };

  it('accepts a valid transaction', () => {
    expect(transactionFormSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects zero or negative amounts', () => {
    expect(transactionFormSchema.safeParse({ ...valid, amount: '0' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...valid, amount: '-5' }).success).toBe(false);
  });

  it('rejects an empty title and a missing category', () => {
    expect(transactionFormSchema.safeParse({ ...valid, title: '   ' }).success).toBe(false);
    expect(transactionFormSchema.safeParse({ ...valid, category_id: '' }).success).toBe(false);
  });

  it('rejects invalid dates', () => {
    expect(
      transactionFormSchema.safeParse({ ...valid, transaction_date: '15/12/2026' }).success,
    ).toBe(false);
  });

  it('maps form values to create input', () => {
    const parsed = transactionFormSchema.parse(valid);
    expect(toCreateTransactionInput(parsed)).toEqual({
      title: 'Grocery Mart',
      amount: 86.4,
      type: 'expense',
      category_id: 'cat-groceries',
      description: 'Weekly shop',
      transaction_date: '2026-12-15',
      payment_method: 'card',
    });
  });
});
