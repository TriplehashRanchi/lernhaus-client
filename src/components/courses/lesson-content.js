"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FileText,
  Headphones,
  ImageIcon,
  Link2,
  Loader2,
  PenLine,
  Play,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  attachLessonFile,
  createLessonUpload,
  deleteLesson,
  getLessonFileUrl,
  uploadLessonImage,
  removeLessonFile,
  saveLesson,
} from "@/app/dashboard/courses/actions";
import { Field, inputClass } from "@/components/form-field";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useRunner } from "@/components/courses/use-runner";
import { createClient } from "@/lib/supabase/client";
import { FILE_KINDS, LESSON_FILE_BUCKET, checkLessonFile, formatBytes, isFileKind } from "@/lib/lesson-files";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";

// The small icon shown next to a chapter title once it has content.
export const typeIcon = {
  VIDEO: Play,
  TEXT: FileText,
  LINK: Link2,
  AUDIO: Headphones,
  IMAGE: ImageIcon,
  PDF: FileText,
};

export function hasContent(lesson) {
  switch (lesson.type) {
    case "VIDEO":
      return Boolean(lesson.videoRef);
    case "TEXT":
      return Boolean(lesson.contentHtml?.trim());
    case "LINK":
      return Boolean(lesson.linkUrl);
    default:
      return Boolean(lesson.hasFile);
  }
}

// A coloured "file" with a folded corner, used for the content-type choices.
function FileTile({ color, children }) {
  return (
    <span className="relative block h-12 w-10">
      <span
        aria-hidden
        className="absolute inset-0 [clip-path:polygon(0_0,68%_0,100%_24%,100%_100%,0_100%)]"
        style={{ background: color }}
      />
      <span
        aria-hidden
        className="absolute right-0 top-0 h-[24%] w-[32%] bg-black/15 [clip-path:polygon(0_0,100%_100%,0_100%)]"
      />
      <span className="relative flex h-full w-full items-center justify-center">{children}</span>
    </span>
  );
}

// Only types that work today are offered. Uploading video to our own cloud arrives in M4
// and quizzes later; their tiles come back when they exist.
const CHOICES = [
  { id: "VIDEO", label: "Add Video Link", color: "#e05a7a", icon: <Play className="h-5 w-5 fill-white text-white" /> },
  { id: "AUDIO", label: "Add Audio File", color: "#ff9100", icon: <Headphones className="h-5 w-5 text-white" /> },
  { id: "IMAGE", label: "Add Image", color: "#1782a8", icon: <ImageIcon className="h-5 w-5 text-white" /> },
  { id: "PDF", label: "Add PDF File", color: "#e8272d", icon: <span className="text-[11px] font-extrabold text-white">PDF</span> },
  { id: "LINK", label: "Add Link", color: "#1e90ff", icon: <Link2 className="h-5 w-5 text-white" /> },
];

// Dark label with a little arrow, shown under a tile on hover or keyboard focus.
function Tooltip({ children }) {
  return (
    <span
      role="presentation"
      className="pointer-events-none absolute left-1/2 top-full z-20 mt-3 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2.5 text-base font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100"
    >
      <span aria-hidden className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-slate-900" />
      {children}
    </span>
  );
}

// "Select the main type of content" panel.
function ContentPicker({ onPick, onClose }) {
  return (
    <div className="relative px-4 pb-20 pt-6 text-center">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close content options"
        className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-black/5"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
      <p className="mx-auto max-w-md text-base font-medium">Select the main type of content.</p>
      <div role="group" aria-label="Content type" className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
        {CHOICES.map((c) => (
          <span key={c.id} className="group/tile relative">
            <button
              type="button"
              aria-label={c.label}
              onClick={() => onPick(c.id)}
              className="block rounded-md outline-none transition hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FileTile color={c.color}>{c.icon}</FileTile>
            </button>
            <Tooltip>{c.label}</Tooltip>
          </span>
        ))}
        <span aria-hidden className="hidden h-10 w-px bg-slate-300 sm:block" />
        <span className="group/tile relative">
          <button
            type="button"
            aria-label="Add Text"
            onClick={() => onPick("TEXT")}
            className="block rounded-md text-slate-900 outline-none transition hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <PenLine className="h-11 w-11" strokeWidth={1.6} />
          </button>
          <Tooltip>Add Text</Tooltip>
        </span>
      </div>
    </div>
  );
}

