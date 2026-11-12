"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FileText, Link2, Pencil, Plus, Trash2, Video } from "lucide-react";
import {
  addLesson,
  addSection,
  deleteLesson,
  deleteSection,
  moveLesson,
  moveSection,
  renameSection,
  saveLesson,
} from "@/app/dashboard/courses/actions";
import { Field, inputClass } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "VIDEO", label: "Video", icon: Video },
  { value: "TEXT", label: "Text", icon: FileText },
  { value: "LINK", label: "Link", icon: Link2 },
];
const typeIcon = Object.fromEntries(TYPES.map((t) => [t.value, t.icon]));

// Runs a server action, shows errors as toasts and refreshes server data on success.
function useRunner() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function run(fn, { success, onDone } = {}) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) {
          toast.error(res?.error ?? "Something went wrong.");
          return;
        }
        if (success) toast.success(success);
        onDone?.(res);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }
  return { run, pending };
}

function InlineAdd({ label, placeholder, onSubmit, pending, maxLength = 150 }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        <Plus className="h-4 w-4" aria-hidden /> {label}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onSubmit(value, () => {
          setValue("");
          setOpen(false);
        });
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={placeholder}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className={cn(inputClass, "h-10 min-w-0 flex-1")}
      />
      <Button type="submit" size="lg" disabled={pending || !value.trim()}>
        Add
      </Button>
      <Button type="button" variant="ghost" size="lg" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}

