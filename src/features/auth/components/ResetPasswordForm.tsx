import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/buttons';
import { AUTH_REDIRECT } from '@/constants/app';
import { env } from '@/config/env';
import { AuthFeedback } from '@/features/auth/components/AuthFeedback';
import { AuthFooterLink } from '@/features/auth/components/AuthFooterLink';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';
import { AuthScreen } from '@/features/auth/components/AuthScreen';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/resetPasswordSchema';
import { updatePassword } from '@/features/auth/services/authService';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

export function ResetPasswordForm() {
  const setPasswordRecovery = useAuthStore((state) => state.setPasswordRecovery);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!env.isSupabaseConfigured) {
      setFormError('Supabase is not configured. Check your .env file.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      await updatePassword(values.password);
      setPasswordRecovery(false);
      router.replace(AUTH_REDIRECT.signedIn);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to update password.'));
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <>
      <AuthScreen>
        <AuthHeader
          title="Choose a new password"
          subtitle="Your reset link was verified. Set a new password to continue."
        />

        <View style={styles.form}>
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

          <AppButton
            label="Update password"
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
            style={styles.submit}
            accessibilityLabel="Update password"
          />

          <AuthFooterLink
            prompt="Need a new link?"
            label="Forgot password"
            href="/(auth)/forgot-password"
            accessibilityLabel="Request a new reset link"
          />
        </View>
      </AuthScreen>

      <AuthFeedback errorMessage={formError} onDismissError={() => setFormError(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xs,
  },
  submit: {
    marginTop: spacing.sm,
  },
});
