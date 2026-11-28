import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const FALLBACK_SUPABASE_URL = 'https://jhfoebxozcmhkoogzqcv.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZm9lYnhvemNtaGtvb2d6cWN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTg5MTQsImV4cCI6MjExMTM5NDkxNH0.RtCRBCvA3taazwcgVDA0fevB34FeCTml6jyXS5SQ7I4';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

const supabaseUrl =
  envUrl && !envUrl.includes('your-project-id') ? envUrl : FALLBACK_SUPABASE_URL;

const supabaseAnonKey =
  envKey && !envKey.includes('your-supabase-anon-key')
    ? envKey
    : FALLBACK_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 5,
    },
  },
});
