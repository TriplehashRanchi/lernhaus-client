import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";

// Without row level security, Supabase's web API would let anyone with the publishable key read and
// change a table. See prisma/migrations/20261203090000_lock_public_api.

afterAll(() => db.$disconnect());

describe("the database lock", () => {
  it("has row level security on every table", async () => {
    const open = await db.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity ORDER BY 1`;
    // A new table listed here needs: ALTER TABLE "Name" ENABLE ROW LEVEL SECURITY; in its migration.
    expect(open.map((t) => t.tablename)).toEqual([]);
  });

  it("has no rule that opens a table again", async () => {
    const rules = await db.$queryRaw`SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'`;
    expect(rules).toEqual([]);
  });
});
