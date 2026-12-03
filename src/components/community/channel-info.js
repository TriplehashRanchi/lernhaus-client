"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Search, X } from "lucide-react";
import { loadChannelMemberCount, loadChannelMembersPage } from "@/app/community/actions";
import { openConversation } from "@/app/chat/actions";
import { toast } from "@/components/toast";
import { ChannelDialog } from "@/components/community/channel-dialogs";
import { useCommunity } from "@/components/community/community-data";
import { PaneHeader, Person } from "@/components/chat/inbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// A side drawer about a channel, opened from "Click here for channel info": an Info tab (what the channel is) and, for
// the creator, a Members tab (who is in it, with a search and a menu on each person).

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function describe({ all, courseIds }) {
  return all ? "Every student" : `The students of ${plural(courseIds.length, "course")}`;
}

function Row({ label, children }) {
  return (
    <div className="border-b border-border px-6 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-0.5 text-base font-medium">{children}</div>
    </div>
  );
}

function Members({ channel, onClose }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(null); // { members, hasMore, total }
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);

  const fetchPage = useCallback(
    async (q, skip) => {
      setLoading(true);
      const res = await loadChannelMembersPage(channel.id, { query: q, skip }).catch(() => null);
      if (res?.ok) setPage((prev) => (skip > 0 && prev ? { ...res, members: [...prev.members, ...res.members] } : res));
      else toast.error(res?.error ?? "Could not load the members.");
      setLoading(false);
    },
    [channel.id]
  );

  // The first page loads when the tab appears.
  useEffect(() => {
    let cancelled = false;
    loadChannelMembersPage(channel.id, { query: "", skip: 0 })
      .then((res) => {
        if (cancelled) return;
        if (res?.ok) setPage(res);
        setLoading(false);
      })
      .catch(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      clearTimeout(timer.current);
    };
  }, [channel.id]);

  function onSearch(value) {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchPage(value, 0), 300);
  }

  async function message(member) {
    const res = await openConversation(member.id).catch(() => null);
    if (!res?.ok) return toast.error(res?.error ?? "Could not open the conversation.");
    onClose();
    router.push(`/dashboard/community/messages/${res.id}`);
  }

  const showCreator = !query.trim();
  return (
    <>
      <div className="border-b border-border px-6 py-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input value={query} onChange={(e) => onSearch(e.target.value)} placeholder="Search members" aria-label="Search members" className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-[15px] outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50" />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto py-2">
        {showCreator && (
          <li className="flex items-center gap-3.5 px-6 py-2.5">
            <Person person={{ name: channel.creatorName, avatarUrl: channel.creatorAvatarUrl }} size="size-12" />
            <span className="min-w-0 flex-1 truncate text-base font-medium">
              {channel.creatorName} <span className="text-muted-foreground">(You)</span>
            </span>
            <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Creator</span>
          </li>
        )}
        {page?.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3.5 px-6 py-2.5">
            <Person person={m} size="size-12" />
            <span className="min-w-0 flex-1 truncate text-base font-medium">{m.name}</span>
            <DropdownMenu>
              <DropdownMenuTrigger aria-label={`Options for ${m.name}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 outline-none hover:bg-muted">
                <MoreHorizontal className="h-6 w-6" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-2xl p-2 shadow-lg">
                <DropdownMenuItem onClick={() => message(m)} className="rounded-lg px-4 py-2.5 text-base">
                  Send message
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
        {page && page.members.length === 0 && !loading && <li className="px-6 py-10 text-center text-sm text-muted-foreground">{query.trim() ? "No member found." : "No students are in this channel yet."}</li>}
        {page?.hasMore && (
          <li className="px-6 py-3 text-center">
            <button type="button" onClick={() => fetchPage(query, page.members.length)} disabled={loading} className="rounded-full border border-border px-5 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">
              {loading ? "Loading…" : "Show more"}
            </button>
          </li>
        )}
        {loading && !page && <li className="px-6 py-10 text-center text-sm text-muted-foreground">Loading…</li>}
      </ul>
    </>
  );
}

// `channel` is the channel as the channel pages have it; `canManage` is the creator (who also sees the Members tab and can edit).
export function ChannelInfoDrawer({ channel, canManage, onClose, onEdit }) {
  const { groups } = useCommunity();
  const [tab, setTab] = useState("info");
  const [count, setCount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadChannelMemberCount(channel.id)
      .then((res) => !cancelled && res?.ok && setCount(res.count))
      .catch(() => {});
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKey);
    };
  }, [channel.id, onClose]);

  const group = groups.find((g) => g.id === channel.groupId);
  const tabs = canManage ? [{ id: "info", label: "Info" }, { id: "members", label: "Members" }] : [{ id: "info", label: "Info" }];

  return (
    <>
      <div className="info-drawer-backdrop" onClick={onClose} aria-hidden />
      <aside role="dialog" aria-label="Channel info" className="info-drawer">
        <div className="flex shrink-0 items-center justify-between px-6 pb-2 pt-5">
          <h2 className="text-2xl font-semibold tracking-tight">Channel info</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 hover:bg-muted">
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <div role="tablist" aria-label="Channel info" className="flex shrink-0 gap-7 border-b border-border px-6">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("-mb-px border-b-[3px] pb-2.5 pt-1.5 text-base font-medium transition", tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-800 hover:text-foreground")}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === "members" && canManage ? (
          <Members channel={channel} onClose={onClose} />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center gap-4 border-b border-border px-6 py-5">
              <Person person={{ name: channel.name, avatarUrl: channel.imageUrl, emoji: channel.emoji || "💬" }} size="size-16" />
              <div className="min-w-0">
                <p className="truncate text-xl font-semibold">{channel.name}</p>
                <p className="text-sm text-muted-foreground">By {channel.creatorName}</p>
              </div>
            </div>
            <Row label="Members">{count === null ? "…" : plural(count, "member")}</Row>
            <Row label="Features">{[channel.feedOn && "Feed", channel.messagesOn && "Messages"].filter(Boolean).join(" and ")}</Row>
            {canManage && (
              <>
                <Row label="Who is in it">{describe(channel.audience)}</Row>
                <Row label="Visibility">{channel.visibility === "HIDDEN" ? "Hidden (only you see it)" : "Visible to its members"}</Row>
                {group && <Row label="Group">{group.name}</Row>}
                {channel.messagesOn && <Row label="Chat">{channel.studentsCanWrite ? "Students can write" : "Only you can write"}</Row>}
                <div className="px-6 py-5">
                  <button type="button" onClick={onEdit} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border px-5 text-[15px] font-semibold hover:bg-muted">
                    <Pencil className="h-4 w-4" aria-hidden /> Edit channel
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </>
  );
}

// The top of a channel chat inside the Messages page: the usual pane header, whose second line opens the drawer.
export function ChannelPaneHeader({ channel, canManage, basePath }) {
  const { groups, courses } = useCommunity();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <PaneHeader person={{ name: channel.name, avatarUrl: channel.imageUrl, emoji: channel.emoji || "💬" }} subtitle="Click here for channel info" onSubtitleClick={() => setOpen(true)} basePath={basePath} />
      {open && (
        <ChannelInfoDrawer
          channel={channel}
          canManage={canManage}
          onClose={close}
          onEdit={() => {
            setOpen(false);
            setEditing(true);
          }}
        />
      )}
      {canManage && <ChannelDialog open={editing} onOpenChange={setEditing} channel={channel} groups={groups} courses={courses} />}
    </>
  );
}
