import { DEFAULT_CURRENCY } from '@/constants/app';
import { env } from '@/config/env';
import type { DashboardSummary } from '@/features/dashboard/types';
import { calculateDashboardSummary } from '@/features/dashboard/utils/calculateDashboard';
import {
  listMockBudgets,
  listMockTransactions,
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

const MOCK_LATENCY_MS = 350;

/**
 * Prefer mock finance data until live rows are intentionally enabled.
 * Auth may already use Supabase; finance tables stay mock-backed for now.
 * Flip this flag after wiring `getSupabaseDashboardSummary`.
 */
const USE_LIVE_FINANCE_DATA = false;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getMockDashboardSummary(
  params: GetDashboardSummaryParams,
): Promise<DashboardSummary> {
  await delay(MOCK_LATENCY_MS);
  const monthDate = params.monthKey ? parseMonthKey(params.monthKey) : new Date();
  const transactions = listMockTransactions().map(mapMoneyTransactionToFinanceRecord);
  const budgets = listMockBudgets();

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
