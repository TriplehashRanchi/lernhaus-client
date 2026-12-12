"use client";

import { useState } from "react";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import {
  addLesson,
  addSection,
  deleteLesson,
  deleteSection,
  renameLesson,
  renameSection,
} from "@/app/dashboard/courses/actions";
import { inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { LessonBody, TypeBadge, hasContent } from "@/components/courses/lesson-content";
import { useCurriculumDrag } from "@/components/courses/use-curriculum-drag";
import { useRunner } from "@/components/courses/use-runner";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

// Right-pointing "arrow" shape used for section labels and the Add new section button.
const ARROW = "[clip-path:polygon(0_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,0_100%)]";

// The grip that a section or chapter is dragged by. The last three values come from useSortable.
function DragHandle({ label, disabled, setNode, attributes, listeners }) {
  return (
    <button
      type="button"
      ref={setNode}
      {...attributes}
      {...listeners}
      aria-label={label}
      title={disabled ? "Close the chapter to move it" : "Drag to move"}
      disabled={disabled}
      className="flex h-9 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-slate-700 outline-none transition hover:bg-black/5 focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
    >
      <GripVertical className="h-5 w-5" aria-hidden />
    </button>
  );
}

// Other items slide aside to make room; the dragged one leaves a faded gap where it will land.
const sliding = (transform, transition) => ({ transform: CSS.Translate.toString(transform), transition });

function RoundIconButton({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-300/70 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

// Shared by "Add more chapters" and the pencil button: just the chapter title.
function ChapterForm({ number, colon, initialTitle = "", placeholder, onSubmit, onCancel, pending }) {
  const [title, setTitle] = useState(initialTitle);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) onSubmit(title);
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
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="h-10 bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300/50"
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

function ChapterRow({ lesson, number, open, onToggle, onClose, run, pending }) {
  const [editing, setEditing] = useState(false);
  // An open chapter stays put, so closing it by dragging cannot interrupt an upload.
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: lesson.id, data: { type: "chapter" }, disabled: { draggable: open || editing } });
  const withContent = hasContent(lesson);

  async function remove() {
    if (await askConfirm({ title: "Delete chapter", message: `Are you sure you want to delete the chapter "${lesson.title}"?` })) {
      run(() => deleteLesson(lesson.id), { success: "Lesson deleted", onDone: onClose });
    }
  }

  if (editing) {
    return (
      <li ref={setNodeRef} style={sliding(transform, transition)} className="rounded-xl bg-slate-100">
        <ChapterForm
          number={number}
          colon
          initialTitle={lesson.title}
          pending={pending}
          onCancel={() => setEditing(false)}
          onSubmit={(title) =>
            run(() => renameLesson(lesson.id, title), {
              success: "Chapter updated",
              onDone: () => setEditing(false),
            })
          }
        />
      </li>
    );
  }

  return (
    <li ref={setNodeRef} style={sliding(transform, transition)} className={cn("group overflow-hidden rounded-xl bg-slate-100", isDragging && "opacity-40")}>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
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
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-initial sm:flex-nowrap"
        >
          <span className="shrink-0 font-semibold">Chapter {number}:</span>
          <TypeBadge lesson={lesson} />
          <span className="basis-full break-words sm:basis-auto sm:truncate">{lesson.title}</span>
        </button>
        <div
          className={cn(
            "order-last flex w-full shrink-0 items-center justify-end gap-1.5 transition-opacity sm:order-none sm:w-auto sm:justify-start",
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
        <button type="button" aria-hidden tabIndex={-1} onClick={onToggle} className="hidden h-8 min-w-0 flex-1 sm:block" />
        {!withContent && (
          <Button
            variant="secondary"
            size="lg"
            className="h-10 bg-slate-200 px-4 font-semibold text-slate-900 hover:bg-slate-300/50"
            onClick={() => !open && onToggle()}
          >
            <Plus aria-hidden /> Content
          </Button>
        )}
        <DragHandle label={`Move chapter ${lesson.title}`} disabled={open || pending} setNode={setActivatorNodeRef} attributes={attributes} listeners={listeners} />
      </div>
      {open && (
        <div className="border-t border-slate-200">
          <LessonBody lesson={lesson} onClose={onClose} />
        </div>
      )}
    </li>
  );
}

function Section({ module, compact, expandedId, setExpandedId }) {
  const { run, pending } = useRunner();
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: module.id, data: { type: "section" }, disabled: { draggable: renaming } });

  async function removeSection() {
    const n = module.lessons.length;
    const inside = n ? ` and its ${n} ${n === 1 ? "chapter" : "chapters"}` : "";
    if (await askConfirm({ title: "Delete section", message: `Are you sure you want to delete the section "${module.title}"${inside}?` })) run(() => deleteSection(module.id), { success: "Section deleted" });
  }

  return (
    <section
      ref={setNodeRef}
      style={sliding(transform, transition)}
      aria-label={module.title}
      className={cn("rounded-2xl border border-border bg-background pb-5", isDragging && "opacity-40")}
    >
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
            <DragHandle label={`Move section ${module.title}`} disabled={pending} setNode={setActivatorNodeRef} attributes={attributes} listeners={listeners} />
          </div>
        </div>
      )}

      {/* Hidden, not removed, while sections are dragged: an open chapter keeps what it is doing. */}
      <div className={cn("mt-4 space-y-3 px-5 sm:pl-12 sm:pr-5", compact && "hidden")}>
        <SortableContext items={module.lessons.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-3">
            {module.lessons.map((lesson, li) => (
              <ChapterRow
                key={lesson.id}
                lesson={lesson}
                number={li + 1}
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
                  onSubmit={(title) =>
                    run(() => addLesson(module.id, title), {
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
        </SortableContext>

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

// What follows the pointer while dragging.
function DragPreview({ sections, active }) {
  const section = sections.find((s) => s.id === active.id);
  if (section) {
    return (
      <div className="flex cursor-grabbing items-center justify-between gap-3 rounded-2xl border border-border bg-background py-4 pr-4 shadow-lg">
        <p className={cn("-ml-px min-w-0 max-w-[75%] truncate bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold text-white", ARROW)}>{section.title}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center">
          <GripVertical className="h-5 w-5" aria-hidden />
        </span>
      </div>
    );
  }
  const owner = sections.find((s) => s.lessons.some((l) => l.id === active.id));
  if (!owner) return null;
  const index = owner.lessons.findIndex((l) => l.id === active.id);
  const lesson = owner.lessons[index];
  return (
    <div className="flex cursor-grabbing items-center gap-3 rounded-xl bg-slate-100 px-4 py-3 shadow-lg ring-1 ring-slate-300">
      <span aria-hidden className="inline-block h-0 w-0 shrink-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-slate-800" />
      <span className="shrink-0 font-semibold">Chapter {index + 1}:</span>
      <TypeBadge lesson={lesson} />
      <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center">
        <GripVertical className="h-5 w-5" aria-hidden />
      </span>
    </div>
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
            "-ml-px h-10 w-fit min-w-32 max-w-[75%] truncate bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold text-white",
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
          className="h-10 bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300/50"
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
  const { sections, active, context } = useCurriculumDrag(courseId, modules);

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

        <DndContext {...context}>
          <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-5 empty:hidden">
              {sections.map((m) => (
                <Section key={m.id} module={m} compact={active?.type === "section"} expandedId={expandedId} setExpandedId={setExpandedId} />
              ))}
            </div>
          </SortableContext>
          <DragOverlay>{active ? <DragPreview sections={sections} active={active} /> : null}</DragOverlay>
        </DndContext>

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
