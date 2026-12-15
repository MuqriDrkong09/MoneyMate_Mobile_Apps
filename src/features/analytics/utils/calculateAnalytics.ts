import type {
  AnalyticsFilters,
  AnalyticsReport,
  BudgetUtilizationItem,
  CategoryBreakdownItem,
  ComparisonPoint,
  TrendPoint,
} from '@/features/analytics/types';
import { colorForCategoryIndex } from '@/features/analytics/utils/analyticsColors';
import { computeBudgetProgress } from '@/features/budgets/utils/budgetProgress';
import type { MoneyBudget } from '@/features/budgets/types';
import type { MoneyTransaction } from '@/features/transactions/types';
import {
  addMonths,
  endOfMonth,
  formatMonthLabel,
  parseMonthKey,
  startOfMonth,
  toMonthKey,
} from '@/utils/date';

function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfYear(year: number): Date {
  return new Date(year, 0, 1, 0, 0, 0, 0);
}

function endOfYear(year: number): Date {
  return new Date(year, 11, 31, 23, 59, 59, 999);
}

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function resolveAnalyticsRange(filters: AnalyticsFilters): {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
  rangeLabel: string;
} {
  if (filters.period === 'year') {
    const start = startOfYear(filters.year);
    const end = endOfYear(filters.year);
    return {
      start,
      end,
      previousStart: startOfYear(filters.year - 1),
      previousEnd: endOfYear(filters.year - 1),
      rangeLabel: String(filters.year),
    };
  }

  if (filters.period === 'custom' && filters.dateFrom && filters.dateTo) {
    const start = parseDateOnly(filters.dateFrom);
    start.setHours(0, 0, 0, 0);
    const end = parseDateOnly(filters.dateTo);
    end.setHours(23, 59, 59, 999);
    const durationMs = Math.max(end.getTime() - start.getTime(), 0);
    const previousEnd = new Date(start.getTime() - 1);
    const previousStart = new Date(previousEnd.getTime() - durationMs);
    return {
      start,
      end,
      previousStart,
      previousEnd,
      rangeLabel: `${filters.dateFrom} → ${filters.dateTo}`,
    };
  }

  const monthDate = parseMonthKey(filters.monthKey);
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  const previousMonth = addMonths(monthDate, -1);
  return {
    start,
    end,
    previousStart: startOfMonth(previousMonth),
    previousEnd: endOfMonth(previousMonth),
    rangeLabel: formatMonthLabel(monthDate),
  };
}

function inRange(dateOnly: string, start: Date, end: Date): boolean {
  const time = parseDateOnly(dateOnly).getTime();
  return time >= start.getTime() && time <= end.getTime();
}

function sumByType(
  transactions: MoneyTransaction[],
  type: 'income' | 'expense',
  start: Date,
  end: Date,
): number {
  return transactions.reduce((total, tx) => {
    if (tx.type !== type || !inRange(tx.transaction_date, start, end)) {
      return total;
    }
    return total + tx.amount;
  }, 0);
}

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

function buildCategoryBreakdown(
  transactions: MoneyTransaction[],
  start: Date,
  end: Date,
): CategoryBreakdownItem[] {
  const totals = new Map<
    string,
    { name: string; amount: number; icon?: CategoryBreakdownItem['icon'] }
  >();

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !inRange(tx.transaction_date, start, end)) {
      continue;
    }
    const existing = totals.get(tx.category_id);
    if (existing) {
      existing.amount += tx.amount;
    } else {
      totals.set(tx.category_id, {
        name: tx.category_name,
        amount: tx.amount,
        icon: tx.category_icon,
      });
    }
  }

  const totalExpenses = [...totals.values()].reduce((sum, item) => sum + item.amount, 0);
  return [...totals.entries()]
    .map(([categoryId, item], index) => ({
      categoryId,
      name: item.name,
      amount: item.amount,
      percent: totalExpenses > 0 ? (item.amount / totalExpenses) * 100 : 0,
      color: colorForCategoryIndex(index),
      icon: item.icon,
    }))
    .sort((a, b) => b.amount - a.amount);
}

function buildMonthlyComparison(
  transactions: MoneyTransaction[],
  start: Date,
  end: Date,
): ComparisonPoint[] {
  const points: ComparisonPoint[] = [];
  let cursor = startOfMonth(start);
  const last = startOfMonth(end);

  while (cursor.getTime() <= last.getTime()) {
    const monthStart = startOfMonth(cursor);
    const monthEnd = endOfMonth(cursor);
    const clippedStart = monthStart < start ? start : monthStart;
    const clippedEnd = monthEnd > end ? end : monthEnd;
    points.push({
      label: cursor.toLocaleDateString(undefined, { month: 'short' }),
      income: sumByType(transactions, 'income', clippedStart, clippedEnd),
      expense: sumByType(transactions, 'expense', clippedStart, clippedEnd),
    });
    cursor = addMonths(cursor, 1);
  }

  return points;
}

