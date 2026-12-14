import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';
import { HelperText, TextInput } from 'react-native-paper';

interface FormTextFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  errorMessage?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'decimal-pad';
  textContentType?: 'emailAddress' | 'password' | 'name' | 'none';
  accessibilityLabel?: string;
}

export function FormTextField<T extends FieldValues>({
  control,
  name,
  label,
  errorMessage,
  secureTextEntry = false,
  autoCapitalize = 'none',
  keyboardType = 'default',
  textContentType = 'none',
  accessibilityLabel,
}: FormTextFieldProps<T>) {
  return (
    <>
      <Controller
        control={control}
        name={name}
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label={label}
            mode="outlined"
            value={value}
            onBlur={onBlur}
            onChangeText={onChange}
            secureTextEntry={secureTextEntry}
            autoCapitalize={autoCapitalize}
            keyboardType={keyboardType}
            textContentType={textContentType}
            accessibilityLabel={accessibilityLabel ?? label}
            error={Boolean(errorMessage)}
          />
        )}
      />
      <HelperText type="error" visible={Boolean(errorMessage)}>
        {errorMessage ?? ' '}
      </HelperText>
    </>
  );
}
