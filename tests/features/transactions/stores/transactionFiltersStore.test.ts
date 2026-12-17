import { useTransactionFiltersStore } from '@/features/transactions/stores/transactionFiltersStore';

const initialFilters = {
  search: '',
  type: 'all',
  categoryId: 'all',
  dateFrom: null,
  dateTo: null,
  sort: 'newest',
};

describe('useTransactionFiltersStore', () => {
  beforeEach(() => {
    useTransactionFiltersStore.getState().resetFilters();
  });

  it('starts with every transaction visible, newest first', () => {
    expect(useTransactionFiltersStore.getState()).toEqual(expect.objectContaining(initialFilters));
  });

  it('updates each filter without clearing the others', () => {
    const store = useTransactionFiltersStore.getState();

    store.setSearch('  rent');
    store.setType('expense');
    store.setCategoryId('cat-housing');
    store.setDateFrom('2026-12-01');
    store.setDateTo('2026-12-31');
    store.setSort('oldest');

    expect(useTransactionFiltersStore.getState()).toEqual(
      expect.objectContaining({
        search: '  rent',
        type: 'expense',
        categoryId: 'cat-housing',
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
        sort: 'oldest',
      }),
    );

    useTransactionFiltersStore.getState().setType('income');
    expect(useTransactionFiltersStore.getState().categoryId).toBe('cat-housing');

    useTransactionFiltersStore.getState().setType('all');
    useTransactionFiltersStore.getState().setCategoryId('all');
    useTransactionFiltersStore.getState().setDateFrom(null);
    useTransactionFiltersStore.getState().setDateTo(null);
    useTransactionFiltersStore.getState().setSearch('');
    useTransactionFiltersStore.getState().setSort('newest');

    expect(useTransactionFiltersStore.getState()).toEqual(expect.objectContaining(initialFilters));
  });

  it('resets every filter back to the initial list', () => {
    const store = useTransactionFiltersStore.getState();
    store.setSearch('coffee');
    store.setType('income');
    store.setCategoryId('cat-salary');
    store.setDateFrom('2026-01-01');
    store.setDateTo('2026-01-31');
    store.setSort('oldest');

    useTransactionFiltersStore.getState().resetFilters();

    expect(useTransactionFiltersStore.getState()).toEqual(expect.objectContaining(initialFilters));
    useTransactionFiltersStore.getState().setSearch('after reset');
    expect(useTransactionFiltersStore.getState().search).toBe('after reset');
    expect(useTransactionFiltersStore.getState().type).toBe('all');
  });
});
