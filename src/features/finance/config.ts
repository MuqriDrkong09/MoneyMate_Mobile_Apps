import { env } from '@/config/env';

/**
 * Use Supabase whenever the public project URL and anon/publishable key are set.
 * Never enable a service-role client in the mobile app.
 */
export const USE_LIVE_FINANCE_DATA = env.isSupabaseConfigured;

export const FINANCE_MOCK_LATENCY_MS = 280;
