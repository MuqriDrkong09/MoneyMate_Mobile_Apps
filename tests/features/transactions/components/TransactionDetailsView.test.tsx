import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider, type MD3Theme } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TransactionDetailsView } from '@/features/transactions/components/TransactionDetailsView';
import { PAYMENT_METHODS, type MoneyTransaction } from '@/features/transactions/types';
import { darkTheme, financeColors, lightTheme, radii, spacing } from '@/theme';
import type { PaymentMethod } from '@/types/database';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';
import { AppError } from '@/utils/errors';

jest.mock('@/components/common/ConfirmDialog', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');

  return {
    ConfirmDialog: ({
      visible,
      title,
      message,
      errorMessage,
      confirmLabel = 'Confirm',
      cancelLabel = 'Cancel',
      loading = false,
      onConfirm,
      onDismiss,
    }: {
      visible: boolean;
      title: string;
      message: string;
      errorMessage?: string | null;
      confirmLabel?: string;
      cancelLabel?: string;
      loading?: boolean;
      onConfirm: () => void;
      onDismiss: () => void;
    }) => {
      if (!visible) {
        return null;
      }
      return React.createElement(
        View,
        null,
        React.createElement(Text, null, title),
        React.createElement(Text, null, message),
        errorMessage ? React.createElement(Text, null, errorMessage) : null,
        React.createElement(
          Pressable,
          {
            accessibilityRole: 'button',
            accessibilityLabel: 'Confirm delete',
            accessibilityState: { disabled: loading, busy: loading },
            onPress: onConfirm,
          },
          React.createElement(Text, null, confirmLabel),
        ),
        React.createElement(
          Pressable,
          {
            accessibilityRole: 'button',
            accessibilityLabel: 'Cancel delete',
            onPress: onDismiss,
          },
          React.createElement(Text, null, cancelLabel),
        ),
      );
    },
  };
});

const safeArea = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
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
    ...overrides,
  };
}

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>) as ViewStyle & TextStyle;
}

function amountWithColor(
  view: { getAllByText: (text: string) => { props: { style?: unknown } }[] },
  text: string,
  color: string,
) {
  const match = view.getAllByText(text).find((node) => flatten(node.props.style)?.color === color);
  if (!match) {
    throw new Error(`No ${text} amount colored ${color}`);
  }
  return match;
}

function ancestor<T extends { parent: T | null; props: { style?: unknown } }>(
  node: T,
  match: (style: ViewStyle) => boolean,
): T {
  let current: T | null = node;
  while (current) {
    if (match(flatten(current.props.style) ?? {})) {
      return current;
    }
    current = current.parent;
  }
  throw new Error('Styled ancestor was not found');
}

function renderDetails(
  overrides: Partial<{
    transaction: MoneyTransaction;
    currency: SupportedCurrency;
    isDeleting: boolean;
    onEdit: () => void;
    onDelete: () => Promise<void> | void;
    onBack: () => void;
    theme: MD3Theme;
  }> = {},
) {
  const props = {
    transaction: transaction(),
    currency: 'MYR' as SupportedCurrency,
    onEdit: jest.fn(),
    onDelete: jest.fn<Promise<void>, []>().mockResolvedValue(undefined),
    theme: lightTheme,
    ...overrides,
  };
  const ui = (next: typeof props) => (
    <SafeAreaProvider initialMetrics={safeArea}>
      <PaperProvider theme={next.theme}>
        <TransactionDetailsView
          transaction={next.transaction}
          currency={next.currency}
          isDeleting={next.isDeleting}
          onEdit={next.onEdit}
          onDelete={next.onDelete}
          onBack={next.onBack}
        />
      </PaperProvider>
    </SafeAreaProvider>
  );

  return render(ui(props)).then((view) => ({
    view,
    props,
    rerender(next: Partial<typeof props>) {
      return view.rerender(ui({ ...props, ...next }));
    },
  }));
}

