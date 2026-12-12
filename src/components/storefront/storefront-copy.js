"use client";

import { toast } from "@/components/toast";

// The storefront address, cut to one line in a dashed box, with "Copy link" beside it. On a phone it is only the button.
export function StorefrontCopy({ link }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it.");
    }
  }
  return (
    <div className="flex items-center gap-3">
      <a href={link} target="_blank" rel="noopener" title={link} className="hidden min-w-0 flex-1 truncate rounded-lg md:block border border-dashed border-blue-400 bg-blue-50 px-4 py-3 text-[15px] font-medium text-blue-600 hover:underline">
        {link}
      </a>
      <button type="button" onClick={copy} className="h-11 w-full shrink-0 rounded-lg md:w-auto bg-blue-50 px-5 text-[15px] font-semibold text-blue-600 transition hover:bg-blue-100">
        Copy link
      </button>
    </div>
  );
}
