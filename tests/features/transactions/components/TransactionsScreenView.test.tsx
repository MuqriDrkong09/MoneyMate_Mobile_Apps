import type { ReactNode } from 'react';
import { Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TransactionsScreenView } from '@/features/transactions/components/TransactionsScreenView';
import { useTransactionFiltersStore } from '@/features/transactions/stores/transactionFiltersStore';
import type { MoneyTransaction } from '@/features/transactions/types';
import { lightTheme, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';
import { formatRelativeDate, parseDateOnlyString } from '@/utils/date';
import { AppError } from '@/utils/errors';

const mockPush = jest.fn();
const mockLayout: { horizontalGutter: number; contentMaxWidth: number; isCompact: boolean } = {
  horizontalGutter: spacing.xl,
  contentMaxWidth: 390,
  isCompact: true,
};
const mockTransactions: {
  transactions: MoneyTransaction[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  refetch: jest.Mock;
} = {
  transactions: [],
  isLoading: false,
  isError: false,
  error: null,
  isRefetching: false,
  refetch: jest.fn(),
};
const mockCategories: {
  data: { id: string; name: string }[] | undefined;
  type: unknown;
} = {
  data: [{ id: 'cat-food', name: 'Food' }],
  type: undefined,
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
const mockDates: Record<
  string,
  {
    label: string;
    value: string | null;
    onChange: (value: string | null) => void;
    clearable?: boolean;
    maximumDate?: Date;
    minimumDate?: Date;
    style?: StyleProp<ViewStyle>;
  }
> = {};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => mockLayout,
}));

jest.mock('@/features/transactions/hooks/useTransactions', () => ({
  useTransactionsList: () => mockTransactions,
  useCategories: (type?: string) => {
    mockCategories.type = type;
    return { data: mockCategories.data };
  },
}));

jest.mock('@/features/offline/components/SyncStatusBanner', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    SyncStatusBanner: () => React.createElement(Text, null, 'Sync status'),
  };
});

jest.mock('@/components/forms/DatePickerField', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TextInput } = require('react-native');

  return {
    DatePickerField: (props: (typeof mockDates)[string]) => {
      mockDates[props.label] = props;
      return React.createElement(TextInput, {
        accessibilityLabel: props.label,
        value: props.value ?? '',
        onChangeText: (text: string) => props.onChange(text.length > 0 ? text : null),
      });
    },
  };
});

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
    data?: MoneyTransaction[];
    renderItem?: (info: { item: MoneyTransaction; index: number }) => ReactNode;
    keyExtractor?: (item: MoneyTransaction) => string;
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
      { testID: 'transaction-list', style },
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
      accessibilityLabel: 'Refresh transactions',
      accessibilityState: { busy: Boolean(props.refreshing) },
      onPress: props.onRefresh,
    });
  }

  return { __esModule: true, default: MockRefreshControl };
});

const safeArea = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function transaction(overrides: Partial<MoneyTransaction> = {}): MoneyTransaction {
  return {
    id: 'tx-coffee',
    user_id: 'user-1',
    title: 'Coffee',
    amount: 12.5,
    type: 'expense',
    category_id: 'cat-food',
    description: 'Latte',
    transaction_date: '2020-01-15',
    payment_method: 'card',
    created_at: '2020-01-15T00:00:00.000Z',
    updated_at: '2020-01-15T00:00:00.000Z',
    category_name: 'Food',
    category_icon: 'coffee-outline',
    ...overrides,
  };
}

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

type HostNode = { parent: HostNode | null; props: { style?: unknown } };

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

function iconBones(view: {
  container: {
    queryAll: (
      predicate: (node: { props: { style?: unknown } }) => boolean,
    ) => { props: { style?: unknown } }[];
  };
}) {
  return view.container.queryAll((node) => {
    const style = flatten(node.props.style);
    return style?.width === 44 && style?.height === 44 && style?.borderRadius === radii.full;
  });
}

