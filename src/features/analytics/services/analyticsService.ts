import type { AnalyticsFilters, AnalyticsReport } from '@/features/analytics/types';
import { calculateAnalyticsReport } from '@/features/analytics/utils/calculateAnalytics';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import { listMockBudgets, listMockTransactions } from '@/features/finance/mockFinanceRepository';
import * as budgetRepository from '@/services/supabase/budgetRepository';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import { toAppError } from '@/utils/errors';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getAnalyticsReport(
  userId: string,
  filters: AnalyticsFilters,
): Promise<AnalyticsReport> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      const [transactions, budgets] = await Promise.all([
        transactionRepository.listTransactions(userId),
        budgetRepository.listBudgets(userId),
      ]);
      return calculateAnalyticsReport({ transactions, budgets, filters });
    }

    await delay(FINANCE_MOCK_LATENCY_MS);
    return calculateAnalyticsReport({
      transactions: listMockTransactions(),
      budgets: listMockBudgets(),
      filters,
    });
  } catch (error) {
    throw toAppError(error, 'Unable to load analytics.');
  }
}

export const analyticsQueryKeys = {
  all: ['analytics'] as const,
  report: (userId: string, filters: AnalyticsFilters) =>
    [
      ...analyticsQueryKeys.all,
      'report',
      userId,
      filters.period,
      filters.monthKey,
      filters.year,
      filters.dateFrom,
      filters.dateTo,
    ] as const,
};
