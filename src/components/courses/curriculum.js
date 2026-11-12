"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { FileText, GripVertical, Link2, Plus, Trash2, Video } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { videoWatchUrl } from "@/lib/video";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "VIDEO", label: "Video", icon: Video },
  { value: "TEXT", label: "Text", icon: FileText },
  { value: "LINK", label: "Link", icon: Link2 },
];
const typeIcon = Object.fromEntries(TYPES.map((t) => [t.value, t.icon]));

// Right-pointing "arrow" shape used for section labels and the Add new section button.
const ARROW = "[clip-path:polygon(0_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,0_100%)]";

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

function InlineAdd({ label, placeholder, onSubmit, pending, maxLength = 150, trigger }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  if (!open) return trigger(() => setOpen(true));
  return (
    <form
      aria-label={label}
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
        className={cn(inputClass, "h-10 min-w-0 flex-1 bg-background")}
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

function MoreMenu({ label, disabled, children }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        disabled={disabled}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-700 outline-none transition hover:bg-black/5 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <GripVertical className="h-5 w-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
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
    <div className="space-y-5 rounded-b-xl border-t border-border bg-background px-4 py-5">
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

      <Field
        label="Select the main type of content"
        hint="Add a video, a text lesson or a link. You can add notes below for any lesson."
      >
        <div role="radiogroup" aria-label="Main content type" className="inline-flex gap-1 rounded-xl bg-surface p-1">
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

function ChapterRow({ lesson, number, index, total, open, onToggle, onClose, run, pending }) {
  const Icon = typeIcon[lesson.type] ?? FileText;
  return (
    <li className="rounded-xl bg-slate-100">
      <div className="flex items-center gap-2 px-4 py-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden
            className={cn(
              "inline-block h-0 w-0 shrink-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-slate-800 transition-transform",
              open && "rotate-90"
            )}
          />
          <span className="shrink-0 font-semibold">Chapter {number}:</span>
          <Icon className="h-4 w-4 shrink-0 text-slate-600" aria-hidden />
          <span className="truncate">{lesson.title}</span>
        </button>
        {lesson.isFreePreview && <Badge variant="secondary">Free preview</Badge>}
        <Button
          variant="secondary"
          size="lg"
          className="h-10 bg-slate-200 px-4 font-semibold text-slate-900 hover:bg-slate-300"
          onClick={() => !open && onToggle()}
        >
          <Plus aria-hidden /> Content
        </Button>
        <MoreMenu label={`Chapter options for ${lesson.title}`} disabled={pending}>
          <DropdownMenuItem disabled={index === 0} onClick={() => run(() => moveLesson(lesson.id, -1))}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === total - 1} onClick={() => run(() => moveLesson(lesson.id, 1))}>
            Move down
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              if (window.confirm(`Delete lesson "${lesson.title}"?`)) {
                run(() => deleteLesson(lesson.id), { success: "Lesson deleted", onDone: onClose });
              }
            }}
          >
            <Trash2 aria-hidden /> Delete chapter
          </DropdownMenuItem>
        </MoreMenu>
      </div>
      {open && <LessonEditor lesson={lesson} onClose={onClose} />}
    </li>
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
    <section aria-label={module.title} className="rounded-2xl border border-border bg-background pb-5">
      <div className="flex items-start justify-between gap-3 pt-5">
        {renaming ? (
          <form onSubmit={rename} className="flex min-w-0 flex-1 items-center gap-2 px-5">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              aria-label="Section name"
              onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
              className={cn(inputClass, "h-10 min-w-0 flex-1")}
            />
            <Button type="submit" size="lg" disabled={pending || !name.trim()}>
              Save
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => setRenaming(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <h3
            className={cn(
              "-ml-px min-w-0 max-w-[75%] truncate bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold text-white",
              ARROW
            )}
          >
            {module.title}
          </h3>
        )}
        {!renaming && (
          <div className="pr-4">
            <MoreMenu label={`Section options for ${module.title}`} disabled={pending}>
              <DropdownMenuItem onClick={() => setRenaming(true)}>Rename section</DropdownMenuItem>
              <DropdownMenuItem disabled={index === 0} onClick={() => run(() => moveSection(module.id, -1))}>
                Move section up
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === total - 1} onClick={() => run(() => moveSection(module.id, 1))}>
                Move section down
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  const n = module.lessons.length;
                  const msg = n
                    ? `Delete "${module.title}" and its ${n} ${n === 1 ? "lesson" : "lessons"}?`
                    : `Delete "${module.title}"?`;
                  if (window.confirm(msg)) run(() => deleteSection(module.id), { success: "Section deleted" });
                }}
              >
                <Trash2 aria-hidden /> Delete section
              </DropdownMenuItem>
            </MoreMenu>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-3 px-5 sm:pl-12 sm:pr-5">
        <ol className="space-y-3">
          {module.lessons.map((lesson, li) => (
            <ChapterRow
              key={lesson.id}
              lesson={lesson}
              number={li + 1}
              index={li}
              total={module.lessons.length}
              open={expandedId === lesson.id}
              onToggle={() => setExpandedId(expandedId === lesson.id ? null : lesson.id)}
              onClose={() => setExpandedId(null)}
              run={run}
              pending={pending}
            />
          ))}
        </ol>

        <div className="pt-1">
          <InlineAdd
            label="Add chapter"
            placeholder="Lesson title"
            pending={pending}
            trigger={(open) => (
              <button
                type="button"
                onClick={open}
                className="flex items-center gap-2 py-1 text-sm font-medium text-sky-600 hover:text-sky-700"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add more chapters
              </button>
            )}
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
      </div>
    </section>
  );
}

export function Curriculum({ courseId, modules }) {
  const { run, pending } = useRunner();
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="border-b border-border px-6 py-5">
        <h2 className="text-xl font-semibold">Create your content</h2>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        {modules.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
            No sections yet. Add your first section to start.
          </p>
        )}

        {modules.map((m, i) => (
          <Section
            key={m.id}
            module={m}
            index={i}
            total={modules.length}
            expandedId={expandedId}
            setExpandedId={setExpandedId}
          />
        ))}

        <div className="rounded-2xl border border-border bg-background px-5 py-4">
          <InlineAdd
            label="Add section"
            placeholder="Section name"
            maxLength={100}
            pending={pending}
            trigger={(open) => (
              <button
                type="button"
                onClick={open}
                className="relative inline-flex items-center gap-2 py-3 pl-5 pr-10 text-base font-semibold text-slate-900 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <svg
                  aria-hidden
                  className="absolute inset-0 h-full w-full text-slate-700"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <polygon
                    points="0.5,0.5 92,0.5 99.5,50 92,99.5 0.5,99.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <Plus className="relative h-5 w-5" aria-hidden />
                <span className="relative">Add new section</span>
              </button>
            )}
            onSubmit={(value, done) => run(() => addSection(courseId, value), { success: "Section added", onDone: done })}
          />
        </div>
      </div>
    </div>
  );
}
