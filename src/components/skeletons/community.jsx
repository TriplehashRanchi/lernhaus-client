import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

// Grey placeholders for the community pages (feed, post, channel, chats), shared by the student (/learn) and creator
// (/dashboard) versions. They sit inside the community frame's <main>, so they only draw what goes in it.

// One post card: author row, caption lines, optional picture, the like / comment / view / share row.
function PostCardSkeleton({ lines = 2, image = false, comments = 0, width = 70 }) {
  return (
    <article className="rounded-2xl border border-border bg-background">
      <div className="flex items-start gap-3 px-4 pt-4 sm:px-5">
        <Skeleton className="size-11 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      </div>
      <div className="space-y-2.5 px-4 pb-1 pt-4 sm:px-5">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-4" style={{ width: i === lines - 1 ? `${width}%` : "100%" }} />
        ))}
        {image && <Skeleton className="mt-3 aspect-[4/3] w-full rounded-lg" />}
      </div>
      <div className="flex items-center gap-1 px-3 py-3 sm:px-4">
        <Skeleton className="mx-2 h-6 w-12" />
        <Skeleton className="mx-2 h-6 w-12" />
        <Skeleton className="mx-2 h-6 w-12" />
        <Skeleton className="ml-auto mr-2 h-6 w-16" />
      </div>
      {comments > 0 && <CommentsSkeleton count={comments} />}
    </article>
  );
}

// The open comment thread under a post: the comment box, then the comments.
function CommentsSkeleton({ count }) {
  return (
    <div className="border-t border-border px-4 pb-4 pt-4 sm:px-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 flex-1 rounded-full" />
        <Skeleton className="size-10 shrink-0 rounded-full" />
      </div>
      <ul className="mt-4 space-y-4">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="flex gap-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-16 rounded-2xl" style={{ width: `${55 + ((i * 17) % 30)}%` }} />
              <Skeleton className="ml-2 h-3 w-16" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The creator's "Share what's on your mind..." bar and the All / Pinned / Scheduled filters.
function PostBarSkeleton() {
  return (
    <>
      <div className="flex w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3.5">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <Skeleton className="h-5 flex-1" />
        <Skeleton className="size-6 shrink-0 rounded-full" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-14 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
    </>
  );
}

// The posts of a feed, of different lengths so the list does not look stamped.
function PostList({ count }) {
  const shapes = [
    { lines: 3, width: 60 },
    { lines: 2, image: true, width: 80 },
    { lines: 2, width: 45 },
    { lines: 3, width: 70 },
  ];
  return (
    <div className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <PostCardSkeleton key={i} {...shapes[i % shapes.length]} />
      ))}
    </div>
  );
}

// The feed page: "Feed" heading, then (creator) the post bar and filters, then posts.
//   creator: the creator's version, with the post bar and filters
export function CommunityFeedSkeleton({ creator = false }) {
  return (
    <Busy className="mx-auto max-w-2xl">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Feed</h1>
      <div className="space-y-4">
        {creator && <PostBarSkeleton />}
        <PostList count={creator ? 3 : 4} />
      </div>
    </Busy>
  );
}

// One post on its own page: "Back to community" and the post with its comments open.
export function CommunityPostSkeleton() {
  return (
    <Busy className="mx-auto max-w-2xl space-y-4">
      <span className="inline-flex items-center gap-2 text-sm font-medium text-brand-700">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to community
      </span>
      <PostCardSkeleton lines={3} image comments={3} />
    </Busy>
  );
}

// The head of a channel page: picture, name, who it is for, and the Feed / Messages tabs.
//   flush: the header sits at the very top of a chat page that fills the area
//   menu: the creator's three-dot menu
function ChannelHeaderSkeleton({ flush = false, menu = false, tabs = 2 }) {
  return (
    <header className={cn("shrink-0 border-b border-border bg-background px-4 sm:px-8", !flush && "-mx-4 -mt-6 sm:-mx-8 sm:-mt-8")}>
      <div className="flex items-start gap-4 pb-3 pt-5">
        <Skeleton className="size-14 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2.5 pt-1">
          <Skeleton className="h-7 w-52 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        {menu && <Skeleton className="size-10 shrink-0 rounded-full" />}
      </div>
      <div className="flex gap-6">
        {Array.from({ length: tabs }, (_, i) => (
          <div key={i} className="pb-3.5 pt-1.5">
            <Skeleton className={cn("h-5", i === 0 ? "w-10" : "w-20")} />
          </div>
        ))}
      </div>
    </header>
  );
}

// A channel's feed page: its header and tabs, then the posts (the creator's also has the post bar and filters).
export function CommunityChannelSkeleton({ creator = false }) {
  return (
    <Busy>
      <ChannelHeaderSkeleton menu={creator} />
      <div className="mx-auto mt-6 max-w-2xl space-y-4">
        {creator && <PostBarSkeleton />}
        <PostList count={creator ? 3 : 4} />
      </div>
    </Busy>
  );
}

