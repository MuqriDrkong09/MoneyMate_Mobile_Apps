import type { ComponentProps, ReactNode } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

const mockPush = jest.fn();
const mockTheme = {
  dark: false,
  colors: {
    onSurfaceVariant: '#64748B',
    elevation: { level1: '#F1F5F9', level2: '#E2E8F0' },
    outlineVariant: '#CBD5E1',
  },
};
const mockFilters = {
  period: 'month' as 'month' | 'year' | 'custom',
  monthKey: '2026-06',
  year: 2026,
  dateFrom: null as string | null,
  dateTo: null as string | null,
  setPeriod: jest.fn(),
  shiftMonth: jest.fn(),
  shiftYear: jest.fn(),
  setDateFrom: jest.fn(),
  setDateTo: jest.fn(),
  resetFilters: jest.fn(),
};
const mockCaptured: Record<string, Record<string, unknown>[]> = {
  screen: [],
  skeleton: [],
  error: [],
  empty: [],
  metric: [],
  bar: [],
  line: [],
  pie: [],
  budget: [],
  transaction: [],
  section: [],
  date: [],
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/features/analytics/stores/analyticsFiltersStore', () => ({
  useAnalyticsFiltersStore: (selector: (state: typeof mockFilters) => unknown) =>
    selector(mockFilters),
}));

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');
  const actual = jest.requireActual('react-native-paper');
  const Content = ({ children }: { children?: ReactNode }) =>
    React.createElement(View, null, children);
  const Card = ({ children, style }: { children?: ReactNode; style?: unknown }) =>
    React.createElement(View, { style }, children);
  Card.Content = Content;

  return {
    ...actual,
    useTheme: () => mockTheme,
    Text: ({ children, style }: { children?: ReactNode; style?: unknown }) =>
      React.createElement(Text, { style }, children),
    Chip: ({
      children,
      onPress,
      selected,
    }: {
      children?: ReactNode;
      onPress?: () => void;
      selected?: boolean;
    }) =>
      React.createElement(
        Pressable,
        {
          accessibilityLabel: children,
          accessibilityRole: 'button',
          accessibilityState: { selected: Boolean(selected) },
          onPress,
        },
        React.createElement(Text, null, children),
      ),
    IconButton: ({
      accessibilityLabel,
      onPress,
    }: {
      accessibilityLabel?: string;
      onPress?: () => void;
    }) =>
      React.createElement(Pressable, { accessibilityLabel, accessibilityRole: 'button', onPress }),
    Card,
  };
});

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');

  function capture(key: string, props: Record<string, unknown>, node: React.ReactElement) {
    mockCaptured[key].push(props);
    return node;
  }

  return {
    Screen: ({ children, ...props }: { children?: ReactNode }) =>
      capture('screen', props, React.createElement(View, { testID: 'analytics-screen' }, children)),
    Skeleton: (props: Record<string, unknown>) =>
      capture('skeleton', props, React.createElement(View, { testID: 'analytics-skeleton' })),
    ErrorState: (props: { title: string; message: string; onRetry?: () => void }) =>
      capture(
        'error',
        props,
        React.createElement(
          View,
          null,
          React.createElement(Text, null, props.title),
          React.createElement(Text, null, props.message),
          React.createElement(Pressable, {
            accessibilityLabel: 'Retry analytics',
            onPress: props.onRetry,
          }),
        ),
      ),
    EmptyState: (props: {
      title: string;
      description?: string;
      actionLabel?: string;
      onActionPress?: () => void;
    }) =>
      capture(
        'empty',
        props,
        React.createElement(
          View,
          null,
          React.createElement(Text, null, props.title),
          props.description ? React.createElement(Text, null, props.description) : null,
          props.actionLabel && props.onActionPress
            ? React.createElement(Pressable, {
                accessibilityLabel: props.actionLabel,
                onPress: props.onActionPress,
              })
            : null,
        ),
      ),
    SummaryMetricCard: (props: { label: string }) =>
      capture('metric', props, React.createElement(Text, null, props.label)),
    IncomeExpenseBarChart: (props: Record<string, unknown>) =>
      capture('bar', props, React.createElement(View, { testID: 'income-expense-bar' })),
    SpendingTrendLineChart: (props: Record<string, unknown>) =>
      capture('line', props, React.createElement(View, { testID: 'spending-trend' })),
    ExpenseCategoryPieChart: (props: Record<string, unknown>) =>
      capture('pie', props, React.createElement(View, { testID: 'category-pie' })),
    BudgetUtilizationChart: (props: Record<string, unknown>) =>
      capture('budget', props, React.createElement(View, { testID: 'budget-utilization' })),
    TransactionCard: (props: { title: string; onPress?: () => void }) =>
      capture(
        'transaction',
        props,
        React.createElement(
          Pressable,
          { accessibilityLabel: props.title, onPress: props.onPress },
          React.createElement(Text, null, props.title),
        ),
      ),
    SectionHeader: (props: { title: string; actionLabel?: string; onActionPress?: () => void }) =>
      capture(
        'section',
        props,
        React.createElement(
          View,
          null,
          React.createElement(Text, null, props.title),
          props.actionLabel && props.onActionPress
            ? React.createElement(Pressable, {
                accessibilityLabel: props.actionLabel,
                onPress: props.onActionPress,
              })
            : null,
        ),
      ),
    DatePickerField: (props: { label: string; onChange?: (value: string) => void }) =>
      capture(
        'date',
        props,
        React.createElement(
          Pressable,
          {
            accessibilityLabel: `Set ${props.label}`,
            onPress: () => props.onChange?.('2026-06-15'),
          },
          React.createElement(Text, null, props.label),
        ),
      ),
  };
});

