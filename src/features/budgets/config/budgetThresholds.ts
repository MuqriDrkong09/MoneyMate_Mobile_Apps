/**
 * Configurable utilization thresholds for budget status.
 * Values are percentages of budget_amount spent.
 */
export const budgetThresholds = {
  /** Below this: Normal */
  approaching: 70,
  /** From approaching up to this (exclusive of critical): Approaching limit */
  critical: 90,
  /** From critical through 100: Almost exhausted; above 100: Over budget */
  exhausted: 100,
} as const;

export type BudgetThresholdConfig = typeof budgetThresholds;

export type BudgetStatus = 'normal' | 'approaching' | 'critical' | 'over';

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  normal: 'Normal',
  approaching: 'Approaching limit',
  critical: 'Almost exhausted',
  over: 'Over budget',
};
