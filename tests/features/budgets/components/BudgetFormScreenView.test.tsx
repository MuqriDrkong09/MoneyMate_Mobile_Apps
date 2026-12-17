import type { ReactNode } from 'react';
import { Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { BudgetFormScreenView } from '@/features/budgets/components/BudgetFormScreenView';
import type { CreateBudgetInput, MoneyBudget } from '@/features/budgets/types';
import { spacing } from '@/theme';

const input: CreateBudgetInput = {
  category_id: 'cat-food',
  budget_amount: 100,
  month: '2026-12',
};

const mockScreen: { current: { scrollable?: boolean } | null } = { current: null };
const mockKeyboard: { current: { behavior?: string; style?: unknown } | null } = {
  current: null,
};
const mockForm: {
  current: {
    mode?: 'create' | 'edit';
    initialValues?: MoneyBudget;
    defaultMonth?: string;
    isSubmitting?: boolean;
    onCancel?: () => void;
    onSubmit?: (value: CreateBudgetInput) => Promise<void>;
  } | null;
} = { current: null };
const mockSnackbars: {
  visible: boolean;
  duration?: number;
  children?: string | null;
  onDismiss?: () => void;
}[] = [];

jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  function MockKeyboardAvoidingView({
    children,
    behavior,
    style,
  }: {
    children?: ReactNode;
    behavior?: string;
    style?: unknown;
  }) {
    mockKeyboard.current = { behavior, style };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { View } = require('react-native');
    return React.createElement(View, { style, testID: 'keyboard-avoiding' }, children);
  }

  return { __esModule: true, default: MockKeyboardAvoidingView };
});

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    Screen: ({ children, scrollable }: { children?: ReactNode; scrollable?: boolean }) => {
      mockScreen.current = { scrollable };
      return React.createElement(View, { testID: 'screen' }, children);
    },
  };
});

jest.mock('@/features/budgets/components/BudgetForm', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');

  return {
    BudgetForm: (props: {
      mode: 'create' | 'edit';
      initialValues?: MoneyBudget;
      defaultMonth?: string;
      isSubmitting?: boolean;
      onCancel: () => void;
      onSubmit: (value: CreateBudgetInput) => Promise<void>;
    }) => {
      mockForm.current = props;
      return React.createElement(
        React.Fragment,
        null,
        React.createElement(
          Pressable,
          {
            accessibilityLabel: 'Submit budget',
            onPress: () => props.onSubmit(input),
          },
          React.createElement(Text, null, 'Submit budget'),
        ),
        React.createElement(
          Pressable,
          { accessibilityLabel: 'Cancel budget', onPress: props.onCancel },
          React.createElement(Text, null, 'Cancel budget'),
        ),
      );
    },
  };
});

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    Snackbar: ({
      children,
      visible,
      onDismiss,
      duration,
    }: {
      children?: string | null;
      visible: boolean;
      onDismiss?: () => void;
      duration?: number;
    }) => {
      mockSnackbars.push({ visible, duration, children, onDismiss });
      if (!visible) {
        return null;
      }
      return React.createElement(
        Pressable,
        { accessibilityLabel: `Dismiss ${children}`, onPress: onDismiss },
        React.createElement(Text, null, children),
      );
    },
  };
});

const originalOs = Platform.OS;

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function budget(overrides: Partial<MoneyBudget> = {}): MoneyBudget {
  return {
    id: 'b1',
    user_id: 'u',
    category_id: 'cat-food',
    budget_amount: 250.5,
    month: '2026-06',
    year: 2026,
    created_at: '2026-06-01T00:00:00.000Z',
    updated_at: '2026-06-01T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'cart-outline',
    ...overrides,
  };
}

async function renderScreen(
  overrides: Partial<{
    mode: 'create' | 'edit';
    title: string;
    initialValues: MoneyBudget;
    defaultMonth: string;
    isSubmitting: boolean;
    onSubmit: (value: CreateBudgetInput) => Promise<void>;
    onCancel: () => void;
  }> = {},
) {
  const props = {
    mode: 'create' as const,
    title: 'New budget',
    onSubmit: jest.fn<Promise<void>, [CreateBudgetInput]>().mockResolvedValue(undefined),
    onCancel: jest.fn(),
    ...overrides,
  };
  const view = await render(
    <PaperProvider>
      <BudgetFormScreenView {...props} />
    </PaperProvider>,
  );
  return { ...view, props };
}

