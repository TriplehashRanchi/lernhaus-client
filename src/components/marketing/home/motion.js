"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Small motion pieces for the homepage. Their styles live in globals.css ("Homepage motion"), and
// every one of them stays still when reduced motion is preferred.

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// True once the element has scrolled into view (and stays true).
export function useInView({ threshold = 0.3, rootMargin = "0px" } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin]);
  return [ref, inView];
}

// A heading whose letters rise in one after another. `parts` is a list of strings or
// { text, className } (for example a gradient phrase). `auto` plays straight away on load,
// for headings at the top of the page; otherwise it plays when scrolled into view.
export function SplitHeading({ as: Tag = "h2", parts, className, auto = false, delay = 0, id }) {
  const ref = useRef(null);
  const [state, setState] = useState(auto ? "play" : null);

  // Below the fold: hide the letters once JavaScript runs, then play when in view.
  useEffect(() => {
    if (auto) return;
    const el = ref.current;
    if (!el || prefersReducedMotion() || !("IntersectionObserver" in window)) return;
    setState("pending");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("play");
          io.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [auto]);

  // Gradient phrases: give each letter its own slice of one gradient that spans the phrase.
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const phrases = [...el.querySelectorAll("[data-gradient]")];
    if (!phrases.length) return;
    const place = () => {
      for (const phrase of phrases) {
        const chars = [...phrase.querySelectorAll(".heading-char")];
        // Measure without the rise offset getting in the way.
        const rects = chars.map((c) => ({ left: c.offsetLeft, top: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }));
        if (!rects.length) continue;
        const left = Math.min(...rects.map((r) => r.left));
        const top = Math.min(...rects.map((r) => r.top));
        const right = Math.max(...rects.map((r) => r.left + r.w));
        const bottom = Math.max(...rects.map((r) => r.top + r.h));
        chars.forEach((c, i) => {
          c.style.setProperty("--gx", `${rects[i].left - left}px`);
          c.style.setProperty("--gy", `${rects[i].top - top}px`);
          c.style.setProperty("--gw", `${right - left}px`);
          c.style.setProperty("--gh", `${bottom - top}px`);
        });
        phrase.setAttribute("data-split", "");
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let i = 0;
  const items = parts.map((p) => (typeof p === "string" ? { text: p } : p));
  const label = items.map((p) => p.text).join(" ");
  // A phrase that wraps onto its own lines lines up the same way as the heading.
  const justify = (className ?? "").split(/\s+/).filter((t) => /(^|:)justify-/.test(t)).join(" ");

  return (
    <Tag
      ref={ref}
      id={id}
      aria-label={label}
      data-chars={state ?? undefined}
      style={{ "--d": `${delay}s` }}
      className={cn("flex flex-wrap gap-x-[0.25em]", className)}
    >
      {items.map((part, pi) => (
        <span
          key={pi}
          aria-hidden
          data-gradient={part.className?.includes("text-gradient") ? "" : undefined}
          className={cn("relative inline-flex flex-wrap gap-x-[0.25em]", justify, part.className)}
        >
          {part.text.split(" ").map((word, wi) => (
            <span key={wi} className="inline-block whitespace-nowrap">
              {[...word].map((ch, ci) => (
                <span key={ci} className="heading-char" style={{ "--i": i++ }}>
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

// A number whose digits roll up to their value when it comes into view, like an odometer.
export function CountRoll({ value, className }) {
  const [ref, inView] = useInView({ threshold: 0.5 });
  let d = 0;
  return (
    <span ref={ref} className={cn("inline-flex items-start", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        {[...value].map((ch, idx) => {
          if (!/\d/.test(ch)) {
            return (
              <span key={idx} className="inline-block leading-none">
                {ch}
              </span>
            );
          }
          const delay = d++ * 0.12;
          return (
            <span key={idx} className="count-digit">
              <span style={{ transform: `translateY(${inView ? -Number(ch) : 0}em)`, "--d": `${delay}s` }}>
                {Array.from({ length: 10 }, (_, n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

// A word that gets a strip of tape rolled across it when it comes into view.
export function TapeWord({ children }) {
  const [ref, inView] = useInView({ threshold: 0.8 });
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setDone(true), 1150);
    return () => clearTimeout(t);
  }, [inView]);
  return (
    <span ref={ref} className="tape" data-on={inView ? "" : undefined} data-done={done ? "" : undefined}>
      <span className="tape-face">{children}</span>
      <span aria-hidden className="tape-roll" />
    </span>
  );
}

// A soft glow that pulses once when its section comes into view.
export function Glow({ className }) {
  const [ref, inView] = useInView({ threshold: 0.4 });
  return (
    <span
      ref={ref}
      aria-hidden
      data-on={inView ? "" : undefined}
      className={cn(
        "home-glow pointer-events-none absolute left-1/2 top-1/2 rounded-full bg-[radial-gradient(closest-side,#fb890d55_0%,#f6bb2228_50%,#f6bb2200_100%)]",
        className
      )}
    />
  );
}
