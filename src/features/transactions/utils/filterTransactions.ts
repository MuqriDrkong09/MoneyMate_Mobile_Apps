import type { MoneyTransaction, TransactionListFilters } from '@/features/transactions/types';

export function filterTransactions(
  items: MoneyTransaction[],
  filters: TransactionListFilters,
): MoneyTransaction[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = items.filter((tx) => {
    if (filters.type !== 'all' && tx.type !== filters.type) {
      return false;
    }
    if (filters.categoryId !== 'all' && tx.category_id !== filters.categoryId) {
      return false;
    }
    if (filters.dateFrom && tx.transaction_date < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && tx.transaction_date > filters.dateTo) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      tx.title.toLowerCase().includes(query) ||
      tx.category_name.toLowerCase().includes(query) ||
      (tx.description?.toLowerCase().includes(query) ?? false)
    );
  });

  return filtered.sort((a, b) => {
    const left = a.transaction_date.localeCompare(b.transaction_date);
    if (left !== 0) {
      return filters.sort === 'newest' ? -left : left;
    }
    return filters.sort === 'newest'
      ? b.created_at.localeCompare(a.created_at)
      : a.created_at.localeCompare(b.created_at);
  });
}
