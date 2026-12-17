import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { BudgetForm } from '@/features/budgets/components/BudgetForm';
import type { MoneyBudget } from '@/features/budgets/types';
import { toMonthKey } from '@/utils/date';

const mockCategories = {
  data: undefined as { id: string; name: string }[] | undefined,
  isLoading: false,
  type: undefined as unknown,
};

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useCategories: (type?: string) => {
    mockCategories.type = type;
    return {
      data: mockCategories.data,
      isLoading: mockCategories.isLoading,
    };
  },
}));

const categories = [
  { id: 'cat-food', name: 'Food' },
  { id: 'cat-transport', name: 'Transport' },
];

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

function chipByName<
  T extends {
    parent: T | null;
    props: { testID?: string; accessibilityState?: { selected?: boolean } };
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

async function renderForm(
  overrides: Partial<{
    mode: 'create' | 'edit';
    initialValues: MoneyBudget;
    defaultMonth: string;
    isSubmitting: boolean;
    onSubmit: (input: unknown) => Promise<void> | void;
    onCancel: () => void;
  }> = {},
) {
  const props = {
    mode: 'create' as const,
    onSubmit: jest.fn(),
    ...overrides,
  };
  const view = await render(
    <PaperProvider>
      <BudgetForm {...props} />
    </PaperProvider>,
  );
  return { view, props };
}

describe('BudgetForm', () => {
  beforeEach(() => {
    mockCategories.data = categories;
    mockCategories.isLoading = false;
    mockCategories.type = undefined;
  });

  it('starts a new budget in the current month and loads expense categories', async () => {
    const { view } = await renderForm();

    expect(mockCategories.type).toBe('expense');
    expect(view.getByLabelText('Budget amount (MYR)').props.value).toBe('');
    expect(view.getByLabelText('Budget amount (MYR)').props.keyboardType).toBe('decimal-pad');
    expect(view.getByLabelText('Budget amount (MYR)').props.placeholder).toBe('0.00');
    expect(view.getByLabelText('Month').props.value).toBe(toMonthKey(new Date()));
    expect(view.getByLabelText('Month').props.placeholder).toBe(toMonthKey(new Date()));
    expect(view.getByText('Format YYYY-MM')).toBeTruthy();
    expect(chipByName(view, 'Food').props.accessibilityState?.selected).toBe(false);
    expect(view.getByLabelText('Create budget')).toBeTruthy();
    expect(view.queryByLabelText('Cancel')).toBeNull();
  });

  it('uses the supplied month when a new budget has no saved values', async () => {
    const { view } = await renderForm({ defaultMonth: '2026-03' });

    expect(view.getByLabelText('Month').props.value).toBe('2026-03');
    expect(view.getByLabelText('Budget amount (MYR)').props.value).toBe('');
  });

  it('fills the form from an existing budget and saves it', async () => {
    const onSubmit = jest.fn();
    const { view } = await renderForm({
      mode: 'edit',
      initialValues: budget(),
      onSubmit,
      onCancel: jest.fn(),
    });

    expect(view.getByLabelText('Budget amount (MYR)').props.value).toBe('250.5');
    expect(view.getByLabelText('Month').props.value).toBe('2026-06');
    expect(chipByName(view, 'Food').props.accessibilityState?.selected).toBe(true);
    expect(chipByName(view, 'Transport').props.accessibilityState?.selected).toBe(false);
    expect(view.getByLabelText('Save budget changes')).toBeTruthy();
    expect(view.getByText('Save changes')).toBeTruthy();

    await fireEvent.press(chipByName(view, 'Transport'));
    await fireEvent.changeText(view.getByLabelText('Budget amount (MYR)'), '  80  ');
    await fireEvent.changeText(view.getByLabelText('Month'), ' 2026-07 ');
    await fireEvent.press(view.getByLabelText('Save budget changes'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        category_id: 'cat-transport',
        budget_amount: 80,
        month: '2026-07',
      });
    });
    expect(chipByName(view, 'Transport').props.accessibilityState?.selected).toBe(true);
  });

  it('shows a loading message instead of category chips', async () => {
    mockCategories.isLoading = true;
    const { view } = await renderForm();

    expect(view.getByText('Loading categories…')).toBeTruthy();
    expect(view.queryByText('Food')).toBeNull();
  });

  it('shows no chips when there are no categories', async () => {
    mockCategories.data = undefined;
    const { view } = await renderForm();

    expect(view.queryByText('Loading categories…')).toBeNull();
    expect(view.queryByText('Food')).toBeNull();
  });

  it('requires a category, a positive amount, and a YYYY-MM month', async () => {
    const onSubmit = jest.fn();
    const { view } = await renderForm({ onSubmit, defaultMonth: '2026-12' });

    await fireEvent.changeText(view.getByLabelText('Month'), '');
    await fireEvent.press(view.getByLabelText('Create budget'));

    expect(await view.findByText('Select a category')).toBeTruthy();
    expect(view.getByText('Enter a budget amount')).toBeTruthy();
    expect(view.getByText('Use month format YYYY-MM')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.press(chipByName(view, 'Food'));
    await fireEvent.changeText(view.getByLabelText('Budget amount (MYR)'), 'abc');
    await fireEvent.changeText(view.getByLabelText('Month'), '2026-12');
    await fireEvent.press(view.getByLabelText('Create budget'));

    expect(await view.findByText('Enter a valid amount')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(view.getByLabelText('Budget amount (MYR)'), '0');
    await fireEvent.press(view.getByLabelText('Create budget'));

    expect(await view.findByText('Budget amount must be greater than 0')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('creates a budget from the selected category', async () => {
    const onSubmit = jest.fn();
    const { view } = await renderForm({ onSubmit, defaultMonth: '2026-12' });

    await fireEvent.press(chipByName(view, 'Food'));
    await fireEvent.changeText(view.getByLabelText('Budget amount (MYR)'), '500');
    await fireEvent.press(view.getByLabelText('Create budget'));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        category_id: 'cat-food',
        budget_amount: 500,
        month: '2026-12',
      });
    });
  });

  it('disables the actions and cancels only when a cancel handler exists', async () => {
    const onCancel = jest.fn();
    const submitting = await renderForm({ isSubmitting: true, onCancel });

    expect(submitting.view.getByLabelText('Create budget')).toBeDisabled();
    expect(submitting.view.getByLabelText('Cancel')).toBeDisabled();

    const idle = await renderForm({ onCancel });
    await fireEvent.press(idle.view.getByLabelText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
