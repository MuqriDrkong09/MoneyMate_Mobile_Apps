import type { MoneyTransaction } from '@/features/transactions/types';
import { filterTransactions } from '@/features/transactions/utils/filterTransactions';

const items: MoneyTransaction[] = [
  {
    id: '1',
    user_id: 'u',
    title: 'Salary',
    amount: 1000,
    type: 'income',
    category_id: 'cat-salary',
    description: null,
    transaction_date: '2026-12-10',
    payment_method: 'bank_transfer',
    created_at: '2026-12-10T00:00:00.000Z',
    updated_at: '2026-12-10T00:00:00.000Z',
    category_name: 'Salary',
    category_icon: 'briefcase-outline',
  },
  {
    id: '2',
    user_id: 'u',
    title: 'Coffee',
    amount: 12,
    type: 'expense',
    category_id: 'cat-food',
    description: 'Latte',
    transaction_date: '2026-12-12',
    payment_method: 'card',
    created_at: '2026-12-12T00:00:00.000Z',
    updated_at: '2026-12-12T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'coffee-outline',
  },
];

describe('filterTransactions', () => {
  it('filters by type and search', () => {
    const result = filterTransactions(items, {
      search: 'cof',
      type: 'expense',
      categoryId: 'all',
      dateFrom: null,
      dateTo: null,
      sort: 'newest',
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('2');
  });

  it('filters by date range and sorts oldest first', () => {
    const result = filterTransactions(items, {
      search: '',
      type: 'all',
      categoryId: 'all',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      sort: 'oldest',
    });
    expect(result.map((tx) => tx.id)).toEqual(['1', '2']);
  });

  it('excludes other categories and dates outside the range', () => {
    const result = filterTransactions(items, {
      search: '',
      type: 'all',
      categoryId: 'cat-food',
      dateFrom: '2026-12-12',
      dateTo: '2026-12-12',
      sort: 'newest',
    });

    expect(result.map((tx) => tx.id)).toEqual(['2']);
  });

  it('does not match a search that misses title, category, and description', () => {
    const result = filterTransactions(items, {
      search: 'rent',
      type: 'all',
      categoryId: 'all',
      dateFrom: null,
      dateTo: null,
      sort: 'newest',
    });

    expect(result).toHaveLength(0);
  });
});
