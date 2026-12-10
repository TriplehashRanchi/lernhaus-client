"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CirclePlay, FileText, Headphones, Image as ImageIcon, Info, MoreHorizontal, Pin, Plus, Send, Smile, X } from "lucide-react";
import { createChatUpload, editChatMessage, loadChatMessages, markChatRead, pinChatMessage, removeChatMessage, sendChatMessage } from "@/app/chat/actions";
import { askConfirm } from "@/components/confirm";
import { ReportDialog, confirmBlock } from "@/components/moderation/report-dialog";
import { toast } from "@/components/toast";
import { Linkify } from "@/components/community/linkify";
import { useChatSignal } from "@/components/chat/use-chat-signal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BODY_MAX, CHAT_AUDIO_ACCEPT, CHAT_DOCUMENT_ACCEPT, CHAT_IMAGE_ACCEPT, CHAT_VIDEO_ACCEPT, checkChatFile, fileSize } from "@/lib/chat-constants";
import { roomTopic } from "@/lib/realtime";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";

// A live chat: the messages (newest at the bottom, older ones load as you ask), the box to write in, and files or
// pictures. It is used for a channel's chat and for a direct conversation.
//   scope "channel" | "dm", id        which room
//   initial                           { messages, hasMore, room: { role, canWrite } } from the server
//   notice                            what to show instead of the box when the person cannot write

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

const dayLabel = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};
const timeLabel = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// Uploads a file straight to storage, reporting the progress (0 to 1).
function upload(url, contentType, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("upload failed")));
    xhr.onerror = () => reject(new Error("upload failed"));
    xhr.send(file);
  });
}

function Attachment({ attachment }) {
  if (!attachment.url) return <p className="text-sm italic text-muted-foreground">The file could not be loaded. Refresh the page.</p>;
  if (attachment.kind === "image" || attachment.isImage) {
    return (
      <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="block w-fit overflow-hidden rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={attachment.url} alt={attachment.name} className="max-h-72 max-w-full object-cover" />
      </a>
    );
  }
  if (attachment.kind === "video") return <video src={attachment.url} controls preload="metadata" className="max-h-80 max-w-full rounded-xl bg-black" />;
  if (attachment.kind === "audio") return <audio src={attachment.url} controls preload="metadata" className="w-full max-w-sm" />;
  return (
    <a href={attachment.url} className="flex min-w-56 max-w-sm items-center gap-3 rounded-xl border border-border bg-background p-3 text-foreground no-underline hover:bg-muted">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <FileText className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{attachment.name}</span>
        <span className="block text-xs text-muted-foreground">{fileSize(attachment.size)} · Click to download</span>
      </span>
    </a>
  );
}

// A small set of everyday emoji for the message box.
const EMOJI = ["😀", "😂", "😍", "🙂", "😉", "😊", "🥰", "😎", "🤩", "🙌", "👏", "👍", "🙏", "💪", "🔥", "🎉", "❤️", "💯", "✅", "⭐", "🚀", "💡", "📚", "🎓", "🤝", "😢", "😮", "🤔", "👋", "☕", "🌟", "🏆"];

