"use client";

import { useEffect, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

// The platform's own "are you sure?" window, used instead of the browser's confirm box:
//
//   if (await askConfirm({ title: "Delete chapter", message: "Are you sure …?" })) { … }
//
// <ConfirmHost /> sits once in the root layout and draws the window.

let present = null; // set while the host is on the page
let asking = false;

// For a panel underneath, which must stay put while the question is open.
export const confirmIsOpen = () => asking;

// Resolves true only when the person presses the red button, which is named by `action`.
export function askConfirm(request) {
  return new Promise((resolve) => (present ? present({ ...request, resolve }) : resolve(false)));
}

export function ConfirmHost() {
  const [request, setRequest] = useState(null); // kept while closing, so the text does not vanish first
  const [open, setOpen] = useState(false);
  const waiting = useRef(null);
  const cancelButton = useRef(null);

  useEffect(() => {
    present = (next) => {
      waiting.current?.(false); // only one question at a time
      waiting.current = next.resolve;
      setRequest(next);
      setOpen(true);
      asking = true;
    };
    return () => {
      present = null;
      waiting.current?.(false);
    };
  }, []);

  function answer(yes) {
    waiting.current?.(yes);
    waiting.current = null;
    setOpen(false);
    // Only after this click or key press has been handled everywhere.
    setTimeout(() => (asking = false), 0);
  }

  const { title, message, action = "Delete", danger = true } = request ?? {};

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && answer(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-[80] bg-black/45 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        {/* Cancel has the focus first, so pressing Enter by mistake changes nothing. */}
        <AlertDialog.Popup
          initialFocus={cancelButton}
          className="fixed left-1/2 top-1/2 z-[80] max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-popover p-6 text-popover-foreground outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          style={{ boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)" }}
        >
          <div className="flex items-start justify-between gap-4">
            <AlertDialog.Title className="min-w-0 break-words pt-0.5 text-xl font-semibold leading-7">{title}</AlertDialog.Title>
            <button type="button" onClick={() => answer(false)} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-900 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <AlertDialog.Description className="mt-5 break-words text-base text-muted-foreground">{message}</AlertDialog.Description>
          <div className="mt-10 grid grid-cols-2 gap-3">
            <Button ref={cancelButton} type="button" variant="outline" size="lg" className="h-12 w-full border-slate-300 text-[15px] font-semibold" onClick={() => answer(false)}>
              Cancel
            </Button>
            <Button type="button" size="lg" className={`h-12 w-full text-[15px] font-semibold text-white ${danger ? "bg-[#e9233f] hover:bg-[#d01b35]" : ""}`} onClick={() => answer(true)}>
              {action}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
