import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { TransactionForm } from '@/features/transactions/components/TransactionForm';
import type { CreateTransactionInput, MoneyTransaction } from '@/features/transactions/types';
import { lightTheme, spacing } from '@/theme';
import { shiftDateOnlyString, toDateOnlyString } from '@/utils/date';

type DateFieldProps = {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  errorMessage?: string;
};

const mockDateFields: Record<string, DateFieldProps> = {};
const mockCategories: {
  mode: 'typed' | 'missing' | 'loading';
  type: unknown;
} = {
  mode: 'typed',
  type: undefined,
};

const expenseCategories = [
  { id: 'cat-food', name: 'Food' },
  { id: 'cat-transport', name: 'Transport' },
];
const incomeCategories = [
  { id: 'cat-salary', name: 'Salary' },
  { id: 'cat-refund', name: 'Refund' },
];

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useCategories: (type?: string) => {
    mockCategories.type = type;
    if (mockCategories.mode === 'loading') {
      return { data: undefined, isLoading: true };
    }
    if (mockCategories.mode === 'missing') {
      return { data: undefined, isLoading: false };
    }
    return {
      data: type === 'income' ? incomeCategories : expenseCategories,
      isLoading: false,
    };
  },
}));

jest.mock('@/components/forms/DatePickerField', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, TextInput, View } = require('react-native');

  return {
    DatePickerField: (props: DateFieldProps) => {
      mockDateFields[props.label] = props;
      return React.createElement(
        View,
        null,
        React.createElement(TextInput, {
          accessibilityLabel: props.label,
          value: props.value ?? '',
          onChangeText: (text: string) => props.onChange(text.length > 0 ? text : null),
        }),
        props.errorMessage ? React.createElement(Text, null, props.errorMessage) : null,
      );
    },
  };
});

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
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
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

function chipByName<
  T extends {
    parent: T | null;
    props: { testID?: string; style?: unknown; accessibilityState?: { selected?: boolean } };
  },
>(view: { getByText: (name: string) => T }, name: string): T {
  let node: T | null = view.getByText(name);
  while (node) {
    if (node.props.testID === 'chip') {
      return node;
    }
    node = node.parent;
  }
  throw new Error(`No chip named ${name}`);
}

function renderForm(
  overrides: Partial<{
    mode: 'create' | 'edit';
    initialValues: MoneyTransaction;
    defaultType: 'income' | 'expense';
    isSubmitting: boolean;
    submitLabel: string;
    onSubmit: (input: CreateTransactionInput) => Promise<void> | void;
    onCancel: () => void;
  }> = {},
) {
  const props = {
    mode: 'create' as const,
    onSubmit: jest.fn<Promise<void>, [CreateTransactionInput]>().mockResolvedValue(undefined),
    ...overrides,
  };
  return render(
    <PaperProvider theme={lightTheme}>
      <TransactionForm {...props} />
    </PaperProvider>,
  ).then((view) => ({
    view,
    props,
    rerender(next: Partial<typeof props> = {}) {
      return view.rerender(
        <PaperProvider theme={lightTheme}>
          <TransactionForm {...props} {...next} />
        </PaperProvider>,
      );
    },
  }));
}

