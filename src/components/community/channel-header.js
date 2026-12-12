"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Eye, EyeOff, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { changeChannelVisibility, removeChannel } from "@/app/dashboard/community/channel-actions";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { ChannelDialog } from "@/components/community/channel-dialogs";
import { ChannelInfoDrawer } from "@/components/community/channel-info";
import { useCommunity } from "@/components/community/community-data";
import { MenuToggle } from "@/components/learn/community-frame";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "For every student" or "For the students of 2 courses".
function describe({ all, courseIds }) {
  return all ? "For every student" : `For the students of ${plural(courseIds.length, "course")}`;
}

// The top of a channel's page: its picture and name, who it is for, and (for the creator) the menu to edit,
// show or hide, and delete it.
//   flush: the header sits at the very top of a page that fills the area (no page padding to take back).
export function ChannelHeader({ channel, flush = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const { canManage, basePath, groups, courses } = useCommunity();
  const [editing, setEditing] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const closeInfo = useCallback(() => setInfoOpen(false), []);
  const hidden = channel.visibility === "HIDDEN";

  async function toggleVisibility() {
    const res = await changeChannelVisibility(channel.id, hidden ? "VISIBLE" : "HIDDEN").catch(() => null);
    if (res?.ok) {
      toast.success(hidden ? "Channel is now visible to its members" : "Channel is now hidden");
      router.refresh();
    } else toast.error(res?.error ?? "Could not change the channel.");
  }

  async function remove() {
    if (!(await askConfirm({ title: "Delete channel", message: `Are you sure you want to delete "${channel.name}"? All of its posts, comments and likes are deleted with it.`, action: "Delete" }))) return;
    const res = await removeChannel(channel.id).catch(() => null);
    if (res?.ok) {
      toast.success("Channel deleted");
      router.push(basePath);
      router.refresh();
    } else toast.error(res?.error ?? "Could not delete the channel.");
  }

  return (
    <header className={cn("shrink-0 border-b border-border bg-background px-4 sm:px-8", !flush && "-mx-4 -mt-6 sm:-mx-8 sm:-mt-8")}>
      <div className="flex items-center gap-3 pb-2 pt-3 sm:items-start sm:gap-4 sm:pb-3 sm:pt-5">
      <MenuToggle />
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-2xl leading-none sm:h-14 sm:w-14 sm:text-3xl" aria-hidden>
        {channel.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={channel.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          channel.emoji || "💬"
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="break-words text-xl font-semibold tracking-tight sm:text-2xl">{channel.name}</h1>
          {canManage && hidden && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <EyeOff className="h-3.5 w-3.5" aria-hidden /> Hidden
            </span>
          )}
        </div>
        <button type="button" onClick={() => setInfoOpen(true)} className="mt-0.5 text-left text-sm text-muted-foreground hover:text-foreground hover:underline max-sm:block max-sm:w-full max-sm:truncate max-sm:text-[13px]">
          {canManage ? describe(channel.audience) : `By ${channel.creatorName}`}. Click here for channel info
        </button>
      </div>

      {canManage && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Channel options" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 outline-none hover:bg-muted">
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 p-1.5">
              <DropdownMenuItem onClick={() => setEditing(true)} className="gap-2.5 px-3 py-2.5 text-[15px]">
                <Pencil className="h-4 w-4" aria-hidden /> Edit channel
              </DropdownMenuItem>
              <DropdownMenuItem onClick={toggleVisibility} className="gap-2.5 px-3 py-2.5 text-[15px]">
                {hidden ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                {hidden ? "Make visible" : "Hide channel"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={remove} className="gap-2.5 px-3 py-2.5 text-[15px] text-destructive">
                <Trash2 className="h-4 w-4" aria-hidden /> Delete channel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ChannelDialog open={editing} onOpenChange={setEditing} channel={channel} groups={groups} courses={courses} />
        </>
      )}
      </div>

      {/* The channel's tabs: the feed and/or the chat, as the channel has them. */}
      <nav aria-label="Channel sections" className="flex gap-6">
        {[channel.feedOn && { href: `${basePath}/c/${channel.id}`, label: "Feed" }, channel.messagesOn && { href: `${basePath}/c/${channel.id}/messages`, label: "Messages" }]
          .filter(Boolean)
          .map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link key={label} href={href} aria-current={active ? "page" : undefined} className={cn("-mb-px inline-block border-b-[3px] pb-2.5 pt-1 text-[15px] font-semibold transition", active ? "border-brand-600 text-brand-700" : "border-transparent text-muted-foreground hover:text-foreground")}>
                {label}
              </Link>
            );
          })}
      </nav>
      {infoOpen && (
        <ChannelInfoDrawer
          channel={channel}
          canManage={canManage}
          onClose={closeInfo}
          onEdit={() => {
            setInfoOpen(false);
            setEditing(true);
          }}
        />
      )}
    </header>
  );
}
