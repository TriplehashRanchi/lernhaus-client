"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// The demo booking calendar (public address). It sends people on to /start/thank-you after booking.
const BOOKING_URL = process.env.NEXT_PUBLIC_DEMO_BOOKING_URL?.trim() || "https://cal.hashboard.in/connect8394/academypilot-demo-call";

// An Indian mobile number, typed any way: 98765 43210, +91 98765 43210, 098765-43210.
function mobile(value) {
  const digits = value.replace(/\D/g, "");
  const local = digits.length > 10 ? digits.replace(/^(91|0)/, "") : digits;
  return /^[6-9]\d{9}$/.test(local) ? local : null;
}

const QUESTIONS = [
  { key: "teach", title: "What do you teach?", options: ["Health and wellness", "Spirituality and astrology", "Business and finance", "Career and exams", "Skills and hobbies", "Something else"] },
  { key: "audience", title: "How many people follow you?", options: ["Just starting out", "Under 10,000", "10,000 to 1 lakh", "More than 1 lakh"] },
  { key: "goal", title: "What do you want most?", options: ["Sell my first course", "Bring my students to one place", "Grow what I already sell", "Launch my own app"] },
];

const FIELDS = [
  { name: "name", label: "Your name", type: "text", autoComplete: "name", placeholder: "Full name" },
  { name: "phone", label: "Mobile number", type: "tel", autoComplete: "tel", placeholder: "98765 43210", inputMode: "tel" },
  { name: "email", label: "Email address", type: "email", autoComplete: "email", placeholder: "you@example.com" },
];

export const CTA_CLASS =
  "group relative inline-flex h-14 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 via-brand-500 to-brand-600 px-6 text-base font-semibold text-white sm:px-8 shadow-lg shadow-brand-600/40 transition hover:brightness-110";

// The booking button. It opens a few quick questions, then asks where to reach the visitor and moves on
// to the booking page. For now nothing is saved: when leads are saved, send `answers` and the contact
// details here before the redirect.
export function CtaButton({ children = "Book my free demo", className, small }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const last = QUESTIONS.length;
  const question = QUESTIONS[step];

  function change(next) {
    setOpen(next);
    if (!next) {
      setStep(0);
      setAnswers({});
      setErrors({});
      setBusy(false);
    }
  }

  function pick(option) {
    setAnswers((a) => ({ ...a, [question.key]: option }));
    setStep((s) => s + 1);
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "");
    const email = String(form.get("email") ?? "").trim();
    const next = {};
    if (name.length < 2) next.name = "Please enter your name.";
    if (!mobile(phone)) next.phone = "Enter a 10-digit mobile number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    window.fbq?.("track", "Lead");
    // Open the calendar as a full page. The short wait lets the Lead event leave first.
    setTimeout(() => window.location.assign(BOOKING_URL), 300);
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
              {[...QUESTIONS, null].map((_, i) => (
                <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand-500" : "bg-slate-200")} />
              ))}
            </div>
          </div>

          {step < last ? (
            <>
              <DialogTitle className="text-2xl font-bold tracking-tight">{question.title}</DialogTitle>
              <DialogDescription className="mt-1 text-base text-slate-500">Question {step + 1} of {last}</DialogDescription>
              <div className="mt-5 grid gap-2.5">
                {question.options.map((option) => (
                  <button
                    key={option}
                    type="button"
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
            </>
          ) : (
            <form noValidate onSubmit={submit}>
              <DialogTitle className="text-2xl font-bold tracking-tight">Where can we reach you?</DialogTitle>
              <DialogDescription className="mt-1 text-base text-slate-500">Then you pick a time for your free demo call.</DialogDescription>
              <div className="mt-5 space-y-4">
                {FIELDS.map((f) => (
                  <div key={f.name}>
                    <label htmlFor={`lp-${f.name}`} className="mb-1.5 block text-sm font-medium text-slate-700">{f.label}</label>
                    <Input
                      id={`lp-${f.name}`}
                      name={f.name}
                      type={f.type}
                      autoComplete={f.autoComplete}
                      inputMode={f.inputMode}
                      placeholder={f.placeholder}
                      aria-invalid={errors[f.name] ? true : undefined}
                      className="h-12 rounded-xl px-4 text-base md:text-base"
                    />
                    {errors[f.name] && <p role="alert" className="mt-1.5 text-sm text-red-600">{errors[f.name]}</p>}
                  </div>
                ))}
              </div>
              <button type="submit" disabled={busy} className={cn(CTA_CLASS, "mt-6 w-full disabled:opacity-70")}>
                <span className="relative">{busy ? "One moment…" : "Continue to booking"}</span>
                <ArrowRight className="relative size-5" />
              </button>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-slate-500">
                <ShieldCheck className="size-4" /> Free call. No payment needed.
              </p>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
