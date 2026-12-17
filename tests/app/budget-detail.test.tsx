import type { ReactNode } from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';

import BudgetDetailScreen from '@routes/budget/[id]/index';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

interface DetailsProps {
  progress: unknown;
  history: unknown[];
  historyLoading: boolean;
  currency: string;
  isDeleting: boolean;
  onEdit: () => void;
  onBack: () => void;
  onDelete: () => Promise<void>;
}

interface DetailState {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: jest.Mock;
}

const mockDetailsProps: DetailsProps[] = [];
const mockRefetch = jest.fn();
const mockMutateAsync = jest.fn();
const mockRouterBack = jest.fn();
const mockRouterPush = jest.fn();
const mockRouterReplace = jest.fn();
const mockUseBudgetDetail = jest.fn();
const mockUseBudgetHistory = jest.fn();
const mockUseTransactionsList = jest.fn();
const mockComputeProgress = jest.fn();
let mockParams: Record<string, unknown> = {};
let mockIsDeleting = false;

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: {
    back: (...args: unknown[]) => mockRouterBack(...args),
    push: (...args: unknown[]) => mockRouterPush(...args),
    replace: (...args: unknown[]) => mockRouterReplace(...args),
  },
}));

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');
  return {
    Screen: ({ children }: { children: ReactNode }) =>
      React.createElement(View, { testID: 'screen' }, children),
    LoadingState: ({ message }: { message: string }) =>
      React.createElement(Text, { testID: 'loading' }, message),
    ErrorState: ({
      title,
      message,
      onRetry,
      retryLabel,
    }: {
      title: string;
      message: string;
      onRetry: () => void;
      retryLabel?: string;
    }) =>
      React.createElement(
        View,
        { testID: 'error' },
        React.createElement(Text, null, title),
        React.createElement(Text, null, message),
        React.createElement(
          Pressable,
          { onPress: onRetry, testID: 'retry' },
          React.createElement(Text, null, retryLabel ?? 'Retry'),
        ),
      ),
  };
});

jest.mock('@/features/auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return {
    ProtectedRouteGate: ({ children }: { children: ReactNode }) =>
      React.createElement(View, { testID: 'gate' }, children),
  };
});

jest.mock('@/features/budgets/components/BudgetDetailsView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    BudgetDetailsView: (props: DetailsProps) => {
      mockDetailsProps.push(props);
      return React.createElement(Text, { testID: 'details' }, 'budget-details-view');
    },
  };
});

jest.mock('@/features/budgets/hooks/useBudgets', () => ({
  useBudgetDetail: (id: unknown) => mockUseBudgetDetail(id),
  useBudgetHistory: (categoryId: unknown) => mockUseBudgetHistory(categoryId),
  useDeleteBudget: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsDeleting }),
}));

jest.mock('@/features/budgets/utils/budgetProgress', () => ({
  computeBudgetProgress: (...args: unknown[]) => mockComputeProgress(...args),
}));

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useTransactionsList: () => mockUseTransactionsList(),
}));

const budget = { id: 'budget-7', category_id: 'cat-3', amount: 500, month: '2026-12' };
const transactions = [{ id: 't1' }, { id: 't2' }];
const progress = { budget, spent: 120, remaining: 380 };

function detail(overrides: Partial<DetailState> = {}): DetailState {
  return {
    data: budget,
    isLoading: false,
    isError: false,
    error: null,
    refetch: mockRefetch,
    ...overrides,
  };
}

function lastProps(): DetailsProps {
  const props = mockDetailsProps.at(-1);
  if (!props) {
    throw new Error('BudgetDetailsView was not rendered');
  }
  return props;
}

