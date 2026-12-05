"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { SplitHeading, prefersReducedMotion } from "./motion";
import { STOREFRONTS, StorefrontPhone } from "./mockups";

// Example storefronts in a looping carousel: the card in the middle is full size, its neighbours
// are smaller and dimmed. It moves on by itself unless hovered, focused or reduced motion is on.
export function ExamplesCarousel() {
  const n = STOREFRONTS.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = useCallback((step) => setActive((a) => (a + step + n) % n), [n]);

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const t = setInterval(() => go(1), 5000);
    return () => clearInterval(t);
  }, [paused, go]);

  return (
    <section
      id="examples"
      aria-labelledby="examples-heading"
      className="relative scroll-mt-8 overflow-hidden bg-[radial-gradient(ellipse_at_top,#fff1df_0%,#ffffff_60%)] py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <SplitHeading
          id="examples-heading"
          parts={["Teachers of every kind.", { text: "One home.", className: "text-gradient-brand" }]}
          className="justify-center text-center text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.05] tracking-[-0.02em] text-[var(--ink)]"
        />
        <p className="mx-auto mt-4 max-w-xl text-center text-base text-slate-600 sm:text-lg">
          A few example storefronts, to show what yours could look like.
        </p>
      </div>

      <div
        className="relative mt-12 h-[760px] sm:h-[500px]"
        role="region"
        aria-roledescription="carousel"
        aria-label="Example storefronts"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {STOREFRONTS.map((store, i) => {
          // Distance from the active card, wrapping round so the loop has no end.
          let off = (i - active + n) % n;
          if (off > n / 2) off -= n;
          const near = Math.abs(off) <= 1;
          return (
            <div
              key={store.school}
              aria-hidden={off !== 0}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${store.school}`}
              className="absolute left-1/2 top-0 w-[min(680px,calc(100vw-48px))] transition-[transform,opacity] duration-700 [transition-timing-function:var(--ease-out-expo)] motion-reduce:transition-none"
              style={{
                transform: `translateX(calc(-50% + ${off} * (100% + 24px))) scale(${off === 0 ? 1 : 0.86})`,
                opacity: off === 0 ? 1 : near ? 0.45 : 0,
                zIndex: off === 0 ? 2 : 1,
                pointerEvents: off === 0 ? "auto" : "none",
              }}
            >
              <article className="flex flex-col items-center gap-6 rounded-[32px] bg-white p-6 shadow-xl shadow-brand-900/10 ring-1 ring-black/5 sm:flex-row sm:items-stretch sm:gap-8 sm:p-8">
                <StorefrontPhone store={store} className="max-sm:w-[200px] shrink-0" />
                <div className="flex flex-1 flex-col justify-center max-sm:text-center">
                  <span className="w-fit rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-700 max-sm:mx-auto">
                    Example
                  </span>
                  <p className="mt-3 text-2xl font-bold leading-tight tracking-[-0.01em] text-[var(--ink)]">{store.headline}</p>
                  <p className="mt-2 text-sm text-slate-500">
                    {store.school} · {store.teacher}
                  </p>
                  <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-400">Runs on</p>
                  <ul className="mt-2 space-y-1.5 max-sm:mx-auto max-sm:w-fit">
                    {store.runsOn.map((r) => (
                      <li key={r} className="flex items-center gap-2 text-sm text-slate-800">
                        <Check className="h-4 w-4 text-brand-600" aria-hidden /> {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous example"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-800 shadow-sm ring-1 ring-black/10 transition hover:-translate-x-0.5 hover:bg-brand-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
        <div className="flex gap-1.5">
          {STOREFRONTS.map((s, i) => (
            <button
              key={s.school}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${s.school}`}
              aria-current={i === active}
              className={cn(
                "h-2 rounded-full transition-all duration-500",
                i === active ? "w-7 bg-brand-600" : "w-2 bg-slate-300 hover:bg-slate-400"
              )}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Next example"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-800 shadow-sm ring-1 ring-black/10 transition hover:translate-x-0.5 hover:bg-brand-50"
        >
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
