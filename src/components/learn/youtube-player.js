"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useLessonProgress } from "@/components/learn/lesson-progress";
import { buildYouTubePlayerPage } from "@/lib/youtube-player-page";

// A YouTube lesson with our own controls bar under the video (see lib/youtube-player-page.js). When the video
// ends the lesson is marked complete, the same as VideoFrame does for the other players. Shows nothing when the id
// is not a YouTube video id.
export function YouTubePlayer({ videoId, title, className }) {
  const progress = useLessonProgress();
  const frame = useRef(null);
  // The site's address, known only in the browser (null while the page is being server-rendered).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => null
  );
  const ended = useRef(null);
  useEffect(() => {
    ended.current = progress?.completeFromVideo;
  });
  useEffect(() => {
    function onMessage(e) {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "ap-youtube") return;
      if (e.data.event === "ended") ended.current?.();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const page = useMemo(() => (origin ? buildYouTubePlayerPage({ videoId, origin }) : null), [videoId, origin]);

  // The parent gives the size (16:9, like the other video players); the page inside fills it.
  return (
    <div className={className}>
      {page && (
        <iframe
          ref={frame}
          title={title}
          srcDoc={page}
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          className="block h-full w-full border-0 bg-black"
        />
      )}
    </div>
  );
}
