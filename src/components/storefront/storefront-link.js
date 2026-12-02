"use client";

import { Link2 } from "lucide-react";
import { toast } from "@/components/toast";

// The storefront address in a dashed box, with a button that copies it and a link that opens it.
export function StorefrontLink({ link }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it.");
    }
  }
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-dashed border-blue-400 bg-blue-50 px-4 py-3">
      <Link2 className="h-5 w-5 shrink-0 text-blue-600" aria-hidden />
      <a
        href={link}
        target="_blank"
        rel="noopener"
        className="min-w-0 flex-1 break-all text-base font-medium text-blue-600 hover:underline"
      >
        {link}
      </a>
      <button type="button" onClick={copy} className="shrink-0 text-sm font-semibold uppercase tracking-wide text-blue-600 hover:underline">
        Copy link
      </button>
    </div>
  );
}
