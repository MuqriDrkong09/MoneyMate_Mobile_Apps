import { useState } from 'react';
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form';

import { AppTextInput } from '@/components/forms';

interface AuthPasswordFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  errorMessage?: string;
  textContentType?: 'password' | 'newPassword';
  accessibilityLabel?: string;
}

export function AuthPasswordField<T extends FieldValues>({
  control,
  name,
  label,
  errorMessage,
  textContentType = 'password',
  accessibilityLabel,
}: AuthPasswordFieldProps<T>) {
  const [visible, setVisible] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value } }) => (
        <AppTextInput
          label={label}
          value={value}
          onBlur={onBlur}
          onChangeText={onChange}
          secureTextEntry={!visible}
          autoCapitalize="none"
          textContentType={textContentType}
          accessibilityLabel={accessibilityLabel ?? label}
          errorMessage={errorMessage}
          rightIcon={visible ? 'eye-off-outline' : 'eye-outline'}
          onRightIconPress={() => setVisible((current) => !current)}
        />
      )}
    />
  );
}
