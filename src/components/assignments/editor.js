"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Download, FileSpreadsheet, HelpCircle, ImagePlus, Info, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { saveAssignmentAction } from "@/app/assignments/actions";
import { uploadLessonImage } from "@/app/dashboard/courses/actions";
import { SortableList, SortableRow } from "@/components/assignments/sortable";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CSV_SAMPLE, DESCRIPTION_MAX, MARKS_MAX, MAX_OPTIONS, MAX_QUESTIONS, TITLE_MAX, newId, parseCsv, questionProblem, totalMarks } from "@/lib/assignment-meta";
import { cn } from "@/lib/utils";

const NETWORK = "Network problem. Please try again.";
const input = "h-11 w-full rounded-lg border border-border bg-background px-3.5 text-[15px] outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";
const TYPES = [
  { id: "single", label: "Single answer", note: "One option is correct" },
  { id: "multiple", label: "Multiple answers", note: "Several options can be correct" },
  { id: "subjective", label: "Written answer", note: "Students type it and you mark it" },
];

const blankOption = () => ({ id: newId(), text: "", image: "", correct: false });
const blankQuestion = () => ({ id: newId(), type: "single", text: "", image: "", marks: 1, options: [blankOption(), blankOption(), blankOption(), blankOption()] });

function Switch({ label, hint, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-[15px] font-medium">
        {label}
        <Info className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <span className="sr-only">{hint}</span>
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} title={hint} onClick={() => onChange(!checked)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-primary" : "bg-slate-300")}>
        <span aria-hidden className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-[1.375rem]" : "left-0.5")} />
      </button>
    </div>
  );
}

// A picture for a question or an option: a button until one is chosen, then the picture with a cross.
function Picture({ url, onChange, label }) {
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    const data = new FormData();
    data.set("image", file);
    const res = await uploadLessonImage(data).catch(() => ({ error: NETWORK }));
    setBusy(false);
    if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
    onChange(res.url);
  }

  return (
    <div className="shrink-0">
      <input ref={box} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} className="sr-only" tabIndex={-1} aria-hidden />
      {url ? (
        <span className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-20 w-28 rounded-lg border border-border object-cover" />
          <button type="button" onClick={() => onChange("")} aria-label={`Remove ${label}`} className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => box.current?.click()} disabled={busy} aria-label={`Add ${label}`} title={`Add ${label}`} className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-slate-600 hover:bg-muted">
          {busy ? <Spinner size={18} /> : <ImagePlus className="h-5 w-5" aria-hidden />}
        </button>
      )}
    </div>
  );
}

