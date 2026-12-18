import { Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render, type RenderResult } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RecurringScreenView } from '@/features/recurring/components/RecurringScreenView';
import type { RecurringRecord } from '@/services/supabase/recurringTransactionRepository';
import { lightTheme, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

const mockPush = jest.fn();
const mockQuery: {
  data: RecurringRecord[] | null | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  refetch: jest.Mock;
} = {
  data: [],
  isLoading: false,
  isError: false,
  error: null,
  isRefetching: false,
  refetch: jest.fn(),
};
const mockToggle = { mutate: jest.fn() };
const mockRemove = { mutate: jest.fn() };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/features/recurring/hooks/useRecurring', () => ({
  useRecurringList: () => mockQuery,
  useToggleRecurring: () => mockToggle,
  useDeleteRecurring: () => mockRemove,
}));

const safeArea = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function item(overrides: Partial<RecurringRecord> = {}): RecurringRecord {
  return {
    id: 'rec-rent',
    user_id: 'user-1',
    account_id: 'acc-1',
    category_id: 'cat-housing',
    type: 'expense',
    amount: 1450,
    title: 'Rent',
    description: null,
    payment_method: 'bank_transfer',
    frequency: 'monthly',
    start_date: '2026-12-01',
    end_date: null,
    next_run_at: '2026-12-20T15:30:00.000Z',
    is_active: true,
    category_name: 'Housing',
    ...overrides,
  };
}

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function ancestor(
  node: RenderResult['getByText'] extends (name: string) => infer T ? T : never,
  match: (style: ViewStyle) => boolean,
) {
  let current: { parent: typeof node | null; props: { style?: unknown } } | null = node;
  while (current) {
    if (match(flatten(current.props.style) ?? {})) {
      return current;
    }
    current = current.parent;
  }
  throw new Error('Styled ancestor was not found');
}

function hostWithRefresh(view: RenderResult) {
  let current: { parent: typeof current | null; props: Record<string, unknown> } | null =
    view.getByText('Recurring') as unknown as {
      parent: typeof current | null;
      props: Record<string, unknown>;
    };
  while (current) {
    if (current.props.refreshControl) {
      return current;
    }
    current = current.parent;
  }
  throw new Error('Refreshing screen was not found');
}

function skeletons(view: RenderResult) {
  return view.container.queryAll((node) => {
    const style = flatten(node.props.style);
    return style?.height === 120 && style?.borderRadius === radii.lg;
  });
}

