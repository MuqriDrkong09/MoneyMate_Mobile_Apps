import type { ReactNode } from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';

import EditTransactionScreen from '@routes/transaction/[id]/edit';

interface FormProps {
  mode: string;
  title: string;
  initialValues: unknown;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (input: unknown) => Promise<void>;
}

interface DetailState {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: jest.Mock;
}

const mockFormProps: FormProps[] = [];
const mockRefetch = jest.fn();
const mockMutateAsync = jest.fn();
const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockUseTransactionDetail = jest.fn();
const mockUseUpdateTransaction = jest.fn();
let mockParams: Record<string, unknown> = {};
let mockIsPending = false;

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: {
    back: (...args: unknown[]) => mockRouterBack(...args),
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

jest.mock('@/features/transactions/components/TransactionFormScreenView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    TransactionFormScreenView: (props: FormProps) => {
      mockFormProps.push(props);
      return React.createElement(Text, { testID: 'form' }, 'transaction-form-view');
    },
  };
});

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useTransactionDetail: (id: unknown) => mockUseTransactionDetail(id),
  useUpdateTransaction: (id: unknown, updatedAt: unknown) =>
    mockUseUpdateTransaction(id, updatedAt),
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

function lastProps(): FormProps {
  const props = mockFormProps.at(-1);
  if (!props) {
    throw new Error('TransactionFormScreenView was not rendered');
  }
  return props;
}

describe('EditTransactionScreen', () => {
  beforeEach(() => {
    mockFormProps.length = 0;
    mockRefetch.mockReset();
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterReplace.mockReset();
    mockParams = { id: 'tx-7' };
    mockIsPending = false;
    mockUseTransactionDetail.mockReset();
    mockUseTransactionDetail.mockReturnValue(detail());
    mockUseUpdateTransaction.mockReset();
    mockUseUpdateTransaction.mockImplementation(() => ({
      mutateAsync: mockMutateAsync,
      isPending: mockIsPending,
    }));
  });

  it('wraps every state in the protected route gate', async () => {
    const view = await render(<EditTransactionScreen />);

    expect(within(view.getByTestId('gate')).getByTestId('form')).toBeTruthy();
  });

  describe('route id', () => {
    it('loads the transaction and its updater using the route id and current timestamp', async () => {
      await render(<EditTransactionScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith('tx-7');
      expect(mockUseUpdateTransaction).toHaveBeenCalledWith('tx-7', transaction.updated_at);
    });

    it('passes an empty id and no timestamp when the route has no id', async () => {
      mockParams = {};
      mockUseTransactionDetail.mockReturnValue(detail({ data: undefined }));

      await render(<EditTransactionScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith(undefined);
      expect(mockUseUpdateTransaction).toHaveBeenCalledWith('', undefined);
    });

    it('passes a repeated id through unchanged', async () => {
      mockParams = { id: ['tx-1', 'tx-2'] };

      await render(<EditTransactionScreen />);

      expect(mockUseTransactionDetail).toHaveBeenCalledWith(['tx-1', 'tx-2']);
      expect(mockUseUpdateTransaction).toHaveBeenCalledWith(
        ['tx-1', 'tx-2'],
        transaction.updated_at,
      );
    });

    it('passes no timestamp when the loaded transaction has none', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ data: { id: 'tx-7' } }));

      await render(<EditTransactionScreen />);

      expect(mockUseUpdateTransaction).toHaveBeenCalledWith('tx-7', undefined);
    });
  });

  describe('loading', () => {
    it('shows the loading state while the transaction is loading', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('Loading transaction…')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
      expect(view.queryByTestId('error')).toBeNull();
    });

    it('prefers the loading state over an earlier error', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isLoading: true, isError: true, data: undefined, error: new Error('old') }),
      );

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('Loading transaction…')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
    });
  });

  describe('error', () => {
    it('shows the error message when loading failed', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('network down') }),
      );

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('Transaction unavailable')).toBeTruthy();
      expect(view.getByText('network down')).toBeTruthy();
      expect(view.getByText('Retry')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
    });

    it('shows the error even when a previous transaction is still in memory', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, error: new Error('stale') }),
      );

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('stale')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
    });

    it('shows a fallback message when the error has no message', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: null }),
      );

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('This transaction could not be found.')).toBeTruthy();
    });

    it('shows the not-found error when the query succeeds without data', async () => {
      mockUseTransactionDetail.mockReturnValue(detail({ data: undefined }));

      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('This transaction could not be found.')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
    });

    it('refetches the transaction when the user taps retry', async () => {
      mockUseTransactionDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('boom') }),
      );
      const view = await render(<EditTransactionScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRefetch).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });

  describe('edit form', () => {
    it('opens the form in edit mode with the loaded transaction', async () => {
      const view = await render(<EditTransactionScreen />);

      expect(view.getByText('transaction-form-view')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
      expect(view.queryByTestId('loading')).toBeNull();
      expect(lastProps()).toMatchObject({
        mode: 'edit',
        title: 'Edit transaction',
        initialValues: transaction,
      });
    });

    it('is not submitting by default', async () => {
      await render(<EditTransactionScreen />);

      expect(lastProps().isSubmitting).toBe(false);
    });

    it('is submitting while the update mutation is pending', async () => {
      mockIsPending = true;

      await render(<EditTransactionScreen />);

      expect(lastProps().isSubmitting).toBe(true);
    });

    it('goes back on cancel', async () => {
      await render(<EditTransactionScreen />);

      lastProps().onCancel();

      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('updates the transaction and then opens its detail screen', async () => {
      const formInput = { amount: 25 };
      mockMutateAsync.mockResolvedValue(undefined);
      await render(<EditTransactionScreen />);

      await lastProps().onSubmit(formInput);

      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      expect(mockMutateAsync).toHaveBeenCalledWith(formInput);
      expect(mockRouterReplace).toHaveBeenCalledWith('/transaction/tx-7');
    });

    it('updates before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('mutate');
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<EditTransactionScreen />);

      await lastProps().onSubmit({ amount: 1 });

      expect(order).toEqual(['mutate', 'replace']);
    });

    it('stays on the form and rethrows when the update fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('update failed'));
      await render(<EditTransactionScreen />);

      await expect(lastProps().onSubmit({ amount: 1 })).rejects.toThrow('update failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
      expect(mockRouterBack).not.toHaveBeenCalled();
    });
  });
});