describe('BudgetDetailScreen', () => {
  beforeEach(() => {
    mockDetailsProps.length = 0;
    mockRefetch.mockReset();
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterPush.mockReset();
    mockRouterReplace.mockReset();
    mockParams = { id: 'budget-7' };
    mockIsDeleting = false;
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
    mockUseBudgetDetail.mockReset();
    mockUseBudgetDetail.mockReturnValue(detail());
    mockUseBudgetHistory.mockReset();
    mockUseBudgetHistory.mockReturnValue({ data: [{ month: '2026-11' }], isLoading: false });
    mockUseTransactionsList.mockReset();
    mockUseTransactionsList.mockReturnValue({ allTransactions: transactions, isLoading: false });
    mockComputeProgress.mockReset();
    mockComputeProgress.mockReturnValue(progress);
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('wraps the screen in the protected route gate', async () => {
    const view = await render(<BudgetDetailScreen />);

    expect(within(view.getByTestId('gate')).getByTestId('details')).toBeTruthy();
  });

  describe('route id', () => {
    it('loads the budget by the route id', async () => {
      await render(<BudgetDetailScreen />);

      expect(mockUseBudgetDetail).toHaveBeenCalledWith('budget-7');
    });

    it('uses the first id when the param is repeated', async () => {
      mockParams = { id: ['budget-1', 'budget-2'] };

      await render(<BudgetDetailScreen />);

      expect(mockUseBudgetDetail).toHaveBeenCalledWith('budget-1');
    });

    it.each([
      ['missing', {}],
      ['empty', { id: '' }],
      ['an empty array', { id: [] }],
    ])('shows a missing-id error when the id is %s', async (_label, params) => {
      mockParams = params;

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('Budget unavailable')).toBeTruthy();
      expect(view.getByText('Missing budget id in the route.')).toBeTruthy();
      expect(view.getByText('Back to budgets')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('sends the user back to the budgets tab from the missing-id error', async () => {
      mockParams = {};
      const view = await render(<BudgetDetailScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRouterReplace).toHaveBeenCalledWith('/(tabs)/budgets');
      expect(mockRefetch).not.toHaveBeenCalled();
    });
  });

  describe('loading', () => {
    it('shows the loading state while the budget is loading', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('Loading budget…')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
      expect(view.queryByTestId('error')).toBeNull();
    });

    it('prefers loading over an earlier error', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isLoading: true, isError: true, data: undefined, error: new Error('old') }),
      );

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('Loading budget…')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
    });

    it('keeps showing the details while transactions refresh once progress exists', async () => {
      mockUseTransactionsList.mockReturnValue({ allTransactions: transactions, isLoading: true });

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByTestId('details')).toBeTruthy();
      expect(view.queryByTestId('loading')).toBeNull();
    });

    it('shows loading when the budget loaded but progress is not ready and transactions are loading', async () => {
      mockUseTransactionsList.mockReturnValue({ allTransactions: [], isLoading: true });
      mockComputeProgress.mockReturnValue(null);

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('Loading budget…')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
    });
  });

  describe('error', () => {
    it('shows the error message when loading failed', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('network down') }),
      );

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('Budget unavailable')).toBeTruthy();
      expect(view.getByText('network down')).toBeTruthy();
      expect(view.getByText('Retry')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('shows a fallback message when the error has no message', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isError: true, data: undefined, error: null }));

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('This budget could not be found.')).toBeTruthy();
    });

    it('shows the not-found error when the query succeeds without data', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ data: undefined }));

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('This budget could not be found.')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('shows the not-found error when progress cannot be computed', async () => {
      mockComputeProgress.mockReturnValue(null);

      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('This budget could not be found.')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('refetches the budget when the user taps retry', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('boom') }),
      );
      const view = await render(<BudgetDetailScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRefetch).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });

  describe('progress', () => {
    it('computes progress from the budget and all transactions', async () => {
      await render(<BudgetDetailScreen />);

      expect(mockComputeProgress).toHaveBeenCalledWith(budget, transactions);
      expect(lastProps().progress).toBe(progress);
    });

    it('does not compute progress before the budget loads', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      await render(<BudgetDetailScreen />);

      expect(mockComputeProgress).not.toHaveBeenCalled();
    });

    it('reuses the computed progress across re-renders with the same data', async () => {
      const view = await render(<BudgetDetailScreen />);

      await view.rerender(<BudgetDetailScreen />);

      expect(mockComputeProgress).toHaveBeenCalledTimes(1);
    });

    it('recomputes progress when the transactions change', async () => {
      const view = await render(<BudgetDetailScreen />);
      mockUseTransactionsList.mockReturnValue({
        allTransactions: [...transactions, { id: 't3' }],
        isLoading: false,
      });

      await view.rerender(<BudgetDetailScreen />);

      expect(mockComputeProgress).toHaveBeenCalledTimes(2);
    });
  });

  describe('details view', () => {
    it('shows the budget details with history, currency and idle flags', async () => {
      const view = await render(<BudgetDetailScreen />);

      expect(view.getByText('budget-details-view')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
      expect(view.queryByTestId('loading')).toBeNull();
      expect(lastProps()).toMatchObject({
        history: [{ month: '2026-11' }],
        historyLoading: false,
        currency: DEFAULT_CURRENCY,
        isDeleting: false,
      });
    });

    it('loads history for the budget category', async () => {
      await render(<BudgetDetailScreen />);

      expect(mockUseBudgetHistory).toHaveBeenCalledWith('cat-3');
    });

    it('asks for history with no category until the budget loads', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      await render(<BudgetDetailScreen />);

      expect(mockUseBudgetHistory).toHaveBeenCalledWith(undefined);
    });

    it('passes an empty history while it is not available', async () => {
      mockUseBudgetHistory.mockReturnValue({ data: undefined, isLoading: true });

      await render(<BudgetDetailScreen />);

      expect(lastProps()).toMatchObject({ history: [], historyLoading: true });
    });

    it('uses the currency from the app store', async () => {
      useAppStore.setState({ currency: 'USD' as never });

      await render(<BudgetDetailScreen />);

      expect(lastProps().currency).toBe('USD');
    });

    it('shows deleting while the delete mutation is pending', async () => {
      mockIsDeleting = true;

      await render(<BudgetDetailScreen />);

      expect(lastProps().isDeleting).toBe(true);
    });

    it('opens the edit screen for this budget', async () => {
      await render(<BudgetDetailScreen />);

      lastProps().onEdit();

      expect(mockRouterPush).toHaveBeenCalledWith('/budget/budget-7/edit');
    });

    it('goes back', async () => {
      await render(<BudgetDetailScreen />);

      lastProps().onBack();

      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('deletes the budget and then returns to the budgets tab', async () => {
      mockMutateAsync.mockResolvedValue(undefined);
      await render(<BudgetDetailScreen />);

      await lastProps().onDelete();

      expect(mockMutateAsync).toHaveBeenCalledWith('budget-7');
      expect(mockRouterReplace).toHaveBeenCalledWith('/(tabs)/budgets');
    });

    it('deletes before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('delete');
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<BudgetDetailScreen />);

      await lastProps().onDelete();

      expect(order).toEqual(['delete', 'replace']);
    });

    it('stays on the screen and rethrows when deleting fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('delete failed'));
      await render(<BudgetDetailScreen />);

      await expect(lastProps().onDelete()).rejects.toThrow('delete failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });
});
