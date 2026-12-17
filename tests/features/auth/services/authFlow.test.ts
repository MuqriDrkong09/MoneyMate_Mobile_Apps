const mockSignInWithPassword = jest.fn();
const mockSignUp = jest.fn();
const mockSignOut = jest.fn();
const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();
const mockResetPasswordForEmail = jest.fn();
const mockUpdateUser = jest.fn();
const mockSetSession = jest.fn();
const mockVerifyOtp = jest.fn();
const mockCreateUrl = jest.fn((...args: unknown[]) => `moneymate://${String(args[0])}`);

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
      getSession: (...args: unknown[]) => mockGetSession(...args),
      refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
      resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      setSession: (...args: unknown[]) => mockSetSession(...args),
      verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
    },
  },
}));

jest.mock('expo-linking', () => ({
  createURL: (...args: unknown[]) => mockCreateUrl(...args),
}));

import {
  changePassword,
  getPasswordResetRedirectUrl,
  getSession as loadSession,
  refreshSession as refreshAuthSession,
  requestPasswordReset,
  setSessionFromTokens,
  signInWithPassword as signIn,
  signOut as logOut,
  signUpWithPassword,
  updatePassword,
  verifyRecoveryTokenHash,
} from '@/features/auth/services/authService';

describe('authentication flow', () => {
  beforeEach(() => {
    mockSignInWithPassword.mockReset();
    mockSignUp.mockReset();
    mockSignOut.mockReset();
    mockGetSession.mockReset();
    mockRefreshSession.mockReset();
    mockResetPasswordForEmail.mockReset();
    mockUpdateUser.mockReset();
    mockSetSession.mockReset();
    mockVerifyOtp.mockReset();
    mockCreateUrl.mockClear();
  });

  it('signs in and returns the session', async () => {
    const session = { access_token: 'token', user: { id: 'user-1' } };
    mockSignInWithPassword.mockResolvedValue({
      data: { session, user: session.user },
      error: null,
    });

    await expect(
      signIn({ email: '  ada@moneymate.local  ', password: 'secret-pass' }),
    ).resolves.toMatchObject({ session });
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'ada@moneymate.local',
      password: 'secret-pass',
    });
  });

  it('rejects an invalid password without returning a session', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error: { message: 'Invalid login', code: 'invalid_credentials' },
    });

    await expect(signIn({ email: 'ada@moneymate.local', password: 'wrong' })).rejects.toMatchObject(
      {
        code: 'invalid_credentials',
        message: 'Incorrect email or password.',
      },
    );
  });

  it('creates an account with the default currency', async () => {
    mockSignUp.mockResolvedValue({ data: { user: { id: 'user-2' }, session: null }, error: null });

    await signUpWithPassword({
      email: 'new@moneymate.local',
      password: 'secret-pass',
      fullName: 'New User',
    });

    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@moneymate.local',
        options: { data: { full_name: 'New User', currency: 'MYR' } },
      }),
    );
  });

  it('loads, refreshes, and clears a session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'a' } }, error: null });
    mockRefreshSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'JWT expired' },
    });
    mockSignOut.mockResolvedValue({ error: null });

    await expect(loadSession()).resolves.toEqual({ access_token: 'a' });
    await expect(refreshAuthSession()).rejects.toMatchObject({
      message: 'Your session has expired. Please sign in again.',
    });
    await expect(logOut()).resolves.toBeUndefined();
  });

  it('trims the name and omits a blank name when creating an account', async () => {
    mockSignUp.mockResolvedValue({ data: { user: { id: 'user-3' }, session: null }, error: null });

    await signUpWithPassword({
      email: '  new@moneymate.local  ',
      password: 'secret-pass',
      fullName: '  Ada Lovelace  ',
    });
    await signUpWithPassword({
      email: 'blank@moneymate.local',
      password: 'secret-pass',
      fullName: '   ',
    });
    await signUpWithPassword({
      email: 'missing@moneymate.local',
      password: 'secret-pass',
    });

    expect(mockSignUp).toHaveBeenNthCalledWith(1, {
      email: 'new@moneymate.local',
      password: 'secret-pass',
      options: { data: { full_name: 'Ada Lovelace', currency: 'MYR' } },
    });
    expect(mockSignUp).toHaveBeenNthCalledWith(2, {
      email: 'blank@moneymate.local',
      password: 'secret-pass',
      options: { data: { full_name: undefined, currency: 'MYR' } },
    });
    expect(mockSignUp).toHaveBeenNthCalledWith(3, {
      email: 'missing@moneymate.local',
      password: 'secret-pass',
      options: { data: { full_name: undefined, currency: 'MYR' } },
    });
  });

  it('rejects signup, sign-out, and session reads when Supabase returns an error', async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'User already registered', code: 'user_already_exists' },
    });
    mockSignOut.mockResolvedValue({ error: { message: 'Network down' } });
    mockGetSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'Unable to load' },
    });

    await expect(
      signUpWithPassword({ email: 'ada@moneymate.local', password: 'secret-pass' }),
    ).rejects.toMatchObject({
      code: 'user_already_exists',
      message: 'An account with this email already exists.',
    });
    await expect(logOut()).rejects.toMatchObject({ message: 'Network down' });
    await expect(loadSession()).rejects.toMatchObject({ message: 'Unable to load' });
  });

  it('returns the refreshed session', async () => {
    const session = { access_token: 'fresh' };
    mockRefreshSession.mockResolvedValue({ data: { session }, error: null });

    await expect(refreshAuthSession()).resolves.toEqual(session);
  });

  it('sends a trimmed reset email to the app redirect', async () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    mockResetPasswordForEmail.mockResolvedValue({ data: { queued: true }, error: null });

    const redirectTo = getPasswordResetRedirectUrl();

    await expect(requestPasswordReset('  ada@moneymate.local  ')).resolves.toEqual({
      queued: true,
    });
    expect(mockCreateUrl).toHaveBeenCalledWith('/(auth)/reset-password');
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('ada@moneymate.local', { redirectTo });
    expect(info).toHaveBeenCalledWith('[auth] Password reset redirectTo:', redirectTo);
    info.mockRestore();
  });

  it('does not log the reset redirect outside development', async () => {
    const dev = globalThis as { __DEV__?: boolean };
    const wasDev = dev.__DEV__;
    dev.__DEV__ = false;
    const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    mockResetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    try {
      await requestPasswordReset('ada@moneymate.local');
      expect(info).not.toHaveBeenCalled();
    } finally {
      dev.__DEV__ = wasDev;
      info.mockRestore();
    }
  });

  it('rejects a failed password reset email', async () => {
    mockResetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { message: 'Too many requests', code: 'over_email_send_rate_limit' },
    });

    await expect(requestPasswordReset('ada@moneymate.local')).rejects.toMatchObject({
      code: 'over_email_send_rate_limit',
      message: 'Too many emails sent. Please wait and try again.',
    });
  });

  it('updates the password and returns the auth data', async () => {
    mockUpdateUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });

    await expect(updatePassword('new-secret')).resolves.toEqual({ user: { id: 'user-1' } });
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'new-secret' });
  });

  it('rejects a failed password update', async () => {
    mockUpdateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Password should be different', code: 'same_password' },
    });

    await expect(updatePassword('same-secret')).rejects.toMatchObject({
      code: 'same_password',
      message: 'New password must be different from your current password.',
    });
  });

  it('verifies the current password before changing it', async () => {
    mockSignInWithPassword.mockResolvedValue({ data: { session: null }, error: null });
    mockUpdateUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });

    await expect(
      changePassword({
        email: '  ada@moneymate.local  ',
        currentPassword: 'old-secret',
        newPassword: 'new-secret',
      }),
    ).resolves.toEqual({ user: { id: 'user-1' } });
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'ada@moneymate.local',
      password: 'old-secret',
    });
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'new-secret' });
  });

  it('does not change the password when the current password is wrong', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid login', code: 'invalid_credentials' },
    });

    await expect(
      changePassword({
        email: 'ada@moneymate.local',
        currentPassword: 'wrong',
        newPassword: 'new-secret',
      }),
    ).rejects.toMatchObject({
      code: 'invalid_credentials',
      message: 'Incorrect email or password.',
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('restores a session from recovery tokens', async () => {
    const session = { access_token: 'access', refresh_token: 'refresh' };
    mockSetSession.mockResolvedValue({ data: { session }, error: null });

    await expect(setSessionFromTokens('access', 'refresh')).resolves.toEqual(session);
    expect(mockSetSession).toHaveBeenCalledWith({
      access_token: 'access',
      refresh_token: 'refresh',
    });
  });

  it('rejects recovery tokens that Supabase will not accept', async () => {
    mockSetSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid token', code: 'invalid_token' },
    });

    await expect(setSessionFromTokens('access', 'refresh')).rejects.toMatchObject({
      code: 'invalid_token',
      message: 'Invalid or expired reset code.',
    });
  });

  it('verifies a recovery token hash and returns the session', async () => {
    const session = { access_token: 'from-hash' };
    mockVerifyOtp.mockResolvedValue({ data: { session }, error: null });

    await expect(verifyRecoveryTokenHash('hash-1')).resolves.toEqual(session);
    expect(mockVerifyOtp).toHaveBeenCalledWith({ token_hash: 'hash-1', type: 'recovery' });
  });

  it('rejects an expired recovery token hash', async () => {
    mockVerifyOtp.mockResolvedValue({
      data: { session: null },
      error: { message: 'Token has expired', code: 'otp_expired' },
    });

    await expect(verifyRecoveryTokenHash('hash-1')).rejects.toMatchObject({
      code: 'otp_expired',
      message: 'This reset code has expired. Request a new one.',
    });
  });
});