function screen(currency: SupportedCurrency = 'MYR') {
  return (
    <SafeAreaProvider initialMetrics={safeArea}>
      <PaperProvider theme={lightTheme}>
        <TransactionsScreenView currency={currency} />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

describe('TransactionsScreenView', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockTransactions.transactions = [];
    mockTransactions.isLoading = false;
    mockTransactions.isError = false;
    mockTransactions.error = null;
    mockTransactions.isRefetching = false;
    mockTransactions.refetch = jest.fn();
    mockCategories.data = [{ id: 'cat-food', name: 'Food' }];
    mockCategories.type = undefined;
    mockLayout.horizontalGutter = spacing.xl;
    mockLayout.contentMaxWidth = 390;
    mockLayout.isCompact = true;
    mockList.current = null;
    mockRefresh.current = null;
    for (const label of Object.keys(mockDates)) {
      delete mockDates[label];
    }
    useTransactionFiltersStore.getState().resetFilters();
    jest
      .spyOn(Animated, 'timing')
      .mockImplementation(
        () =>
          ({ start: jest.fn(), stop: jest.fn() }) as unknown as ReturnType<typeof Animated.timing>,
      );
    jest
      .spyOn(Animated, 'sequence')
      .mockImplementation(
        () =>
          ({ start: jest.fn(), stop: jest.fn() }) as unknown as ReturnType<
            typeof Animated.sequence
          >,
      );
    jest.spyOn(Animated, 'loop').mockReturnValue({
      start: jest.fn(),
      stop: jest.fn(),
    } as unknown as ReturnType<typeof Animated.loop>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lists transactions and opens one, recurring, or a new transaction', async () => {
    const currency = 'USD' as SupportedCurrency;
    const coffee = transaction();
    const salary = transaction({
      id: 'tx-salary',
      title: 'Salary',
      amount: 5000,
      type: 'income',
      category_name: 'Income',
      category_icon: 'briefcase-outline',
      transaction_date: '2020-02-01',
    });
    mockTransactions.transactions = [coffee, salary];
    mockTransactions.isRefetching = true;
    const view = await render(screen(currency));
    const coffeeLabel = formatRelativeDate(`${coffee.transaction_date}T12:00:00`);
    const salaryLabel = formatRelativeDate(`${salary.transaction_date}T12:00:00`);

    expect(view.getByText('Transactions')).toBeTruthy();
    expect(flatten(view.getByText('Transactions').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(view.getByText('Sync status')).toBeTruthy();
    expect(view.getByText('2 results')).toBeTruthy();
    expect(view.getByText('Coffee')).toBeTruthy();
    expect(view.getByText(`Food · ${coffeeLabel}`)).toBeTruthy();
    expect(view.getByText('Salary')).toBeTruthy();
    expect(view.getByText(`Income · ${salaryLabel}`)).toBeTruthy();
    expect(view.getByLabelText(`Coffee, ${formatCurrency(12.5, currency)}`)).toBeTruthy();
    expect(view.getByLabelText(`Salary, ${formatCurrency(5000, currency)}`)).toBeTruthy();
    expect(mockList.current?.keys).toEqual(['tx-coffee', 'tx-salary']);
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
    expect(flatten(view.getByTestId('transaction-list').parent?.props.style)).toEqual(
      expect.objectContaining({ flex: 1, backgroundColor: lightTheme.colors.background }),
    );
    expect(flatten(view.getByTestId('row-separator').props.style ?? {})).toEqual({});
    const separator = view.getByTestId('row-separator').children[0] as {
      props: { style?: unknown };
    };
    expect(flatten(separator.props.style)).toEqual({ height: spacing.sm });
    expect(mockRefresh.current).toEqual(
      expect.objectContaining({
        refreshing: true,
        tintColor: lightTheme.colors.primary,
        colors: [lightTheme.colors.primary],
      }),
    );
    expect(
      flatten(
        ancestor(
          view.getByText('Recurring transactions'),
          (style) => style.alignSelf === 'flex-start',
        ).props.style,
      ),
    ).toEqual(expect.objectContaining({ alignSelf: 'flex-start', marginBottom: spacing.md }));
    expect(mockCategories.type).toBeUndefined();
    expect(chipByName(view, 'All').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'All categories').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Newest').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(mockDates.From).toEqual(
      expect.objectContaining({ value: null, clearable: true, maximumDate: undefined }),
    );
    expect(mockDates.To).toEqual(
      expect.objectContaining({ value: null, clearable: true, minimumDate: undefined }),
    );
    expect(flatten(mockDates.From.style)).toEqual({ flex: 1 });
    expect(view.queryByText('No transactions found')).toBeNull();
    expect(iconBones(view)).toHaveLength(2);

    await fireEvent.press(view.getByLabelText(`Coffee, ${formatCurrency(12.5, currency)}`));
    expect(mockPush).toHaveBeenCalledWith('/transaction/tx-coffee');

    await fireEvent.press(view.getByText('Recurring transactions'));
    expect(mockPush).toHaveBeenCalledWith('/recurring');

    await fireEvent.press(view.getByText('Add'));
    expect(mockPush).toHaveBeenCalledWith('/transaction/new');

    await fireEvent.press(view.getByLabelText('Refresh transactions'));
    expect(mockTransactions.refetch).toHaveBeenCalledTimes(1);
  });

  it('uses the wider padding on a regular layout', async () => {
    mockLayout.isCompact = false;
    mockLayout.horizontalGutter = spacing.xxxl;
    mockLayout.contentMaxWidth = 720;
    mockTransactions.transactions = [transaction()];
    const view = await render(screen());

    expect(view.getByText('1 result')).toBeTruthy();
    expect(flatten(mockList.current?.contentContainerStyle)).toEqual(
      expect.objectContaining({
        paddingHorizontal: spacing.xxxl,
        paddingTop: spacing.xxl,
        maxWidth: 720,
      }),
    );
  });

  it('filters by search, type, category, date, and sort, then resets', async () => {
    const view = await render(screen());

    await fireEvent.changeText(view.getByLabelText('Search'), 'coffee');
    expect(useTransactionFiltersStore.getState().search).toBe('coffee');
    expect(view.getByLabelText('Search').props.value).toBe('coffee');
    expect(view.getByLabelText('Search').props.placeholder).toBe('Title, category, or description');

    await fireEvent.press(chipByName(view, 'Expense'));
    expect(useTransactionFiltersStore.getState().type).toBe('expense');
    expect(mockCategories.type).toBe('expense');
    expect(chipByName(view, 'Expense').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'All').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    await fireEvent.press(chipByName(view, 'Income'));
    expect(useTransactionFiltersStore.getState().type).toBe('income');
    expect(mockCategories.type).toBe('income');

    await fireEvent.press(chipByName(view, 'Food'));
    expect(useTransactionFiltersStore.getState().categoryId).toBe('cat-food');
    expect(chipByName(view, 'Food').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'All categories').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    await fireEvent.changeText(view.getByLabelText('From'), '2026-01-01');
    await fireEvent.changeText(view.getByLabelText('To'), '2026-01-31');
    expect(useTransactionFiltersStore.getState().dateFrom).toBe('2026-01-01');
    expect(useTransactionFiltersStore.getState().dateTo).toBe('2026-01-31');
    expect(mockDates.From.maximumDate).toEqual(parseDateOnlyString('2026-01-31'));
    expect(mockDates.To.minimumDate).toEqual(parseDateOnlyString('2026-01-01'));
    expect(
      flatten(
        ancestor(view.getByLabelText('From'), (style) => style.flexDirection === 'row').props.style,
      ),
    ).toEqual({ flexDirection: 'row', gap: spacing.sm });

    await fireEvent.changeText(view.getByLabelText('From'), '');
    await fireEvent.changeText(view.getByLabelText('To'), '');
    expect(mockDates.From.maximumDate).toBeUndefined();
    expect(mockDates.To.minimumDate).toBeUndefined();

    await fireEvent.press(chipByName(view, 'Oldest'));
    expect(useTransactionFiltersStore.getState().sort).toBe('oldest');
    expect(chipByName(view, 'Oldest').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(chipByName(view, 'Newest').props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );

    await fireEvent.press(chipByName(view, 'Newest'));
    expect(useTransactionFiltersStore.getState().sort).toBe('newest');

    await fireEvent.press(chipByName(view, 'All'));
    await fireEvent.press(chipByName(view, 'All categories'));
    expect(useTransactionFiltersStore.getState().type).toBe('all');
    expect(useTransactionFiltersStore.getState().categoryId).toBe('all');
    expect(mockCategories.type).toBeUndefined();

    await fireEvent.changeText(view.getByLabelText('Search'), 'rent');
    await fireEvent.press(chipByName(view, 'Reset'));
    expect(useTransactionFiltersStore.getState()).toEqual(
      expect.objectContaining({
        search: '',
        type: 'all',
        categoryId: 'all',
        dateFrom: null,
        dateTo: null,
        sort: 'newest',
      }),
    );
    expect(view.getByLabelText('Search').props.value).toBe('');
  });

  it('shows only the all-categories chip when no categories are loaded', async () => {
    mockCategories.data = undefined;
    const view = await render(screen());

    expect(view.getByText('All categories')).toBeTruthy();
    expect(view.queryByText('Food')).toBeNull();
    expect(flatten(view.getByText('Category').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(flatten(view.getByText('Date range').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(
      flatten(ancestor(chipByName(view, 'All'), (style) => style.flexWrap === 'wrap').props.style),
    ).toEqual({
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.lg,
    });
  });

  it('shows skeletons instead of rows while transactions are loading', async () => {
    mockTransactions.isLoading = true;
    mockTransactions.isError = true;
    mockTransactions.transactions = [transaction()];
    const view = await render(screen());

    expect(view.queryByText("Couldn't load transactions")).toBeNull();
    expect(view.queryByText('Coffee')).toBeNull();
    expect(view.queryByText('No transactions found')).toBeNull();
    expect(view.getByText('1 result')).toBeTruthy();
    expect(iconBones(view)).toHaveLength(3);
    expect(
      flatten(
        ancestor(iconBones(view)[0] as HostNode, (style) => style.gap === spacing.sm).props.style,
      ),
    ).toEqual({ gap: spacing.sm });
  });

  it('offers to add a transaction when none match', async () => {
    const view = await render(screen());

    expect(view.getByText('0 results')).toBeTruthy();
    expect(view.getByText('No transactions found')).toBeTruthy();
    expect(view.getByText('Try another search or add your first transaction.')).toBeTruthy();
    expect(iconBones(view)).toHaveLength(0);

    await fireEvent.press(view.getByText('Add transaction'));
    expect(mockPush).toHaveBeenCalledWith('/transaction/new');
  });

  it('shows a load error and retries without the list', async () => {
    mockTransactions.isError = true;
    mockTransactions.error = new Error('   ');
    const view = await render(screen());

    expect(view.getByText("Couldn't load transactions")).toBeTruthy();
    expect(view.getByText('Please try again.')).toBeTruthy();
    expect(view.queryByText('Transactions')).toBeNull();
    expect(view.queryByText('Add')).toBeNull();
    expect(view.queryByTestId('transaction-list')).toBeNull();

    mockTransactions.error = new AppError('Database is updating');
    await view.rerender(screen());
    expect(view.getByText('Database is updating')).toBeTruthy();

    mockTransactions.error = 'Offline';
    await view.rerender(screen());
    expect(view.getByText('Offline')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(mockTransactions.refetch).toHaveBeenCalledTimes(1);
  });
});
