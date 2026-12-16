"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { addTags, removeTag } from "@/app/dashboard/leads/actions";
import { useRunner } from "@/components/courses/use-runner";
import { MAX_TAGS, MAX_TAG_LENGTH, tagColor } from "@/lib/lead-meta";
import { cn } from "@/lib/utils";

const pill = "inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold";

// The tags of a lead as small coloured labels, for the table. Shows the first few and "+n" for the rest.
export function TagPills({ tags = [], max = 3 }) {
  if (!tags.length) return null;
  return (
    <span className="flex max-w-56 flex-wrap gap-1">
      {tags.slice(0, max).map((t) => (
        <span key={t} className={cn(pill, tagColor(t))}>
          <span className="truncate">{t}</span>
        </span>
      ))}
      {tags.length > max && <span className={cn(pill, "bg-slate-100 text-slate-700")}>+{tags.length - max}</span>}
    </span>
  );
}

// Splits what was typed on commas, so "hot, parent call" is two tags.
export const splitTags = (text) => String(text).split(",").map((t) => t.trim()).filter(Boolean);

// A box to type a tag in, with the school's existing tags offered as you type.
export function TagInput({ allTags = [], onAdd, pending, label = "Add" }) {
  const [text, setText] = useState("");
  const list = useId();
  const submit = () => {
    const tags = splitTags(text);
    if (!tags.length) return;
    onAdd(tags, () => setText(""));
  };
  return (
    <div className="flex gap-2">
      <input
        value={text}
        list={list}
        maxLength={MAX_TAG_LENGTH * 3}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), submit())}
        placeholder="Type a tag, such as Hot"
        aria-label="New tag"
        className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
      />
      <datalist id={list}>
        {allTags.map((t) => (
          <option key={t.tag} value={t.tag} />
        ))}
      </datalist>
      <button type="button" disabled={pending || !text.trim()} onClick={submit} className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        <Plus className="h-4 w-4" aria-hidden /> {label}
      </button>
    </div>
  );
}

// The tags of one lead in its drawer: each can be taken off, and new ones typed in.
export function TagEditor({ id, tags = [], allTags = [] }) {
  const { run, pending } = useRunner();
  const full = tags.length >= MAX_TAGS;
  return (
    <div className="rounded-xl border border-border px-4 py-3">
      <p className="text-sm text-muted-foreground">Tags</p>
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {tags.map((t) => (
            <span key={t} className={cn(pill, "gap-1.5 py-1 pl-3 pr-1.5 text-[13px]", tagColor(t))}>
              <span className="truncate">{t}</span>
              <button type="button" disabled={pending} aria-label={`Remove tag ${t}`} onClick={() => run(() => removeTag({ ids: [id] }, t))} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-black/10 disabled:opacity-50">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="mt-3">
        {full ? (
          <p className="text-sm text-muted-foreground">A lead can have up to {MAX_TAGS} tags. Remove one to add another.</p>
        ) : (
          <TagInput allTags={allTags} pending={pending} onAdd={(list, reset) => run(() => addTags({ ids: [id] }, list), { onDone: reset })} />
        )}
      </div>
    </div>
  );
}
