import { createClient } from '@supabase/supabase-js';

// These two values are written automatically when the user connects Supabase
// in Settings → Database. The anon key is designed to be public.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder-anon-key'
);
