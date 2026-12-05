"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Plus, X } from "lucide-react";
import { toast } from "@/components/toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";

// Pieces shared by the student's QnA tab and the creator's side panel.

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function Person({ author, className }) {
  return (
    <Avatar className={cn("size-10", className)}>
      {author.avatarUrl && <AvatarImage src={author.avatarUrl} alt="" />}
      <AvatarFallback className="bg-brand-100 text-sm font-semibold text-brand-700">{initials(author.name)}</AvatarFallback>
    </Avatar>
  );
}

// team: a reply by someone on the creator's team, not the creator.
export function CreatorBadge({ team = false }) {
  return <span className="rounded-md bg-slate-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-300">{team ? "Team" : "Creator"}</span>;
}

export function AnsweredBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-green-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
      <CircleCheck className="h-3.5 w-3.5" aria-hidden /> Answered
    </span>
  );
}

// The text and picture of a question or reply. `html` was cleaned on the server.
export function Message({ html, imageUrl }) {
  return (
    <>
      {html && <div className="rich-text mt-2 [overflow-wrap:anywhere] text-[15px] leading-relaxed text-slate-800" dangerouslySetInnerHTML={{ __html: html }} />}
      {imageUrl && (
        <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="Attached picture" className="max-h-72 max-w-full rounded-lg border border-border object-contain" />
        </a>
      )}
    </>
  );
}

// The one picture that can go with a question or reply. A large one is made smaller first.
//   const picture = useAttachment();  picture.choose(file)  picture.file  picture.preview  picture.clear()
export function useAttachment() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function clear() {
    setFile(null);
    setPreview(null);
  }

  async function choose(chosen) {
    if (!chosen) return;
    setPreparing(true);
    try {
      const ready = await shrinkImage(chosen);
      setFile(ready);
      setPreview(URL.createObjectURL(ready));
    } catch {
      toast.error(`Could not use ${chosen.name}. Try another picture.`);
    } finally {
      setPreparing(false);
    }
  }

  return { file, preview, preparing, choose, clear };
}

// A button that opens the file window. The other props go to the button.
export function PictureButton({ picture, children, ...button }) {
  const input = useRef(null);
  return (
    <span className="relative inline-block">
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a picture"
        onChange={(e) => {
          picture.choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button type="button" onClick={() => input.current?.click()} {...button}>
        {children}
      </button>
    </span>
  );
}

export function Chosen({ picture, className }) {
  return (
    <span className={cn("relative block h-32 w-32 overflow-hidden rounded-xl border border-border", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture.preview} alt="Chosen picture" className="h-full w-full object-cover" />
      <button type="button" onClick={picture.clear} aria-label="Remove picture" className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}

// The dashed "+ Upload" square.
export function UploadSquare({ picture }) {
  if (picture.preview) return <Chosen picture={picture} />;
  return (
    <PictureButton picture={picture} disabled={picture.preparing} className="flex h-32 w-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-base outline-none transition hover:border-brand-500 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60">
      <Plus className="h-5 w-5" aria-hidden />
      {picture.preparing ? "Adding…" : "Upload"}
    </PictureButton>
  );
}

// Shown while questions are being fetched, in the middle of the space they will fill.
export function Loading() {
  return (
    <div className="flex w-full items-center justify-center py-14" aria-busy="true">
      <Spinner size={48} />
    </div>
  );
}

// Page numbers under a list.
export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const button = "flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 text-sm font-semibold transition disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={cn(button, "border-border hover:bg-muted")}>
        ‹
      </button>
      <span className={cn(button, "border-brand-600 text-brand-700")}>
        {page}
        <span className="sr-only"> of {pages}</span>
      </span>
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className={cn(button, "border-border hover:bg-muted")}>
        ›
      </button>
    </nav>
  );
}
