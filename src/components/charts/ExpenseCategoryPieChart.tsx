import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const total = useMemo(() => items.reduce((acc, item) => acc + item.amount, 0), [items]);

  const selected = useMemo(
    () => items.find((item) => item.categoryId === selectedId) ?? null,
    [items, selectedId],
  );

  const toggleSelected = useCallback((categoryId: string) => {
    setSelectedId((current) => (current === categoryId ? null : categoryId));
  }, []);

  const data = useMemo(
    () =>
      items.map((item) => ({
        value: item.amount,
        color: item.color,
        focused: selectedId === item.categoryId,
        onPress: () => toggleSelected(item.categoryId),
        tooltipComponent: () => (
          <View style={[styles.tooltip, { backgroundColor: theme.colors.inverseSurface }]}>
            <Text
              variant="labelMedium"
              style={{ color: theme.colors.inverseOnSurface }}
              numberOfLines={1}
            >
              {item.name}
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.inverseOnSurface }}>
              {item.percent.toFixed(0)}% · {formatCurrency(item.amount, currency)}
            </Text>
          </View>
        ),
      })),
    [
      currency,
      items,
      selectedId,
      theme.colors.inverseOnSurface,
      theme.colors.inverseSurface,
      toggleSelected,
    ],
  );

  if (items.length === 0) {
    return null;
  }

  return (
    <Card mode="elevated" style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Card.Content>
        <Text variant="titleMedium">Expenses by category</Text>
        <Text variant="bodySmall" style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
          Tap a slice or category to see details
        </Text>
        <View style={styles.body}>
          <PieChart
            data={data}
            donut
            radius={78}
            innerRadius={52}
            innerCircleColor={theme.colors.elevation.level1}
            showText={false}
            focusOnPress
            toggleFocusOnPress
            extraRadius={6}
            sectionAutoFocus={false}
            showTooltip
            tooltipBackgroundColor={theme.colors.inverseSurface}
            tooltipBorderRadius={radii.md}
            centerLabelComponent={() => (
              <Pressable
                onPress={() => setSelectedId(null)}
                accessibilityRole="button"
                accessibilityLabel={
                  selected
                    ? `${selected.name}, ${selected.percent.toFixed(0)} percent, ${formatCurrency(selected.amount, currency)}. Double tap to show total.`
                    : `Total expenses ${formatCurrency(total, currency)}`
                }
                style={styles.centerLabel}
              >
                {selected ? (
                  <>
                    <Text
                      variant="labelSmall"
                      style={[styles.centerCaption, { color: theme.colors.onSurfaceVariant }]}
                      numberOfLines={1}
                    >
                      {selected.name}
                    </Text>
                    <Text variant="titleMedium" style={styles.centerAmount}>
                      {selected.percent.toFixed(0)}%
                    </Text>
                    <Text
                      variant="labelMedium"
                      style={[styles.centerCaption, { color: theme.colors.onSurfaceVariant }]}
                      numberOfLines={1}
                    >
                      {formatCurrency(selected.amount, currency)}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text
                      variant="labelSmall"
                      style={[styles.centerCaption, { color: theme.colors.onSurfaceVariant }]}
                    >
                      Total
                    </Text>
                    <Text variant="labelLarge" style={styles.centerAmount} numberOfLines={1}>
                      {formatCurrency(total, currency)}
                    </Text>
                  </>
                )}
              </Pressable>
            )}
          />
          <View style={styles.legend}>
            {items.slice(0, 6).map((item) => {
              const isSelected = selectedId === item.categoryId;
              return (
                <Pressable
                  key={item.categoryId}
                  onPress={() => toggleSelected(item.categoryId)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.legendRow,
                    isSelected && {
                      backgroundColor: theme.colors.secondaryContainer,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <View style={[styles.swatch, { backgroundColor: item.color }]} />
                  <Text variant="bodySmall" style={styles.legendLabel} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text
                    variant="labelMedium"
                    style={[styles.legendPercent, { color: theme.colors.onSurfaceVariant }]}
                  >
                    {item.percent.toFixed(0)}%
                  </Text>
                  <Text variant="labelMedium">{formatCurrency(item.amount, currency)}</Text>
                </Pressable>
              );
            })}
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
  hint: {
    marginTop: spacing.xs,
  },
  body: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.lg,
  },
  centerLabel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    maxWidth: 96,
  },
  centerCaption: {
    textAlign: 'center',
  },
  centerAmount: {
    textAlign: 'center',
  },
  tooltip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    maxWidth: 180,
  },
  legend: {
    width: '100%',
    gap: spacing.xs,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
  },
  legendLabel: {
    flex: 1,
  },
  legendPercent: {
    marginRight: spacing.sm,
  },
});
