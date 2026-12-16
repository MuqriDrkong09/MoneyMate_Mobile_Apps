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
import * as budgetRepository from '@/services/supabase/budgetRepository';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import { AppError, toAppError } from '@/utils/errors';

export { budgetQueryKeys };

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function listBudgets(userId: string, monthKey?: string): Promise<MoneyBudget[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await budgetRepository.listBudgets(userId, monthKey);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return listMockBudgets(monthKey);
  } catch (error) {
    throw toAppError(error, 'Unable to load budgets.');
  }
}

export async function getBudget(userId: string, id: string): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await budgetRepository.getBudget(userId, id);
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

export async function createBudget(userId: string, input: CreateBudgetInput): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await budgetRepository.createBudget(userId, input);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return createMockBudget(input);
  } catch (error) {
    throw toAppError(error, 'Unable to create budget.');
  }
}

export async function updateBudget(
  userId: string,
  id: string,
  input: UpdateBudgetInput,
): Promise<MoneyBudget> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      return await budgetRepository.updateBudget(userId, id, input);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return updateMockBudget(id, input);
  } catch (error) {
    throw toAppError(error, 'Unable to update budget.');
  }
}

export async function deleteBudget(userId: string, id: string): Promise<void> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      await budgetRepository.deleteBudget(userId, id);
      return;
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    deleteMockBudget(id);
  } catch (error) {
    throw toAppError(error, 'Unable to delete budget.');
  }
}

export async function listBudgetProgress(
  userId: string,
  monthKey: string,
): Promise<BudgetProgress[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      const [budgets, transactions] = await Promise.all([
        budgetRepository.listBudgets(userId, monthKey),
        transactionRepository.listTransactions(userId),
      ]);
      return computeBudgetProgressList(budgets, transactions);
    }
    await delay(FINANCE_MOCK_LATENCY_MS);
    return computeBudgetProgressList(listMockBudgets(monthKey), listMockTransactions());
  } catch (error) {
    throw toAppError(error, 'Unable to load budget progress.');
  }
}

export async function getBudgetHistory(
  userId: string,
  categoryId: string,
): Promise<BudgetHistoryEntry[]> {
  try {
    if (USE_LIVE_FINANCE_DATA) {
      const [budgets, transactions] = await Promise.all([
        budgetRepository.listBudgets(userId),
        transactionRepository.listTransactions(userId),
      ]);
      return buildBudgetHistory({ budgets, transactions, categoryId });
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
