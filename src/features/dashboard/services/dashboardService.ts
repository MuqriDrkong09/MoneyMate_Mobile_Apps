import { DEFAULT_CURRENCY } from '@/constants/app';
import { env } from '@/config/env';
import type { DashboardSummary } from '@/features/dashboard/types';
import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import {
  listMockBudgets,
  listMockTransactions,
  mapMoneyBudgetToFinanceRecord,
  mapMoneyTransactionToFinanceRecord,
} from '@/features/finance/mockFinanceRepository';
import type { SupportedCurrency } from '@/types/currency';
import { parseMonthKey } from '@/utils/date';
import { AppError, toAppError } from '@/utils/errors';

export interface GetDashboardSummaryParams {
  userId: string;
  monthKey?: string;
  currency?: SupportedCurrency;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getMockDashboardSummary(
  params: GetDashboardSummaryParams,
): Promise<DashboardSummary> {
  await delay(FINANCE_MOCK_LATENCY_MS);
  const monthDate = params.monthKey ? parseMonthKey(params.monthKey) : new Date();
  const transactions = listMockTransactions().map(mapMoneyTransactionToFinanceRecord);
  const budgets = listMockBudgets().map(mapMoneyBudgetToFinanceRecord);

  return calculateDashboardSummary({
    transactions,
    budgets,
    monthDate,
    currency: params.currency ?? DEFAULT_CURRENCY,
  });
}

/**
 * Live Supabase path — replace the body with queries against
 * `transactions`, `categories`, and `budgets`, then pass rows through
 * `calculateDashboardSummary` so mock and live stay consistent.
 */
async function getSupabaseDashboardSummary(
  _params: GetDashboardSummaryParams,
): Promise<DashboardSummary> {
  throw new AppError(
    'Live finance data is not enabled yet. Set USE_LIVE_FINANCE_DATA after connecting Supabase finance tables.',
    'FINANCE_LIVE_DISABLED',
  );
}

export async function getDashboardSummary(
  params: GetDashboardSummaryParams,
): Promise<DashboardSummary> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      return await getSupabaseDashboardSummary(params);
    }
    return await getMockDashboardSummary(params);
  } catch (error) {
    throw toAppError(error, 'Unable to load dashboard.');
  }
}

export const dashboardQueryKeys = {
  all: ['dashboard'] as const,
  summary: (userId: string, monthKey: string) =>
    [...dashboardQueryKeys.all, 'summary', userId, monthKey] as const,
};
