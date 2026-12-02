import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

// Gives the tests their own empty Postgres with every migration applied.
//   - Locally: a temporary Postgres is started on a free port and deleted afterwards.
//   - In CI: TEST_DATABASE_URL points at the CI's Postgres service instead.
// A Supabase address is refused, so the tests can never touch real data.

let server;
let dataDir;

export async function setup({ provide }) {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "creator-platform-test-db-"));
    const port = 54_300 + Math.floor(Math.random() * 600);
    server = new EmbeddedPostgres({
      databaseDir: dataDir,
      user: "postgres",
      password: "postgres",
      port,
      persistent: false,
      // Like the real database: UTF-8, so emoji and any language can be stored (the Windows default cannot).
      initdbFlags: ["--encoding=UTF8", "--locale=C"],
    });
    await server.initialise();
    await server.start();
    await server.createDatabase("creator_platform_test");
    url = `postgresql://postgres:postgres@localhost:${port}/creator_platform_test`;
  }
  if (/supabase\.(co|com)/i.test(url)) throw new Error("Refusing to run tests against a Supabase database.");

  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    stdio: "pipe",
  });
  provide("databaseUrl", url);
}

export async function teardown() {
  await server?.stop();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
}
