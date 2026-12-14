import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import { financeColors, iconSizes, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface BalanceCardProps {
  balance: number;
  currency?: SupportedCurrency;
  title?: string;
  subtitle?: string;
  trendPercent?: number;
  onPress?: () => void;
}

export function BalanceCard({
  balance,
  currency = 'MYR',
  title = 'Current balance',
  subtitle,
  trendPercent,
  onPress,
}: BalanceCardProps) {
  const theme = useTheme();
  const isDark = theme.dark;
  const finance = isDark ? financeColors.dark : financeColors.light;
  const isPositiveTrend = (trendPercent ?? 0) >= 0;

  return (
    <Card
      style={[styles.card, { backgroundColor: theme.colors.elevation.level2 }]}
      mode="elevated"
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <Card.Content>
        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          {title}
        </Text>
        <Text variant="displaySmall" style={[styles.balance, { color: theme.colors.onSurface }]}>
          {formatCurrency(balance, currency)}
        </Text>
        {typeof trendPercent === 'number' ? (
          <View style={styles.trendRow}>
            <MaterialCommunityIcons
              name={isPositiveTrend ? 'trending-up' : 'trending-down'}
              size={iconSizes.md}
              color={isPositiveTrend ? finance.income : finance.expense}
            />
            <Text
              variant="labelLarge"
              style={{ color: isPositiveTrend ? finance.income : finance.expense }}
            >
              {isPositiveTrend ? '+' : ''}
              {trendPercent.toFixed(1)}%
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              vs last month
            </Text>
          </View>
        ) : null}
        {subtitle ? (
          <Text
            variant="bodyMedium"
            style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
  },
  balance: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  subtitle: {
    marginTop: spacing.sm,
  },
});
