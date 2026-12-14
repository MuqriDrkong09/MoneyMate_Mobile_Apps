import * as Linking from 'expo-linking';

export interface AuthCallbackParams {
  accessToken: string | null;
  refreshToken: string | null;
  tokenHash: string | null;
  type: string | null;
  errorDescription: string | null;
}

/**
 * Supabase email links often put tokens in the URL hash (`#access_token=...`).
 * Expo Linking treats `#` as a fragment, so we normalize `#` → `?` before parsing.
 */
export function parseAuthCallbackUrl(url: string): AuthCallbackParams {
  const normalized = url.includes('#') ? url.replace('#', '?') : url;
  const parsed = Linking.parse(normalized);
  const params = (parsed.queryParams ?? {}) as Record<string, string | string[] | undefined>;

  const read = (key: string): string | null => {
    const value = params[key];
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
    if (Array.isArray(value) && typeof value[0] === 'string') {
      return value[0];
    }
    return null;
  };

  return {
    accessToken: read('access_token'),
    refreshToken: read('refresh_token'),
    tokenHash: read('token_hash') ?? read('token'),
    type: read('type'),
    errorDescription: read('error_description') ?? read('error'),
  };
}

export function isPasswordRecoveryCallback(params: AuthCallbackParams): boolean {
  return (
    params.type === 'recovery' && Boolean(params.accessToken) && Boolean(params.refreshToken)
  );
}
