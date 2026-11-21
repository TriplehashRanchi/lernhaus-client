"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useLessonProgress } from "@/components/learn/lesson-progress";

// The player's own address, so a message is only believed when it really comes from that player.
const ORIGINS = {
  BUNNY_STREAM: ["https://iframe.mediadelivery.net"],
  VIMEO: ["https://player.vimeo.com"],
  YOUTUBE: ["https://www.youtube-nocookie.com", "https://www.youtube.com"],
};

// What to tell each player so it reports when the video has ended.
function subscribe(provider, frame) {
  const win = frame?.contentWindow;
  if (!win) return;
  const post = (message) => win.postMessage(JSON.stringify(message), "*");
  if (provider === "BUNNY_STREAM") {
    // Bunny's player speaks the Player.js protocol.
    post({ context: "player.js", version: "0.0.12", method: "addEventListener", value: "ended" });
  } else if (provider === "VIMEO") {
    post({ method: "addEventListener", value: "finish" });
  } else if (provider === "YOUTUBE") {
    post({ event: "listening", id: 1, channel: "widget" });
  }
}

// Has this message from the player said the video ended?
function isEnded(provider, data) {
  if (!data || typeof data !== "object") return false;
  if (provider === "BUNNY_STREAM") return data.context === "player.js" && data.event === "ended";
  if (provider === "VIMEO") return data.event === "finish";
  // YouTube: player state 0 means ended.
  if (data.event === "onStateChange") return data.info === 0;
  if (data.event === "infoDelivery") return data.info?.playerState === 0;
  return false;
}

// A lesson video in an iframe. When the player reports that the video ended, the lesson is marked
// complete (the same as pressing Mark as complete). `provider` is BUNNY_STREAM, YOUTUBE or VIMEO.
export function VideoFrame({ provider, src, title, allow, referrerPolicy, className }) {
  const progress = useLessonProgress();
  const ref = useRef(null);
  // The site's address, known only in the browser (null while the page is being server-rendered).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => null
  );
  // The callback changes on every render; keep the newest one for the message listener.
  const ended = useRef(null);
  useEffect(() => {
    ended.current = progress?.completeFromVideo;
  });

  useEffect(() => {
    function onMessage(e) {
      const frame = ref.current;
      if (!frame || e.source !== frame.contentWindow || !ORIGINS[provider]?.includes(e.origin)) return;
      let data = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      // A player that says it is ready is waiting to be told what to report.
      if (data?.event === "ready" || data?.event === "onReady") subscribe(provider, frame);
      if (isEnded(provider, data)) ended.current?.();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [provider]);

  // YouTube needs the site's address and its JS API switched on; wait one tick for the address.
  if (provider === "YOUTUBE" && !origin) return <div className={className} />;
  const address = provider === "YOUTUBE" ? `${src}&enablejsapi=1&origin=${encodeURIComponent(origin)}` : src;

  return (
    <iframe
      ref={ref}
      title={title}
      src={address}
      className={className}
      allow={allow}
      allowFullScreen
      referrerPolicy={referrerPolicy}
      // Some players have already said "ready" before this listener existed; ask again once loaded.
      onLoad={() => setTimeout(() => subscribe(provider, ref.current), 400)}
    />
  );
}
