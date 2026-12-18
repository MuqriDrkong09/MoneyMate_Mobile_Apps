import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render, type RenderResult } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { RecurringForm } from '@/features/recurring/components/RecurringForm';
import type { SaveRecurringInput } from '@/services/supabase/recurringTransactionRepository';
import { spacing } from '@/theme';
import { parseDateOnlyString, toDateOnlyString } from '@/utils/date';

type DateFieldProps = {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  clearable?: boolean;
  style?: StyleProp<ViewStyle>;
};

const mockDateFields: Record<string, DateFieldProps> = {};
const mockCategories: {
  data: { id: string; name: string }[] | undefined;
  type: unknown;
} = {
  data: [],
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
    return { data: mockCategories.data };
  },
}));

jest.mock('@/components/forms/DatePickerField', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TextInput } = require('react-native');

  return {
    DatePickerField: (props: DateFieldProps) => {
      mockDateFields[props.label] = props;
      return React.createElement(TextInput, {
        accessibilityLabel: props.label,
        value: props.value ?? '',
        onChangeText: (text: string) => props.onChange(text.length > 0 ? text : null),
      });
    },
  };
});

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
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

function form(overrides: Partial<Parameters<typeof RecurringForm>[0]> = {}) {
  const props = {
    onSubmit: jest.fn<Promise<void>, [SaveRecurringInput]>().mockResolvedValue(undefined),
    onCancel: jest.fn(),
    ...overrides,
  };
  return props;
}

async function renderForm(overrides: Partial<Parameters<typeof RecurringForm>[0]> = {}) {
  const props = form(overrides);
  const view = await render(
    <PaperProvider>
      <RecurringForm {...props} />
    </PaperProvider>,
  );
  return { view, props };
}

async function fillRequired(
  view: RenderResult,
  values: { title?: string; amount?: string; category?: string } = {},
) {
  await fireEvent.changeText(view.getByLabelText('Title'), values.title ?? 'Rent');
  await fireEvent.changeText(view.getByLabelText('Amount'), values.amount ?? '1450');
  if (values.category !== '') {
    await fireEvent.press(chipByName(view, values.category ?? 'Food'));
  }
}

