import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import type { DashboardSummary } from '@/features/dashboard/types';
import { HomeScreenView } from '@/features/dashboard/components/HomeScreenView';
import { darkTheme, financeColors, lightTheme, radii, spacing, uiIcons } from '@/theme';

const mockPush = jest.fn();
const mockLayout = { sectionGap: 32 };
const mockCaptured: {
  screen: { scrollable?: boolean; refreshing?: boolean; onRefresh?: () => void }[];
  skeletons: { height?: number; borderRadius?: number; style?: unknown }[];
  balance: Record<string, unknown>[];
  metrics: Record<string, unknown>[];
  chart: Record<string, unknown>[];
  transactions: Record<string, unknown>[];
  budgets: Record<string, unknown>[];
  sections: { title?: string; actionLabel?: string }[];
  empty: Record<string, unknown>[];
  actions: { id: string; label: string; icon: string; onPress: () => void }[];
} = {
  screen: [],
  skeletons: [],
  balance: [],
  metrics: [],
  chart: [],
  transactions: [],
  budgets: [],
  sections: [],
  empty: [],
  actions: [],
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/hooks', () => ({
  useResponsiveLayout: () => mockLayout,
}));

jest.mock('@/components/charts/IncomeExpenseChart', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    IncomeExpenseChart: (props: Record<string, unknown>) => {
      mockCaptured.chart.push(props);
      return React.createElement(View, { testID: 'income-expense-chart' });
    },
  };
});

jest.mock('@/features/dashboard/components/DashboardGreeting', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');

  return {
    DashboardGreeting: ({ displayName, subtitle }: { displayName: string; subtitle?: string }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(Text, null, displayName),
        React.createElement(Text, null, subtitle),
      ),
  };
});

jest.mock('@/features/offline/components/SyncStatusBanner', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    SyncStatusBanner: () => React.createElement(View, { testID: 'sync-banner' }),
  };
});

jest.mock('@/features/dashboard/components/QuickActionsRow', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, View } = require('react-native');

  return {
    QuickActionsRow: ({
      actions,
    }: {
      actions: { id: string; label: string; icon: string; onPress: () => void }[];
    }) => {
      mockCaptured.actions = actions;
      return React.createElement(
        View,
        null,
        actions.map((action) =>
          React.createElement(Pressable, {
            key: action.id,
            accessibilityLabel: action.label,
            onPress: action.onPress,
          }),
        ),
      );
    },
  };
});

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');

  return {
    Screen: ({
      children,
      scrollable,
      refreshing,
      onRefresh,
    }: {
      children?: ReactNode;
      scrollable?: boolean;
      refreshing?: boolean;
      onRefresh?: () => void;
    }) => {
      mockCaptured.screen.push({ scrollable, refreshing, onRefresh });
      return React.createElement(
        View,
        { testID: 'screen' },
        onRefresh
          ? React.createElement(Pressable, {
              accessibilityLabel: 'Refresh dashboard',
              onPress: onRefresh,
            })
          : null,
        children,
      );
    },
    ErrorState: ({
      title,
      message,
      onRetry,
    }: {
      title: string;
      message: string;
      onRetry?: () => void;
    }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, title),
        React.createElement(Text, null, message),
        React.createElement(Pressable, { accessibilityLabel: 'Retry dashboard', onPress: onRetry }),
      ),
    EmptyState: (props: {
      title: string;
      description?: string;
      actionLabel?: string;
      onActionPress?: () => void;
      icon?: string;
    }) => {
      mockCaptured.empty.push(props);
      return React.createElement(
        View,
        null,
        React.createElement(Text, null, props.title),
        React.createElement(Text, null, props.description),
        React.createElement(Pressable, {
          accessibilityLabel: props.actionLabel,
          onPress: props.onActionPress,
        }),
      );
    },
    Skeleton: (props: { height?: number; borderRadius?: number; style?: unknown }) => {
      mockCaptured.skeletons.push(props);
      return React.createElement(View, { testID: 'skeleton', style: props.style });
    },
    SectionHeader: ({
      title,
      actionLabel,
      onActionPress,
    }: {
      title: string;
      actionLabel?: string;
      onActionPress?: () => void;
    }) => {
      mockCaptured.sections.push({ title, actionLabel });
      return React.createElement(
        View,
        { testID: `section-${title}` },
        React.createElement(Text, null, title),
        actionLabel
          ? React.createElement(Pressable, {
              accessibilityLabel: actionLabel,
              onPress: onActionPress,
            })
          : null,
      );
    },
    BalanceCard: (props: Record<string, unknown>) => {
      mockCaptured.balance.push(props);
      return React.createElement(Text, null, String(props.title));
    },
    SummaryMetricCard: (props: { label: string }) => {
      mockCaptured.metrics.push(props);
      return React.createElement(Text, null, props.label);
    },
    TransactionCard: (props: { title: string }) => {
      mockCaptured.transactions.push(props);
      return React.createElement(Text, null, props.title);
    },
    BudgetProgressCard: (props: { name: string; onPress?: () => void }) => {
      mockCaptured.budgets.push(props);
      return React.createElement(
        Pressable,
        { accessibilityLabel: `${props.name} budget`, onPress: props.onPress },
        React.createElement(Text, null, props.name),
      );
    },
  };
});

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function summary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    monthKey: '2026-12',
    monthLabel: 'December 2026',
    currency: 'MYR',
    totalBalance: 1500,
    monthlyIncome: 2000,
    monthlyExpenses: 500,
    balanceTrendPercent: 12,
    chart: [{ label: 'W1', income: 2000, expense: 500 }],
    recentTransactions: [
      {
        id: 'tx-1',
        title: 'Salary',
        category: 'Income',
        amount: 2000,
        type: 'income',
        occurredAt: '2026-12-01T00:00:00.000Z',
        dateLabel: '1 Dec',
        icon: 'briefcase-outline',
      },
    ],
    budgets: [{ id: 'b1', name: 'Food', spent: 40, limit: 100, icon: 'cart-outline' }],
    ...overrides,
  };
}

