import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Dialog, Portal, Text, useTheme } from 'react-native-paper';

import { AppButton, Screen } from '@/components';
import type { MoneyTransaction } from '@/features/transactions/types';
import { PAYMENT_METHODS } from '@/features/transactions/types';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';
import { getErrorMessage } from '@/utils/errors';

interface TransactionDetailsViewProps {
  transaction: MoneyTransaction;
  currency: SupportedCurrency;
  isDeleting?: boolean;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
  onBack?: () => void;
}

export function TransactionDetailsView({
  transaction,
  currency,
  isDeleting = false,
  onEdit,
  onDelete,
  onBack,
}: TransactionDetailsViewProps) {
  const theme = useTheme();
  const finance = theme.dark ? financeColors.dark : financeColors.light;
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const amountColor = transaction.type === 'income' ? finance.income : finance.expense;
  const signedAmount =
    transaction.type === 'income' ? transaction.amount : -Math.abs(transaction.amount);
  const paymentLabel =
    PAYMENT_METHODS.find((method) => method.value === transaction.payment_method)?.label ??
    transaction.payment_method;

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
      setDeleteError(getErrorMessage(error, 'Unable to delete transaction.'));
    }
  };

  return (
    <Screen scrollable>
      <Text variant="headlineSmall" style={styles.title}>
        {transaction.title}
      </Text>
      <Text variant="displaySmall" style={{ color: amountColor, marginBottom: spacing.xl }}>
        {formatSignedCurrency(signedAmount, currency)}
      </Text>

      <View style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
        <DetailRow label="Type" value={transaction.type === 'income' ? 'Income' : 'Expense'} />
        <DetailRow label="Category" value={transaction.category_name} />
        <DetailRow label="Date" value={transaction.transaction_date} />
        <DetailRow label="Payment" value={paymentLabel} />
        <DetailRow label="Amount" value={formatCurrency(transaction.amount, currency)} />
        {transaction.description ? (
          <DetailRow label="Description" value={transaction.description} />
        ) : null}
      </View>

      <AppButton
        label="Edit"
        variant="primary"
        onPress={onEdit}
        style={styles.action}
        accessibilityLabel="Edit transaction"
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
        accessibilityLabel="Delete transaction"
      />
      {onBack ? (
        <AppButton label="Back" variant="text" onPress={onBack} accessibilityLabel="Go back" />
      ) : null}

      <Portal>
        <Dialog visible={confirmVisible} onDismiss={closeDialog}>
          <Dialog.Title>Delete transaction?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              This will permanently remove “{transaction.title}”. Dashboard and analytics will
              update.
            </Text>
            {deleteError ? (
              <Text
                variant="bodySmall"
                style={{ color: theme.colors.error, marginTop: spacing.md }}
              >
                {deleteError}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton label="Cancel" variant="text" onPress={closeDialog} disabled={isDeleting} />
            <AppButton
              label="Delete"
              variant="primary"
              loading={isDeleting}
              disabled={isDeleting}
              onPress={() => {
                void handleConfirmDelete();
              }}
            />
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
      <Text variant="bodyLarge" style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  row: {
    gap: spacing.xs / 2,
  },
  value: {
    textTransform: 'none',
  },
  action: {
    marginBottom: spacing.sm,
  },
});
