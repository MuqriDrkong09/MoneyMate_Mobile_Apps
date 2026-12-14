import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/buttons';
import { FormTextField } from '@/components/forms';
import { env } from '@/config/env';
import { AuthFeedback } from '@/features/auth/components/AuthFeedback';
import { AuthFooterLink } from '@/features/auth/components/AuthFooterLink';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { AuthScreen } from '@/features/auth/components/AuthScreen';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/forgotPasswordSchema';
import { requestPasswordReset } from '@/features/auth/services/authService';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

export function ForgotPasswordForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!env.isSupabaseConfigured) {
      setFormError('Supabase is not configured. Check your .env file.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setInfoMessage(null);

    try {
      await requestPasswordReset(values.email);
      setInfoMessage(
        'If an account exists for that email, we sent a reset link. Open the link on this device to choose a new password.',
      );
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to send password reset email.'));
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <>
      <AuthScreen>
        <AuthHeader
          title="Forgot password"
          subtitle="Enter your email and we will send a reset link"
        />

        <View style={styles.form}>
          <FormTextField
            control={control}
            name="email"
            label="Email"
            keyboardType="email-address"
            textContentType="emailAddress"
            errorMessage={errors.email?.message}
          />

          <AppButton
            label="Send reset link"
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
            style={styles.submit}
            accessibilityLabel="Send reset link"
          />

          <AuthFooterLink
            prompt="Remembered it?"
            label="Back to sign in"
            href="/(auth)/sign-in"
            accessibilityLabel="Back to sign in"
          />
        </View>
      </AuthScreen>

      <AuthFeedback
        errorMessage={formError}
        infoMessage={infoMessage}
        onDismissError={() => setFormError(null)}
        onDismissInfo={() => setInfoMessage(null)}
      />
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
