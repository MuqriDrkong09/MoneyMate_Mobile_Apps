import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import NewBudgetScreen from '@routes/budget/new';

interface FormProps {
  mode: string;
  title: string;
  defaultMonth: string;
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

jest.mock('@/features/budgets/components/BudgetFormScreenView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    BudgetFormScreenView: (props: FormProps) => {
      mockFormProps.push(props);
      return React.createElement(Text, null, 'budget-form-view');
    },
  };
});

jest.mock('@/features/budgets/hooks/useBudgets', () => ({
  useCreateBudget: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsPending }),
}));

function lastProps(): FormProps {
  const props = mockFormProps.at(-1);
  if (!props) {
    throw new Error('BudgetFormScreenView was not rendered');
  }
  return props;
}

describe('NewBudgetScreen', () => {
  beforeEach(() => {
    mockFormProps.length = 0;
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockRouterReplace.mockReset();
    mockParams = {};
    mockIsPending = false;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the budget form inside the protected route gate', async () => {
    const view = await render(<NewBudgetScreen />);

    expect(within(view.getByTestId('gate')).getByText('budget-form-view')).toBeTruthy();
  });

  it('opens the form in create mode with the create title', async () => {
    await render(<NewBudgetScreen />);

    expect(lastProps()).toMatchObject({ mode: 'create', title: 'Create budget' });
  });

  describe('default month', () => {
    it('uses a valid month from the route params', async () => {
      mockParams = { month: '2027-03' };

      await render(<NewBudgetScreen />);

      expect(lastProps().defaultMonth).toBe('2027-03');
    });

    it.each([
      ['a full date', '2027-03-15'],
      ['a month without zero padding', '2027-3'],
      ['text', 'march'],
      ['an empty string', ''],
      ['trailing characters', '2027-03x'],
      ['leading characters', 'x2027-03'],
    ])('ignores %s and uses the current month', async (_label, month) => {
      jest.useFakeTimers({
        now: new Date(2026, 11, 17, 12),
        doNotFake: [
          'nextTick',
          'queueMicrotask',
          'setImmediate',
          'clearImmediate',
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'performance',
          'hrtime',
          'requestAnimationFrame',
          'cancelAnimationFrame',
          'requestIdleCallback',
          'cancelIdleCallback',
        ],
      });
      mockParams = { month };

      await render(<NewBudgetScreen />);

      expect(lastProps().defaultMonth).toBe('2026-12');
    });

    it('uses the current month when no month param is given', async () => {
      jest.useFakeTimers({
        now: new Date(2026, 11, 17, 12),
        doNotFake: [
          'nextTick',
          'queueMicrotask',
          'setImmediate',
          'clearImmediate',
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'performance',
          'hrtime',
          'requestAnimationFrame',
          'cancelAnimationFrame',
          'requestIdleCallback',
          'cancelIdleCallback',
        ],
      });

      await render(<NewBudgetScreen />);

      expect(lastProps().defaultMonth).toBe('2026-12');
    });

    it('ignores a repeated month param (array) and uses the current month', async () => {
      mockParams = { month: ['2027-03', '2027-04'] };

      await render(<NewBudgetScreen />);

      expect(lastProps().defaultMonth).toMatch(/^\d{4}-\d{2}$/);
      expect(lastProps().defaultMonth).not.toBe('2027-03');
    });
  });

  describe('submitting state', () => {
    it('is not submitting by default', async () => {
      await render(<NewBudgetScreen />);

      expect(lastProps().isSubmitting).toBe(false);
    });

    it('is submitting while the create mutation is pending', async () => {
      mockIsPending = true;

      await render(<NewBudgetScreen />);

      expect(lastProps().isSubmitting).toBe(true);
    });
  });

  describe('cancel', () => {
    it('goes back', async () => {
      await render(<NewBudgetScreen />);

      lastProps().onCancel();

      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });
  });

  describe('submit', () => {
    const input = { category_id: 'cat-1', amount: 500, month: '2026-12' };

    it('creates the budget and then opens its detail screen', async () => {
      mockMutateAsync.mockResolvedValue({ id: 'budget-42' });
      await render(<NewBudgetScreen />);

      await lastProps().onSubmit(input);

      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      expect(mockMutateAsync).toHaveBeenCalledWith(input);
      expect(mockRouterReplace).toHaveBeenCalledTimes(1);
      expect(mockRouterReplace).toHaveBeenCalledWith('/budget/budget-42');
    });

    it('creates before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('mutate');
        return { id: 'budget-1' };
      });
      mockRouterReplace.mockImplementation(() => {
        order.push('replace');
      });
      await render(<NewBudgetScreen />);

      await lastProps().onSubmit(input);

      expect(order).toEqual(['mutate', 'replace']);
    });

    it('stays on the form and rethrows when creating fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('insert failed'));
      await render(<NewBudgetScreen />);

      await expect(lastProps().onSubmit(input)).rejects.toThrow('insert failed');

      expect(mockRouterReplace).not.toHaveBeenCalled();
      expect(mockRouterBack).not.toHaveBeenCalled();
    });
  });
});
