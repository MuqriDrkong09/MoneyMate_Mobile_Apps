import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

import { AppTextInput } from '@/components/forms/AppTextInput';

interface FormTextFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  errorMessage?: string;
  helperText?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'decimal-pad';
  textContentType?: 'emailAddress' | 'password' | 'name' | 'none';
  accessibilityLabel?: string;
  placeholder?: string;
  multiline?: boolean;
  numberOfLines?: number;
}

export function FormTextField<T extends FieldValues>({
  control,
  name,
  label,
  errorMessage,
  helperText,
  secureTextEntry = false,
  autoCapitalize = 'none',
  keyboardType = 'default',
  textContentType = 'none',
  accessibilityLabel,
  placeholder,
  multiline = false,
  numberOfLines,
}: FormTextFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value } }) => (
        <AppTextInput
          label={label}
          value={typeof value === 'string' ? value : value == null ? '' : String(value)}
          onBlur={onBlur}
          onChangeText={onChange}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          textContentType={textContentType}
          accessibilityLabel={accessibilityLabel ?? label}
          errorMessage={errorMessage}
          helperText={helperText}
          placeholder={placeholder}
          multiline={multiline}
          numberOfLines={numberOfLines}
        />
      )}
    />
  );
}
