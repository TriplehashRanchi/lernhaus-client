"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// Fades and slides content in once it scrolls into view.
// Styles for [data-reveal] live in globals.css. Without JavaScript, or when
// reduced motion is preferred, the content simply stays visible.
export function Reveal({ children, className, delay = 0 }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }
    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.reveal = "shown";
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={cn(className)}>
      {children}
    </div>
  );
}
