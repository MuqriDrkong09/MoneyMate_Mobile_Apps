import type { ConfigContext, ExpoConfig } from 'expo/config';

import createConfig from '../../app.config';

const baseConfig: ExpoConfig = {
  name: 'MoneyMate',
  slug: 'moneymate',
  ios: { bundleIdentifier: 'com.moneymate.app' },
  android: { package: 'com.moneymate.app' },
  extra: { keep: true },
};

const ENV_KEYS = [
  'EXPO_PUBLIC_APP_ENV',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
] as const;

const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

function build(env: Partial<Record<(typeof ENV_KEYS)[number], string>>): ExpoConfig {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  Object.assign(process.env, env);

  return createConfig({ config: baseConfig } as ConfigContext);
}

describe('app.config', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  });

  it('defaults to the development variant without requiring Supabase variables', () => {
    const config = build({});

    expect(config.name).toBe('MoneyMate Dev');
    expect(config.ios?.bundleIdentifier).toBe('com.moneymate.app.dev');
    expect(config.android?.package).toBe('com.moneymate.app.dev');
    expect(config.extra).toEqual({ keep: true, appEnvironment: 'development' });
  });

  it('treats unknown environment names as development', () => {
    expect(build({ EXPO_PUBLIC_APP_ENV: 'staging' }).extra?.appEnvironment).toBe('development');
  });

  it('configures the preview variant with its own identifiers', () => {
    const config = build({
      EXPO_PUBLIC_APP_ENV: 'preview',
      EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon',
    });

    expect(config.name).toBe('MoneyMate Preview');
    expect(config.ios?.bundleIdentifier).toBe('com.moneymate.app.preview');
    expect(config.android?.package).toBe('com.moneymate.app.preview');
  });

  it('configures production with the unsuffixed store identifiers', () => {
    const config = build({
      EXPO_PUBLIC_APP_ENV: 'production',
      EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon',
    });

    expect(config.name).toBe('MoneyMate');
    expect(config.ios?.bundleIdentifier).toBe('com.moneymate.app');
    expect(config.android?.package).toBe('com.moneymate.app');
    expect(config.extra?.appEnvironment).toBe('production');
  });

  it.each(['preview', 'production'])(
    'refuses to build %s without Supabase credentials',
    (environment) => {
      expect(() => build({ EXPO_PUBLIC_APP_ENV: environment })).toThrow(
        /EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY/,
      );
      expect(() =>
        build({
          EXPO_PUBLIC_APP_ENV: environment,
          EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
          EXPO_PUBLIC_SUPABASE_ANON_KEY: '   ',
        }),
      ).toThrow(/EXPO_PUBLIC_SUPABASE_ANON_KEY/);
    },
  );
});
