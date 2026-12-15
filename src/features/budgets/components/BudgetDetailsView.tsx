import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import {
  AppButton,
  BudgetProgressCard,
  ConfirmDialog,
  Screen,
  SectionHeader,
  Skeleton,
} from '@/components';
import { BUDGET_STATUS_LABELS } from '@/features/budgets/config/budgetThresholds';
import type { BudgetHistoryEntry, BudgetProgress } from '@/features/budgets/types';
import { formatUtilizationPercent } from '@/features/budgets/utils/budgetProgress';
import { radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';
import { formatMonthLabel, parseMonthKey } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface BudgetDetailsViewProps {
  progress: BudgetProgress;
  history: BudgetHistoryEntry[];
  historyLoading?: boolean;
  currency: SupportedCurrency;
  isDeleting?: boolean;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
  onBack?: () => void;
}

export function BudgetDetailsView({
  progress,
  history,
  historyLoading = false,
  currency,
  isDeleting = false,
  onEdit,
  onDelete,
  onBack,
}: BudgetDetailsViewProps) {
  const theme = useTheme();
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { budget } = progress;

  const closeDialog = () => {
    if (isDeleting) {
      return;
    }
    setConfirmVisible(false);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    setDeleteError(null);
    try {
      await onDelete();
      setConfirmVisible(false);
    } catch (error) {
      setDeleteError(getErrorMessage(error, 'Unable to delete budget.'));
    }
  };

  return (
    <Screen scrollable>
      <Text variant="headlineSmall" style={styles.title}>
        {budget.category_name}
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.lg }}
      >
        {formatMonthLabel(parseMonthKey(budget.month))} · {BUDGET_STATUS_LABELS[progress.status]}
      </Text>

      <BudgetProgressCard
        name={budget.category_name}
        spent={progress.spent}
        limit={budget.budget_amount}
        remaining={progress.remaining}
        utilizationPercent={progress.utilizationPercent}
        status={progress.status}
        currency={currency}
      />

      <View style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
        <DetailRow label="Budget amount" value={formatCurrency(budget.budget_amount, currency)} />
        <DetailRow label="Spent" value={formatCurrency(progress.spent, currency)} />
        <DetailRow label="Remaining" value={formatCurrency(progress.remaining, currency)} />
        <DetailRow
          label="Utilization"
          value={formatUtilizationPercent(progress.utilizationPercent)}
        />
        <DetailRow label="Month" value={budget.month} />
        <DetailRow label="Year" value={String(budget.year)} />
      </View>

      <SectionHeader title="Monthly history" />
      {historyLoading ? (
        <View style={styles.historyList}>
          <Skeleton height={64} borderRadius={radii.lg} />
          <Skeleton height={64} borderRadius={radii.lg} />
        </View>
      ) : history.length === 0 ? (
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          No prior months for this category yet.
        </Text>
      ) : (
        <View style={styles.historyList}>
          {history.map((entry) => (
            <View
              key={entry.month}
              style={[styles.historyRow, { backgroundColor: theme.colors.elevation.level1 }]}
            >
              <View style={styles.historyMeta}>
                <Text variant="titleMedium">{formatMonthLabel(parseMonthKey(entry.month))}</Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {BUDGET_STATUS_LABELS[entry.status]} ·{' '}
                  {formatUtilizationPercent(entry.utilizationPercent)}
                </Text>
              </View>
              <Text variant="labelLarge">
                {formatCurrency(entry.spent, currency)} /{' '}
                {formatCurrency(entry.budget_amount, currency)}
              </Text>
            </View>
          ))}
        </View>
      )}

      <AppButton
        label="Edit"
        variant="primary"
        onPress={onEdit}
        style={styles.action}
        accessibilityLabel="Edit budget"
      />
      <AppButton
        label="Delete"
        variant="outlined"
        onPress={() => {
          setDeleteError(null);
          setConfirmVisible(true);
        }}
        disabled={isDeleting}
        style={styles.action}
        accessibilityLabel="Delete budget"
      />
      {onBack ? (
        <AppButton label="Back" variant="text" onPress={onBack} accessibilityLabel="Go back" />
      ) : null}

      <ConfirmDialog
        visible={confirmVisible}
        title="Delete budget?"
        message={`This removes the ${budget.category_name} budget for ${budget.month}. Spending history from transactions is kept.`}
        errorMessage={deleteError}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading={isDeleting}
        onDismiss={closeDialog}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <Text variant="bodyLarge">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.xs,
  },
  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  row: {
    gap: spacing.xs / 2,
  },
  historyList: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  historyRow: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  historyMeta: {
    flex: 1,
    gap: spacing.xs / 2,
  },
  action: {
    marginBottom: spacing.sm,
  },
});
