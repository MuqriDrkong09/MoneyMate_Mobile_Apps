import { mapAuthError } from '@/features/auth/utils/authErrors';
import { AppError } from '@/utils/errors';

const knownCodes: [string, string][] = [
  ['invalid_credentials', 'Incorrect email or password.'],
  ['invalid_grant', 'Incorrect email or password.'],
  ['email_not_confirmed', 'Confirm your email before signing in.'],
  ['user_already_exists', 'An account with this email already exists.'],
  ['user_already_registered', 'An account with this email already exists.'],
  ['weak_password', 'Choose a stronger password (at least 8 characters).'],
  ['over_email_send_rate_limit', 'Too many emails sent. Please wait and try again.'],
  ['over_request_rate_limit', 'Too many attempts. Please wait and try again.'],
  ['otp_expired', 'This reset code has expired. Request a new one.'],
  ['flow_state_expired', 'This reset code has expired. Request a new one.'],
  ['invalid_token', 'Invalid or expired reset code.'],
  ['otp_disabled', 'Email codes are disabled for this project.'],
  ['session_not_found', 'Your session has expired. Please sign in again.'],
  ['refresh_token_not_found', 'Your session has expired. Please sign in again.'],
  ['user_not_found', 'No account found for this email.'],
  ['same_password', 'New password must be different from your current password.'],
];

describe('mapAuthError', () => {
  it.each(knownCodes)('maps the %s code', (code, message) => {
    const error = mapAuthError({ message: 'raw', code: code.toUpperCase() }, 'fallback');

    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe(message);
    expect(error.code).toBe(code);
  });

  it('prefers a known code over a different message', () => {
    const error = mapAuthError(
      { message: 'Email not confirmed', code: 'weak_password' },
      'fallback',
    );

    expect(error.message).toBe('Choose a stronger password (at least 8 characters).');
    expect(error.code).toBe('weak_password');
  });

  it('maps a jwt-expired string', () => {
    const error = mapAuthError('jwt expired', 'Unable to sign in.');

    expect(error.message).toBe('Your session has expired. Please sign in again.');
    expect(error.code).toBe('session_not_found');
  });

  it.each([
    ['null', null],
    ['a number', 400],
  ])('uses the fallback when the error is %s', (_label, value) => {
    const error = mapAuthError(value, 'Unable to sign in.');

    expect(error.message).toBe('Unable to sign in.');
    expect(error.code).toBeUndefined();
  });

  it('maps a 400 invalid login to incorrect credentials', () => {
    const error = mapAuthError({ status: 400, message: 'Invalid login' }, 'fallback');

    expect(error.message).toBe('Incorrect email or password.');
    expect(error.code).toBe('invalid_credentials');
  });

  it('maps a 400 invalid-credentials message that does not say invalid login', () => {
    const error = mapAuthError({ status: 400, message: 'Invalid credentials' }, 'fallback');

    expect(error.message).toBe('Incorrect email or password.');
    expect(error.code).toBe('invalid_credentials');
  });

  it('does not treat invalid login as credentials unless the status is 400', () => {
    const error = mapAuthError({ status: 401, message: 'Invalid login' }, 'fallback');

    expect(error.message).toBe('Invalid login');
    expect(error.code).toBeUndefined();
  });

  it('ignores a status that is not a number', () => {
    const error = mapAuthError({ status: '400', message: 'Invalid login' }, 'fallback');

    expect(error.message).toBe('Invalid login');
  });

  it('maps an unconfirmed email from the message', () => {
    const error = mapAuthError(new Error('Email not confirmed'), 'fallback');

    expect(error.message).toBe('Confirm your email before signing in.');
    expect(error.code).toBe('email_not_confirmed');
  });

  it.each(['User already registered', 'This email has already been registered'])(
    'maps an existing account from "%s"',
    (message) => {
      const error = mapAuthError({ message }, 'fallback');

      expect(error.message).toBe('An account with this email already exists.');
      expect(error.code).toBe('user_already_registered');
    },
  );

  it.each(['Email rate limit exceeded', 'Too many attempts'])(
    'maps a rate limit from "%s"',
    (message) => {
      const error = mapAuthError({ message }, 'fallback');

      expect(error.message).toBe('Too many attempts. Please wait and try again.');
      expect(error.code).toBe('over_request_rate_limit');
    },
  );

  it.each(['JWT expired', 'Your session has expired', 'Refresh token is missing'])(
    'maps an expired session from "%s"',
    (message) => {
      const error = mapAuthError({ message, code: 401 }, 'fallback');

      expect(error.message).toBe('Your session has expired. Please sign in again.');
      expect(error.code).toBe('session_not_found');
    },
  );

  it('does not treat a session or expiry word alone as an expired session', () => {
    expect(mapAuthError({ message: 'No session' }, 'fallback').message).toBe('No session');
    expect(mapAuthError({ message: 'Token expired' }, 'fallback').message).toBe('Token expired');
  });

  it('keeps an unknown code and the original message', () => {
    const error = mapAuthError({ message: 'Boom', code: 'SOME_NEW' }, 'fallback');

    expect(error.message).toBe('Boom');
    expect(error.code).toBe('some_new');
  });

  it('uses the fallback when the message is blank', () => {
    const empty = mapAuthError({ message: '   ', code: '' }, 'Unable to sign in.');
    const missing = mapAuthError({}, 'Unable to sign in.');

    expect(empty.message).toBe('Unable to sign in.');
    expect(empty.code).toBe('');
    expect(missing.message).toBe('Unable to sign in.');
    expect(missing.code).toBeUndefined();
  });

  it('leaves a 400 response unchanged when the message is not a known login failure', () => {
    const error = mapAuthError({ status: 400, message: 'Bad request' }, 'fallback');

    expect(error.message).toBe('Bad request');
    expect(error.code).toBeUndefined();
  });
});
