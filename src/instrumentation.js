import * as Sentry from "@sentry/nextjs";

// Error monitoring. It does nothing until SENTRY_DSN is set (see docs/OPERATIONS.md), so local
// development and tests send nothing anywhere. No personal details are attached to reports.
export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}

// Next.js calls this for every error thrown while rendering or running a server action.
export const onRequestError = Sentry.captureRequestError;