import { AnalyticsScreenView } from '@/features/analytics/components/AnalyticsScreenView';
import type { AnalyticsReport } from '@/features/analytics/types';
import type { MoneyTransaction } from '@/features/transactions/types';
import { financeColors, radii, uiIcons } from '@/theme';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';
import { formatRelativeDate, parseDateOnlyString } from '@/utils/date';

interface HostNode {
  props: { style?: StyleProp<ViewStyle> };
  parent: HostNode | null;
}

const transaction: MoneyTransaction = {
  id: 'tx-1',
  user_id: 'user-1',
  title: 'Coffee',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  description: null,
  transaction_date: '2020-01-15',
  payment_method: 'cash',
  created_at: '2020-01-15T00:00:00.000Z',
  updated_at: '2020-01-15T00:00:00.000Z',
  category_name: 'Food',
  category_icon: 'coffee',
};

function createReport(overrides: Partial<AnalyticsReport> = {}): AnalyticsReport {
  return {
    rangeLabel: 'Jun 2026',
    period: 'month',
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    income: 1000,
    expenses: 400,
    net: 600,
    previousIncome: 800,
    previousExpenses: 500,
    previousNet: 300,
    incomeChangePercent: 25,
    expenseChangePercent: -20,
    categoryBreakdown: [
      {
        categoryId: 'cat-food',
        name: 'Food',
        amount: 250,
        percent: 80.6,
        color: '#DC2626',
        icon: 'coffee',
      },
    ],
    highestSpendingCategory: {
      categoryId: 'cat-food',
      name: 'Food',
      amount: 250,
      percent: 80.6,
      color: '#DC2626',
      icon: 'coffee',
    },
    incomeExpenseComparison: [{ label: 'W1', income: 100, expense: 40 }],
    spendingTrend: [{ label: 'W1', value: 40 }],
    budgetUtilization: [
      {
        id: 'budget-1',
        name: 'Food',
        spent: 40,
        limit: 100,
        utilizationPercent: 40,
        status: 'normal',
      },
    ],
    recentActivity: [transaction, { ...transaction, id: 'tx-2', title: 'Salary', type: 'income' }],
    hasIncome: true,
    hasExpenses: true,
    hasBudgets: true,
    hasActivity: true,
    ...overrides,
  };
}

