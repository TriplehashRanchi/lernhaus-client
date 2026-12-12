"use client";

import { useId, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, EyeOff, Flag, Menu, MessageCircle, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { removeGroup, saveChannelOrder, saveGroupOrder } from "@/app/dashboard/community/channel-actions";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { ChannelDialog, GroupDialog } from "@/components/community/channel-dialogs";
import { useChatSignal } from "@/components/chat/use-chat-signal";
import { useCommunity } from "@/components/community/community-data";
import { userTopic } from "@/lib/realtime";
import { PostDialog } from "@/components/community/post-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// The community's left menu: the main Feed, the channels under their group headings. The creator can
// create, rename, delete and drag; a student sees only the channels they are in.

export const DEFAULT_EMOJI = "💬";

const row = "flex min-w-0 flex-1 items-center gap-4 rounded-xl px-2.5 py-2.5 text-base font-medium transition";
const idle = "text-[#656565] hover:bg-muted hover:text-slate-900";
const current = "bg-brand-50 font-semibold text-slate-900";

function useDragSensors() {
  return useSensors(
    // A few pixels of movement start a drag, so a plain click still opens the link.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
}

// Letting go of a dragged link would otherwise also open it (the browser still sees a click). This tells when a
// click comes right after a drag, so the link can refuse it.
function useDragClickGuard(isDragging) {
  const until = useRef(0);
  useEffect(() => {
    if (isDragging) until.current = Infinity;
    else if (until.current === Infinity) until.current = Date.now() + 400;
  }, [isDragging]);
  return () => Date.now() < until.current;
}

// A small orange number for unread messages.
function Badge({ n }) {
  return <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">{n > 99 ? "99+" : n}</span>;
}

// One channel: a link, draggable by the creator.
function ChannelRow({ channel, href, active, canManage, unread = 0 }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: channel.id, disabled: !canManage });
  const afterDrag = useDragClickGuard(isDragging);
  const link = useRef(null);
  // Listens on the page, before the drag library does (it stops the click from reaching the link itself).
  useEffect(() => {
    const refuse = (e) => link.current?.contains(e.target) && afterDrag() && e.preventDefault();
    document.addEventListener("click", refuse, true);
    return () => document.removeEventListener("click", refuse, true);
  }, [afterDrag]);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center", isDragging && "relative z-10 rounded-lg bg-background shadow-[0_6px_18px_rgba(0,0,0,0.16)]")}
      {...(canManage ? { ...attributes, ...listeners } : {})}
    >
      <Link ref={link} href={href} aria-current={active ? "page" : undefined} className={cn(row, active ? current : idle)} draggable={false}>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full text-lg leading-none" aria-hidden>
          {channel.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={channel.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            channel.emoji || DEFAULT_EMOJI
          )}
        </span>
        <span className="min-w-0 flex-1 truncate">{channel.name}</span>
        {canManage && channel.visibility === "HIDDEN" && <EyeOff className="h-4 w-4 shrink-0 text-slate-500" aria-label="Hidden" />}
        {unread > 0 && <Badge n={unread} />}
      </Link>
    </li>
  );
}

