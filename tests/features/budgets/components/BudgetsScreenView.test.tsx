import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { BudgetsScreenView } from '@/features/budgets/components/BudgetsScreenView';
import type { BudgetStatus } from '@/features/budgets/config/budgetThresholds';
import { useBudgetFiltersStore } from '@/features/budgets/stores/budgetFiltersStore';
import type { BudgetProgress } from '@/features/budgets/types';
import { lightTheme, radii, spacing, uiIcons } from '@/theme';
import { formatMonthLabel, parseMonthKey, toMonthKey } from '@/utils/date';

const mockPush = jest.fn();
const mockLayout: { horizontalGutter: number; contentMaxWidth: number; isCompact: boolean } = {
  horizontalGutter: spacing.xl,
  contentMaxWidth: 390,
  isCompact: true,
};
const mockBudgets: {
  budgets: BudgetProgress[];
  monthKey: string;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  refetch: jest.Mock;
} = {
  budgets: [],
  monthKey: '2026-06',
  isLoading: false,
  isError: false,
  error: null,
  isRefetching: false,
  refetch: jest.fn(),
};
const mockList: { current: Record<string, unknown> | null } = { current: null };
const mockRefresh: {
  current: {
    refreshing?: boolean;
    onRefresh?: () => void;
    tintColor?: string;
    colors?: string[];
  } | null;
} = { current: null };
const mockCaptured: {
  cards: Record<string, unknown>[];
  skeletons: Record<string, unknown>[];
  sections: string[];
  empty: Record<string, unknown> | null;
  error: Record<string, unknown> | null;
} = {
  cards: [],
  skeletons: [],
  sections: [],
  empty: null,
  error: null,
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/features/budgets/hooks/useBudgets', () => ({
  useBudgetsForMonth: () => mockBudgets,
}));

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => mockLayout,
}));

jest.mock('react-native/Libraries/Lists/FlatList', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  function MockFlatList({
    data = [],
    renderItem,
    keyExtractor,
    ListHeaderComponent,
    ListEmptyComponent,
    ItemSeparatorComponent,
    style,
    refreshControl,
    ...rest
  }: {
    data?: BudgetProgress[];
    renderItem?: (info: { item: BudgetProgress; index: number }) => ReactNode;
    keyExtractor?: (item: BudgetProgress) => string;
    ListHeaderComponent?: ReactNode;
    ListEmptyComponent?: ReactNode;
    ItemSeparatorComponent?: () => ReactNode;
    style?: unknown;
    refreshControl?: ReactNode;
    contentContainerStyle?: unknown;
    keyboardShouldPersistTaps?: string;
    initialNumToRender?: number;
    windowSize?: number;
  }) {
    const keys = data.map((item) => keyExtractor?.(item));
    mockList.current = { ...rest, style, data, keys, refreshControl };
    return React.createElement(
      View,
      { testID: 'budget-list', style },
      ListHeaderComponent,
      data.length > 0
        ? data.map((item, index) =>
            React.createElement(
              View,
              { key: keys[index] },
              index > 0 && ItemSeparatorComponent
                ? React.createElement(
                    View,
                    { testID: 'row-separator' },
                    React.createElement(ItemSeparatorComponent, null),
                  )
                : null,
              renderItem?.({ item, index }),
            ),
          )
        : ListEmptyComponent,
      refreshControl,
    );
  }

  return { __esModule: true, default: MockFlatList };
});

jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable } = require('react-native');

  function MockRefreshControl(props: {
    refreshing?: boolean;
    onRefresh?: () => void;
    tintColor?: string;
    colors?: string[];
  }) {
    mockRefresh.current = props;
    return React.createElement(Pressable, {
      accessibilityLabel: 'Refresh budgets',
      accessibilityState: { busy: Boolean(props.refreshing) },
      onPress: props.onRefresh,
    });
  }

  return { __esModule: true, default: MockRefreshControl };
});

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    FAB: ({
      accessibilityLabel,
      onPress,
      style,
      color,
      icon,
      label,
    }: {
      accessibilityLabel?: string;
      onPress?: () => void;
      style?: unknown;
      color?: string;
      icon?: string;
      label?: string;
    }) =>
      React.createElement(
        Pressable,
        { accessibilityLabel, onPress, style, testID: 'budget-fab' },
        React.createElement(Text, null, label),
        React.createElement(Text, { testID: 'budget-fab-icon' }, icon),
        React.createElement(Text, { testID: 'budget-fab-color' }, color),
      ),
  };
});

