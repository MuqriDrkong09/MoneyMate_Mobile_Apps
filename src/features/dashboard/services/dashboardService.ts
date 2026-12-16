import { DEFAULT_CURRENCY } from '@/constants/app';
import type { DashboardSummary } from '@/features/dashboard/types';
import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import { isDeviceOnline, isLikelyOfflineError } from '@/features/offline/network';
import { readDashboardCache, saveDashboardCache } from '@/features/offline/persistence';
import {
  listMockBudgets,
  listMockTransactions,
  mapMoneyBudgetToFinanceRecord,
  mapMoneyTransactionToFinanceRecord,
} from '@/features/finance/mockFinanceRepository';
import * as budgetRepository from '@/services/supabase/budgetRepository';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import type { SupportedCurrency } from '@/types/currency';
import { parseMonthKey, toMonthKey } from '@/utils/date';
import { AppError, toAppError } from '@/utils/errors';

export interface GetDashboardSummaryParams {
  userId: string;
  monthKey?: string;
  currency?: SupportedCurrency;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getDashboardSummary(
  params: GetDashboardSummaryParams,
): Promise<DashboardSummary> {
  try {
    const monthDate = params.monthKey ? parseMonthKey(params.monthKey) : new Date();
    const currency = params.currency ?? DEFAULT_CURRENCY;

    if (USE_LIVE_FINANCE_DATA) {
      const monthKey = toMonthKey(monthDate);
      if (!(await isDeviceOnline())) {
        const cached = await readDashboardCache(params.userId, monthKey);
        if (cached) {
          return cached;
        }
        throw new AppError(
          'You are offline and this month is not saved on this device.',
          'OFFLINE',
        );
      }

      const [transactions, budgets] = await Promise.all([
        transactionRepository.listTransactions(params.userId),
        budgetRepository.listBudgets(params.userId),
      ]);
      const summary = calculateDashboardSummary({
        transactions: transactions.map(mapMoneyTransactionToFinanceRecord),
        budgets: budgets.map(mapMoneyBudgetToFinanceRecord),
        monthDate,
        currency,
      });
      await saveDashboardCache(params.userId, monthKey, summary);
      return summary;
    }

    await delay(FINANCE_MOCK_LATENCY_MS);
    return calculateDashboardSummary({
      transactions: listMockTransactions().map(mapMoneyTransactionToFinanceRecord),
      budgets: listMockBudgets().map(mapMoneyBudgetToFinanceRecord),
      monthDate,
      currency,
    });
  } catch (error) {
    if (USE_LIVE_FINANCE_DATA && params.monthKey && isLikelyOfflineError(error)) {
      const cached = await readDashboardCache(params.userId, params.monthKey);
      if (cached) {
        return cached;
      }
    }
    throw toAppError(error, 'Unable to load dashboard.');
  }
}

export const dashboardQueryKeys = {
  all: ['dashboard'] as const,
  summary: (userId: string, monthKey: string) =>
    [...dashboardQueryKeys.all, 'summary', userId, monthKey] as const,
};
