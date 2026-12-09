import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local side builds and previews (see next.config.mjs NEXT_DIST_DIR).
    ".next-build/**",
    ".next-preview/**",
    // The student mobile app is its own Expo project (mobile/).
    "mobile/**",
  ]),
]);

export default eslintConfig;
