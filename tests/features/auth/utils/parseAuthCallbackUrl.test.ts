import {
  isPasswordRecoveryCallback,
  parseAuthCallbackUrl,
  type AuthCallbackParams,
} from '@/features/auth/utils/parseAuthCallbackUrl';

const mockLinking = {
  useOverride: false,
  queryParams: undefined as Record<string, unknown> | null | undefined,
  seenUrl: null as string | null,
};

jest.mock('expo-linking', () => ({
  parse: (url: string) => {
    mockLinking.seenUrl = url;
    if (mockLinking.useOverride) {
      return { queryParams: mockLinking.queryParams };
    }
    const queryIndex = url.indexOf('?');
    const query = queryIndex >= 0 ? url.slice(queryIndex + 1) : '';
    const params = Object.fromEntries(new URLSearchParams(query).entries());
    return { queryParams: params };
  },
}));

const emptyParams: AuthCallbackParams = {
  accessToken: null,
  refreshToken: null,
  tokenHash: null,
  type: null,
  errorDescription: null,
};

describe('parseAuthCallbackUrl', () => {
  beforeEach(() => {
    mockLinking.useOverride = false;
    mockLinking.queryParams = undefined;
    mockLinking.seenUrl = null;
  });

  it('turns the hash into a query before reading recovery tokens', () => {
    const params = parseAuthCallbackUrl(
      'moneymate://reset-password#access_token=abc&refresh_token=def&type=recovery',
    );

    expect(mockLinking.seenUrl).toBe(
      'moneymate://reset-password?access_token=abc&refresh_token=def&type=recovery',
    );
    expect(params).toEqual({
      accessToken: 'abc',
      refreshToken: 'def',
      tokenHash: null,
      type: 'recovery',
      errorDescription: null,
    });
    expect(isPasswordRecoveryCallback(params)).toBe(true);
  });

  it('replaces only the first hash', () => {
    parseAuthCallbackUrl('moneymate://reset#access_token=abc#ignored');

    expect(mockLinking.seenUrl).toBe('moneymate://reset?access_token=abc#ignored');
  });

  it('leaves a url without a hash unchanged', () => {
    const params = parseAuthCallbackUrl('moneymate://reset-password?token_hash=xyz&type=recovery');

    expect(mockLinking.seenUrl).toBe('moneymate://reset-password?token_hash=xyz&type=recovery');
    expect(params.tokenHash).toBe('xyz');
    expect(params.type).toBe('recovery');
    expect(params.accessToken).toBeNull();
    expect(isPasswordRecoveryCallback(params)).toBe(false);
  });

  it('reads a token when token_hash is missing or blank', () => {
    expect(parseAuthCallbackUrl('moneymate://reset?token=from-token&type=recovery').tokenHash).toBe(
      'from-token',
    );
    expect(
      parseAuthCallbackUrl('moneymate://reset?token_hash=&token=fallback&type=recovery').tokenHash,
    ).toBe('fallback');
  });

  it('prefers token_hash over token', () => {
    expect(
      parseAuthCallbackUrl('moneymate://reset?token_hash=primary&token=secondary').tokenHash,
    ).toBe('primary');
  });

  it('reads an error description and falls back to the error param', () => {
    expect(
      parseAuthCallbackUrl('moneymate://reset?error_description=Expired&error=Other')
        .errorDescription,
    ).toBe('Expired');
    expect(parseAuthCallbackUrl('moneymate://reset?error=Access+denied').errorDescription).toBe(
      'Access denied',
    );
    expect(
      parseAuthCallbackUrl('moneymate://reset?error_description=&error=Fallback').errorDescription,
    ).toBe('Fallback');
  });

  it('returns empty params when the url has no query', () => {
    expect(parseAuthCallbackUrl('moneymate://reset-password')).toEqual(emptyParams);
  });

  it.each([null, undefined])('returns empty params when query params are %s', (queryParams) => {
    mockLinking.useOverride = true;
    mockLinking.queryParams = queryParams;

    expect(parseAuthCallbackUrl('moneymate://reset')).toEqual(emptyParams);
  });

  it('reads the first string in a repeated param and ignores other shapes', () => {
    mockLinking.useOverride = true;
    mockLinking.queryParams = {
      access_token: ['first', 'second'],
      refresh_token: [''],
      token_hash: [],
      token: [1],
      type: '',
      error_description: undefined,
      error: 'Shown',
    };

    expect(parseAuthCallbackUrl('moneymate://reset')).toEqual({
      accessToken: 'first',
      refreshToken: '',
      tokenHash: null,
      type: null,
      errorDescription: 'Shown',
    });
  });
});

describe('isPasswordRecoveryCallback', () => {
  it('requires the recovery type and both tokens', () => {
    expect(
      isPasswordRecoveryCallback({
        ...emptyParams,
        type: 'recovery',
        accessToken: 'access',
        refreshToken: 'refresh',
      }),
    ).toBe(true);
    expect(
      isPasswordRecoveryCallback({
        ...emptyParams,
        type: 'signup',
        accessToken: 'access',
        refreshToken: 'refresh',
      }),
    ).toBe(false);
    expect(
      isPasswordRecoveryCallback({
        ...emptyParams,
        type: 'recovery',
        accessToken: '',
        refreshToken: 'refresh',
      }),
    ).toBe(false);
    expect(
      isPasswordRecoveryCallback({
        ...emptyParams,
        type: 'recovery',
        accessToken: 'access',
        refreshToken: null,
      }),
    ).toBe(false);
  });
});