function QuestionForm({ start, isNew, onSave, onCancel }) {
  const [q, setQ] = useState(start);
  const [error, setError] = useState("");
  const set = (patch) => {
    setError("");
    setQ((v) => ({ ...v, ...patch }));
  };
  const setOption = (id, patch) => set({ options: q.options.map((o) => (o.id === id ? { ...o, ...patch } : o)) });

  function setType(type) {
    let options = q.options.length ? q.options : [blankOption(), blankOption(), blankOption(), blankOption()];
    if (type === "single") {
      const first = options.findIndex((o) => o.correct);
      options = options.map((o, i) => ({ ...o, correct: i === first }));
    }
    set({ type, options: type === "subjective" ? [] : options });
  }

  function mark(id) {
    set({ options: q.options.map((o) => ({ ...o, correct: q.type === "single" ? o.id === id : o.id === id ? !o.correct : o.correct })) });
  }

  function save() {
    const done = { ...q, text: q.text.trim(), marks: Math.min(MARKS_MAX, Math.max(1, Math.floor(Number(q.marks) || 1))) };
    const wrong = questionProblem(done);
    if (wrong) return setError(wrong);
    onSave(done);
  }

  return (
    <div className="rounded-2xl border border-border bg-background">
      <div className="space-y-5 p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{isNew ? "Add new question" : "Edit question"}</h3>
          <button type="button" onClick={onCancel} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div role="radiogroup" aria-label="Question type" className="inline-flex flex-wrap gap-1 rounded-xl border border-border p-1.5">
          {TYPES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={q.type === t.id} title={t.note} onClick={() => setType(t.id)} className={cn("h-10 rounded-lg px-4 text-sm font-semibold", q.type === t.id ? "bg-slate-800 text-white" : "hover:bg-muted")}>
              {t.label}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="q-text" className="mb-1.5 block text-[15px] font-medium">Question</label>
          <div className="flex items-start gap-3">
            <textarea id="q-text" value={q.text} onChange={(e) => set({ text: e.target.value })} placeholder="Type your question here…" rows={2} maxLength={1000} className={cn(input, "h-auto py-2.5")} />
            <Picture url={q.image} onChange={(image) => set({ image })} label="question picture" />
          </div>
        </div>
        {q.type !== "subjective" && (
          <div>
            <p className="mb-2 text-[15px] font-medium">
              Options
              <span className="ml-3 rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                Click the {q.type === "single" ? "circle" : "boxes"} to mark what is correct.
              </span>
            </p>
            <SortableList items={q.options} onChange={(options) => set({ options })}>
              <ul className="space-y-3">
                {q.options.map((o, i) => (
                  <SortableRow key={o.id} id={o.id} label={`option ${i + 1}`} className={cn("flex items-center gap-3 rounded-xl border p-3", o.correct ? "border-brand-600 bg-brand-50" : "border-border bg-background")}>
                    {(handle) => (
                      <>
                        {handle}
                        <button type="button" role={q.type === "single" ? "radio" : "checkbox"} aria-checked={o.correct} aria-label={`Option ${i + 1} is correct`} onClick={() => mark(o.id)} className={cn("flex h-6 w-6 shrink-0 items-center justify-center border-2", q.type === "single" ? "rounded-full" : "rounded-md", o.correct ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white")}>
                          {o.correct && <Check className="h-4 w-4" aria-hidden />}
                        </button>
                        <input value={o.text} onChange={(e) => setOption(o.id, { text: e.target.value })} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`} maxLength={500} className={input} />
                        <Picture url={o.image} onChange={(image) => setOption(o.id, { image })} label={`picture for option ${i + 1}`} />
                        <button type="button" onClick={() => set({ options: q.options.filter((x) => x.id !== o.id) })} disabled={q.options.length <= 2} aria-label={`Delete option ${i + 1}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-40">
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </>
                    )}
                  </SortableRow>
                ))}
              </ul>
            </SortableList>
            {q.options.length < MAX_OPTIONS && (
              <Button variant="outline" size="lg" className="mt-3" onClick={() => set({ options: [...q.options, blankOption()] })}>
                <Plus aria-hidden /> Add option
              </Button>
            )}
          </div>
        )}
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-5">
        <label className="flex items-center gap-3 text-[15px] font-medium">
          Marks
          <input type="number" min={1} max={MARKS_MAX} value={q.marks} onChange={(e) => set({ marks: e.target.value })} className={cn(input, "w-28")} />
        </label>
        <div className="flex gap-2">
          <Button variant="outline" size="lg" onClick={onCancel}>Cancel</Button>
          <Button size="lg" onClick={save}>Save question</Button>
        </div>
      </div>
    </div>
  );
}

function IconButton({ label, onClick, disabled, danger, children }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cn("flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40", danger ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-muted text-slate-700 hover:bg-slate-200")}>
      {children}
    </button>
  );
}

function QuestionCard({ q, index, count, onEdit, onCopy, onDelete }) {
  return (
    <SortableRow id={q.id} label={`question ${index + 1}`} className="rounded-2xl border border-border bg-background p-4">
      {(handle) => (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="shrink-0 rounded-md bg-slate-900 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Question {index + 1}</span>
              <p className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] font-medium">{q.text}</p>
            </div>
            <div className="flex gap-1.5">
              <IconButton label="Duplicate" onClick={onCopy} disabled={count >= MAX_QUESTIONS}><Copy className="h-4 w-4" aria-hidden /></IconButton>
              <IconButton label="Edit" onClick={onEdit}><Pencil className="h-4 w-4" aria-hidden /></IconButton>
              <IconButton label="Delete" onClick={onDelete} danger><Trash2 className="h-4 w-4" aria-hidden /></IconButton>
              {handle}
            </div>
          </div>
          {q.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.image} alt="" className="mt-3 max-h-48 rounded-lg border border-border" />
          )}
          {q.type === "subjective" ? (
            <p className="mt-3 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">Students type their answer. You mark it.</p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {q.options.map((o) => (
                <li key={o.id} className={cn("flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-[15px]", o.correct ? "border-brand-600 bg-brand-50" : "border-border")}>
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center border-2", q.type === "single" ? "rounded-full" : "rounded", o.correct ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300")}>
                    {o.correct && <Check className="h-3 w-3" aria-label="Correct" />}
                  </span>
                  {o.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.image} alt="" className="h-10 w-14 rounded object-cover" />
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{o.text}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-right text-sm text-muted-foreground">Marks: <span className="font-semibold text-foreground">{q.marks}</span></p>
        </>
      )}
    </SortableRow>
  );
}

function ImportPanel({ room, onImport, onCancel }) {
  const [parsed, setParsed] = useState(null); // { name, questions } or { error }
  const box = useRef(null);

  async function read(file) {
    if (!file) return;
    if (file.size > 1024 * 1024) return setParsed({ error: "The file can be up to 1 MB." });
    const res = parseCsv(await file.text());
    if (res.questions && res.questions.length > room) return setParsed({ error: `There is room for only ${room} more questions.` });
    setParsed(res.error ? res : { ...res, name: file.name });
  }

  function sample() {
    const url = URL.createObjectURL(new Blob([CSV_SAMPLE], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "assignment-sample.csv" });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-5">
      <h2 className="text-2xl font-semibold">Import questions</h2>
      <p className="mt-1 text-sm text-muted-foreground">Add many questions at once from a CSV file.</p>
      <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-muted">
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read(e.dataTransfer.files?.[0]); }} className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <FileSpreadsheet className="h-16 w-16 text-slate-600" aria-hidden />
          <p className="text-lg">Drag your CSV file here, or</p>
          <input ref={box} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
          <Button size="lg" onClick={() => box.current?.click()}><Upload aria-hidden /> Choose CSV</Button>
          <p className="text-sm text-muted-foreground">Up to {MAX_QUESTIONS} questions</p>
          {parsed?.questions && <p className="font-semibold text-emerald-700">{parsed.name}: {parsed.questions.length} questions ready</p>}
          {parsed?.error && <p role="alert" className="font-semibold text-destructive">{parsed.error}</p>}
        </div>
        <button type="button" onClick={sample} className="flex w-full items-center justify-center gap-2 border-t border-border py-4 text-sm font-semibold text-sky-700 hover:bg-slate-200/60">
          <Download className="h-4 w-4" aria-hidden /> Download a sample file
        </button>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" size="lg" onClick={onCancel}>Cancel</Button>
        <Button size="lg" disabled={!parsed?.questions} onClick={() => onImport(parsed.questions)}>Import</Button>
      </div>
    </div>
  );
}

export function AssignmentEditor({ data }) {
  const router = useRouter();
  const [form, setForm] = useState({
    title: data.title,
    description: data.description,
    passPercent: data.passPercent,
    enforcePass: data.enforcePass,
    timed: data.timeLimitMin !== null,
    timeLimitMin: data.timeLimitMin ?? 30,
    allowRetake: data.allowRetake,
  });
  const [questions, setQuestions] = useState(data.questions);
  const [published, setPublished] = useState(data.published);
  const [editing, setEditing] = useState(null); // { question, isNew }
  const [importing, setImporting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const back = `/dashboard/courses/${data.courseId}`;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch) => {
    setDirty(true);
    setForm((v) => ({ ...v, ...patch }));
  };
  const change = (next) => {
    setDirty(true);
    setQuestions(next);
  };

  function save(publish, then) {
    startTransition(async () => {
      const res = await saveAssignmentAction(data.lessonId, { ...form, timeLimitMin: form.timed ? form.timeLimitMin : null, questions }, publish).catch(() => ({ error: NETWORK }));
      if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
      setDirty(false);
      setPublished(res.published);
      if (then) return then();
      toast.success(publish ? "Assignment published" : "Saved as draft");
      router.refresh();
    });
  }

  // A new tab keeps this editor open; it is opened before saving so the browser does not block it.
  function preview() {
    const tab = window.open("", "_blank");
    if (!tab) return void toast.error("Allow pop-ups to see the preview.");
    save(undefined, () => (tab.location.href = `${back}/preview/${data.lessonId}`));
  }

  async function leave(e) {
    if (!dirty) return;
    e.preventDefault();
    if (await askConfirm({ title: "Leave without saving?", message: "Your changes to this assignment will be lost.", action: "Leave" })) router.push(back);
  }

  async function remove(id) {
    if (await askConfirm({ title: "Delete question", message: "Are you sure you want to delete this question?" })) change(questions.filter((q) => q.id !== id));
  }

  function saveQuestion(q) {
    change(editing.isNew ? [...questions, q] : questions.map((x) => (x.id === q.id ? q : x)));
    setEditing(null);
  }

  const add = () => setEditing({ question: blankQuestion(), isNew: true });
  const full = questions.length >= MAX_QUESTIONS;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
        <Link href={back} onClick={leave} className="flex flex-1 items-center gap-3 text-[15px] font-semibold text-sky-700">
          <ArrowLeft className="h-5 w-5 text-foreground" aria-hidden /> Back to course
        </Link>
        <span className={cn("rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{published ? "Published" : "Draft"}</span>
        <Button variant="outline" size="lg" onClick={preview} disabled={pending}>Preview as learner</Button>
        <Button variant="secondary" size="lg" onClick={() => save(false)} disabled={pending}>Save as draft</Button>
        <Button size="lg" onClick={() => save(true)} disabled={pending || !questions.length}>{pending && <Spinner size={16} />} Publish</Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        <aside className="shrink-0 space-y-6 border-b border-border bg-background p-5 md:w-96 md:overflow-y-auto md:border-b-0 md:border-r">
          <div>
            <label htmlFor="a-title" className="mb-1.5 flex justify-between text-[15px] font-medium">
              Assignment title <span className="text-xs text-muted-foreground">{form.title.length} / {TITLE_MAX}</span>
            </label>
            <input id="a-title" value={form.title} maxLength={TITLE_MAX} onChange={(e) => set({ title: e.target.value })} className={input} />
          </div>
          <div>
            <label htmlFor="a-desc" className="mb-1.5 block text-[15px] font-medium">Description</label>
            <textarea id="a-desc" value={form.description} maxLength={DESCRIPTION_MAX} rows={4} onChange={(e) => set({ description: e.target.value })} placeholder="Tell students what this assignment is about" className={cn(input, "h-auto py-2.5")} />
          </div>
          <div>
            <label htmlFor="a-pass" className="mb-1.5 block text-[15px] font-medium">Passing percentage</label>
            <div className="flex">
              <input id="a-pass" type="number" min={1} max={100} value={form.passPercent} onChange={(e) => set({ passPercent: e.target.value })} className={cn(input, "rounded-r-none")} />
              <span className="flex w-12 items-center justify-center rounded-r-lg border border-l-0 border-border">%</span>
            </div>
          </div>
          <Switch label="Must pass to complete" hint="The lesson counts as complete only after a pass. Students can try again until they pass." checked={form.enforcePass} onChange={(enforcePass) => set({ enforcePass })} />
          <div className="space-y-3">
            <Switch label="Time limit" hint="Students have this long once they start." checked={form.timed} onChange={(timed) => set({ timed })} />
            {form.timed && (
              <label className="flex items-center gap-3 text-sm">
                <input type="number" min={1} max={600} value={form.timeLimitMin} onChange={(e) => set({ timeLimitMin: e.target.value })} className={cn(input, "w-28")} /> minutes
              </label>
            )}
          </div>
          <Switch label="Allow retakes" hint="Students can take it again after handing it in." checked={form.allowRetake} onChange={(allowRetake) => set({ allowRetake })} />
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 md:overflow-y-auto">
          <div className="min-h-full rounded-2xl border border-border bg-background">
            {importing ? (
              <ImportPanel
                room={MAX_QUESTIONS - questions.length}
                onCancel={() => setImporting(false)}
                onImport={(more) => {
                  change([...questions, ...more.map((q) => ({ ...q, id: newId() }))]);
                  setImporting(false);
                  toast.success(`${more.length} questions added. Save to keep them.`);
                }}
              />
            ) : (
              <div className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-semibold [overflow-wrap:anywhere]">{form.title || "Untitled assignment"}</h2>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Questions: <span className="font-semibold text-foreground">{questions.length}</span>
                      <span className="mx-3 text-slate-300">|</span>
                      Total marks: <span className="font-semibold text-foreground">{totalMarks(questions)}</span>
                    </p>
                  </div>
                  <Button variant="outline" size="lg" onClick={() => setImporting(true)} disabled={full}><Download aria-hidden /> Import questions</Button>
                </div>

                {!questions.length && !editing ? (
                  <div className="flex flex-col items-center gap-3 py-24 text-center">
                    <HelpCircle className="h-16 w-16 text-slate-500" aria-hidden />
                    <p className="text-lg font-semibold">Add questions</p>
                    <p className="text-sm text-muted-foreground">Write them one by one, or import a CSV file.</p>
                    <Button size="lg" onClick={add}><Plus aria-hidden /> Add question</Button>
                  </div>
                ) : (
                  <>
                    <SortableList items={questions} onChange={change}>
                      <ul className="mt-5 space-y-4">
                        {questions.map((q, i) =>
                          editing?.question.id === q.id ? (
                            <li key={q.id}><QuestionForm start={editing.question} onSave={saveQuestion} onCancel={() => setEditing(null)} /></li>
                          ) : (
                            <QuestionCard
                              key={q.id}
                              q={q}
                              index={i}
                              count={questions.length}
                              onEdit={() => setEditing({ question: q, isNew: false })}
                              onCopy={() => change([...questions.slice(0, i + 1), { ...q, id: newId(), options: q.options.map((o) => ({ ...o, id: newId() })) }, ...questions.slice(i + 1)])}
                              onDelete={() => remove(q.id)}
                            />
                          )
                        )}
                      </ul>
                    </SortableList>
                    <div className="mt-4">
                      {editing?.isNew ? (
                        <QuestionForm key={editing.question.id} start={editing.question} isNew onSave={saveQuestion} onCancel={() => setEditing(null)} />
                      ) : (
                        !full && (
                          <button type="button" onClick={add} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400 py-4 text-sm font-bold uppercase tracking-wide hover:bg-muted">
                            <Plus className="h-4 w-4" aria-hidden /> Add new question
                          </button>
                        )
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