describe('TransactionDetailsView', () => {
  it('shows an expense, its payment label, and the edit action', async () => {
    const currency = 'USD' as SupportedCurrency;
    const expense = transaction();
    const signed = formatSignedCurrency(-Math.abs(expense.amount), currency);
    const { view, props } = await renderDetails({ transaction: expense, currency });

    expect(view.getByText('Coffee')).toBeTruthy();
    expect(flatten(view.getByText('Coffee').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(view.getByText(signed)).toBeTruthy();
    expect(flatten(view.getByText(signed).props.style)).toEqual(
      expect.objectContaining({
        color: financeColors.light.expense,
        marginBottom: spacing.xl,
      }),
    );
    expect(view.getByText('Expense')).toBeTruthy();
    expect(flatten(view.getByText('Expense').props.style)).toEqual(
      expect.objectContaining({ textTransform: 'none' }),
    );
    expect(view.getByText('Food')).toBeTruthy();
    expect(view.getByText('2026-12-12')).toBeTruthy();
    expect(view.getByText('Card')).toBeTruthy();
    expect(view.getByText(formatCurrency(expense.amount, currency))).toBeTruthy();
    expect(view.queryByText('Description')).toBeNull();
    expect(view.queryByLabelText('Go back')).toBeNull();
    expect(view.queryByText('Delete transaction?')).toBeNull();
    expect(flatten(view.getByText('Type').props.style)).toEqual(
      expect.objectContaining({ color: lightTheme.colors.onSurfaceVariant }),
    );
    expect(
      flatten(
        ancestor(view.getByText('Type'), (style) => style.gap === spacing.xs / 2).props.style,
      ),
    ).toEqual({ gap: spacing.xs / 2 });
    expect(
      flatten(
        ancestor(view.getByText('Type'), (style) => style.borderRadius === radii.lg).props.style,
      ),
    ).toEqual(
      expect.objectContaining({
        backgroundColor: lightTheme.colors.elevation.level1,
        borderRadius: radii.lg,
        padding: spacing.lg,
        gap: spacing.md,
        marginBottom: spacing.xl,
      }),
    );
    expect(
      flatten(
        ancestor(view.getByLabelText('Edit transaction'), (style) => {
          return style.marginBottom === spacing.sm;
        }).props.style,
      ),
    ).toEqual(expect.objectContaining({ marginBottom: spacing.sm }));
    expect(view.getByLabelText('Delete transaction')).not.toBeDisabled();

    await fireEvent.press(view.getByLabelText('Edit transaction'));
    expect(props.onEdit).toHaveBeenCalledTimes(1);
  });

  it('shows income in the dark theme, including a stored negative amount', async () => {
    const income = transaction({
      title: 'Salary',
      amount: -25,
      type: 'income',
      category_name: 'Salary',
      payment_method: 'bank_transfer',
      description: 'December pay',
    });
    const { view } = await renderDetails({ transaction: income, theme: darkTheme });
    const signed = formatSignedCurrency(income.amount, 'MYR');

    expect(view.getByText('Income')).toBeTruthy();
    expect(view.getByText('Bank transfer')).toBeTruthy();
    expect(view.getByText('Description')).toBeTruthy();
    expect(view.getByText('December pay')).toBeTruthy();
    expect(flatten(amountWithColor(view, signed, financeColors.dark.income).props.style)).toEqual(
      expect.objectContaining({ color: financeColors.dark.income }),
    );
    expect(view.getAllByText(formatCurrency(income.amount, 'MYR')).length).toBeGreaterThan(0);
  });

  it('uses the absolute expense amount and lists every payment label', async () => {
    const { view, rerender } = await renderDetails({
      transaction: transaction({ amount: -40, description: '' }),
    });

    const signedExpense = formatSignedCurrency(-40, 'MYR');
    expect(
      flatten(amountWithColor(view, signedExpense, financeColors.light.expense).props.style),
    ).toEqual(expect.objectContaining({ color: financeColors.light.expense }));
    expect(view.getAllByText(formatCurrency(-40, 'MYR')).length).toBeGreaterThan(0);
    expect(view.queryByText('Description')).toBeNull();

    for (const method of PAYMENT_METHODS) {
      await rerender({
        transaction: transaction({ payment_method: method.value, description: '   ' }),
      });
      expect(view.getByText(method.label)).toBeTruthy();
    }

    expect(view.getByText('Description')).toBeTruthy();
    expect(view.getByText('   ')).toBeTruthy();

    await rerender({
      transaction: transaction({
        payment_method: 'cheque' as PaymentMethod,
        amount: 0,
        description: null,
      }),
    });

    expect(view.getByText('cheque')).toBeTruthy();
    expect(
      amountWithColor(view, formatSignedCurrency(-Math.abs(0), 'MYR'), financeColors.light.expense),
    ).toBeTruthy();
    expect(view.queryByText('Description')).toBeNull();
  });

  it('goes back when a back handler is provided', async () => {
    const onBack = jest.fn();
    const { view } = await renderDetails({ onBack });

    await fireEvent.press(view.getByLabelText('Go back'));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('deletes the transaction and closes the dialog', async () => {
    const onDelete = jest.fn<void, []>();
    const { view, rerender } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete transaction'));

    expect(view.getByText('Delete transaction?')).toBeTruthy();
    expect(
      view.getByText('This will permanently remove “Coffee”. Dashboard and analytics will update.'),
    ).toBeTruthy();
    expect(view.getAllByText('Delete').length).toBeGreaterThan(1);
    expect(view.getByText('Cancel')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Confirm delete' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: false, busy: false }),
    );

    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));

    await waitFor(() => {
      expect(view.queryByText('Delete transaction?')).toBeNull();
    });
    expect(onDelete).toHaveBeenCalledTimes(1);

    const asyncDelete = jest.fn<Promise<void>, []>().mockResolvedValue(undefined);
    await rerender({ onDelete: asyncDelete, transaction: transaction({ title: 'Rent' }) });
    await fireEvent.press(view.getByLabelText('Delete transaction'));
    expect(
      view.getByText('This will permanently remove “Rent”. Dashboard and analytics will update.'),
    ).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => {
      expect(view.queryByText('Delete transaction?')).toBeNull();
    });
    expect(asyncDelete).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open and replaces a delete error', async () => {
    const onDelete = jest
      .fn()
      .mockRejectedValueOnce(new AppError('Transaction is locked.'))
      .mockRejectedValueOnce(new Error('Offline'))
      .mockRejectedValueOnce('Still syncing')
      .mockRejectedValueOnce({ code: 'unknown' });
    const { view } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete transaction'));
    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Transaction is locked.')).toBeTruthy();
    expect(view.getByText('Delete transaction?')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Offline')).toBeTruthy();
    expect(view.queryByText('Transaction is locked.')).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Still syncing')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Unable to delete transaction.')).toBeTruthy();
    expect(view.queryByText('Still syncing')).toBeNull();
  });

  it('clears the error when delete is opened again and when it is cancelled', async () => {
    const onDelete = jest.fn().mockRejectedValue(new AppError('Transaction is locked.'));
    const { view } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete transaction'));
    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Transaction is locked.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Delete transaction'));
    expect(view.queryByText('Transaction is locked.')).toBeNull();
    expect(view.getByText('Delete transaction?')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Cancel delete' }));
    await waitFor(() => {
      expect(view.queryByText('Delete transaction?')).toBeNull();
    });
  });

  it('ignores dismiss while the transaction is being deleted', async () => {
    const onDelete = jest.fn().mockRejectedValue(new AppError('Transaction is locked.'));
    const { view, rerender } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete transaction'));
    await fireEvent.press(view.getByRole('button', { name: 'Confirm delete' }));
    expect(await view.findByText('Transaction is locked.')).toBeTruthy();

    await rerender({ isDeleting: true });

    expect(view.getByLabelText('Delete transaction')).toBeDisabled();
    expect(view.getByRole('button', { name: 'Confirm delete' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true, busy: true }),
    );

    await fireEvent.press(view.getByRole('button', { name: 'Cancel delete' }));

    expect(view.getByText('Delete transaction?')).toBeTruthy();
    expect(view.getByText('Transaction is locked.')).toBeTruthy();
  });
});
