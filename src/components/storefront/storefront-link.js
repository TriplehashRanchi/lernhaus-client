"use client";

import { Link2 } from "lucide-react";
import { toast } from "@/components/toast";

// The storefront address in a dashed box, with a button that copies it and a link that opens it.
// On a phone it is only the button.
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
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 md:rounded-lg md:border md:border-dashed md:border-blue-400 md:bg-blue-50 md:px-4 md:py-3">
      <Link2 className="hidden h-5 w-5 shrink-0 text-blue-600 md:block" aria-hidden />
      <a
        href={link}
        target="_blank"
        rel="noopener"
        className="hidden min-w-0 flex-1 break-all text-base md:block font-medium text-blue-600 hover:underline"
      >
        {link}
      </a>
      <button type="button" onClick={copy} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-50 text-sm font-semibold uppercase tracking-wide text-blue-600 md:block md:h-auto md:w-auto md:shrink-0 md:rounded-none md:bg-transparent md:hover:underline">
        <Link2 className="h-5 w-5 md:hidden" aria-hidden />
        Copy link
      </button>
    </div>
  );
}
