"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cancelBooking } from "@/app/dashboard/bookings/actions";
import { RescheduleDialog } from "@/components/bookings/reschedule-dialog";
import { cn } from "@/lib/utils";

const STATUS = {
  confirmed: "bg-green-100 text-green-800",
  rescheduled: "bg-amber-100 text-amber-800",
  cancelled: "bg-red-100 text-red-700",
};

function Answer({ value }) {
  if (value.startsWith("data:")) return "File attached (open it in HashCal)";
  if (/^https?:\/\//.test(value)) {
    return (
      <a href={value} target="_blank" rel="noreferrer" className="break-all text-brand-700 underline">
        {value}
      </a>
    );
  }
  return value;
}

export function BookingsList({ bookings, upcoming }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(null);
  const [moving, setMoving] = useState(null);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  function cancel(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await cancelBooking({ id: cancelling.id, reason }).catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Network problem. Please try again.");
      toast.success("Booking cancelled");
      setCancelling(null);
      router.refresh();
    });
  }

  if (!bookings.length) {
    return <p className="px-6 py-14 text-center text-sm text-muted-foreground">{upcoming ? "No upcoming bookings." : "No past bookings."}</p>;
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {bookings.map((b) => (
          <li key={b.id} className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
            <div className="min-w-0 space-y-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                <span className="break-words">{b.name}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", STATUS[b.status] ?? "bg-slate-100 text-slate-600")}>{b.status}</span>
              </p>
              <p className="break-all text-sm text-muted-foreground">{b.email}</p>
              <p className="text-sm">
                {b.when} · {b.pageTitle}
                {b.host && ` · with ${b.host}`}
              </p>
              {b.answers.length > 0 && (
                <dl className="pt-1 text-sm">
                  {b.answers.map((a, i) => (
                    <div key={i} className="flex flex-wrap gap-x-1.5">
                      <dt className="text-muted-foreground">{a.label}:</dt>
                      <dd className="min-w-0 break-words">
                        <Answer value={a.value} />
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {b.meetingUrl && b.status !== "cancelled" && (
                <Button render={<a href={b.meetingUrl} target="_blank" rel="noreferrer" />} nativeButton={false} variant="outline">
                  Meeting link
                </Button>
              )}
              {upcoming && b.canChange && (
                <>
                  <Button type="button" variant="outline" onClick={() => setMoving(b)}>
                    Reschedule
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => {
                      setReason("");
                      setCancelling(b);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={Boolean(cancelling)} onOpenChange={(open) => !open && setCancelling(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
          </DialogHeader>
          <form onSubmit={cancel} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {cancelling?.name}, {cancelling?.when}. They are told by email.
            </p>
            <label className="block text-sm font-medium">
              Reason (optional)
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:ring-3 focus:ring-ring/50" />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setCancelling(null)}>
                Keep it
              </Button>
              <Button type="submit" disabled={pending} className="bg-[#e9233f] text-white hover:bg-[#d01b35]">
                {pending ? "Cancelling…" : "Cancel booking"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {moving && <RescheduleDialog booking={moving} onClose={() => setMoving(null)} />}
    </>
  );
}
