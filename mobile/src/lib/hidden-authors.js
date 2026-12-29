import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/lib/auth";

// The school's people (its creator and team) this student blocked: their posts, comments and chat messages are left out
// until they are unblocked. Kept on this phone, per account, because the server only lets students block other students
// (that goes through api.block).
const NONE = [];
let owner = null; // the email the list below belongs to
let names = NONE;
const listeners = new Set();
const keyOf = (email) => `hidden-authors:${email}`;

function show(next) {
  names = next;
  listeners.forEach((l) => l());
}

async function load(email) {
  if (owner === email) return;
  owner = email;
  show(NONE);
  const saved = await AsyncStorage.getItem(keyOf(email)).catch(() => null);
  if (owner !== email || !saved) return;
  try {
    const list = JSON.parse(saved);
    if (Array.isArray(list)) show([...new Set([...list, ...names])]);
  } catch {
    // An unreadable list counts as empty.
  }
}

function save(next) {
  show(next);
  if (owner) AsyncStorage.setItem(keyOf(owner), JSON.stringify(next)).catch(() => {});
}

export const hideAuthor = (name) => save([...new Set([...names, name])]);
export const unhideAuthor = (name) => save(names.filter((n) => n !== name));

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// The hidden names, kept current on every screen that uses this.
export function useHiddenAuthors() {
  const { user } = useAuth();
  const email = user?.email;
  useEffect(() => {
    if (email) load(email);
  }, [email]);
  return useSyncExternalStore(subscribe, () => names, () => names);
}

// What useModeration().block needs to block one of the school's people. Hiding waits until the sheet has closed, as the
// thing it was opened from goes away with it. `after` runs once they are hidden.
export const schoolBlock = ({ name, avatarUrl }, after) => [
  { name, avatarUrl, hides: "posts, comments or messages", run: async () => ({ ok: true }) },
  () =>
    setTimeout(() => {
      hideAuthor(name);
      after?.();
    }, 350),
];
