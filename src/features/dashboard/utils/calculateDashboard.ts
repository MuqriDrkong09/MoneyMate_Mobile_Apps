import type {
  DashboardBudget,
  DashboardSummary,
  DashboardTransaction,
  FinanceBudgetRecord,
  FinanceTransactionRecord,
  IncomeExpensePoint,
} from '@/features/dashboard/types';
import type { SupportedCurrency } from '@/types/currency';
import {
  addMonths,
  endOfMonth,
  formatMonthLabel,
  formatRelativeDate,
  isWithinRange,
  startOfMonth,
  toMonthKey,
} from '@/utils/date';

const RECENT_LIMIT = 5;

function sumByType(
  transactions: FinanceTransactionRecord[],
  type: 'income' | 'expense',
  start: Date,
  end: Date,
): number {
  return transactions.reduce((total, tx) => {
    if (tx.type !== type) {
      return total;
    }
    if (!isWithinRange(tx.occurred_at, start, end)) {
      return total;
    }
    return total + tx.amount;
  }, 0);
}

function buildWeeklyChart(
  transactions: FinanceTransactionRecord[],
  monthDate: Date,
): IncomeExpensePoint[] {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  const weeks: IncomeExpensePoint[] = [
    { label: 'W1', income: 0, expense: 0 },
    { label: 'W2', income: 0, expense: 0 },
    { label: 'W3', income: 0, expense: 0 },
    { label: 'W4', income: 0, expense: 0 },
    { label: 'W5', income: 0, expense: 0 },
  ];

  for (const tx of transactions) {
    if (!isWithinRange(tx.occurred_at, start, end)) {
      continue;
    }
    const day = new Date(tx.occurred_at).getDate();
    const weekIndex = Math.min(Math.floor((day - 1) / 7), weeks.length - 1);
    if (tx.type === 'income') {
      weeks[weekIndex].income += tx.amount;
    } else {
      weeks[weekIndex].expense += tx.amount;
    }
  }

  // Drop trailing empty week buckets when the month has fewer than 29 days of activity.
  while (weeks.length > 4) {
    const last = weeks[weeks.length - 1];
    if (last.income === 0 && last.expense === 0) {
      weeks.pop();
    } else {
      break;
    }
  }

  return weeks;
}

function mapRecentTransactions(
  transactions: FinanceTransactionRecord[],
  now: Date,
): DashboardTransaction[] {
  return [...transactions]
    .filter((tx) => tx.type === 'income' || tx.type === 'expense')
    .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
    .slice(0, RECENT_LIMIT)
    .map((tx) => ({
      id: tx.id,
      title: tx.note?.trim() || tx.categoryName,
      category: tx.categoryName,
      amount: tx.amount,
      type: tx.type,
      occurredAt: tx.occurred_at,
      dateLabel: formatRelativeDate(tx.occurred_at, now),
      icon: tx.categoryIcon ?? undefined,
    }));
}

function buildBudgetSummaries(
  budgets: FinanceBudgetRecord[],
  transactions: FinanceTransactionRecord[],
  monthKey: string,
  monthStart: Date,
  monthEnd: Date,
): DashboardBudget[] {
  return budgets
    .filter((budget) => budget.month === monthKey)
    .map((budget) => {
      const spent = transactions.reduce((total, tx) => {
        if (tx.type !== 'expense') {
          return total;
        }
        // Match by category id only — names are not unique and must not drive spend.
        if (tx.categoryId == null || tx.categoryId !== budget.categoryId) {
          return total;
        }
        if (!isWithinRange(tx.occurred_at, monthStart, monthEnd)) {
          return total;
        }
        return total + tx.amount;
      }, 0);

      return {
        id: budget.id,
        name: budget.categoryName,
        spent,
        limit: budget.amount,
        icon: budget.categoryIcon,
      };
    });
}

export function calculateDashboardSummary(params: {
  transactions: FinanceTransactionRecord[];
  budgets: FinanceBudgetRecord[];
  monthDate: Date;
  currency: SupportedCurrency;
  now?: Date;
}): DashboardSummary {
  const now = params.now ?? new Date();
  const monthStart = startOfMonth(params.monthDate);
  const monthEnd = endOfMonth(params.monthDate);
  const monthKey = toMonthKey(params.monthDate);

  const previousMonth = addMonths(params.monthDate, -1);
  const previousStart = startOfMonth(previousMonth);
  const previousEnd = endOfMonth(previousMonth);

  const allIncome = params.transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const allExpenses = params.transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const monthlyIncome = sumByType(params.transactions, 'income', monthStart, monthEnd);
  const monthlyExpenses = sumByType(params.transactions, 'expense', monthStart, monthEnd);

  const previousIncome = sumByType(params.transactions, 'income', previousStart, previousEnd);
  const previousExpenses = sumByType(params.transactions, 'expense', previousStart, previousEnd);
  const currentNet = monthlyIncome - monthlyExpenses;
  const previousNet = previousIncome - previousExpenses;

  let balanceTrendPercent: number | null = null;
  if (previousNet !== 0) {
    balanceTrendPercent = ((currentNet - previousNet) / Math.abs(previousNet)) * 100;
  } else if (currentNet !== 0) {
    // Previous month was breakeven: show direction of the new net, not a fake improvement.
    balanceTrendPercent = Math.sign(currentNet) * 100;
  }

  return {
    monthKey,
    monthLabel: formatMonthLabel(params.monthDate),
    currency: params.currency,
    totalBalance: allIncome - allExpenses,
    monthlyIncome,
    monthlyExpenses,
    balanceTrendPercent,
    chart: buildWeeklyChart(params.transactions, params.monthDate),
    recentTransactions: mapRecentTransactions(params.transactions, now),
    budgets: buildBudgetSummaries(
      params.budgets,
      params.transactions,
      monthKey,
      monthStart,
      monthEnd,
    ),
  };
}
