"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// The row of coach cards on phones and tablets: it drifts past on its own, and a thumb can swipe it either way.
// The cards come twice (the second set is a copy), so one lap is half the width of what is inside; the position is
// moved by a lap whenever it nears an end, which looks the same and never runs out.
// From 1024px up the cards sit still in one row and none of this runs.
const SPEED = 0.045; // pixels per millisecond
const RESUME_AFTER = 1800; // milliseconds after the last touch, scroll or wheel

export function CoachLoop({ className, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let pos = 0;
    let hold = 0; // when the auto-drift may start again
    let hover = false;
    let visible = true;
    let set = 0; // where the drift itself last put the row

    const lap = () => el.scrollWidth / 2;
    // Keeps the position within one lap's range, a quarter-lap in from each end.
    const wrap = () => {
      const h = lap();
      if (h < 10) return;
      if (el.scrollLeft >= h * 1.25) el.scrollLeft -= h;
      else if (el.scrollLeft < h * 0.25) el.scrollLeft += h;
    };
    const place = () => {
      if (wide.matches) return;
      el.scrollLeft = lap(); // the copy of the first card: looks like the start, with room to swipe back
      pos = set = el.scrollLeft;
    };
    const pause = () => {
      hold = performance.now() + RESUME_AFTER;
    };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(now - last, 64);
      last = now;
      if (wide.matches || calm.matches || !visible || hover || now < hold) {
        pos = el.scrollLeft; // follow the thumb, so the drift continues from where it was left
        return;
      }
      pos += SPEED * dt;
      const h = lap();
      if (h > 10 && pos >= h * 1.25) pos -= h;
      el.scrollLeft = pos;
      set = el.scrollLeft;
    };
    // Anything the drift did not cause (a swipe, a scrollbar, the keyboard) is followed, and the drift waits.
    const onScroll = () => {
      if (Math.abs(el.scrollLeft - set) > 2) {
        pos = el.scrollLeft;
        pause();
      }
      wrap();
      set = el.scrollLeft;
    };

    place();
    const seen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    seen.observe(el);
    raf = requestAnimationFrame((t) => {
      last = t;
      frame(t);
    });
    const on = (name, fn, opts) => el.addEventListener(name, fn, opts);
    const touches = ["touchstart", "touchmove", "touchend", "pointerdown", "wheel"];
    for (const name of touches) on(name, pause, { passive: true });
    on("scroll", onScroll, { passive: true });
    on("mouseenter", () => (hover = true));
    on("mouseleave", () => {
      hover = false;
      pause();
    });
    wide.addEventListener("change", place);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      wide.removeEventListener("change", place);
      window.removeEventListener("resize", place);
      for (const name of touches) el.removeEventListener(name, pause);
      el.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={ref} className={cn("overflow-x-auto overscroll-x-contain [scrollbar-width:none] lg:overflow-visible [&::-webkit-scrollbar]:hidden", className)}>
      {children}
    </div>
  );
}
