import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text, useTheme } from 'react-native-paper';

import {
  BUDGET_STATUS_LABELS,
  type BudgetStatus,
} from '@/features/budgets/config/budgetThresholds';
import {
  formatUtilizationPercent,
  getBudgetProgressFill,
} from '@/features/budgets/utils/budgetProgress';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

export interface BudgetProgressCardProps {
  name: string;
  spent: number;
  limit: number;
  remaining: number;
  utilizationPercent: number;
  status: BudgetStatus;
  currency?: SupportedCurrency;
  onPress?: () => void;
}

export const BudgetProgressCard = memo(function BudgetProgressCard({
  name,
  spent,
  limit,
  remaining,
  utilizationPercent,
  status,
  currency = 'MYR',
  onPress,
}: BudgetProgressCardProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const progress = getBudgetProgressFill(utilizationPercent);

  const accent =
    status === 'over'
      ? finance.expense
      : status === 'critical'
        ? theme.colors.error
        : status === 'approaching'
          ? theme.colors.tertiary
          : theme.colors.secondary;

  const footer =
    status === 'over'
      ? `Over by ${formatCurrency(Math.abs(remaining), currency)}`
      : limit <= 0
        ? spent > 0
          ? 'No budget set — spending recorded'
          : 'No budget amount set'
        : `${formatCurrency(remaining, currency)} remaining · ${formatUtilizationPercent(utilizationPercent)}`;

  return (
    <Card
      mode="elevated"
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${name} budget ${formatCurrency(spent, currency)} of ${formatCurrency(limit, currency)}, ${BUDGET_STATUS_LABELS[status]}`}
    >
      <Card.Content>
        <View style={styles.header}>
          <Text variant="titleMedium" style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text
            variant="labelLarge"
            style={{ color: status === 'over' ? finance.expense : theme.colors.onSurfaceVariant }}
          >
            {formatCurrency(spent, currency)} / {formatCurrency(limit, currency)}
          </Text>
        </View>
        <ProgressBar progress={progress} color={accent} style={styles.progress} />
        <View style={styles.footer}>
          <Text
            variant="bodySmall"
            style={[styles.footerText, { color: theme.colors.onSurfaceVariant }]}
          >
            {footer}
          </Text>
          <Text variant="labelMedium" style={{ color: accent }}>
            {BUDGET_STATUS_LABELS[status]}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  name: {
    flex: 1,
  },
  progress: {
    height: 8,
    borderRadius: radii.full,
    marginBottom: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  footerText: {
    flex: 1,
  },
});
