"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, Copy, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { deleteOffer, setOfferStatus } from "@/app/dashboard/offers/actions";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function OfferRowActions({ id, title, status, path, canDelete }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy. Select the link from the editor instead.");
    }
  }

  function run(fn, success) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) {
          toast.error(res?.error ?? "Something went wrong.");
          return;
        }
        toast.success(success);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="flex items-center justify-end gap-2">
      <Link
        href={`/dashboard/offers/${id}`}
        aria-label={`Edit ${title}`}
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-9 w-9")}
      >
        <Pencil aria-hidden />
      </Link>
      <button
        type="button"
        aria-label={`Copy link for ${title}`}
        onClick={copyLink}
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-9 w-9")}
      >
        <Copy aria-hidden />
      </button>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          aria-label={`More actions for ${title}`}
          disabled={pending}
          className={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-9 w-9")}
        >
          <MoreHorizontal aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {status === "ARCHIVED" ? (
            <DropdownMenuItem onClick={() => run(() => setOfferStatus(id, "DRAFT"), "Offer restored to drafts")}>
              <RotateCcw aria-hidden /> Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => run(() => setOfferStatus(id, "ARCHIVED"), "Offer archived")}>
              <Archive aria-hidden /> Archive
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                if (window.confirm(`Delete "${title}"? This cannot be undone.`)) {
                  run(() => deleteOffer(id), "Offer deleted");
                }
              }}
            >
              <Trash2 aria-hidden /> Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
