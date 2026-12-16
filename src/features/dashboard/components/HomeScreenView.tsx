import { type Href, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import {
  BalanceCard,
  BudgetProgressCard,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  Skeleton,
  SummaryMetricCard,
  TransactionCard,
} from '@/components';
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart';
import { deriveBudgetMetrics } from '@/features/budgets/utils/budgetProgress';
import { DashboardGreeting } from '@/features/dashboard/components/DashboardGreeting';
import { SyncStatusBanner } from '@/features/offline/components/SyncStatusBanner';
import { QuickActionsRow } from '@/features/dashboard/components/QuickActionsRow';
import type { DashboardSummary } from '@/features/dashboard/types';
import { useResponsiveLayout } from '@/hooks';
import { financeColors, radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { getErrorMessage } from '@/utils/errors';

interface HomeScreenViewProps {
  displayName: string;
  currency: SupportedCurrency;
  summary?: DashboardSummary;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  onRefresh: () => void;
  onRetry: () => void;
}

export function HomeScreenView({
  displayName,
  currency,
  summary,
  isLoading,
  isError,
  isRefetching,
  error,
  onRefresh,
  onRetry,
}: HomeScreenViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const { sectionGap } = useResponsiveLayout();

  if (isError && !summary) {
    return (
      <Screen>
        <ErrorState
          title="Couldn't load dashboard"
          message={getErrorMessage(error, 'Please try again.')}
          onRetry={onRetry}
        />
      </Screen>
    );
  }

  if (isLoading && !summary) {
    return (
      <Screen scrollable>
        <DashboardGreeting displayName={displayName} subtitle="Loading your overview…" />
        <View style={styles.skeletonStack}>
          <Skeleton height={140} borderRadius={radii.lg} />
          <View style={styles.metricRow}>
            <Skeleton height={88} borderRadius={radii.lg} style={styles.flex} />
            <Skeleton height={88} borderRadius={radii.lg} style={styles.flex} />
          </View>
          <Skeleton height={180} borderRadius={radii.lg} />
          <Skeleton height={72} borderRadius={radii.md} />
          <Skeleton height={72} borderRadius={radii.md} />
        </View>
      </Screen>
    );
  }

  if (!summary) {
    return (
      <Screen>
        <EmptyState
          title="No financial data yet"
          description="Add your first income or expense to see your dashboard."
          actionLabel="Add expense"
          onActionPress={() =>
            router.push({ pathname: '/transaction/new', params: { type: 'expense' } } as Href)
          }
          icon={uiIcons.chart}
        />
      </Screen>
    );
  }

  const hasActivity = summary.monthlyIncome > 0 || summary.monthlyExpenses > 0;
  const quickActions = [
    {
      id: 'add-income',
      label: 'Add income',
      icon: uiIcons.income,
      onPress: () =>
        router.push({ pathname: '/transaction/new', params: { type: 'income' } } as Href),
    },
    {
      id: 'add-expense',
      label: 'Add expense',
      icon: uiIcons.expense,
      onPress: () =>
        router.push({ pathname: '/transaction/new', params: { type: 'expense' } } as Href),
    },
    {
      id: 'view-transactions',
      label: 'Transactions',
      icon: 'swap-horizontal' as const,
      onPress: () => router.push('/(tabs)/transactions'),
    },
    {
      id: 'manage-budgets',
      label: 'Budgets',
      icon: 'wallet-outline' as const,
      onPress: () => router.push('/(tabs)/budgets'),
    },
  ];

  return (
    <Screen scrollable refreshing={isRefetching} onRefresh={onRefresh}>
      <DashboardGreeting displayName={displayName} subtitle={summary.monthLabel} />
      <SyncStatusBanner />

      <BalanceCard
        balance={summary.totalBalance}
        currency={currency}
        title="Total balance"
        subtitle="Income minus expenses"
        trendPercent={summary.balanceTrendPercent ?? undefined}
      />

      <View style={[styles.metricRow, { marginTop: sectionGap }]}>
        <SummaryMetricCard
          label="Income"
          amount={summary.monthlyIncome}
          currency={currency}
          color={finance.income}
          icon={uiIcons.income}
          signed
        />
        <SummaryMetricCard
          label="Expenses"
          amount={-summary.monthlyExpenses}
          currency={currency}
          color={finance.expense}
          icon={uiIcons.expense}
          signed
        />
      </View>

      <View style={{ marginTop: sectionGap }}>
        <SectionHeader title="This month" />
        {hasActivity ? (
          <IncomeExpenseChart points={summary.chart} currency={currency} />
        ) : (
          <SectionEmpty message="No activity this month yet. Add income or expenses to see the chart." />
        )}
      </View>

      <View style={{ marginTop: sectionGap }}>
        <SectionHeader
          title="Recent transactions"
          actionLabel="See all"
          onActionPress={() => router.push('/(tabs)/transactions')}
        />
        {summary.recentTransactions.length === 0 ? (
          <SectionEmpty message="Your latest income and expenses will show up here." />
        ) : (
          <View style={styles.list}>
            {summary.recentTransactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                title={tx.title}
                category={tx.category}
                amount={tx.amount}
                type={tx.type}
                dateLabel={tx.dateLabel}
                currency={currency}
                icon={tx.icon}
              />
            ))}
          </View>
        )}
      </View>

      <View style={{ marginTop: sectionGap }}>
        <SectionHeader
          title="Budgets"
          actionLabel="Manage"
          onActionPress={() => router.push('/(tabs)/budgets')}
        />
        {summary.budgets.length === 0 ? (
          <SectionEmpty message="Create category budgets to track spending this month." />
        ) : (
          <View style={styles.list}>
            {summary.budgets.slice(0, 4).map((budget) => {
              const metrics = deriveBudgetMetrics(budget.spent, budget.limit);
              return (
                <BudgetProgressCard
                  key={budget.id}
                  name={budget.name}
                  spent={budget.spent}
                  limit={budget.limit}
                  remaining={metrics.remaining}
                  utilizationPercent={metrics.utilizationPercent}
                  status={metrics.status}
                  currency={currency}
                  onPress={() => router.push('/(tabs)/budgets')}
                />
              );
            })}
          </View>
        )}
      </View>

      <View style={{ marginTop: sectionGap, marginBottom: spacing.lg }}>
        <Text variant="titleMedium" style={styles.quickTitle}>
          Quick actions
        </Text>
        <QuickActionsRow actions={quickActions} />
      </View>
    </Screen>
  );
}

function SectionEmpty({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.sectionEmpty,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Text
        variant="bodyMedium"
        style={[styles.sectionEmptyText, { color: theme.colors.onSurfaceVariant }]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonStack: {
    gap: spacing.md,
  },
  metricRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  list: {
    gap: spacing.sm,
  },
  quickTitle: {
    marginBottom: spacing.md,
  },
  sectionEmpty: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  sectionEmptyText: {
    textAlign: 'center',
  },
});
