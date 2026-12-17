import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BUDGET_STATUS_LABELS } from '@/features/budgets/config/budgetThresholds';
import { BudgetDetailsView } from '@/features/budgets/components/BudgetDetailsView';
import type { BudgetHistoryEntry, BudgetProgress } from '@/features/budgets/types';
import { formatUtilizationPercent } from '@/features/budgets/utils/budgetProgress';
import { formatCurrency } from '@/utils/currency';
import { formatMonthLabel, parseMonthKey } from '@/utils/date';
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
      onConfirm,
      onDismiss,
    }: {
      visible: boolean;
      title: string;
      message: string;
      errorMessage?: string | null;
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
          { accessibilityRole: 'button', accessibilityLabel: 'Delete', onPress: onConfirm },
          React.createElement(Text, null, 'Delete'),
        ),
        React.createElement(
          Pressable,
          { accessibilityRole: 'button', accessibilityLabel: 'Cancel', onPress: onDismiss },
          React.createElement(Text, null, 'Cancel'),
        ),
      );
    },
  };
});

jest.mock('@/components/common/Skeleton', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    Skeleton: () => React.createElement(View, { testID: 'history-skeleton' }),
    SkeletonCard: () => null,
  };
});

function progress(overrides: Partial<BudgetProgress> = {}): BudgetProgress {
  return {
    budget: {
      id: 'b1',
      user_id: 'u',
      category_id: 'cat-groceries',
      budget_amount: 600,
      month: '2026-12',
      year: 2026,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      category_name: 'Groceries',
      category_icon: 'cart-outline',
      ...overrides.budget,
    },
    spent: 300,
    remaining: 300,
    utilizationPercent: 50,
    status: 'normal',
    ...overrides,
  };
}

function historyEntry(overrides: Partial<BudgetHistoryEntry> = {}): BudgetHistoryEntry {
  return {
    month: '2026-11',
    year: 2026,
    budget_amount: 500,
    spent: 450,
    remaining: 50,
    utilizationPercent: 90,
    status: 'critical',
    ...overrides,
  };
}

function monthLabel(monthKey: string) {
  return formatMonthLabel(parseMonthKey(monthKey));
}

async function renderDetails(
  overrides: Partial<{
    progress: BudgetProgress;
    history: BudgetHistoryEntry[];
    historyLoading: boolean;
    isDeleting: boolean;
    onEdit: () => void;
    onDelete: () => Promise<void> | void;
    onBack: () => void;
  }> = {},
) {
  const props = {
    progress: progress(),
    history: [] as BudgetHistoryEntry[],
    currency: 'MYR' as const,
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    ...overrides,
  };
  const ui = (next: typeof props) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <PaperProvider>
        <BudgetDetailsView {...next} />
      </PaperProvider>
    </SafeAreaProvider>
  );
  const view = await render(ui(props));

  return {
    view,
    props,
    rerender(next: Partial<typeof props>) {
      return view.rerender(ui({ ...props, ...next }));
    },
  };
}

