import { budgetQueryKeys } from '@/features/budgets/services/budgetQueryKeys';

describe('budgetQueryKeys', () => {
  it('builds list, progress, detail, and history keys from the budgets root', () => {
    expect(budgetQueryKeys.all).toEqual(['budgets']);
    expect(budgetQueryKeys.lists()).toEqual(['budgets', 'list']);
    expect(budgetQueryKeys.list('user-1', '2026-06')).toEqual([
      'budgets',
      'list',
      'user-1',
      '2026-06',
    ]);
    expect(budgetQueryKeys.progress('user-1', '2026-06')).toEqual([
      'budgets',
      'progress',
      'user-1',
      '2026-06',
    ]);
    expect(budgetQueryKeys.details()).toEqual(['budgets', 'detail']);
    expect(budgetQueryKeys.detail('user-1', 'b1')).toEqual(['budgets', 'detail', 'user-1', 'b1']);
    expect(budgetQueryKeys.history('user-1', 'cat-food')).toEqual([
      'budgets',
      'history',
      'user-1',
      'cat-food',
    ]);
  });

  it('keeps blank ids in the key and returns a new array each call', () => {
    expect(budgetQueryKeys.list('', '')).toEqual(['budgets', 'list', '', '']);
    expect(budgetQueryKeys.progress('', '')).toEqual(['budgets', 'progress', '', '']);
    expect(budgetQueryKeys.detail('', '')).toEqual(['budgets', 'detail', '', '']);
    expect(budgetQueryKeys.history('', '')).toEqual(['budgets', 'history', '', '']);

    expect(budgetQueryKeys.all).toBe(budgetQueryKeys.all);
    expect(budgetQueryKeys.lists()).not.toBe(budgetQueryKeys.lists());
    expect(budgetQueryKeys.list('user-1', '2026-06')).not.toBe(
      budgetQueryKeys.list('user-1', '2026-06'),
    );
    expect(budgetQueryKeys.progress('user-1', '2026-06')).not.toBe(
      budgetQueryKeys.progress('user-1', '2026-06'),
    );
    expect(budgetQueryKeys.details()).not.toBe(budgetQueryKeys.details());
    expect(budgetQueryKeys.detail('user-1', 'b1')).not.toBe(budgetQueryKeys.detail('user-1', 'b1'));
    expect(budgetQueryKeys.history('user-1', 'cat-food')).not.toBe(
      budgetQueryKeys.history('user-1', 'cat-food'),
    );
  });
});
