"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { DeleteAccountDialog } from "@/components/account/delete-account-dialog";

// "Delete my account", under the Logout button on My account: goes to the Delete account page.
export function DeleteAccountLink() {
  return (
    <Link
      href="/learn/account/delete"
      className="flex h-12 w-full max-w-md cursor-pointer items-center justify-center gap-2 rounded-xl text-base font-medium text-red-600 transition hover:text-red-700"
    >
      <Trash2 className="h-5 w-5" aria-hidden /> Delete my account
    </Link>
  );
}

// "Continue to account deletion" on the Delete account page: opens the last confirmation.
export function ContinueDeletion() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-12 cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 sm:px-6 text-base font-semibold text-white transition hover:bg-red-700"
      >
        Continue to account deletion
      </button>
      <DeleteAccountDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
