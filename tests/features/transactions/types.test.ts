import {
  PAYMENT_METHODS,
  type CreateTransactionInput,
  type DemoTransaction,
  type MoneyTransaction,
  type MoneyTransactionType,
  type TransactionListFilters,
  type UpdateTransactionInput,
} from '@/features/transactions/types';
import type { PaymentMethod } from '@/types/database';

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'ewallet', label: 'E-wallet' },
  { value: 'other', label: 'Other' },
];

describe('PAYMENT_METHODS', () => {
  it('lists every payment method once, in the order shown on the forms', () => {
    const values = PAYMENT_METHODS.map((method) => method.value);
    const labels = PAYMENT_METHODS.map((method) => method.label);
    const methodsMatchPaymentMethod: Equal<
      (typeof PAYMENT_METHODS)[number]['value'],
      PaymentMethod
    > = true;

    expect(methodsMatchPaymentMethod).toBe(true);
    expect(PAYMENT_METHODS).toEqual(paymentMethods);
    expect(values).toEqual(['cash', 'card', 'bank_transfer', 'ewallet', 'other']);
    expect(new Set(values).size).toBe(values.length);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);
  });

  it('resolves a known method label and leaves an unknown method unlabeled', () => {
    const labelFor = (value: string) =>
      PAYMENT_METHODS.find((method) => method.value === value)?.label;

    expect(paymentMethods.map((method) => labelFor(method.value))).toEqual(
      paymentMethods.map((method) => method.label),
    );
    expect(labelFor('cheque')).toBeUndefined();
    expect(labelFor('')).toBeUndefined();
  });

  it('can be copied without changing the shared options', () => {
    const copy = PAYMENT_METHODS.map((method) => ({
      ...method,
      label: method.label.toUpperCase(),
    }));

    expect(copy).not.toBe(PAYMENT_METHODS);
    expect(copy[0]).toEqual({ value: 'cash', label: 'CASH' });
    expect(PAYMENT_METHODS).toEqual(paymentMethods);
  });
});

describe('transaction type contracts', () => {
  it('keeps an update payload identical to a create payload', () => {
    const created: CreateTransactionInput = {
      title: 'Coffee',
      amount: 12.5,
      type: 'expense',
      category_id: 'cat-food',
      description: null,
      transaction_date: '2026-12-18',
      payment_method: 'cash',
    };
    const updated: UpdateTransactionInput = created;
    const roundTrip: CreateTransactionInput = updated;
    const sameShape: Equal<UpdateTransactionInput, CreateTransactionInput> = true;
    const types: Equal<MoneyTransactionType, 'income' | 'expense'> = true;

    expect(sameShape).toBe(true);
    expect(types).toBe(true);
    expect(roundTrip).toBe(created);
    expect(updated).toEqual({
      title: 'Coffee',
      amount: 12.5,
      type: 'expense',
      category_id: 'cat-food',
      description: null,
      transaction_date: '2026-12-18',
      payment_method: 'cash',
    });
  });

  it('accepts an income payload when the description is omitted', () => {
    const created: CreateTransactionInput = {
      title: 'Salary',
      amount: 5000,
      type: 'income',
      category_id: 'cat-salary',
      transaction_date: '2026-12-01',
      payment_method: 'bank_transfer',
    };

    expect(created.description).toBeUndefined();
    expect(created.type).toBe('income');
  });

  it('builds a stored transaction and the list filters around it', () => {
    const transaction: MoneyTransaction = {
      id: 'tx-1',
      user_id: 'user-1',
      title: 'Coffee',
      amount: 12.5,
      type: 'expense',
      category_id: 'cat-food',
      description: 'Morning coffee',
      transaction_date: '2026-12-18',
      payment_method: 'ewallet',
      created_at: '2026-12-18T00:00:00.000Z',
      updated_at: '2026-12-18T00:00:00.000Z',
      category_name: 'Food',
      category_icon: 'cart-outline',
    };
    const filters: TransactionListFilters = {
      search: 'coffee',
      type: 'all',
      categoryId: transaction.category_id,
      dateFrom: '2026-12-01',
      dateTo: null,
      sort: 'oldest',
    };
    const filterType: Equal<TransactionListFilters['type'], 'all' | MoneyTransactionType> = true;
    const filterSort: Equal<TransactionListFilters['sort'], 'newest' | 'oldest'> = true;

    expect(filterType).toBe(true);
    expect(filterSort).toBe(true);
    expect(transaction.category_icon).toBe('cart-outline');
    expect(transaction.description).toBe('Morning coffee');
    expect(filters).toEqual({
      search: 'coffee',
      type: 'all',
      categoryId: 'cat-food',
      dateFrom: '2026-12-01',
      dateTo: null,
      sort: 'oldest',
    });
  });

  it('keeps the legacy demo shape, including a transaction with no icon', () => {
    const withIcon: DemoTransaction = {
      id: 'demo-1',
      title: 'Rent',
      category: 'Housing',
      amount: 1450,
      type: 'expense',
      dateLabel: '1 Dec',
      icon: 'home-outline',
    };
    const withoutIcon: DemoTransaction = {
      id: 'demo-2',
      title: 'Salary',
      category: 'Income',
      amount: 5000,
      type: 'income',
      dateLabel: '1 Dec',
    };

    expect(withIcon.icon).toBe('home-outline');
    expect(withoutIcon.icon).toBeUndefined();
    expect(withoutIcon.type).toBe('income');
  });
});