function renderView(overrides: Partial<ComponentProps<typeof AnalyticsScreenView>> = {}) {
  return render(
    <AnalyticsScreenView
      currency="MYR"
      isLoading={false}
      isError={false}
      isRefetching={false}
      error={null}
      onRefresh={jest.fn()}
      onRetry={jest.fn()}
      {...overrides}
    />,
  );
}

function backgroundHost(node: unknown): HostNode | null {
  let current = node as HostNode | null;
  while (current) {
    const style = StyleSheet.flatten(current.props.style);
    if (style?.backgroundColor) {
      return current;
    }
    current = current.parent;
  }
  return null;
}

describe('AnalyticsScreenView', () => {
  beforeEach(() => {
    mockTheme.dark = false;
    mockFilters.period = 'month';
    mockFilters.monthKey = '2026-06';
    mockFilters.year = 2026;
    mockFilters.dateFrom = null;
    mockFilters.dateTo = null;
    mockFilters.setPeriod.mockClear();
    mockFilters.shiftMonth.mockClear();
    mockFilters.shiftYear.mockClear();
    mockFilters.setDateFrom.mockClear();
    mockFilters.setDateTo.mockClear();
    mockFilters.resetFilters.mockClear();
    mockPush.mockClear();
    Object.values(mockCaptured).forEach((list) => {
      list.length = 0;
    });
  });

  it('shows a retryable error when the report failed to load', async () => {
    const onRetry = jest.fn();
    const view = await renderView({
      isError: true,
      error: new Error('Network down'),
      onRetry,
    });

    expect(view.getByText("Couldn't load analytics")).toBeTruthy();
    expect(view.getByText('Network down')).toBeTruthy();
    expect(view.queryByText('Analytics')).toBeNull();
    expect(mockCaptured.screen[0]).toEqual({});
    await fireEvent.press(view.getByLabelText('Retry analytics'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses the fallback error message when the failure has no message', async () => {
    const view = await renderView({ isError: true, error: null });

    expect(view.getByText('Please try again.')).toBeTruthy();
  });

  it('shows the loaded report instead of the error when both are present', async () => {
    const view = await renderView({
      isError: true,
      error: new Error('stale'),
      report: createReport(),
    });

    expect(view.queryByText("Couldn't load analytics")).toBeNull();
    expect(view.getByText('Analytics')).toBeTruthy();
  });

  it('shows the analytics skeleton while the first report is loading', async () => {
    const view = await renderView({ isLoading: true });

    expect(view.getByText('Analytics')).toBeTruthy();
    expect(view.queryByText('Insights from your actual transactions and budgets.')).toBeNull();
    expect(mockCaptured.screen[0]).toEqual({ scrollable: true });
    expect(mockCaptured.skeleton.map((item) => item.height)).toEqual([40, 88, 180, 220]);
    expect(mockCaptured.skeleton.map((item) => item.borderRadius)).toEqual([
      radii.md,
      radii.lg,
      radii.lg,
      radii.lg,
    ]);
  });

  it('keeps the report visible while a later refresh is loading', async () => {
    const onRefresh = jest.fn();
    const view = await renderView({
      isLoading: true,
      isRefetching: true,
      report: createReport(),
      onRefresh,
    });

    expect(mockCaptured.skeleton).toHaveLength(0);
    expect(mockCaptured.screen[0]).toEqual(
      expect.objectContaining({ scrollable: true, refreshing: true, onRefresh }),
    );
    expect(view.getByText('Insights from your actual transactions and budgets.')).toBeTruthy();
  });

  it('shows an empty state before any report exists', async () => {
    const view = await renderView();

    expect(view.getByText('No analytics yet')).toBeTruthy();
    expect(
      view.getByText('Add transactions to see income, spending, and budget insights.'),
    ).toBeTruthy();
    expect(view.getByText('2026-06')).toBeTruthy();
    expect(mockCaptured.empty[0]).toEqual(
      expect.objectContaining({ icon: uiIcons.chart, title: 'No analytics yet' }),
    );
    expect(mockCaptured.empty[0]?.actionLabel).toBeUndefined();
    expect(view.queryByLabelText('Add transaction')).toBeNull();
  });

  it('offers to add a transaction when the selected range has no activity', async () => {
    const view = await renderView({ report: createReport({ hasActivity: false }) });

    expect(view.getByText('Jun 2026')).toBeTruthy();
    expect(view.getByText('No activity in this range')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Add transaction'));
    expect(mockPush).toHaveBeenCalledWith('/transaction/new');
    expect(view.queryByText('Income')).toBeNull();
  });

  it('renders cash flow, charts, budgets, and recent activity', async () => {
    const report = createReport();
    const view = await renderView({ report, isRefetching: false });
    const finance = financeColors.light;

    expect(mockCaptured.metric).toEqual([
      expect.objectContaining({
        label: 'Income',
        amount: 1000,
        currency: 'MYR',
        color: finance.income,
        icon: uiIcons.income,
        signed: true,
      }),
      expect.objectContaining({
        label: 'Expenses',
        amount: -400,
        currency: 'MYR',
        color: finance.expense,
        icon: uiIcons.expense,
        signed: true,
      }),
    ]);
    expect(view.getByText('Net cash flow · Jun 2026')).toBeTruthy();
    expect(view.getByText(formatSignedCurrency(600, 'MYR'))).toBeTruthy();
    expect(
      view.getByText(`vs prior period ${formatCurrency(300, 'MYR')} · income +25% · expenses -20%`),
    ).toBeTruthy();
    expect(
      StyleSheet.flatten(view.getByText(formatSignedCurrency(600, 'MYR')).props.style).color,
    ).toBe(finance.income);
    expect(view.getByText('Highest spending category')).toBeTruthy();
    expect(view.getByText('Food')).toBeTruthy();
    expect(view.getByText(`${formatCurrency(250, 'MYR')} (81%)`)).toBeTruthy();
    expect(
      StyleSheet.flatten(backgroundHost(view.getByText('Net cash flow · Jun 2026'))?.props.style),
    ).toEqual(expect.objectContaining({ backgroundColor: mockTheme.colors.elevation.level2 }));
    expect(
      StyleSheet.flatten(backgroundHost(view.getByText('Highest spending category'))?.props.style),
    ).toEqual(expect.objectContaining({ backgroundColor: mockTheme.colors.elevation.level1 }));

    expect(mockCaptured.bar[0]).toEqual(
      expect.objectContaining({
        points: report.incomeExpenseComparison,
        currency: 'MYR',
        title: 'Weekly income vs expenses',
      }),
    );
    expect(mockCaptured.line[0]).toEqual(
      expect.objectContaining({ points: report.spendingTrend, currency: 'MYR' }),
    );
    expect(mockCaptured.pie[0]).toEqual(
      expect.objectContaining({ items: report.categoryBreakdown, currency: 'MYR' }),
    );
    expect(mockCaptured.budget[0]).toEqual(
      expect.objectContaining({ items: report.budgetUtilization, currency: 'MYR' }),
    );
    expect(mockCaptured.transaction.map((item) => item.title)).toEqual(['Coffee', 'Salary']);
    expect(mockCaptured.transaction[0]).toEqual(
      expect.objectContaining({
        category: 'Food',
        amount: 12.5,
        type: 'expense',
        dateLabel: formatRelativeDate('2020-01-15T12:00:00'),
        currency: 'MYR',
        icon: 'coffee',
      }),
    );

    await fireEvent.press(view.getByLabelText('Manage'));
    await fireEvent.press(view.getByLabelText('See all'));
    await fireEvent.press(view.getByLabelText('Coffee'));
    expect(mockPush).toHaveBeenNthCalledWith(1, '/(tabs)/budgets');
    expect(mockPush).toHaveBeenNthCalledWith(2, '/(tabs)/transactions');
    expect(mockPush).toHaveBeenNthCalledWith(3, '/transaction/tx-1');
  });

  it.each([
    { net: 0, dark: false, color: financeColors.light.income },
    { net: -40, dark: false, color: financeColors.light.expense },
    { net: -40, dark: true, color: financeColors.dark.expense },
  ])('colors a net of $net for dark=$dark', async ({ net, dark, color }) => {
    mockTheme.dark = dark;
    const view = await renderView({ report: createReport({ net }) });

    expect(
      StyleSheet.flatten(view.getByText(formatSignedCurrency(net, 'MYR')).props.style).color,
    ).toBe(color);
    expect(mockCaptured.metric[1]).toEqual(
      expect.objectContaining({
        color: dark ? financeColors.dark.expense : financeColors.light.expense,
      }),
    );
  });

  it('omits unchanged deltas and the highest category when they are absent', async () => {
    const view = await renderView({
      report: createReport({
        incomeChangePercent: null,
        expenseChangePercent: 0,
        highestSpendingCategory: null,
      }),
    });

    expect(
      view.getByText(`vs prior period ${formatCurrency(300, 'MYR')} · expenses 0%`),
    ).toBeTruthy();
    expect(view.queryByText('Highest spending category')).toBeNull();
  });

  it('shows only the income delta when expenses did not change', async () => {
    const view = await renderView({
      report: createReport({ incomeChangePercent: 0.4, expenseChangePercent: null }),
    });

    expect(
      view.getByText(`vs prior period ${formatCurrency(300, 'MYR')} · income +0%`),
    ).toBeTruthy();
  });

  it('explains which charts have nothing to draw', async () => {
    const view = await renderView({
      report: createReport({
        hasExpenses: false,
        hasBudgets: false,
        incomeExpenseComparison: [{ label: 'W1', income: 0, expense: -5 }],
        recentActivity: [],
      }),
    });

    expect(view.getByText('Not enough data to compare income and expenses.')).toBeTruthy();
    expect(view.getByText('No expenses in this range to plot a spending trend.')).toBeTruthy();
    expect(view.getByText('No expense categories to break down yet.')).toBeTruthy();
    expect(
      view.getByText('No budgets in this range. Create budgets to track utilization.'),
    ).toBeTruthy();
    expect(view.getByText('No transactions in this range.')).toBeTruthy();
    expect(view.queryByTestId('income-expense-bar')).toBeNull();
    expect(view.queryByTestId('spending-trend')).toBeNull();
    expect(view.queryByTestId('category-pie')).toBeNull();
    expect(view.queryByTestId('budget-utilization')).toBeNull();

    const emptyHost = backgroundHost(view.getByText('No transactions in this range.'));
    expect(StyleSheet.flatten(emptyHost?.props.style)).toEqual(
      expect.objectContaining({
        backgroundColor: mockTheme.colors.elevation.level1,
        borderColor: mockTheme.colors.outlineVariant,
      }),
    );
    expect(
      StyleSheet.flatten(view.getByText('No transactions in this range.').props.style),
    ).toEqual(
      expect.objectContaining({
        color: mockTheme.colors.onSurfaceVariant,
        textAlign: 'center',
      }),
    );
  });

  it('uses the monthly comparison title outside the month period', async () => {
    mockFilters.period = 'year';
    const view = await renderView({
      report: createReport({
        incomeExpenseComparison: [{ label: 'Jan', income: 0, expense: 1 }],
      }),
    });
    expect(mockCaptured.bar[0]?.title).toBe('Monthly income vs expenses');
    expect(view.getByText('2026')).toBeTruthy();
    expect(view.queryByLabelText('Previous month')).toBeNull();
  });

  it('moves the month and resets the filters from the month controls', async () => {
    const view = await renderView({ report: createReport() });

    expect(view.getByRole('button', { name: 'Month' }).props.accessibilityState.selected).toBe(
      true,
    );
    expect(view.getByRole('button', { name: 'Year' }).props.accessibilityState.selected).toBe(
      false,
    );
    await fireEvent.press(view.getByLabelText('Previous month'));
    await fireEvent.press(view.getByLabelText('Next month'));
    await fireEvent.press(view.getByLabelText('Year'));
    await fireEvent.press(view.getByLabelText('Date range'));
    await fireEvent.press(view.getByLabelText('Month'));
    await fireEvent.press(view.getByLabelText('Reset'));

    expect(mockFilters.shiftMonth).toHaveBeenNthCalledWith(1, -1);
    expect(mockFilters.shiftMonth).toHaveBeenNthCalledWith(2, 1);
    expect(mockFilters.setPeriod).toHaveBeenNthCalledWith(1, 'year');
    expect(mockFilters.setPeriod).toHaveBeenNthCalledWith(2, 'custom');
    expect(mockFilters.setPeriod).toHaveBeenNthCalledWith(3, 'month');
    expect(mockFilters.resetFilters).toHaveBeenCalledTimes(1);
  });

  it('shifts the selected year', async () => {
    mockFilters.period = 'year';
    mockFilters.year = 2024;
    const view = await renderView({ report: createReport() });

    expect(view.getByText('2024')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Year' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(view.getByLabelText('Previous year'));
    await fireEvent.press(view.getByLabelText('Next year'));
    expect(mockFilters.shiftYear).toHaveBeenNthCalledWith(1, -1);
    expect(mockFilters.shiftYear).toHaveBeenNthCalledWith(2, 1);
    expect(view.queryByLabelText('Previous month')).toBeNull();
  });

  it('edits a custom date range and limits each field to the other date', async () => {
    mockFilters.period = 'custom';
    mockFilters.dateFrom = '2026-06-01';
    mockFilters.dateTo = '2026-06-20';
    const view = await renderView({ report: createReport() });

    expect(view.queryByLabelText('Previous month')).toBeNull();
    expect(view.queryByLabelText('Previous year')).toBeNull();
    expect(mockCaptured.date[0]).toEqual(
      expect.objectContaining({
        label: 'From',
        value: '2026-06-01',
        maximumDate: parseDateOnlyString('2026-06-20'),
      }),
    );
    expect(mockCaptured.date[0]?.minimumDate).toBeUndefined();
    expect(StyleSheet.flatten(mockCaptured.date[0]?.style as StyleProp<ViewStyle>)).toEqual({
      flex: 1,
    });
    expect(mockCaptured.date[1]).toEqual(
      expect.objectContaining({
        label: 'To',
        value: '2026-06-20',
        minimumDate: parseDateOnlyString('2026-06-01'),
      }),
    );
    expect(mockCaptured.date[1]?.maximumDate).toBeUndefined();
    expect(mockCaptured.bar[0]?.title).toBe('Monthly income vs expenses');

    await fireEvent.press(view.getByLabelText('Set From'));
    await fireEvent.press(view.getByLabelText('Set To'));
    expect(mockFilters.setDateFrom).toHaveBeenCalledWith('2026-06-15');
    expect(mockFilters.setDateTo).toHaveBeenCalledWith('2026-06-15');
  });

  it('leaves custom date limits open when either date is empty', async () => {
    mockFilters.period = 'custom';
    const view = await renderView();

    expect(mockCaptured.date[0]).toEqual(
      expect.objectContaining({ label: 'From', value: null, maximumDate: undefined }),
    );
    expect(mockCaptured.date[1]).toEqual(
      expect.objectContaining({ label: 'To', value: null, minimumDate: undefined }),
    );
    expect(view.getByText('No analytics yet')).toBeTruthy();
  });
});
