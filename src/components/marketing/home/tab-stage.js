"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "./motion";

// Four tabs on a card that stays in view while the page scrolls: scrolling moves through the tabs,
// and the active tab fills up as you go. On smaller or short screens, or with reduced motion, the card scrolls
// normally and the tabs switch on tap. `tabs` comes from the server: { key, label, icon (element),
// eyebrow, title, text, points, visual (element) }.
export function TabStage({ tabs }) {
  const stageRef = useRef(null);
  const [active, setActive] = useState(0);
  const [fill, setFill] = useState(0);
  const [scrollDriven, setScrollDriven] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 680px)");
    const update = () => setScrollDriven(mq.matches && !prefersReducedMotion());
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!scrollDriven) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = stageRef.current;
        if (!el) return;
        const total = el.offsetHeight - window.innerHeight;
        const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / Math.max(1, total)));
        const n = tabs.length;
        const i = Math.min(n - 1, Math.floor(p * n));
        setActive(i);
        setFill(Math.min(1, p * n - i));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scrollDriven, tabs.length]);

  function choose(i) {
    if (!scrollDriven) {
      setActive(i);
      return;
    }
    // Scroll to the point where that tab starts.
    const el = stageRef.current;
    const total = el.offsetHeight - window.innerHeight;
    const top = window.scrollY + el.getBoundingClientRect().top + (total * i) / tabs.length + 2;
    window.scrollTo({ top, behavior: "smooth" });
  }

  const tab = tabs[active];

  return (
    <div ref={stageRef} className="tab-stage relative" style={{ "--runway": `${tabs.length * 60}vh` }}>
      <div className="tab-stage-card mx-auto max-w-7xl px-3 sm:px-6 lg:px-10">
        <div className="flex h-full flex-col overflow-hidden rounded-[32px] bg-gradient-to-b from-[#fff7ee] to-[var(--sand)] p-4 ring-1 ring-black/5 sm:p-6 md:rounded-[40px] lg:p-10">
          <div role="tablist" aria-label="What you can run" className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-1.5 rounded-[20px] bg-white/80 p-1.5 shadow-sm ring-1 ring-black/5 sm:grid-cols-4 sm:rounded-full">
            {tabs.map((t, i) => {
              const on = i === active;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`tab-${t.key}`}
                  aria-selected={on}
                  aria-controls={`panel-${t.key}`}
                  onClick={() => choose(i)}
                  className={cn(
                    "relative flex items-center justify-center gap-2 overflow-hidden rounded-full px-3 py-2.5 text-sm font-semibold transition-colors",
                    on ? "text-[var(--ink)]" : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  {on && <span aria-hidden className="tab-gradient-flow" />}
                  <span className="relative flex items-center gap-2 [&>svg]:h-4 [&>svg]:w-4">
                    {t.icon}
                    {t.label}
                  </span>
                  {on && scrollDriven && (
                    <span aria-hidden className="absolute bottom-0 left-3 right-3 h-0.5 overflow-hidden rounded-full bg-black/10">
                      <span className="block h-full origin-left rounded-full bg-[var(--ink)]" style={{ transform: `scaleX(${fill})` }} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            key={tab.key}
            role="tabpanel"
            id={`panel-${tab.key}`}
            aria-labelledby={`tab-${tab.key}`}
            className="home-soft-fade mt-6 grid flex-1 items-center gap-8 lg:mt-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14"
          >
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">{tab.eyebrow}</p>
              <h3 className="mt-3 text-[clamp(24px,calc(18.057px+1.5238vw),40px)] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--ink)]">
                {tab.title}
              </h3>
              <p className="mt-4 text-base text-slate-600 sm:text-lg">{tab.text}</p>
              <ul className="mt-5 space-y-2.5">
                {tab.points.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-sm text-slate-800 sm:text-base">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                      <Check className="h-3 w-3" aria-hidden />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Link
                href="/demo"
                className="mt-7 inline-flex h-11 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-semibold text-white transition hover:bg-black"
              >
                See it in the demo school
              </Link>
            </div>
            <div className="max-lg:mx-auto max-lg:w-full max-lg:max-w-xl">{tab.visual}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
