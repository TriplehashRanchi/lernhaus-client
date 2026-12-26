"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";

// A video file with its own big play button on top. The button goes away once the video starts, and the
// normal controls (without download or picture-in-picture) take over.
export function IntroVideo({ src, poster }) {
  const ref = useRef(null);
  const [started, setStarted] = useState(false);

  function play() {
    setStarted(true);
    ref.current?.play();
  }

  return (
    <>
      <video
        ref={ref}
        src={src}
        poster={poster}
        controls={started}
        controlsList="nodownload"
        disablePictureInPicture
        playsInline
        preload="metadata"
        onPlay={() => setStarted(true)}
        className="size-full object-cover"
      />
      {!started && (
        <button
          type="button"
          onClick={play}
          aria-label="Play the video"
          className="group absolute inset-0 grid place-items-center bg-black/20 transition hover:bg-black/30"
        >
          <span className="grid size-11 place-items-center rounded-full bg-white/95 text-brand-600 shadow-[0_10px_40px_rgb(0_0_0/0.4)] ring-4 ring-white/25 transition group-hover:scale-110 sm:size-20 sm:ring-8">
            <Play className="size-5 translate-x-0.5 fill-current sm:size-8" />
          </span>
        </button>
      )}
    </>
  );
}
