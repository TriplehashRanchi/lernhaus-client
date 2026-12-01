"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { CloudUpload, Loader2, Trash2, X } from "lucide-react";
import * as tus from "tus-js-client";
import { checkLessonVideo, discardLessonVideo, saveLesson, startVideoUpload } from "@/app/dashboard/courses/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { inputClass } from "@/components/form-field";
import { FileCard, UploadingCard, extension } from "@/components/courses/upload-card";
import { formatBytes } from "@/lib/lesson-files";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

// Uploading a video: the browser sends the file straight to Bunny; our server only prepares it
// and checks on it afterwards. Bunny then needs a little while to make the video playable.
const STATES = {
  UPLOADING: { word: "Upload not finished", help: "Choose the video again." },
  PROCESSING: { word: "Processing", help: "It will be ready to play in a few minutes." },
  READY: { word: "Ready" },
  FAILED: { word: "Failed", help: "Please upload the video again." },
};

const big = "h-11 w-full rounded-xl text-[15px] font-semibold";

// A video on this computer, shown before it is sent. Some formats (often MOV or MKV) cannot be
// played by the browser although they upload fine.
function LocalPreview({ file }) {
  const video = useRef(null);
  const [unplayable, setUnplayable] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    video.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <>
      <video ref={video} controls preload="metadata" onError={() => setUnplayable(true)} className={cn("h-full w-full object-contain", unplayable && "hidden")} />
      {unplayable && (
        <p className="px-6 text-center text-sm text-slate-200">
          <span className="block break-all text-base font-semibold text-white">{file.name}</span>
          This format cannot be previewed here, but you can still upload it.
        </p>
      )}
    </>
  );
}

