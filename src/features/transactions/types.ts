import type { MaterialIconName } from '@/theme';
import type { PaymentMethod } from '@/types/database';

export type MoneyTransactionType = 'income' | 'expense';

export interface MoneyTransaction {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  type: MoneyTransactionType;
  category_id: string;
  description: string | null;
  /** ISO date `YYYY-MM-DD` (maps to DB `occurred_at`). */
  transaction_date: string;
  payment_method: PaymentMethod;
  created_at: string;
  updated_at: string;
  category_name: string;
  category_icon: MaterialIconName;
}

export interface TransactionListFilters {
  search: string;
  type: 'all' | MoneyTransactionType;
  categoryId: string | 'all';
  dateFrom: string | null;
  dateTo: string | null;
  sort: 'newest' | 'oldest';
}

export interface CreateTransactionInput {
  title: string;
  amount: number;
  type: MoneyTransactionType;
  category_id: string;
  description?: string | null;
  transaction_date: string;
  payment_method: PaymentMethod;
}

export type UpdateTransactionInput = CreateTransactionInput;

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'ewallet', label: 'E-wallet' },
  { value: 'other', label: 'Other' },
];

/** @deprecated Prefer MoneyTransaction from the transactions service. */
export interface DemoTransaction {
  id: string;
  title: string;
  category: string;
  amount: number;
  type: MoneyTransactionType;
  dateLabel: string;
  icon?: MaterialIconName;
}
