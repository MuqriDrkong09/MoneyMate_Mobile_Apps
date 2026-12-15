import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { useState } from 'react';

import { Screen } from '@/components';
import { TransactionForm } from '@/features/transactions/components/TransactionForm';
import type {
  CreateTransactionInput,
  MoneyTransaction,
  MoneyTransactionType,
} from '@/features/transactions/types';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

interface TransactionFormScreenViewProps {
  mode: 'create' | 'edit';
  title: string;
  initialValues?: MoneyTransaction;
  defaultType?: MoneyTransactionType;
  isSubmitting?: boolean;
  onSubmit: (input: CreateTransactionInput) => Promise<void>;
  onCancel: () => void;
}

export function TransactionFormScreenView({
  mode,
  title,
  initialValues,
  defaultType,
  isSubmitting,
  onSubmit,
  onCancel,
}: TransactionFormScreenViewProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen scrollable>
        <Text variant="headlineSmall" style={styles.title}>
          {title}
        </Text>
        <TransactionForm
          mode={mode}
          initialValues={initialValues}
          defaultType={defaultType}
          isSubmitting={isSubmitting}
          onCancel={onCancel}
          onSubmit={async (input) => {
            setErrorMessage(null);
            try {
              await onSubmit(input);
            } catch (error) {
              setErrorMessage(getErrorMessage(error, 'Unable to save transaction.'));
            }
          }}
        />
      </Screen>
      <Snackbar
        visible={Boolean(errorMessage)}
        onDismiss={() => setErrorMessage(null)}
        duration={4000}
      >
        {errorMessage}
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  title: {
    marginBottom: spacing.xl,
  },
});
