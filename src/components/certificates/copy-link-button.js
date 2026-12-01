"use client";

import { Link2 } from "lucide-react";
import { toast } from "@/components/toast";

// Copies the public address of a certificate so it can be pasted on LinkedIn or sent to someone.
//   iconOnly: a small square button with just the icon (the text is kept for screen readers)
//   compact:  a smaller button with the text
export function CopyLinkButton({ path, compact = false, iconOnly = false }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Copy the address from the certificate page instead.");
    }
  }
  const size = iconOnly
    ? "h-10 w-10 justify-center"
    : compact
      ? "h-10 gap-2 px-4 text-sm"
      : "h-11 gap-2 px-5 text-base";
  return (
    <button
      type="button"
      onClick={copy}
      title="Copy link"
      className={`inline-flex shrink-0 items-center rounded-xl border border-border bg-background font-semibold hover:bg-muted ${size}`}
    >
      <Link2 className={iconOnly || compact ? "h-4 w-4" : "h-5 w-5"} aria-hidden />
      <span className={iconOnly ? "sr-only" : undefined}>Copy link</span>
    </button>
  );
}
