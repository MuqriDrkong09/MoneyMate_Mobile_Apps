import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

import { DatePickerField } from '@/components/forms/DatePickerField';

interface FormDatePickerFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  errorMessage?: string;
  helperText?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  accessibilityLabel?: string;
}

export function FormDatePickerField<T extends FieldValues>({
  control,
  name,
  label,
  errorMessage,
  helperText,
  minimumDate,
  maximumDate,
  accessibilityLabel,
}: FormDatePickerFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, value } }) => (
        <DatePickerField
          label={label}
          value={typeof value === 'string' && value.length > 0 ? value : null}
          onChange={(next) => onChange(next ?? '')}
          errorMessage={errorMessage}
          helperText={helperText}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          accessibilityLabel={accessibilityLabel ?? label}
        />
      )}
    />
  );
}
