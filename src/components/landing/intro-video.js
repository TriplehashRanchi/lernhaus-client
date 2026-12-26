"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";

// A video file with no player controls at all (no progress bar, time, volume, fullscreen or menu).
// The big play button shows while the video is stopped; clicking the video pauses it, clicking again plays it.
export function IntroVideo({ src, poster }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play();
    else v.pause();
  }

  return (
    <>
      <video
        ref={ref}
        src={src}
        poster={poster}
        controlsList="nodownload nofullscreen noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onClick={toggle}
        onContextMenu={(e) => e.preventDefault()}
        className="size-full cursor-pointer object-cover"
      />
      {!playing && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Play the video"
          className="group absolute inset-0 grid place-items-center"
        >
          <span className="grid size-9 place-items-center rounded-full border border-white/60 bg-black/45 text-white shadow-[0_4px_20px_rgb(0_0_0/0.35)] backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-black/60 sm:size-14">
            <Play className="size-4 translate-x-px fill-current sm:size-6" />
          </span>
        </button>
      )}
    </>
  );
}