function budgets(count: number): DashboardSummary['budgets'] {
  return Array.from({ length: count }, (_, index) => ({
    id: `b${index + 1}`,
    name: `Budget ${index + 1}`,
    spent: 10 * (index + 1),
    limit: 100,
  }));
}

async function renderHome(
  overrides: Partial<ComponentProps<typeof HomeScreenView>> & {
    theme?: typeof lightTheme;
  } = {},
) {
  const { theme = lightTheme, ...props } = overrides;
  const viewProps = {
    displayName: 'Ahmad',
    currency: 'MYR' as const,
    isLoading: false,
    isError: false,
    isRefetching: false,
    error: null as unknown,
    onRefresh: jest.fn(),
    onRetry: jest.fn(),
    ...props,
  };
  const view = await render(
    <PaperProvider theme={theme}>
      <HomeScreenView {...viewProps} />
    </PaperProvider>,
  );
  return { ...view, props: viewProps };
}

describe('HomeScreenView', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockLayout.sectionGap = 32;
    mockCaptured.screen = [];
    mockCaptured.skeletons = [];
    mockCaptured.balance = [];
    mockCaptured.metrics = [];
    mockCaptured.chart = [];
    mockCaptured.transactions = [];
    mockCaptured.budgets = [];
    mockCaptured.sections = [];
    mockCaptured.empty = [];
    mockCaptured.actions = [];
  });

  it.each<[string, unknown, string]>([
    ['an error message', new Error('Offline'), 'Offline'],
    ['a blank error', new Error('   '), 'Please try again.'],
    ['a non-error', { code: 'X' }, 'Please try again.'],
  ])('shows the dashboard error for %s', async (_label, error, message) => {
    const { getByText, getByLabelText, queryByTestId, queryByText, props } = await renderHome({
      isError: true,
      isLoading: true,
      error,
    });

    expect(getByText("Couldn't load dashboard")).toBeTruthy();
    expect(getByText(message)).toBeTruthy();
    expect(queryByText('Ahmad')).toBeNull();
    expect(queryByTestId('skeleton')).toBeNull();
    expect(mockCaptured.screen.at(-1)).toEqual({
      scrollable: undefined,
      refreshing: undefined,
      onRefresh: undefined,
    });

    await fireEvent.press(getByLabelText('Retry dashboard'));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a loading greeting and skeleton stack before data arrives', async () => {
    const { getByText, getAllByTestId, queryByText, queryByTestId } = await renderHome({
      isLoading: true,
    });

    expect(getByText('Ahmad')).toBeTruthy();
    expect(getByText('Loading your overview…')).toBeTruthy();
    expect(queryByText("Couldn't load dashboard")).toBeNull();
    expect(queryByTestId('sync-banner')).toBeNull();
    expect(mockCaptured.screen.at(-1)?.scrollable).toBe(true);
    expect(mockCaptured.skeletons).toEqual([
      { height: 140, borderRadius: radii.lg },
      { height: 88, borderRadius: radii.lg, style: { flex: 1 } },
      { height: 88, borderRadius: radii.lg, style: { flex: 1 } },
      { height: 180, borderRadius: radii.lg },
      { height: 72, borderRadius: radii.md },
      { height: 72, borderRadius: radii.md },
    ]);
    const skeletons = getAllByTestId('skeleton');
    expect(flatten(skeletons[0]?.parent?.props.style)).toEqual({ gap: spacing.md });
    expect(flatten(skeletons[1]?.parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.md,
    });
  });

  it('offers to add an expense when there is no financial data', async () => {
    const { getByText, queryByText, getByLabelText } = await renderHome();

    expect(getByText('No financial data yet')).toBeTruthy();
    expect(getByText('Add your first income or expense to see your dashboard.')).toBeTruthy();
    expect(queryByText('Ahmad')).toBeNull();
    expect(mockCaptured.empty[0]).toEqual(
      expect.objectContaining({
        actionLabel: 'Add expense',
        icon: uiIcons.chart,
      }),
    );

    await fireEvent.press(getByLabelText('Add expense'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/transaction/new',
      params: { type: 'expense' },
    });
  });

  it('shows balances, activity, and actions for the loaded month', async () => {
    const data = summary();
    const { getByText, getByLabelText, getByTestId, props } = await renderHome({
      summary: data,
      isRefetching: true,
      isError: true,
      isLoading: true,
    });

    expect(getByText('December 2026')).toBeTruthy();
    expect(getByTestId('sync-banner')).toBeTruthy();
    expect(getByText('Total balance')).toBeTruthy();
    expect(mockCaptured.balance[0]).toEqual({
      balance: 1500,
      currency: 'MYR',
      title: 'Total balance',
      subtitle: 'Income minus expenses',
      trendPercent: 12,
    });
    expect(mockCaptured.metrics).toEqual([
      expect.objectContaining({
        label: 'Income',
        amount: 2000,
        currency: 'MYR',
        color: financeColors.light.income,
        icon: uiIcons.income,
        signed: true,
      }),
      expect.objectContaining({
        label: 'Expenses',
        amount: -500,
        currency: 'MYR',
        color: financeColors.light.expense,
        icon: uiIcons.expense,
        signed: true,
      }),
    ]);
    expect(flatten(getByText('Income').parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: 32,
    });
    expect(flatten(getByTestId('section-This month').parent?.props.style)).toEqual({
      marginTop: 32,
    });
    expect(mockCaptured.chart[0]).toEqual({ points: data.chart, currency: 'MYR' });
    expect(mockCaptured.transactions[0]).toEqual({
      title: 'Salary',
      category: 'Income',
      amount: 2000,
      type: 'income',
      dateLabel: '1 Dec',
      currency: 'MYR',
      icon: 'briefcase-outline',
    });
    expect(flatten(getByText('Salary').parent?.props.style)).toEqual({ gap: spacing.sm });
    expect(mockCaptured.budgets[0]).toEqual(
      expect.objectContaining({
        name: 'Food',
        spent: 40,
        limit: 100,
        remaining: 60,
        utilizationPercent: 40,
        status: 'normal',
        currency: 'MYR',
      }),
    );
    expect(mockCaptured.sections).toEqual([
      { title: 'This month', actionLabel: undefined },
      { title: 'Recent transactions', actionLabel: 'See all' },
      { title: 'Budgets', actionLabel: 'Manage' },
    ]);
    expect(flatten(getByText('Quick actions').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.md }),
    );
    expect(flatten(getByText('Quick actions').parent?.props.style)).toEqual({
      marginTop: 32,
      marginBottom: spacing.lg,
    });
    expect(mockCaptured.actions.map((action) => [action.id, action.label, action.icon])).toEqual([
      ['add-income', 'Add income', uiIcons.income],
      ['add-expense', 'Add expense', uiIcons.expense],
      ['view-transactions', 'Transactions', 'swap-horizontal'],
      ['manage-budgets', 'Budgets', 'wallet-outline'],
    ]);
    expect(mockCaptured.screen.at(-1)).toEqual(
      expect.objectContaining({ scrollable: true, refreshing: true, onRefresh: props.onRefresh }),
    );

    await fireEvent.press(getByLabelText('Refresh dashboard'));
    expect(props.onRefresh).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText('Add income'));
    await fireEvent.press(getByLabelText('Add expense'));
    expect(mockPush).toHaveBeenNthCalledWith(1, {
      pathname: '/transaction/new',
      params: { type: 'income' },
    });
    expect(mockPush).toHaveBeenNthCalledWith(2, {
      pathname: '/transaction/new',
      params: { type: 'expense' },
    });
    await fireEvent.press(getByLabelText('Transactions'));
    await fireEvent.press(getByLabelText('See all'));
    expect(mockPush).toHaveBeenNthCalledWith(3, '/(tabs)/transactions');
    expect(mockPush).toHaveBeenNthCalledWith(4, '/(tabs)/transactions');
    await fireEvent.press(getByLabelText('Budgets'));
    await fireEvent.press(getByLabelText('Manage'));
    await fireEvent.press(getByLabelText('Food budget'));
    expect(mockPush).toHaveBeenNthCalledWith(5, '/(tabs)/budgets');
    expect(mockPush).toHaveBeenNthCalledWith(6, '/(tabs)/budgets');
    expect(mockPush).toHaveBeenNthCalledWith(7, '/(tabs)/budgets');
  });

  it('uses the dark income and expense colors', async () => {
    const { getByText } = await renderHome({
      theme: darkTheme,
      summary: summary(),
    });

    expect(getByText('Income')).toBeTruthy();
    expect(mockCaptured.metrics[0]).toEqual(
      expect.objectContaining({ color: financeColors.dark.income }),
    );
    expect(mockCaptured.metrics[1]).toEqual(
      expect.objectContaining({ color: financeColors.dark.expense }),
    );
  });

  it('shows the chart when only income or only expenses were recorded', async () => {
    const expensesOnly = await renderHome({
      summary: summary({
        monthlyIncome: 0,
        monthlyExpenses: 80,
        recentTransactions: [],
        budgets: [],
      }),
    });
    expect(expensesOnly.getByTestId('income-expense-chart')).toBeTruthy();
    expect(mockCaptured.metrics[1]).toEqual(expect.objectContaining({ amount: -80 }));

    const incomeOnly = await renderHome({
      summary: summary({ monthlyIncome: 80, monthlyExpenses: 0 }),
    });
    expect(incomeOnly.getByTestId('income-expense-chart')).toBeTruthy();
    expect(mockCaptured.chart.at(-1)).toEqual(expect.objectContaining({ currency: 'MYR' }));
  });

  it('shows empty sections and keeps a zero or missing trend', async () => {
    const quiet = summary({
      monthlyIncome: 0,
      monthlyExpenses: 0,
      balanceTrendPercent: null,
      recentTransactions: [],
      budgets: [],
    });
    const { getByText, queryByTestId } = await renderHome({
      summary: quiet,
      isRefetching: false,
    });

    expect(queryByTestId('income-expense-chart')).toBeNull();
    expect(
      getByText('No activity this month yet. Add income or expenses to see the chart.'),
    ).toBeTruthy();
    expect(getByText('Your latest income and expenses will show up here.')).toBeTruthy();
    expect(getByText('Create category budgets to track spending this month.')).toBeTruthy();
    expect(mockCaptured.balance[0]).toEqual(expect.objectContaining({ trendPercent: undefined }));
    expect(
      flatten(
        getByText('No activity this month yet. Add income or expenses to see the chart.').props
          .style,
      ),
    ).toEqual(
      expect.objectContaining({
        textAlign: 'center',
        color: lightTheme.colors.onSurfaceVariant,
      }),
    );
    expect(
      flatten(
        getByText('No activity this month yet. Add income or expenses to see the chart.').parent
          ?.props.style,
      ),
    ).toEqual(
      expect.objectContaining({
        backgroundColor: lightTheme.colors.elevation.level1,
        borderColor: lightTheme.colors.outlineVariant,
        borderRadius: radii.lg,
        borderWidth: StyleSheet.hairlineWidth,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.lg,
      }),
    );

    mockCaptured.balance = [];
    const zeroTrend = await renderHome({
      summary: summary({ balanceTrendPercent: 0 }),
    });
    expect(zeroTrend.getByText('Total balance')).toBeTruthy();
    expect(mockCaptured.balance.at(-1)).toEqual(expect.objectContaining({ trendPercent: 0 }));
  });

  it('shows only the first four budgets', async () => {
    const { getByText, queryByText, getByLabelText } = await renderHome({
      summary: summary({ budgets: budgets(5), recentTransactions: [] }),
    });

    expect(getByText('Budget 1')).toBeTruthy();
    expect(getByText('Budget 4')).toBeTruthy();
    expect(queryByText('Budget 5')).toBeNull();
    expect(mockCaptured.budgets).toHaveLength(4);
    expect(mockCaptured.budgets[3]).toEqual(
      expect.objectContaining({
        name: 'Budget 4',
        spent: 40,
        limit: 100,
        remaining: 60,
        utilizationPercent: 40,
        status: 'normal',
      }),
    );

    await fireEvent.press(getByLabelText('Budget 1 budget'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/budgets');
  });
});
