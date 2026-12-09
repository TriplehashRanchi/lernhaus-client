// Set in mobile/.env.local while developing (see mobile/README.md). EXPO_PUBLIC_ values are written into the app when it
// is bundled, so never put a secret in them. Only dot notation (process.env.NAME) is replaced.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
