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
  Pencil,
  PenLine,
  Play,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  attachLessonFile,
  createLessonUpload,
  getLessonFileUrl,
  uploadLessonImage,
  removeLessonFile,
  saveLesson,
} from "@/app/dashboard/courses/actions";
import { Field, inputClass } from "@/components/form-field";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useRunner } from "@/components/courses/use-runner";
import { LessonAttachments } from "@/components/courses/lesson-attachments";
import { VideoUpload } from "@/components/courses/video-upload";
import { FILE_KINDS, checkLessonFile, formatBytes, isFileKind } from "@/lib/lesson-files";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";

const TYPE_ICONS = {
  VIDEO: Play,
  TEXT: FileText,
  LINK: Link2,
  AUDIO: Headphones,
  IMAGE: ImageIcon,
  PDF: FileText,
};

// The small icon shown next to a chapter title: a plain document until it has content,
// then a filled circle for the content type.
export function TypeBadge({ lesson }) {
  if (!hasContent(lesson)) return <FileText className="h-4 w-4 shrink-0 text-slate-700" aria-hidden />;
  const Icon = TYPE_ICONS[lesson.type] ?? FileText;
  return (
    <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-700">
      <Icon className={cn("h-3 w-3 text-white", lesson.type === "VIDEO" && "ml-px fill-white")} />
    </span>
  );
}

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
  { id: "VIDEO", label: "Add Video", color: "#e05a7a", icon: <Play className="h-5 w-5 fill-white text-white" /> },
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
      const put = await fetch(start.uploadUrl, { method: "PUT", body: file, headers: { "content-type": file.type } }).catch(() => null);
      if (!put?.ok) throw new Error("The upload failed. Please try again.");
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

function plainText(html) {
  return String(html ?? "")
    .replace(/<img\b[^>]*>/gi, " [image] ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// What the summary card shows for a chapter that already has content.
function summarize(lesson) {
  switch (lesson.type) {
    case "VIDEO":
      if (lesson.videoProvider === "BUNNY_STREAM") {
        const state = { READY: "Ready", FAILED: "Failed", UPLOADING: "Upload not finished" }[lesson.videoStatus] ?? "Processing";
        return { primary: lesson.fileName ?? "Uploaded video", meta: `Uploaded video • ${state}` };
      }
      return {
        primary: videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "Video",
        meta: lesson.videoProvider === "VIMEO" ? "Vimeo video" : "YouTube video",
      };
    case "LINK":
      return { primary: lesson.linkUrl, meta: "Link" };
    case "TEXT": {
      const text = plainText(lesson.contentHtml);
      const words = text ? text.split(" ").length : 0;
      return { primary: text.length > 110 ? text.slice(0, 110) + "…" : text, meta: `Text • ${words} ${words === 1 ? "word" : "words"}` };
    }
    default: {
      const ext = (lesson.fileName?.split(".").pop() ?? lesson.fileMime?.split("/").pop() ?? "").toUpperCase();
      return { primary: lesson.fileName, meta: [ext, formatBytes(lesson.fileSize)].filter(Boolean).join(" • ") };
    }
  }
}

function SummaryCard({ lesson, onEdit }) {
  const { primary, meta } = summarize(lesson);
  return (
    <div className="px-6 py-6 sm:px-10">
      <div className="flex items-center gap-4 rounded-xl bg-background px-5 py-4 shadow-sm">
        <div className="min-w-0 flex-1">
          <p className="break-words text-base font-medium">{primary}</p>
          {meta && <p className="mt-1.5 text-sm text-muted-foreground">{meta}</p>}
        </div>
        <button
          type="button"
          aria-label="Edit content"
          title="Edit content"
          onClick={onEdit}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

// The body of an opened chapter:
//   pick  - choose the main type of content
//   edit  - fill in that type (video link, link, text, or a file upload)
//   view  - a summary card with a pencil, once the chapter has content
export function LessonBody({ lesson, onClose }) {
  const { run, pending } = useRunner();
  const [mode, setMode] = useState(hasContent(lesson) ? "view" : "pick");
  const [type, setType] = useState(lesson.type);
  const [videoUrl, setVideoUrl] = useState(videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "");
  const [linkUrl, setLinkUrl] = useState(lesson.linkUrl ?? "");
  const [contentHtml, setContentHtml] = useState(lesson.contentHtml ?? "");
  const [errors, setErrors] = useState({});
  const id = lesson.id;
  const saved = hasContent(lesson);

  // Right after Save the page data is still refreshing; show a short placeholder, not an empty card.
  if (mode === "view" && !saved) {
    return (
      <p className="flex items-center gap-2 px-6 py-6 text-sm text-muted-foreground sm:px-10">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…
      </p>
    );
  }
  if (mode === "view") {
    return (
      <>
        <SummaryCard
          lesson={lesson}
          onEdit={() => {
            setType(lesson.type);
            setVideoUrl(videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "");
            setLinkUrl(lesson.linkUrl ?? "");
            setContentHtml(lesson.contentHtml ?? "");
            setErrors({});
            setMode("edit");
          }}
        />
        <LessonAttachments lesson={lesson} />
      </>
    );
  }
  if (mode === "pick") {
    return (
      <ContentPicker
        onPick={(kind) => {
          setType(kind);
          setMode("edit");
        }}
        onClose={saved ? () => setMode("view") : onClose}
      />
    );
  }

  function save() {
    setErrors({});
    run(
      async () => {
        const res = await saveLesson(id, { title: lesson.title, type, videoUrl, linkUrl, contentHtml });
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        return res;
      },
      { success: "Content saved", onDone: () => setMode("view") }
    );
  }

  async function uploadImage(file) {
    const fd = new FormData();
    fd.set("image", file);
    const res = await uploadLessonImage(fd);
    if (!res?.ok) throw new Error(res?.error ?? "Could not upload the image.");
    return res.url;
  }

  const label = { VIDEO: "Video", TEXT: "Text", LINK: "Link", AUDIO: "Audio", IMAGE: "Image", PDF: "PDF" }[type];
  // Uploaded files are attached the moment they finish uploading, so a file type has nothing to Save.
  const isFile = isFileKind(type);
  const fileReady = isFile && lesson.hasFile && lesson.type === type;

  return (
    <div className="space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Main content: <span className="font-semibold text-foreground">{label}</span>
        </p>
        <button type="button" onClick={() => setMode("pick")} className="text-sm font-medium text-sky-600 hover:text-sky-700">
          Change content type
        </button>
      </div>

      {type === "VIDEO" && <VideoUpload lesson={lesson} />}
      {type === "VIDEO" && lesson.videoProvider !== "BUNNY_STREAM" && (
        <Field
          label="Or paste a video link"
          htmlFor={`v-${id}`}
          hint="A YouTube or Vimeo link."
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
      {isFile && <FileContent lesson={lesson} kind={type} />}
      {type === "TEXT" && (
        <Field label="Lesson text" htmlFor={`m-${id}`} error={errors.contentHtml}>
          <RichTextEditor
            id={`m-${id}`}
            label="Lesson text"
            value={contentHtml}
            onChange={setContentHtml}
            placeholder="Type something here…"
            underline={false}
            emoji
            onImageUpload={uploadImage}
            minHeight="min-h-56"
            invalid={Boolean(errors.contentHtml)}
          />
        </Field>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {isFile ? (
          <Button size="lg" onClick={() => setMode(fileReady ? "view" : "pick")}>
            Done
          </Button>
        ) : (
          <>
            <Button size="lg" onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setMode(saved ? "view" : "pick")} disabled={pending}>
              Cancel
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
