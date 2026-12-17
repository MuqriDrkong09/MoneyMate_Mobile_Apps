import type { ReactNode } from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';

import NewRecurringScreen from '@routes/recurring/new';
import { AppError } from '@/utils/errors';
import { spacing } from '@/theme';

interface FormProps {
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (input: unknown) => Promise<void>;
}

const mockFormProps: FormProps[] = [];
const mockScreenProps: Array<{ scrollable?: boolean }> = [];
const mockMutateAsync = jest.fn();
const mockRouterBack = jest.fn();
let mockIsPending = false;

jest.mock('expo-router', () => ({
  router: { back: (...args: unknown[]) => mockRouterBack(...args) },
}));

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');
  return {
    ...jest.requireActual('react-native-paper'),
    Text: ({ children, style }: { children: ReactNode; style?: unknown }) =>
      React.createElement(Text, { testID: 'heading', style }, children),
    Snackbar: ({
      visible,
      onDismiss,
      children,
    }: {
      visible: boolean;
      onDismiss: () => void;
      children: ReactNode;
    }) =>
      visible
        ? React.createElement(
            View,
            { testID: 'snackbar' },
            React.createElement(Text, null, children),
            React.createElement(Pressable, { onPress: onDismiss, testID: 'snackbar-dismiss' }),
          )
        : null,
  };
});

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return {
    Screen: ({ children, scrollable }: { children: ReactNode; scrollable?: boolean }) => {
      mockScreenProps.push({ scrollable });
      return React.createElement(View, { testID: 'screen' }, children);
    },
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

jest.mock('@/features/recurring/components/RecurringForm', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    RecurringForm: (props: FormProps) => {
      mockFormProps.push(props);
      return React.createElement(Text, { testID: 'form' }, 'recurring-form');
    },
  };
});

jest.mock('@/features/recurring/hooks/useRecurring', () => ({
  useSaveRecurring: () => ({ mutateAsync: mockMutateAsync, isPending: mockIsPending }),
}));

function lastProps(): FormProps {
  const props = mockFormProps.at(-1);
  if (!props) {
    throw new Error('RecurringForm was not rendered');
  }
  return props;
}

async function submit(input: unknown = { title: 'Rent' }) {
  await act(async () => {
    await lastProps().onSubmit(input);
  });
}

describe('NewRecurringScreen', () => {
  beforeEach(() => {
    mockFormProps.length = 0;
    mockScreenProps.length = 0;
    mockMutateAsync.mockReset();
    mockRouterBack.mockReset();
    mockIsPending = false;
  });

  it('renders the form inside a scrollable screen inside the protected route gate', async () => {
    const view = await render(<NewRecurringScreen />);

    const gate = within(view.getByTestId('gate'));
    expect(gate.getByTestId('screen')).toBeTruthy();
    expect(within(gate.getByTestId('screen')).getByTestId('form')).toBeTruthy();
    expect(mockScreenProps.at(-1)).toEqual({ scrollable: true });
  });

  it('shows the "Add recurring" heading with spacing below it', async () => {
    const view = await render(<NewRecurringScreen />);

    const heading = view.getByTestId('heading');
    expect(heading).toHaveTextContent('Add recurring');
    expect(heading).toHaveStyle({ marginBottom: spacing.lg });
  });

  it('does not show an error message at first', async () => {
    const view = await render(<NewRecurringScreen />);

    expect(view.queryByTestId('snackbar')).toBeNull();
  });

  describe('submitting state', () => {
    it('is not submitting by default', async () => {
      await render(<NewRecurringScreen />);

      expect(lastProps().isSubmitting).toBe(false);
    });

    it('is submitting while the save mutation is pending', async () => {
      mockIsPending = true;

      await render(<NewRecurringScreen />);

      expect(lastProps().isSubmitting).toBe(true);
    });
  });

  it('goes back on cancel', async () => {
    await render(<NewRecurringScreen />);

    lastProps().onCancel();

    expect(mockRouterBack).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  describe('submit', () => {
    it('saves the recurring transaction and then goes back', async () => {
      const input = { title: 'Rent', amount: 1200 };
      mockMutateAsync.mockResolvedValue(undefined);
      const view = await render(<NewRecurringScreen />);

      await submit(input);

      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
      expect(mockMutateAsync).toHaveBeenCalledWith(input);
      expect(mockRouterBack).toHaveBeenCalledTimes(1);
      expect(view.queryByTestId('snackbar')).toBeNull();
    });

    it('saves before it navigates', async () => {
      const order: string[] = [];
      mockMutateAsync.mockImplementation(async () => {
        order.push('save');
      });
      mockRouterBack.mockImplementation(() => {
        order.push('back');
      });
      await render(<NewRecurringScreen />);

      await submit();

      expect(order).toEqual(['save', 'back']);
    });

    it('stays on the form and shows the error message when saving fails', async () => {
      mockMutateAsync.mockRejectedValue(new Error('insert failed'));
      const view = await render(<NewRecurringScreen />);

      await submit();

      expect(mockRouterBack).not.toHaveBeenCalled();
      expect(within(view.getByTestId('snackbar')).getByText('insert failed')).toBeTruthy();
    });

    it('shows the message from an AppError', async () => {
      mockMutateAsync.mockRejectedValue(new AppError('Amount must be positive'));
      const view = await render(<NewRecurringScreen />);

      await submit();

      expect(view.getByText('Amount must be positive')).toBeTruthy();
    });

    it('shows a fallback message when the error has no usable message', async () => {
      mockMutateAsync.mockRejectedValue(null);
      const view = await render(<NewRecurringScreen />);

      await submit();

      expect(view.getByText('Unable to save recurring transaction.')).toBeTruthy();
      expect(mockRouterBack).not.toHaveBeenCalled();
    });

    it('hides the error message when it is dismissed', async () => {
      mockMutateAsync.mockRejectedValue(new Error('insert failed'));
      const view = await render(<NewRecurringScreen />);
      await submit();
      expect(view.getByTestId('snackbar')).toBeTruthy();

      await fireEvent.press(view.getByTestId('snackbar-dismiss'));

      expect(view.queryByTestId('snackbar')).toBeNull();
    });

    it('replaces an old error with the newest one on a second failed attempt', async () => {
      mockMutateAsync
        .mockRejectedValueOnce(new Error('first failure'))
        .mockRejectedValueOnce(new Error('second failure'));
      const view = await render(<NewRecurringScreen />);

      await submit();
      expect(view.getByText('first failure')).toBeTruthy();

      await submit();
      expect(view.getByText('second failure')).toBeTruthy();
      expect(view.queryByText('first failure')).toBeNull();
    });
  });
});
