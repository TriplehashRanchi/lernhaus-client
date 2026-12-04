"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { toast } from "@/components/toast";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// "Create certificate": opens the editor, or, when there is no course left to make one for, says why in a toast and stays here.
//   blocked: null, or the sentence to show
export function CreateCertificateButton({ blocked }) {
  const look = cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base font-semibold");
  if (blocked) {
    return (
      <button type="button" onClick={() => toast.info(blocked)} className={look}>
        <Plus aria-hidden /> Create certificate
      </button>
    );
  }
  return (
    <Link href="/dashboard/certificates/new" className={look}>
      <Plus aria-hidden /> Create certificate
    </Link>
  );
}
