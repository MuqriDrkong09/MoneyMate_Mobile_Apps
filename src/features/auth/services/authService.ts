import * as Linking from 'expo-linking';

import type { AuthCredentials, SignUpCredentials } from '@/features/auth/types/auth';
import { mapAuthError } from '@/features/auth/utils/authErrors';
import { supabase } from '@/services/supabase';

export async function signInWithPassword({ email, password }: AuthCredentials) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw mapAuthError(error, 'Unable to sign in.');
  }

  return data;
}

export async function signUpWithPassword({ email, password, fullName }: SignUpCredentials) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName?.trim() || undefined,
        currency: 'MYR',
      },
    },
  });

  if (error) {
    throw mapAuthError(error, 'Unable to create account.');
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw mapAuthError(error, 'Unable to sign out.');
  }
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw mapAuthError(error, 'Unable to load session.');
  }

  return data.session;
}

export async function refreshSession() {
  const { data, error } = await supabase.auth.refreshSession();

  if (error) {
    throw mapAuthError(error, 'Your session has expired. Please sign in again.');
  }

  return data.session;
}

/** Deep link opened after the user taps the default Supabase reset email link. */
export function getPasswordResetRedirectUrl() {
  return Linking.createURL('/(auth)/reset-password');
}

export async function requestPasswordReset(email: string) {
  const redirectTo = getPasswordResetRedirectUrl();

  if (__DEV__) {
    console.info('[auth] Password reset redirectTo:', redirectTo);
  }

  const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });

  if (error) {
    throw mapAuthError(error, 'Unable to send password reset email.');
  }

  return data;
}

export async function updatePassword(password: string) {
  const { data, error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw mapAuthError(error, 'Unable to update password.');
  }

  return data;
}

/**
 * Change password while signed in.
 * Verifies the current password, then updates — no email/OTP required.
 */
export async function changePassword(params: {
  email: string;
  currentPassword: string;
  newPassword: string;
}) {
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.currentPassword,
  });

  if (verifyError) {
    throw mapAuthError(verifyError, 'Current password is incorrect.');
  }

  return updatePassword(params.newPassword);
}

export async function setSessionFromTokens(accessToken: string, refreshToken: string) {
  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (error) {
    throw mapAuthError(error, 'Unable to continue password reset. Request a new link.');
  }

  return data.session;
}

export async function verifyRecoveryTokenHash(tokenHash: string) {
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'recovery',
  });

  if (error) {
    throw mapAuthError(error, 'Invalid or expired reset link.');
  }

  return data.session;
}
