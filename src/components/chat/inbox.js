"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessagesSquare, Search, SquarePen } from "lucide-react";
import { openConversation } from "@/app/chat/actions";
import { toast } from "@/components/toast";
import { useChatSignal } from "@/components/chat/use-chat-signal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { userTopic } from "@/lib/realtime";
import { cn } from "@/lib/utils";

// Messages, laid out like a chat app: on the left a search box, filters and the list of chats (direct messages and
// channel chats together, newest first); on the right the open chat. It fills the whole page.

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

const shortTime = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export function Person({ person, size = "size-12" }) {
  return (
    <Avatar className={size}>
      {person.avatarUrl && <AvatarImage src={person.avatarUrl} alt="" />}
      <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">{person.emoji || initials(person.name)}</AvatarFallback>
    </Avatar>
  );
}

//   role "creator" | "student"
//   items         direct conversations (from listInboxForCreator / listInboxForStudent)
//   channelChats  the channel chats (from listChannelChats)
//   active        the open chat: { kind: "dm" | "channel", id } or null
//   students      [{ id, label }] the creator's students, for "New message"
//   meId          who is looking (for live updates)
export function Inbox({ role, items, channelChats = [], active = null, basePath, students = [], meId, children }) {
  const router = useRouter();
  const [composing, setComposing] = useState(false); // the left side shows the student list for a new message
  const [studentQuery, setStudentQuery] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [pending, startTransition] = useTransition();
  // New messages change the list: ask the server again.
  useChatSignal([userTopic(meId)], () => router.refresh(), { everyMs: 30000 });

  // Everything in one list, newest first (a student's creator with no messages yet goes last).
  const all = useMemo(() => {
    const merged = [...items.map((i) => ({ ...i, kind: "dm" })), ...channelChats];
    return merged.sort((a, b) => (b.last ? new Date(b.last.at) : 0) - (a.last ? new Date(a.last.at) : 0));
  }, [items, channelChats]);
  const groups = useMemo(() => [...new Set(channelChats.map((c) => c.groupName).filter(Boolean))], [channelChats]);
  const chips = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "channels", label: "Channels" },
    { id: "direct", label: "Direct" },
    ...groups.map((g) => ({ id: `group:${g}`, label: g })),
  ];

  const shown = all.filter((item) => {
    if (query.trim() && !item.person.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (filter === "unread") return item.unread > 0;
    if (filter === "channels") return item.kind === "channel";
    if (filter === "direct") return item.kind === "dm";
    if (filter.startsWith("group:")) return item.groupName === filter.slice(6);
    return true;
  });

  // Picks a student in the "New message" panel: opens (or starts) the conversation with them.
  function startWith(student) {
    startTransition(async () => {
      const res = await openConversation(student.id).catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Could not start the conversation.");
      setComposing(false);
      setStudentQuery("");
      router.push(`${basePath}/messages/${res.id}`);
      router.refresh();
    });
  }

  function open(item) {
    startTransition(async () => {
      const res = await openConversation(item.creatorId).catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Could not open the conversation.");
      router.push(`${basePath}/messages/${res.id}`);
      router.refresh();
    });
  }

  const row = (item) => {
    const isChannel = item.kind === "channel";
    const isActive = Boolean(active && active.kind === item.kind && active.id === item.id);
    const href = item.id ? (isChannel ? `${basePath}/messages/channel/${item.id}` : `${basePath}/messages/${item.id}`) : null;
    const body = (
      <>
        <Person person={item.person} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn("truncate text-base", item.unread ? "font-bold" : "font-semibold")}>{item.person.name}</span>
            {item.last && <span className="shrink-0 text-sm text-muted-foreground">{shortTime(item.last.at)}</span>}
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className={cn("truncate text-[15px]", item.unread ? "font-medium text-foreground" : "text-slate-600")}>
              {item.last ? (isChannel ? item.last.text : `${item.last.mine ? "You: " : ""}${item.last.text}`) : isChannel ? "No messages yet" : role === "student" ? "Send a message" : ""}
            </span>
            {item.unread > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">{item.unread > 99 ? "99+" : item.unread}</span>}
          </span>
        </span>
      </>
    );
    const cls = cn("flex w-full items-center gap-3.5 px-5 py-3 text-left transition", isActive ? "bg-muted" : "hover:bg-muted/60");
    return href ? (
      <Link href={href} aria-current={isActive ? "page" : undefined} className={cls}>
        {body}
      </Link>
    ) : (
      <button type="button" onClick={() => open(item)} disabled={pending} className={cls}>
        {body}
      </button>
    );
  };

  return (
    // Fills the whole area under the top bar (the page's own padding is taken back).
    <div className="chat-page chat-page-row">
      <aside className={cn("flex w-full shrink-0 flex-col border-r border-border md:w-[24.5rem]", active && !composing && "hidden md:flex")}>
        {composing ? (
          <>
            <div className="flex items-center gap-1 px-3 pb-3 pt-5">
              <button type="button" onClick={() => { setComposing(false); setStudentQuery(""); }} aria-label="Back to messages" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-muted">
                <ArrowLeft className="h-6 w-6" aria-hidden />
              </button>
              <h1 className="text-2xl font-semibold tracking-tight">New message</h1>
            </div>
            <div className="px-5 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
                <input autoFocus value={studentQuery} onChange={(e) => setStudentQuery(e.target.value)} placeholder="Search your students" aria-label="Search students" className="h-10 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-[15px] outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50" />
              </div>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto pb-3">
              {students.filter((st) => st.label.toLowerCase().includes(studentQuery.trim().toLowerCase())).slice(0, 200).map((st) => (
                <li key={st.id}>
                  <button type="button" disabled={pending} onClick={() => startWith(st)} className="flex w-full items-center gap-3.5 px-5 py-3 text-left transition hover:bg-muted/60 disabled:opacity-60">
                    <Person person={{ name: st.label }} />
                    <span className="min-w-0 flex-1 truncate text-base font-semibold">{st.label}</span>
                  </button>
                </li>
              ))}
              {students.length === 0 && <li className="px-6 py-12 text-center text-sm text-muted-foreground">You have no students yet.</li>}
              {students.length > 0 && students.every((st) => !st.label.toLowerCase().includes(studentQuery.trim().toLowerCase())) && <li className="px-6 py-12 text-center text-sm text-muted-foreground">No student found.</li>}
            </ul>
          </>
        ) : (
          <>
        <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
          <div className="flex min-w-0 items-center gap-1">
            {role === "student" && (
              <Link href={basePath} aria-label="Back to the community" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-muted md:hidden">
                <ArrowLeft className="h-6 w-6" aria-hidden />
              </Link>
            )}
            <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
          </div>
          {role === "creator" && (
            <button type="button" onClick={() => setComposing(true)} aria-label="New message" title="New message" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-muted hover:text-brand-600">
              <SquarePen className="h-6 w-6" aria-hidden />
            </button>
          )}
        </div>
        <div className="px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search messages" className="h-10 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-[15px] outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50" />
          </div>
        </div>
        <div role="tablist" aria-label="Filter" className="flex gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn("shrink-0 rounded-full border px-4 py-1.5 text-[15px] transition", filter === c.id ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-border text-slate-700 hover:bg-muted")}
            >
              {c.label}
            </button>
          ))}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto pb-3">
          {shown.length === 0 && (
            <li className="px-6 py-12 text-center text-sm text-muted-foreground">
              {all.length === 0
                ? role === "creator"
                  ? "No chats yet. Start one with a student, or turn on Messages in a channel."
                  : "You can message a creator once you have joined one of their courses."
                : "Nothing matches."}
            </li>
          )}
          {shown.map((item) => (
            <li key={`${item.kind}-${item.id ?? item.creatorId}`}>{row(item)}</li>
          ))}
        </ul>
          </>
        )}
      </aside>

      <section className={cn("flex min-w-0 flex-1 flex-col bg-background", !active && "hidden md:flex")}>
        {children ?? (
          <div className="flex flex-1 flex-col items-center justify-center bg-surface px-6 text-center">
            <MessagesSquare className="h-16 w-16 text-slate-600" strokeWidth={1.5} aria-hidden />
            <p className="mt-6 text-2xl font-semibold tracking-tight">Your messages</p>
            <p className="mt-2 max-w-sm text-base text-slate-600">{role === "creator" ? "Send messages to a member or group." : "Send messages to your creator or join a group chat."}</p>
          </div>
        )}
      </section>

    </div>
  );
}

// The top of an open chat: a way back on a phone, who or what it is, a line under the name (a link when there is
// somewhere to go), and optional actions on the right.
export function PaneHeader({ person, subtitle, subtitleHref, onSubtitleClick, basePath, children }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3.5 sm:px-6">
      <Link href={`${basePath}/messages`} aria-label="Back to messages" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted md:hidden">
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
      <Person person={person} size="size-14" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-2xl font-semibold leading-tight tracking-tight">{person.name}</p>
        {subtitle &&
          (onSubtitleClick ? (
            <button type="button" onClick={onSubtitleClick} className="text-left text-[15px] text-slate-600 hover:text-foreground hover:underline">
              {subtitle}
            </button>
          ) : subtitleHref ? (
            <Link href={subtitleHref} className="text-[15px] text-slate-600 hover:text-foreground hover:underline">
              {subtitle}
            </Link>
          ) : (
            <p className="text-[15px] text-slate-600">{subtitle}</p>
          ))}
      </div>
      {children}
    </div>
  );
}
