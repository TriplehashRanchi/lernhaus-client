"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";

// Shown when something unexpected breaks while a page is loading. The person can try again
// without losing their place; the error itself is recorded (see src/instrumentation.js).
export default function Error({ error, unstable_retry, reset }) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  const retry = unstable_retry ?? reset;
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">Something went wrong</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">We could not load this page</h1>
      <p className="mt-3 text-muted-foreground">This is on our side, not yours. Please try again in a moment.</p>
      {error?.digest && <p className="mt-2 text-xs text-muted-foreground">Reference: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => retry?.()} className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          Try again
        </button>
        <Link href="/" className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