// The "Upload Video" window. `onStart(file)` returns an error message, or nothing when the upload has
// begun. A YouTube or Vimeo link can be saved instead, unless the lesson already has an uploaded video.
function VideoDialog({ lesson, open, onClose, onStart, onLinkSaved }) {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [byLink, setByLink] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const uploaded = lesson.videoProvider === "BUNNY_STREAM" && Boolean(lesson.videoRef);

  function choose(chosen) {
    if (!chosen) return;
    if (!chosen.type.startsWith("video/")) {
      setError("Please choose a video file.");
      return;
    }
    setError("");
    setFile(chosen);
  }

  async function submit() {
    setError("");
    setBusy(true);
    try {
      if (byLink) {
        const res = await saveLesson(lesson.id, { title: lesson.title, type: "VIDEO", videoUrl: link });
        if (res?.ok) onLinkSaved();
        else setError(res?.fieldErrors?.videoUrl ?? res?.error ?? "Could not save the link.");
      } else {
        const problem = await onStart(file);
        if (problem) setError(problem);
      }
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const drop = (e) => {
    e.preventDefault();
    choose(e.dataTransfer.files?.[0]);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[94vh] gap-4 overflow-y-auto p-5 ring-0"
        style={{ maxWidth: "min(34rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}
      >
        <div className="relative px-12 text-center">
          <DialogTitle className="text-xl font-semibold leading-9">Upload Video</DialogTitle>
          <DialogDescription className="sr-only">Add the video for {lesson.title}.</DialogDescription>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-slate-800 transition hover:bg-slate-300 disabled:opacity-50">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="relative">
          <input
            ref={input}
            type="file"
            accept="video/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose a video file"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {byLink ? (
            <div className="space-y-2">
              <label htmlFor={`video-link-${lesson.id}`} className="block text-base font-medium">
                YouTube or Vimeo link
              </label>
              <input
                id={`video-link-${lesson.id}`}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && link.trim() && !busy && submit()}
                placeholder="https://www.youtube.com/watch?v=…"
                autoFocus
                className={cn(inputClass, "bg-background")}
              />
            </div>
          ) : file ? (
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-black">
              <LocalPreview key={`${file.name}-${file.size}-${file.lastModified}`} file={file} />
              <button type="button" onClick={() => input.current?.click()} disabled={busy} className="absolute right-3 top-3 rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
                Replace Video
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={drop}
              className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-100 px-6 text-center outline-none transition hover:border-brand-500 hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <CloudUpload className="h-10 w-10 text-brand-600" aria-hidden />
              <span className="text-base font-semibold">Click here to upload video from computer</span>
              <span className="text-sm text-muted-foreground">or drag it here. MP4, MOV or similar, up to 4 GB.</span>
            </button>
          )}
        </div>

        {file && !byLink && (
          <p className="-mt-2 truncate text-sm text-muted-foreground">
            {file.name} • {formatBytes(file.size)}
          </p>
        )}

        {!uploaded && (
          <button
            type="button"
            onClick={() => {
              setByLink((v) => !v);
              setError("");
            }}
            disabled={busy}
            className="justify-self-center text-sm font-semibold text-brand-600 hover:underline"
          >
            {byLink ? "Upload a video from computer instead" : "Use a YouTube or Vimeo link instead"}
          </button>
        )}

        {!byLink && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Note: Videos uploaded here can&apos;t be downloaded later. Please keep a backup for your later use if required.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="button" onClick={submit} disabled={busy || (byLink ? !link.trim() : !file)} className={big}>
          {busy && <Loader2 className="animate-spin" aria-hidden />}
          {byLink ? "Save video link" : "Start video processing"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

// The video of a lesson. `openAtStart` opens the upload window at once (the creator just chose
// "Add Video"); `onDismiss` is called when it is closed and the lesson still has no video; `onSaved` when
// a video has been saved, with its id if it was just uploaded.
export function VideoUpload({ lesson, openAtStart = false, onDismiss, onSaved, onSending }) {
  const router = useRouter();
  const upRef = useRef(null);
  const [open, setOpen] = useState(openAtStart && !lesson.videoRef);
  const [sending, setSending] = useState(null); // { name, size, percent } while a file is being sent
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = lesson.videoProvider === "BUNNY_STREAM" && Boolean(lesson.videoRef);
  const status = mine ? lesson.videoStatus : null;
  const isSending = sending !== null;

  // Leaving the page would cancel a running upload.
  useEffect(() => {
    if (!isSending) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isSending]);

  function stopSending() {
    upRef.current = null;
    setSending(null);
    onSending?.(false);
  }

  // Returns an error message, or nothing once the file is on its way.
  async function start(file) {
    setMessage("");
    const prepared = await startVideoUpload(lesson.id, { name: file.name, size: file.size, type: file.type }).catch(() => null);
    if (!prepared?.ok) return prepared?.error ?? "Could not start the upload. Please try again.";
    setOpen(false);
    setSending({ name: file.name, size: file.size, percent: 0 });
    onSending?.(true);
    const upload = new tus.Upload(file, {
      endpoint: prepared.endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: prepared.headers,
      metadata: { filetype: file.type, title: file.name },
      onProgress: (sent, total) => setSending((s) => s && { ...s, percent: Math.floor((sent / total) * 100) }),
      onError: async () => {
        stopSending();
        setMessage("The upload failed. Check your internet connection and try again.");
        await discardLessonVideo(lesson.id).catch(() => null);
        router.refresh();
      },
      onSuccess: async () => {
        await checkLessonVideo(lesson.id).catch(() => null);
        stopSending();
        router.refresh();
        toast.success("Video uploaded");
        onSaved?.(prepared.videoId);
      },
    });
    upRef.current = upload;
    upload.start();
    router.refresh(); // the lesson now points at the new video
  }

  async function cancel() {
    upRef.current?.abort(true).catch(() => null);
    stopSending();
    await discardLessonVideo(lesson.id).catch(() => null);
    router.refresh();
  }

  async function remove() {
    if (!(await askConfirm({ title: "Remove video", message: "Are you sure you want to remove this video? Students will no longer see it.", action: "Remove" }))) return;
    setBusy(true);
    const res = mine
      ? await discardLessonVideo(lesson.id).catch(() => null)
      : await saveLesson(lesson.id, { title: lesson.title, type: "VIDEO", videoUrl: "" }).catch(() => null);
    if (!res?.ok) toast.error(res?.error ?? "Could not remove the video.");
    setBusy(false);
    router.refresh();
  }

  function close() {
    setOpen(false);
    if (!lesson.videoRef) onDismiss?.();
  }

  const state = STATES[status] ?? STATES.PROCESSING;
  const actions = (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => setOpen(true)}>
        <CloudUpload aria-hidden /> Replace
      </Button>
      <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={remove}>
        <Trash2 aria-hidden /> Remove
      </Button>
    </div>
  );

  return (
    <div className="space-y-3">
      {sending ? (
        <UploadingCard name={sending.name} size={formatBytes(sending.size)} percent={sending.percent} onCancel={cancel} />
      ) : mine ? (
        <FileCard title={lesson.fileName ?? "Uploaded video"} facts={[extension(lesson.fileName), formatBytes(lesson.fileSize), state.word]} note={state.help} failed={status === "FAILED"}>
          {status === "PROCESSING" && <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden />}
          {actions}
        </FileCard>
      ) : lesson.videoRef ? (
        <FileCard title={videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "Video"} facts={[lesson.videoProvider === "VIMEO" ? "Vimeo video" : "YouTube video"]}>
          {actions}
        </FileCard>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-8 text-center text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <CloudUpload className="h-6 w-6 text-brand-600" aria-hidden />
          Upload video
        </button>
      )}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      {/* Mounted only while open, so each opening starts empty. */}
      {open && (
        <VideoDialog
          lesson={lesson}
          open
          onClose={close}
          onStart={start}
          onLinkSaved={() => {
            setOpen(false);
            toast.success("Video link saved");
            router.refresh();
            onSaved?.();
          }}
        />
      )}
    </div>
  );
}
