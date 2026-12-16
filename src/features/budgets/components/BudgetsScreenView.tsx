import { type Href, router } from 'expo-router';
import { memo, useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Chip, FAB, IconButton, Text, useTheme } from 'react-native-paper';

import {
  BudgetProgressCard,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components';
import { BUDGET_STATUS_LABELS } from '@/features/budgets/config/budgetThresholds';
import { useBudgetsForMonth } from '@/features/budgets/hooks/useBudgets';
import { useBudgetFiltersStore } from '@/features/budgets/stores/budgetFiltersStore';
import type { BudgetProgress } from '@/features/budgets/types';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatMonthLabel, parseMonthKey } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface BudgetsScreenViewProps {
  currency: SupportedCurrency;
}

const BudgetListRow = memo(function BudgetListRow({
  item,
  currency,
}: {
  item: BudgetProgress;
  currency: SupportedCurrency;
}) {
  const onPress = useCallback(() => {
    router.push(`/budget/${item.budget.id}` as Href);
  }, [item.budget.id]);

  return (
    <BudgetProgressCard
      name={item.budget.category_name}
      spent={item.spent}
      limit={item.budget.budget_amount}
      remaining={item.remaining}
      utilizationPercent={item.utilizationPercent}
      status={item.status}
      currency={currency}
      onPress={onPress}
    />
  );
});

function BudgetListHeader({ count }: { count: number }) {
  const monthKey = useBudgetFiltersStore((state) => state.monthKey);
  const status = useBudgetFiltersStore((state) => state.status);
  const sort = useBudgetFiltersStore((state) => state.sort);
  const shiftMonth = useBudgetFiltersStore((state) => state.shiftMonth);
  const setStatus = useBudgetFiltersStore((state) => state.setStatus);
  const setSort = useBudgetFiltersStore((state) => state.setSort);
  const resetFilters = useBudgetFiltersStore((state) => state.resetFilters);
  const theme = useTheme();

  return (
    <View>
      <Text variant="headlineSmall" style={styles.title}>
        Budgets
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.md }}
      >
        Track monthly spending limits by category.
      </Text>

      <View style={styles.monthRow}>
        <IconButton
          icon="chevron-left"
          onPress={() => shiftMonth(-1)}
          accessibilityLabel="Previous month"
        />
        <Text variant="titleMedium" style={styles.monthLabel}>
          {formatMonthLabel(parseMonthKey(monthKey))}
        </Text>
        <IconButton
          icon="chevron-right"
          onPress={() => shiftMonth(1)}
          accessibilityLabel="Next month"
        />
      </View>

      <View style={styles.chips}>
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'normal', label: BUDGET_STATUS_LABELS.normal },
            { key: 'approaching', label: BUDGET_STATUS_LABELS.approaching },
            { key: 'critical', label: BUDGET_STATUS_LABELS.critical },
            { key: 'over', label: BUDGET_STATUS_LABELS.over },
          ] as const
        ).map((item) => (
          <Chip
            key={item.key}
            selected={status === item.key}
            onPress={() => setStatus(item.key)}
            showSelectedOverlay
            compact
          >
            {item.label}
          </Chip>
        ))}
      </View>

      <View style={styles.chips}>
        <Chip
          selected={sort === 'name'}
          onPress={() => setSort('name')}
          showSelectedOverlay
          compact
        >
          Name
        </Chip>
        <Chip
          selected={sort === 'utilization'}
          onPress={() => setSort('utilization')}
          showSelectedOverlay
          compact
        >
          Utilization
        </Chip>
        <Chip
          selected={sort === 'remaining'}
          onPress={() => setSort('remaining')}
          showSelectedOverlay
          compact
        >
          Remaining
        </Chip>
        <Chip compact onPress={resetFilters}>
          Reset
        </Chip>
      </View>

      <SectionHeader title={`${count} budget${count === 1 ? '' : 's'}`} />
    </View>
  );
}

function keyExtractor(item: BudgetProgress) {
  return item.budget.id;
}

export function BudgetsScreenView({ currency }: BudgetsScreenViewProps) {
  const theme = useTheme();
  const { horizontalGutter, contentMaxWidth, isCompact } = useResponsiveLayout();
  const { budgets, monthKey, isLoading, isError, error, isRefetching, refetch } =
    useBudgetsForMonth();

  const renderItem = useCallback(
    ({ item }: { item: BudgetProgress }) => <BudgetListRow item={item} currency={currency} />,
    [currency],
  );

  if (isError && !isLoading) {
    return (
      <Screen>
        <ErrorState
          title="Couldn't load budgets"
          message={getErrorMessage(error, 'Please try again.')}
          onRetry={() => {
            void refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={isLoading ? [] : budgets}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={<BudgetListHeader count={budgets.length} />}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.list}>
              <Skeleton height={96} borderRadius={radii.lg} />
              <Skeleton height={96} borderRadius={radii.lg} />
            </View>
          ) : (
            <EmptyState
              title="No budgets this month"
              description="Create a category budget to track spending against a monthly limit."
              actionLabel="Create budget"
              onActionPress={() => router.push(`/budget/new?month=${monthKey}` as Href)}
              icon="wallet-outline"
            />
          )
        }
        ItemSeparatorComponent={RowSeparator}
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: horizontalGutter,
            paddingTop: isCompact ? spacing.xl : spacing.xxl,
            maxWidth: contentMaxWidth,
          },
        ]}
        style={styles.listView}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={8}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      />

      <FAB
        icon={uiIcons.add}
        label="Add"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => router.push(`/budget/new?month=${monthKey}` as Href)}
        accessibilityLabel="Create budget"
      />
    </View>
  );
}

function RowSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  listView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: spacing.massive * 2,
  },
  title: {
    marginBottom: spacing.sm,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  monthLabel: {
    minWidth: 160,
    textAlign: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  separator: {
    height: spacing.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    borderRadius: radii.full,
  },
});
