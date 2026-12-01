"use client";

import { cn } from "@/lib/utils";

// Used by the video upload, by the audio, image and PDF uploads and while a link is saved, so they
// look the same.

export const extension = (name) => (name?.includes(".") ? name.split(".").pop().toUpperCase() : "");

// The ring that fills up while a file is being sent. Without a `percent` it just turns, for work that
// cannot tell how far it has got.
function Ring({ percent }) {
  const turning = percent === undefined;
  return (
    <span role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={turning ? "Saving" : "Upload progress"} className={cn("block h-14 w-14 shrink-0", turning && "animate-spin")}>
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3" className="stroke-slate-200" />
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3" strokeLinecap="round" pathLength="100" strokeDasharray={`${turning ? 25 : percent} 100`} className="stroke-green-600 transition-all" />
      </svg>
    </span>
  );
}

// One white card for a file: its name, a line of facts, and what can be done with it.
export function FileCard({ preview, title, facts, note, failed, children }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl bg-background px-5 py-4">
      {preview}
      <div className="min-w-0 flex-1">
        <p className="break-all text-base font-medium">{title}</p>
        <p className={cn("mt-1.5 text-sm uppercase text-muted-foreground", failed && "text-destructive")}>{facts.filter(Boolean).join(" • ")}</p>
        {note && <p className={cn("mt-1 text-sm text-muted-foreground", failed && "text-destructive")}>{note}</p>}
      </div>
      {children}
    </div>
  );
}

// The card shown while something without a file, such as a link, is being saved.
export function SavingCard({ title, kind }) {
  return (
    <FileCard title={title} facts={[kind, "Saving"]}>
      <Ring />
    </FileCard>
  );
}

// The card shown while a file is on its way. `onCancel` is left out when it can no longer be stopped.
export function UploadingCard({ name, size, percent, onCancel }) {
  return (
    <FileCard title={name} facts={[extension(name), size, "Uploading"]} note="Keep this chapter open until the upload finishes.">
      <Ring percent={percent} />
      {onCancel && (
        <button type="button" onClick={onCancel} className="text-sm font-medium text-destructive hover:underline">
          Cancel
        </button>
      )}
    </FileCard>
  );
}
