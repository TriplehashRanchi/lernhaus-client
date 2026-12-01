"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Loader2, Trash2, Upload } from "lucide-react";
import { addLessonAttachment, createAttachmentUpload, removeLessonAttachment } from "@/app/dashboard/courses/actions";
import { ATTACHMENT_ACCEPT, ATTACHMENT_HINT, MAX_ATTACHMENTS, checkAttachment } from "@/lib/lesson-attachments";
import { formatBytes } from "@/lib/lesson-files";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

// A dark document with two lines of text on it.
function FileGlyph() {
  return (
    <span aria-hidden className="relative block h-10 w-8 shrink-0">
      <span className="absolute inset-0 bg-slate-700 [clip-path:polygon(0_0,66%_0,100%_26%,100%_100%,0_100%)]" />
      <span className="absolute right-0 top-0 h-[26%] w-[34%] bg-black/25 [clip-path:polygon(0_0,100%_100%,0_100%)]" />
      <span className="absolute inset-x-[22%] top-[46%] h-[7%] rounded-full bg-white" />
      <span className="absolute inset-x-[22%] top-[66%] h-[7%] rounded-full bg-white" />
    </span>
  );
}

// "sa-1.pdf" -> "PDF"
const kind = (name) => (/\.([A-Za-z0-9]{1,5})$/.exec(name)?.[1] ?? "file").toUpperCase();

// "Chapter resources" under a lesson's main content: extra files students can download (a workbook, project
// files...). Each file uploads straight to R2 and is attached the moment it finishes.
export function LessonAttachments({ lesson }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = lesson.attachments ?? [];
  const full = list.length >= MAX_ATTACHMENTS;
  const inputId = `att-${lesson.id}`;

  async function onFiles(e) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!files.length) return;
    setError("");
    setBusy(true);
    let added = 0;
    try {
      for (const file of files) {
        const problem = checkAttachment({ name: file.name, size: file.size });
        if (problem) throw new Error(`${file.name}: ${problem}`);
        const start = await createAttachmentUpload(lesson.id, { name: file.name, size: file.size });
        if (!start?.ok) throw new Error(start?.error ?? "Could not start the upload.");
        const put = await fetch(start.uploadUrl, { method: "PUT", body: file, headers: { "content-type": start.contentType } }).catch(() => null);
        if (!put?.ok) throw new Error(`${file.name}: the upload failed. Please try again.`);
        const done = await addLessonAttachment(lesson.id, { path: start.path, name: file.name });
        if (!done?.ok) throw new Error(done?.error ?? "Could not attach the file.");
        added++;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (added) {
        toast.success(added === 1 ? "File attached" : `${added} files attached`);
        router.refresh();
      }
    }
  }

  async function remove(a) {
    if (!(await askConfirm({ title: "Remove resource", message: `Are you sure you want to remove the resource "${a.name}"?`, action: "Remove" }))) return;
    setBusy(true);
    try {
      const res = await removeLessonAttachment(a.id);
      if (!res?.ok) throw new Error(res?.error ?? "Could not remove the file.");
      toast.success("File removed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 border-t border-slate-200 px-4 py-5 sm:px-6">
      <h3 className="text-lg font-semibold">Chapter resources</h3>

      {list.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className="flex min-w-0 items-center gap-4 rounded-xl bg-background px-4 py-3">
              <FileGlyph />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold">{a.name}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{kind(a.name)}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(a)}
                disabled={busy}
                aria-label={`Remove ${a.name}`}
                title="Remove"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 transition hover:bg-red-200 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div>
        <input id={inputId} ref={inputRef} type="file" multiple accept={ATTACHMENT_ACCEPT} onChange={onFiles} disabled={busy || full} className="sr-only" />
        <label
          htmlFor={inputId}
          className={cn(
            "inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700",
            (busy || full) && "pointer-events-none opacity-50"
          )}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
          {busy ? "Uploading…" : full ? `Limit of ${MAX_ATTACHMENTS} files reached` : "Upload resources"}
        </label>
        <p className="mt-2 text-xs text-muted-foreground">Files students can download from this lesson. {ATTACHMENT_HINT}</p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
