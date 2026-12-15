import { type Href, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, IconButton, Text, useTheme } from 'react-native-paper';

import {
  BudgetUtilizationChart,
  DatePickerField,
  EmptyState,
  ErrorState,
  ExpenseCategoryPieChart,
  IncomeExpenseBarChart,
  Screen,
  SectionHeader,
  Skeleton,
  SpendingTrendLineChart,
  SummaryMetricCard,
  TransactionCard,
} from '@/components';
import type { AnalyticsPeriod, AnalyticsReport } from '@/features/analytics/types';
import { useAnalyticsFiltersStore } from '@/features/analytics/stores/analyticsFiltersStore';
import { financeColors, radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';
import { formatRelativeDate, parseDateOnlyString } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface AnalyticsScreenViewProps {
  currency: SupportedCurrency;
  report?: AnalyticsReport;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  onRefresh: () => void;
  onRetry: () => void;
}

export function AnalyticsScreenView({
  currency,
  report,
  isLoading,
  isError,
  isRefetching,
  error,
  onRefresh,
  onRetry,
}: AnalyticsScreenViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  const period = useAnalyticsFiltersStore((state) => state.period);
  const monthKey = useAnalyticsFiltersStore((state) => state.monthKey);
  const year = useAnalyticsFiltersStore((state) => state.year);
  const dateFrom = useAnalyticsFiltersStore((state) => state.dateFrom);
  const dateTo = useAnalyticsFiltersStore((state) => state.dateTo);
  const setPeriod = useAnalyticsFiltersStore((state) => state.setPeriod);
  const shiftMonth = useAnalyticsFiltersStore((state) => state.shiftMonth);
  const shiftYear = useAnalyticsFiltersStore((state) => state.shiftYear);
  const setDateFrom = useAnalyticsFiltersStore((state) => state.setDateFrom);
  const setDateTo = useAnalyticsFiltersStore((state) => state.setDateTo);
  const resetFilters = useAnalyticsFiltersStore((state) => state.resetFilters);

  if (isError && !report) {
    return (
      <Screen>
        <ErrorState
          title="Couldn't load analytics"
          message={getErrorMessage(error, 'Please try again.')}
          onRetry={onRetry}
        />
      </Screen>
    );
  }

  if (isLoading && !report) {
    return (
      <Screen scrollable>
        <Text variant="headlineSmall" style={styles.title}>
          Analytics
        </Text>
        <View style={styles.skeletonStack}>
          <Skeleton height={40} borderRadius={radii.md} />
          <Skeleton height={88} borderRadius={radii.lg} />
          <Skeleton height={180} borderRadius={radii.lg} />
          <Skeleton height={220} borderRadius={radii.lg} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable refreshing={isRefetching} onRefresh={onRefresh}>
      <Text variant="headlineSmall" style={styles.title}>
        Analytics
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.md }}
      >
        Insights from your actual transactions and budgets.
      </Text>

      <View style={styles.chips}>
        {(
          [
            { key: 'month', label: 'Month' },
            { key: 'year', label: 'Year' },
            { key: 'custom', label: 'Date range' },
          ] as const
        ).map((item) => (
          <Chip
            key={item.key}
            selected={period === item.key}
            onPress={() => setPeriod(item.key as AnalyticsPeriod)}
            showSelectedOverlay
            compact
          >
            {item.label}
          </Chip>
        ))}
        <Chip compact onPress={resetFilters}>
          Reset
        </Chip>
      </View>

      {period === 'month' ? (
        <View style={styles.periodRow}>
          <IconButton
            icon="chevron-left"
            onPress={() => shiftMonth(-1)}
            accessibilityLabel="Previous month"
          />
          <Text variant="titleMedium">{report?.rangeLabel ?? monthKey}</Text>
          <IconButton
            icon="chevron-right"
            onPress={() => shiftMonth(1)}
            accessibilityLabel="Next month"
          />
        </View>
      ) : null}

      {period === 'year' ? (
        <View style={styles.periodRow}>
          <IconButton
            icon="chevron-left"
            onPress={() => shiftYear(-1)}
            accessibilityLabel="Previous year"
          />
          <Text variant="titleMedium">{String(year)}</Text>
          <IconButton
            icon="chevron-right"
            onPress={() => shiftYear(1)}
            accessibilityLabel="Next year"
          />
        </View>
      ) : null}

      {period === 'custom' ? (
        <View style={styles.dateRow}>
          <DatePickerField
            label="From"
            value={dateFrom}
            onChange={setDateFrom}
            maximumDate={dateTo ? parseDateOnlyString(dateTo) : undefined}
            style={styles.dateInput}
          />
          <DatePickerField
            label="To"
            value={dateTo}
            onChange={setDateTo}
            minimumDate={dateFrom ? parseDateOnlyString(dateFrom) : undefined}
            style={styles.dateInput}
          />
        </View>
      ) : null}

      {!report ? (
        <EmptyState
          title="No analytics yet"
          description="Add transactions to see income, spending, and budget insights."
          icon={uiIcons.chart}
        />
      ) : !report.hasActivity ? (
        <EmptyState
          title="No activity in this range"
          description="Try another month, year, or date range — or add income and expenses."
          icon={uiIcons.chart}
          actionLabel="Add transaction"
          onActionPress={() => router.push('/transaction/new' as Href)}
        />
      ) : (
        <>
          <View style={styles.metricRow}>
            <SummaryMetricCard
              label="Income"
              amount={report.income}
              currency={currency}
              color={finance.income}
              icon={uiIcons.income}
              signed
            />
            <SummaryMetricCard
              label="Expenses"
              amount={-report.expenses}
              currency={currency}
              color={finance.expense}
              icon={uiIcons.expense}
              signed
            />
          </View>

          <Card
            mode="elevated"
            style={[styles.netCard, { backgroundColor: theme.colors.elevation.level2 }]}
          >
            <Card.Content>
              <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                Net cash flow · {report.rangeLabel}
              </Text>
              <Text
                variant="headlineMedium"
                style={{
                  color: report.net >= 0 ? finance.income : finance.expense,
                  marginTop: spacing.xs,
                }}
              >
                {formatSignedCurrency(report.net, currency)}
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.sm }}
              >
                vs prior period {formatCurrency(report.previousNet, currency)}
                {report.incomeChangePercent != null
                  ? ` · income ${formatDelta(report.incomeChangePercent)}`
                  : ''}
                {report.expenseChangePercent != null
                  ? ` · expenses ${formatDelta(report.expenseChangePercent)}`
                  : ''}
              </Text>
            </Card.Content>
          </Card>

          {report.highestSpendingCategory ? (
            <Card
              mode="elevated"
              style={[styles.highlightCard, { backgroundColor: theme.colors.elevation.level1 }]}
            >
              <Card.Content>
                <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                  Highest spending category
                </Text>
                <Text variant="titleLarge" style={{ marginTop: spacing.xs }}>
                  {report.highestSpendingCategory.name}
                </Text>
                <Text
                  variant="bodyMedium"
                  style={{ color: finance.expense, marginTop: spacing.xs }}
                >
                  {formatCurrency(report.highestSpendingCategory.amount, currency)} (
                  {report.highestSpendingCategory.percent.toFixed(0)}%)
                </Text>
              </Card.Content>
            </Card>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title="Comparison" />
            {report.hasActivity &&
            report.incomeExpenseComparison.some(
              (point) => point.income > 0 || point.expense > 0,
            ) ? (
              <IncomeExpenseBarChart
                points={report.incomeExpenseComparison}
                currency={currency}
                title={
                  period === 'month' ? 'Weekly income vs expenses' : 'Monthly income vs expenses'
                }
              />
            ) : (
              <ChartEmpty message="Not enough data to compare income and expenses." />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader title="Trends" />
            {report.hasExpenses ? (
              <SpendingTrendLineChart points={report.spendingTrend} currency={currency} />
            ) : (
              <ChartEmpty message="No expenses in this range to plot a spending trend." />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader title="Categories" />
            {report.hasExpenses ? (
              <ExpenseCategoryPieChart items={report.categoryBreakdown} currency={currency} />
            ) : (
              <ChartEmpty message="No expense categories to break down yet." />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Budgets"
              actionLabel="Manage"
              onActionPress={() => router.push('/(tabs)/budgets')}
            />
            {report.hasBudgets ? (
              <BudgetUtilizationChart items={report.budgetUtilization} currency={currency} />
            ) : (
              <ChartEmpty message="No budgets in this range. Create budgets to track utilization." />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Recent activity"
              actionLabel="See all"
              onActionPress={() => router.push('/(tabs)/transactions')}
            />
            {report.recentActivity.length === 0 ? (
              <ChartEmpty message="No transactions in this range." />
            ) : (
              <View style={styles.list}>
                {report.recentActivity.map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    title={tx.title}
                    category={tx.category_name}
                    amount={tx.amount}
                    type={tx.type}
                    dateLabel={formatRelativeDate(`${tx.transaction_date}T12:00:00`)}
                    currency={currency}
                    icon={tx.category_icon}
                    onPress={() => router.push(`/transaction/${tx.id}` as Href)}
                  />
                ))}
              </View>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

function formatDelta(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(0)}%`;
}

function ChartEmpty({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.chartEmpty,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Text
        variant="bodyMedium"
        style={[styles.chartEmptyText, { color: theme.colors.onSurfaceVariant }]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  skeletonStack: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  dateInput: {
    flex: 1,
  },
  metricRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  netCard: {
    borderRadius: radii.lg,
    marginBottom: spacing.md,
  },
  highlightCard: {
    borderRadius: radii.lg,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  list: {
    gap: spacing.sm,
  },
  chartEmpty: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  chartEmptyText: {
    textAlign: 'center',
  },
});
