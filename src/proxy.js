import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { CLICK_DAYS, REF_PARAM, VISITOR_COOKIE, cleanCode, refCookie } from "@/lib/affiliate-meta";

// Refreshes the Supabase session, guards private areas, and remembers whose affiliate link brought a visitor.
export async function proxy(request) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // A redirect must carry any refreshed session cookies set above.
  const redirectTo = (url) => {
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  const path = request.nextUrl.pathname;
  const isPrivate =
    path.startsWith("/dashboard") ||
    path.startsWith("/learn") ||
    path.startsWith("/onboarding");
  if (isPrivate && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path);
    return redirectTo(url);
  }

  // Already logged in: skip the login and signup pages. Only for page visits (GET):
  // the login form's server action is a POST to this same path and must pass through.
  if (
    user &&
    request.method === "GET" &&
    (path === "/login" || path === "/signup")
  ) {
    const next = request.nextUrl.searchParams.get("next");
    const safe =
      next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
        ? next
        : "/dashboard";
    return redirectTo(new URL(safe, request.url));
  }

  // An affiliate link (…/c/creator/offer?ref=CODE): the last one clicked counts, for 30 days. Whether the
  // code is real is checked later, at checkout.
  const creatorSlug = /^\/c\/([a-z0-9-]+)\//.exec(path)?.[1];
  const ref = creatorSlug ? cleanCode(request.nextUrl.searchParams.get(REF_PARAM)) : null;
  if (ref && request.method === "GET") {
    const options = { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" };
    response.cookies.set(refCookie(creatorSlug), ref, { ...options, maxAge: CLICK_DAYS * 24 * 60 * 60 });
    if (!request.cookies.get(VISITOR_COOKIE)) response.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), { ...options, maxAge: 365 * 24 * 60 * 60 });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
