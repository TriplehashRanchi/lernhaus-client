"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Archive, Forward, MoreHorizontal, RotateCcw, SquarePen, Trash2 } from "lucide-react";
import { deleteOffer, setOfferStatus } from "@/app/dashboard/offers/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { askConfirm } from "@/components/confirm";

// Square grey buttons, as in the reference list.
const square =
  "flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-expanded:bg-slate-300";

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
      <Link href={`/dashboard/offers/${id}`} aria-label={`Edit ${title}`} title="Edit" className={square}>
        <SquarePen className="h-5 w-5" aria-hidden />
      </Link>
      <button type="button" aria-label={`Copy link for ${title}`} title="Copy link" onClick={copyLink} className={square}>
        <Forward className="h-5 w-5 fill-current" aria-hidden />
      </button>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger aria-label={`More actions for ${title}`} disabled={pending} className={square}>
          <MoreHorizontal className="h-5 w-5" aria-hidden />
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
              onClick={async () => {
                if (await askConfirm({ title: "Delete offer", message: `Are you sure you want to delete the offer "${title}"?` })) {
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
