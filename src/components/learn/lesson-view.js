import { ExternalLink, FileText } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { LESSON_FILE_BUCKET, formatBytes } from "@/lib/lesson-files";
import { sanitizeRichText } from "@/lib/rich-text";

// The lesson file is private. After the page has checked the enrollment, hand out a link that
// stops working after an hour.
async function signedFileUrl(path) {
  if (!path) return null;
  const { data, error } = await createAdminClient().storage.from(LESSON_FILE_BUCKET).createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

function Notice({ children }) {
  return <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function Video({ lesson }) {
  const frame = "aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-xl ring-1 ring-black/10";
  if (lesson.videoProvider === "YOUTUBE" && lesson.videoRef) {
    return (
      <div className={frame}>
        <iframe
          title={lesson.title}
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(lesson.videoRef)}?rel=0`}
          className="h-full w-full"
          allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  if (lesson.videoProvider === "VIMEO" && lesson.videoRef) {
    return (
      <div className={frame}>
        <iframe
          title={lesson.title}
          src={`https://player.vimeo.com/video/${encodeURIComponent(lesson.videoRef)}`}
          className="h-full w-full"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  if (lesson.videoProvider === "CLOUDFLARE_STREAM") return <Notice>This video is being prepared. Please check back soon.</Notice>;
  return <Notice>The creator has not added the video yet.</Notice>;
}

// Shows one lesson by its type. Anything the creator wrote goes through the sanitiser first.
export async function LessonView({ lesson }) {
  const url = ["AUDIO", "IMAGE", "PDF"].includes(lesson.type) ? await signedFileUrl(lesson.filePath) : null;
  const text = lesson.contentHtml ? sanitizeRichText(lesson.contentHtml) : "";

  let body = null;
  if (lesson.type === "VIDEO") body = <Video lesson={lesson} />;
  else if (lesson.type === "LINK") {
    body = lesson.linkUrl ? (
      <a
        href={lesson.linkUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        <ExternalLink className="h-4 w-4" aria-hidden /> Open link
      </a>
    ) : (
      <Notice>The creator has not added the link yet.</Notice>
    );
  } else if (lesson.type === "AUDIO") {
    body = url ? <audio controls controlsList="nodownload" src={url} className="w-full" preload="metadata" /> : <Notice>This audio file is not available.</Notice>;
  } else if (lesson.type === "IMAGE") {
    body = url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={lesson.title} className="max-h-[75vh] w-full rounded-xl border border-border object-contain" />
    ) : (
      <Notice>This image is not available.</Notice>
    );
  } else if (lesson.type === "PDF") {
    body = url ? (
      <div className="space-y-3">
        <iframe title={lesson.title} src={url} className="h-[75vh] w-full rounded-xl border border-border bg-white" />
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
          <FileText className="h-4 w-4" aria-hidden /> Open in a new tab{lesson.fileSize ? ` (${formatBytes(lesson.fileSize)})` : ""}
        </a>
      </div>
    ) : (
      <Notice>This document is not available.</Notice>
    );
  }

  return (
    <div className="space-y-6">
      {body}
      {text && <div className="rich-text break-words" dangerouslySetInnerHTML={{ __html: text }} />}
    </div>
  );
}
