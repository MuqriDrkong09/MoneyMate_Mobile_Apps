import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, SegmentedButtons, Text } from 'react-native-paper';

import { AppButton } from '@/components/buttons';
import { AppTextInput, DatePickerField } from '@/components/forms';
import { useCategories } from '@/features/transactions/hooks/useTransactions';
import { PAYMENT_METHODS } from '@/features/transactions/types';
import type { SaveRecurringInput } from '@/services/supabase/recurringTransactionRepository';
import { spacing } from '@/theme';
import type { RecurringFrequency } from '@/types/database';
import { parseDateOnlyString, toDateOnlyString } from '@/utils/date';

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

interface RecurringFormProps {
  initial?: Partial<SaveRecurringInput>;
  isSubmitting?: boolean;
  onSubmit: (input: SaveRecurringInput) => Promise<void>;
  onCancel: () => void;
}

export function RecurringForm({ initial, isSubmitting, onSubmit, onCancel }: RecurringFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '');
  const [type, setType] = useState<'income' | 'expense'>(initial?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? '');
  const [paymentMethod, setPaymentMethod] = useState(initial?.payment_method ?? 'cash');
  const [frequency, setFrequency] = useState<RecurringFrequency>(initial?.frequency ?? 'monthly');
  const [startDate, setStartDate] = useState<string | null>(
    initial?.start_date ?? toDateOnlyString(),
  );
  const [endDate, setEndDate] = useState<string | null>(initial?.end_date ?? null);
  const [error, setError] = useState<string | null>(null);
  const { data: categories = [] } = useCategories(type);

  return (
    <View>
      <AppTextInput label="Title" value={title} onChangeText={setTitle} />
      <AppTextInput
        label="Amount"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <SegmentedButtons
        value={type}
        onValueChange={(value) => {
          setType(value as 'income' | 'expense');
          setCategoryId('');
        }}
        buttons={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ]}
      />
      <Text variant="labelLarge" style={styles.label}>
        Category
      </Text>
      <View style={styles.chips}>
        {categories.map((category) => (
          <Chip
            key={category.id}
            compact
            selected={categoryId === category.id}
            onPress={() => setCategoryId(category.id)}
          >
            {category.name}
          </Chip>
        ))}
      </View>
      <Text variant="labelLarge" style={styles.label}>
        Repeats
      </Text>
      <View style={styles.chips}>
        {FREQUENCIES.map((item) => (
          <Chip
            key={item.value}
            compact
            selected={frequency === item.value}
            onPress={() => setFrequency(item.value)}
          >
            {item.label}
          </Chip>
        ))}
      </View>
      <Text variant="labelLarge" style={styles.label}>
        Payment
      </Text>
      <View style={styles.chips}>
        {PAYMENT_METHODS.map((method) => (
          <Chip
            key={method.value}
            compact
            selected={paymentMethod === method.value}
            onPress={() => setPaymentMethod(method.value)}
          >
            {method.label}
          </Chip>
        ))}
      </View>
      <View style={styles.dates}>
        <DatePickerField
          label="Starts"
          value={startDate}
          onChange={setStartDate}
          maximumDate={endDate ? parseDateOnlyString(endDate) : undefined}
          style={styles.date}
        />
        <DatePickerField
          label="Ends"
          value={endDate}
          onChange={setEndDate}
          clearable
          minimumDate={startDate ? parseDateOnlyString(startDate) : undefined}
          style={styles.date}
        />
      </View>
      <HelperText type="error" visible={Boolean(error)}>
        {error ?? ' '}
      </HelperText>
      <AppButton
        label="Save recurring"
        loading={isSubmitting}
        onPress={() => {
          const parsedAmount = Number(amount);
          if (
            !title.trim() ||
            !categoryId ||
            !startDate ||
            !Number.isFinite(parsedAmount) ||
            parsedAmount <= 0
          ) {
            setError('Enter a title, amount, category, and start date.');
            return;
          }
          if (endDate && endDate < startDate) {
            setError('The end date must be on or after the start date.');
            return;
          }
          setError(null);
          void onSubmit({
            title: title.trim(),
            amount: parsedAmount,
            type,
            category_id: categoryId,
            payment_method: paymentMethod,
            frequency,
            start_date: startDate,
            end_date: endDate,
          });
        }}
      />
      <AppButton label="Cancel" variant="text" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  dates: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  date: {
    flex: 1,
  },
});
