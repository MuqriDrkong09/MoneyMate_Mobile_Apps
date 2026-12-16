import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { LineChart } from 'react-native-gifted-charts';

import type { TrendPoint } from '@/features/analytics/types';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface SpendingTrendLineChartProps {
  points: TrendPoint[];
  currency?: SupportedCurrency;
}

export function SpendingTrendLineChart({ points, currency = 'MYR' }: SpendingTrendLineChartProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  const { data, maxValue, total } = useMemo(() => {
    const chartData = points.map((point) => ({
      value: point.value,
      label: point.label,
      labelTextStyle: { color: theme.colors.onSurfaceVariant, fontSize: 10 },
    }));
    const max = Math.max(1, ...points.map((point) => point.value));
    const sum = points.reduce((acc, point) => acc + point.value, 0);
    return { data: chartData, maxValue: max * 1.15, total: sum };
  }, [points, theme.colors.onSurfaceVariant]);

  if (points.length === 0 || total === 0) {
    return null;
  }

  return (
    <Card mode="elevated" style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Card.Content>
        <Text variant="titleMedium">Spending trend</Text>
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.xs }}
        >
          Total expenses {formatCurrency(total, currency)}
        </Text>
        <View style={styles.chartWrap}>
          <LineChart
            data={data}
            height={180}
            spacing={Math.max(28, Math.floor(280 / Math.max(points.length, 1)))}
            thickness={3}
            color={finance.expense}
            hideDataPoints={false}
            dataPointsColor={finance.expense}
            dataPointsRadius={4}
            startFillColor={finance.expense}
            endFillColor={theme.colors.elevation.level1}
            startOpacity={0.25}
            endOpacity={0.02}
            areaChart
            rulesColor={theme.colors.outlineVariant}
            yAxisColor={theme.colors.outlineVariant}
            xAxisColor={theme.colors.outlineVariant}
            yAxisTextStyle={{ ...styles.axisText, color: theme.colors.onSurfaceVariant }}
            noOfSections={4}
            maxValue={maxValue}
            isAnimated
            animationDuration={500}
          />
        </View>
      </Card.Content>
    </Card>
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
});
