"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, Paperclip, Trash2 } from "lucide-react";
import { attachLeadFile, createLeadFileUpload, deleteLeadFile } from "@/app/dashboard/leads/actions";
import { askConfirm } from "@/components/confirm";
import { useRunner } from "@/components/courses/use-runner";
import { toast } from "@/components/toast";
import { CHAT_AUDIO_ACCEPT, CHAT_DOCUMENT_ACCEPT, CHAT_IMAGE_ACCEPT, CHAT_VIDEO_ACCEPT, checkChatFile, fileSize, isImageMime } from "@/lib/chat-constants";
import { cn } from "@/lib/utils";

const ACCEPT = [CHAT_DOCUMENT_ACCEPT, CHAT_IMAGE_ACCEPT, CHAT_AUDIO_ACCEPT, CHAT_VIDEO_ACCEPT].join(",");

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

// The Files tab of a lead's drawer: add files (they go straight to storage), open them, and (owner and admins) remove them.
// `files` come ready to show from the page: { id, name, size, mime, byName, when, url }.
export function LeadFiles({ id, files, canDelete }) {
  const { run, pending } = useRunner();
  const input = useRef(null);
  const [progress, setProgress] = useState(null); // 0..1 while a file is going up
  const busy = progress !== null;
  const router = useRouter();

  async function add(list) {
    for (const file of list) {
      const problem = checkChatFile({ name: file.name, size: file.size });
      if (problem) {
        toast.error(`${file.name}: ${problem}`);
        continue;
      }
      try {
        const up = await createLeadFileUpload(id, { name: file.name, size: file.size });
        if (!up?.ok) {
          toast.error(up?.error ?? "Could not start the upload.");
          break;
        }
        setProgress(0);
        await upload(up.uploadUrl, up.contentType, file, setProgress);
        const done = await attachLeadFile(id, { path: up.path, name: file.name });
        if (!done?.ok) {
          toast.error(done?.error ?? "Could not save the file.");
          break;
        }
        toast.success(`${file.name} added`);
      } catch {
        toast.error("Network problem. The file was not added.");
        break;
      }
    }
    setProgress(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <section aria-label="Files" className="space-y-4">
      <input ref={input} id={`lead-files-${id}`} type="file" multiple accept={ACCEPT} onChange={(e) => add([...(e.target.files ?? [])])} className="sr-only" />
      <label
        htmlFor={`lead-files-${id}`}
        className={cn("flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-border px-6 py-7 text-center transition hover:border-slate-300 hover:bg-muted/40", busy && "pointer-events-none opacity-70")}
      >
        <span className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
          <Paperclip className="h-5 w-5" aria-hidden />
        </span>
        <span className="mt-1 text-base font-semibold">{busy ? `Uploading… ${Math.round(progress * 100)}%` : "Add files"}</span>
        <span className="text-sm text-muted-foreground">PDF, Word, Excel, pictures and more, up to 25 MB each</span>
      </label>

      {files.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">No files yet.</p>
      ) : (
        <ul aria-label="Files of this lead" className="divide-y divide-border rounded-xl border border-border">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                {isImageMime(f.mime) ? <ImageIcon className="h-5 w-5" aria-hidden /> : <FileText className="h-5 w-5" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-semibold hover:underline">{f.name}</a>
                ) : (
                  <span className="block truncate text-sm font-semibold">{f.name}</span>
                )}
                <p className="truncate text-xs text-muted-foreground">
                  {fileSize(f.size)}
                  {f.byName && ` · ${f.byName}`} · {f.when}
                </p>
              </div>
              {canDelete && (
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Delete ${f.name}`}
                  onClick={async () => {
                    if (await askConfirm({ title: "Delete file", message: `Delete ${f.name}? This cannot be undone.` })) run(() => deleteLeadFile(f.id), { success: "File deleted" });
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-destructive hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
