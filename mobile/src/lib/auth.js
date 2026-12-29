import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { api, loadSession, setSignedOutHandler } from "@/lib/api";
import { resetLive } from "@/lib/live";

// Who is signed in. `status`: "loading" (checking the saved session), "in", "out", or "offline" (a saved session, but the
// server could not be reached: the app offers a retry instead of throwing the student out).
const Ctx = createContext(null);

// No Storefront on iPhone: Apple does not allow prices and "Buy now" for digital courses that are paid for on the website
// (guideline 3.1.1). Its page is replaced by components/StorefrontPage.ios.js, so none of it is in the iOS app.
const forPhone = (features) => (Platform.OS === "ios" ? { ...features, storefrontSlug: null } : features);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [features, setFeatures] = useState({ isAffiliate: false, storefrontSlug: null });

  const start = useCallback(async () => {
    setStatus("loading");
    if (!(await loadSession())) return setStatus("out");
    const result = await api.me();
    if (result.ok) {
      setUser(result.data.user);
      if (result.data.features) setFeatures(forPhone(result.data.features));
      setStatus("in");
    } else if (result.status === 0) setStatus("offline");
    else setStatus("out");
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => {
      setUser(null);
      setStatus("out");
    });
    start();
  }, [start]);

  const value = useMemo(
    () => ({
      status,
      user,
      features,
      retry: start,
      // After the profile was saved: the person as the server now has them.
      updateUser(nextUser) {
        setUser(nextUser);
      },
      signedIn(nextUser) {
        setUser(nextUser);
        setStatus("in");
        // Sign-in only returns who you are; ask which parts of the app (Storefront, Affiliate) you have.
        api.me().then((r) => r.ok && r.data.features && setFeatures(forPhone(r.data.features)));
      },
      async signOut() {
        await api.logout();
        resetLive();
        setUser(null);
        setFeatures({ isAffiliate: false, storefrontSlug: null });
        setStatus("out");
      },
    }),
    [status, user, features, start]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