// A group: its heading (draggable by the creator, opens and closes) and its channels (draggable inside it).
function GroupBlock({ group, real, basePath, pathname, canManage, unread, onRename, onAddChannel, onDelete, onChannelsChange }) {
  const [open, setOpen] = useState(true);
  const channelsDnd = useId();
  const sensors = useDragSensors();
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: group.id || "ungrouped", disabled: !canManage || !real });

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const from = group.channels.findIndex((c) => c.id === active.id);
    const to = group.channels.findIndex((c) => c.id === over.id);
    onChannelsChange(arrayMove(group.channels, from, to));
  }

  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("mt-1 border-t border-border py-1 first:mt-0 first:border-t-0", isDragging && "relative z-10 rounded-lg bg-background shadow-[0_6px_18px_rgba(0,0,0,0.16)]")}>
      <div className="flex items-center" {...(canManage && real ? { ...attributes, ...listeners } : {})}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[15px] font-semibold uppercase tracking-wide text-slate-800 hover:bg-muted"
        >
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-brand-600 transition", !open && "-rotate-90")} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{group.name}</span>
        </button>
        {canManage && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={`More for ${group.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 outline-none hover:bg-muted">
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 p-1.5">
              <DropdownMenuItem onClick={() => onAddChannel(group.id)} className="gap-2.5 px-3 py-2.5 text-[15px]">
                <Plus className="h-4 w-4" aria-hidden /> Add a channel
              </DropdownMenuItem>
              {real && (
                <>
                  <DropdownMenuItem onClick={() => onRename(group)} className="gap-2.5 px-3 py-2.5 text-[15px]">
                    <Pencil className="h-4 w-4" aria-hidden /> Rename group
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onDelete(group)} className="gap-2.5 px-3 py-2.5 text-[15px] text-destructive">
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete group
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {open &&
        (group.channels.length === 0 ? (
          <p className="px-3 py-2 text-center text-sm text-muted-foreground">{canManage ? "You haven't added any channels yet." : "No channels."}</p>
        ) : (
          <DndContext id={channelsDnd} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={group.channels.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-0.5">
                {group.channels.map((c) => (
                  <ChannelRow key={c.id} channel={c} href={c.feedOn === false ? `${basePath}/c/${c.id}/messages` : `${basePath}/c/${c.id}`} active={pathname.startsWith(`${basePath}/c/${c.id}`)} canManage={canManage} unread={unread.channels[c.id] ?? 0} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        ))}

      {open && canManage && real && (
        <button type="button" onClick={() => onAddChannel(group.id)} className={cn(row, "w-full flex-none text-sm", group.channels.length === 0 && "justify-center", idle)}>
          <Plus className="h-4 w-4 shrink-0" aria-hidden /> Add a channel
        </button>
      )}
    </div>
  );
}

// The groups of one creator's menu (a student can learn from several creators).
function MenuBlock({ block, heading, basePath, pathname, canManage, unread, dialogs }) {
  const router = useRouter();
  const groupsDnd = useId();
  const sensors = useDragSensors();
  const [groups, setGroups] = useState(block.groups);
  const [ungrouped, setUngrouped] = useState(block.ungrouped);

  async function saved(promise) {
    const res = await promise.catch(() => null);
    if (!res?.ok) toast.error(res?.error ?? "Network problem. The new order was not saved.");
    router.refresh();
  }

  function onGroupDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(groups, groups.findIndex((g) => g.id === active.id), groups.findIndex((g) => g.id === over.id));
    setGroups(next);
    saved(saveGroupOrder(next.map((g) => g.id)));
  }

  function channelsChanged(groupId, channels) {
    if (groupId) setGroups((list) => list.map((g) => (g.id === groupId ? { ...g, channels } : g)));
    else setUngrouped(channels);
    saved(saveChannelOrder(groupId, channels.map((c) => c.id)));
  }

  const common = { basePath, pathname, canManage, unread, onRename: dialogs.rename, onAddChannel: dialogs.addChannel, onDelete: dialogs.deleteGroup };

  return (
    <div>
      {heading && <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</p>}
      {ungrouped.length > 0 && <GroupBlock group={{ id: "", name: "Channels", channels: ungrouped }} real={false} onChannelsChange={(c) => channelsChanged("", c)} {...common} />}
      <DndContext id={groupsDnd} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onGroupDragEnd}>
        <SortableContext items={groups.map((g) => g.id)} strategy={verticalListSortingStrategy}>
          {groups.map((g) => (
            <GroupBlock key={g.id} group={g} real onChannelsChange={(c) => channelsChanged(g.id, c)} {...common} />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}

// `menus` is [{ creator: { id, name } | null, groups, ungrouped }]. A creator has one block (creator is
// null); a student has one block per creator, named when there is more than one.
// `reports` (the creator only) is how many reported posts, comments and messages wait for review.
// `drawer` is for a menu that is already inside a slide-in panel on a phone: no "Channels" toggle, the list is always shown.
export function ChannelMenu({ menus, unread = { dm: 0, channels: {} }, meId, reports = 0, drawer = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const { canManage, basePath, creator, courses, groups, channels } = useCommunity();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dialog, setDialog] = useState(null); // { kind: "group" | "channel" | "post", ... }
  const closeDialog = () => setDialog(null);
  const inChannel = pathname.match(/\/c\/([^/]+)/)?.[1] ?? "";

  const dialogs = {
    rename: (group) => setDialog({ kind: "group", group }),
    addChannel: (groupId) => setDialog({ kind: "channel", groupId }),
    deleteGroup: async (group) => {
      if (!(await askConfirm({ title: "Delete group", message: `Are you sure you want to delete the group "${group.name}"? Its channels stay and move out of the group.`, action: "Delete" }))) return;
      const res = await removeGroup(group.id).catch(() => null);
      if (res?.ok) {
        toast.success("Group deleted");
        router.refresh();
      } else toast.error(res?.error ?? "Could not delete the group.");
    },
  };

  // Everything below starts again from the server's data when it changes (a group or channel added, renamed, moved).
  const version = menus.map((m) => `${m.groups.map((g) => `${g.id}:${g.name}:${g.channels.map((c) => `${c.id}${c.name}${c.emoji}${c.imageUrl}${c.visibility}${c.feedOn}${c.messagesOn}`).join("|")}`).join(",")}~${m.ungrouped.map((c) => c.id + c.name).join(",")}`).join("//");
  const feedActive = pathname === basePath;
  const messagesActive = pathname.startsWith(`${basePath}/messages`);
  const reportsActive = pathname.startsWith(`${basePath}/reports`);
  // A message for this person: refresh the numbers (also now and then, in case the connection drops).
  useChatSignal(meId ? [userTopic(meId)] : [], () => router.refresh(), { everyMs: 45000 });

  return (
    <nav aria-label="Community">
      <button type="button" onClick={() => setMobileOpen((v) => !v)} aria-expanded={mobileOpen} className={cn("h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background text-[15px] font-semibold md:hidden", drawer ? "hidden" : "flex")}>
        <Menu className="h-5 w-5" aria-hidden /> Channels
      </button>

      <div className={cn(drawer ? "" : "mt-3 md:mt-0", !mobileOpen && !drawer && "hidden md:block")}>
        {canManage && (
          <button type="button" onClick={() => setDialog({ kind: "post" })} className="mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary text-base font-semibold text-white transition hover:bg-brand-700">
            <Plus className="h-5 w-5" aria-hidden /> Create
          </button>
        )}

        <Link href={basePath} aria-current={feedActive ? "page" : undefined} className={cn(row, "w-full flex-none", feedActive ? current : idle)}>
          <span className="flex h-6 w-6 items-center justify-center text-lg leading-none" aria-hidden>
            🧭
          </span>
          Feed
        </Link>

        <Link href={`${basePath}/messages`} aria-current={messagesActive ? "page" : undefined} className={cn(row, "w-full flex-none", messagesActive ? current : idle)}>
          <MessageCircle className="h-6 w-6 shrink-0" aria-hidden />
          <span className="flex-1">Messages</span>
          {unread.dm > 0 && <Badge n={unread.dm} />}
        </Link>

        {canManage && (
          <Link href={`${basePath}/reports`} aria-current={reportsActive ? "page" : undefined} className={cn(row, "w-full flex-none", reportsActive ? current : idle)}>
            <Flag className="h-6 w-6 shrink-0" aria-hidden />
            <span className="flex-1">Reports</span>
            {reports > 0 && <Badge n={reports} />}
          </Link>
        )}

        <div className="mt-2 border-t border-border pt-1">
          {menus.length === 0 || menus.every((m) => m.groups.length === 0 && m.ungrouped.length === 0) ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">{canManage ? "Start with a channel group, then add channels to it." : "No channels yet."}</p>
          ) : (
            menus.map((m) => (
              <MenuBlock
                key={`${m.creator?.id ?? "me"}-${version}`}
                block={m}
                heading={menus.length > 1 ? m.creator?.name : null}
                basePath={basePath}
                pathname={pathname}
                canManage={canManage}
                unread={unread}
                dialogs={dialogs}
              />
            ))
          )}
        </div>

        {canManage && (
          <div className="mt-2 space-y-0.5 border-t border-border pt-2">
            <button type="button" onClick={() => setDialog({ kind: "group", group: null })} className={cn(row, "w-full flex-none", idle)}>
              <Plus className="h-5 w-5 shrink-0" aria-hidden /> Add channel group
            </button>
          </div>
        )}
      </div>

      {canManage && (
        <>
          <GroupDialog open={dialog?.kind === "group"} onOpenChange={(o) => !o && closeDialog()} group={dialog?.kind === "group" ? dialog.group : null} />
          <ChannelDialog
            open={dialog?.kind === "channel"}
            onOpenChange={(o) => !o && closeDialog()}
            channel={null}
            groups={groups}
            courses={courses}
            defaultGroupId={dialog?.kind === "channel" ? dialog.groupId : ""}
          />
          <PostDialog open={dialog?.kind === "post"} onOpenChange={(o) => !o && closeDialog()} post={null} repostOf={null} creator={creator} courses={courses} channels={channels} defaultChannelId={inChannel} />
        </>
      )}
    </nav>
  );
}
