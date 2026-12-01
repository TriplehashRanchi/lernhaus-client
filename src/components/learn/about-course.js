"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const SHORT = 320; // pixels shown before "Read more"
const SPARE = 64; // a text only a little longer than that is simply shown whole

// "About this course" beside the course content. A long description shows its beginning and a
// "Read more" button, which makes the card longer; it scrolls with the page like everything else.
// `html` was cleaned on the server.
export function AboutCourse({ html }) {
  const card = useRef(null);
  const text = useRef(null);
  const [long, setLong] = useState(null); // unknown until measured
  const [open, setOpen] = useState(false);
  const clipped = !open && long !== false;

  useEffect(() => {
    const body = text.current;
    // The element itself is kept: the watcher can still report it once the page has let go of it.
    const measure = () => body.isConnected && setLong(body.offsetHeight > SHORT + SPARE);
    measure();
    // Pictures and a changed window width change the height.
    const watcher = new ResizeObserver(measure);
    watcher.observe(body);
    return () => watcher.disconnect();
  }, [html]);

  function toggle() {
    setOpen((v) => !v);
    // Closing a long text would otherwise leave the reader far below the card.
    if (open) requestAnimationFrame(() => card.current?.scrollIntoView({ block: "nearest" }));
  }

  return (
    <aside ref={card} aria-label="About this course" className="scroll-mt-24 rounded-2xl border border-border bg-background p-6">
      <h2 className="text-xl font-bold tracking-tight text-slate-900">About this course</h2>
      <div id="about-course-text" className={cn("relative mt-4", clipped && "overflow-clip")} style={clipped ? { maxHeight: SHORT } : undefined}>
        <div ref={text} className="rich-text about-course break-words text-[15px] leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: html }} />
        {clipped && long && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />}
      </div>
      {long && (
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls="about-course-text" className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-700 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
          {open ? "Show less" : "Read more"}
          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      )}
    </aside>
  );
}
