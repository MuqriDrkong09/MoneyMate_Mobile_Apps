import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text, useTheme } from 'react-native-paper';

import { EmptyState, Screen, SectionHeader, Skeleton } from '@/components';
import { demoBudgets } from '@/features/budgets/data/demoBudgets';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface BudgetsScreenViewProps {
  currency: SupportedCurrency;
  isLoading?: boolean;
  isEmpty?: boolean;
}

export function BudgetsScreenView({
  currency,
  isLoading = false,
  isEmpty = false,
}: BudgetsScreenViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;

  if (isEmpty) {
    return (
      <Screen>
        <EmptyState
          title="No budgets yet"
          description="Create a budget to track spending by category."
          actionLabel="Create budget"
          onActionPress={() => undefined}
          icon="wallet-outline"
        />
      </Screen>
    );
  }

  return (
    <Screen scrollable>
      <Text variant="headlineSmall" style={styles.title}>
        Budgets
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.xl }}
      >
        Stay on track with category limits this month.
      </Text>

      <SectionHeader title="This month" />

      {isLoading ? (
        <View style={styles.list}>
          <Skeleton height={96} borderRadius={radii.lg} />
          <Skeleton height={96} borderRadius={radii.lg} />
        </View>
      ) : (
        <View style={styles.list}>
          {demoBudgets.map((budget) => {
            const progress = Math.min(budget.spent / budget.limit, 1);
            const over = budget.spent > budget.limit;
            return (
              <Card
                key={budget.id}
                mode="elevated"
                style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}
              >
                <Card.Content>
                  <View style={styles.cardHeader}>
                    <Text variant="titleMedium">{budget.name}</Text>
                    <Text
                      variant="labelLarge"
                      style={{ color: over ? finance.expense : theme.colors.onSurfaceVariant }}
                    >
                      {formatCurrency(budget.spent, currency)} /{' '}
                      {formatCurrency(budget.limit, currency)}
                    </Text>
                  </View>
                  <ProgressBar
                    progress={progress}
                    color={over ? finance.expense : theme.colors.secondary}
                    style={styles.progress}
                  />
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {over
                      ? `Over by ${formatCurrency(budget.spent - budget.limit, currency)}`
                      : `${formatCurrency(budget.limit - budget.spent, currency)} remaining`}
                  </Text>
                </Card.Content>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
  card: {
    borderRadius: radii.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  progress: {
    height: 8,
    borderRadius: radii.full,
    marginBottom: spacing.sm,
  },
});
