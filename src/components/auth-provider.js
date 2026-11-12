"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Client-side view of the signed-in user. It is for display and reacting to session
// changes only. Authorization is always checked on the server (see src/lib/auth.js).
const AuthContext = createContext(null);

export function AuthProvider({ initialUser, children }) {
  const router = useRouter();
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Logged out here or in another tab: leave protected pages.
      if (event === "SIGNED_OUT") {
        setSignedOut(true);
        router.replace("/login");
      }
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  // The user always comes from the server, so it stays fresh after router.refresh().
  const user = signedOut ? null : initialUser;
  const value = useMemo(() => ({ user, isAuthenticated: Boolean(user) }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
