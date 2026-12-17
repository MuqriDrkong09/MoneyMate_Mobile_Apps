import type { ReactNode } from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';

import EditBudgetScreen from '@routes/budget/[id]/edit';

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
const mockUseBudgetDetail = jest.fn();
const mockUseUpdateBudget = jest.fn();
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

jest.mock('@/features/budgets/components/BudgetFormScreenView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    BudgetFormScreenView: (props: FormProps) => {
      mockFormProps.push(props);
      return React.createElement(Text, { testID: 'form' }, 'budget-form-view');
    },
  };
});

jest.mock('@/features/budgets/hooks/useBudgets', () => ({
  useBudgetDetail: (id: unknown) => mockUseBudgetDetail(id),
  useUpdateBudget: (id: unknown) => mockUseUpdateBudget(id),
}));

const budget = { id: 'budget-7', amount: 500, month: '2026-12' };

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

function lastProps(): FormProps {
  const props = mockFormProps.at(-1);
  if (!props) {
    throw new Error('BudgetFormScreenView was not rendered');
  }
  return props;
}

describe('EditBudgetScreen', () => {
  beforeEach(() => {
    mockFormProps.length = 0;
    mockRefetch.mockReset();
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterReplace.mockReset();
    mockParams = { id: 'budget-7' };
    mockIsPending = false;
    mockUseBudgetDetail.mockReset();
    mockUseBudgetDetail.mockReturnValue(detail());
    mockUseUpdateBudget.mockReset();
    mockUseUpdateBudget.mockImplementation(() => ({
      mutateAsync: mockMutateAsync,
      isPending: mockIsPending,
    }));
  });

  it('wraps every state in the protected route gate', async () => {
    const view = await render(<EditBudgetScreen />);

    expect(within(view.getByTestId('gate')).getByTestId('form')).toBeTruthy();
  });

  describe('route id', () => {
    it('loads the budget and its updater using the route id', async () => {
      await render(<EditBudgetScreen />);

      expect(mockUseBudgetDetail).toHaveBeenCalledWith('budget-7');
      expect(mockUseUpdateBudget).toHaveBeenCalledWith('budget-7');
    });

    it('uses the first id when the param is repeated', async () => {
      mockParams = { id: ['budget-1', 'budget-2'] };

      await render(<EditBudgetScreen />);

      expect(mockUseBudgetDetail).toHaveBeenCalledWith('budget-1');
      expect(mockUseUpdateBudget).toHaveBeenCalledWith('budget-1');
    });

    it.each([
      ['missing', {}],
      ['empty', { id: '' }],
      ['an empty array', { id: [] }],
    ])('shows a missing-id error when the id is %s', async (_label, params) => {
      mockParams = params;

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('Budget unavailable')).toBeTruthy();
      expect(view.getByText('Missing budget id in the route.')).toBeTruthy();
      expect(view.getByText('Back to budgets')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
      expect(mockUseBudgetDetail).toHaveBeenCalledWith(undefined);
      expect(mockUseUpdateBudget).toHaveBeenCalledWith('');
    });

    it('sends the user back to the budgets tab from the missing-id error', async () => {
      mockParams = {};
      const view = await render(<EditBudgetScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRouterReplace).toHaveBeenCalledWith('/(tabs)/budgets');
      expect(mockRefetch).not.toHaveBeenCalled();
    });
  });

  describe('loading', () => {
    it('shows the loading state while the budget is loading', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isLoading: true, data: undefined }));

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('Loading budget…')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
      expect(view.queryByTestId('error')).toBeNull();
    });
  });

  describe('error', () => {
    it('shows the error message when loading failed', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('network down') }),
      );

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('Budget unavailable')).toBeTruthy();
      expect(view.getByText('network down')).toBeTruthy();
      expect(view.getByText('Retry')).toBeTruthy();
      expect(view.getByTestId('screen')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
    });

    it('shows a fallback message when the error has no message', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ isError: true, data: undefined, error: null }));

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('This budget could not be found.')).toBeTruthy();
    });

    it('shows the not-found error when the query succeeds without data', async () => {
      mockUseBudgetDetail.mockReturnValue(detail({ data: undefined }));

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('This budget could not be found.')).toBeTruthy();
      expect(view.queryByTestId('form')).toBeNull();
    });

    it('refetches the budget when the user taps retry', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isError: true, data: undefined, error: new Error('boom') }),
      );
      const view = await render(<EditBudgetScreen />);

      await fireEvent.press(view.getByTestId('retry'));

      expect(mockRefetch).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('prefers the loading state over an earlier error', async () => {
      mockUseBudgetDetail.mockReturnValue(
        detail({ isLoading: true, isError: true, data: undefined, error: new Error('old') }),
      );

      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('Loading budget…')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
    });
  });

  describe('edit form', () => {
    it('opens the form in edit mode with the loaded budget', async () => {
      const view = await render(<EditBudgetScreen />);

      expect(view.getByText('budget-form-view')).toBeTruthy();
      expect(view.queryByTestId('error')).toBeNull();
      expect(view.queryByTestId('loading')).toBeNull();
      expect(lastProps()).toMatchObject({
        mode: 'edit',
        title: 'Edit budget',
        initialValues: budget,
      });
    });

    it('is not submitting by default', async () => {
      await render(<EditBudgetScreen />);

      expect(lastProps().isSubmitting).toBe(false);
    });

    it('is submitting while the update mutation is pending', async () => {
      mockIsPending = true;

      await render(<EditBudgetScreen />);

      expect(lastProps().isSubmitting).toBe(true);
    });

    it('goes back on cancel', async () => {
      await render(<EditBudgetScreen />);

      lastProps().onCancel();

      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it('updates the budget and then opens its detail screen', async () => {
      const input = { amount: 750 };
      mockMutateAsync.mockResolvedValue(undefined);
      await render(<EditBudgetScreen />);

      await lastProps().onSubmit(input);

      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      expect(mockMutateAsync).toHaveBeenCalledWith(input);
      expect(mockRouterReplace).toHaveBeenCalledWith('/budget/budget-7');
    });

    it('updates before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('mutate');
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<EditBudgetScreen />);

      await lastProps().onSubmit({ amount: 1 });

      expect(order).toEqual(['mutate', 'replace']);
    });

    it('stays on the form and rethrows when the update fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('update failed'));
      await render(<EditBudgetScreen />);

      await expect(lastProps().onSubmit({ amount: 1 })).rejects.toThrow('update failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
      expect(mockRouterBack).not.toHaveBeenCalled();
    });
  });
});
