import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signInWithPassword } from '@/src/features/auth/api/authApi';
import { AuthFormField } from '@/src/features/auth/components/AuthFormField';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import {
  credentialsSchema,
  type CredentialsFormValues,
} from '@/src/features/auth/schemas/credentialsSchema';
import { env } from '@/src/lib/env';

export default function SignInScreen() {
  const theme = useTheme();
  const { isAuthenticated, isInitialized } = useAuth();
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

  if (isInitialized && isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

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
      const message = error instanceof Error ? error.message : 'Unable to sign in.';
      setFormError(message);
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
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="headlineMedium" style={styles.title}>
            MoneyMate
          </Text>
          <Text
            variant="bodyLarge"
            style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
          >
            Sign in to track your finances
          </Text>

          <View style={styles.form}>
            <AuthFormField
              control={control}
              name="email"
              label="Email"
              keyboardType="email-address"
              textContentType="emailAddress"
              errorMessage={errors.email?.message}
            />
            <AuthFormField
              control={control}
              name="password"
              label="Password"
              secureTextEntry
              textContentType="password"
              errorMessage={errors.password?.message}
            />

            <Button
              mode="contained"
              onPress={() => {
                void onSubmit();
              }}
              loading={isSubmitting}
              disabled={isSubmitting}
              style={styles.submit}
              accessibilityLabel="Sign in"
            >
              Sign in
            </Button>

            <View style={styles.footer}>
              <Text variant="bodyMedium">New here?</Text>
              <Link href="/(auth)/sign-up" asChild>
                <Button mode="text" compact accessibilityLabel="Create an account">
                  Create account
                </Button>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar visible={Boolean(formError)} onDismiss={() => setFormError(null)} duration={4000}>
        {formError}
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
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 28,
  },
  form: {
    gap: 4,
  },
  submit: {
    marginTop: 8,
  },
  footer: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
