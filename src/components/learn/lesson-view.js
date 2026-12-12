import { ExternalLink, FileText } from "lucide-react";
import { signedEmbedUrl, syncVideoStatus } from "@/lib/bunny";
import { formatBytes } from "@/lib/lesson-files";
import { signedDownloadUrl } from "@/lib/r2";
import { sanitizeRichText } from "@/lib/rich-text";
import { VideoFrame } from "@/components/learn/video-frame";

// The lesson file is private. After the page has checked the enrollment, hand out a link that
// stops working after an hour.
async function signedFileUrl(path) {
  if (!path) return null;
  try {
    return await signedDownloadUrl(path, 3600);
  } catch {
    return null;
  }
}

function Notice({ children }) {
  return <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 sm:py-10 text-center text-sm text-slate-500">{children}</p>;
}

// Videos play in the dark band at the top of the page, so their notices are dark too.
function DarkNotice({ children }) {
  return <div className="flex aspect-video w-full items-center justify-center px-4 sm:px-6 text-center text-sm text-slate-300 lg:h-full lg:w-auto lg:min-w-[60%] lg:max-w-full">{children}</div>;
}

// Videos are shown in a dark full-width band above the lesson text.
export const hasVideoBand = (lesson) => lesson.type === "VIDEO";

async function Video({ lesson }) {
  const frame = "aspect-video w-full bg-black lg:h-full lg:w-auto lg:max-w-full";
  if (lesson.videoProvider === "BUNNY_STREAM" && lesson.videoRef) {
    // The player link is made here, after the page has checked that this student may watch.
    let status = lesson.videoStatus;
    if (status !== "READY") status = await syncVideoStatus(lesson.id, lesson.videoRef);
    if (status === "FAILED") return <DarkNotice>This video could not be processed. Please contact the creator.</DarkNotice>;
    if (status !== "READY") return <DarkNotice>This video is still being prepared. Please check back in a few minutes.</DarkNotice>;
    return (
      <div className={frame}>
        <VideoFrame
          provider="BUNNY_STREAM"
          title={lesson.title}
          src={await signedEmbedUrl(lesson.videoRef)}
          className="h-full w-full border-0"
          allow="accelerometer; gyroscope; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="origin"
        />
      </div>
    );
  }
  if (lesson.videoProvider === "YOUTUBE" && lesson.videoRef) {
    return (
      <div className={frame}>
        <VideoFrame
          provider="YOUTUBE"
          title={lesson.title}
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(lesson.videoRef)}?rel=0`}
          className="h-full w-full"
          allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  if (lesson.videoProvider === "VIMEO" && lesson.videoRef) {
    return (
      <div className={frame}>
        <VideoFrame
          provider="VIMEO"
          title={lesson.title}
          src={`https://player.vimeo.com/video/${encodeURIComponent(lesson.videoRef)}`}
          className="h-full w-full"
          allow="encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  if (lesson.videoProvider === "CLOUDFLARE_STREAM") return <DarkNotice>This video is being prepared. Please check back soon.</DarkNotice>;
  return <DarkNotice>The creator has not added the video yet.</DarkNotice>;
}

// The lesson itself: the video, audio player, image, PDF or link.
export async function LessonMedia({ lesson }) {
  if (lesson.type === "VIDEO") return <Video lesson={lesson} />;
  if (lesson.type === "LINK") {
    return lesson.linkUrl ? (
      <a
        href={lesson.linkUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 sm:px-5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        <ExternalLink className="h-4 w-4" aria-hidden /> Open link
      </a>
    ) : (
      <Notice>The creator has not added the link yet.</Notice>
    );
  }

  const url = await signedFileUrl(lesson.filePath);
  if (lesson.type === "AUDIO") {
    return url ? <audio controls controlsList="nodownload" src={url} className="w-full" preload="metadata" /> : <Notice>This audio file is not available.</Notice>;
  }
  if (lesson.type === "IMAGE") {
    return url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={lesson.title} className="max-h-[75vh] w-full rounded-lg border border-slate-200 object-contain lg:max-h-full lg:w-auto lg:max-w-full" />
    ) : (
      <Notice>This image is not available.</Notice>
    );
  }
  if (lesson.type === "PDF") {
    return url ? (
      <div className="flex w-full flex-col gap-3 lg:h-full">
        <iframe title={lesson.title} src={url} className="h-[75vh] w-full rounded-lg border border-slate-200 bg-white lg:h-auto lg:min-h-0 lg:flex-1" />
      </div>
    ) : (
      <Notice>This document is not available.</Notice>
    );
  }
  return null;
}

// What the creator wrote for the lesson, after the sanitiser has cleaned it.
export function LessonText({ lesson }) {
  const text = lesson.contentHtml ? sanitizeRichText(lesson.contentHtml) : "";
  if (!text) return null;
  return <div className="rich-text break-words text-[15px] leading-relaxed text-slate-800" dangerouslySetInnerHTML={{ __html: text }} />;
}
