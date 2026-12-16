import { mapAuthError } from '@/features/auth/utils/authErrors';

describe('mapAuthError', () => {
  it('maps invalid credentials code', () => {
    const error = mapAuthError({ message: 'x', code: 'invalid_credentials' }, 'fallback');
    expect(error.message).toBe('Incorrect email or password.');
    expect(error.code).toBe('invalid_credentials');
  });

  it('maps email not confirmed from message text', () => {
    const error = mapAuthError({ message: 'Email not confirmed' }, 'fallback');
    expect(error.message).toBe('Confirm your email before signing in.');
  });

  it('maps expired session language', () => {
    const error = mapAuthError({ message: 'JWT expired' }, 'fallback');
    expect(error.message).toBe('Your session has expired. Please sign in again.');
  });

  it('falls back when unknown', () => {
    const error = mapAuthError({ message: '' }, 'Unable to sign in.');
    expect(error.message).toBe('Unable to sign in.');
  });
});