describe('BudgetFormScreenView', () => {
  beforeEach(() => {
    mockScreen.current = null;
    mockKeyboard.current = null;
    mockForm.current = null;
    mockSnackbars.length = 0;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('lays out a scrollable form and forwards its props', async () => {
    const initialValues = budget();
    const { getByText, props } = await renderScreen({
      mode: 'edit',
      title: 'Edit budget',
      initialValues,
      defaultMonth: '2026-08',
      isSubmitting: true,
    });

    expect(getByText('Edit budget')).toBeTruthy();
    expect(flatten(getByText('Edit budget').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.xl }),
    );
    expect(flatten(mockKeyboard.current?.style)).toEqual(expect.objectContaining({ flex: 1 }));
    expect(mockKeyboard.current?.behavior).toBe('padding');
    expect(mockScreen.current?.scrollable).toBe(true);
    expect(mockForm.current).toEqual(
      expect.objectContaining({
        mode: 'edit',
        initialValues,
        defaultMonth: '2026-08',
        isSubmitting: true,
        onCancel: props.onCancel,
      }),
    );
    expect(mockSnackbars.at(-1)).toEqual(
      expect.objectContaining({ visible: false, duration: 4000, children: null }),
    );

    await fireEvent.press(getByText('Cancel budget'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it('does not add keyboard padding outside iOS', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
    const { getByText } = await renderScreen({ title: 'New budget' });

    expect(mockKeyboard.current?.behavior).toBeUndefined();
    expect(getByText('New budget')).toBeTruthy();
  });

  it('saves the form and keeps the error hidden', async () => {
    const { getByLabelText, props, queryByLabelText } = await renderScreen();

    await fireEvent.press(getByLabelText('Submit budget'));

    expect(props.onSubmit).toHaveBeenCalledWith(input);
    expect(queryByLabelText('Dismiss Unable to save budget.')).toBeNull();
    expect(mockSnackbars.at(-1)?.visible).toBe(false);
  });

  it.each<[string, unknown, string]>([
    ['an error message', new Error('Category already budgeted'), 'Category already budgeted'],
    ['a blank error', new Error('   '), 'Unable to save budget.'],
    ['a non-error', { code: 'X' }, 'Unable to save budget.'],
  ])('shows the save failure for %s', async (_label, error, message) => {
    const { getByText, getByLabelText } = await renderScreen({
      onSubmit: jest.fn().mockRejectedValue(error),
    });

    await fireEvent.press(getByLabelText('Submit budget'));

    expect(getByText(message)).toBeTruthy();
    expect(mockSnackbars.at(-1)).toEqual(
      expect.objectContaining({ visible: true, duration: 4000, children: message }),
    );
  });

  it('clears a save error when the snackbar closes or the next save succeeds', async () => {
    const onSubmit = jest
      .fn<Promise<void>, [CreateBudgetInput]>()
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValueOnce(undefined);
    const { getByText, getByLabelText, queryByText } = await renderScreen({ onSubmit });

    await fireEvent.press(getByLabelText('Submit budget'));
    expect(getByText('Network request failed')).toBeTruthy();

    await fireEvent.press(getByLabelText('Dismiss Network request failed'));
    await waitFor(() => {
      expect(queryByText('Network request failed')).toBeNull();
    });

    await fireEvent.press(getByLabelText('Submit budget'));
    expect(getByText('Network request failed')).toBeTruthy();

    await fireEvent.press(getByLabelText('Submit budget'));
    await waitFor(() => {
      expect(queryByText('Network request failed')).toBeNull();
    });
    expect(onSubmit).toHaveBeenCalledTimes(3);
    expect(mockSnackbars.at(-1)?.visible).toBe(false);
  });
});
