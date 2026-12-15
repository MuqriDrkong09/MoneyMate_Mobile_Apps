import type { FinanceCategory } from '@/features/categories/types';
import type { FinanceBudgetRecord } from '@/features/dashboard/types';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  UpdateTransactionInput,
} from '@/features/transactions/types';
import type { MaterialIconName } from '@/theme';
import { localNoonIso, toMonthKey } from '@/utils/date';
import { AppError } from '@/utils/errors';

const MOCK_USER_ID = 'mock-user';

let seeded = false;
let categories: FinanceCategory[] = [];
let transactions: MoneyTransaction[] = [];
let budgets: FinanceBudgetRecord[] = [];

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function toIsoFromDateOnly(dateOnly: string): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return date.toISOString();
}

function toDateOnly(isoOrDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    return isoOrDate;
  }
  const date = new Date(isoOrDate);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function seedCategories(nowIso: string): FinanceCategory[] {
  const defs: Array<{
    id: string;
    name: string;
    type: 'income' | 'expense';
    icon: MaterialIconName;
  }> = [
    { id: 'cat-salary', name: 'Salary', type: 'income', icon: 'briefcase-outline' },
    { id: 'cat-freelance', name: 'Freelance', type: 'income', icon: 'cash-plus' },
    { id: 'cat-food', name: 'Food', type: 'expense', icon: 'food-outline' },
    { id: 'cat-groceries', name: 'Groceries', type: 'expense', icon: 'cart-outline' },
    { id: 'cat-transport', name: 'Transport', type: 'expense', icon: 'bus' },
    { id: 'cat-housing', name: 'Housing', type: 'expense', icon: 'home-city-outline' },
    { id: 'cat-shopping', name: 'Shopping', type: 'expense', icon: 'shopping-outline' },
    { id: 'cat-utilities', name: 'Utilities', type: 'expense', icon: 'flash-outline' },
    {
      id: 'cat-entertainment',
      name: 'Entertainment',
      type: 'expense',
      icon: 'play-circle-outline',
    },
    { id: 'cat-other', name: 'Other', type: 'expense', icon: 'dots-horizontal' },
  ];

  return defs.map((def) => ({
    id: def.id,
    user_id: MOCK_USER_ID,
    name: def.name,
    type: def.type,
    icon: def.icon,
    color: null,
    is_system: true,
    created_at: nowIso,
  }));
}

function resolveCategory(categoryId: string): FinanceCategory {
  const category = categories.find((item) => item.id === categoryId);
  if (!category) {
    throw new AppError('Category not found.', 'CATEGORY_NOT_FOUND');
  }
  return category;
}

function seedTransactions(now: Date): MoneyTransaction[] {
  const nowIso = now.toISOString();
  const rows: Array<{
    id: string;
    title: string;
    amount: number;
    type: 'income' | 'expense';
    category_id: string;
    description: string | null;
    daysFromToday: number;
    payment_method: MoneyTransaction['payment_method'];
  }> = [
    {
      id: 'tx-payroll',
      title: 'Payroll Deposit',
      amount: 5200,
      type: 'income',
      category_id: 'cat-salary',
      description: 'Monthly salary',
      daysFromToday: -1,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-freelance',
      title: 'Freelance Invoice',
      amount: 850,
      type: 'income',
      category_id: 'cat-freelance',
      description: 'Design project',
      daysFromToday: -5,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-grocery-1',
      title: 'Grocery Mart',
      amount: 86.4,
      type: 'expense',
      category_id: 'cat-groceries',
      description: null,
      daysFromToday: 0,
      payment_method: 'ewallet',
    },
    {
      id: 'tx-coffee',
      title: 'Coffee House',
      amount: 14.2,
      type: 'expense',
      category_id: 'cat-food',
      description: 'Morning coffee',
      daysFromToday: 0,
      payment_method: 'card',
    },
    {
      id: 'tx-transit',
      title: 'City Transit',
      amount: 12.5,
      type: 'expense',
      category_id: 'cat-transport',
      description: null,
      daysFromToday: -1,
      payment_method: 'ewallet',
    },
    {
      id: 'tx-fuel',
      title: 'Petrol station',
      amount: 95,
      type: 'expense',
      category_id: 'cat-transport',
      description: null,
      daysFromToday: -3,
      payment_method: 'card',
    },
    {
      id: 'tx-electric',
      title: 'Electric Bill',
      amount: 98.75,
      type: 'expense',
      category_id: 'cat-utilities',
      description: 'November cycle',
      daysFromToday: -4,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-rent',
      title: 'Monthly rent',
      amount: 1450,
      type: 'expense',
      category_id: 'cat-housing',
      description: null,
      daysFromToday: -6,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-shopping',
      title: 'Weekend shopping',
      amount: 129.9,
      type: 'expense',
      category_id: 'cat-shopping',
      description: null,
      daysFromToday: -7,
      payment_method: 'card',
    },
    {
      id: 'tx-streaming',
      title: 'Streaming',
      amount: 29.9,
      type: 'expense',
      category_id: 'cat-entertainment',
      description: 'Subscription',
      daysFromToday: -8,
      payment_method: 'card',
    },
    {
      id: 'tx-dining',
      title: 'Dinner out',
      amount: 64.5,
      type: 'expense',
      category_id: 'cat-food',
      description: null,
      daysFromToday: -10,
      payment_method: 'cash',
    },
    {
      id: 'tx-grocery-2',
      title: 'Weekly groceries',
      amount: 152.3,
      type: 'expense',
      category_id: 'cat-groceries',
      description: null,
      daysFromToday: -11,
      payment_method: 'ewallet',
    },
    {
      id: 'tx-prev-salary',
      title: 'Payroll Deposit',
      amount: 5200,
      type: 'income',
      category_id: 'cat-salary',
      description: 'Previous month',
      daysFromToday: -32,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-prev-rent',
      title: 'Monthly rent',
      amount: 1450,
      type: 'expense',
      category_id: 'cat-housing',
      description: null,
      daysFromToday: -35,
      payment_method: 'bank_transfer',
    },
    {
      id: 'tx-prev-food',
      title: 'Groceries & dining',
      amount: 610.25,
      type: 'expense',
      category_id: 'cat-food',
      description: null,
      daysFromToday: -38,
      payment_method: 'card',
    },
  ];

  return rows.map((row) => {
    const category = resolveCategory(row.category_id);
    const occurred = localNoonIso(row.daysFromToday, now);
    return {
      id: row.id,
      user_id: MOCK_USER_ID,
      title: row.title,
      amount: row.amount,
      type: row.type,
      category_id: row.category_id,
      description: row.description,
      transaction_date: toDateOnly(occurred),
      payment_method: row.payment_method,
      created_at: nowIso,
      updated_at: nowIso,
      category_name: category.name,
      category_icon: category.icon,
    };
  });
}

