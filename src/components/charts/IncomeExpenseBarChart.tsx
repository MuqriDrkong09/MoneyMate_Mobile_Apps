import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { BarChart } from 'react-native-gifted-charts';

import type { ComparisonPoint } from '@/features/analytics/types';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface IncomeExpenseBarChartProps {
  points: ComparisonPoint[];
  currency?: SupportedCurrency;
  title?: string;
}

export function IncomeExpenseBarChart({
  points,
  currency = 'MYR',
  title = 'Income vs expenses',
}: IncomeExpenseBarChartProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  const { barData, maxValue } = useMemo(() => {
    const data = points.flatMap((point) => [
      {
        value: point.income,
        label: point.label,
        spacing: 6,
        labelWidth: 36,
        labelTextStyle: { color: theme.colors.onSurfaceVariant, fontSize: 10 },
        frontColor: finance.income,
      },
      {
        value: point.expense,
        frontColor: finance.expense,
      },
    ]);
    const max = Math.max(1, ...points.flatMap((point) => [point.income, point.expense]));
    return { barData: data, maxValue: max * 1.15 };
  }, [points, finance.expense, finance.income, theme.colors.onSurfaceVariant]);

  const totalIncome = points.reduce((sum, point) => sum + point.income, 0);
  const totalExpense = points.reduce((sum, point) => sum + point.expense, 0);

  if (points.length === 0 || (totalIncome === 0 && totalExpense === 0)) {
    return null;
  }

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
        <View style={styles.chartWrap}>
          <BarChart
            data={barData}
            barWidth={14}
            spacing={16}
            roundedTop
            roundedBottom
            hideRules={false}
            rulesColor={theme.colors.outlineVariant}
            xAxisColor={theme.colors.outlineVariant}
            yAxisColor={theme.colors.outlineVariant}
            yAxisTextStyle={{ ...styles.axisText, color: theme.colors.onSurfaceVariant }}
            noOfSections={4}
            maxValue={maxValue}
            height={180}
            isAnimated
            animationDuration={500}
          />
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
  chartWrap: {
    marginTop: spacing.lg,
    overflow: 'hidden',
  },
  axisText: {
    fontSize: 10,
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.md,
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
