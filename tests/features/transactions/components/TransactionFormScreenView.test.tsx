import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TransactionFormScreenView } from '@/features/transactions/components/TransactionFormScreenView';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  MoneyTransactionType,
} from '@/features/transactions/types';
import { spacing } from '@/theme';
import { AppError } from '@/utils/errors';

type FormProps = {
  mode: 'create' | 'edit';
  initialValues?: MoneyTransaction;
  defaultType?: MoneyTransactionType;
  isSubmitting?: boolean;
  onCancel: () => void;
  onSubmit: (input: CreateTransactionInput) => Promise<void>;
};

type SnackbarProps = {
  visible: boolean;
  onDismiss: () => void;
  duration?: number;
  children?: ReactNode;
};

const mockForm: { current: FormProps | null } = { current: null };
const mockSnackbar: { current: SnackbarProps | null } = { current: null };

jest.mock('@/features/transactions/components/TransactionForm', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');

  return {
    TransactionForm: (props: FormProps) => {
      mockForm.current = props;
      return React.createElement(
        Pressable,
        {
          accessibilityLabel: 'Submit transaction form',
          onPress: () => {
            void props.onSubmit(savedInput);
          },
        },
        React.createElement(Text, null, props.mode),
      );
    },
  };
});

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    Snackbar: (props: SnackbarProps) => {
      mockSnackbar.current = props;
      if (!props.visible) {
        return null;
      }
      return React.createElement(Text, null, props.children);
    },
  };
});

const savedInput: CreateTransactionInput = {
  title: 'Coffee',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  description: null,
  transaction_date: '2026-12-12',
  payment_method: 'card',
};

const safeArea = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function transaction(): MoneyTransaction {
  return {
    id: 'tx-1',
    user_id: 'user-1',
    title: 'Coffee',
    amount: 12.5,
    type: 'expense',
    category_id: 'cat-food',
    description: null,
    transaction_date: '2026-12-12',
    payment_method: 'card',
    created_at: '2026-12-12T00:00:00.000Z',
    updated_at: '2026-12-12T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'coffee-outline',
  };
}

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function watchAvoidingBehavior() {
  const original = KeyboardAvoidingView.prototype.render;
  const behaviors: Array<string | undefined> = [];
  jest.spyOn(KeyboardAvoidingView.prototype, 'render').mockImplementation(function (this: {
    props: { behavior?: string };
  }) {
    behaviors.push(this.props.behavior);
    return original.apply(this);
  });
  return behaviors;
}

function screen(
  overrides: Partial<{
    mode: 'create' | 'edit';
    title: string;
    initialValues: MoneyTransaction;
    defaultType: MoneyTransactionType;
    isSubmitting: boolean;
    onSubmit: (input: CreateTransactionInput) => Promise<void>;
    onCancel: () => void;
  }> = {},
) {
  const onSubmit = jest.fn<Promise<void>, [CreateTransactionInput]>().mockResolvedValue(undefined);
  const props = {
    mode: 'create' as const,
    title: 'New transaction',
    onSubmit,
    onCancel: jest.fn(),
    ...overrides,
  };
  const view = render(
    <SafeAreaProvider initialMetrics={safeArea}>
      <PaperProvider>
        <TransactionFormScreenView {...props} />
      </PaperProvider>
    </SafeAreaProvider>,
  );
  return view.then((rendered) => ({
    view: rendered,
    props: { ...props, onSubmit: props.onSubmit as typeof onSubmit },
  }));
}

describe('TransactionFormScreenView', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    mockForm.current = null;
    mockSnackbar.current = null;
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', originalOS);
    jest.restoreAllMocks();
  });

  it('shows the title and passes the form props through on iOS', async () => {
    const behaviors = watchAvoidingBehavior();
    const initialValues = transaction();
    const { view, props } = await screen({
      mode: 'edit',
      initialValues,
      defaultType: 'income',
      isSubmitting: true,
    });

    expect(view.getByText('New transaction')).toBeTruthy();
    expect(flatten(view.getByText('New transaction').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.xl }),
    );
    expect(behaviors.at(-1)).toBe('padding');
    expect(mockForm.current).toEqual(
      expect.objectContaining({
        mode: 'edit',
        initialValues,
        defaultType: 'income',
        isSubmitting: true,
        onCancel: props.onCancel,
      }),
    );
    expect(mockSnackbar.current).toEqual(
      expect.objectContaining({ visible: false, duration: 4000, children: null }),
    );

    mockForm.current?.onCancel();
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it('does not pad the screen when it is not running on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const behaviors = watchAvoidingBehavior();
    const { view } = await screen();

    expect(view.getByText('New transaction')).toBeTruthy();
    expect(behaviors.at(-1)).toBeUndefined();
  });

  it('saves a transaction and clears a previous error', async () => {
    const { view, props } = await screen();
    props.onSubmit.mockRejectedValueOnce(new AppError('Amount is locked.'));

    await fireEvent.press(view.getByLabelText('Submit transaction form'));
    expect(await view.findByText('Amount is locked.')).toBeTruthy();
    expect(mockSnackbar.current?.visible).toBe(true);

    props.onSubmit.mockResolvedValueOnce(undefined);
    await fireEvent.press(view.getByLabelText('Submit transaction form'));

    expect(props.onSubmit).toHaveBeenLastCalledWith(savedInput);
    expect(view.queryByText('Amount is locked.')).toBeNull();
    expect(mockSnackbar.current).toEqual(
      expect.objectContaining({ visible: false, children: null }),
    );
  });

  it('shows the save error and dismisses it', async () => {
    const { view, props } = await screen();
    props.onSubmit
      .mockRejectedValueOnce(new Error('Offline'))
      .mockRejectedValueOnce('Still syncing')
      .mockRejectedValueOnce({ code: 'unknown' });

    await fireEvent.press(view.getByLabelText('Submit transaction form'));
    expect(await view.findByText('Offline')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Submit transaction form'));
    expect(await view.findByText('Still syncing')).toBeTruthy();
    expect(view.queryByText('Offline')).toBeNull();

    await fireEvent.press(view.getByLabelText('Submit transaction form'));
    expect(await view.findByText('Unable to save transaction.')).toBeTruthy();

    await act(async () => {
      mockSnackbar.current?.onDismiss();
    });

    expect(view.queryByText('Unable to save transaction.')).toBeNull();
    expect(mockSnackbar.current?.visible).toBe(false);
    expect(props.onSubmit).toHaveBeenCalledTimes(3);
  });
});
