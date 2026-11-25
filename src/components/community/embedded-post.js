import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ExpandableText } from "@/components/community/expandable-text";
import { timeAgo } from "@/lib/community-text";
import { cn } from "@/lib/utils";

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// The original post shown inside a repost: a bordered card with the author, the text (cut after a few
// lines, with "See more") and the pictures. The author line opens the original post's own page. `href` is
// that page for whoever is looking; without it (inside the Repost window) the card is only a preview.
//   repost: { id, body, publishAt, images, author: { name, avatarUrl } } or { missing: true }
export function EmbeddedPost({ repost, href }) {
  if (repost.missing) {
    return <p className="mt-3 rounded-xl border border-dashed border-border bg-slate-50 px-4 py-5 text-sm text-muted-foreground">The original post is no longer available.</p>;
  }

  const head = (
    <span className="flex items-center gap-3">
      <Avatar className="size-9 shrink-0">
        {repost.author.avatarUrl && <AvatarImage src={repost.author.avatarUrl} alt="" />}
        <AvatarFallback className="bg-brand-100 text-xs font-semibold text-brand-700">{initials(repost.author.name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold leading-tight">{repost.author.name}</span>
        <span className="block text-xs text-muted-foreground" suppressHydrationWarning>
          {timeAgo(repost.publishAt)}
        </span>
      </span>
    </span>
  );

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-background">
      {/* The name opens the original post. The text has its own "See more", so it is not inside the link. */}
      {href ? (
        <Link href={href} className="block px-4 pt-3.5 transition hover:bg-slate-50">
          {head}
        </Link>
      ) : (
        <div className="px-4 pt-3.5">{head}</div>
      )}
      {repost.body && <ExpandableText text={repost.body} className="whitespace-pre-wrap break-words px-4 pt-2 text-[15px] leading-relaxed" />}
      {repost.images.length > 0 && (
        <div className={cn("mt-3 grid gap-1", repost.images.length > 1 && "grid-cols-2")}>
          {repost.images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.id} src={img.url} alt="" className={cn("w-full bg-slate-100 object-cover", repost.images.length === 1 ? "max-h-96 object-contain" : "aspect-[4/3]", repost.images.length === 3 && i === 0 && "col-span-2")} />
          ))}
        </div>
      )}
      {repost.images.length === 0 && <div className="h-3.5" />}
    </div>
  );
}
