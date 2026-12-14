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
import { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';
import { AuthScreen } from '@/features/auth/components/AuthScreen';
import { signUpSchema, type SignUpFormValues } from '@/features/auth/schemas/signUpSchema';
import { signUpWithPassword } from '@/features/auth/services/authService';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

export function SignUpForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: '',
      email: '',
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
    setInfoMessage(null);

    try {
      const result = await signUpWithPassword({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
      });

      if (!result.session) {
        setInfoMessage('Account created. Check your email to confirm, then sign in.');
      }
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to create account.'));
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <>
      <AuthScreen>
        <AuthHeader title="Create account" subtitle="Start tracking your money in MYR" />

        <View style={styles.form}>
          <FormTextField
            control={control}
            name="fullName"
            label="Full name"
            autoCapitalize="words"
            textContentType="name"
            errorMessage={errors.fullName?.message}
          />
          <FormTextField
            control={control}
            name="email"
            label="Email"
            keyboardType="email-address"
            textContentType="emailAddress"
            errorMessage={errors.email?.message}
          />
          <AuthPasswordField
            control={control}
            name="password"
            label="Password"
            textContentType="newPassword"
            errorMessage={errors.password?.message}
          />
          <AuthPasswordField
            control={control}
            name="confirmPassword"
            label="Confirm password"
            textContentType="newPassword"
            errorMessage={errors.confirmPassword?.message}
          />

          <AppButton
            label="Create account"
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
            style={styles.submit}
            accessibilityLabel="Create account"
          />

          <AuthFooterLink
            prompt="Already have an account?"
            label="Sign in"
            href="/(auth)/sign-in"
            accessibilityLabel="Sign in"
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