function LessonEditor({ lesson, onClose }) {
  const { run, pending } = useRunner();
  const [title, setTitle] = useState(lesson.title);
  const [type, setType] = useState(lesson.type);
  const [videoUrl, setVideoUrl] = useState(videoWatchUrl(lesson.videoProvider, lesson.videoRef) ?? "");
  const [linkUrl, setLinkUrl] = useState(lesson.linkUrl ?? "");
  const [contentMd, setContentMd] = useState(lesson.contentMd ?? "");
  const [isFreePreview, setIsFreePreview] = useState(lesson.isFreePreview);
  const [mdTab, setMdTab] = useState("write");
  const [errors, setErrors] = useState({});
  const id = lesson.id;

  function save() {
    setErrors({});
    run(
      async () => {
        const res = await saveLesson(id, { title, type, videoUrl, linkUrl, contentMd, isFreePreview });
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        return res;
      },
      { success: "Lesson saved" }
    );
  }

  return (
    <div className="space-y-5 border-t border-border bg-surface px-4 py-5">
      <Field label="Lesson title" htmlFor={`t-${id}`} required error={errors.title}>
        <input
          id={`t-${id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          aria-invalid={Boolean(errors.title)}
          className={inputClass}
        />
      </Field>

      <Field label="Main content" hint="Pick the main type of content. Add notes below for any lesson.">
        <div role="radiogroup" aria-label="Main content type" className="inline-flex gap-1 rounded-xl bg-background p-1">
          {TYPES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={type === value}
              onClick={() => setType(value)}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition",
                type === value ? "bg-slate-800 text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </Field>

      {type === "VIDEO" && (
        <Field
          label="Video link"
          htmlFor={`v-${id}`}
          hint="Paste a YouTube or Vimeo link. Uploading videos directly comes later."
          error={errors.videoUrl}
        >
          <input
            id={`v-${id}`}
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={Boolean(errors.videoUrl)}
            className={inputClass}
          />
        </Field>
      )}
      {type === "LINK" && (
        <Field label="Link address" htmlFor={`l-${id}`} error={errors.linkUrl}>
          <input
            id={`l-${id}`}
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com/resource"
            aria-invalid={Boolean(errors.linkUrl)}
            className={inputClass}
          />
        </Field>
      )}

      <Field
        label={type === "TEXT" ? "Lesson text" : "Notes (optional)"}
        htmlFor={`m-${id}`}
        hint="Markdown is supported: **bold**, *italic*, lists, links and headings."
        error={errors.contentMd}
      >
        <div className="rounded-xl border border-border bg-background">
          <div role="tablist" aria-label="Text mode" className="flex gap-1 border-b border-border p-1.5">
            {[
              ["write", "Write"],
              ["preview", "Preview"],
            ].map(([v, label]) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={mdTab === v}
                onClick={() => setMdTab(v)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium",
                  mdTab === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {mdTab === "write" ? (
            <textarea
              id={`m-${id}`}
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              rows={8}
              className="block w-full resize-y rounded-b-xl bg-transparent px-3 py-2.5 font-mono text-sm outline-none"
            />
          ) : (
            <div className="rich-text min-h-40 px-4 py-3 text-sm">
              {contentMd.trim() ? (
                <Markdown>{contentMd}</Markdown>
              ) : (
                <p className="text-muted-foreground">Nothing to preview yet.</p>
              )}
            </div>
          )}
        </div>
      </Field>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={isFreePreview}
          onChange={(e) => setIsFreePreview(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-brand-600"
        />
        <span>
          <span className="font-medium">Make this lesson free to preview</span>
          <span className="block text-xs text-muted-foreground">
            People who have not bought can open it from the offer page.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save lesson"}
        </Button>
        <Button variant="ghost" size="lg" onClick={onClose} disabled={pending}>
          Close
        </Button>
        <Button
          variant="destructive"
          size="lg"
          disabled={pending}
          className="ml-auto"
          onClick={() => {
            if (window.confirm(`Delete lesson "${lesson.title}"?`)) {
              run(() => deleteLesson(id), { success: "Lesson deleted", onDone: onClose });
            }
          }}
        >
          <Trash2 aria-hidden /> Delete
        </Button>
      </div>
    </div>
  );
}

function Section({ module, index, total, expandedId, setExpandedId }) {
  const { run, pending } = useRunner();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(module.title);

  function rename(e) {
    e.preventDefault();
    if (!name.trim()) return;
    run(() => renameSection(module.id, name), { success: "Section renamed", onDone: () => setRenaming(false) });
  }

  return (
    <section aria-label={module.title} className="rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white">
          Section {index + 1}
        </span>
        {renaming ? (
          <form onSubmit={rename} className="flex min-w-0 flex-1 items-center gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              aria-label="Section name"
              onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
              className={cn(inputClass, "h-9 min-w-0 flex-1")}
            />
            <Button type="submit" size="lg" disabled={pending || !name.trim()}>
              Save
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => setRenaming(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <h3 className="min-w-0 flex-1 truncate text-base font-semibold">{module.title}</h3>
        )}
        {!renaming && (
          <div className="flex items-center">
            <Button variant="ghost" size="icon" aria-label="Rename section" onClick={() => setRenaming(true)}>
              <Pencil aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move section up"
              disabled={index === 0 || pending}
              onClick={() => run(() => moveSection(module.id, -1))}
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move section down"
              disabled={index === total - 1 || pending}
              onClick={() => run(() => moveSection(module.id, 1))}
            >
              <ArrowDown aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete section"
              disabled={pending}
              onClick={() => {
                const n = module.lessons.length;
                const msg = n
                  ? `Delete "${module.title}" and its ${n} ${n === 1 ? "lesson" : "lessons"}?`
                  : `Delete "${module.title}"?`;
                if (window.confirm(msg)) run(() => deleteSection(module.id), { success: "Section deleted" });
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        )}
      </div>

      <ol className="divide-y divide-border">
        {module.lessons.map((lesson, li) => {
          const open = expandedId === lesson.id;
          const Icon = typeIcon[lesson.type] ?? FileText;
          return (
            <li key={lesson.id}>
              <div className="flex items-center gap-2 px-4 py-2.5">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpandedId(open ? null : lesson.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1 text-left hover:text-brand-700"
                >
                  {open ? <ChevronDown className="h-4 w-4 shrink-0" aria-hidden /> : <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />}
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate font-medium">
                    {li + 1}. {lesson.title}
                  </span>
                </button>
                {lesson.isFreePreview && <Badge variant="secondary">Free preview</Badge>}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${lesson.title} up`}
                  disabled={li === 0 || pending}
                  onClick={() => run(() => moveLesson(lesson.id, -1))}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${lesson.title} down`}
                  disabled={li === module.lessons.length - 1 || pending}
                  onClick={() => run(() => moveLesson(lesson.id, 1))}
                >
                  <ArrowDown aria-hidden />
                </Button>
              </div>
              {open && <LessonEditor lesson={lesson} onClose={() => setExpandedId(null)} />}
            </li>
          );
        })}
      </ol>

      <div className="px-4 py-3">
        <InlineAdd
          label="Add lesson"
          placeholder="Lesson title"
          pending={pending}
          onSubmit={(value, done) =>
            run(() => addLesson(module.id, value), {
              success: "Lesson added",
              onDone: (res) => {
                done();
                setExpandedId(res.id);
              },
            })
          }
        />
      </div>
    </section>
  );
}

export function Curriculum({ courseId, modules }) {
  const { run, pending } = useRunner();
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Create your content</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Organise lessons into sections. Use the arrows to change the order.
        </p>
      </div>

      {modules.length === 0 && (
        <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
          No sections yet. Add your first section to start.
        </p>
      )}

      {modules.map((m, i) => (
        <Section key={m.id} module={m} index={i} total={modules.length} expandedId={expandedId} setExpandedId={setExpandedId} />
      ))}

      <div className="rounded-2xl border border-dashed border-border px-4 py-4">
        <InlineAdd
          label="Add new section"
          placeholder="Section name"
          maxLength={100}
          pending={pending}
          onSubmit={(value, done) => run(() => addSection(courseId, value), { success: "Section added", onDone: done })}
        />
      </div>
    </div>
  );
}
