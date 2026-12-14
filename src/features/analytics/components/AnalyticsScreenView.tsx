import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import { Screen, SectionHeader } from '@/components';
import { financeColors, iconSizes, radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface AnalyticsScreenViewProps {
  currency: SupportedCurrency;
}

export function AnalyticsScreenView({ currency }: AnalyticsScreenViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  const income = 4850;
  const expense = 2312.75;
  const net = income - expense;

  return (
    <Screen scrollable>
      <Text variant="headlineSmall" style={styles.title}>
        Analytics
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.xl }}
      >
        Overview for this month
      </Text>

      <View style={styles.summaryRow}>
        <SummaryTile
          label="Income"
          value={formatCurrency(income, currency)}
          color={finance.income}
        />
        <SummaryTile
          label="Expenses"
          value={formatCurrency(expense, currency)}
          color={finance.expense}
        />
      </View>

      <Card
        mode="elevated"
        style={[styles.netCard, { backgroundColor: theme.colors.elevation.level2 }]}
      >
        <Card.Content>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Net cash flow
          </Text>
          <Text variant="headlineMedium" style={{ color: finance.income, marginTop: spacing.xs }}>
            {formatCurrency(net, currency)}
          </Text>
        </Card.Content>
      </Card>

      <View style={styles.chartSection}>
        <SectionHeader title="Spending trend" />
        <Card
          mode="elevated"
          style={[styles.chartCard, { backgroundColor: theme.colors.elevation.level1 }]}
        >
          <Card.Content style={styles.chartContent}>
            <MaterialCommunityIcons
              name={uiIcons.chart}
              size={iconSizes.xxl}
              color={theme.colors.secondary}
            />
            <Text
              variant="bodyMedium"
              style={[styles.chartHint, { color: theme.colors.onSurfaceVariant }]}
            >
              Charts will appear here once live analytics are connected.
            </Text>
            <View style={styles.bars}>
              {[0.45, 0.7, 0.55, 0.9, 0.62, 0.8, 0.5].map((value, index) => (
                <View
                  key={index}
                  style={[
                    styles.bar,
                    {
                      height: 24 + value * 72,
                      backgroundColor:
                        index % 2 === 0 ? theme.colors.primary : theme.colors.secondary,
                    },
                  ]}
                />
              ))}
            </View>
          </Card.Content>
        </Card>
      </View>
    </Screen>
  );
}

function SummaryTile({ label, value, color }: { label: string; value: string; color: string }) {
  const theme = useTheme();
  return (
    <Card
      mode="elevated"
      style={[styles.summaryCard, { backgroundColor: theme.colors.elevation.level1 }]}
    >
      <Card.Content>
        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </Text>
        <Text variant="titleLarge" style={{ color, marginTop: spacing.xs }}>
          {value}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  summaryCard: {
    flex: 1,
    borderRadius: radii.lg,
  },
  netCard: {
    borderRadius: radii.lg,
    marginBottom: spacing.xxl,
  },
  chartSection: {
    marginBottom: spacing.lg,
  },
  chartCard: {
    borderRadius: radii.lg,
  },
  chartContent: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  chartHint: {
    textAlign: 'center',
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
    height: 120,
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  bar: {
    flex: 1,
    borderRadius: radii.sm,
    opacity: 0.75,
  },
});
