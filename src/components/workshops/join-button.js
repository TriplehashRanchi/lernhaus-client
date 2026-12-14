"use client";

import { useEffect, useState } from "react";
import { Video } from "lucide-react";
import { joinState } from "@/lib/workshop-meta";
import { cn } from "@/lib/utils";

// The student's "Join workshop" button. It opens by itself 15 minutes before the start (checked every 20 seconds),
// and the server checks again when it is pressed.
export function JoinButton({ id, startsAt, endsAt, opensAt }) {
  const [state, setState] = useState(() => joinState({ startsAt, endsAt }));
  useEffect(() => {
    const t = setInterval(() => setState(joinState({ startsAt, endsAt })), 20000);
    return () => clearInterval(t);
  }, [startsAt, endsAt]);

  const cls = "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-[15px] font-semibold";
  if (state === "open")
    return (
      <a href={`/learn/workshops/join/${id}`} target="_blank" rel="noreferrer" className={cn(cls, "bg-brand-600 text-white hover:bg-brand-700")}>
        <Video className="h-5 w-5" aria-hidden /> Join workshop
      </a>
    );
  return <span className={cn(cls, "bg-slate-100 text-slate-500")}>{state === "ended" ? "Ended" : `Opens at ${opensAt}`}</span>;
}
