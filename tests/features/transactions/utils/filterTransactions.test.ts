import type { MoneyTransaction, TransactionListFilters } from '@/features/transactions/types';
import { filterTransactions } from '@/features/transactions/utils/filterTransactions';

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: 'tx',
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
    ...overrides,
  };
}

const salary = transaction({
  id: '1',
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
});

const coffee = transaction({ id: '2' });

const items = [salary, coffee];

function filters(overrides: Partial<TransactionListFilters> = {}): TransactionListFilters {
  return {
    search: '',
    type: 'all',
    categoryId: 'all',
    dateFrom: null,
    dateTo: null,
    sort: 'newest',
    ...overrides,
  };
}

describe('filterTransactions', () => {
  it('filters by type and search', () => {
    const result = filterTransactions(items, filters({ search: 'cof', type: 'expense' }));

    expect(result.map((tx) => tx.id)).toEqual(['2']);
  });

  it('filters by date range and sorts oldest first', () => {
    const result = filterTransactions(
      items,
      filters({ dateFrom: '2026-12-01', dateTo: '2026-12-31', sort: 'oldest' }),
    );

    expect(result.map((tx) => tx.id)).toEqual(['1', '2']);
  });

  it('excludes other categories and dates outside the range', () => {
    const result = filterTransactions(
      items,
      filters({ categoryId: 'cat-food', dateFrom: '2026-12-12', dateTo: '2026-12-12' }),
    );

    expect(result.map((tx) => tx.id)).toEqual(['2']);
  });

  it('does not match a search that misses title, category, and description', () => {
    const result = filterTransactions(items, filters({ search: 'rent' }));

    expect(result).toHaveLength(0);
  });

  it('returns an empty list unchanged when there is nothing to filter', () => {
    expect(filterTransactions([], filters())).toEqual([]);
  });

  it('does not reorder the original list', () => {
    const original = [salary, coffee];

    filterTransactions(original, filters({ sort: 'oldest' }));

    expect(original.map((tx) => tx.id)).toEqual(['1', '2']);
  });

  it.each([
    { type: 'income' as const, ids: ['1'] },
    { type: 'expense' as const, ids: ['2'] },
    { type: 'all' as const, ids: ['2', '1'] },
  ])('keeps $type transactions', ({ type, ids }) => {
    expect(filterTransactions(items, filters({ type })).map((tx) => tx.id)).toEqual(ids);
  });

  it('drops a category that does not match', () => {
    expect(
      filterTransactions(items, filters({ categoryId: 'cat-salary' })).map((tx) => tx.id),
    ).toEqual(['1']);
  });

  it.each([
    { dateFrom: '2026-12-10', dateTo: null, ids: ['2', '1'] },
    { dateFrom: '2026-12-11', dateTo: null, ids: ['2'] },
    { dateFrom: '2026-12-13', dateTo: null, ids: [] },
    { dateFrom: null, dateTo: '2026-12-12', ids: ['2', '1'] },
    { dateFrom: null, dateTo: '2026-12-11', ids: ['1'] },
    { dateFrom: null, dateTo: '2026-12-09', ids: [] },
  ])('applies the open date bound $dateFrom to $dateTo', ({ dateFrom, dateTo, ids }) => {
    expect(filterTransactions(items, filters({ dateFrom, dateTo })).map((tx) => tx.id)).toEqual(
      ids,
    );
  });

  it('trims and ignores case when matching the title, category, or description', () => {
    expect(filterTransactions(items, filters({ search: '  SAL  ' })).map((tx) => tx.id)).toEqual([
      '1',
    ]);
    expect(filterTransactions(items, filters({ search: 'food' })).map((tx) => tx.id)).toEqual([
      '2',
    ]);
    expect(filterTransactions(items, filters({ search: 'LATTE' })).map((tx) => tx.id)).toEqual([
      '2',
    ]);
  });

  it('treats a blank search as no search and skips a missing description', () => {
    expect(filterTransactions(items, filters({ search: '   ' })).map((tx) => tx.id)).toEqual([
      '2',
      '1',
    ]);
    expect(filterTransactions(items, filters({ search: 'note' }))).toHaveLength(0);
  });

  it('sorts by date first and uses created time to break ties', () => {
    const earlier = transaction({
      id: 'early',
      transaction_date: '2026-12-12',
      created_at: '2026-12-12T01:00:00.000Z',
    });
    const later = transaction({
      id: 'later',
      transaction_date: '2026-12-12',
      created_at: '2026-12-12T09:00:00.000Z',
    });
    const olderDate = transaction({
      id: 'older',
      transaction_date: '2026-12-01',
      created_at: '2026-12-20T00:00:00.000Z',
    });
    const tied = [olderDate, earlier, later];

    expect(filterTransactions(tied, filters({ sort: 'newest' })).map((tx) => tx.id)).toEqual([
      'later',
      'early',
      'older',
    ]);
    expect(filterTransactions(tied, filters({ sort: 'oldest' })).map((tx) => tx.id)).toEqual([
      'older',
      'early',
      'later',
    ]);
  });

  it('keeps the input order when the date and created time are equal', () => {
    const first = transaction({ id: 'first' });
    const second = transaction({ id: 'second' });

    expect(filterTransactions([first, second], filters()).map((tx) => tx.id)).toEqual([
      'first',
      'second',
    ]);
    expect(
      filterTransactions([first, second], filters({ sort: 'oldest' })).map((tx) => tx.id),
    ).toEqual(['first', 'second']);
  });
});
