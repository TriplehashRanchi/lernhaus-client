import { isDemoEmail } from "@/lib/demo/constants";

// How far a sign-out reaches. Everyone shares the demo accounts, so one visitor leaving must not end the
// session of another who is still in the demo: demo accounts sign out of this browser only ("local").
// Real users keep the sign-out they always had: every device ("global").
export function signOutScope(email) {
  return isDemoEmail(email) ? "local" : "global";
}
