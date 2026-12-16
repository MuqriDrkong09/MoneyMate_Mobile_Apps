import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { TransactionsScreenView } from '@/features/transactions/components/TransactionsScreenView';
import { useTransactionFiltersStore } from '@/features/transactions/stores/transactionFiltersStore';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useTransactionsList: () => ({
    transactions: [],
    isLoading: false,
    isError: false,
    error: null,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useCategories: () => ({ data: [{ id: 'cat-food', name: 'Food' }] }),
}));

jest.mock('@/features/offline/components/SyncStatusBanner', () => ({
  SyncStatusBanner: () => null,
}));

describe('TransactionsScreenView navigation', () => {
  beforeEach(() => {
    mockPush.mockClear();
    useTransactionFiltersStore.getState().resetFilters();
  });

  it('opens recurring transactions, a new transaction, and filters by type', async () => {
    const view = await render(
      <PaperProvider>
        <TransactionsScreenView currency="MYR" />
      </PaperProvider>,
    );

    fireEvent.press(view.getByText('Recurring transactions'));
    expect(mockPush).toHaveBeenCalledWith('/recurring');

    fireEvent.press(view.getByLabelText('Add transaction'));
    expect(mockPush).toHaveBeenCalledWith('/transaction/new');

    fireEvent.press(view.getByText('Expense'));
    expect(useTransactionFiltersStore.getState().type).toBe('expense');
    expect(view.getByText('0 results')).toBeTruthy();
  });
});
