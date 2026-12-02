"use client";

import { Check, ChevronDown, EyeOff } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// "Where does this post go?": the main feed, or one of the creator's channels. A small round picture (or emoji) in
// front of each, a tick on the one chosen.
//   channels: [{ id, name, emoji, imageUrl, visibility }]   value: a channel id, or "" for the main feed
function Mark({ channel, size = "h-6 w-6" }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-background text-base leading-none", size)} aria-hidden>
      {!channel ? (
        "🧭"
      ) : channel.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={channel.imageUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        channel.emoji || "💬"
      )}
    </span>
  );
}

export function ChannelPicker({ channels, value, onChange }) {
  const current = channels.find((c) => c.id === value) ?? null;
  const options = [{ id: "", name: "Feed", hint: "Everyone you choose, on the main feed", channel: null }, ...channels.map((c) => ({ id: c.id, name: c.name, hint: c.visibility === "HIDDEN" ? "Hidden channel" : "Channel", hidden: c.visibility === "HIDDEN", channel: c }))];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Where to post: ${current ? current.name : "Feed"}. Change`}
        className="mr-2 mt-1 inline-flex h-9 max-w-64 items-center gap-2 rounded-lg bg-slate-100 pl-1.5 pr-2.5 text-sm font-semibold text-slate-800 outline-none transition hover:bg-slate-200/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Mark channel={current} />
        <span className="min-w-0 truncate">{current ? current.name : "Feed"}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-600" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 p-1.5">
        {options.map((o) => (
          <DropdownMenuItem key={o.id || "feed"} onClick={() => onChange(o.id)} className="gap-3 rounded-lg px-2.5 py-2.5">
            <Mark channel={o.channel} size="h-8 w-8 bg-slate-100 text-lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{o.name}</span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {o.hidden && <EyeOff className="h-3 w-3" aria-hidden />}
                {o.hint}
              </span>
            </span>
            {o.id === value && <Check className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
