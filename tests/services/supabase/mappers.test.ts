import {
  asIcon,
  dateOnlyToIso,
  dateToMonthKey,
  isoToDateOnly,
  mapBudget,
  mapCategory,
  mapTransaction,
  monthKeyToDate,
  yearFromMonthKey,
} from '@/services/supabase/mappers';
import type { BudgetRow, TransactionRow } from '@/services/supabase/mappers';
import type { Category } from '@/types/database';

function transactionRow(overrides: Partial<TransactionRow> = {}): TransactionRow {
  return {
    id: 'tx-1',
    user_id: 'user-1',
    account_id: 'acc-1',
    category_id: 'cat-1',
    type: 'expense',
    amount: '86.40' as unknown as number,
    title: 'Grocery Mart',
    description: null,
    note: 'Grocery Mart',
    payment_method: 'ewallet',
    occurred_at: '2026-12-15T12:00:00.000Z',
    created_at: '2026-12-15T12:00:00.000Z',
    updated_at: '2026-12-16T12:00:00.000Z',
    categories: { name: 'Groceries', icon: 'cart-outline' },
    ...overrides,
  };
}

function budgetRow(overrides: Partial<BudgetRow> = {}): BudgetRow {
  return {
    id: 'bdg-1',
    user_id: 'user-1',
    category_id: 'cat-1',
    amount: 600,
    month: '2026-12-01',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-02T00:00:00.000Z',
    categories: { name: 'Groceries', icon: 'cart-outline' },
    ...overrides,
  };
}

