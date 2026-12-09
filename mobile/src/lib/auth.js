import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, loadSession, setSignedOutHandler } from "@/lib/api";

// Who is signed in. `status`: "loading" (checking the saved session), "in", "out", or "offline" (a saved session, but the
// server could not be reached: the app offers a retry instead of throwing the student out).
const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);

  const start = useCallback(async () => {
    setStatus("loading");
    if (!(await loadSession())) return setStatus("out");
    const result = await api.me();
    if (result.ok) {
      setUser(result.data.user);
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
      retry: start,
      signedIn(nextUser) {
        setUser(nextUser);
        setStatus("in");
      },
      async signOut() {
        await api.logout();
        setUser(null);
        setStatus("out");
      },
    }),
    [status, user, start]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