function screen(currency: SupportedCurrency = 'MYR') {
  return (
    <SafeAreaProvider initialMetrics={safeArea}>
      <PaperProvider theme={lightTheme}>
        <RecurringScreenView currency={currency} />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

function setQueryData(value: RecurringRecord[] | null | undefined) {
  Object.defineProperty(mockQuery, 'data', {
    configurable: true,
    enumerable: true,
    writable: true,
    value,
  });
}

describe('RecurringScreenView', () => {
  beforeEach(() => {
    mockPush.mockClear();
    setQueryData([]);
    mockQuery.isLoading = false;
    mockQuery.isError = false;
    mockQuery.error = null;
    mockQuery.isRefetching = false;
    mockQuery.refetch = jest.fn();
    mockToggle.mutate.mockReset();
    mockRemove.mutate.mockReset();
    jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.timing>,
    );
    jest.spyOn(Animated, 'sequence').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.sequence>,
    );
    jest.spyOn(Animated, 'loop').mockReturnValue({
      start: jest.fn(),
      stop: jest.fn(),
    } as unknown as ReturnType<typeof Animated.loop>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('explains how recurring items post and can refresh or add one', async () => {
    mockQuery.isRefetching = true;
    const view = await render(screen());
    const refresh = hostWithRefresh(view).props.refreshControl as {
      props: {
        refreshing?: boolean;
        onRefresh?: () => void;
        tintColor?: string;
        colors?: string[];
      };
    };

    expect(view.getByText('Recurring')).toBeTruthy();
    expect(flatten(view.getByText('Recurring').props.style)).toEqual(
      expect.objectContaining({ marginBottom: spacing.sm }),
    );
    expect(
      view.getByText(
        'Daily, weekly, monthly, and yearly items are created by the database, even when the app is closed.',
      ),
    ).toBeTruthy();
    expect(
      flatten(
        view.getByText(
          'Daily, weekly, monthly, and yearly items are created by the database, even when the app is closed.',
        ).props.style,
      ),
    ).toEqual(
      expect.objectContaining({
        color: lightTheme.colors.onSurfaceVariant,
        marginBottom: spacing.lg,
      }),
    );
    expect(refresh.props).toEqual(
      expect.objectContaining({
        refreshing: true,
        tintColor: lightTheme.colors.primary,
        colors: [lightTheme.colors.primary],
      }),
    );
    expect(
      flatten(
        ancestor(view.getByRole('button', { name: 'Add recurring' }), (style) => {
          return style.alignSelf === 'flex-start';
        }).props.style,
      ),
    ).toEqual(
      expect.objectContaining({
        marginBottom: spacing.lg,
        alignSelf: 'flex-start',
      }),
    );

    refresh.props.onRefresh?.();
    expect(mockQuery.refetch).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByRole('button', { name: 'Add recurring' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/recurring/new');
  });

  it('lists each schedule and pauses, resumes, or deletes it', async () => {
    const currency = 'USD' as SupportedCurrency;
    mockQuery.data = [
      item(),
      item({
        id: 'rec-salary',
        title: 'Salary',
        amount: 5000,
        type: 'income',
        frequency: 'weekly',
        category_name: 'Income',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
        next_run_at: '2026-12-22',
        is_active: false,
      }),
    ];
    const view = await render(screen(currency));

    expect(view.getByText(`monthly · Housing · ${formatCurrency(1450, currency)}`)).toBeTruthy();
    expect(view.getByText('Starts 2026-12-01 · no end date · next 2026-12-20')).toBeTruthy();
    expect(view.queryByText('2026-12-20T15:30:00.000Z')).toBeNull();
    expect(view.getByText(`weekly · Income · ${formatCurrency(5000, currency)}`)).toBeTruthy();
    expect(view.getByText('Starts 2026-01-01 · ends 2026-12-31 · next 2026-12-22')).toBeTruthy();
    expect(
      flatten(
        ancestor(view.getByText('Rent'), (style) => {
          return style.borderRadius === radii.lg && style.marginBottom === spacing.md;
        }).props.style,
      ),
    ).toEqual(
      expect.objectContaining({
        borderRadius: radii.lg,
        marginBottom: spacing.md,
      }),
    );
    expect(
      flatten(
        ancestor(
          view.getByRole('button', { name: 'Pause' }),
          (style) => style.flexDirection === 'row',
        ).props.style,
      ),
    ).toEqual({
      flexDirection: 'row',
      marginTop: spacing.sm,
    });
    expect(view.queryByText('No recurring transactions')).toBeNull();
    expect(skeletons(view)).toHaveLength(0);

    await fireEvent.press(view.getByRole('button', { name: 'Pause' }));
    expect(mockToggle.mutate).toHaveBeenCalledWith({ id: 'rec-rent', isActive: false });

    await fireEvent.press(view.getByRole('button', { name: 'Resume' }));
    expect(mockToggle.mutate).toHaveBeenCalledWith({ id: 'rec-salary', isActive: true });

    await fireEvent.press(view.getAllByRole('button', { name: 'Delete' })[0]);
    await fireEvent.press(view.getAllByRole('button', { name: 'Delete' })[1]);
    expect(mockRemove.mutate).toHaveBeenNthCalledWith(1, 'rec-rent');
    expect(mockRemove.mutate).toHaveBeenNthCalledWith(2, 'rec-salary');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows a skeleton instead of rows while the list is loading', async () => {
    mockQuery.isLoading = true;
    mockQuery.data = [item()];
    const view = await render(screen());

    expect(view.getByText('Recurring')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Add recurring' })).toBeTruthy();
    expect(view.queryByText('Rent')).toBeNull();
    expect(view.queryByText('No recurring transactions')).toBeNull();
    expect(skeletons(view)).toHaveLength(1);
    expect(flatten(skeletons(view)[0].props.style)).toEqual(
      expect.objectContaining({
        height: 120,
        borderRadius: radii.lg,
        width: '100%',
      }),
    );
  });

  it('offers an empty state when there is nothing to show', async () => {
    mockQuery.data = undefined;
    const view = await render(screen());

    expect(view.getByText('No recurring transactions')).toBeTruthy();
    expect(
      view.getByText('Add rent, salary, or a subscription so it posts on schedule.'),
    ).toBeTruthy();
    expect(skeletons(view)).toHaveLength(0);

    mockQuery.data = null;
    await view.rerender(screen());
    expect(view.getByText('No recurring transactions')).toBeTruthy();

    mockQuery.data = [];
    await view.rerender(screen());
    expect(view.getByText('No recurring transactions')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('shows a load error and retries without the list', async () => {
    mockQuery.isError = true;
    mockQuery.isLoading = true;
    mockQuery.data = [item()];
    mockQuery.error = new Error('   ');
    const view = await render(screen());

    expect(view.getByText("Couldn't load recurring transactions")).toBeTruthy();
    expect(view.getByText('Apply the latest database migration, then try again.')).toBeTruthy();
    expect(view.queryByText('Recurring')).toBeNull();
    expect(view.queryByRole('button', { name: 'Add recurring' })).toBeNull();
    expect(view.queryByText('Rent')).toBeNull();
    expect(skeletons(view)).toHaveLength(0);

    mockQuery.error = new Error('Offline');
    await view.rerender(screen());
    expect(view.getByText('Offline')).toBeTruthy();

    mockQuery.error = 'Database is updating';
    await view.rerender(screen());
    expect(view.getByText('Database is updating')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(mockQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders no cards when the rows disappear after the empty check', async () => {
    const rows = [item()];
    let reads = 0;
    Object.defineProperty(mockQuery, 'data', {
      configurable: true,
      get() {
        reads += 1;
        // The list is read once to decide whether it is empty, then again to render each card.
        return reads % 2 === 1 ? rows : undefined;
      },
    });

    const view = await render(screen());

    expect(reads).toBeGreaterThanOrEqual(2);
    expect(reads % 2).toBe(0);
    expect(view.getByText('Recurring')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Add recurring' })).toBeTruthy();
    expect(view.queryByText('Rent')).toBeNull();
    expect(view.queryByText('No recurring transactions')).toBeNull();
    expect(skeletons(view)).toHaveLength(0);
  });
});
