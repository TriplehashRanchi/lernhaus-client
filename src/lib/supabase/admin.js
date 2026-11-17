import { createClient } from "@supabase/supabase-js";

// Supabase client with the secret (service-role) key. It bypasses every access rule, so it is
// only ever used in server code (server actions and route handlers), never imported by a
// client component, and the key itself is never sent to the browser or logged.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
