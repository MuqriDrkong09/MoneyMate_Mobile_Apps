import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, SegmentedButtons, Text, useTheme } from 'react-native-paper';

import { AppButton } from '@/components/buttons';
import { FormTextField } from '@/components/forms';
import { useCategories } from '@/features/transactions/hooks/useTransactions';
import {
  toCreateTransactionInput,
  transactionFormSchema,
  type TransactionFormValues,
} from '@/features/transactions/schemas/transactionSchema';
import {
  PAYMENT_METHODS,
  type CreateTransactionInput,
  type MoneyTransaction,
  type MoneyTransactionType,
} from '@/features/transactions/types';
import { spacing } from '@/theme';
import { toMonthKey } from '@/utils/date';

function todayDateOnly() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function shiftDateOnly(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function toFormValues(
  initial?: MoneyTransaction,
  defaultType: MoneyTransactionType = 'expense',
): TransactionFormValues {
  if (initial) {
    return {
      title: initial.title,
      amount: String(initial.amount),
      type: initial.type,
      category_id: initial.category_id,
      transaction_date: initial.transaction_date,
      payment_method: initial.payment_method,
      description: initial.description ?? '',
    };
  }

  return {
    title: '',
    amount: '',
    type: defaultType,
    category_id: '',
    transaction_date: todayDateOnly(),
    payment_method: 'cash',
    description: '',
  };
}

interface TransactionFormProps {
  mode: 'create' | 'edit';
  initialValues?: MoneyTransaction;
  defaultType?: MoneyTransactionType;
  isSubmitting?: boolean;
  submitLabel?: string;
  onSubmit: (input: CreateTransactionInput) => Promise<void> | void;
  onCancel?: () => void;
}

export function TransactionForm({
  mode,
  initialValues,
  defaultType = 'expense',
  isSubmitting = false,
  submitLabel,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: toFormValues(initialValues, defaultType),
  });

  // React Hook Form `watch` is intentionally used for dependent category filtering.
  // eslint-disable-next-line react-hooks/incompatible-library -- RHF watch is required here
  const selectedType = watch('type');
  const selectedCategoryId = watch('category_id');
  const { data: categories = [], isLoading: categoriesLoading } = useCategories(selectedType);

  useEffect(() => {
    if (!selectedCategoryId) {
      return;
    }
    const stillValid = categories.some((category) => category.id === selectedCategoryId);
    if (!stillValid) {
      setValue('category_id', '');
    }
  }, [categories, selectedCategoryId, setValue]);

  const submit = handleSubmit(async (values) => {
    await onSubmit(toCreateTransactionInput(values));
  });

  return (
    <View style={styles.form}>
      <Text variant="labelLarge" style={styles.fieldLabel}>
        Type
      </Text>
      <Controller
        control={control}
        name="type"
        render={({ field: { value, onChange } }) => (
          <SegmentedButtons
            value={value}
            onValueChange={(next) => onChange(next as MoneyTransactionType)}
            buttons={[
              { value: 'income', label: 'Income' },
              { value: 'expense', label: 'Expense' },
            ]}
            style={styles.segmented}
          />
        )}
      />

      <FormTextField
        control={control}
        name="title"
        label="Title"
        autoCapitalize="sentences"
        errorMessage={errors.title?.message}
        placeholder="e.g. Grocery Mart"
      />
      <FormTextField
        control={control}
        name="amount"
        label="Amount (MYR)"
        keyboardType="decimal-pad"
        errorMessage={errors.amount?.message}
        placeholder="0.00"
      />

      <Text variant="labelLarge" style={styles.fieldLabel}>
        Category
      </Text>
      <Controller
        control={control}
        name="category_id"
        render={({ field: { value, onChange } }) => (
          <View style={styles.chips}>
            {categoriesLoading ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Loading categories…
              </Text>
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
        name="transaction_date"
        label="Date"
        errorMessage={errors.transaction_date?.message}
        helperText="Format YYYY-MM-DD"
        placeholder={toMonthKey(new Date()) + '-01'}
      />
      <View style={styles.chips}>
        <Chip
          compact
          onPress={() => setValue('transaction_date', todayDateOnly(), { shouldValidate: true })}
        >
          Today
        </Chip>
        <Chip
          compact
          onPress={() => setValue('transaction_date', shiftDateOnly(-1), { shouldValidate: true })}
        >
          Yesterday
        </Chip>
      </View>

      <Text variant="labelLarge" style={[styles.fieldLabel, styles.paymentLabel]}>
        Payment method
      </Text>
      <Controller
        control={control}
        name="payment_method"
        render={({ field: { value, onChange } }) => (
          <View style={styles.chips}>
            {PAYMENT_METHODS.map((method) => (
              <Chip
                key={method.value}
                selected={value === method.value}
                onPress={() => onChange(method.value)}
                showSelectedOverlay
                compact
              >
                {method.label}
              </Chip>
            ))}
          </View>
        )}
      />
      <HelperText type="error" visible={Boolean(errors.payment_method)}>
        {errors.payment_method?.message ?? ' '}
      </HelperText>

      <FormTextField
        control={control}
        name="description"
        label="Description (optional)"
        autoCapitalize="sentences"
        multiline
        numberOfLines={3}
        errorMessage={errors.description?.message}
      />

      <AppButton
        label={submitLabel ?? (mode === 'create' ? 'Add transaction' : 'Save changes')}
        variant="primary"
        loading={isSubmitting}
        disabled={isSubmitting}
        onPress={() => {
          void submit();
        }}
        style={styles.submit}
        accessibilityLabel={mode === 'create' ? 'Add transaction' : 'Save changes'}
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
  paymentLabel: {
    marginTop: spacing.sm,
  },
  segmented: {
    marginBottom: spacing.md,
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
