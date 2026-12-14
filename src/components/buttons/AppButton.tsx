import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { Button, type ButtonProps, useTheme } from 'react-native-paper';

import { iconSizes, radii, spacing, type MaterialIconName } from '@/theme';

export type AppButtonVariant = 'primary' | 'secondary' | 'tonal' | 'outlined' | 'text';
export type AppButtonSize = 'sm' | 'md' | 'lg';

interface AppButtonProps extends Omit<ButtonProps, 'mode' | 'children' | 'icon'> {
  label: string;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  icon?: MaterialIconName;
  loading?: boolean;
}

const variantMode: Record<AppButtonVariant, NonNullable<ButtonProps['mode']>> = {
  primary: 'contained',
  secondary: 'contained',
  tonal: 'contained-tonal',
  outlined: 'outlined',
  text: 'text',
};

export function AppButton({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  style,
  contentStyle,
  labelStyle,
  buttonColor,
  textColor,
  ...rest
}: AppButtonProps) {
  const theme = useTheme();
  const mode = variantMode[variant];

  const resolvedButtonColor =
    buttonColor ??
    (variant === 'primary'
      ? theme.colors.primary
      : variant === 'secondary'
        ? theme.colors.secondary
        : undefined);

  const resolvedTextColor =
    textColor ??
    (variant === 'primary'
      ? theme.colors.onPrimary
      : variant === 'secondary'
        ? theme.colors.onSecondary
        : undefined);

  return (
    <Button
      mode={mode}
      loading={loading}
      compact={size === 'sm'}
      icon={
        icon
          ? ({ color, size: glyphSize }) => (
              <MaterialCommunityIcons name={icon} color={color} size={glyphSize ?? iconSizes.md} />
            )
          : undefined
      }
      buttonColor={resolvedButtonColor}
      textColor={resolvedTextColor}
      style={[styles.base, size === 'lg' ? styles.lg : null, style]}
      contentStyle={[
        size === 'sm' ? styles.contentSm : size === 'lg' ? styles.contentLg : styles.contentMd,
        contentStyle,
      ]}
      labelStyle={[size === 'sm' ? styles.labelSm : styles.labelMd, labelStyle]}
      {...rest}
    >
      {label}
    </Button>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.md,
  },
  lg: {
    borderRadius: radii.lg,
  },
  contentSm: {
    height: 36,
    paddingHorizontal: spacing.sm,
  },
  contentMd: {
    height: 44,
    paddingHorizontal: spacing.md,
  },
  contentLg: {
    height: 52,
    paddingHorizontal: spacing.lg,
  },
  labelSm: {
    fontSize: 13,
    marginVertical: 0,
  },
  labelMd: {
    fontSize: 15,
    marginVertical: 0,
  },
});
