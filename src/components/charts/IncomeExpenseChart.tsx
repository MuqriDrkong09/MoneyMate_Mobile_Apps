import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import type { IncomeExpensePoint } from '@/features/dashboard/types';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface IncomeExpenseChartProps {
  points: IncomeExpensePoint[];
  currency?: SupportedCurrency;
  title?: string;
}

export function IncomeExpenseChart({
  points,
  currency = 'MYR',
  title = 'Income vs expenses',
}: IncomeExpenseChartProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const maxValue = Math.max(1, ...points.flatMap((point) => [point.income, point.expense]));
  const totalIncome = points.reduce((sum, point) => sum + point.income, 0);
  const totalExpense = points.reduce((sum, point) => sum + point.expense, 0);

  return (
    <Card mode="elevated" style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Card.Content>
        <Text variant="titleMedium">{title}</Text>
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.xs }}
        >
          {formatCurrency(totalIncome, currency)} in · {formatCurrency(totalExpense, currency)} out
        </Text>

        <View style={styles.chart}>
          {points.map((point) => {
            const incomeHeight = Math.max(4, (point.income / maxValue) * 96);
            const expenseHeight = Math.max(4, (point.expense / maxValue) * 96);
            return (
              <View key={point.label} style={styles.column}>
                <View style={styles.bars}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: incomeHeight,
                        backgroundColor: finance.income,
                      },
                    ]}
                    accessibilityLabel={`${point.label} income ${formatCurrency(point.income, currency)}`}
                  />
                  <View
                    style={[
                      styles.bar,
                      {
                        height: expenseHeight,
                        backgroundColor: finance.expense,
                      },
                    ]}
                    accessibilityLabel={`${point.label} expenses ${formatCurrency(point.expense, currency)}`}
                  />
                </View>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {point.label}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.legend}>
          <LegendDot color={finance.income} label="Income" />
          <LegendDot color={finance.expense} label="Expenses" />
        </View>
      </Card.Content>
    </Card>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    height: 132,
    marginTop: spacing.lg,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 100,
  },
  bar: {
    width: 10,
    borderRadius: radii.sm,
    minHeight: 4,
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
});
