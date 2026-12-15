import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import { iconSizes, radii, spacing, type MaterialIconName } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';

interface SummaryMetricCardProps {
  label: string;
  amount: number;
  currency?: SupportedCurrency;
  color?: string;
  icon?: MaterialIconName;
  /** When true, positive amounts show a leading `+`. */
  signed?: boolean;
  compact?: boolean;
}

export function SummaryMetricCard({
  label,
  amount,
  currency = 'MYR',
  color,
  icon,
  signed = false,
  compact = false,
}: SummaryMetricCardProps) {
  const theme = useTheme();
  const valueColor = color ?? theme.colors.onSurface;
  const formatted = signed
    ? formatSignedCurrency(amount, currency)
    : formatCurrency(Math.abs(amount), currency);

  return (
    <Card
      mode="elevated"
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}
      accessibilityLabel={`${label} ${formatted}`}
    >
      <Card.Content style={compact ? styles.compactContent : undefined}>
        <View style={styles.header}>
          <Text
            variant="labelLarge"
            style={[styles.label, { color: theme.colors.onSurfaceVariant }]}
          >
            {label}
          </Text>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={iconSizes.md} color={valueColor} />
          ) : null}
        </View>
        <Text
          variant={compact ? 'titleMedium' : 'titleLarge'}
          style={{ color: valueColor, marginTop: spacing.xs }}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatted}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radii.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    flex: 1,
  },
  compactContent: {
    paddingVertical: spacing.sm,
  },
});
