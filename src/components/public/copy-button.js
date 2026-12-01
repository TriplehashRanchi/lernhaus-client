"use client";

import { Copy } from "lucide-react";
import { toast } from "@/components/toast";

export function CopyButton({ value, label = "Copy" }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it.");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-600 hover:bg-brand-50"
    >
      <Copy className="h-4 w-4" aria-hidden />
    </button>
  );
}
