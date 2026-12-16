import {
  dateOnlyToIso,
  isoToDateOnly,
  mapBudget,
  mapTransaction,
  monthKeyToDate,
} from '@/services/supabase/mappers';
import type { BudgetRow, TransactionRow } from '@/services/supabase/mappers';

describe('supabase finance mappers', () => {
  it('maps a transaction row onto the app model', () => {
    const row: TransactionRow = {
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
      updated_at: '2026-12-15T12:00:00.000Z',
      categories: { name: 'Groceries', icon: 'cart-outline' },
    };

    const mapped = mapTransaction(row);
    expect(mapped.title).toBe('Grocery Mart');
    expect(mapped.amount).toBe(86.4);
    expect(mapped.category_name).toBe('Groceries');
    expect(mapped.transaction_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('maps a budget month date to YYYY-MM', () => {
    const row: BudgetRow = {
      id: 'bdg-1',
      user_id: 'user-1',
      category_id: 'cat-1',
      amount: 600,
      month: '2026-12-01',
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      categories: { name: 'Groceries', icon: 'cart-outline' },
    };

    expect(monthKeyToDate('2026-12')).toBe('2026-12-01');
    expect(mapBudget(row).month).toBe('2026-12');
    expect(mapBudget(row).budget_amount).toBe(600);
  });

  it('round-trips a date-only value through UTC noon', () => {
    const iso = dateOnlyToIso('2026-12-15');
    expect(isoToDateOnly(iso)).toBe('2026-12-15');
  });
});