function buildWeeklyComparison(
  transactions: MoneyTransaction[],
  start: Date,
  end: Date,
): ComparisonPoint[] {
  const weeks: ComparisonPoint[] = [
    { label: 'W1', income: 0, expense: 0 },
    { label: 'W2', income: 0, expense: 0 },
    { label: 'W3', income: 0, expense: 0 },
    { label: 'W4', income: 0, expense: 0 },
    { label: 'W5', income: 0, expense: 0 },
  ];

  for (const tx of transactions) {
    if (!inRange(tx.transaction_date, start, end)) {
      continue;
    }
    const day = parseDateOnly(tx.transaction_date).getDate();
    const weekIndex = Math.min(Math.floor((day - 1) / 7), weeks.length - 1);
    if (tx.type === 'income') {
      weeks[weekIndex].income += tx.amount;
    } else if (tx.type === 'expense') {
      weeks[weekIndex].expense += tx.amount;
    }
  }

  while (weeks.length > 1) {
    const last = weeks[weeks.length - 1];
    if (last.income === 0 && last.expense === 0) {
      weeks.pop();
    } else {
      break;
    }
  }

  return weeks;
}

function buildSpendingTrend(
  transactions: MoneyTransaction[],
  start: Date,
  end: Date,
  period: AnalyticsFilters['period'],
): TrendPoint[] {
  if (period === 'year') {
    return buildMonthlyComparison(transactions, start, end).map((point) => ({
      label: point.label,
      value: point.expense,
    }));
  }

  if (period === 'custom') {
    const days = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (days > 45) {
      return buildMonthlyComparison(transactions, start, end).map((point) => ({
        label: point.label,
        value: point.expense,
      }));
    }
  }

  return buildWeeklyComparison(transactions, start, end).map((point) => ({
    label: point.label,
    value: point.expense,
  }));
}

function buildBudgetUtilization(
  budgets: MoneyBudget[],
  transactions: MoneyTransaction[],
  start: Date,
  end: Date,
): BudgetUtilizationItem[] {
  const monthKeys = new Set<string>();
  let cursor = startOfMonth(start);
  const last = startOfMonth(end);
  while (cursor.getTime() <= last.getTime()) {
    monthKeys.add(toMonthKey(cursor));
    cursor = addMonths(cursor, 1);
  }

  return budgets
    .filter((budget) => monthKeys.has(budget.month))
    .map((budget) => {
      const progress = computeBudgetProgress(budget, transactions);
      return {
        id: budget.id,
        name: budget.category_name,
        spent: progress.spent,
        limit: budget.budget_amount,
        utilizationPercent: progress.utilizationPercent,
        status: progress.status,
      };
    })
    .sort((a, b) => {
      const left = Number.isFinite(a.utilizationPercent) ? a.utilizationPercent : Number.MAX_VALUE;
      const right = Number.isFinite(b.utilizationPercent) ? b.utilizationPercent : Number.MAX_VALUE;
      return right - left;
    });
}

export function calculateAnalyticsReport(params: {
  transactions: MoneyTransaction[];
  budgets: MoneyBudget[];
  filters: AnalyticsFilters;
}): AnalyticsReport {
  const { start, end, previousStart, previousEnd, rangeLabel } = resolveAnalyticsRange(
    params.filters,
  );

  const income = sumByType(params.transactions, 'income', start, end);
  const expenses = sumByType(params.transactions, 'expense', start, end);
  const previousIncome = sumByType(params.transactions, 'income', previousStart, previousEnd);
  const previousExpenses = sumByType(params.transactions, 'expense', previousStart, previousEnd);

  const categoryBreakdown = buildCategoryBreakdown(params.transactions, start, end);
  const incomeExpenseComparison =
    params.filters.period === 'month'
      ? buildWeeklyComparison(params.transactions, start, end)
      : buildMonthlyComparison(params.transactions, start, end);

  const recentActivity = [...params.transactions]
    .filter((tx) => inRange(tx.transaction_date, start, end))
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
    .slice(0, 5);

  const budgetUtilization = buildBudgetUtilization(params.budgets, params.transactions, start, end);

  return {
    rangeLabel,
    period: params.filters.period,
    startDate: toDateOnly(start),
    endDate: toDateOnly(end),
    income,
    expenses,
    net: income - expenses,
    previousIncome,
    previousExpenses,
    previousNet: previousIncome - previousExpenses,
    incomeChangePercent: percentChange(income, previousIncome),
    expenseChangePercent: percentChange(expenses, previousExpenses),
    categoryBreakdown,
    highestSpendingCategory: categoryBreakdown[0] ?? null,
    incomeExpenseComparison,
    spendingTrend: buildSpendingTrend(params.transactions, start, end, params.filters.period),
    budgetUtilization,
    recentActivity,
    hasIncome: income > 0,
    hasExpenses: expenses > 0,
    hasBudgets: budgetUtilization.length > 0,
    hasActivity: income > 0 || expenses > 0,
  };
}
