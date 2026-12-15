import type { BudgetStatus } from '@/features/budgets/config/budgetThresholds';
import type { MaterialIconName } from '@/theme';

export interface MoneyBudget {
  id: string;
  user_id: string;
  category_id: string;
  /** Budget amount for the month (maps to DB `amount`). */
  budget_amount: number;
  /** Month key `YYYY-MM` (maps to DB `month` date). */
  month: string;
  /** Derived from `month` for display / history. */
  year: number;
  created_at: string;
  updated_at: string;
  category_name: string;
  category_icon: MaterialIconName;
}

export interface BudgetProgress {
  budget: MoneyBudget;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: BudgetStatus;
}

export interface BudgetHistoryEntry {
  month: string;
  year: number;
  budget_amount: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: BudgetStatus;
}

export interface CreateBudgetInput {
  category_id: string;
  budget_amount: number;
  month: string;
}

export type UpdateBudgetInput = CreateBudgetInput;

export interface BudgetListFilters {
  monthKey: string;
  status: 'all' | BudgetStatus;
  sort: 'name' | 'utilization' | 'remaining';
}
