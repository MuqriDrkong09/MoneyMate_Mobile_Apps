import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { financeColors, iconSizes, radii, spacing, type MaterialIconName } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

export type TransactionType = 'income' | 'expense';

export interface TransactionCardProps {
  title: string;
  category: string;
  amount: number;
  type: TransactionType;
  dateLabel: string;
  currency?: SupportedCurrency;
  icon?: MaterialIconName;
  onPress?: () => void;
}

export const TransactionCard = memo(function TransactionCard({
  title,
  category,
  amount,
  type,
  dateLabel,
  currency = 'MYR',
  icon,
  onPress,
}: TransactionCardProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const amountColor = type === 'income' ? finance.income : finance.expense;
  const signedAmount = type === 'income' ? amount : -Math.abs(amount);
  const glyph: MaterialIconName =
    icon ?? (type === 'income' ? 'arrow-down-left' : 'arrow-up-right');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${title}, ${formatCurrency(Math.abs(amount), currency)}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.colors.elevation.level1,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.secondaryContainer }]}>
        <MaterialCommunityIcons
          name={glyph}
          size={iconSizes.lg}
          color={theme.colors.onSecondaryContainer}
        />
      </View>
      <View style={styles.meta}>
        <Text variant="titleMedium" numberOfLines={1}>
          {title}
        </Text>
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.onSurfaceVariant }}
          numberOfLines={1}
        >
          {category} · {dateLabel}
        </Text>
      </View>
      <Text variant="titleMedium" style={{ color: amountColor }}>
        {type === 'income' ? '+' : ''}
        {formatCurrency(signedAmount, currency)}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: spacing.xs / 2,
  },
});