function seedBudgets(now: Date): FinanceBudgetRecord[] {
  const monthKey = toMonthKey(now);
  const defs = [
    { id: 'bdg-groceries', categoryName: 'Groceries', amount: 600 },
    { id: 'bdg-transport', categoryName: 'Transport', amount: 250 },
    { id: 'bdg-housing', categoryName: 'Housing', amount: 1600 },
    { id: 'bdg-shopping', categoryName: 'Shopping', amount: 300 },
    { id: 'bdg-entertainment', categoryName: 'Entertainment', amount: 200 },
  ] as const;

  return defs.map((def) => {
    const category = categories.find((item) => item.name === def.categoryName);
    return {
      id: def.id,
      categoryName: def.categoryName,
      // Keep icons in sync with the categories seed (e.g. cart-outline, bus).
      categoryIcon: category?.icon ?? ('wallet-outline' as MaterialIconName),
      amount: def.amount,
      month: monthKey,
      spent: 0,
    };
  });
}

export function ensureMockFinanceSeeded(now: Date = new Date()) {
  if (seeded) {
    return;
  }
  categories = seedCategories(now.toISOString());
  transactions = seedTransactions(now);
  budgets = seedBudgets(now);
  seeded = true;
}

export function listMockCategories(type?: 'income' | 'expense'): FinanceCategory[] {
  ensureMockFinanceSeeded();
  if (!type) {
    return [...categories];
  }
  return categories.filter((category) => category.type === type);
}

export function listMockTransactions(): MoneyTransaction[] {
  ensureMockFinanceSeeded();
  return [...transactions];
}

export function getMockTransaction(id: string): MoneyTransaction | null {
  ensureMockFinanceSeeded();
  return transactions.find((tx) => tx.id === id) ?? null;
}

export function listMockBudgets(): FinanceBudgetRecord[] {
  ensureMockFinanceSeeded();
  return [...budgets];
}

export function createMockTransaction(input: CreateTransactionInput): MoneyTransaction {
  ensureMockFinanceSeeded();
  const category = resolveCategory(input.category_id);
  if (category.type !== input.type) {
    throw new AppError('Category does not match transaction type.', 'CATEGORY_TYPE_MISMATCH');
  }

  const nowIso = new Date().toISOString();
  const created: MoneyTransaction = {
    id: createId('tx'),
    user_id: MOCK_USER_ID,
    title: input.title.trim(),
    amount: input.amount,
    type: input.type,
    category_id: input.category_id,
    description: input.description?.trim() ? input.description.trim() : null,
    transaction_date: input.transaction_date,
    payment_method: input.payment_method,
    created_at: nowIso,
    updated_at: nowIso,
    category_name: category.name,
    category_icon: category.icon,
  };

  transactions = [created, ...transactions];
  return created;
}

export function updateMockTransaction(id: string, input: UpdateTransactionInput): MoneyTransaction {
  ensureMockFinanceSeeded();
  const index = transactions.findIndex((tx) => tx.id === id);
  if (index < 0) {
    throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }

  const category = resolveCategory(input.category_id);
  if (category.type !== input.type) {
    throw new AppError('Category does not match transaction type.', 'CATEGORY_TYPE_MISMATCH');
  }

  const updated: MoneyTransaction = {
    ...transactions[index],
    title: input.title.trim(),
    amount: input.amount,
    type: input.type,
    category_id: input.category_id,
    description: input.description?.trim() ? input.description.trim() : null,
    transaction_date: input.transaction_date,
    payment_method: input.payment_method,
    updated_at: new Date().toISOString(),
    category_name: category.name,
    category_icon: category.icon,
  };

  transactions = [...transactions.slice(0, index), updated, ...transactions.slice(index + 1)];
  return updated;
}

export function deleteMockTransaction(id: string): void {
  ensureMockFinanceSeeded();
  const next = transactions.filter((tx) => tx.id !== id);
  if (next.length === transactions.length) {
    throw new AppError('Transaction not found.', 'TRANSACTION_NOT_FOUND');
  }
  transactions = next;
}

/** Reset helper for tests. */
export function __resetMockFinanceRepositoryForTests() {
  seeded = false;
  categories = [];
  transactions = [];
  budgets = [];
}

export function mapMoneyTransactionToFinanceRecord(tx: MoneyTransaction) {
  return {
    id: tx.id,
    type: tx.type,
    amount: tx.amount,
    note: tx.title,
    categoryName: tx.category_name,
    categoryIcon: tx.category_icon,
    occurred_at: toIsoFromDateOnly(tx.transaction_date),
  };
}
