import type { MaterialIconName } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import type { TransactionType } from '@/types/database';

/** UI-facing transaction row for dashboard lists. */
export interface DashboardTransaction {
  id: string;
  title: string;
  category: string;
  amount: number;
  type: Extract<TransactionType, 'income' | 'expense'>;
  occurredAt: string;
  dateLabel: string;
  icon?: MaterialIconName;
}

export interface DashboardBudget {
  id: string;
  name: string;
  spent: number;
  limit: number;
  icon?: MaterialIconName;
}

export interface IncomeExpensePoint {
  label: string;
  income: number;
  expense: number;
}

export interface DashboardSummary {
  monthKey: string;
  monthLabel: string;
  currency: SupportedCurrency;
  /** Total income − total expenses across all loaded transactions. */
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  /** Net change vs previous month cash flow, or null when previous month has no activity. */
  balanceTrendPercent: number | null;
  chart: IncomeExpensePoint[];
  recentTransactions: DashboardTransaction[];
  budgets: DashboardBudget[];
}

/** Raw finance rows kept DB-shaped so the mock layer mirrors Supabase. */
export interface FinanceTransactionRecord {
  id: string;
  type: Extract<TransactionType, 'income' | 'expense'>;
  amount: number;
  note: string | null;
  categoryId: string | null;
  categoryName: string;
  categoryIcon: MaterialIconName | null;
  occurred_at: string;
}

export interface FinanceBudgetRecord {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: MaterialIconName;
  amount: number;
  month: string;
}
