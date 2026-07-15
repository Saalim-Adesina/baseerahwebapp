import { createClient } from "@supabase/supabase-js";

// Server-side Supabase client using the secret key. Never import this into
// client components — the secret key (sb_secret_...) bypasses RLS.
//
// Uses the newer Supabase API keys: SUPABASE_SECRET_KEY (server, replaces the
// legacy service_role key). Legacy SUPABASE_SERVICE_ROLE_KEY is still honored
// as a fallback for older projects.
let cachedClient = null;

function serverKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
}

export function getSupabaseAdmin() {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL;
  const key = serverKey();
  if (!url || !key) {
    return null;
  }

  cachedClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && serverKey());
}
