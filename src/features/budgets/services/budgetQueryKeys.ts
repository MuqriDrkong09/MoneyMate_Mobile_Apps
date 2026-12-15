export const budgetQueryKeys = {
  all: ['budgets'] as const,
  lists: () => [...budgetQueryKeys.all, 'list'] as const,
  list: (userId: string, monthKey: string) =>
    [...budgetQueryKeys.lists(), userId, monthKey] as const,
  progress: (userId: string, monthKey: string) =>
    [...budgetQueryKeys.all, 'progress', userId, monthKey] as const,
  details: () => [...budgetQueryKeys.all, 'detail'] as const,
  detail: (userId: string, id: string) => [...budgetQueryKeys.details(), userId, id] as const,
  history: (userId: string, categoryId: string) =>
    [...budgetQueryKeys.all, 'history', userId, categoryId] as const,
};
