"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

// A search or filter form that works like a plain <form action="/path"> (the boxes end up in the address, so refresh and
// shared links keep them) but loads only what changed instead of the whole page. Give it the same props as a <form>.
// resetAfter empties the boxes once it is sent (a search box in a menu that stays on the screen).
export function SoftForm({ action, resetAfter = false, children, ...props }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <form
      {...props}
      action={action}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(form)) if (typeof value === "string" && value.trim()) params.set(key, value.trim());
        startTransition(() => router.push(`${action}${params.size ? `?${params}` : ""}`));
        if (resetAfter) form.reset();
      }}
    >
      {children}
    </form>
  );
}
