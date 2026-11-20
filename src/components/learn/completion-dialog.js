"use client";

import { useState } from "react";
import { BookOpen, Check, Download, ExternalLink, Trophy, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const COLORS = ["#7c3aed", "#a78bfa", "#f59e0b", "#fbbf24", "#10b981", "#ef4444", "#3b82f6", "#ec4899"];

// A burst of paper pieces falling over the whole page. Mounted only while the popup is open, so
// the random values are made in the browser and never differ from a server render.
function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      size: 6 + Math.random() * 8,
      round: Math.random() > 0.6,
      color: COLORS[i % COLORS.length],
      dur: 2.6 + Math.random() * 2.2,
      delay: Math.random() * 0.9,
      drift: Math.round((Math.random() - 0.5) * 240),
      spin: Math.round((Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720)),
    }))
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            borderRadius: p.round ? "9999px" : 2,
            background: p.color,
            "--dur": `${p.dur}s`,
            "--delay": `${p.delay}s`,
            "--drift": `${p.drift}px`,
            "--spin": `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

const hoursText = (min) => (min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`);

const primary = "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-base font-semibold text-white transition hover:bg-brand-700";
const outline = "flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background text-base font-semibold text-slate-800 transition hover:bg-muted";

// Shown when a student finishes the last lesson. `info` is null while closed, otherwise
// { name, course, thumbnail, lessons, durationMin, code } (code is empty when the course has no
// certificate, and then only the message is shown).
export function CompletionDialog({ info, onClose }) {
  const link = info?.code ? `/certificates/${info.code}` : null;
  const linkedIn = () => {
    const url = encodeURIComponent(`${window.location.origin}${link}`);
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      {info && <Confetti />}
      <Dialog open={!!info} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="z-[70] max-h-[92vh] overflow-y-auto rounded-[28px] border-0 p-0 shadow-2xl sm:max-w-[26rem]" showCloseButton={false}>
          <div className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-brand-700 to-brand-900 px-6 pb-7 pt-8 text-center text-white">
            <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute -left-10 top-16 h-28 w-28 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute bottom-6 right-10 h-3 w-3 rotate-45 bg-amber-300/80" />
            <div aria-hidden className="pointer-events-none absolute left-12 top-8 h-2.5 w-2.5 rounded-full bg-amber-300/80" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <span className="trophy-pop relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-white shadow-lg ring-[6px] ring-white/20">
              <Trophy className="h-8 w-8" aria-hidden />
            </span>
            <DialogTitle className="relative mt-4 text-balance text-2xl font-bold leading-tight text-white">Congratulations, {info?.name}!</DialogTitle>
            <DialogDescription className="sr-only">You completed {info?.course}.</DialogDescription>
          </div>

          <div className="space-y-4 p-5">
            <div className="rounded-2xl border border-border bg-slate-50 p-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-100 to-brand-200 text-brand-600">
                  {info?.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={info.thumbnail} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <BookOpen className="h-6 w-6" aria-hidden />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="break-words text-base font-semibold leading-snug">{info?.course}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    <span>
                      {info?.lessons} {info?.lessons === 1 ? "lesson" : "lessons"}
                    </span>
                    {info?.durationMin ? <span>{hoursText(info.durationMin)}</span> : null}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-green-700">
                    <Check className="h-4 w-4" aria-hidden /> Completed
                  </span>
                  <span className="text-brand-600">100%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-brand-100">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700" />
                </div>
              </div>
            </div>

            {link ? (
              <div className="space-y-2.5">
                <a href={`${link}?download=1`} className={primary}>
                  <Download className="h-5 w-5" aria-hidden /> Download certificate
                </a>
                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={linkedIn} className={outline}>
                    <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-[#0a66c2] text-[11px] font-bold leading-none text-white">in</span>
                    Share
                  </button>
                  <a href={link} className={outline}>
                    <ExternalLink className="h-5 w-5" aria-hidden /> View
                  </a>
                </div>
              </div>
            ) : (
              <button type="button" onClick={onClose} className={primary}>
                Continue
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
