"use client";

import { useState } from "react";
import { FileText, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import {
  addLesson,
  addSection,
  deleteLesson,
  deleteSection,
  moveLesson,
  moveSection,
  renameLesson,
  renameSection,
} from "@/app/dashboard/courses/actions";
import { inputClass } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LessonBody, hasContent, typeIcon } from "@/components/courses/lesson-content";
import { useRunner } from "@/components/courses/use-runner";
import { cn } from "@/lib/utils";

// Right-pointing "arrow" shape used for section labels and the Add new section button.
const ARROW = "[clip-path:polygon(0_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,0_100%)]";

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

function RoundIconButton({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-300/70 text-slate-800 outline-none transition hover:bg-slate-300 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50",
        checked ? "bg-brand-600" : "bg-slate-400"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
          checked ? "left-[1.375rem]" : "left-0.5"
        )}
      />
    </button>
  );
}

// Shared by "Add more chapters" and the pencil button: title plus the free-preview switch.
function ChapterForm({ number, colon, initialTitle = "", initialFree = false, placeholder, onSubmit, onCancel, pending }) {
  const [title, setTitle] = useState(initialTitle);
  const [free, setFree] = useState(initialFree);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) onSubmit(title, free);
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="inline-block h-0 w-0 shrink-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-slate-800"
        />
        <span className="shrink-0 font-semibold">
          Chapter {number}
          {colon ? ":" : ""}
        </span>
      </div>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={150}
        placeholder={placeholder}
        aria-label="Chapter title"
        className="h-11 w-full rounded-lg border border-amber-400 bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-amber-400/30"
      />
      <span aria-hidden />
      <div className="flex items-center gap-3 text-sm">
        <Switch checked={free} onChange={setFree} label="Make this chapter free to preview" />
        <span>Make this chapter free for people who have not bought</span>
        <span
          title="Visitors can open this chapter from the offer page without buying."
          aria-label="Visitors can open this chapter from the offer page without buying."
          className="flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-slate-500 text-[10px] font-semibold text-slate-600"
        >
          i
        </span>
      </div>
      <span aria-hidden />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="h-10 bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          className="h-10 bg-slate-900 px-5 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-500 disabled:opacity-100"
          disabled={pending || !title.trim()}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function ChapterRow({ lesson, number, index, total, open, onToggle, onClose, run, pending }) {
  const [editing, setEditing] = useState(false);
  const Icon = hasContent(lesson) ? (typeIcon[lesson.type] ?? FileText) : FileText;

  function remove() {
    if (window.confirm(`Delete lesson "${lesson.title}"?`)) {
      run(() => deleteLesson(lesson.id), { success: "Lesson deleted", onDone: onClose });
    }
  }

  if (editing) {
    return (
      <li className="rounded-xl bg-slate-100">
        <ChapterForm
          number={number}
          colon
          initialTitle={lesson.title}
          initialFree={lesson.isFreePreview}
          pending={pending}
          onCancel={() => setEditing(false)}
          onSubmit={(title, free) =>
            run(() => renameLesson(lesson.id, title, free), {
              success: "Chapter updated",
              onDone: () => setEditing(false),
            })
          }
        />
      </li>
    );
  }

  return (
    <li className="group overflow-hidden rounded-xl bg-slate-100">
      <div className="flex items-center gap-3 px-4 py-3">
        <span
          aria-hidden
          className={cn(
            "inline-block h-0 w-0 shrink-0 cursor-pointer border-y-[5px] border-l-[8px] border-y-transparent border-l-slate-800 transition-transform",
            open && "rotate-90"
          )}
          onClick={onToggle}
        />
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="shrink-0 font-semibold">Chapter {number}:</span>
          <Icon className="h-4 w-4 shrink-0 text-slate-700" aria-hidden />
          <span className="truncate">{lesson.title}</span>
        </button>
        <div
          className={cn(
            "flex shrink-0 items-center gap-1.5 transition-opacity",
            open
              ? "opacity-100"
              : "opacity-0 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
          )}
        >
          <RoundIconButton label="Edit chapter" onClick={() => setEditing(true)} disabled={pending}>
            <Pencil className="h-3.5 w-3.5" aria-hidden />
          </RoundIconButton>
          <RoundIconButton label="Delete chapter" onClick={remove} disabled={pending}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </RoundIconButton>
        </div>
        {/* Empty space in the row also toggles it. */}
        <button type="button" aria-hidden tabIndex={-1} onClick={onToggle} className="h-8 min-w-0 flex-1" />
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
          <DropdownMenuItem variant="destructive" onClick={remove}>
            <Trash2 aria-hidden /> Delete chapter
          </DropdownMenuItem>
        </MoreMenu>
      </div>
      {open && (
        <div className="border-t border-slate-200">
          <LessonBody lesson={lesson} onClose={onClose} />
        </div>
      )}
    </li>
  );
}