function categoryRow(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    user_id: 'user-1',
    name: 'Groceries',
    type: 'expense',
    icon: 'cart-outline',
    color: '#00AA00',
    is_system: false,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('asIcon', () => {
  it('returns the icon name it was given', () => {
    expect(asIcon('cart-outline')).toBe('cart-outline');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('falls back to the default icon for %s', (_label, value) => {
    expect(asIcon(value)).toBe('dots-horizontal');
  });

  it('keeps an empty string rather than replacing it', () => {
    expect(asIcon('')).toBe('');
  });
});

describe('month helpers', () => {
  it('turns a month key into the first day of that month', () => {
    expect(monthKeyToDate('2026-12')).toBe('2026-12-01');
    expect(monthKeyToDate('2027-01')).toBe('2027-01-01');
  });

  it('turns a month date into a month key', () => {
    expect(dateToMonthKey('2026-12-01')).toBe('2026-12');
    expect(dateToMonthKey('2026-02-28')).toBe('2026-02');
  });

  it('accepts a full timestamp when making a month key', () => {
    expect(dateToMonthKey('2026-12-01T00:00:00+00:00')).toBe('2026-12');
  });

  it('round-trips a month key through a date', () => {
    expect(dateToMonthKey(monthKeyToDate('2026-07'))).toBe('2026-07');
  });

  it('reads the year from a month key', () => {
    expect(yearFromMonthKey('2026-12')).toBe(2026);
    expect(yearFromMonthKey('1999-01')).toBe(1999);
  });
});

describe('date-only helpers', () => {
  it('converts a date-only value to an ISO string at UTC noon', () => {
    expect(dateOnlyToIso('2026-12-15')).toBe('2026-12-15T12:00:00.000Z');
  });

  it('handles month ends, leap days and year boundaries', () => {
    expect(dateOnlyToIso('2028-02-29')).toBe('2028-02-29T12:00:00.000Z');
    expect(dateOnlyToIso('2026-12-31')).toBe('2026-12-31T12:00:00.000Z');
    expect(dateOnlyToIso('2027-01-01')).toBe('2027-01-01T12:00:00.000Z');
  });

  it('returns a date-only value unchanged', () => {
    expect(isoToDateOnly('2026-12-15')).toBe('2026-12-15');
  });

  it('turns an ISO timestamp into a date-only value', () => {
    expect(isoToDateOnly('2026-12-15T12:00:00.000Z')).toBe('2026-12-15');
  });

  it('turns a timestamp without a zone into a date-only value', () => {
    expect(isoToDateOnly('2026-12-15T12:00:00')).toBe('2026-12-15');
  });

  it('round-trips a date-only value through UTC noon', () => {
    const iso = dateOnlyToIso('2026-12-15');
    expect(isoToDateOnly(iso)).toBe('2026-12-15');
  });

  it('round-trips leap days and year ends', () => {
    for (const day of ['2028-02-29', '2026-12-31', '2027-01-01']) {
      expect(isoToDateOnly(dateOnlyToIso(day))).toBe(day);
    }
  });
});

describe('mapCategory', () => {
  it('maps every field onto the app model', () => {
    expect(mapCategory(categoryRow())).toEqual({
      id: 'cat-1',
      user_id: 'user-1',
      name: 'Groceries',
      type: 'expense',
      icon: 'cart-outline',
      color: '#00AA00',
      is_system: false,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-02T00:00:00.000Z',
    });
  });

  it('uses the fallback icon when the category has none', () => {
    expect(mapCategory(categoryRow({ icon: null })).icon).toBe('dots-horizontal');
  });

  it('keeps a missing color and the income type', () => {
    const mapped = mapCategory(categoryRow({ color: null, type: 'income', is_system: true }));

    expect(mapped.color).toBeNull();
    expect(mapped.type).toBe('income');
    expect(mapped.is_system).toBe(true);
  });
});

describe('mapTransaction', () => {
  it('maps a transaction row onto the app model', () => {
    const mapped = mapTransaction(transactionRow());

    expect(mapped.title).toBe('Grocery Mart');
    expect(mapped.amount).toBe(86.4);
    expect(mapped.category_name).toBe('Groceries');
    expect(mapped.transaction_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('maps every field', () => {
    expect(mapTransaction(transactionRow({ description: 'Weekly shop' }))).toEqual({
      id: 'tx-1',
      user_id: 'user-1',
      title: 'Grocery Mart',
      amount: 86.4,
      type: 'expense',
      category_id: 'cat-1',
      description: 'Weekly shop',
      transaction_date: '2026-12-15',
      payment_method: 'ewallet',
      created_at: '2026-12-15T12:00:00.000Z',
      updated_at: '2026-12-16T12:00:00.000Z',
      category_name: 'Groceries',
      category_icon: 'cart-outline',
    });
  });

  describe('title', () => {
    it('prefers the title and trims it', () => {
      expect(mapTransaction(transactionRow({ title: '  Rent  ', note: 'note' })).title).toBe(
        'Rent',
      );
    });

    it.each([
      ['null', null],
      ['empty', ''],
      ['blank', '   '],
    ])('falls back to the note when the title is %s', (_label, title) => {
      expect(mapTransaction(transactionRow({ title, note: '  Lunch  ' })).title).toBe('Lunch');
    });

    it.each([
      ['both missing', null, null],
      ['both blank', '  ', '  '],
      ['empty strings', '', ''],
    ])('uses a default title when %s', (_label, title, note) => {
      expect(mapTransaction(transactionRow({ title, note })).title).toBe('Transaction');
    });
  });

  describe('amount', () => {
    it('converts a numeric string from the database to a number', () => {
      expect(
        mapTransaction(transactionRow({ amount: '1200.50' as unknown as number })).amount,
      ).toBe(1200.5);
    });

    it('keeps a number as is', () => {
      expect(mapTransaction(transactionRow({ amount: 15 })).amount).toBe(15);
    });
  });

  describe('type', () => {
    it('keeps income', () => {
      expect(mapTransaction(transactionRow({ type: 'income' })).type).toBe('income');
    });

    it('keeps expense', () => {
      expect(mapTransaction(transactionRow({ type: 'expense' })).type).toBe('expense');
    });

    it('treats any other value as an expense', () => {
      expect(mapTransaction(transactionRow({ type: 'transfer' as never })).type).toBe('expense');
    });
  });

  describe('optional fields', () => {
    it('uses an empty category id when there is none', () => {
      expect(mapTransaction(transactionRow({ category_id: null })).category_id).toBe('');
    });

    it('defaults the payment method to other', () => {
      expect(mapTransaction(transactionRow({ payment_method: null })).payment_method).toBe('other');
    });

    it('keeps the description', () => {
      expect(mapTransaction(transactionRow({ description: null })).description).toBeNull();
    });
  });

  describe('transaction date', () => {
    it('keeps a date-only value unchanged', () => {
      expect(mapTransaction(transactionRow({ occurred_at: '2026-12-15' })).transaction_date).toBe(
        '2026-12-15',
      );
    });

    it('reduces a timestamp to its date', () => {
      expect(
        mapTransaction(transactionRow({ occurred_at: '2026-12-15T12:00:00.000Z' }))
          .transaction_date,
      ).toBe('2026-12-15');
    });
  });

  describe('category join', () => {
    it('uses "Uncategorized" when there is no category', () => {
      const mapped = mapTransaction(transactionRow({ categories: null }));

      expect(mapped.category_name).toBe('Uncategorized');
      expect(mapped.category_icon).toBe('dots-horizontal');
    });

    it('uses the first category from an array join', () => {
      const mapped = mapTransaction(
        transactionRow({
          categories: [
            { name: 'Travel', icon: 'airplane' },
            { name: 'Other', icon: 'dots-horizontal' },
          ],
        }),
      );

      expect(mapped.category_name).toBe('Travel');
      expect(mapped.category_icon).toBe('airplane');
    });

    it('uses "Uncategorized" for an empty array join', () => {
      expect(mapTransaction(transactionRow({ categories: [] })).category_name).toBe(
        'Uncategorized',
      );
    });

    it('uses the fallback icon when the category icon is null', () => {
      const mapped = mapTransaction(transactionRow({ categories: { name: 'Misc', icon: null } }));

      expect(mapped.category_name).toBe('Misc');
      expect(mapped.category_icon).toBe('dots-horizontal');
    });
  });
});

describe('mapBudget', () => {
  it('maps a budget month date to YYYY-MM', () => {
    const row = budgetRow();

    expect(monthKeyToDate('2026-12')).toBe('2026-12-01');
    expect(mapBudget(row).month).toBe('2026-12');
    expect(mapBudget(row).budget_amount).toBe(600);
  });

  it('maps every field and derives the year', () => {
    expect(mapBudget(budgetRow())).toEqual({
      id: 'bdg-1',
      user_id: 'user-1',
      category_id: 'cat-1',
      budget_amount: 600,
      month: '2026-12',
      year: 2026,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-02T00:00:00.000Z',
      category_name: 'Groceries',
      category_icon: 'cart-outline',
    });
  });

  it('converts a numeric string amount to a number', () => {
    expect(mapBudget(budgetRow({ amount: '750.25' as unknown as number })).budget_amount).toBe(
      750.25,
    );
  });

  it('takes the year from the budget month', () => {
    expect(mapBudget(budgetRow({ month: '2027-01-01' })).year).toBe(2027);
  });

  describe('category join', () => {
    it('uses "Category" when there is no category', () => {
      const mapped = mapBudget(budgetRow({ categories: null }));

      expect(mapped.category_name).toBe('Category');
      expect(mapped.category_icon).toBe('dots-horizontal');
    });

    it('uses the first category from an array join', () => {
      const mapped = mapBudget(budgetRow({ categories: [{ name: 'Travel', icon: 'airplane' }] }));

      expect(mapped.category_name).toBe('Travel');
      expect(mapped.category_icon).toBe('airplane');
    });

    it('uses "Category" for an empty array join', () => {
      expect(mapBudget(budgetRow({ categories: [] })).category_name).toBe('Category');
    });

    it('uses the fallback icon when the category icon is null', () => {
      const mapped = mapBudget(budgetRow({ categories: { name: 'Misc', icon: null } }));

      expect(mapped.category_name).toBe('Misc');
      expect(mapped.category_icon).toBe('dots-horizontal');
    });
  });
});

describe('profile rows', () => {
  it('uses the same shape as the Profile database type', () => {
    // ProfileRow is a type alias only; this keeps the export covered by the type checker.
    const row: import('@/services/supabase/mappers').ProfileRow = {
      id: 'user-1',
      full_name: null,
      currency: 'MYR',
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    };

    expect(row.currency).toBe('MYR');
  });
});
