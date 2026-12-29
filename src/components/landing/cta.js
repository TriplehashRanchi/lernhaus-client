"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// The demo booking calendar (public address). It sends people on to /start/thank-you after booking.
const BOOKING_URL = process.env.NEXT_PUBLIC_DEMO_BOOKING_URL?.trim() || "https://cal.hashboard.in/connect8394/academypilot-demo-call";

const QUESTIONS = [
  { key: "teach", title: "What do you teach?", options: ["Health and wellness", "Spirituality and astrology", "Business and finance", "Career and exams", "Skills and hobbies", "Something else"] },
  { key: "audience", title: "How many people follow you?", options: ["Just starting out", "Under 10,000", "10,000 to 1 lakh", "More than 1 lakh"] },
  { key: "goal", title: "What do you want most?", options: ["Sell my first course", "Bring my students to one place", "Grow what I already sell", "Launch my own app"] },
];

// The booking page address, with the ad tracking values (utm_*, fbclid) of this visit added to it.
function bookingUrl() {
  const url = new URL(BOOKING_URL);
  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (key.startsWith("utm_") || key === "fbclid") url.searchParams.set(key, value);
  });
  return url.toString();
}

export const CTA_CLASS =
  "group relative inline-flex h-14 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 via-brand-500 to-brand-600 px-6 text-base font-semibold text-white sm:px-8 shadow-lg shadow-brand-600/40 transition hover:brightness-110";

// The booking button. It asks a few quick questions, then opens the booking calendar, which collects the
// visitor's contact details. The answers are not saved for now.
export function CtaButton({ children = "Book my free demo", className, small }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);

  const last = QUESTIONS.length - 1;
  const question = QUESTIONS[step];

  function change(next) {
    setOpen(next);
    if (!next) {
      setStep(0);
      setAnswers({});
      setBusy(false);
    }
  }

  // Coming back from the calendar with the browser's Back button: start with the dialog closed.
  useEffect(() => {
    const restore = (event) => event.persisted && change(false);
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function pick(option) {
    if (busy) return;
    setAnswers((a) => ({ ...a, [question.key]: option }));
    if (step < last) {
      setStep((s) => s + 1);
      return;
    }
    setBusy(true);
    window.fbq?.("track", "Lead");
    // Open the calendar as a full page. The short wait lets the Lead event leave first.
    setTimeout(() => window.location.assign(bookingUrl()), 300);
  }

  return (
    <>
      <button type="button" data-lp-cta onClick={() => setOpen(true)} className={cn(CTA_CLASS, small && "h-11 px-5 text-sm sm:px-6", className)}>
        <span aria-hidden className="lp-shine pointer-events-none absolute inset-0" />
        <span className="relative">{children}</span>
        <ArrowRight className="relative size-5 transition group-hover:translate-x-1" />
      </button>

      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="gap-0 bg-white p-6 text-slate-900 sm:max-w-md sm:p-8">
          <div className="mb-5 flex items-center gap-3">
            {step > 0 && (
              <button type="button" onClick={() => setStep((s) => s - 1)} aria-label="Back" className="flex size-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">
                <ArrowLeft className="size-4" />
              </button>
            )}
            <div className="flex flex-1 gap-1.5" aria-hidden>
              {QUESTIONS.map((_, i) => (
                <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand-500" : "bg-slate-200")} />
              ))}
            </div>
          </div>

          <DialogTitle className="text-2xl font-bold tracking-tight">{question.title}</DialogTitle>
          <DialogDescription className="mt-1 text-base text-slate-500">{busy ? "Opening the calendar…" : `Question ${step + 1} of ${QUESTIONS.length}`}</DialogDescription>
          <div className="mt-5 grid gap-2.5">
            {question.options.map((option) => (
              <button
                key={option}
                type="button"
                disabled={busy}
                onClick={() => pick(option)}
                className={cn(
                  "rounded-xl border px-4 py-3.5 text-left text-base font-medium transition hover:border-brand-400 hover:bg-brand-50",
                  answers[question.key] === option ? "border-brand-500 bg-brand-50" : "border-slate-200"
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
