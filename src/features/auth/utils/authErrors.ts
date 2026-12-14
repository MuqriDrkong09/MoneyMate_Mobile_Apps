import { AppError, getErrorMessage } from '@/utils/errors';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  invalid_grant: 'Incorrect email or password.',
  email_not_confirmed: 'Confirm your email before signing in.',
  user_already_exists: 'An account with this email already exists.',
  user_already_registered: 'An account with this email already exists.',
  weak_password: 'Choose a stronger password (at least 8 characters).',
  over_email_send_rate_limit: 'Too many emails sent. Please wait and try again.',
  over_request_rate_limit: 'Too many attempts. Please wait and try again.',
  otp_expired: 'This reset code has expired. Request a new one.',
  flow_state_expired: 'This reset code has expired. Request a new one.',
  invalid_token: 'Invalid or expired reset code.',
  otp_disabled: 'Email codes are disabled for this project.',
  session_not_found: 'Your session has expired. Please sign in again.',
  refresh_token_not_found: 'Your session has expired. Please sign in again.',
  user_not_found: 'No account found for this email.',
  same_password: 'New password must be different from your current password.',
};

function readAuthCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  if ('code' in error && typeof (error as { code: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }

  return undefined;
}

function readStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  if ('status' in error && typeof (error as { status: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }

  return undefined;
}

/** Map Supabase Auth failures to short, user-friendly copy. */
export function mapAuthError(error: unknown, fallback: string): AppError {
  const code = readAuthCode(error)?.toLowerCase();
  if (code && AUTH_ERROR_MESSAGES[code]) {
    return new AppError(AUTH_ERROR_MESSAGES[code], code);
  }

  const status = readStatus(error);
  const raw = getErrorMessage(error, fallback).toLowerCase();

  if (status === 400 && (raw.includes('invalid login') || raw.includes('invalid credentials'))) {
    return new AppError(AUTH_ERROR_MESSAGES.invalid_credentials, 'invalid_credentials');
  }

  if (raw.includes('email not confirmed')) {
    return new AppError(AUTH_ERROR_MESSAGES.email_not_confirmed, 'email_not_confirmed');
  }

  if (raw.includes('already registered') || raw.includes('already been registered')) {
    return new AppError(AUTH_ERROR_MESSAGES.user_already_registered, 'user_already_registered');
  }

  if (raw.includes('rate limit') || raw.includes('too many')) {
    return new AppError(AUTH_ERROR_MESSAGES.over_request_rate_limit, 'over_request_rate_limit');
  }

  if (
    raw.includes('jwt expired') ||
    (raw.includes('session') && raw.includes('expired')) ||
    raw.includes('refresh token')
  ) {
    return new AppError(AUTH_ERROR_MESSAGES.session_not_found, 'session_not_found');
  }

  return new AppError(getErrorMessage(error, fallback), code);
}
