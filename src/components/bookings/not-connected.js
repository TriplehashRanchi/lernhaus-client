import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export function NotConnected({ isOwner }) {
  return (
    <EmptyState
      icon={CalendarClock}
      title="Connect HashCal"
      description={
        isOwner
          ? "HashCal lets people book time with you. Connect your HashCal account to manage your booking pages and bookings here."
          : "Ask the school owner to connect HashCal."
      }
      action={
        isOwner && (
          <Button render={<Link href="/dashboard/settings/hashcal" />} nativeButton={false}>
            Connect HashCal
          </Button>
        )
      }
    />
  );
}

export function HashcalNotice({ children, action }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p>{children}</p>
      {action}
    </div>
  );
}