// Chat bubbles, left aligned with an avatar and a name line like the chat room (a message is a grey block).
function MessagesSkeleton() {
  const rows = [
    { first: true, lines: [62] },
    { lines: [38] },
    { first: true, lines: [80, 46] },
    { first: true, lines: [30] },
    { lines: [55] },
    { first: true, lines: [70] },
    { first: true, lines: [48, 24] },
  ];
  return (
    <div className="min-h-0 flex-1 overflow-hidden px-4 py-4 sm:px-6">
      <div className="flex min-h-full flex-col justify-end">
        <div className="my-5 flex justify-center">
          <Skeleton className="h-8 w-28 rounded-full" />
        </div>
        {rows.map((row, i) => (
          <div key={i} className={cn("flex gap-3 px-2 py-1", row.first && "mt-2")}>
            <div className="w-10 shrink-0">{row.first && <Skeleton className="size-10 rounded-full" />}</div>
            <div className="min-w-0 flex-1 space-y-2">
              {row.first && <Skeleton className="h-4 w-36" />}
              {row.lines.map((w, j) => (
                <Skeleton key={j} className="h-4 max-w-full" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The box at the bottom of a chat: plus, the rounded text field with the emoji and send buttons.
// A student cannot write in a channel chat, so there it is the notice bar.
function ComposerSkeleton({ notice = false }) {
  if (notice) {
    return (
      <div className="flex shrink-0 items-center justify-center gap-3 border-t border-border px-4 py-4">
        <Skeleton className="size-5 shrink-0 rounded-full" />
        <Skeleton className="h-4 w-60 max-w-full" />
      </div>
    );
  }
  return (
    <div className="shrink-0 border-t border-border px-4 py-3 sm:px-5">
      <div className="flex items-end gap-3">
        <Skeleton className="h-8 w-8 shrink-0 self-center rounded-full" />
        <Skeleton className="h-11 flex-1 rounded-3xl" />
      </div>
    </div>
  );
}

// A channel's chat page: the channel header and tabs, the messages and the box. It fills the area.
export function CommunityChannelChatSkeleton({ creator = false }) {
  return (
    <Busy className="chat-page">
      <ChannelHeaderSkeleton flush menu={creator} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
        <MessagesSkeleton />
        <ComposerSkeleton notice={!creator} />
      </div>
    </Busy>
  );
}

// The left side of the messages page: "Messages" title (and the creator's "new message" button), search box,
// filter chips and the list of chats. On a phone it is hidden while a chat is open.
function InboxListSkeleton({ creator = false, hideOnPhone = false }) {
  return (
    <aside className={cn("flex w-full shrink-0 flex-col border-r border-border md:w-[24.5rem]", hideOnPhone && "hidden md:flex")}>
      <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
        <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
        {creator && <Skeleton className="size-10 rounded-lg" />}
      </div>
      <div className="px-5">
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
      <div className="flex gap-2 overflow-hidden px-5 py-3">
        {[12, 20, 24, 20].map((w, i) => (
          <Skeleton key={i} className="h-8 shrink-0 rounded-full" style={{ width: `${w * 0.25 + 1.5}rem` }} />
        ))}
      </div>
      <ul className="min-h-0 flex-1 overflow-hidden pb-3">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="flex items-center gap-3.5 px-5 py-3">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4" style={{ width: `${40 + ((i * 13) % 30)}%` }} />
                <Skeleton className="h-3.5 w-12" />
              </div>
              <Skeleton className="h-3.5" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

// The messages page with no chat open: the chat list, and on a wide screen the "Your messages" placeholder pane.
export function CommunityInboxSkeleton({ creator = false }) {
  return (
    <Busy className="chat-page chat-page-row">
      <InboxListSkeleton creator={creator} />
      <section className="hidden min-w-0 flex-1 flex-col items-center justify-center bg-surface px-6 text-center md:flex">
        <Skeleton className="size-16 rounded-2xl" />
        <p className="mt-6 text-2xl font-semibold tracking-tight">Your messages</p>
        <Skeleton className="mt-3 h-4 w-72 max-w-full" />
      </section>
    </Busy>
  );
}

// The messages page with a chat open (a direct message, or a channel's chat): the chat list on the left (hidden on
// a phone), and on the right the chat's header, messages and box.
export function CommunityThreadSkeleton({ creator = false, channel = false }) {
  return (
    <Busy className="chat-page chat-page-row">
      <InboxListSkeleton creator={creator} hideOnPhone />
      <section className="flex min-w-0 flex-1 flex-col bg-background">
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3.5 sm:px-6">
            <Skeleton className="size-9 rounded-full md:hidden" />
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-6 w-48 max-w-full" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <MessagesSkeleton />
          <ComposerSkeleton notice={channel && !creator} />
        </div>
      </section>
    </Busy>
  );
}
