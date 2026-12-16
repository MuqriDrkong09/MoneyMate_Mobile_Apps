import { DEFAULT_CURRENCY } from '@/constants/app';
import type { DashboardSummary } from '@/features/dashboard/types';
import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import {
  listMockBudgets,
  listMockTransactions,
  mapMoneyBudgetToFinanceRecord,
  mapMoneyTransactionToFinanceRecord,
} from '@/features/finance/mockFinanceRepository';
import * as budgetRepository from '@/services/supabase/budgetRepository';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import type { SupportedCurrency } from '@/types/currency';
import { parseMonthKey } from '@/utils/date';
import { toAppError } from '@/utils/errors';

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
      const [transactions, budgets] = await Promise.all([
        transactionRepository.listTransactions(params.userId),
        budgetRepository.listBudgets(params.userId),
      ]);

      return calculateDashboardSummary({
        transactions: transactions.map(mapMoneyTransactionToFinanceRecord),
        budgets: budgets.map(mapMoneyBudgetToFinanceRecord),
        monthDate,
        currency,
      });
    }

    await delay(FINANCE_MOCK_LATENCY_MS);
    return calculateDashboardSummary({
      transactions: listMockTransactions().map(mapMoneyTransactionToFinanceRecord),
      budgets: listMockBudgets().map(mapMoneyBudgetToFinanceRecord),
      monthDate,
      currency,
    });
  } catch (error) {
    throw toAppError(error, 'Unable to load dashboard.');
  }
}

export const dashboardQueryKeys = {
  all: ['dashboard'] as const,
  summary: (userId: string, monthKey: string) =>
    [...dashboardQueryKeys.all, 'summary', userId, monthKey] as const,
};