function Section({ module, index, total, expandedId, setExpandedId }) {
  const { run, pending } = useRunner();
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);

  function removeSection() {
    const n = module.lessons.length;
    const msg = n
      ? `Delete "${module.title}" and its ${n} ${n === 1 ? "lesson" : "lessons"}?`
      : `Delete "${module.title}"?`;
    if (window.confirm(msg)) run(() => deleteSection(module.id), { success: "Section deleted" });
  }

  return (
    <section aria-label={module.title} className="rounded-2xl border border-border bg-background pb-5">
      {renaming ? (
        <SectionForm
          label="Edit section"
          initialTitle={module.title}
          pending={pending}
          onCancel={() => setRenaming(false)}
          onSubmit={(title) =>
            run(() => renameSection(module.id, title), {
              success: "Section renamed",
              onDone: () => setRenaming(false),
            })
          }
        />
      ) : (
        <div className="group flex items-start justify-between gap-3 pt-5">
          <h3
            className={cn(
              "-ml-px min-w-0 max-w-[75%] truncate bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold text-white",
              ARROW
            )}
          >
            {module.title}
          </h3>
          <div className="flex items-center gap-1.5 pr-4">
            <div className="flex items-center gap-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
              <RoundIconButton label="Edit section" onClick={() => setRenaming(true)} disabled={pending}>
                <Pencil className="h-3.5 w-3.5" aria-hidden />
              </RoundIconButton>
              <RoundIconButton label="Delete section" onClick={removeSection} disabled={pending}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </RoundIconButton>
            </div>
            <MoreMenu label={`Section options for ${module.title}`} disabled={pending}>
              <DropdownMenuItem onClick={() => setRenaming(true)}>Rename section</DropdownMenuItem>
              <DropdownMenuItem disabled={index === 0} onClick={() => run(() => moveSection(module.id, -1))}>
                Move section up
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === total - 1} onClick={() => run(() => moveSection(module.id, 1))}>
                Move section down
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={removeSection}>
                <Trash2 aria-hidden /> Delete section
              </DropdownMenuItem>
            </MoreMenu>
          </div>
        </div>
      )}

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
          {adding && (
            <li className="rounded-xl bg-slate-100">
              <ChapterForm
                number={module.lessons.length + 1}
                placeholder="Add a title…"
                pending={pending}
                onCancel={() => setAdding(false)}
                onSubmit={(title, free) =>
                  run(() => addLesson(module.id, title, free), {
                    success: "Lesson added",
                    onDone: (res) => {
                      setAdding(false);
                      setExpandedId(res.id);
                    },
                  })
                }
              />
            </li>
          )}
        </ol>

        <div className="pt-1">
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex items-center gap-2 py-1 text-sm font-medium text-sky-600 hover:text-sky-700"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add more chapters
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// Used to add a section and to edit one: a black arrow label that shows the title as you
// type, then the input with Cancel and Save.
function SectionForm({ initialTitle = "", className, label, pending, onSubmit, onCancel }) {
  const [title, setTitle] = useState(initialTitle);
  const unchanged = initialTitle !== "" && title.trim() === initialTitle;
  return (
    <form
      aria-label={label}
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && !unchanged) onSubmit(title);
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className={className}
    >
      <div className="pt-5">
        <div
          aria-hidden
          className={cn(
            "-ml-px h-10 min-w-52 max-w-[75%] truncate bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold text-white",
            ARROW
          )}
        >
          {title}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 px-5 sm:pl-12 sm:pr-5">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          placeholder="Add a title… (e.g. Getting Started: Introduction)"
          aria-label="Section name"
          className="h-11 min-w-0 flex-1 rounded-lg border border-amber-400 bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-amber-400/30"
        />
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="h-10 bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          className="h-10 bg-slate-900 px-5 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-500 disabled:opacity-100"
          disabled={pending || !title.trim() || unchanged}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

export function Curriculum({ courseId, modules }) {
  const { run, pending } = useRunner();
  const [expandedId, setExpandedId] = useState(null);
  const [adding, setAdding] = useState(false);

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

        {adding ? (
          <SectionForm
            label="New section"
            className="rounded-2xl border border-border bg-background pb-5"
            pending={pending}
            onCancel={() => setAdding(false)}
            onSubmit={(title) =>
              run(() => addSection(courseId, title), { success: "Section added", onDone: () => setAdding(false) })
            }
          />
        ) : (
          <div className="rounded-2xl border border-border bg-background px-5 py-4">
            <button
              type="button"
              onClick={() => setAdding(true)}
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
          </div>
        )}
      </div>
    </div>
  );
}
