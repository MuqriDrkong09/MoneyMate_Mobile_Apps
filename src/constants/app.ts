export const APP_NAME = 'MoneyMate';
export const DEFAULT_CURRENCY = 'MYR' as const;
export const DEFAULT_LOCALE = 'ms-MY';

export const AUTH_REDIRECT = {
  signedIn: '/(tabs)',
  signedOut: '/(auth)/sign-in',
} as const;
