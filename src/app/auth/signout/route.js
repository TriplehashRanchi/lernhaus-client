import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signOutScope } from "@/lib/demo/session";

// Behind a reverse proxy (nginx on a VPS) the app can see its own inner address (localhost:3000) as the request's
// address, so redirects name the page only ("/"), and the browser keeps the address the visitor used.
export async function POST() {
  const supabase = await createClient();
  // The shared demo accounts sign out of this browser only; everyone else signs out everywhere.
  const { data } = await supabase.auth.getUser();
  await supabase.auth.signOut({ scope: signOutScope(data?.user?.email ?? null) });
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
