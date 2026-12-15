import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, Text } from 'react-native-paper';

import { AppButton } from '@/components/buttons';
import { FormTextField } from '@/components/forms';
import {
  budgetFormSchema,
  toCreateBudgetInput,
  type BudgetFormValues,
} from '@/features/budgets/schemas/budgetSchema';
import type { CreateBudgetInput, MoneyBudget } from '@/features/budgets/types';
import { useCategories } from '@/features/transactions/hooks/useTransactions';
import { spacing } from '@/theme';
import { toMonthKey } from '@/utils/date';

function toFormValues(initial?: MoneyBudget, defaultMonth?: string): BudgetFormValues {
  if (initial) {
    return {
      category_id: initial.category_id,
      budget_amount: String(initial.budget_amount),
      month: initial.month,
    };
  }
  return {
    category_id: '',
    budget_amount: '',
    month: defaultMonth ?? toMonthKey(new Date()),
  };
}

interface BudgetFormProps {
  mode: 'create' | 'edit';
  initialValues?: MoneyBudget;
  defaultMonth?: string;
  isSubmitting?: boolean;
  onSubmit: (input: CreateBudgetInput) => Promise<void> | void;
  onCancel?: () => void;
}

export function BudgetForm({
  mode,
  initialValues,
  defaultMonth,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: BudgetFormProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: toFormValues(initialValues, defaultMonth),
  });

  const { data: categories = [], isLoading: categoriesLoading } = useCategories('expense');

  const submit = handleSubmit(async (values) => {
    await onSubmit(toCreateBudgetInput(values));
  });

  return (
    <View style={styles.form}>
      <Text variant="labelLarge" style={styles.fieldLabel}>
        Category
      </Text>
      <Controller
        control={control}
        name="category_id"
        render={({ field: { value, onChange } }) => (
          <View style={styles.chips}>
            {categoriesLoading ? (
              <Text variant="bodySmall">Loading categories…</Text>
            ) : (
              categories.map((category) => (
                <Chip
                  key={category.id}
                  selected={value === category.id}
                  onPress={() => onChange(category.id)}
                  showSelectedOverlay
                  compact
                >
                  {category.name}
                </Chip>
              ))
            )}
          </View>
        )}
      />
      <HelperText type="error" visible={Boolean(errors.category_id)}>
        {errors.category_id?.message ?? ' '}
      </HelperText>

      <FormTextField
        control={control}
        name="budget_amount"
        label="Budget amount (MYR)"
        keyboardType="decimal-pad"
        errorMessage={errors.budget_amount?.message}
        placeholder="0.00"
      />
      <FormTextField
        control={control}
        name="month"
        label="Month"
        errorMessage={errors.month?.message}
        helperText="Format YYYY-MM"
        placeholder={toMonthKey(new Date())}
      />

      <AppButton
        label={mode === 'create' ? 'Create budget' : 'Save changes'}
        variant="primary"
        loading={isSubmitting}
        disabled={isSubmitting}
        onPress={() => {
          void submit();
        }}
        style={styles.submit}
        accessibilityLabel={mode === 'create' ? 'Create budget' : 'Save budget changes'}
      />
      {onCancel ? (
        <AppButton
          label="Cancel"
          variant="text"
          disabled={isSubmitting}
          onPress={onCancel}
          accessibilityLabel="Cancel"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xs,
  },
  fieldLabel: {
    marginBottom: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  submit: {
    marginTop: spacing.md,
  },
});
