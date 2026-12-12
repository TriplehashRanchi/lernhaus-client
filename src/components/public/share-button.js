"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/toast";

// Shares the page with the phone's share sheet when there is one, and copies the link otherwise. `path` is the public
// address to share (the storefront's /c/<slug>) when the page being viewed is not itself public.
export function ShareButton({ title, path }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = path ? window.location.origin + path : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      if (e?.name === "AbortError") return; // the person closed the share sheet
      toast.error("Could not copy. Copy the address from the browser instead.");
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold transition hover:bg-muted"
    >
      {copied ? <Check className="h-4 w-4" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
      {copied ? "Copied" : "Share"}
    </button>
  );
}
