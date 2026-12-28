"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getSlots, rescheduleBooking } from "@/app/dashboard/bookings/actions";

// Only the free times HashCal offers: it does not check a time again when a booking is moved.
export function RescheduleDialog({ booking, onClose }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState(null); // null = nothing to show yet
  const [start, setStart] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();
  const latest = useRef("");

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: booking.timezone }).format(new Date());
  const time = (iso) => new Intl.DateTimeFormat("en-IN", { timeZone: booking.timezone, hour: "numeric", minute: "2-digit" }).format(new Date(iso));

  async function pick(day) {
    latest.current = day;
    setDate(day);
    setSlots(null);
    setStart("");
    setError("");
    if (!day) return;
    setLoading(true);
    const res = await getSlots({ pageId: booking.pageId, date: day, timezone: booking.timezone }).catch(() => null);
    if (latest.current !== day) return; // a later day was chosen while this one loaded
    setLoading(false);
    if (!res?.ok) return setError(res?.error ?? "Network problem. Please try again.");
    setSlots(res.slots);
  }

  function save() {
    startTransition(async () => {
      const res = await rescheduleBooking({ id: booking.id, start }).catch(() => null);
      if (!res?.ok) return setError(res?.error ?? "Network problem. Please try again.");
      toast.success("Booking rescheduled");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reschedule {booking.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Now: {booking.when}. Times below are in {booking.timezone}.
          </p>
          <label className="block text-sm font-medium">
            New date
            <input type="date" min={today} value={date} onChange={(e) => pick(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" />
          </label>
          {loading && <p className="text-sm text-muted-foreground">Looking for free times…</p>}
          {slots?.length === 0 && <p className="text-sm text-muted-foreground">No free times on this day.</p>}
          {slots?.length > 0 && (
            <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto">
              {slots.map((slot) => (
                <Button key={slot.start} type="button" variant={start === slot.start ? "default" : "outline"} aria-pressed={start === slot.start} onClick={() => setStart(slot.start)}>
                  {time(slot.start)}
                </Button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              Close
            </Button>
            <Button type="button" disabled={!start || pending} onClick={save}>
              {pending ? "Saving…" : "Reschedule"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