// Audio, image or PDF: upload straight to private Storage, then attach to the lesson.
function FileContent({ lesson, kind }) {
  const router = useRouter();
  const rules = FILE_KINDS[kind];
  const current = lesson.hasFile && lesson.type === kind;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!current) return;
    let live = true;
    getLessonFileUrl(lesson.id)
      .then((res) => live && setUrl(res?.ok ? res.url : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current, lesson.id, lesson.fileName]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    const problem = checkLessonFile(kind, { size: file.size, mime: file.type });
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const start = await createLessonUpload(lesson.id, { kind, name: file.name, size: file.size, mime: file.type });
      if (!start?.ok) throw new Error(start?.error ?? "Could not start the upload.");
      const { error: uploadError } = await createClient()
        .storage.from(LESSON_FILE_BUCKET)
        .uploadToSignedUrl(start.path, start.token, file, { contentType: file.type });
      if (uploadError) throw new Error("The upload failed. Please try again.");
      const done = await attachLessonFile(lesson.id, { path: start.path, kind });
      if (!done?.ok) throw new Error(done?.error ?? "Could not attach the file.");
      toast.success(`${rules.label} uploaded`);
      setUrl(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Remove this file from the lesson?")) return;
    setBusy(true);
    try {
      const res = await removeLessonFile(lesson.id);
      if (!res?.ok) throw new Error(res?.error ?? "Could not remove the file.");
      setUrl(null);
      toast.success("File removed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the file.");
    } finally {
      setBusy(false);
    }
  }

  const inputId = `file-${lesson.id}-${kind}`;
  return (
    <Field label={`${rules.label} file`} htmlFor={inputId} hint={rules.hint} error={error}>
      <input id={inputId} ref={inputRef} type="file" accept={rules.accept} onChange={onFile} disabled={busy} className="sr-only" />
      {current ? (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1 truncate font-medium">{lesson.fileName}</span>
            <span className="text-xs text-muted-foreground">{formatBytes(lesson.fileSize)}</span>
            <label htmlFor={inputId} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", busy && "pointer-events-none opacity-50")}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />} Replace
            </label>
            <Button type="button" variant="ghost" size="lg" onClick={remove} disabled={busy}>
              <Trash2 aria-hidden /> Remove
            </Button>
          </div>
          {url && kind === "IMAGE" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={lesson.fileName ?? "Lesson image"} className="max-h-64 rounded-lg border border-border bg-background object-contain" />
          )}
          {url && kind === "AUDIO" && <audio controls src={url} className="w-full" />}
          {url && kind === "PDF" && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand-600 hover:underline">
              Open PDF in a new tab
            </a>
          )}
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm hover:bg-muted",
            busy && "pointer-events-none opacity-60"
          )}
        >
          {busy ? <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden /> : <Upload className="h-6 w-6 text-brand-600" aria-hidden />}
          <span className="font-medium">{busy ? "Uploading…" : `Choose ${rules.label.toLowerCase()} file`}</span>
        </label>
      )}
    </Field>
  );
}

// The body of an opened chapter: the type picker, or the editor for the chosen type.
export function LessonBody({ lesson, onClose }) {
  const { run, pending } = useRunner();
  const [type, setType] = useState(hasContent(lesson) ? lesson.type : null);
  const [videoUrl, setVideoUrl] = useState(videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "");
  const [linkUrl, setLinkUrl] = useState(lesson.linkUrl ?? "");
  const [contentHtml, setContentHtml] = useState(lesson.contentHtml ?? "");
  const [errors, setErrors] = useState({});
  const id = lesson.id;

  if (type === null) return <ContentPicker onPick={setType} onClose={onClose} />;

  function save() {
    setErrors({});
    run(
      async () => {
        const res = await saveLesson(id, { title: lesson.title, type, videoUrl, linkUrl, contentHtml });
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        return res;
      },
      { success: "Lesson saved" }
    );
  }

  async function uploadImage(file) {
    const fd = new FormData();
    fd.set("image", file);
    const res = await uploadLessonImage(fd);
    if (!res?.ok) throw new Error(res?.error ?? "Could not upload the image.");
    return res.url;
  }

  const label = { VIDEO: "Video link", TEXT: "Text", LINK: "Link", AUDIO: "Audio", IMAGE: "Image", PDF: "PDF" }[type];

  return (
    <div className="space-y-5 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Main content: <span className="font-semibold text-foreground">{label}</span>
        </p>
        <button type="button" onClick={() => setType(null)} className="text-sm font-medium text-sky-600 hover:text-sky-700">
          Change content type
        </button>
      </div>

      {type === "VIDEO" && (
        <Field
          label="Video link"
          htmlFor={`v-${id}`}
          hint="Paste a YouTube or Vimeo link. Uploading videos directly comes later."
          error={errors.videoUrl}
        >
          <input
            id={`v-${id}`}
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={Boolean(errors.videoUrl)}
            className={cn(inputClass, "bg-background")}
          />
        </Field>
      )}
      {type === "LINK" && (
        <Field label="Link address" htmlFor={`l-${id}`} error={errors.linkUrl}>
          <input
            id={`l-${id}`}
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com/resource"
            aria-invalid={Boolean(errors.linkUrl)}
            className={cn(inputClass, "bg-background")}
          />
        </Field>
      )}
      {isFileKind(type) && <FileContent lesson={lesson} kind={type} />}

      <Field
        label={type === "TEXT" ? "Lesson text" : "Notes (optional)"}
        htmlFor={`m-${id}`}
        error={errors.contentHtml}
      >
        <RichTextEditor
          id={`m-${id}`}
          label={type === "TEXT" ? "Lesson text" : "Notes"}
          value={contentHtml}
          onChange={setContentHtml}
          placeholder="Type something here…"
          underline={false}
          emoji
          onImageUpload={uploadImage}
          minHeight={type === "TEXT" ? "min-h-56" : "min-h-28"}
          invalid={Boolean(errors.contentHtml)}
        />
      </Field>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save lesson"}
        </Button>
        <Button variant="ghost" size="lg" onClick={onClose} disabled={pending}>
          Close
        </Button>
        <Button
          variant="destructive"
          size="lg"
          disabled={pending}
          className="ml-auto"
          onClick={() => {
            if (window.confirm(`Delete lesson "${lesson.title}"?`)) {
              run(() => deleteLesson(id), { success: "Lesson deleted", onDone: onClose });
            }
          }}
        >
          <Trash2 aria-hidden /> Delete
        </Button>
      </div>
    </div>
  );
}
