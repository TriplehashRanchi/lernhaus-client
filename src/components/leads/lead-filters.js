"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

// The filter boxes of the leads page. Pressing Filter changes the address (so a refresh or a shared link keeps the
// filters) without loading the whole page again: only the table changes.
export function LeadFilterForm({ children, className }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <form
      role="search"
      aria-busy={pending}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(e.currentTarget)) if (typeof value === "string" && value.trim()) params.set(key, value.trim());
        startTransition(() => router.push(`/dashboard/leads${params.size ? `?${params}` : ""}`));
      }}
    >
      {children}
    </form>
  );
}
