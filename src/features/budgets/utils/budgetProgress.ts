import {
  budgetThresholds,
  type BudgetStatus,
  type BudgetThresholdConfig,
} from '@/features/budgets/config/budgetThresholds';
import type { BudgetHistoryEntry, BudgetProgress, MoneyBudget } from '@/features/budgets/types';
import type { MoneyTransaction } from '@/features/transactions/types';

export function getBudgetStatus(
  utilizationPercent: number,
  thresholds: BudgetThresholdConfig = budgetThresholds,
): BudgetStatus {
  if (utilizationPercent > thresholds.exhausted) {
    return 'over';
  }
  if (utilizationPercent >= thresholds.critical) {
    return 'critical';
  }
  if (utilizationPercent >= thresholds.approaching) {
    return 'approaching';
  }
  return 'normal';
}

/** Progress bar fill 0–1; overspent budgets clamp visually at 100%. */
export function getBudgetProgressFill(utilizationPercent: number): number {
  if (!Number.isFinite(utilizationPercent) || utilizationPercent <= 0) {
    return 0;
  }
  return Math.min(utilizationPercent / 100, 1);
}

export function sumCategoryExpensesForMonth(
  transactions: MoneyTransaction[],
  categoryId: string,
  monthKey: string,
): number {
  return transactions.reduce((total, tx) => {
    if (tx.type !== 'expense') {
      return total;
    }
    if (tx.category_id !== categoryId) {
      return total;
    }
    if (!tx.transaction_date.startsWith(monthKey)) {
      return total;
    }
    return total + tx.amount;
  }, 0);
}

export function computeBudgetProgress(
  budget: MoneyBudget,
  transactions: MoneyTransaction[],
  thresholds: BudgetThresholdConfig = budgetThresholds,
): BudgetProgress {
  const spent = sumCategoryExpensesForMonth(transactions, budget.category_id, budget.month);

  if (budget.budget_amount <= 0) {
    const utilizationPercent = spent > 0 ? Number.POSITIVE_INFINITY : 0;
    const status: BudgetStatus = spent > 0 ? 'over' : 'normal';
    return {
      budget,
      spent,
      remaining: -spent,
      utilizationPercent,
      status,
    };
  }

  const remaining = budget.budget_amount - spent;
  const utilizationPercent = (spent / budget.budget_amount) * 100;

  return {
    budget,
    spent,
    remaining,
    utilizationPercent,
    status: getBudgetStatus(utilizationPercent, thresholds),
  };
}

export function computeBudgetProgressList(
  budgets: MoneyBudget[],
  transactions: MoneyTransaction[],
  thresholds: BudgetThresholdConfig = budgetThresholds,
): BudgetProgress[] {
  return budgets.map((budget) => computeBudgetProgress(budget, transactions, thresholds));
}

export function buildBudgetHistory(params: {
  budgets: MoneyBudget[];
  transactions: MoneyTransaction[];
  categoryId: string;
  thresholds?: BudgetThresholdConfig;
}): BudgetHistoryEntry[] {
  const thresholds = params.thresholds ?? budgetThresholds;
  const forCategory = params.budgets.filter((budget) => budget.category_id === params.categoryId);

  return forCategory
    .map((budget) => {
      const progress = computeBudgetProgress(budget, params.transactions, thresholds);
      return {
        month: budget.month,
        year: budget.year,
        budget_amount: budget.budget_amount,
        spent: progress.spent,
        remaining: progress.remaining,
        utilizationPercent: progress.utilizationPercent,
        status: progress.status,
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month));
}

export function formatUtilizationPercent(value: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(0)}%`;
}

/** Derive card metrics when only spent/limit are available (e.g. dashboard summary). */
export function deriveBudgetMetrics(
  spent: number,
  limit: number,
  thresholds: BudgetThresholdConfig = budgetThresholds,
): Pick<BudgetProgress, 'remaining' | 'utilizationPercent' | 'status'> {
  if (limit <= 0) {
    return {
      remaining: -spent,
      utilizationPercent: spent > 0 ? Number.POSITIVE_INFINITY : 0,
      status: spent > 0 ? 'over' : 'normal',
    };
  }

  const remaining = limit - spent;
  const utilizationPercent = (spent / limit) * 100;
  return {
    remaining,
    utilizationPercent,
    status: getBudgetStatus(utilizationPercent, thresholds),
  };
}
