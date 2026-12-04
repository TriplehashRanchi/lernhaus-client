import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Behind a reverse proxy (nginx on a VPS) the app can see its own inner address (localhost:3000) as the request's
// address, so redirects name the page only ("/"), and the browser keeps the address the visitor used.
export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
