const mockSignInWithPassword = jest.fn();
const mockSignUp = jest.fn();
const mockSignOut = jest.fn();
const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
      getSession: (...args: unknown[]) => mockGetSession(...args),
      refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
    },
  },
}));

import {
  getSession as loadSession,
  refreshSession as refreshAuthSession,
  signInWithPassword as signIn,
  signOut as logOut,
  signUpWithPassword,
} from '@/features/auth/services/authService';

describe('authentication flow', () => {
  beforeEach(() => {
    mockSignInWithPassword.mockReset();
    mockSignUp.mockReset();
    mockSignOut.mockReset();
    mockGetSession.mockReset();
    mockRefreshSession.mockReset();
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
});
