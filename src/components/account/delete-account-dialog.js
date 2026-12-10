"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteMyAccount } from "@/app/account/actions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

const WORD = "DELETE"; // what the server expects as the confirmation; the button itself is the confirmation here

// The last step on the Delete account page: "Delete your account for good?". After it worked, the login page.
export function DeleteAccountDialog({ open, onClose }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (busy) return;
    setError("");
    onClose();
  }

  async function remove() {
    setBusy(true);
    setError("");
    const res = await deleteMyAccount(WORD).catch(() => null);
    if (res?.ok) {
      router.replace("/login");
      router.refresh();
      return;
    }
    setBusy(false);
    setError(res?.error ?? "Something went wrong. Please try again.");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent showCloseButton={false} className="gap-0 rounded-2xl p-7 shadow-2xl ring-0 sm:max-w-[400px]">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Trash2 className="h-6 w-6" aria-hidden />
          </span>
          <DialogTitle className="mt-4 text-xl font-semibold">Delete your account for good?</DialogTitle>
          <DialogDescription className="mt-2 text-[15px] leading-relaxed">
            Your account, your course access and everything in it will be deleted straight away. This can&apos;t be undone.
          </DialogDescription>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-center text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-red-600 text-base font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && <Spinner size={16} label="Deleting" className="text-current" />}
            {busy ? "Deleting…" : "Yes, delete my account"}
          </button>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="h-12 w-full cursor-pointer rounded-full bg-slate-100 text-base font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
