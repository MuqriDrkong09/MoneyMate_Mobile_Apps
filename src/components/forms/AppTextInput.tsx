import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput, type TextInputProps } from 'react-native-paper';

import { radii, spacing, type MaterialIconName } from '@/theme';

interface AppTextInputProps extends Omit<TextInputProps, 'mode' | 'error' | 'left' | 'right'> {
  errorMessage?: string;
  helperText?: string;
  leftIcon?: MaterialIconName;
  rightIcon?: MaterialIconName;
  onRightIconPress?: () => void;
}

export function AppTextInput({
  errorMessage,
  helperText,
  leftIcon,
  rightIcon,
  onRightIconPress,
  style,
  accessibilityLabel,
  label,
  ...rest
}: AppTextInputProps) {
  const hasError = Boolean(errorMessage);

  return (
    <View style={styles.wrapper}>
      <TextInput
        mode="outlined"
        label={label}
        error={hasError}
        accessibilityLabel={accessibilityLabel ?? (typeof label === 'string' ? label : undefined)}
        style={[styles.input, style]}
        outlineStyle={styles.outline}
        left={leftIcon ? <TextInput.Icon icon={leftIcon} /> : undefined}
        right={
          rightIcon ? <TextInput.Icon icon={rightIcon} onPress={onRightIconPress} /> : undefined
        }
        {...rest}
      />
      <HelperText type={hasError ? 'error' : 'info'} visible={hasError || Boolean(helperText)}>
        {errorMessage ?? helperText ?? ' '}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: 'transparent',
  },
  outline: {
    borderRadius: radii.md,
  },
});
