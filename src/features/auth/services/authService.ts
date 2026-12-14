import { mapServiceError } from '@/services/api';
import { supabase } from '@/services/supabase';
import type { AuthCredentials, SignUpCredentials } from '@/features/auth/types/auth';

export async function signInWithPassword({ email, password }: AuthCredentials) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw mapServiceError(error, 'Unable to sign in.');
  }

  return data;
}

export async function signUpWithPassword({ email, password, fullName }: SignUpCredentials) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName?.trim() || undefined,
        currency: 'MYR',
      },
    },
  });

  if (error) {
    throw mapServiceError(error, 'Unable to create account.');
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw mapServiceError(error, 'Unable to sign out.');
  }
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw mapServiceError(error, 'Unable to load session.');
  }

  return data.session;
}