// The pinned message under the header: the pin with how many are pinned (tap it for the next one), who wrote the message
// and what it says, and a cross. The creator's cross unpins; a student's just closes the bar.
function PinnedBar({ pins, role, onJump, onUnpin }) {
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  if (pins.length === 0 || hidden) return null;
  const pin = pins[index % pins.length];
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-border bg-background px-4 py-1.5 sm:px-6">
      <button type="button" onClick={() => setIndex((n) => (n + 1) % pins.length)} aria-label={pins.length > 1 ? "Show the next pinned message" : "Pinned message"} className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Pin className="h-4 w-4" aria-hidden />
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">{pins.length}</span>
      </button>
      <span className="h-7 w-px shrink-0 bg-border" aria-hidden />
      <button type="button" onClick={() => onJump(pin.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <Avatar className="size-8 shrink-0">
          {pin.avatarUrl && <AvatarImage src={pin.avatarUrl} alt="" />}
          <AvatarFallback className="bg-brand-100 text-xs font-semibold text-brand-700">{initials(pin.name)}</AvatarFallback>
        </Avatar>
        <span className="min-w-0 leading-tight">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-bold">{pin.name}</span>
            {pin.isCreator && <span className="shrink-0 rounded border border-amber-300 bg-amber-50 px-1 py-px text-[10px] font-semibold uppercase tracking-wide text-amber-800">{pin.isTeam ? "Team" : "Creator"}</span>}
          </span>
          <span className="block truncate text-[13px] text-slate-600">{pin.text}</span>
        </span>
      </button>
      <span className="shrink-0 text-xs text-muted-foreground">{timeLabel(pin.at)}</span>
      <button
        type="button"
        onClick={() => (role === "creator" ? onUnpin(pin.id) : setHidden(true))}
        aria-label={role === "creator" ? "Unpin this message" : "Close the pinned message"}
        title={role === "creator" ? "Unpin" : "Close"}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-muted"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export function ChatRoom({ scope, id, initial, notice, className }) {
  const router = useRouter();
  const { role, canWrite } = initial.room;
  const [messages, setMessages] = useState(initial.messages);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [pins, setPins] = useState(initial.pins ?? []);
  const [editing, setEditing] = useState(null); // { id, text }: the message being edited
  const [menuFor, setMenuFor] = useState(null); // the message whose menu is open
  const [reporting, setReporting] = useState(null); // { kind, targetId } while the report window is open
  const [text, setText] = useState("");
  const [picked, setPicked] = useState(null); // { file, preview }
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const list = useRef(null);
  const stick = useRef(true); // keep the view at the bottom while new messages come in
  const busy = useRef(false);
  const fileInput = useRef(null);
  const box = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const objectUrl = useRef(null);

  const merge = useCallback((incoming) => {
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => new Date(a.at) - new Date(b.at) || (a.id < b.id ? -1 : 1));
    });
  }, []);

  // Asks the server for the latest messages (this also shows deletions) and reads them.
  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await loadChatMessages(scope, id);
      if (res?.ok) {
        merge(res.messages);
        setPins(res.pins ?? []);
      }
    } finally {
      busy.current = false;
    }
  }, [scope, id, merge]);

  useChatSignal([roomTopic(scope, id)], refresh);

  // Stay at the bottom when new messages arrive, if that is where the person was.
  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Mark the chat as read when it opens and whenever something new comes in while it is on screen.
  const last = messages.at(-1)?.id;
  useEffect(() => {
    if (document.visibilityState !== "visible") return undefined;
    const timer = setTimeout(() => markChatRead(scope, id).then(() => router.refresh()).catch(() => {}), 900);
    return () => clearTimeout(timer);
  }, [scope, id, last, router]);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  function onScroll() {
    const el = list.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function older() {
    const el = list.current;
    const first = messages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    const before = el.scrollHeight;
    const res = await loadChatMessages(scope, id, { before: first.id }).catch(() => null);
    if (res?.ok) {
      merge(res.messages);
      setHasMore(res.hasMore);
      // Keep what was on screen where it was.
      requestAnimationFrame(() => (el.scrollTop += el.scrollHeight - before));
    }
    setLoadingOlder(false);
  }

  // Opens the file chooser for one kind of file (the menu next to the box).
  function pickKind(accept) {
    const input = fileInput.current;
    if (!input) return;
    input.accept = accept;
    input.click();
  }

  // Puts an emoji into the text where the cursor is.
  function addEmoji(emoji) {
    const el = box.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText((t) => t.slice(0, start) + emoji + t.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  async function choose(e) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    let file = chosen;
    if (/^image\/(png|jpeg|webp)$/.test(chosen.type)) file = await shrinkImage(chosen).catch(() => chosen);
    const problem = checkChatFile({ name: file.name, size: file.size });
    if (problem) return toast.error(problem);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setPicked({ file, preview: objectUrl.current });
  }

  function clearPicked() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setPicked(null);
  }

  async function send() {
    const body = text.trim();
    if ((!body && !picked) || sending) return;
    setSending(true);
    try {
      let attachment = null;
      if (picked) {
        const up = await createChatUpload(scope, id, { name: picked.file.name, size: picked.file.size });
        if (!up?.ok) return toast.error(up?.error ?? "Could not start the upload.");
        setProgress(0);
        await upload(up.uploadUrl, up.contentType, picked.file, setProgress);
        attachment = { path: up.path, name: picked.file.name };
      }
      const res = await sendChatMessage(scope, id, { body, attachment });
      if (!res?.ok) return toast.error(res?.error ?? "Could not send the message.");
      setText("");
      clearPicked();
      stick.current = true;
      merge([res.message]);
    } catch {
      toast.error("Network problem. The message was not sent.");
    } finally {
      setSending(false);
      setProgress(null);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const res = await editChatMessage(editing.id, editing.text).catch(() => null);
    if (!res?.ok) return toast.error(res?.error ?? "Could not save the change.");
    merge([res.message]);
    setEditing(null);
  }

  async function togglePin(message) {
    const res = await pinChatMessage(message.id, !message.pinned).catch(() => null);
    if (!res?.ok) return toast.error(res?.error ?? "Could not pin the message.");
    toast.success(message.pinned ? "Message unpinned" : "Message pinned");
    await refresh();
  }

  // Scrolls to a message that is already loaded.
  function jumpTo(messageId) {
    const el = list.current?.querySelector(`[data-mid="${messageId}"]`);
    if (!el) return toast.error("Load earlier messages to see this one.");
    stick.current = false;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function remove(message) {
    if (!(await askConfirm({ title: "Delete message", message: "Are you sure you want to delete this message? It disappears for everyone.", action: "Delete" }))) return;
    const res = await removeChatMessage(message.id).catch(() => null);
    if (res?.ok) merge([{ ...message, deleted: true, body: "", attachment: null }]);
    else toast.error(res?.error ?? "Could not delete the message.");
  }

  // The messages with a day heading when the day changes, and the person's name and picture only on the first message of a run.
  const rows = [];
  let previous = null;
  for (const m of messages) {
    const day = dayLabel(m.at);
    const dayChanged = !previous || dayLabel(previous.at) !== day;
    if (dayChanged) rows.push({ key: `day-${m.id}`, day });
    const run = previous && !dayChanged && previous.sender.id === m.sender.id && new Date(m.at) - new Date(previous.at) < 5 * 60 * 1000;
    rows.push({ key: m.id, message: m, first: !run });
    previous = m;
  }

  const canEdit = (m) => !m.deleted && m.mine;
  const canPin = (m) => !m.deleted && role === "creator";
  const canDelete = (m) => !m.deleted && (m.mine || role === "creator");
  // A student can report someone else's message, and block another student (not the creator or the team).
  const canReport = (m) => !m.deleted && !m.mine && role !== "creator";
  const canBlock = (m) => canReport(m) && !m.sender.isCreator;
  const hasContent = Boolean(text.trim() || picked);

  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden bg-background", className)}>
      <PinnedBar pins={pins} role={role} onJump={jumpTo} onUnpin={(id) => togglePin({ id, pinned: true })} />
      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
      <div ref={list} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite">
        {/* With few messages they sit at the bottom, next to the box. */}
        <div className="flex min-h-full flex-col justify-end">
          {hasMore && (
            <div className="mb-3 text-center">
              <button type="button" onClick={older} disabled={loadingOlder} className="rounded-full border border-border px-4 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-60">
                {loadingOlder ? "Loading…" : "Load earlier messages"}
              </button>
            </div>
          )}
          {messages.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <p className="text-lg font-semibold">No messages yet</p>
              <p className="mt-1 text-sm text-muted-foreground">{canWrite ? "Say hello to start the conversation." : "Messages will show up here."}</p>
            </div>
          )}
          {rows.map((row) =>
            row.day ? (
              <div key={row.key} className="my-5 flex justify-center">
                <span className="rounded-full border border-border bg-muted px-5 py-1 text-sm font-medium text-slate-600">{row.day}</span>
              </div>
            ) : (
              <div key={row.key} data-mid={row.message.id} className={cn("group relative flex gap-3 rounded-lg px-2 py-1 hover:bg-muted/50", row.first && "mt-2", menuFor === row.message.id && "bg-muted/50")}>
                <div className="w-10 shrink-0 pt-0.5 text-right">
                  {row.first ? (
                    <Avatar className="size-10">
                      {row.message.sender.avatarUrl && <AvatarImage src={row.message.sender.avatarUrl} alt="" />}
                      <AvatarFallback className="bg-brand-100 text-sm font-semibold text-brand-700">{initials(row.message.sender.name)}</AvatarFallback>
                    </Avatar>
                  ) : (
                    <span className="hidden pt-1 text-[11px] text-muted-foreground group-hover:inline-block">{timeLabel(row.message.at)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {row.first && (
                    <p className="flex flex-wrap items-center gap-2 leading-tight">
                      <span className="text-[15px] font-bold">{row.message.sender.name}</span>
                      {row.message.sender.isCreator && <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">{row.message.sender.isTeam ? "Team" : "Creator"}</span>}
                      <span className="text-sm text-muted-foreground">{timeLabel(row.message.at)}</span>
                    </p>
                  )}
                  {row.message.pinned && (
                    <p className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
                      <Pin className="h-3.5 w-3.5" aria-hidden /> Pinned
                    </p>
                  )}
                  {row.message.deleted ? (
                    <p className="text-[15px] italic text-muted-foreground">This message was deleted</p>
                  ) : editing?.id === row.message.id ? (
                    <div className="space-y-2">
                      <textarea
                        autoFocus
                        value={editing.text}
                        onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditing(null);
                          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            saveEdit();
                          }
                        }}
                        maxLength={BODY_MAX}
                        rows={2}
                        aria-label="Edit message"
                        className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-[15px] outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
                        style={{ fieldSizing: "content" }}
                      />
                      <div className="flex items-center gap-2 text-sm">
                        <button type="button" onClick={saveEdit} className="rounded-lg bg-primary px-4 py-1.5 font-semibold text-white hover:bg-brand-700">
                          Save
                        </button>
                        <button type="button" onClick={() => setEditing(null)} className="rounded-lg px-3 py-1.5 font-medium hover:bg-muted">
                          Cancel
                        </button>
                        <span className="text-muted-foreground">Enter to save, Esc to cancel</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {row.message.body && (
                        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                          <Linkify text={row.message.body} />
                          {row.message.edited && <span className="ml-1.5 text-xs text-muted-foreground">(edited)</span>}
                        </p>
                      )}
                      {row.message.attachment && <Attachment attachment={row.message.attachment} />}
                    </div>
                  )}
                </div>
                {(canEdit(row.message) || canPin(row.message) || canDelete(row.message) || canReport(row.message)) && editing?.id !== row.message.id && (
                  <div className={cn("absolute right-3 top-0 -translate-y-1/3 rounded-xl border border-border bg-background px-1 shadow-sm transition", menuFor === row.message.id ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover:opacity-100")}>
                    <DropdownMenu open={menuFor === row.message.id} onOpenChange={(open) => setMenuFor(open ? row.message.id : null)}>
                      <DropdownMenuTrigger aria-label="Message options" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 outline-none hover:bg-muted">
                        <MoreHorizontal className="h-5 w-5" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-2 shadow-lg">
                        {canEdit(row.message) && (
                          <DropdownMenuItem onClick={() => setEditing({ id: row.message.id, text: row.message.body })} className="rounded-lg px-4 py-3 text-base">
                            Edit
                          </DropdownMenuItem>
                        )}
                        {canPin(row.message) && (
                          <DropdownMenuItem onClick={() => togglePin(row.message)} className="rounded-lg px-4 py-3 text-base">
                            {row.message.pinned ? "Unpin" : "Pin"}
                          </DropdownMenuItem>
                        )}
                        {canDelete(row.message) && (
                          <DropdownMenuItem onClick={() => remove(row.message)} className="rounded-lg px-4 py-3 text-base text-destructive">
                            Delete
                          </DropdownMenuItem>
                        )}
                        {canReport(row.message) && (
                          <DropdownMenuItem onClick={() => setReporting({ kind: "MESSAGE", targetId: row.message.id })} className="rounded-lg px-4 py-3 text-base">
                            Report message
                          </DropdownMenuItem>
                        )}
                        {canBlock(row.message) && (
                          <DropdownMenuItem
                            onClick={() => confirmBlock({ id: row.message.sender.id, name: row.message.sender.name }, () => setMessages((list) => list.filter((x) => x.sender.id !== row.message.sender.id)))}
                            className="rounded-lg px-4 py-3 text-base text-destructive"
                          >
                            Block {row.message.sender.name?.split(" ")[0] || "person"}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {canWrite ? (
        <div className="shrink-0 border-t border-border px-4 py-3 sm:px-5">
          {picked && (
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-muted p-2.5">
              {picked.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={picked.preview} alt="" className="h-12 w-12 rounded-lg object-cover" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-background text-brand-600">
                  <FileText className="h-6 w-6" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{picked.file.name}</p>
                <p className="text-xs text-muted-foreground">{progress !== null ? `Uploading… ${Math.round(progress * 100)}%` : fileSize(picked.file.size)}</p>
                {progress !== null && (
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-border">
                    <span className="block h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </span>
                )}
              </div>
              {!sending && (
                <button type="button" onClick={clearPicked} aria-label="Remove the file" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-background">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
          )}
          <div className="flex items-end gap-3">
            <input ref={fileInput} type="file" onChange={choose} className="sr-only" />
            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger disabled={sending || Boolean(picked)} aria-label="Add a file, picture, video or audio" className="flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 outline-none transition hover:text-brand-600 disabled:opacity-40">
                {menuOpen ? <X className="h-7 w-7" strokeWidth={1.6} aria-hidden /> : <Plus className="h-7 w-7" strokeWidth={1.6} aria-hidden />}
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" sideOffset={10} className="w-64 rounded-2xl p-2 shadow-lg">
                <DropdownMenuItem onClick={() => pickKind(CHAT_DOCUMENT_ACCEPT)} className="gap-3 rounded-lg px-3 py-2.5 text-base">
                  <FileText className="h-6 w-6 text-slate-700" aria-hidden /> File
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => pickKind(CHAT_IMAGE_ACCEPT)} className="gap-3 rounded-lg px-3 py-2.5 text-base">
                  <ImageIcon className="h-6 w-6 text-sky-500" aria-hidden /> Photos
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => pickKind(CHAT_VIDEO_ACCEPT)} className="gap-3 rounded-lg px-3 py-2.5 text-base">
                  <CirclePlay className="h-6 w-6 text-red-500" aria-hidden /> Videos
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => pickKind(CHAT_AUDIO_ACCEPT)} className="gap-3 rounded-lg px-3 py-2.5 text-base">
                  <Headphones className="h-6 w-6 text-violet-600" aria-hidden /> Audio
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex min-h-11 flex-1 items-end gap-1 rounded-3xl bg-muted pl-5 pr-2 focus-within:ring-3 focus-within:ring-ring/40">
              <textarea
                ref={box}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                maxLength={BODY_MAX}
                placeholder="Type a message…"
                aria-label="Message"
                className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-3 text-[15px] outline-none placeholder:text-slate-500"
                style={{ fieldSizing: "content" }}
              />
              <DropdownMenu>
                <DropdownMenuTrigger aria-label="Add an emoji" className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 outline-none transition hover:bg-background">
                  <Smile className="h-6 w-6" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" sideOffset={10} className="w-80 rounded-2xl p-3 shadow-lg">
                  <ul className="grid grid-cols-8 gap-1">
                    {EMOJI.map((emoji) => (
                      <li key={emoji}>
                        <DropdownMenuItem onClick={() => addEmoji(emoji)} className="justify-center rounded-lg p-0 text-2xl leading-none" style={{ height: "2.5rem" }}>
                          {emoji}
                        </DropdownMenuItem>
                      </li>
                    ))}
                  </ul>
                </DropdownMenuContent>
              </DropdownMenu>
              <button type="button" onClick={send} disabled={sending || !hasContent} aria-label="Send" className={cn("mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition", hasContent ? "text-brand-600 hover:bg-background" : "text-slate-300")}>
                <Send className="h-6 w-6" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="flex shrink-0 items-center justify-center gap-3 border-t border-border px-4 py-4 text-[15px] text-slate-700">
          <Info className="h-5 w-5 shrink-0 text-blue-600" aria-hidden />
          {notice ?? "You cannot write here."}
        </p>
      )}
    </div>
  );
}
