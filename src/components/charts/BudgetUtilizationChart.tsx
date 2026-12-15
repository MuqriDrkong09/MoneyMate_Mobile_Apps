import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text, useTheme } from 'react-native-paper';

import type { BudgetUtilizationItem } from '@/features/analytics/types';
import { BUDGET_STATUS_LABELS } from '@/features/budgets/config/budgetThresholds';
import {
  formatUtilizationPercent,
  getBudgetProgressFill,
} from '@/features/budgets/utils/budgetProgress';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface BudgetUtilizationChartProps {
  items: BudgetUtilizationItem[];
  currency?: SupportedCurrency;
}

export function BudgetUtilizationChart({ items, currency = 'MYR' }: BudgetUtilizationChartProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  if (items.length === 0) {
    return null;
  }

  return (
    <Card mode="elevated" style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Card.Content>
        <Text variant="titleMedium">Budget utilization</Text>
        <View style={styles.list}>
          {items.slice(0, 6).map((item) => {
            const accent =
              item.status === 'over'
                ? finance.expense
                : item.status === 'critical'
                  ? theme.colors.error
                  : item.status === 'approaching'
                    ? theme.colors.tertiary
                    : theme.colors.secondary;

            return (
              <View key={item.id} style={styles.row}>
                <View style={styles.header}>
                  <Text variant="titleSmall" style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text variant="labelMedium" style={{ color: accent }}>
                    {formatUtilizationPercent(item.utilizationPercent)}
                  </Text>
                </View>
                <ProgressBar
                  progress={getBudgetProgressFill(item.utilizationPercent)}
                  color={accent}
                  style={styles.progress}
                />
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {formatCurrency(item.spent, currency)} / {formatCurrency(item.limit, currency)} ·{' '}
                  {BUDGET_STATUS_LABELS[item.status]}
                </Text>
              </View>
            );
          })}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
  },
  list: {
    marginTop: spacing.lg,
    gap: spacing.lg,
  },
  row: {
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
  },
  progress: {
    height: 8,
    borderRadius: radii.full,
  },
});
