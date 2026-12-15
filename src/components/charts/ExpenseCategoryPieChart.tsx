import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { PieChart } from 'react-native-gifted-charts';

import type { CategoryBreakdownItem } from '@/features/analytics/types';
import { radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface ExpenseCategoryPieChartProps {
  items: CategoryBreakdownItem[];
  currency?: SupportedCurrency;
}

export function ExpenseCategoryPieChart({ items, currency = 'MYR' }: ExpenseCategoryPieChartProps) {
  const theme = useTheme();

  const data = useMemo(
    () =>
      items.map((item) => ({
        value: item.amount,
        color: item.color,
        text: `${item.percent.toFixed(0)}%`,
      })),
    [items],
  );

  if (items.length === 0) {
    return null;
  }

  return (
    <Card mode="elevated" style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Card.Content>
        <Text variant="titleMedium">Expenses by category</Text>
        <View style={styles.body}>
          <PieChart
            data={data}
            donut
            radius={78}
            innerRadius={48}
            innerCircleColor={theme.colors.elevation.level1}
            showText
            textColor={theme.colors.onSurface}
            textSize={10}
            focusOnPress
            sectionAutoFocus={false}
          />
          <View style={styles.legend}>
            {items.slice(0, 6).map((item) => (
              <View key={item.categoryId} style={styles.legendRow}>
                <View style={[styles.swatch, { backgroundColor: item.color }]} />
                <Text variant="bodySmall" style={styles.legendLabel} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text variant="labelMedium">{formatCurrency(item.amount, currency)}</Text>
              </View>
            ))}
          </View>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
  },
  body: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.lg,
  },
  legend: {
    width: '100%',
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
  },
  legendLabel: {
    flex: 1,
  },
});
