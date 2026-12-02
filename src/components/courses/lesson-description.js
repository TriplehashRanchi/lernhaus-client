"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveLessonDescription } from "@/app/dashboard/courses/actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";

// "Chapter description" under a chapter's content: what students read in the Description tab.
export function LessonDescription({ lesson }) {
  const router = useRouter();
  const [saved, setSaved] = useState(lesson.description ?? "");
  const [value, setValue] = useState(saved);
  const [round, setRound] = useState(0); // a fresh editor after Cancel
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const changed = value !== saved;

  function save() {
    setError("");
    startTransition(async () => {
      const res = await saveLessonDescription(lesson.id, value).catch(() => null);
      if (!res?.ok) {
        setError(res?.error ?? "Network problem. Please try again.");
        return;
      }
      setSaved(value);
      toast.success("Description saved");
      router.refresh();
    });
  }

  function cancel() {
    setValue(saved);
    setError("");
    setRound((n) => n + 1);
  }

  return (
    <div className="space-y-4 border-t border-slate-200 px-4 py-5 sm:px-6">
      <h3 className="text-lg font-semibold">Chapter description</h3>
      <RichTextEditor
        key={round}
        label="Chapter description"
        value={value}
        onChange={setValue}
        placeholder="Describe this chapter and highlight what learners will achieve after completing it."
        underline={false}
        emoji
        minHeight="min-h-24"
        invalid={Boolean(error)}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" size="lg" className="h-11 bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300/50" onClick={cancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" size="lg" className="h-11 bg-slate-900 px-5 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-500 disabled:opacity-100" onClick={save} disabled={pending || !changed}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
