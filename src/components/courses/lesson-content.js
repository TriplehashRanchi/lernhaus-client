"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import {
  ClipboardList,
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
  checkLessonVideo,
  createLessonUpload,
  getLessonFileUrl,
  uploadLessonImage,
  removeLessonFile,
  saveLesson,
} from "@/app/dashboard/courses/actions";
import { createAssignment } from "@/app/assignments/actions";
import { Field, inputClass } from "@/components/form-field";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { useRunner } from "@/components/courses/use-runner";
import { LessonAttachments } from "@/components/courses/lesson-attachments";
import { LessonDescription } from "@/components/courses/lesson-description";
import { VideoUpload } from "@/components/courses/video-upload";
import { FileCard, SavingCard, UploadingCard, extension } from "@/components/courses/upload-card";
import { FILE_KINDS, checkLessonFile, formatBytes, isFileKind } from "@/lib/lesson-files";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

const TYPE_ICONS = {
  VIDEO: Play,
  TEXT: FileText,
  LINK: Link2,
  AUDIO: Headphones,
  IMAGE: ImageIcon,
  PDF: FileText,
  ASSIGNMENT: ClipboardList,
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
    case "ASSIGNMENT":
      return Boolean(lesson.assignment);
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

const CHOICES = [
  { id: "VIDEO", label: "Add Video", color: "#e05a7a", icon: <Play className="h-5 w-5 fill-white text-white" /> },
  { id: "AUDIO", label: "Add Audio File", color: "#ff9100", icon: <Headphones className="h-5 w-5 text-white" /> },
  { id: "IMAGE", label: "Add Image", color: "#1782a8", icon: <ImageIcon className="h-5 w-5 text-white" /> },
  { id: "PDF", label: "Add PDF File", color: "#e8272d", icon: <span className="text-[11px] font-extrabold text-white">PDF</span> },
  { id: "LINK", label: "Add Link", color: "#1e90ff", icon: <Link2 className="h-5 w-5 text-white" /> },
  { id: "ASSIGNMENT", label: "Add Assignment", color: "#7c3aed", icon: <ClipboardList className="h-5 w-5 text-white" /> },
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

// Sends a file to its one-file upload address, telling how far it has got. `fetch` cannot do that.
function putFile(url, file, onProgress) {
  const request = new XMLHttpRequest();
  const done = new Promise((resolve) => {
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.floor((e.loaded / e.total) * 100));
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = request.onabort = () => resolve(false);
    request.open("PUT", url);
    request.setRequestHeader("content-type", file.type);
    request.send(file);
  });
  return { done, abort: () => request.abort() };
}

// Audio, image or PDF: upload straight to private Storage, then attach to the lesson.
// `onUploaded` is called once the lesson has the new file.
function FileContent({ lesson, kind, onSending, onUploaded }) {
  const router = useRouter();
  const rules = FILE_KINDS[kind];
  const current = lesson.hasFile && lesson.type === kind;
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(null); // { name, size, percent } while a file is being sent
  const [error, setError] = useState("");
  const [url, setUrl] = useState(null);
  const inputRef = useRef(null);
  const job = useRef(null); // the running upload, while it can still be cancelled
  const isSending = sending !== null;

  // An audio file or PDF needs an address to play or open it; an image is shown by its preview.
  const needsUrl = current && kind !== "IMAGE";
  useEffect(() => {
    if (!needsUrl) return;
    let live = true;
    getLessonFileUrl(lesson.id)
      .then((res) => live && setUrl(res?.ok ? res.url : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [needsUrl, lesson.id, lesson.fileName]);

  // Leaving the page would cancel a running upload.
  useEffect(() => {
    if (!isSending) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isSending]);

  function stopSending() {
    job.current = null;
    setSending(null);
    onSending(false);
  }

  // The lesson keeps its old file until the new one has fully arrived, so cancelling loses nothing.
  function cancel() {
    const running = job.current;
    if (!running) return;
    running.cancelled = true;
    running.abort?.();
    stopSending();
  }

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
    const mine = { cancelled: false };
    job.current = mine;
    setSending({ name: file.name, size: file.size, percent: 0 });
    onSending(true);
    try {
      const start = await createLessonUpload(lesson.id, { kind, name: file.name, size: file.size, mime: file.type });
      if (mine.cancelled) return;
      if (!start?.ok) throw new Error(start?.error ?? "Could not start the upload.");
      const put = putFile(start.uploadUrl, file, (percent) => !mine.cancelled && setSending((s) => s && { ...s, percent }));
      mine.abort = put.abort;
      const arrived = await put.done;
      if (mine.cancelled) return;
      if (!arrived) throw new Error("The upload failed. Please try again.");
      job.current = null; // too late to cancel from here
      setSending((s) => s && { ...s, percent: 100 });
      const done = await attachLessonFile(lesson.id, { path: start.path, kind });
      if (!done?.ok) throw new Error(done?.error ?? "Could not attach the file.");
      toast.success(`${rules.label} uploaded`);
      onUploaded();
    } catch (err) {
      if (mine.cancelled) return;
      stopSending();
      setError(err instanceof Error ? err.message : "The upload failed. Please try again.");
    }
  }

  async function remove() {
    if (!(await askConfirm({ title: "Remove file", message: `Are you sure you want to remove the file "${lesson.fileName}"?`, action: "Remove" }))) return;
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
      <input id={inputId} ref={inputRef} type="file" accept={rules.accept} onChange={onFile} disabled={busy || isSending} className="sr-only" />
      {sending ? (
        <UploadingCard name={sending.name} size={formatBytes(sending.size)} percent={sending.percent} onCancel={sending.percent < 100 ? cancel : undefined} />
      ) : current ? (
        // The same card as the chapter's summary, with the small preview on the left.
        <FileCard
          preview={<Preview key={`${lesson.fileName}-${lesson.fileSize}`} lesson={lesson} />}
          title={lesson.fileName}
          facts={[extension(lesson.fileName), formatBytes(lesson.fileSize)]}
          note={
            url && kind === "PDF" ? (
              <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 hover:underline">
                Open PDF in a new tab
              </a>
            ) : null
          }
        >
          <div className="flex items-center gap-2">
            <label htmlFor={inputId} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", busy && "pointer-events-none opacity-50")}>
              <Upload aria-hidden /> Replace
            </label>
            <Button type="button" variant="ghost" size="lg" onClick={remove} disabled={busy}>
              <Trash2 aria-hidden /> Remove
            </Button>
          </div>
          {url && kind === "AUDIO" && <audio controls src={url} className="w-full" />}
        </FileCard>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm hover:bg-muted",
            busy && "pointer-events-none opacity-60"
          )}
        >
          <Upload className="h-6 w-6 text-brand-600" aria-hidden />
          <span className="font-medium">{`Choose ${rules.label.toLowerCase()} file`}</span>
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
    case "ASSIGNMENT": {
      const { questions, published } = lesson.assignment;
      return { primary: lesson.title, meta: `Assignment • ${questions} ${questions === 1 ? "question" : "questions"} • ${published ? "Published" : "Draft"}` };
    }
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

// The tile for each kind of content, in the colours of the content choices (a link and text are dark).
const TILES = {
  VIDEO: { color: "#e05a7a", icon: <Play className="h-7 w-7 fill-white" /> },
  AUDIO: { color: "#ff9100", icon: <Headphones className="h-7 w-7" /> },
  IMAGE: { color: "#1782a8", icon: <ImageIcon className="h-7 w-7" /> },
  PDF: { color: "#e8272d", icon: <span className="text-base font-extrabold">PDF</span> },
  LINK: { color: "#0f172a", icon: <Link2 className="h-7 w-7" /> },
  TEXT: { color: "#0f172a", icon: <PenLine className="h-7 w-7" /> },
  ASSIGNMENT: { color: "#7c3aed", icon: <ClipboardList className="h-7 w-7" /> },
};

// The small preview on the left of a chapter's content: the picture itself for an image, the video's
// own picture for a YouTube video, and a coloured tile for everything else (also while the picture
// loads, or when it cannot be shown).
function Preview({ lesson }) {
  const [fileUrl, setFileUrl] = useState(null);
  const [broken, setBroken] = useState(false);
  const isImage = lesson.type === "IMAGE";
  const isYouTube = lesson.type === "VIDEO" && lesson.videoProvider === "YOUTUBE";
  const picture = isImage ? fileUrl : isYouTube ? `https://i.ytimg.com/vi/${encodeURIComponent(lesson.videoRef)}/mqdefault.jpg` : null;
  const tile = TILES[lesson.type] ?? TILES.TEXT;

  useEffect(() => {
    if (!isImage) return;
    let live = true;
    getLessonFileUrl(lesson.id)
      .then((res) => live && setFileUrl(res?.ok ? res.url : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isImage, lesson.id]);

  return (
    <span aria-hidden className="relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg text-white sm:w-24" style={{ background: tile.color }}>
      {tile.icon}
      {picture && !broken && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={picture} alt="" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
          {isYouTube && (
            <span className="absolute flex h-8 w-8 items-center justify-center rounded-full bg-black/60">
              <Play className="ml-0.5 h-4 w-4 fill-white" />
            </span>
          )}
        </>
      )}
    </span>
  );
}

function SummaryCard({ lesson, onEdit }) {
  const { primary, meta } = summarize(lesson);
  const isLink = lesson.type === "LINK";
  // The same side space as the description and resources below, so the three line up.
  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="flex items-center gap-4 rounded-xl bg-background px-4 py-4">
        {/* A new file or video starts its preview afresh. */}
        <Preview key={`${lesson.type}-${lesson.fileName}-${lesson.fileSize}-${lesson.videoRef}`} lesson={lesson} />
        <div className="min-w-0 flex-1">
          {isLink ? (
            <>
              <p className="text-lg font-semibold">Link</p>
              {/* The address was checked to be a web address (http or https) when it was saved. */}
              <a href={lesson.linkUrl} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block max-w-full break-all text-base text-blue-600 hover:underline">
                {lesson.linkUrl}
              </a>
            </>
          ) : (
            <>
              {/* A text chapter shows only the start of its text, on one line. */}
              <p className={cn("text-base font-medium", lesson.type === "TEXT" ? "truncate" : "break-words")}>{primary}</p>
              {meta && <p className="mt-1.5 text-sm text-muted-foreground">{meta}</p>}
            </>
          )}
        </div>
        <button
          type="button"
          aria-label="Edit content"
          title="Edit content"
          onClick={onEdit}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50"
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
export function LessonBody({ lesson: stored, onClose }) {
  const router = useRouter();
  const { id: courseId } = useParams();
  const { run, pending } = useRunner();
  const [sentVideo, setSentVideo] = useState(null); // the id of a video that has just finished uploading
  // Until the page data catches up, a video that was just sent still says "uploading".
  const lesson = stored.videoStatus === "UPLOADING" && stored.videoRef === sentVideo ? { ...stored, videoStatus: "PROCESSING" } : stored;
  const [mode, setMode] = useState(hasContent(lesson) ? "view" : "pick");
  const [type, setType] = useState(lesson.type);
  const [askVideo, setAskVideo] = useState(false); // open the upload window as soon as "Add Video" is chosen
  const [sending, setSending] = useState(false); // a video or file is being uploaded, or a link saved
  const [, startRefresh] = useTransition();
  const [linkUrl, setLinkUrl] = useState(lesson.linkUrl ?? "");
  const [contentHtml, setContentHtml] = useState(lesson.contentHtml ?? "");
  const [errors, setErrors] = useState({});
  const id = lesson.id;
  const saved = hasContent(lesson);
  const processing = lesson.videoProvider === "BUNNY_STREAM" && lesson.videoStatus === "PROCESSING" && !sending;

  // While Bunny is processing, ask every few seconds until it is ready.
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(async () => {
      const res = await checkLessonVideo(id).catch(() => null);
      if (res?.ok && res.status !== "PROCESSING") router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [processing, id, router]);

  // An assignment has its own full-page editor.
  async function openAssignment(create) {
    if (create) {
      const res = await createAssignment(id).catch(() => null);
      if (!res?.ok) return void toast.error(res?.error ?? "Network problem. Please try again.");
    }
    router.push(`/dashboard/courses/${courseId}/assignment/${id}`);
  }

  // Right after Save the page data is still refreshing; show a short placeholder, not an empty card.
  if (mode === "view" && !saved) {
    return (
      <p className="flex items-center gap-2 px-4 py-5 text-sm text-muted-foreground sm:px-6">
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
            if (lesson.type === "ASSIGNMENT") return void openAssignment(false);
            setType(lesson.type);
            setAskVideo(false);
            setLinkUrl(lesson.linkUrl ?? "");
            setContentHtml(lesson.contentHtml ?? "");
            setErrors({});
            setMode("edit");
          }}
        />
        <LessonDescription lesson={lesson} />
        <LessonAttachments lesson={lesson} />
      </>
    );
  }
  if (mode === "pick") {
    return (
      <ContentPicker
        onPick={(kind) => {
          if (kind === "ASSIGNMENT") return void openAssignment(true);
          setType(kind);
          setAskVideo(kind === "VIDEO");
          setMode("edit");
        }}
        onClose={saved ? () => setMode("view") : onClose}
      />
    );
  }

  // A link shows the turning circle until the page has it, so an older link never flashes up.
  async function saveLink() {
    setErrors({});
    setSending(true);
    const res = await saveLesson(id, { title: lesson.title, type: "LINK", linkUrl }).catch(() => null);
    if (!res?.ok) {
      setSending(false);
      setErrors(res?.fieldErrors ?? {});
      toast.error(res ? (res.error ?? "Something went wrong.") : "Network problem. Please try again.");
      return;
    }
    toast.success("Content saved");
    startRefresh(() => {
      setSending(false);
      setMode("view");
      router.refresh();
    });
  }

  function save() {
    setErrors({});
    run(
      async () => {
        const res = await saveLesson(id, { title: lesson.title, type, linkUrl, contentHtml });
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
  // Uploaded files and videos are saved the moment they finish uploading, so they have nothing to Save.
  const isFile = isFileKind(type);
  const fileReady = isFile && lesson.hasFile && lesson.type === type;
  const isVideo = type === "VIDEO";
  const videoReady = isVideo && lesson.type === "VIDEO" && Boolean(lesson.videoRef);

  return (
    <div className="space-y-5 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Main content: <span className="font-semibold text-foreground">{label}</span>
        </p>
        {/* Leaving during an upload would hide its progress. */}
        <button type="button" onClick={() => setMode("pick")} disabled={sending} className="text-sm font-medium text-sky-600 hover:text-sky-700 disabled:opacity-50">
          Change content type
        </button>
      </div>

      {isVideo && (
        <VideoUpload
          lesson={lesson}
          openAtStart={askVideo}
          onDismiss={() => setMode(saved ? "view" : "pick")}
          onSaved={(videoId) => {
            if (videoId) setSentVideo(videoId);
            setMode("view");
          }}
          onSending={setSending}
        />
      )}
      {type === "LINK" && sending && <SavingCard title={linkUrl.trim()} kind="Link" />}
      {type === "LINK" && !sending && (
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
      {isFile && (
        <FileContent
          lesson={lesson}
          kind={type}
          onSending={setSending}
          // The screen changes once the page has the new file, so the old one never flashes up.
          onUploaded={() =>
            startRefresh(() => {
              setSending(false);
              setMode("view");
              router.refresh();
            })
          }
        />
      )}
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
        {isVideo || isFile ? (
          // Only when looking again at saved content: a new upload closes this screen by itself.
          (videoReady || fileReady) &&
          !sending && (
            <Button variant="ghost" size="lg" onClick={() => setMode("view")}>
              Cancel
            </Button>
          )
        ) : type === "LINK" && sending ? null : (
          <>
            <Button size="lg" onClick={type === "LINK" ? saveLink : save} disabled={pending || (type === "LINK" && !linkUrl.trim())}>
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
