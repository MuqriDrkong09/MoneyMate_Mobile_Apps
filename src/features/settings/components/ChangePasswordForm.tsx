import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { AppButton } from '@/components/buttons';
import { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '@/features/auth/schemas/changePasswordSchema';
import { changePassword } from '@/features/auth/services/authService';
import { radii, spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

interface ChangePasswordFormProps {
  email: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ChangePasswordForm({ email, onSuccess, onCancel }: ChangePasswordFormProps) {
  const theme = useTheme();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setIsSubmitting(true);
    setFormError(null);
    setInfoMessage(null);

    try {
      await changePassword({
        email,
        currentPassword: values.currentPassword,
        newPassword: values.password,
      });
      reset();
      setInfoMessage('Password updated successfully.');
      onSuccess?.();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to change password.'));
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Text variant="titleMedium" style={styles.title}>
        Change password
      </Text>
      <Text
        variant="bodySmall"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.md }}
      >
        Enter your current password, then choose a new one. No email required.
      </Text>

      <AuthPasswordField
        control={control}
        name="currentPassword"
        label="Current password"
        textContentType="password"
        errorMessage={errors.currentPassword?.message}
      />
      <AuthPasswordField
        control={control}
        name="password"
        label="New password"
        textContentType="newPassword"
        errorMessage={errors.password?.message}
      />
      <AuthPasswordField
        control={control}
        name="confirmPassword"
        label="Confirm new password"
        textContentType="newPassword"
        errorMessage={errors.confirmPassword?.message}
      />

      {formError ? (
        <Text variant="bodySmall" style={{ color: theme.colors.error, marginBottom: spacing.sm }}>
          {formError}
        </Text>
      ) : null}
      {infoMessage ? (
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.secondary, marginBottom: spacing.sm }}
        >
          {infoMessage}
        </Text>
      ) : null}

      <AppButton
        label="Update password"
        variant="primary"
        loading={isSubmitting}
        disabled={isSubmitting}
        onPress={() => {
          void onSubmit();
        }}
        accessibilityLabel="Update password"
      />
      {onCancel ? (
        <AppButton
          label="Cancel"
          variant="text"
          disabled={isSubmitting}
          onPress={onCancel}
          style={styles.cancel}
          accessibilityLabel="Cancel change password"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  title: {
    marginBottom: spacing.xs,
  },
  cancel: {
    marginTop: spacing.xs,
  },
});