describe('BudgetDetailsView', () => {
  it('shows the budget summary and an empty history', async () => {
    const { view, props } = await renderDetails();
    const amount = formatCurrency(600, 'MYR');
    const spent = formatCurrency(300, 'MYR');

    expect(view.getAllByText('Groceries').length).toBeGreaterThan(0);
    expect(
      view.getByText(`${monthLabel('2026-12')} · ${BUDGET_STATUS_LABELS.normal}`),
    ).toBeTruthy();
    expect(view.getByText('Monthly history')).toBeTruthy();
    expect(view.getByText('No prior months for this category yet.')).toBeTruthy();
    expect(view.getByText('Budget amount')).toBeTruthy();
    expect(view.getAllByText(amount).length).toBeGreaterThan(0);
    expect(view.getByText('Spent')).toBeTruthy();
    expect(view.getAllByText(spent).length).toBeGreaterThan(0);
    expect(view.getByText('Remaining')).toBeTruthy();
    expect(view.getByText('Utilization')).toBeTruthy();
    expect(view.getAllByText(formatUtilizationPercent(50)).length).toBeGreaterThan(0);
    expect(view.getByText('Month')).toBeTruthy();
    expect(view.getByText('2026-12')).toBeTruthy();
    expect(view.getByText('Year')).toBeTruthy();
    expect(view.getByText('2026')).toBeTruthy();
    expect(view.queryByLabelText('Go back')).toBeNull();
    expect(view.queryByTestId('history-skeleton')).toBeNull();

    await fireEvent.press(view.getByLabelText('Edit budget'));
    expect(props.onEdit).toHaveBeenCalledTimes(1);
  });

  it('shows skeletons while history is loading, even when rows exist', async () => {
    const { view } = await renderDetails({
      historyLoading: true,
      history: [historyEntry()],
    });

    expect(view.getAllByTestId('history-skeleton')).toHaveLength(2);
    expect(view.queryByText('No prior months for this category yet.')).toBeNull();
    expect(view.queryByText(monthLabel('2026-11'))).toBeNull();
  });

  it('lists prior months with status, utilization, and amounts', async () => {
    const november = historyEntry();
    const october = historyEntry({
      month: '2026-10',
      budget_amount: 400,
      spent: 400,
      remaining: 0,
      utilizationPercent: Number.POSITIVE_INFINITY,
      status: 'over',
    });
    const { view } = await renderDetails({ history: [november, october] });

    expect(view.queryByText('No prior months for this category yet.')).toBeNull();
    expect(view.getByText(monthLabel('2026-11'))).toBeTruthy();
    expect(
      view.getByText(
        `${BUDGET_STATUS_LABELS.critical} · ${formatUtilizationPercent(november.utilizationPercent)}`,
      ),
    ).toBeTruthy();
    expect(
      view.getByText(
        `${formatCurrency(november.spent, 'MYR')} / ${formatCurrency(november.budget_amount, 'MYR')}`,
      ),
    ).toBeTruthy();
    expect(view.getByText(monthLabel('2026-10'))).toBeTruthy();
    expect(
      view.getByText(`${BUDGET_STATUS_LABELS.over} · ${formatUtilizationPercent(Infinity)}`),
    ).toBeTruthy();
  });

  it('goes back when a back handler is provided', async () => {
    const onBack = jest.fn();
    const { view } = await renderDetails({ onBack });

    await fireEvent.press(view.getByLabelText('Go back'));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('deletes the budget and closes the dialog', async () => {
    const onDelete = jest.fn();
    const { view } = await renderDetails({ onDelete });

    expect(view.queryByText('Delete budget?')).toBeNull();

    await fireEvent.press(view.getByLabelText('Delete budget'));

    expect(view.getByText('Delete budget?')).toBeTruthy();
    expect(
      view.getByText(
        'This removes the Groceries budget for 2026-12. Spending history from transactions is kept.',
      ),
    ).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(view.queryByText('Delete budget?')).toBeNull();
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open and shows a delete error', async () => {
    const onDelete = jest
      .fn()
      .mockRejectedValueOnce(new AppError('Budget is still in use.'))
      .mockRejectedValueOnce({ code: 'unknown' });
    const { view } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete budget'));
    await fireEvent.press(view.getByRole('button', { name: 'Delete' }));

    expect(await view.findByText('Budget is still in use.')).toBeTruthy();
    expect(view.getByText('Delete budget?')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Delete' }));

    expect(await view.findByText('Unable to delete budget.')).toBeTruthy();
    expect(view.queryByText('Budget is still in use.')).toBeNull();
  });

  it('clears the error when delete is opened again and when it is cancelled', async () => {
    const onDelete = jest.fn().mockRejectedValue(new AppError('Budget is still in use.'));
    const { view } = await renderDetails({ onDelete });

    await fireEvent.press(view.getByLabelText('Delete budget'));
    await fireEvent.press(view.getByRole('button', { name: 'Delete' }));
    expect(await view.findByText('Budget is still in use.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Delete budget'));
    expect(view.queryByText('Budget is still in use.')).toBeNull();
    expect(view.getByText('Delete budget?')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(view.queryByText('Delete budget?')).toBeNull();
    });
  });

  it('ignores dismiss while the budget is being deleted', async () => {
    const { view, rerender } = await renderDetails();

    await fireEvent.press(view.getByLabelText('Delete budget'));
    expect(view.getByText('Delete budget?')).toBeTruthy();

    await rerender({ isDeleting: true });

    expect(view.getByLabelText('Delete budget')).toBeDisabled();
    await fireEvent.press(view.getByRole('button', { name: 'Cancel' }));

    expect(view.getByText('Delete budget?')).toBeTruthy();
  });
});
