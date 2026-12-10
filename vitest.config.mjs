import path from "node:path";
import { defineConfig } from "vitest/config";

const src = path.resolve(import.meta.dirname, "src").replaceAll("\\", "/");

// Tests run against a throwaway Postgres (see tests/setup/database.mjs), never the real database.
export default defineConfig({
  // Only "@/..." means our source folder; packages such as "@vitest/..." must not be caught.
  resolve: {
    alias: [
      // Tests run as AcademyPilot (the marketplace); a test that needs an academy mocks @/lib/site.
      { find: /^@customer-brand$/, replacement: path.resolve(import.meta.dirname, "customers/academypilot/brand.js").replaceAll("\\", "/") },
      { find: /^@\//, replacement: `${src}/` },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globalSetup: ["tests/setup/database.mjs"],
    setupFiles: ["tests/setup/env.mjs"],
    // The database tests share one database, so test files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});