describe('TransactionForm', () => {
  beforeEach(() => {
    mockCategories.mode = 'typed';
    mockCategories.type = undefined;
    for (const label of Object.keys(mockDateFields)) {
      delete mockDateFields[label];
    }
  });

  it('starts a new expense for today and paid in cash', async () => {
    const today = toDateOnlyString();
    const { view } = await renderForm();

    expect(mockCategories.type).toBe('expense');
    expect(view.getByLabelText('Title').props.value).toBe('');
    expect(view.getByLabelText('Title').props.placeholder).toBe('e.g. Grocery Mart');
    expect(view.getByLabelText('Title').props.autoCapitalize).toBe('sentences');
    expect(view.getByLabelText('Amount (MYR)').props.value).toBe('');
    expect(view.getByLabelText('Amount (MYR)').props.keyboardType).toBe('decimal-pad');
    expect(view.getByLabelText('Amount (MYR)').props.placeholder).toBe('0.00');
    expect(view.getByLabelText('Description (optional)').props.value).toBe('');
    expect(view.getByLabelText('Description (optional)').props.multiline).toBe(true);
    expect(view.getByRole('button', { name: 'Expense' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: false }),
    );
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Card').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(view.getByLabelText('Date').props.value).toBe(today);
    expect(view.getByLabelText('Add transaction')).toBeTruthy();
    expect(view.getByText('Add transaction')).toBeTruthy();
    expect(view.queryByLabelText('Cancel')).toBeNull();
    expect(view.queryByRole('progressbar')).toBeNull();
    expect(view.queryByText('Loading categories…')).toBeNull();
    expect(flatten(view.getByText('Type').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(flatten(view.getByText('Type').parent?.props.style)).toEqual(
      expect.objectContaining({ gap: spacing.xs }),
    );
    expect(flatten(view.getByText('Payment method').props.style)).toEqual(
      expect.objectContaining({ marginTop: spacing.sm, marginBottom: spacing.sm }),
    );
    expect(
      flatten(ancestor(chipByName(view, 'Food'), (style) => style.flexWrap === 'wrap').props.style),
    ).toEqual({
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    });
  });

  it('starts from the supplied income type', async () => {
    const { view } = await renderForm({ defaultType: 'income' });

    expect(mockCategories.type).toBe('income');
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(view.queryByText('Food')).toBeNull();
    expect(chipByName(view, 'Salary').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(view.getByLabelText('Date').props.value).toBe(toDateOnlyString());
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
  });

  it('fills an existing transaction and keeps a category that is still listed', async () => {
    const { view, props } = await renderForm({
      mode: 'edit',
      initialValues: transaction({ description: 'Morning coffee' }),
      onCancel: jest.fn(),
    });

    expect(view.getByLabelText('Title').props.value).toBe('Coffee');
    expect(view.getByLabelText('Amount (MYR)').props.value).toBe('12.5');
    expect(view.getByLabelText('Description (optional)').props.value).toBe('Morning coffee');
    expect(view.getByLabelText('Date').props.value).toBe('2026-12-12');
    expect(view.getByRole('button', { name: 'Expense' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Transport').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(chipByName(view, 'Card').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(view.getByLabelText('Save changes')).toBeTruthy();
    expect(view.getByText('Save changes')).toBeTruthy();

    await fireEvent.press(chipByName(view, 'Transport'));
    expect(chipByName(view, 'Transport').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    await fireEvent.press(view.getByLabelText('Cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('shows a blank description when the saved one is missing', async () => {
    const { view } = await renderForm({
      mode: 'edit',
      initialValues: transaction({ description: null, amount: 0 }),
    });

    expect(view.getByLabelText('Description (optional)').props.value).toBe('');
    expect(view.getByLabelText('Amount (MYR)').props.value).toBe('0');
  });

  it('shows a loading message and drops a category that is not in the list', async () => {
    mockCategories.mode = 'loading';
    const { view, props, rerender } = await renderForm({
      mode: 'edit',
      initialValues: transaction(),
    });

    expect(view.getByText('Loading categories…')).toBeTruthy();
    expect(flatten(view.getByText('Loading categories…').props.style)).toEqual(
      expect.objectContaining({ color: lightTheme.colors.onSurfaceVariant }),
    );
    expect(view.queryByText('Food')).toBeNull();

    mockCategories.mode = 'typed';
    await rerender();

    await waitFor(() => {
      expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
        expect.objectContaining({ selected: false }),
      );
    });

    await fireEvent.press(view.getByRole('button', { name: 'Income' }));

    await waitFor(() => {
      expect(view.queryByText('Food')).toBeNull();
    });
    expect(mockCategories.type).toBe('income');
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(chipByName(view, 'Salary').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    await fireEvent.press(chipByName(view, 'Salary'));
    expect(chipByName(view, 'Salary').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );

    mockCategories.mode = 'missing';
    await rerender();
    await fireEvent.press(view.getByLabelText('Save changes'));

    expect(await view.findByText('Select a category')).toBeTruthy();
    expect(view.queryByText('Salary')).toBeNull();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('requires a title, amount, category, and YYYY-MM-DD date', async () => {
    const { view, props } = await renderForm();

    await fireEvent.changeText(view.getByLabelText('Date'), '');
    await fireEvent.press(view.getByLabelText('Add transaction'));

    expect(await view.findByText('Enter a title')).toBeTruthy();
    expect(view.getByText('Enter an amount')).toBeTruthy();
    expect(view.getByText('Select a category')).toBeTruthy();
    expect(view.getByText('Use date format YYYY-MM-DD')).toBeTruthy();
    expect(props.onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(view.getByLabelText('Title'), '   ');
    await fireEvent.changeText(view.getByLabelText('Amount (MYR)'), 'abc');
    await fireEvent.press(view.getByLabelText('Add transaction'));
    expect(await view.findByText('Enter a valid amount')).toBeTruthy();

    await fireEvent.changeText(view.getByLabelText('Amount (MYR)'), '0');
    await fireEvent.press(view.getByLabelText('Add transaction'));
    expect(await view.findByText('Amount must be greater than 0')).toBeTruthy();

    await fireEvent.changeText(view.getByLabelText('Title'), 'a'.repeat(81));
    await fireEvent.changeText(view.getByLabelText('Amount (MYR)'), '-5');
    await fireEvent.changeText(view.getByLabelText('Date'), '2026-12-5');
    await fireEvent.press(chipByName(view, 'Food'));
    await fireEvent.press(view.getByLabelText('Add transaction'));

    expect(await view.findByText('Title is too long')).toBeTruthy();
    expect(view.getByText('Amount must be greater than 0')).toBeTruthy();
    expect(view.getByText('Use date format YYYY-MM-DD')).toBeTruthy();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an unknown payment method and a description that is too long', async () => {
    const { view, props } = await renderForm({
      mode: 'edit',
      initialValues: transaction({
        payment_method: 'cheque' as MoneyTransaction['payment_method'],
        description: 'c'.repeat(501),
      }),
    });

    await fireEvent.press(view.getByLabelText('Save changes'));

    expect(
      await view.findByText(
        'Invalid option: expected one of "cash"|"card"|"bank_transfer"|"ewallet"|"other"',
      ),
    ).toBeTruthy();
    expect(view.getByText('Description is too long')).toBeTruthy();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('saves a trimmed transaction and can jump to today or yesterday', async () => {
    const today = toDateOnlyString();
    const yesterday = shiftDateOnlyString(-1);
    const { view, props } = await renderForm({ defaultType: 'income' });

    await fireEvent.changeText(view.getByLabelText('Title'), '  Freelance  ');
    await fireEvent.changeText(view.getByLabelText('Amount (MYR)'), '  42.5 ');
    await fireEvent.changeText(view.getByLabelText('Description (optional)'), '  Weekly shop  ');
    await fireEvent.press(chipByName(view, 'Salary'));
    await fireEvent.press(chipByName(view, 'E-wallet'));
    await fireEvent.changeText(view.getByLabelText('Date'), 'not-a-date');
    await fireEvent.press(view.getByLabelText('Add transaction'));
    expect(await view.findByText('Use date format YYYY-MM-DD')).toBeTruthy();

    await fireEvent.press(chipByName(view, 'Yesterday'));
    await waitFor(() => {
      expect(view.getByLabelText('Date').props.value).toBe(yesterday);
    });
    expect(view.queryByText('Use date format YYYY-MM-DD')).toBeNull();

    await fireEvent.press(chipByName(view, 'Today'));
    await waitFor(() => {
      expect(view.getByLabelText('Date').props.value).toBe(today);
    });

    await fireEvent.press(view.getByLabelText('Add transaction'));

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith({
        title: 'Freelance',
        amount: 42.5,
        type: 'income',
        category_id: 'cat-salary',
        description: 'Weekly shop',
        transaction_date: today,
        payment_method: 'ewallet',
      });
    });
    expect(chipByName(view, 'E-wallet').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
  });

  it('stores a blank description as null', async () => {
    const { view, props } = await renderForm({
      mode: 'edit',
      initialValues: transaction({ description: '   ' }),
    });

    await fireEvent.press(view.getByLabelText('Save changes'));

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Coffee',
          amount: 12.5,
          description: null,
          category_id: 'cat-food',
          payment_method: 'card',
          transaction_date: '2026-12-12',
        }),
      );
    });
  });

  it('uses a custom label and disables both actions while saving', async () => {
    const onCancel = jest.fn();
    const { view, props } = await renderForm({
      submitLabel: 'Save draft',
      isSubmitting: true,
      onCancel,
    });

    expect(view.getByText('Save draft')).toBeTruthy();
    expect(view.getByLabelText('Add transaction')).toBeDisabled();
    expect(view.getByLabelText('Cancel')).toBeDisabled();
    expect(view.getByRole('progressbar')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Cancel'));
    expect(onCancel).not.toHaveBeenCalled();
    expect(props.onSubmit).not.toHaveBeenCalled();

    const editing = await renderForm({ mode: 'edit', submitLabel: 'Update now' });
    expect(editing.view.getByText('Update now')).toBeTruthy();
    expect(editing.view.getByLabelText('Save changes')).toBeTruthy();
    expect(editing.view.queryByLabelText('Cancel')).toBeNull();
  });
});
