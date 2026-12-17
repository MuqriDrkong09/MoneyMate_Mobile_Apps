type ClientModule = typeof import('@/services/supabase/client');

const NOT_CONFIGURED_MESSAGE =
  'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env';

const mockEnv = {
  supabaseUrl: 'https://project.supabase.co',
  supabaseAnonKey: 'anon-key',
  isSupabaseConfigured: true,
};
const mockAuthStorage = { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() };
const mockCreateClient = jest.fn();

jest.mock('@/config/env', () => ({ env: mockEnv }));
jest.mock('@/services/storage/secureStorage', () => ({ authStorage: mockAuthStorage }));
jest.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

interface FakeClient {
  from: jest.Mock;
  auth: { signOut: jest.Mock };
  realtimeUrl: string;
}

function makeFakeClient(): FakeClient {
  return {
    from: jest.fn(function (this: unknown) {
      return this;
    }),
    auth: { signOut: jest.fn() },
    realtimeUrl: 'wss://project.supabase.co/realtime',
  };
}

/** client.ts keeps a module-level singleton, so load a fresh copy for each case. */
function loadClient(): ClientModule {
  let loaded: ClientModule | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('@/services/supabase/client') as ClientModule;
  });
  if (!loaded) {
    throw new Error('client module did not load');
  }
  return loaded;
}

describe('supabase client', () => {
  let fake: FakeClient;

  beforeEach(() => {
    mockEnv.supabaseUrl = 'https://project.supabase.co';
    mockEnv.supabaseAnonKey = 'anon-key';
    mockEnv.isSupabaseConfigured = true;
    fake = makeFakeClient();
    mockCreateClient.mockReset();
    mockCreateClient.mockReturnValue(fake);
  });

  describe('getSupabaseClient', () => {
    it('creates the client with the env url, key and secure auth options', () => {
      const { getSupabaseClient } = loadClient();

      expect(getSupabaseClient()).toBe(fake);

      expect(mockCreateClient).toHaveBeenCalledTimes(1);
      expect(mockCreateClient).toHaveBeenCalledWith('https://project.supabase.co', 'anon-key', {
        auth: {
          storage: mockAuthStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      });
    });

    it('creates the client only once and reuses it', () => {
      const { getSupabaseClient } = loadClient();

      const first = getSupabaseClient();
      const second = getSupabaseClient();

      expect(second).toBe(first);
      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });

    it('throws a helpful error when Supabase is not configured', () => {
      mockEnv.isSupabaseConfigured = false;
      const { getSupabaseClient } = loadClient();

      expect(() => getSupabaseClient()).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(mockCreateClient).not.toHaveBeenCalled();
    });

    it('keeps throwing on every call while it is not configured', () => {
      mockEnv.isSupabaseConfigured = false;
      const { getSupabaseClient } = loadClient();

      expect(() => getSupabaseClient()).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(() => getSupabaseClient()).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(mockCreateClient).not.toHaveBeenCalled();
    });

    it('creates the client once configuration becomes available', () => {
      mockEnv.isSupabaseConfigured = false;
      const { getSupabaseClient } = loadClient();
      expect(() => getSupabaseClient()).toThrow(NOT_CONFIGURED_MESSAGE);

      mockEnv.isSupabaseConfigured = true;

      expect(getSupabaseClient()).toBe(fake);
      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });

    it('checks configuration on every call, even after the client exists', () => {
      // env is constant at runtime, so this only documents the order of the checks.
      const { getSupabaseClient } = loadClient();
      getSupabaseClient();

      mockEnv.isSupabaseConfigured = false;

      expect(() => getSupabaseClient()).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });
  });

  describe('supabase proxy', () => {
    it('does not create a client or throw until it is used', () => {
      mockEnv.isSupabaseConfigured = false;

      expect(() => loadClient()).not.toThrow();
      expect(mockCreateClient).not.toHaveBeenCalled();
    });

    it('creates the client lazily on first property access', () => {
      const { supabase } = loadClient();
      expect(mockCreateClient).not.toHaveBeenCalled();

      void supabase.auth;

      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });

    it('returns non-function properties unchanged', () => {
      const { supabase } = loadClient();

      expect(supabase.auth).toBe(fake.auth);
      expect((supabase as unknown as FakeClient).realtimeUrl).toBe(fake.realtimeUrl);
    });

    it('binds methods to the real client so they keep their context', () => {
      const { supabase } = loadClient();

      const result = supabase.from('budgets');

      expect(fake.from).toHaveBeenCalledWith('budgets');
      expect(result).toBe(fake);
    });

    it('keeps methods working when they are detached from the proxy', () => {
      const { supabase } = loadClient();
      const { from } = supabase;

      expect(from('categories')).toBe(fake);
    });

    it('calls nested client objects on the real client', () => {
      const { supabase } = loadClient();

      supabase.auth.signOut();

      expect(fake.auth.signOut).toHaveBeenCalledTimes(1);
    });

    it('shares one client with getSupabaseClient', () => {
      const { getSupabaseClient, supabase } = loadClient();

      void supabase.auth;
      const direct = getSupabaseClient();

      expect(direct).toBe(fake);
      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });

    it('creates the client only once across many accesses', () => {
      const { supabase } = loadClient();

      supabase.from('a');
      supabase.from('b');
      void supabase.auth;

      expect(mockCreateClient).toHaveBeenCalledTimes(1);
    });

    it('throws the not-configured error when used without configuration', () => {
      mockEnv.isSupabaseConfigured = false;
      const { supabase } = loadClient();

      expect(() => supabase.from('budgets')).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(() => supabase.auth).toThrow(NOT_CONFIGURED_MESSAGE);
      expect(mockCreateClient).not.toHaveBeenCalled();
    });

    it('returns undefined for properties the client does not have', () => {
      const { supabase } = loadClient();

      expect((supabase as unknown as Record<string, unknown>).doesNotExist).toBeUndefined();
    });
  });
});
