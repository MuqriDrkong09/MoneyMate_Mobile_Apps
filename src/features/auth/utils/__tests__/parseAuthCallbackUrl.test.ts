import {
  isPasswordRecoveryCallback,
  parseAuthCallbackUrl,
} from '@/features/auth/utils/parseAuthCallbackUrl';

jest.mock('expo-linking', () => ({
  parse: (url: string) => {
    const queryIndex = url.indexOf('?');
    const query = queryIndex >= 0 ? url.slice(queryIndex + 1) : '';
    const params = Object.fromEntries(new URLSearchParams(query).entries());
    return { queryParams: params };
  },
}));

describe('parseAuthCallbackUrl', () => {
  it('parses hash-style Supabase recovery links', () => {
    const params = parseAuthCallbackUrl(
      'moneymate://reset-password#access_token=abc&refresh_token=def&type=recovery',
    );

    expect(params.accessToken).toBe('abc');
    expect(params.refreshToken).toBe('def');
    expect(params.type).toBe('recovery');
    expect(isPasswordRecoveryCallback(params)).toBe(true);
  });

  it('parses token_hash recovery links', () => {
    const params = parseAuthCallbackUrl(
      'moneymate://reset-password?token_hash=xyz&type=recovery',
    );
    expect(params.tokenHash).toBe('xyz');
    expect(params.type).toBe('recovery');
  });
});
