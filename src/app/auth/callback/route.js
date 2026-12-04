import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext, syncUser } from "@/lib/auth";

// Behind a reverse proxy (nginx on a VPS) the app can see its own inner address (localhost:3000) as the request's
// address, so redirects name the page only ("/"), and the browser keeps the address the visitor used.
const redirectTo = (path) => new NextResponse(null, { status: 307, headers: { Location: path } });

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await syncUser(user);
        return redirectTo(next);
      }
    }
  }
  return redirectTo("/login?error=auth");
}
