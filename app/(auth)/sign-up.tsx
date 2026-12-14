import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormTextField } from '@/components/forms';
import { Screen } from '@/components/common';
import { AUTH_REDIRECT } from '@/constants/app';
import { spacing } from '@/constants/spacing';
import { env } from '@/config/env';
import { signUpSchema, signUpWithPassword, useAuth, type SignUpFormValues } from '@/features/auth';
import { getErrorMessage } from '@/utils/errors';

export default function SignUpScreen() {
  const theme = useTheme();
  const { isAuthenticated, isInitialized } = useAuth();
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

  if (isInitialized && isAuthenticated) {
    return <Redirect href={AUTH_REDIRECT.signedIn} />;
  }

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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Screen scrollable contentStyle={styles.content}>
          <Text variant="headlineMedium" style={styles.title}>
            Create account
          </Text>
          <Text
            variant="bodyLarge"
            style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
          >
            Start tracking your money in MYR
          </Text>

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
            <FormTextField
              control={control}
              name="password"
              label="Password"
              secureTextEntry
              textContentType="password"
              errorMessage={errors.password?.message}
            />
            <FormTextField
              control={control}
              name="confirmPassword"
              label="Confirm password"
              secureTextEntry
              textContentType="password"
              errorMessage={errors.confirmPassword?.message}
            />

            <Button
              mode="contained"
              onPress={() => {
                void onSubmit();
              }}
              loading={isSubmitting}
              disabled={isSubmitting}
              style={styles.submit}
              accessibilityLabel="Create account"
            >
              Create account
            </Button>

            <View style={styles.footer}>
              <Text variant="bodyMedium">Already have an account?</Text>
              <Link href="/(auth)/sign-in" asChild>
                <Button mode="text" compact accessibilityLabel="Sign in">
                  Sign in
                </Button>
              </Link>
            </View>
          </View>
        </Screen>
      </KeyboardAvoidingView>

      <Snackbar visible={Boolean(formError)} onDismiss={() => setFormError(null)} duration={4000}>
        {formError}
      </Snackbar>
      <Snackbar
        visible={Boolean(infoMessage)}
        onDismiss={() => setInfoMessage(null)}
        duration={5000}
      >
        {infoMessage}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    marginTop: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  form: {
    gap: spacing.xs,
  },
  submit: {
    marginTop: spacing.sm,
  },
  footer: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
