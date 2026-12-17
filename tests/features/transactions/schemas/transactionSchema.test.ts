import {
  toCreateTransactionInput,
  transactionFormSchema,
} from '@/features/transactions/schemas/transactionSchema';

const valid = {
  title: 'Grocery Mart',
  amount: '86.40',
  type: 'expense' as const,
  category_id: 'cat-groceries',
  transaction_date: '2026-12-15',
  payment_method: 'card' as const,
  description: 'Weekly shop',
};

function failureMessages(values: unknown): string[] {
  const result = transactionFormSchema.safeParse(values);
  if (result.success) {
    throw new Error('expected the form to fail');
  }
  return result.error.issues.map((issue) => issue.message);
}

describe('transactionFormSchema', () => {
  it('accepts a valid expense and trims the text fields', () => {
    expect(
      transactionFormSchema.parse({
        ...valid,
        title: '  Grocery Mart  ',
        amount: '  86.40  ',
        transaction_date: ' 2026-12-15 ',
        description: '  Weekly shop  ',
      }),
    ).toEqual(valid);
  });

  it.each(['income', 'expense'] as const)('accepts a %s transaction', (type) => {
    expect(transactionFormSchema.safeParse({ ...valid, type }).success).toBe(true);
  });

  it.each(['cash', 'card', 'bank_transfer', 'ewallet', 'other'] as const)(
    'accepts the %s payment method',
    (payment_method) => {
      expect(transactionFormSchema.safeParse({ ...valid, payment_method }).success).toBe(true);
    },
  );

  it('accepts a numeric date shape, including dates that are not real calendar days', () => {
    expect(
      transactionFormSchema.parse({ ...valid, transaction_date: '2026-13-40' }).transaction_date,
    ).toBe('2026-13-40');
  });

  it('accepts an omitted, empty, or blank description and a category that is only a space', () => {
    const { description: _description, ...withoutDescription } = valid;

    expect(transactionFormSchema.parse(withoutDescription).description).toBeUndefined();
    expect(transactionFormSchema.parse({ ...valid, description: '' }).description).toBe('');
    expect(transactionFormSchema.parse({ ...valid, description: '   ' }).description).toBe('');
    expect(transactionFormSchema.parse({ ...valid, category_id: ' ' }).category_id).toBe(' ');
  });

  it('accepts the title and description limits and positive amount forms', () => {
    const title = 'a'.repeat(80);
    const description = 'b'.repeat(500);

    expect(
      transactionFormSchema.parse({
        ...valid,
        title,
        description,
        amount: '0.5',
      }),
    ).toEqual(expect.objectContaining({ title, description, amount: '0.5' }));
    expect(transactionFormSchema.safeParse({ ...valid, amount: '1e2' }).success).toBe(true);
    expect(transactionFormSchema.safeParse({ ...valid, amount: 'Infinity' }).success).toBe(true);
  });

  it('rejects an empty or oversized title', () => {
    expect(failureMessages({ ...valid, title: '' })).toEqual(['Enter a title']);
    expect(failureMessages({ ...valid, title: '   ' })).toEqual(['Enter a title']);
    expect(failureMessages({ ...valid, title: 'a'.repeat(81) })).toEqual(['Title is too long']);
  });

  it('rejects an empty, invalid, zero, or negative amount', () => {
    expect(failureMessages({ ...valid, amount: '' })).toEqual([
      'Enter an amount',
      'Amount must be greater than 0',
    ]);
    expect(failureMessages({ ...valid, amount: '   ' })).toEqual([
      'Enter an amount',
      'Amount must be greater than 0',
    ]);
    expect(failureMessages({ ...valid, amount: 'abc' })).toEqual([
      'Enter a valid amount',
      'Amount must be greater than 0',
    ]);
    expect(failureMessages({ ...valid, amount: '.' })).toEqual([
      'Enter a valid amount',
      'Amount must be greater than 0',
    ]);
    expect(failureMessages({ ...valid, amount: '0' })).toEqual(['Amount must be greater than 0']);
    expect(failureMessages({ ...valid, amount: '0.00' })).toEqual([
      'Amount must be greater than 0',
    ]);
    expect(failureMessages({ ...valid, amount: '-5' })).toEqual(['Amount must be greater than 0']);
  });

  it('rejects an unknown type or payment method', () => {
    expect(failureMessages({ ...valid, type: 'transfer' })).toEqual([
      'Invalid option: expected one of "income"|"expense"',
    ]);
    expect(failureMessages({ ...valid, payment_method: 'cheque' })).toEqual([
      'Invalid option: expected one of "cash"|"card"|"bank_transfer"|"ewallet"|"other"',
    ]);
  });

  it('rejects a missing category, a badly shaped date, and an oversized or null description', () => {
    expect(failureMessages({ ...valid, category_id: '' })).toEqual(['Select a category']);
    expect(failureMessages({ ...valid, transaction_date: '15/12/2026' })).toEqual([
      'Use date format YYYY-MM-DD',
    ]);
    expect(failureMessages({ ...valid, transaction_date: '2026-12-5' })).toEqual([
      'Use date format YYYY-MM-DD',
    ]);
    expect(failureMessages({ ...valid, transaction_date: '2026-12-15T00:00:00' })).toEqual([
      'Use date format YYYY-MM-DD',
    ]);
    expect(failureMessages({ ...valid, description: 'c'.repeat(501) })).toEqual([
      'Description is too long',
    ]);
    expect(failureMessages({ ...valid, description: null })).toEqual(['Invalid input']);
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

  it('trims the title and keeps a description that is only zero', () => {
    const parsed = transactionFormSchema.parse({ ...valid, description: '0' });

    expect(
      toCreateTransactionInput({
        ...parsed,
        title: '  Rent  ',
        description: '  0  ',
      }),
    ).toEqual(
      expect.objectContaining({
        title: 'Rent',
        description: '0',
      }),
    );
  });

  it.each(['', '   ', undefined] as const)(
    'stores a blank description as null (%s)',
    (description) => {
      const parsed = transactionFormSchema.parse({ ...valid, description: description ?? '' });
      const values = description === undefined ? { ...parsed, description: undefined } : parsed;

      expect(toCreateTransactionInput(values).description).toBeNull();
    },
  );

  it('converts a padded amount to a number', () => {
    const parsed = transactionFormSchema.parse({ ...valid, amount: '  10.50 ' });

    expect(toCreateTransactionInput(parsed).amount).toBe(10.5);
  });
});
