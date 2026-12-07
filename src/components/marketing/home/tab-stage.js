"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "./motion";

// Four tabs on a card that stays in view while the page scrolls: scrolling moves through the tabs,
// and the active tab fills up as you go. On smaller or short screens, or with reduced motion, the card scrolls
// normally and the tabs switch on tap. `tabs` comes from the server: { key, label, icon (element),
// title, text, visual (element) }.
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
        <div
          className="flex h-full flex-col overflow-hidden rounded-[32px] p-4 sm:p-6 md:rounded-[40px] lg:p-10"
          style={{ background: "linear-gradient(90deg, #fff3e4 0%, #fff7ec 22%, #ffe39e 52%, #ffc274 74%, #ffa04d 100%)" }}
        >
          <div role="tablist" aria-label="What you can run" className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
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
                    "relative flex h-12 items-center justify-center gap-2.5 rounded-full border-4 border-white text-sm font-semibold transition-colors sm:h-14 sm:text-base",
                    on ? "bg-[#ffd9ac] text-[var(--ink)]" : "bg-[#f2e8dc] text-slate-500 hover:text-slate-900"
                  )}
                >
                  <span className="flex items-center gap-2.5 [&>svg]:h-5 [&>svg]:w-5">
                    {t.icon}
                    {t.label}
                  </span>
                  {/* An orange line that travels round the active tab as you scroll through it. */}
                  {on && (
                    <svg aria-hidden className="pointer-events-none absolute -inset-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] overflow-visible">
                      <rect
                        x="1"
                        y="1"
                        rx="29"
                        ry="29"
                        fill="none"
                        stroke="var(--brand-500)"
                        strokeWidth="2"
                        pathLength="100"
                        strokeDasharray={`${scrollDriven ? fill * 100 : 100} 100`}
                        style={{ width: "calc(100% - 2px)", height: "calc(100% - 2px)" }}
                      />
                    </svg>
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
            className="home-soft-fade mt-6 grid flex-1 items-center gap-8 rounded-[28px] bg-white p-5 sm:p-8 lg:mt-8 lg:grid-cols-[0.8fr_1.5fr] lg:gap-10 lg:p-10"
          >
            <div>
              <h3 className="text-[clamp(28px,calc(20px+1.7vw),46px)] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--ink)]">
                {tab.title}
              </h3>
              <p className="mt-5 text-base text-slate-500 sm:text-lg">{tab.text}</p>
              <Link
                href="/demo"
                className="mt-8 inline-flex h-14 items-center gap-2 rounded-full bg-[var(--ink)] px-7 text-base font-semibold text-white transition hover:bg-black"
              >
                Try the demo school <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="min-w-0 max-lg:mx-auto max-lg:w-full max-lg:max-w-xl">{tab.visual}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
