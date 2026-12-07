"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleHelp, Clock, MessageCircleQuestion, X } from "lucide-react";
import { beginAssignment, handInAssignment, loadAssignment } from "@/app/assignments/actions";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ANSWER_MAX } from "@/lib/assignment-meta";
import { cn } from "@/lib/utils";

// The assignment as a student takes it. In the creator's preview (`preview` holds the questions) nothing is saved.

const NETWORK = "Network problem. Please try again.";
const RESULT = {
  PASSED: { title: "You passed", cls: "bg-emerald-50 text-emerald-800" },
  FAILED: { title: "Not passed this time", cls: "bg-red-50 text-red-800" },
  REVIEW: { title: "Handed in. Your written answers are waiting to be marked.", cls: "bg-amber-50 text-amber-800" },
};

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Picture({ src, className }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" className={cn("rounded-lg border border-slate-200", className)} /> : null;
}

// One question of a handed-in assignment: what was answered, and what was right when that may be shown.
function Question({ q, index, value, result }) {
  const picked = Array.isArray(value) ? value : [];
  const shows = q.options.some((o) => o.correct !== undefined);
  const got = result.marks?.[q.id];
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="flex justify-between gap-3 text-xs font-bold uppercase tracking-wide text-slate-500">
        <span>Question {index + 1}</span>
        <span>{got === null ? "To be marked" : `${got} / ${q.marks}`}</span>
      </p>
      <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-base font-medium text-slate-900">{q.text}</p>
      <Picture src={q.image} className="mt-3 max-h-64" />
      {q.type === "subjective" ? (
        <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-slate-50 p-3 text-[15px] text-slate-800">{value || "No answer"}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {q.options.map((o) => {
            const chosen = picked.includes(o.id);
            return (
              <li key={o.id}>
                <label className={cn("flex items-center gap-3 rounded-lg border px-4 py-3 text-[15px]", shows && o.correct ? "border-emerald-500 bg-emerald-50" : shows && chosen ? "border-red-400 bg-red-50" : chosen ? "border-brand-600 bg-brand-50" : "border-slate-200")}>
                  <input type={q.type === "single" ? "radio" : "checkbox"} name={`q-${q.id}`} checked={chosen} disabled readOnly className="h-4 w-4 accent-[var(--primary)]" />
                  <Picture src={o.image} className="h-16 w-24 object-cover" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o.text}</span>
                  {shows && o.correct && <Check className="h-4 w-4 text-emerald-600" aria-label="Correct answer" />}
                  {shows && !o.correct && chosen && <X className="h-4 w-4 text-red-600" aria-label="Wrong answer" />}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

// Before starting (or to go back in): the title, what it holds and the two buttons.
function Cover({ title, view, onStart, pending, label, skipHref }) {
  return (
    <div className="flex items-center justify-between gap-10 py-6">
      <div className="min-w-0 max-w-xl flex-1">
        <h2 className="[overflow-wrap:anywhere] text-2xl font-semibold text-slate-900">{title}</h2>
        {view.description && <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] text-slate-700">{view.description}</p>}
        <dl className="mt-5 grid grid-cols-2 gap-4">
          {[
            ["Questions", view.count, CircleHelp],
            ["Marks", view.total, CircleCheck],
          ].map(([name, value, Icon]) => (
            <div key={name} className="rounded-2xl border border-slate-200 bg-white p-4">
              <dt className="flex items-center justify-between text-[15px] text-slate-500">
                {name} <Icon className="h-6 w-6 text-slate-600" aria-hidden />
              </dt>
              <dd className="mt-3 text-3xl font-semibold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-slate-500">
          {view.passPercent}% to pass{view.timeLimitMin ? ` · ${view.timeLimitMin} minutes` : ""}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" className="h-11 px-5 font-semibold" onClick={onStart} disabled={pending}>
            {pending && <Spinner size={16} />} {label}
          </Button>
          {skipHref && (
            <Link href={skipHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 font-semibold")}>
              Skip assignment
            </Link>
          )}
        </div>
      </div>
      <MessageCircleQuestion className="hidden h-64 w-64 shrink-0 text-slate-200 xl:block" strokeWidth={1.2} aria-hidden />
    </div>
  );
}

const answered = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(String(value ?? "").trim()));

// Answers survive closing the quiz or reloading the page, until the attempt is handed in.
function remembered(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

// An open attempt: the cover, and over the whole screen one question at a time. The timer keeps running while
// the quiz is closed and hands it in by itself at zero.
function Attempt({ storeKey, title, view, questions, secondsLeft, startOpen, onSubmit, pending, preview, skipHref }) {
  const [open, setOpen] = useState(startOpen);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState(() => (storeKey ? remembered(storeKey) : {}));
  const [left, setLeft] = useState(secondsLeft);
  const live = useRef(answers);
  const send = useRef(onSubmit);
  const steps = useRef(null);
  useEffect(() => {
    live.current = answers;
    send.current = onSubmit;
    if (storeKey) {
      try {
        sessionStorage.setItem(storeKey, JSON.stringify(answers));
      } catch {}
    }
  });
  useEffect(() => {
    if (secondsLeft === null || preview) return;
    const end = Date.now() + secondsLeft * 1000;
    const timer = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(timer);
        send.current(live.current);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, preview]);
  useEffect(() => {
    steps.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [at, open]);

  const q = questions[at];
  const value = answers[q.id];
  const picked = Array.isArray(value) ? value : [];
  const last = at === questions.length - 1;
  const set = (next) => setAnswers((a) => ({ ...a, [q.id]: next }));
  const choose = (id) => set(q.type === "single" ? [id] : picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  async function submit() {
    const missing = questions.filter((x) => !answered(answers[x.id])).length;
    const message = missing ? `${missing} ${missing === 1 ? "question is" : "questions are"} not answered. Hand in anyway?` : "Hand in your answers?";
    if (await askConfirm({ title: "Hand in assignment", message, action: "Hand in", danger: false })) onSubmit(answers);
  }

  const cover = <Cover title={title} view={view} label={preview ? "Start assignment" : "Continue assignment"} onStart={() => setOpen(true)} skipHref={skipHref} />;
  if (!open) return cover;

  const quiz = (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] flex flex-col bg-white">
      <header className="relative border-b border-slate-200 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 pr-16">
          <div className="min-w-0">
            <p className="truncate text-xl font-semibold text-slate-900">{title}</p>
            <p className="text-sm text-slate-500">Question {at + 1}/{questions.length}</p>
          </div>
          {left !== null && (
            <p role="timer" className={cn("flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold", left <= 60 ? "border-red-300 text-red-700" : "border-slate-200 text-slate-800")}>
              <Clock className="h-4 w-4" aria-hidden /> {clock(left)}
            </p>
          )}
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100">
          <X className="h-6 w-6" aria-hidden />
        </button>
      </header>

      <nav aria-label="Questions" className="border-b border-slate-200 bg-[#f7f7f7]">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          <button type="button" onClick={() => setAt(at - 1)} disabled={at === 0} aria-label="Previous question" className="text-slate-700 disabled:text-slate-300">
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <ol ref={steps} className="flex min-w-0 flex-1 items-center overflow-x-auto px-1 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {questions.map((x, i) => (
              <li key={x.id} className={cn("flex items-center", i < questions.length - 1 && "min-w-14 flex-1")}>
                <button
                  type="button"
                  onClick={() => setAt(i)}
                  aria-current={i === at ? "step" : undefined}
                  aria-label={`Question ${i + 1}${answered(answers[x.id]) ? ", answered" : ""}`}
                  // Answered: filled. The one on screen: an orange outline. The rest: grey.
                  className={cn(
                    "h-[26px] w-[26px] shrink-0 rounded-full border-2",
                    answered(answers[x.id]) ? "border-brand-600 bg-brand-600" : i === at ? "border-brand-600 bg-white" : "border-slate-200 bg-white",
                    i === at && answered(answers[x.id]) && "ring-2 ring-brand-600 ring-offset-2"
                  )}
                />
                {i < questions.length - 1 && <span aria-hidden className="h-2.5 flex-1 bg-white" />}
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setAt(at + 1)} disabled={last} aria-label="Next question" className="text-slate-700 disabled:text-slate-300">
            <ArrowRight className="h-6 w-6" aria-hidden />
          </button>
        </div>
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-5 py-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-xl text-slate-900">
              <span className="font-bold">{at + 1}.</span> {q.text}
            </p>
            <div className="flex items-center gap-4">
              {answered(value) && (
                <button type="button" onClick={() => set(q.type === "subjective" ? "" : [])} className="flex items-center gap-1.5 text-[15px] text-slate-500 hover:text-slate-900">
                  <X className="h-4 w-4" aria-hidden /> Clear answer
                </button>
              )}
              <span className="rounded-lg border border-slate-200 px-4 py-2 text-[15px] text-slate-500">
                Marks: <span className="font-bold text-slate-900">{q.marks}</span>
              </span>
            </div>
          </div>
          <Picture src={q.image} className="mt-4 max-h-72" />
          {q.type === "subjective" ? (
            <textarea value={value ?? ""} onChange={(e) => set(e.target.value)} maxLength={ANSWER_MAX} rows={8} aria-label="Your answer" placeholder="Type your answer…" className="mt-5 w-full rounded-lg border border-slate-300 p-4 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50" />
          ) : (
            <>
              {q.type === "multiple" && <p className="mt-3 text-sm text-slate-500">Choose every correct answer.</p>}
              <ul className="mt-5 grid gap-5 md:grid-cols-2">
                {q.options.map((o) => {
                  const chosen = picked.includes(o.id);
                  return (
                    <li key={o.id}>
                      <label className="flex cursor-pointer items-center gap-3">
                        <input type={q.type === "single" ? "radio" : "checkbox"} name={`q-${q.id}`} checked={chosen} onChange={() => choose(o.id)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                        <span className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-lg border px-4 py-3 text-base", chosen ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:bg-slate-50")}>
                          <Picture src={o.image} className="h-20 w-28 object-cover" />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{o.text}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-3 px-5 py-4">
          {preview && <p className="mr-auto text-sm text-slate-500">Preview: nothing is saved.</p>}
          <Button variant="outline" size="lg" className="h-11 w-40 font-semibold" onClick={() => setAt(at - 1)} disabled={at === 0}>
            Previous
          </Button>
          {last ? (
            <Button size="lg" className="h-11 w-40 font-semibold" onClick={submit} disabled={pending || preview}>
              {pending && <Spinner size={16} />} Submit
            </Button>
          ) : (
            <Button variant={answered(value) ? "default" : "outline"} size="lg" className="h-11 w-40 font-semibold" onClick={() => setAt(at + 1)}>
              {answered(value) ? "Next" : "Skip"}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );

  // Drawn on the body, so it covers the top bar and the course list too.
  return (
    <>
      {cover}
      {createPortal(quiz, document.body)}
    </>
  );
}

export function AssignmentPlayer({ lessonId, title, skipHref = null, preview = null }) {
  const router = useRouter();
  const [view, setView] = useState(null);
  const [playing, setPlaying] = useState(false); // the quiz was started just now, so open it straight away
  const [version, setVersion] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (preview) return;
    let live = true;
    loadAssignment(lessonId)
      .catch(() => ({ error: NETWORK }))
      .then((res) => live && setView(res));
    return () => {
      live = false;
    };
  }, [lessonId, preview, version]);

  const run = useCallback(
    (action, after) =>
      startTransition(async () => {
        const res = await action().catch(() => ({ error: NETWORK }));
        if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
        setVersion((n) => n + 1);
        after?.();
      }),
    []
  );

  if (preview) {
    if (!preview.questions.length) return <p className="py-10 text-center text-sm text-slate-500">This assignment has no questions yet.</p>;
    return <Attempt title={title} view={preview} questions={preview.questions} secondsLeft={preview.timeLimitMin ? preview.timeLimitMin * 60 : null} skipHref={skipHref} preview />;
  }

  if (!view) return <div className="flex justify-center py-16"><Spinner size={28} /></div>;
  if (view.error) return <p role="alert" className="py-10 text-center text-sm text-destructive">{view.error}</p>;
  if (!view.ready) return <p className="py-10 text-center text-sm text-slate-500">This assignment is not ready yet. Please check back soon.</p>;

  const start = () => run(() => beginAssignment(lessonId), () => setPlaying(true));
  if (view.open) {
    const key = `assignment:${view.open.id}`;
    return (
      <Attempt
        key={view.open.id}
        storeKey={key}
        title={title}
        view={view}
        questions={view.open.questions}
        secondsLeft={view.open.secondsLeft}
        startOpen={playing}
        pending={pending}
        skipHref={skipHref}
        // Handing in can complete the lesson, so the course list beside it is refreshed too.
        onSubmit={(answers) =>
          run(
            () => handInAssignment(view.open.id, answers),
            () => {
              setPlaying(false);
              try {
                sessionStorage.removeItem(key);
              } catch {}
              router.refresh();
            }
          )
        }
      />
    );
  }
  const r = view.result;
  if (!r) return <Cover title={title} view={view} label="Start assignment" onStart={start} pending={pending} skipHref={skipHref} />;
  return (
    <>
      <div className={cn("rounded-2xl px-6 py-5 text-center", RESULT[r.status].cls)}>
        <p className="text-lg font-semibold">{RESULT[r.status].title}</p>
        {r.status !== "REVIEW" && <p className="mt-1 text-sm">You scored {r.score} out of {r.total}. You need {view.passPercent}% to pass.</p>}
        {r.feedback && <p className="mx-auto mt-3 max-w-xl whitespace-pre-wrap rounded-lg bg-white/70 p-3 text-sm">{r.feedback}</p>}
        {view.canStart && (
          <Button size="lg" variant="outline" className="mt-3" onClick={start} disabled={pending}>
            {pending && <Spinner size={16} />} Try again
          </Button>
        )}
      </div>
      <ol className="mt-4 space-y-4">
        {r.questions.map((q, i) => (
          <Question key={q.id} q={q} index={i} value={r.answers[q.id]} result={r} />
        ))}
      </ol>
    </>
  );
}
