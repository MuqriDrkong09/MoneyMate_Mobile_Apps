type EnvModule = typeof import('@/config/env');

const ENV_KEYS = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_APP_ENV',
] as const;

type EnvKey = (typeof ENV_KEYS)[number];

const saved: Partial<Record<EnvKey, string | undefined>> = {};
let warnSpy: jest.SpyInstance;

/** env.ts reads process.env once at import time, so load a fresh copy per case. */
function loadEnv(values: Partial<Record<EnvKey, string>>): EnvModule['env'] {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  Object.assign(process.env, values);

  let loaded: EnvModule['env'] | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = (require('@/config/env') as EnvModule).env;
  });

  if (!loaded) {
    throw new Error('env module did not load');
  }
  return loaded;
}

describe('env', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
    }
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  });

  describe('defaults', () => {
    it('is unconfigured and in development when nothing is set', () => {
      const env = loadEnv({});

      expect(env.supabaseUrl).toBe('');
      expect(env.supabaseAnonKey).toBe('');
      expect(env.appEnv).toBe('development');
      expect(env.isSupabaseConfigured).toBe(false);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('is unconfigured when only the URL is set', () => {
      const env = loadEnv({ EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co' });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(env.isSupabaseConfigured).toBe(false);
    });

    it('is unconfigured when only the key is set', () => {
      const env = loadEnv({ EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key' });

      expect(env.supabaseUrl).toBe('');
      expect(env.supabaseAnonKey).toBe('anon-key');
      expect(env.isSupabaseConfigured).toBe(false);
    });

    it('treats a blank URL or key as missing', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: '   ',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: '   ',
      });

      expect(env.supabaseUrl).toBe('');
      expect(env.supabaseAnonKey).toBe('');
      expect(env.isSupabaseConfigured).toBe(false);
    });
  });

  describe('Supabase configuration', () => {
    it('is configured when both the URL and key are set', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(env.supabaseAnonKey).toBe('anon-key');
      expect(env.isSupabaseConfigured).toBe(true);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('trims the key and the URL', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: '  https://abc.supabase.co  ',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: '  anon-key  ',
      });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(env.supabaseAnonKey).toBe('anon-key');
    });

    it('reduces the URL to its origin', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/some/path/?x=1',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('strips /rest/v1 from the URL and warns about it', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/rest/v1',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(env.isSupabaseConfigured).toBe(true);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('/rest/v1');
      expect(warnSpy.mock.calls[0][1]).toBe('https://abc.supabase.co');
    });

    it('matches /rest/v1 case-insensitively', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/REST/V1/',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.supabaseUrl).toBe('https://abc.supabase.co');
      expect(warnSpy).toHaveBeenCalledTimes(1);
    });

    it('cleans a value that is not a parseable URL', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'my-project/rest/v1///',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      // Trailing slashes are removed first, then the /rest/v1 suffix.
      expect(env.supabaseUrl).toBe('my-project');
      expect(env.isSupabaseConfigured).toBe(true);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    });

    it('removes only trailing slashes from an unparseable value', () => {
      const env = loadEnv({
        EXPO_PUBLIC_SUPABASE_URL: 'my-project///',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.supabaseUrl).toBe('my-project');
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('app environment', () => {
    it.each(['development', 'preview', 'staging', 'production'] as const)(
      'accepts "%s"',
      (appEnv) => {
        const env = loadEnv({ EXPO_PUBLIC_APP_ENV: appEnv });

        expect(env.appEnv).toBe(appEnv);
        expect(warnSpy).not.toHaveBeenCalled();
      },
    );

    it('falls back to a safe empty configuration and warns for an unknown value', () => {
      const env = loadEnv({
        EXPO_PUBLIC_APP_ENV: 'qa',
        EXPO_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      });

      expect(env.appEnv).toBe('development');
      expect(env.supabaseUrl).toBe('');
      expect(env.supabaseAnonKey).toBe('');
      expect(env.isSupabaseConfigured).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toBe('Invalid environment configuration');
      expect(warnSpy.mock.calls[0][1]).toHaveProperty('EXPO_PUBLIC_APP_ENV');
    });
  });
});
