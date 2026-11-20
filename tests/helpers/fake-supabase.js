import { randomUUID } from "node:crypto";

// Behaves like Supabase's admin API for buyer accounts: one auth account per email; a second
// createUser for the same email fails, and generateLink returns the account that already exists.
export function fakeSupabaseAdmin() {
  const accounts = new Map();
  return {
    createAdminClient: () => ({
      auth: {
        admin: {
          createUser: async ({ email }) => {
            if (accounts.has(email)) return { data: null, error: new Error("already registered") };
            const id = randomUUID();
            accounts.set(email, id);
            return { data: { user: { id } }, error: null };
          },
          generateLink: async ({ email }) => ({ data: { user: accounts.has(email) ? { id: accounts.get(email) } : null } }),
        },
      },
    }),
  };
}
