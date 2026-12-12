"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// The course-contents panel beside a lesson. On a large screen a small tab on its edge hides it, so
// the lesson gets the full width; the choice is remembered in this browser. On a phone the list sits
// under the lesson and always shows (the widths are in globals.css, under .lesson-aside).

const KEY = "lesson-contents-hidden";
let remembered = null; // used when the browser does not allow storage

function read() {
  if (remembered !== null) return remembered;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function write(hidden) {
  remembered = hidden;
  try {
    window.localStorage.setItem(KEY, hidden ? "1" : "0");
  } catch {
    // It then lasts until the page is reloaded.
  }
  window.dispatchEvent(new Event(KEY));
}

function subscribe(onChange) {
  window.addEventListener(KEY, onChange);
  return () => window.removeEventListener(KEY, onChange);
}

export function LessonAside({ children }) {
  // The server does not know the choice, so it always draws the panel open.
  const hidden = useSyncExternalStore(subscribe, read, () => false);
  // Slides only after a click, never while a page is appearing.
  const [animate, setAnimate] = useState(false);
  const Icon = hidden ? ChevronLeft : ChevronRight;
  const label = hidden ? "Show course content" : "Hide course content";

  return (
    <div className="lesson-aside relative max-sm:hidden" data-collapsed={hidden} data-animate={animate}>
      <button
        type="button"
        onClick={() => {
          setAnimate(true);
          write(!hidden);
        }}
        aria-label={label}
        aria-expanded={!hidden}
        aria-controls="lesson-contents"
        title={label}
        className="absolute right-full top-6 z-20 hidden h-14 w-9 items-center justify-center rounded-l-lg border border-r-0 border-slate-200 bg-white text-slate-700 shadow-[-4px_2px_10px_rgba(15,23,42,0.12)] outline-none transition hover:text-brand-700 focus-visible:ring-3 focus-visible:ring-ring/50 lg:flex"
      >
        <Icon className="h-5 w-5" aria-hidden />
      </button>
      <aside id="lesson-contents" aria-label="Course contents" className="border-t border-slate-200 bg-white lg:h-full lg:overflow-y-auto lg:overflow-x-hidden lg:border-l lg:border-t-0">
        {/* A fixed width on large screens, so the text does not re-wrap while the panel slides. */}
        <div className="py-4 lg:w-[min(28rem,30vw)]">{children}</div>
      </aside>
    </div>
  );
}
