import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text, useTheme } from 'react-native-paper';

import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

export interface BudgetProgressCardProps {
  name: string;
  spent: number;
  limit: number;
  currency?: SupportedCurrency;
  onPress?: () => void;
}

export function BudgetProgressCard({
  name,
  spent,
  limit,
  currency = 'MYR',
  onPress,
}: BudgetProgressCardProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const safeLimit = limit > 0 ? limit : 1;
  const progress = Math.min(spent / safeLimit, 1);
  const over = spent > limit;
  const nearLimit = !over && spent / safeLimit >= 0.85;

  const accent = over
    ? finance.expense
    : nearLimit
      ? theme.colors.tertiary
      : theme.colors.secondary;

  return (
    <Card
      mode="elevated"
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${name} budget ${formatCurrency(spent, currency)} of ${formatCurrency(limit, currency)}`}
    >
      <Card.Content>
        <View style={styles.header}>
          <Text variant="titleMedium" style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text
            variant="labelLarge"
            style={{ color: over ? finance.expense : theme.colors.onSurfaceVariant }}
          >
            {formatCurrency(spent, currency)} / {formatCurrency(limit, currency)}
          </Text>
        </View>
        <ProgressBar progress={progress} color={accent} style={styles.progress} />
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {over
            ? `Over by ${formatCurrency(spent - limit, currency)}`
            : `${formatCurrency(limit - spent, currency)} remaining`}
        </Text>
      </Card.Content>
    </Card>
  );
}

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
});
