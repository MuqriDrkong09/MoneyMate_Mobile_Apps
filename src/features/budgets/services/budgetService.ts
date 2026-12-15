import { env } from '@/config/env';
import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';
import type {
  BudgetHistoryEntry,
  BudgetProgress,
  CreateBudgetInput,
  MoneyBudget,
  UpdateBudgetInput,
} from '@/features/budgets/types';
import {
  buildBudgetHistory,
  computeBudgetProgressList,
} from '@/features/budgets/utils/budgetProgress';
import { FINANCE_MOCK_LATENCY_MS, USE_LIVE_FINANCE_DATA } from '@/features/finance/config';
import {
  createMockBudget,
  deleteMockBudget,
  getMockBudget,
  listMockBudgets,
  listMockTransactions,
  updateMockBudget,
} from '@/features/finance/mockFinanceRepository';
import { AppError, toAppError } from '@/utils/errors';

export { budgetQueryKeys };

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function listBudgets(_userId: string, monthKey?: string): Promise<MoneyBudget[]> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return listMockBudgets(monthKey);
  } catch (error) {
    throw toAppError(error, 'Unable to load budgets.');
  }
}

export async function getBudget(_userId: string, id: string): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    const found = getMockBudget(id);
    if (!found) {
      throw new AppError('Budget not found.', 'BUDGET_NOT_FOUND');
    }
    return found;
  } catch (error) {
    throw toAppError(error, 'Unable to load budget.');
  }
}

export async function createBudget(
  _userId: string,
  input: CreateBudgetInput,
): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return createMockBudget(input);
  } catch (error) {
    throw toAppError(error, 'Unable to create budget.');
  }
}

export async function updateBudget(
  _userId: string,
  id: string,
  input: UpdateBudgetInput,
): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return updateMockBudget(id, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update budget.');
  }
}

export async function deleteBudget(_userId: string, id: string): Promise<void> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    deleteMockBudget(id);
  } catch (error) {
    throw toAppError(error, 'Unable to delete budget.');
  }
}

export async function listBudgetProgress(
  _userId: string,
  monthKey: string,
): Promise<BudgetProgress[]> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    const budgets = listMockBudgets(monthKey);
    const transactions = listMockTransactions();
    return computeBudgetProgressList(budgets, transactions);
  } catch (error) {
    throw toAppError(error, 'Unable to load budget progress.');
  }
}

export async function getBudgetHistory(
  _userId: string,
  categoryId: string,
): Promise<BudgetHistoryEntry[]> {
  try {
    if (USE_LIVE_FINANCE_DATA && env.isSupabaseConfigured) {
      throw new AppError('Live finance data is not enabled yet.', 'FINANCE_LIVE_DISABLED');
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return buildBudgetHistory({
      budgets: listMockBudgets(),
      transactions: listMockTransactions(),
      categoryId,
    });
  } catch (error) {
    throw toAppError(error, 'Unable to load budget history.');
  }
}
