import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';

import { Screen } from '@/components';
import { BudgetForm } from '@/features/budgets/components/BudgetForm';
import type { CreateBudgetInput, MoneyBudget } from '@/features/budgets/types';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

interface BudgetFormScreenViewProps {
  mode: 'create' | 'edit';
  title: string;
  initialValues?: MoneyBudget;
  defaultMonth?: string;
  isSubmitting?: boolean;
  onSubmit: (input: CreateBudgetInput) => Promise<void>;
  onCancel: () => void;
}

export function BudgetFormScreenView({
  mode,
  title,
  initialValues,
  defaultMonth,
  isSubmitting,
  onSubmit,
  onCancel,
}: BudgetFormScreenViewProps) {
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
        <BudgetForm
          mode={mode}
          initialValues={initialValues}
          defaultMonth={defaultMonth}
          isSubmitting={isSubmitting}
          onCancel={onCancel}
          onSubmit={async (input) => {
            setErrorMessage(null);
            try {
              await onSubmit(input);
            } catch (error) {
              setErrorMessage(getErrorMessage(error, 'Unable to save budget.'));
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
