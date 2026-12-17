import type { ReactNode } from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';

import TransactionDetailScreen from '@routes/transaction/[id]/index';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

interface DetailsProps {
  transaction: unknown;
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
const mockUseTransactionDetail = jest.fn();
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
    }: {
      title: string;
      message: string;
      onRetry: () => void;
    }) =>
      React.createElement(
        View,
        { testID: 'error' },
        React.createElement(Text, null, title),
        React.createElement(Text, null, message),
        React.createElement(
          Pressable,
          { onPress: onRetry, testID: 'retry' },
          React.createElement(Text, null, 'Retry'),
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

jest.mock('@/features/transactions/components/TransactionDetailsView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    TransactionDetailsView: (props: DetailsProps) => {
      mockDetailsProps.push(props);
      return React.createElement(Text, { testID: 'details' }, 'transaction-details-view');
    },
  };
});

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useTransactionDetail: (id: unknown) => mockUseTransactionDetail(id),
  useDeleteTransaction: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsDeleting }),
}));

const transaction = {
  id: 'tx-7',
  title: 'Lunch',
  amount: 18,
  updated_at: '2026-12-16T12:00:00.000Z',
};

function detail(overrides: Partial<DetailState> = {}): DetailState {
  return {
    data: transaction,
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
    throw new Error('TransactionDetailsView was not rendered');
  }
  return props;
}

describe('TransactionDetailScreen', () => {
  beforeEach(() => {
    mockDetailsProps.length = 0;
    mockRefetch.mockReset();
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterPush.mockReset();
    mockRouterReplace.mockReset();
    mockParams = { id: 'tx-7' };
    mockIsDeleting = false;
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
    mockUseTransactionDetail.mockReset();
    mockUseTransactionDetail.mockReturnValue(detail());
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('wraps the screen in the protected route gate', async () => {
    const view = await render(<TransactionDetailScreen />);

    expect(within(view.getByTestId('gate')).getByTestId('details')).toBeTruthy();
  });

  describe('route id', () => {
    it('loads the transaction by the route id', async () => {
      await render(<TransactionDetailScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith('tx-7');
    });

    it('passes a repeated id through unchanged', async () => {
      mockParams = { id: ['tx-1', 'tx-2'] };

      await render(<TransactionDetailScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith(['tx-1', 'tx-2']);
    });

    it('loads with no id when the route has none', async () => {
      mockParams = {};

      await render(<TransactionDetailScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith(undefined);
    });
  });

  describe('loading', () => {
    it('shows the loading state while the transaction is loading', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('Loading transaction…')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
      expect(view.queryByTestId('error')).toBeNull();
    });

    it('prefers the loading state over an earlier error', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isLoading: true, isError: true, data: undefined, error: new Error('old') }),
      );

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('Loading transaction…')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
    });
  });

  describe('error', () => {
    it('shows the error message when loading failed', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('network down') }),
      );

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('Transaction unavailable')).toBeTruthy();
      expect(view.getByText('network down')).toBeTruthy();
      expect(view.getByText('Retry')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('shows the error even when a previous transaction is still in memory', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, error: new Error('stale') }),
      );

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('stale')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('shows a fallback message when the error has no message', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: null }),
      );

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('This transaction could not be found.')).toBeTruthy();
    });

    it('shows the not-found error when the query succeeds without data', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ data: undefined }));

      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('This transaction could not be found.')).toBeTruthy();
      expect(view.queryByTestId('details')).toBeNull();
    });

    it('refetches the transaction when the user taps retry', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('boom') }),
      );
      const view = await render(<TransactionDetailScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRefetch).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });

  describe('details view', () => {
    it('shows the transaction with the store currency', async () => {
      const view = await render(<TransactionDetailScreen />);

      expect(view.getByText('transaction-details-view')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
      expect(view.queryByTestId('loading')).toBeNull();
      expect(lastProps()).toMatchObject({
        transaction,
        currency: DEFAULT_CURRENCY,
        isDeleting: false,
      });
    });

    it('uses the currency from the app store', async () => {
      useAppStore.setState({ currency: 'USD' as never });

      await render(<TransactionDetailScreen />);

      expect(lastProps().currency).toBe('USD');
    });

    it('shows deleting while the delete mutation is pending', async () => {
      mockIsDeleting = true;

      await render(<TransactionDetailScreen />);

      expect(lastProps().isDeleting).toBe(true);
    });

    it('opens the edit screen for this transaction', async () => {
      await render(<TransactionDetailScreen />);

      lastProps().onEdit();

      expect(mockRouterPush).toHaveBeenCalledWith('/transaction/tx-7/edit');
    });

    it('goes back', async () => {
      await render(<TransactionDetailScreen />);

      lastProps().onBack();

      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('deletes the transaction with its current timestamp and returns to the list', async () => {
      mockMutateAsync.mockResolvedValue(undefined);
      await render(<TransactionDetailScreen />);

      await lastProps().onDelete();

      expect(mockMutateAsync).toHaveBeenCalledWith({
        id: 'tx-7',
        expectedUpdatedAt: transaction.updated_at,
      });
      expect(mockRouterReplace).toHaveBeenCalledWith('/(tabs)/transactions');
    });

    it('sends no timestamp when the loaded transaction has none', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ data: { id: 'tx-7' } }));
      mockMutateAsync.mockResolvedValue(undefined);
      await render(<TransactionDetailScreen />);

      await lastProps().onDelete();

      expect(mockMutateAsync).toHaveBeenCalledWith({
        id: 'tx-7',
        expectedUpdatedAt: undefined,
      });
    });

    it('deletes before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('delete');
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<TransactionDetailScreen />);

      await lastProps().onDelete();

      expect(order).toEqual(['delete', 'replace']);
    });

    it('stays on the screen and rethrows when deleting fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('delete failed'));
      await render(<TransactionDetailScreen />);

      await expect(lastProps().onDelete()).rejects.toThrow('delete failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('refuses to delete when the route has no id', async () => {
      mockParams = {};
      await render(<TransactionDetailScreen />);

      await expect(lastProps().onDelete()).rejects.toThrow('Missing transaction id.');

      expect(mockMutateAsync).not.toHaveBeenCalled();
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('refuses to delete when the route id is empty', async () => {
      mockParams = { id: '' };
      await render(<TransactionDetailScreen />);

      await expect(lastProps().onDelete()).rejects.toThrow('Missing transaction id.');

      expect(mockMutateAsync).not.toHaveBeenCalled();
    });
  });
});
