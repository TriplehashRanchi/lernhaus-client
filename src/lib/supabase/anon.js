import { createClient } from "@supabase/supabase-js";

// A Supabase client with the public key and no saved session: for checking a sign-in code or renewing a session on
// behalf of the phone app, which keeps its own tokens (the website keeps them in cookies instead).
export function createAnonClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
