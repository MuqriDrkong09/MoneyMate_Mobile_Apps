import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import NewTransactionScreen from '@routes/transaction/new';

interface FormProps {
  mode: string;
  title: string;
  defaultType: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (input: unknown) => Promise<void>;
}

const mockFormProps: FormProps[] = [];
const mockMutateAsync = jest.fn();
const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
let mockParams: Record<string, unknown> = {};
let mockIsPending = false;

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: {
    back: (...args: unknown[]) => mockRouterBack(...args),
    replace: (...args: unknown[]) => mockRouterReplace(...args),
  },
}));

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
      return React.createElement(Text, null, 'transaction-form-view');
    },
  };
});

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useCreateTransaction: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsPending }),
}));

function lastProps(): FormProps {
  const props = mockFormProps.at(-1);
  if (!props) {
    throw new Error('TransactionFormScreenView was not rendered');
  }
  return props;
}

describe('NewTransactionScreen', () => {
  beforeEach(() => {
    mockFormProps.length = 0;
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterReplace.mockReset();
    mockParams = {};
    mockIsPending = false;
  });

  it('renders the transaction form inside the protected route gate', async () => {
    const view = await render(<NewTransactionScreen />);

    expect(within(view.getByTestId('gate')).getByText('transaction-form-view')).toBeTruthy();
  });

  it('opens the form in create mode with the add title', async () => {
    await render(<NewTransactionScreen />);

    expect(lastProps()).toMatchObject({ mode: 'create', title: 'Add transaction' });
  });

  describe('default type', () => {
    it('uses income when the route asks for it', async () => {
      mockParams = { type: 'income' };

      await render(<NewTransactionScreen />);

      expect(lastProps().defaultType).toBe('income');
    });

    it.each([
      ['missing', {}],
      ['expense', { type: 'expense' }],
      ['a different word', { type: 'transfer' }],
      ['a different case', { type: 'Income' }],
      ['an empty string', { type: '' }],
      ['a repeated param', { type: ['income', 'expense'] }],
    ])('defaults to expense when the type is %s', async (_label, params) => {
      mockParams = params;

      await render(<NewTransactionScreen />);

      expect(lastProps().defaultType).toBe('expense');
    });
  });

  describe('submitting state', () => {
    it('is not submitting by default', async () => {
      await render(<NewTransactionScreen />);

      expect(lastProps().isSubmitting).toBe(false);
    });

    it('is submitting while the create mutation is pending', async () => {
      mockIsPending = true;

      await render(<NewTransactionScreen />);

      expect(lastProps().isSubmitting).toBe(true);
    });
  });

  it('goes back on cancel', async () => {
    await render(<NewTransactionScreen />);

    lastProps().onCancel();

    expect(mockRouterBack).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  describe('submit', () => {
    const formInput = { title: 'Lunch', amount: 18, type: 'expense' };

    it('creates the transaction and then opens its detail screen', async () => {
      mockMutateAsync.mockResolvedValue({ id: 'tx-42' });
      await render(<NewTransactionScreen />);

      await lastProps().onSubmit(formInput);

      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      expect(mockMutateAsync).toHaveBeenCalledWith(formInput);
      expect(mockRouterReplace).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).toHaveBeenCalledWith('/transaction/tx-42');
    });

    it('creates before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('mutate');
        return { id: 'tx-1' };
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<NewTransactionScreen />);

      await lastProps().onSubmit(formInput);

      expect(order).toEqual(['mutate', 'replace']);
    });

    it('stays on the form and rethrows when creating fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('insert failed'));
      await render(<NewTransactionScreen />);

      await expect(lastProps().onSubmit(formInput)).rejects.toThrow('insert failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
      expect(mockRouterBack).not.toHaveBeenCalled();
    });
  });
});
