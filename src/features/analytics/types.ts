import type { BudgetStatus } from '@/features/budgets/config/budgetThresholds';
import type { MoneyTransaction } from '@/features/transactions/types';
import type { MaterialIconName } from '@/theme';

export type AnalyticsPeriod = 'month' | 'year' | 'custom';

export interface AnalyticsFilters {
  period: AnalyticsPeriod;
  monthKey: string;
  year: number;
  dateFrom: string | null;
  dateTo: string | null;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  amount: number;
  percent: number;
  color: string;
  icon?: MaterialIconName;
}

export interface ComparisonPoint {
  label: string;
  income: number;
  expense: number;
}

export interface TrendPoint {
  label: string;
  value: number;
}

export interface BudgetUtilizationItem {
  id: string;
  name: string;
  spent: number;
  limit: number;
  utilizationPercent: number;
  status: BudgetStatus;
}

export interface AnalyticsReport {
  rangeLabel: string;
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  income: number;
  expenses: number;
  net: number;
  previousIncome: number;
  previousExpenses: number;
  previousNet: number;
  incomeChangePercent: number | null;
  expenseChangePercent: number | null;
  categoryBreakdown: CategoryBreakdownItem[];
  highestSpendingCategory: CategoryBreakdownItem | null;
  incomeExpenseComparison: ComparisonPoint[];
  spendingTrend: TrendPoint[];
  budgetUtilization: BudgetUtilizationItem[];
  recentActivity: MoneyTransaction[];
  hasIncome: boolean;
  hasExpenses: boolean;
  hasBudgets: boolean;
  hasActivity: boolean;
}
