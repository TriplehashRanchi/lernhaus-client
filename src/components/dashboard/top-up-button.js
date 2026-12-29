"use client";

import { useState, useTransition } from "react";
import { Spinner } from "@/components/ui/spinner";
import { startTopUp } from "@/app/dashboard/(shell)/usage/actions";

// Gets (or reuses) the Razorpay payment link and opens it. After paying, the person comes back to the Usage
// page and the open link is gone.
export function TopUpButton({ label, url }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [link, setLink] = useState(url ?? "");

  const className = "inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60";
  if (link)
    return (
      <div>
        <a href={link} className={className}>
          {label}
        </a>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
    );
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className={className}
        onClick={() =>
          startTransition(async () => {
            setError("");
            try {
              const res = await startTopUp();
              if (res?.url) {
                setLink(res.url);
                window.location.href = res.url;
              } else setError(res?.error ?? "That did not work. Please try again.");
            } catch {
              setError("Network problem. Please try again.");
            }
          })
        }
      >
        {pending && <Spinner />}
        {label}
      </button>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
