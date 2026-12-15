import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import {
  EmptyState,
  ErrorState,
  IncomeExpenseChart,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components';
import type { DashboardSummary } from '@/features/dashboard/types';
import { financeColors, iconSizes, radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';
import { getErrorMessage } from '@/utils/errors';

interface AnalyticsScreenViewProps {
  currency: SupportedCurrency;
  summary?: DashboardSummary;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  onRefresh: () => void;
  onRetry: () => void;
}

export function AnalyticsScreenView({
  currency,
  summary,
  isLoading,
  isError,
  isRefetching,
  error,
  onRefresh,
  onRetry,
}: AnalyticsScreenViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  if (isError && !summary) {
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

  if (isLoading && !summary) {
    return (
      <Screen scrollable>
        <Text variant="headlineSmall" style={styles.title}>
          Analytics
        </Text>
        <View style={styles.skeletonStack}>
          <Skeleton height={88} borderRadius={radii.lg} />
          <Skeleton height={120} borderRadius={radii.lg} />
          <Skeleton height={180} borderRadius={radii.lg} />
        </View>
      </Screen>
    );
  }

  if (!summary) {
    return (
      <Screen>
        <EmptyState
          title="No analytics yet"
          description="Add transactions to see monthly income and spending."
          icon={uiIcons.chart}
        />
      </Screen>
    );
  }

  const net = summary.monthlyIncome - summary.monthlyExpenses;
  const hasActivity = summary.monthlyIncome > 0 || summary.monthlyExpenses > 0;

  return (
    <Screen scrollable refreshing={isRefetching} onRefresh={onRefresh}>
      <Text variant="headlineSmall" style={styles.title}>
        Analytics
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.xl }}
      >
        Overview for {summary.monthLabel}
      </Text>

      <View style={styles.summaryRow}>
        <SummaryTile
          label="Income"
          value={formatCurrency(summary.monthlyIncome, currency)}
          color={finance.income}
        />
        <SummaryTile
          label="Expenses"
          value={formatCurrency(summary.monthlyExpenses, currency)}
          color={finance.expense}
        />
      </View>

      <Card
        mode="elevated"
        style={[styles.netCard, { backgroundColor: theme.colors.elevation.level2 }]}
      >
        <Card.Content>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Net cash flow
          </Text>
          <Text
            variant="headlineMedium"
            style={{
              color: net >= 0 ? finance.income : finance.expense,
              marginTop: spacing.xs,
            }}
          >
            {formatSignedCurrency(net, currency)}
          </Text>
        </Card.Content>
      </Card>

      <View style={styles.chartSection}>
        <SectionHeader title="Income vs expenses" />
        {hasActivity ? (
          <IncomeExpenseChart points={summary.chart} currency={currency} />
        ) : (
          <Card
            mode="elevated"
            style={[styles.chartCard, { backgroundColor: theme.colors.elevation.level1 }]}
          >
            <Card.Content style={styles.chartContent}>
              <MaterialCommunityIcons
                name={uiIcons.chart}
                size={iconSizes.xxl}
                color={theme.colors.secondary}
              />
              <Text
                variant="bodyMedium"
                style={[styles.chartHint, { color: theme.colors.onSurfaceVariant }]}
              >
                Charts will appear once you add transactions this month.
              </Text>
            </Card.Content>
          </Card>
        )}
      </View>
    </Screen>
  );
}

function SummaryTile({ label, value, color }: { label: string; value: string; color: string }) {
  const theme = useTheme();
  return (
    <Card
      mode="elevated"
      style={[styles.summaryCard, { backgroundColor: theme.colors.elevation.level1 }]}
    >
      <Card.Content>
        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
        <Text variant="titleLarge" style={{ color, marginTop: spacing.xs }}>
          {value}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  skeletonStack: {
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  summaryCard: {
    flex: 1,
    borderRadius: radii.lg,
  },
  netCard: {
    borderRadius: radii.lg,
    marginBottom: spacing.xxl,
  },
  chartSection: {
    marginBottom: spacing.lg,
  },
  chartCard: {
    borderRadius: radii.lg,
  },
  chartContent: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  chartHint: {
    textAlign: 'center',
  },
});
