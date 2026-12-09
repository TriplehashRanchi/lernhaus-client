import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signOutScope } from "@/lib/demo/session";
import { isDemoEmail } from "@/lib/demo/constants";

// Behind a reverse proxy (nginx on a VPS) the app can see its own inner address (localhost:3000) as the request's
// address, so redirects name the page only ("/login"), and the browser keeps the address the visitor used.
// Everyone lands on the login page, to sign in again or switch accounts; a demo visitor goes back to the demo page.
export async function POST() {
  const supabase = await createClient();
  // The shared demo accounts sign out of this browser only; everyone else signs out everywhere.
  const { data } = await supabase.auth.getUser();
  const email = data?.user?.email ?? null;
  await supabase.auth.signOut({ scope: signOutScope(email) });
  return new NextResponse(null, { status: 303, headers: { Location: isDemoEmail(email) ? "/demo" : "/login" } });
}
