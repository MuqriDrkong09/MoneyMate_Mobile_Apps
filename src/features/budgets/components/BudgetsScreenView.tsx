import { type Href, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Chip, FAB, IconButton, Text, useTheme } from 'react-native-paper';

import {
  BudgetProgressCard,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components';
import {
  BUDGET_STATUS_LABELS,
  type BudgetStatus,
} from '@/features/budgets/config/budgetThresholds';
import { useBudgetsForMonth } from '@/features/budgets/hooks/useBudgets';
import { useBudgetFiltersStore } from '@/features/budgets/stores/budgetFiltersStore';
import { radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatMonthLabel, parseMonthKey } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface BudgetsScreenViewProps {
  currency: SupportedCurrency;
}

export function BudgetsScreenView({ currency }: BudgetsScreenViewProps) {
  const theme = useTheme();
  const { budgets, monthKey, status, sort, isLoading, isError, error, isRefetching, refetch } =
    useBudgetsForMonth();

  const shiftMonth = useBudgetFiltersStore((state) => state.shiftMonth);
  const setStatus = useBudgetFiltersStore((state) => state.setStatus);
  const setSort = useBudgetFiltersStore((state) => state.setSort);
  const resetFilters = useBudgetFiltersStore((state) => state.resetFilters);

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
    <View style={styles.root}>
      <Screen
        scrollable
        refreshing={isRefetching}
        onRefresh={() => {
          void refetch();
        }}
        contentStyle={styles.content}
      >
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
              onPress={() => setStatus(item.key as 'all' | BudgetStatus)}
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

        <SectionHeader title={`${budgets.length} budget${budgets.length === 1 ? '' : 's'}`} />

        {isLoading ? (
          <View style={styles.list}>
            <Skeleton height={96} borderRadius={radii.lg} />
            <Skeleton height={96} borderRadius={radii.lg} />
          </View>
        ) : budgets.length === 0 ? (
          <EmptyState
            title="No budgets this month"
            description="Create a category budget to track spending against a monthly limit."
            actionLabel="Create budget"
            onActionPress={() => router.push(`/budget/new?month=${monthKey}` as Href)}
            icon="wallet-outline"
          />
        ) : (
          <View style={styles.list}>
            {budgets.map((item) => (
              <BudgetProgressCard
                key={item.budget.id}
                name={item.budget.category_name}
                spent={item.spent}
                limit={item.budget.budget_amount}
                remaining={item.remaining}
                utilizationPercent={item.utilizationPercent}
                status={item.status}
                currency={currency}
                onPress={() => router.push(`/budget/${item.budget.id}` as Href)}
              />
            ))}
          </View>
        )}
      </Screen>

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

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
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
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    borderRadius: radii.full,
  },
});
