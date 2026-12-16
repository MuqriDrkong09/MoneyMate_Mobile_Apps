import type { MoneyBudget } from '@/features/budgets/types';
import type { FinanceCategory } from '@/features/categories/types';
import type { MoneyTransaction, MoneyTransactionType } from '@/features/transactions/types';
import type { MaterialIconName } from '@/theme';
import type { Budget, Category, PaymentMethod, Profile, Transaction } from '@/types/database';
import { toDateOnlyString } from '@/utils/date';

const FALLBACK_ICON: MaterialIconName = 'dots-horizontal';

export function asIcon(icon: string | null | undefined): MaterialIconName {
  return (icon ?? FALLBACK_ICON) as MaterialIconName;
}

export function monthKeyToDate(monthKey: string): string {
  return `${monthKey}-01`;
}

export function dateToMonthKey(month: string): string {
  return month.slice(0, 7);
}

export function yearFromMonthKey(monthKey: string): number {
  return Number(monthKey.slice(0, 4));
}

export function dateOnlyToIso(dateOnly: string): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0)).toISOString();
}

export function isoToDateOnly(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso;
  }
  return toDateOnlyString(new Date(iso));
}

export interface CategoryJoin {
  name: string;
  icon: string | null;
}

export interface TransactionRow extends Transaction {
  categories: CategoryJoin | CategoryJoin[] | null;
}

function firstJoin(value: CategoryJoin | CategoryJoin[] | null): CategoryJoin | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function mapCategory(row: Category): FinanceCategory {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    type: row.type,
    icon: asIcon(row.icon),
    color: row.color,
    is_system: row.is_system,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function mapTransaction(row: TransactionRow): MoneyTransaction {
  const category = firstJoin(row.categories);
  const type: MoneyTransactionType = row.type === 'income' ? 'income' : 'expense';

  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title?.trim() || row.note?.trim() || 'Transaction',
    amount: Number(row.amount),
    type,
    category_id: row.category_id ?? '',
    description: row.description,
    transaction_date: isoToDateOnly(row.occurred_at),
    payment_method: (row.payment_method ?? 'other') as PaymentMethod,
    created_at: row.created_at,
    updated_at: row.updated_at,
    category_name: category?.name ?? 'Uncategorized',
    category_icon: asIcon(category?.icon),
  };
}

export interface BudgetRow extends Budget {
  categories: CategoryJoin | CategoryJoin[] | null;
}

export function mapBudget(row: BudgetRow): MoneyBudget {
  const category = firstJoin(row.categories);
  const month = dateToMonthKey(row.month);

  return {
    id: row.id,
    user_id: row.user_id,
    category_id: row.category_id,
    budget_amount: Number(row.amount),
    month,
    year: yearFromMonthKey(month),
    created_at: row.created_at,
    updated_at: row.updated_at,
    category_name: category?.name ?? 'Category',
    category_icon: asIcon(category?.icon),
  };
}

export type ProfileRow = Profile;