describe('RecurringForm', () => {
  beforeEach(() => {
    mockCategories.data = expenseCategories;
    mockCategories.type = undefined;
    for (const label of Object.keys(mockDateFields)) {
      delete mockDateFields[label];
    }
  });

  it('starts a new expense that repeats monthly and is paid in cash', async () => {
    const today = toDateOnlyString();
    const { view } = await renderForm();

    expect(mockCategories.type).toBe('expense');
    expect(view.getByLabelText('Title').props.value).toBe('');
    expect(view.getByLabelText('Amount').props.value).toBe('');
    expect(view.getByLabelText('Amount').props.keyboardType).toBe('decimal-pad');
    expect(view.getByRole('button', { name: 'Expense' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: false }),
    );
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(chipByName(view, 'Monthly').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Daily').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Card').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(view.getByLabelText('Starts').props.value).toBe(today);
    expect(view.getByLabelText('Ends').props.value).toBe('');
    expect(mockDateFields.Starts.value).toBe(today);
    expect(mockDateFields.Starts.clearable).toBeUndefined();
    expect(mockDateFields.Starts.maximumDate).toBeUndefined();
    expect(mockDateFields.Ends.value).toBeNull();
    expect(mockDateFields.Ends.clearable).toBe(true);
    expect(mockDateFields.Ends.minimumDate).toEqual(parseDateOnlyString(today));
    expect(flatten(mockDateFields.Starts.style)).toEqual({ flex: 1 });
    expect(flatten(mockDateFields.Ends.style)).toEqual({ flex: 1 });
    expect(flatten(view.getByLabelText('Starts').parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    });
    expect(
      flatten(ancestor(chipByName(view, 'Food'), (style) => style.flexWrap === 'wrap').props.style),
    ).toEqual({
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    });
    for (const label of ['Category', 'Repeats', 'Payment']) {
      expect(flatten(view.getByText(label).props.style)).toEqual(
        expect.objectContaining({ marginTop: spacing.md, marginBottom: spacing.sm }),
      );
    }
    expect(view.getByRole('button', { name: 'Save recurring' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(view.queryByRole('progressbar')).toBeNull();
    expect(view.queryByText('Enter a title, amount, category, and start date.')).toBeNull();
  });

  it('fills every field from an existing recurring item', async () => {
    const initial: SaveRecurringInput = {
      title: '  Salary  ',
      amount: 3200.5,
      type: 'income',
      category_id: 'cat-salary',
      payment_method: 'bank_transfer',
      frequency: 'yearly',
      start_date: '2026-01-15',
      end_date: '2026-12-31',
    };
    mockCategories.data = incomeCategories;
    const { view } = await renderForm({ initial });

    expect(mockCategories.type).toBe('income');
    expect(view.getByLabelText('Title').props.value).toBe('  Salary  ');
    expect(view.getByLabelText('Amount').props.value).toBe('3200.5');
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(chipByName(view, 'Salary').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Refund').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(view.queryByText('Food')).toBeNull();
    expect(chipByName(view, 'Yearly').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Bank transfer').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(view.getByLabelText('Starts').props.value).toBe('2026-01-15');
    expect(view.getByLabelText('Ends').props.value).toBe('2026-12-31');
    expect(mockDateFields.Starts.maximumDate).toEqual(parseDateOnlyString('2026-12-31'));
    expect(mockDateFields.Ends.minimumDate).toEqual(parseDateOnlyString('2026-01-15'));
  });

  it('leaves the amount blank when the saved amount is zero', async () => {
    const { view } = await renderForm({
      initial: { amount: 0, title: 'Draft' },
    });

    expect(view.getByLabelText('Title').props.value).toBe('Draft');
    expect(view.getByLabelText('Amount').props.value).toBe('');
    expect(view.getByLabelText('Starts').props.value).toBe(toDateOnlyString());
    expect(mockCategories.type).toBe('expense');
  });

  it('reloads categories and clears the selection when the type changes', async () => {
    const { view } = await renderForm();

    await fireEvent.press(chipByName(view, 'Food'));
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );

    mockCategories.data = incomeCategories;
    await fireEvent.press(view.getByRole('button', { name: 'Income' }));

    expect(mockCategories.type).toBe('income');
    expect(view.getByRole('button', { name: 'Income' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: true }),
    );
    expect(view.getByRole('button', { name: 'Expense' }).props.accessibilityState).toEqual(
      expect.objectContaining({ checked: false }),
    );
    expect(view.queryByText('Food')).toBeNull();
    expect(chipByName(view, 'Salary').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    mockCategories.data = expenseCategories;
    await fireEvent.press(view.getByRole('button', { name: 'Expense' }));

    expect(mockCategories.type).toBe('expense');
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
  });

  it('shows no category chips when the category list is empty or still unset', async () => {
    mockCategories.data = undefined;
    const { view } = await renderForm();

    expect(view.queryByText('Food')).toBeNull();
    expect(view.getByText('Category')).toBeTruthy();

    mockCategories.data = [];
    await view.rerender(
      <PaperProvider>
        <RecurringForm onSubmit={jest.fn()} onCancel={jest.fn()} />
      </PaperProvider>,
    );

    expect(view.queryByText('Food')).toBeNull();
  });

  it('requires a title, a positive amount, a category, and a start date', async () => {
    const { view, props } = await renderForm();

    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));

    expect(view.getByText('Enter a title, amount, category, and start date.')).toBeTruthy();
    expect(props.onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(view.getByLabelText('Title'), '   ');
    await fireEvent.changeText(view.getByLabelText('Amount'), '0');
    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));
    expect(props.onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(view.getByLabelText('Amount'), 'abc');
    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));
    expect(view.getByText('Enter a title, amount, category, and start date.')).toBeTruthy();

    await fireEvent.changeText(view.getByLabelText('Title'), 'Rent');
    await fireEvent.changeText(view.getByLabelText('Amount'), '-5');
    await fireEvent.press(chipByName(view, 'Food'));
    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));
    expect(props.onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(view.getByLabelText('Amount'), '10');
    await fireEvent.changeText(view.getByLabelText('Starts'), '');
    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));

    expect(view.getByText('Enter a title, amount, category, and start date.')).toBeTruthy();
    expect(view.queryByText('The end date must be on or after the start date.')).toBeNull();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an end date that falls before the start date', async () => {
    const { view, props } = await renderForm();
    await fillRequired(view);

    await fireEvent.changeText(view.getByLabelText('Starts'), '2026-12-10');
    await fireEvent.changeText(view.getByLabelText('Ends'), '2026-12-09');
    expect(mockDateFields.Starts.maximumDate).toEqual(parseDateOnlyString('2026-12-09'));
    expect(mockDateFields.Ends.minimumDate).toEqual(parseDateOnlyString('2026-12-10'));

    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));

    expect(view.getByText('The end date must be on or after the start date.')).toBeTruthy();
    expect(view.queryByText('Enter a title, amount, category, and start date.')).toBeNull();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('saves the trimmed schedule and allows the end date to match the start date', async () => {
    const { view, props } = await renderForm();

    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));
    expect(view.getByText('Enter a title, amount, category, and start date.')).toBeTruthy();

    mockCategories.data = incomeCategories;
    await fireEvent.press(view.getByRole('button', { name: 'Income' }));
    await fireEvent.changeText(view.getByLabelText('Title'), '  Freelance  ');
    await fireEvent.changeText(view.getByLabelText('Amount'), '  42.5 ');
    await fireEvent.press(chipByName(view, 'Salary'));
    await fireEvent.press(chipByName(view, 'Weekly'));
    await fireEvent.press(chipByName(view, 'E-wallet'));
    await fireEvent.changeText(view.getByLabelText('Starts'), '2026-06-01');
    await fireEvent.changeText(view.getByLabelText('Ends'), '2026-06-01');
    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));

    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Freelance',
      amount: 42.5,
      type: 'income',
      category_id: 'cat-salary',
      payment_method: 'ewallet',
      frequency: 'weekly',
      start_date: '2026-06-01',
      end_date: '2026-06-01',
    });
    expect(view.queryByText('Enter a title, amount, category, and start date.')).toBeNull();
    expect(view.queryByText('The end date must be on or after the start date.')).toBeNull();
    expect(chipByName(view, 'Weekly').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'E-wallet').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Cash').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
  });

  it('saves an open-ended item and drops a cleared end date', async () => {
    const { view, props } = await renderForm({
      initial: {
        title: 'Rent',
        amount: 1450,
        type: 'expense',
        category_id: 'cat-food',
        payment_method: 'card',
        frequency: 'daily',
        start_date: '2026-04-01',
        end_date: '2026-05-01',
      },
    });

    await fireEvent.press(chipByName(view, 'Other'));
    await fireEvent.changeText(view.getByLabelText('Ends'), '');
    expect(mockDateFields.Starts.maximumDate).toBeUndefined();
    expect(mockDateFields.Ends.value).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: 'Save recurring' }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Rent',
      amount: 1450,
      type: 'expense',
      category_id: 'cat-food',
      payment_method: 'other',
      frequency: 'daily',
      start_date: '2026-04-01',
      end_date: null,
    });
  });

  it('shows a progress indicator while saving and cancels without submitting', async () => {
    const { view, props } = await renderForm({ isSubmitting: true });

    expect(view.getByRole('progressbar')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Save recurring' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Cancel' })).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Cancel' }));

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });
});
