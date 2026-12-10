"use client";

import { useState } from "react";
import { blockPerson, reportItem } from "@/app/moderation/actions";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DETAILS_MAX, REPORT_REASONS } from "@/lib/moderation-text";
import { cn } from "@/lib/utils";

const WHAT = { POST: "post", COMMENT: "comment", MESSAGE: "message" };

// Reporting a post, comment or chat message to the school's creator: pick a reason, add a note if you like.
//   target: { kind: "POST" | "COMMENT" | "MESSAGE", targetId } while open, null when closed
export function ReportDialog({ target, onClose }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const what = WHAT[target?.kind] ?? "item";

  // Starts empty again next time.
  function close() {
    setReason("");
    setDetails("");
    onClose();
  }

  async function send() {
    if (!reason || busy) return;
    setBusy(true);
    const res = await reportItem({ kind: target.kind, targetId: target.targetId, reason, details }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return toast.error(res?.error ?? "Could not send the report. Please try again.");
    toast.success("Thanks for letting us know. The creator will review it.");
    close();
  }

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report this {what}</DialogTitle>
          <DialogDescription>Only the school&apos;s creator sees who reported it.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Reason" className="space-y-1.5">
          {REPORT_REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={reason === r.id}
              onClick={() => setReason(r.id)}
              className={cn("flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-[15px] transition", reason === r.id ? "border-primary bg-brand-50 font-medium" : "border-border hover:bg-muted")}
            >
              <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2", reason === r.id ? "border-primary" : "border-slate-300")}>{reason === r.id && <span className="h-2 w-2 rounded-full bg-primary" />}</span>
              {r.label}
            </button>
          ))}
        </div>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={DETAILS_MAX}
          rows={3}
          placeholder="Anything else the creator should know? (optional)"
          aria-label="More details"
          className="w-full resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-[15px] outline-none focus:border-primary"
        />
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={send} disabled={!reason || busy}>
            {busy ? "Sending…" : "Report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Asks, then blocks a person: their comments and chat messages are hidden from you. Calls onDone() after it worked.
export async function confirmBlock({ id, name }, onDone) {
  const ok = await askConfirm({
    title: `Block ${name || "this person"}`,
    message: `You won't see ${name || "their"}${name ? "'s" : ""} comments or messages any more. They are not told.`,
    action: "Block",
  });
  if (!ok) return;
  const res = await blockPerson(id).catch(() => null);
  if (!res?.ok) return toast.error(res?.error ?? "Could not block. Please try again.");
  toast.success(`${name || "They"} ${name ? "is" : "are"} blocked`);
  onDone?.();
}
