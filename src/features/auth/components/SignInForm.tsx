import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';

import { AppButton } from '@/components/buttons';
import { FormTextField } from '@/components/forms';
import { APP_NAME } from '@/constants/app';
import { env } from '@/config/env';
import { AuthFeedback } from '@/features/auth/components/AuthFeedback';
import { AuthFooterLink } from '@/features/auth/components/AuthFooterLink';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';
import { AuthScreen } from '@/features/auth/components/AuthScreen';
import {
  credentialsSchema,
  type CredentialsFormValues,
} from '@/features/auth/schemas/credentialsSchema';
import { signInWithPassword } from '@/features/auth/services/authService';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

export function SignInForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsFormValues>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: {
      email: '',
      password: '',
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
      await signInWithPassword(values);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to sign in.'));
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <>
      <AuthScreen>
        <AuthHeader title={APP_NAME} subtitle="Sign in to track your finances" />

        <View style={styles.form}>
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
            errorMessage={errors.password?.message}
          />

          <View style={styles.forgotRow}>
            <Link href="/(auth)/forgot-password" asChild>
              <Button mode="text" compact accessibilityLabel="Forgot password">
                Forgot password?
              </Button>
            </Link>
          </View>

          <AppButton
            label="Sign in"
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={() => {
              void onSubmit();
            }}
            style={styles.submit}
            accessibilityLabel="Sign in"
          />

          <AuthFooterLink
            prompt="New here?"
            label="Create account"
            href="/(auth)/sign-up"
            accessibilityLabel="Create an account"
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
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -spacing.xs,
  },
  submit: {
    marginTop: spacing.sm,
  },
});
