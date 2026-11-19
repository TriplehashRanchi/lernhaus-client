"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Upload } from "lucide-react";
import * as tus from "tus-js-client";
import { checkLessonVideo, discardLessonVideo, startVideoUpload } from "@/app/dashboard/courses/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Uploading a video: the browser sends the file straight to Bunny; our server only prepares it
// and checks on it afterwards. Bunny then needs a little while to make the video playable.
const WORDS = {
  UPLOADING: "Upload not finished. Choose the video again.",
  PROCESSING: "Processing… it will be ready to play in a few minutes.",
  READY: "Ready to play",
  FAILED: "Processing failed. Please upload the video again.",
};

export function VideoUpload({ lesson }) {
  const router = useRouter();
  const input = useRef(null);
  const upRef = useRef(null);
  const [percent, setPercent] = useState(null); // a number while a file is being sent
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = lesson.videoProvider === "BUNNY_STREAM" && Boolean(lesson.videoRef);
  const status = mine ? lesson.videoStatus : null;
  const sending = percent !== null;

  // While Bunny is processing, ask every few seconds until it is ready.
  useEffect(() => {
    if (!mine || sending || status !== "PROCESSING") return;
    const timer = setInterval(async () => {
      const res = await checkLessonVideo(lesson.id).catch(() => null);
      if (res?.ok && res.status !== "PROCESSING") router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [mine, sending, status, lesson.id, router]);

  // Leaving the page would cancel a running upload.
  useEffect(() => {
    if (!sending) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  async function pick(file) {
    if (!file) return;
    setMessage("");
    setBusy(true);
    const start = await startVideoUpload(lesson.id, { name: file.name, size: file.size, type: file.type }).catch(() => null);
    setBusy(false);
    if (!start?.ok) {
      setMessage(start?.error ?? "Could not start the upload. Please try again.");
      return;
    }
    setPercent(0);
    const upload = new tus.Upload(file, {
      endpoint: start.endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: start.headers,
      metadata: { filetype: file.type, title: file.name },
      onProgress: (sent, total) => setPercent(Math.floor((sent / total) * 100)),
      onError: async () => {
        upRef.current = null;
        setPercent(null);
        setMessage("The upload failed. Check your internet connection and try again.");
        await discardLessonVideo(lesson.id).catch(() => null);
        router.refresh();
      },
      onSuccess: async () => {
        upRef.current = null;
        await checkLessonVideo(lesson.id).catch(() => null);
        setPercent(null);
        toast.success("Video uploaded");
        router.refresh();
      },
    });
    upRef.current = upload;
    upload.start();
  }

  async function cancel() {
    upRef.current?.abort(true).catch(() => null);
    upRef.current = null;
    setPercent(null);
    await discardLessonVideo(lesson.id).catch(() => null);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm("Remove this video? Students will no longer see it.")) return;
    setBusy(true);
    await discardLessonVideo(lesson.id).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Upload a video</p>
      <input
        ref={input}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a video file"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {sending ? (
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Uploading… {percent}%</span>
            <button type="button" onClick={cancel} className="font-medium text-destructive hover:underline">
              Cancel
            </button>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Keep this page open until the upload finishes.</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border bg-background p-4">
          <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => input.current?.click()}>
            <Upload aria-hidden /> {mine ? "Replace video" : "Choose video"}
          </Button>
          {mine && (
            <button type="button" onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive hover:underline">
              <Trash2 className="h-4 w-4" aria-hidden /> Remove
            </button>
          )}
          <div className="min-w-0 flex-1 text-sm">
            {mine ? (
              <>
                <p className="truncate font-medium">{lesson.fileName ?? "Uploaded video"}</p>
                <p className={cn("text-muted-foreground", status === "FAILED" && "text-destructive")}>{WORDS[status] ?? WORDS.PROCESSING}</p>
              </>
            ) : (
              <p className="text-muted-foreground">MP4, MOV or similar, up to 4 GB.</p>
            )}
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