jest.mock('@/components', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');

  return {
    Screen: ({ children }: { children?: ReactNode }) =>
      React.createElement(View, { testID: 'screen' }, children),
    Skeleton: (props: Record<string, unknown>) => {
      mockCaptured.skeletons.push(props);
      return React.createElement(View, { testID: 'budget-skeleton' });
    },
    SectionHeader: ({ title }: { title: string }) => {
      mockCaptured.sections.push(title);
      return React.createElement(Text, null, title);
    },
    EmptyState: (props: {
      title: string;
      description?: string;
      actionLabel?: string;
      onActionPress?: () => void;
      icon?: string;
    }) => {
      mockCaptured.empty = props;
      return React.createElement(
        View,
        null,
        React.createElement(Text, null, props.title),
        React.createElement(Text, null, props.description),
        React.createElement(
          Pressable,
          { accessibilityLabel: 'Empty create budget', onPress: props.onActionPress },
          React.createElement(Text, null, props.actionLabel),
        ),
      );
    },
    ErrorState: (props: { title: string; message: string; onRetry?: () => void }) => {
      mockCaptured.error = props;
      return React.createElement(
        View,
        null,
        React.createElement(Text, null, props.title),
        React.createElement(Text, null, props.message),
        React.createElement(
          Pressable,
          { accessibilityLabel: 'Retry budgets', onPress: props.onRetry },
          React.createElement(Text, null, 'Retry budgets'),
        ),
      );
    },
    BudgetProgressCard: (props: {
      name: string;
      onPress?: () => void;
      currency?: string;
      spent?: number;
      limit?: number;
      remaining?: number;
      utilizationPercent?: number;
      status?: string;
    }) => {
      mockCaptured.cards.push(props);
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

function progress(id: string, name: string, status: BudgetStatus = 'normal'): BudgetProgress {
  return {
    budget: {
      id,
      user_id: 'u',
      category_id: `cat-${id}`,
      budget_amount: 100,
      month: '2026-06',
      year: 2026,
      created_at: '2026-06-01T00:00:00.000Z',
      updated_at: '2026-06-01T00:00:00.000Z',
      category_name: name,
      category_icon: 'cart-outline',
    },
    spent: 40,
    remaining: 60,
    utilizationPercent: 40,
    status,
  };
}

function screen() {
  return (
    <PaperProvider theme={lightTheme}>
      <BudgetsScreenView currency="MYR" />
    </PaperProvider>
  );
}

describe('BudgetsScreenView', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockBudgets.budgets = [];
    mockBudgets.monthKey = '2026-06';
    mockBudgets.isLoading = false;
    mockBudgets.isError = false;
    mockBudgets.error = null;
    mockBudgets.isRefetching = false;
    mockBudgets.refetch = jest.fn();
    mockLayout.horizontalGutter = spacing.xl;
    mockLayout.contentMaxWidth = 390;
    mockLayout.isCompact = true;
    mockList.current = null;
    mockRefresh.current = null;
    mockCaptured.cards = [];
    mockCaptured.skeletons = [];
    mockCaptured.sections = [];
    mockCaptured.empty = null;
    mockCaptured.error = null;
    useBudgetFiltersStore.getState().resetFilters();
    useBudgetFiltersStore.getState().setMonthKey('2026-06');
  });

  it('lists the month budgets and opens create or a budget', async () => {
    mockBudgets.budgets = [progress('food', 'Food'), progress('transport', 'Transport')];
    mockBudgets.isRefetching = true;
    const view = await render(screen());

    expect(view.getByText('Budgets')).toBeTruthy();
    expect(flatten(view.getByText('Budgets').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(
      flatten(view.getByText('Track monthly spending limits by category.').props.style),
    ).toEqual(
      expect.objectContaining({
        color: lightTheme.colors.onSurfaceVariant,
        marginBottom: spacing.md,
      }),
    );
    expect(view.getByText(formatMonthLabel(parseMonthKey('2026-06')))).toBeTruthy();
    expect(view.getByText('2 budgets')).toBeTruthy();
    expect(mockCaptured.cards).toEqual([
      expect.objectContaining({
        name: 'Food',
        spent: 40,
        limit: 100,
        remaining: 60,
        utilizationPercent: 40,
        status: 'normal',
        currency: 'MYR',
      }),
      expect.objectContaining({ name: 'Transport', currency: 'MYR' }),
    ]);
    expect(mockList.current?.keys).toEqual(['food', 'transport']);
    expect(mockList.current).toEqual(
      expect.objectContaining({
        keyboardShouldPersistTaps: 'handled',
        initialNumToRender: 8,
        windowSize: 8,
      }),
    );
    expect(flatten(mockList.current?.style)).toEqual(expect.objectContaining({ flex: 1 }));
    expect(flatten(mockList.current?.contentContainerStyle)).toEqual(
      expect.objectContaining({
        flexGrow: 1,
        width: '100%',
        alignSelf: 'center',
        paddingBottom: spacing.massive * 2,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
        maxWidth: 390,
      }),
    );
    expect(flatten(view.getByTestId('budget-list').parent?.props.style)).toEqual(
      expect.objectContaining({ flex: 1, backgroundColor: lightTheme.colors.background }),
    );
    const separator = view.getByTestId('row-separator').children[0] as {
      props: { style?: unknown };
    };
    expect(flatten(separator.props.style)).toEqual({ height: spacing.md });
    expect(chipByName(view, 'All').props.accessibilityState?.selected).toBe(true);
    expect(chipByName(view, 'Name').props.accessibilityState?.selected).toBe(true);
    expect(mockRefresh.current).toEqual(
      expect.objectContaining({
        refreshing: true,
        tintColor: lightTheme.colors.primary,
        colors: [lightTheme.colors.primary],
      }),
    );

    await fireEvent.press(view.getByLabelText('Food budget'));
    expect(mockPush).toHaveBeenCalledWith('/budget/food');

    await fireEvent.press(view.getByLabelText('Refresh budgets'));
    expect(mockBudgets.refetch).toHaveBeenCalledTimes(1);

    expect(view.getByText('Add')).toBeTruthy();
    expect(view.getByTestId('budget-fab-icon').props.children).toBe(uiIcons.add);
    expect(view.getByTestId('budget-fab-color').props.children).toBe(lightTheme.colors.onPrimary);
    expect(flatten(view.getByTestId('budget-fab').props.style)).toEqual(
      expect.objectContaining({
        position: 'absolute',
        right: spacing.lg,
        bottom: spacing.xl,
        borderRadius: radii.full,
        backgroundColor: lightTheme.colors.primary,
      }),
    );
    await fireEvent.press(view.getByLabelText('Create budget'));
    expect(mockPush).toHaveBeenCalledWith('/budget/new?month=2026-06');
  });

  it('uses the wider content padding on a regular layout', async () => {
    mockLayout.isCompact = false;
    mockLayout.horizontalGutter = spacing.xxxl;
    mockLayout.contentMaxWidth = 720;
    mockBudgets.budgets = [progress('food', 'Food')];
    const view = await render(screen());

    expect(view.getByText('1 budget')).toBeTruthy();
    expect(flatten(mockList.current?.contentContainerStyle)).toEqual(
      expect.objectContaining({
        paddingHorizontal: spacing.xxxl,
        paddingTop: spacing.xxl,
        maxWidth: 720,
      }),
    );
  });

  it('shows skeletons instead of rows while budgets are loading', async () => {
    mockBudgets.isLoading = true;
    mockBudgets.isError = true;
    mockBudgets.budgets = [progress('food', 'Food')];
    const view = await render(screen());

    expect(view.queryByText("Couldn't load budgets")).toBeNull();
    expect(view.queryByLabelText('Food budget')).toBeNull();
    expect(view.getByText('1 budget')).toBeTruthy();
    expect(view.getAllByTestId('budget-skeleton')).toHaveLength(2);
    expect(mockCaptured.skeletons).toEqual([
      { height: 96, borderRadius: radii.lg },
      { height: 96, borderRadius: radii.lg },
    ]);
    expect(flatten(view.getAllByTestId('budget-skeleton')[0].parent?.props.style)).toEqual({
      gap: spacing.md,
    });
    expect(mockCaptured.empty).toBeNull();
  });

  it('offers to create a budget when the month has none', async () => {
    const view = await render(screen());

    expect(view.getByText('0 budgets')).toBeTruthy();
    expect(view.getByText('No budgets this month')).toBeTruthy();
    expect(
      view.getByText('Create a category budget to track spending against a monthly limit.'),
    ).toBeTruthy();
    expect(mockCaptured.empty).toEqual(
      expect.objectContaining({
        title: 'No budgets this month',
        actionLabel: 'Create budget',
        icon: 'wallet-outline',
      }),
    );
    expect(mockCaptured.skeletons).toEqual([]);

    await fireEvent.press(view.getByLabelText('Empty create budget'));
    expect(mockPush).toHaveBeenCalledWith('/budget/new?month=2026-06');
  });

  it('shows a load error and retries', async () => {
    mockBudgets.isError = true;
    mockBudgets.error = new Error('   ');
    const view = await render(screen());

    expect(view.getByTestId('screen')).toBeTruthy();
    expect(view.getByText("Couldn't load budgets")).toBeTruthy();
    expect(view.getByText('Please try again.')).toBeTruthy();
    expect(view.queryByLabelText('Create budget')).toBeNull();

    mockBudgets.error = new Error('Offline');
    await view.rerender(screen());
    expect(view.getByText('Offline')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Retry budgets'));
    expect(mockBudgets.refetch).toHaveBeenCalledTimes(1);
  });

  it('changes the month, status, and sort, then resets them', async () => {
    const view = await render(screen());
    const june = formatMonthLabel(parseMonthKey('2026-06'));
    const may = formatMonthLabel(parseMonthKey('2026-05'));
    const july = formatMonthLabel(parseMonthKey('2026-07'));

    expect(view.getByText(june)).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Previous month'));
    expect(useBudgetFiltersStore.getState().monthKey).toBe('2026-05');
    expect(view.getByText(may)).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Create budget'));
    expect(mockPush).toHaveBeenCalledWith('/budget/new?month=2026-06');

    await fireEvent.press(view.getByLabelText('Next month'));
    expect(view.getByText(june)).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Next month'));
    expect(useBudgetFiltersStore.getState().monthKey).toBe('2026-07');
    expect(view.getByText(july)).toBeTruthy();

    await fireEvent.press(view.getByText('Normal'));
    expect(useBudgetFiltersStore.getState().status).toBe('normal');
    expect(chipByName(view, 'Normal').props.accessibilityState?.selected).toBe(true);
    expect(chipByName(view, 'All').props.accessibilityState?.selected).toBe(false);

    await fireEvent.press(view.getByText('Approaching limit'));
    expect(useBudgetFiltersStore.getState().status).toBe('approaching');
    await fireEvent.press(view.getByText('Almost exhausted'));
    expect(useBudgetFiltersStore.getState().status).toBe('critical');
    await fireEvent.press(view.getByText('Over budget'));
    expect(useBudgetFiltersStore.getState().status).toBe('over');
    await fireEvent.press(view.getByText('All'));
    expect(useBudgetFiltersStore.getState().status).toBe('all');

    await fireEvent.press(view.getByText('Utilization'));
    expect(useBudgetFiltersStore.getState().sort).toBe('utilization');
    expect(chipByName(view, 'Utilization').props.accessibilityState?.selected).toBe(true);
    expect(chipByName(view, 'Name').props.accessibilityState?.selected).toBe(false);

    await fireEvent.press(view.getByText('Remaining'));
    expect(useBudgetFiltersStore.getState().sort).toBe('remaining');
    expect(chipByName(view, 'Remaining').props.accessibilityState?.selected).toBe(true);

    await fireEvent.press(view.getByText('Name'));
    expect(useBudgetFiltersStore.getState().sort).toBe('name');

    await fireEvent.press(view.getByText('Reset'));
    expect(useBudgetFiltersStore.getState().status).toBe('all');
    expect(useBudgetFiltersStore.getState().sort).toBe('name');
    expect(useBudgetFiltersStore.getState().monthKey).toBe(toMonthKey(new Date()));
    expect(view.getByText(formatMonthLabel(parseMonthKey(toMonthKey(new Date()))))).toBeTruthy();
  });
});
