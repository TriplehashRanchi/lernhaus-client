"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

function relative(from, now) {
  const seconds = Math.max(0, Math.round((now - from) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

// "Last updated 30 minutes ago." counts up from when the server rendered the list.
export function LastUpdated({ at }) {
  const from = new Date(at).getTime();
  const [now, setNow] = useState(from);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [at]);
  return <p className="mt-1.5 text-sm text-muted-foreground">Last updated {relative(from, now)}.</p>;
}

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
      className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white outline-none transition hover:bg-slate-800 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-70"
    >
      {pending ? <Spinner size={16} label="" className="text-white" /> : <RefreshCw className="h-4 w-4" aria-hidden />}
      Refresh
    </button>
  );
}
