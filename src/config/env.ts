import { z } from 'zod';

function normalizeSupabaseUrl(raw: string): string {
  const value = raw.trim();
  if (!value) {
    return '';
  }

  try {
    const url = new URL(value);
    // Project URL must be origin only (no /rest/v1 path).
    return url.origin;
  } catch {
    return value.replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
  }
}

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.string().optional().default(''),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(''),
  EXPO_PUBLIC_APP_ENV: z
    .enum(['development', 'preview', 'staging', 'production'])
    .optional()
    .default('development'),
});

const parsed = envSchema.safeParse({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
});

if (!parsed.success) {
  console.warn('Invalid environment configuration', parsed.error.flatten().fieldErrors);
}

const data = parsed.success
  ? parsed.data
  : {
      EXPO_PUBLIC_SUPABASE_URL: '',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: '',
      EXPO_PUBLIC_APP_ENV: 'development' as const,
    };

const supabaseUrl = normalizeSupabaseUrl(data.EXPO_PUBLIC_SUPABASE_URL);

if (
  data.EXPO_PUBLIC_SUPABASE_URL.trim().length > 0 &&
  /\/rest\/v1/i.test(data.EXPO_PUBLIC_SUPABASE_URL)
) {
  console.warn(
    'EXPO_PUBLIC_SUPABASE_URL included /rest/v1. Using project origin only:',
    supabaseUrl,
  );
}

export const env = {
  supabaseUrl,
  supabaseAnonKey: data.EXPO_PUBLIC_SUPABASE_ANON_KEY.trim(),
  appEnv: data.EXPO_PUBLIC_APP_ENV,
  isSupabaseConfigured:
    supabaseUrl.length > 0 && data.EXPO_PUBLIC_SUPABASE_ANON_KEY.trim().length > 0,
} as const;
