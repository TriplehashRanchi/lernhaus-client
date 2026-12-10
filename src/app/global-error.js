"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { site } from "@/lib/site";

// The last safety net: used only when the page frame itself breaks, so it brings its own html and
// body and uses plain styles that do not depend on anything else loading.
export default function GlobalError({ error, unstable_retry, reset }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const retry = unstable_retry ?? reset;
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#0f172a", background: "#fff" }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "120px 16px", textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#656565", margin: "0 0 28px" }}>Please try again in a moment.</p>
          {error?.digest && <p style={{ color: "#94a3b8", fontSize: 12 }}>Reference: {error.digest}</p>}
          <button
            type="button"
            onClick={() => retry?.()}
            style={{ background: site.colors[600], color: "#fff", border: 0, borderRadius: 6, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
