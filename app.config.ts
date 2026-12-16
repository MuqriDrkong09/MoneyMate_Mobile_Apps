import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic Expo config layered on top of app.json.
 *
 * The runtime environment is selected with EXPO_PUBLIC_APP_ENV
 * (development | preview | production). Each environment gets its own
 * display name and application identifiers so builds can be installed side
 * by side on the same device. EAS sets the variable per build profile (see
 * eas.json); locally it comes from `.env`.
 */
type AppEnvironment = 'development' | 'preview' | 'production';

const ENVIRONMENTS: Record<AppEnvironment, { name: string; idSuffix: string }> = {
  development: { name: 'MoneyMate Dev', idSuffix: '.dev' },
  preview: { name: 'MoneyMate Preview', idSuffix: '.preview' },
  production: { name: 'MoneyMate', idSuffix: '' },
};

function resolveEnvironment(): AppEnvironment {
  const raw = process.env.EXPO_PUBLIC_APP_ENV?.trim();

  if (raw === 'preview' || raw === 'production') {
    return raw;
  }

  return 'development';
}

/**
 * Preview and production binaries without Supabase credentials would silently
 * fall back to the in-memory demo data layer. Fail the build instead.
 */
function assertReleaseEnvironment(environment: AppEnvironment) {
  if (environment === 'development') {
    return;
  }

  const missing = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'].filter(
    (key) => !process.env[key]?.trim(),
  );

  if (missing.length > 0) {
    throw new Error(
      `Cannot configure a ${environment} build without: ${missing.join(', ')}. ` +
        'Create them in the matching EAS environment (eas env:create) or in your local .env.',
    );
  }
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const environment = resolveEnvironment();
  assertReleaseEnvironment(environment);

  const { name, idSuffix } = ENVIRONMENTS[environment];

  return {
    ...config,
    name,
    slug: config.slug ?? 'moneymate',
    ios: {
      ...config.ios,
      bundleIdentifier: `${config.ios?.bundleIdentifier}${idSuffix}`,
    },
    android: {
      ...config.android,
      package: `${config.android?.package}${idSuffix}`,
    },
    extra: {
      ...config.extra,
      appEnvironment: environment,
    },
  };
};
