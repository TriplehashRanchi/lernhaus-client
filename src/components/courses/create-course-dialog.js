"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, Plus } from "lucide-react";
import { createCourse } from "@/app/dashboard/courses/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const statusLabel = { DRAFT: "Draft", PUBLISHED: "Active" };

// "How about a working title?" + required offers, then the course editor opens.
export function CreateCourseButton({ offers, defaultOpen = false, size = "lg" }) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState([]);
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();

  function toggle(id) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setErrors((e) => ({ ...e, offers: undefined }));
  }

  function submit(e) {
    e.preventDefault();
    setErrors({});
    startTransition(async () => {
      try {
        const res = await createCourse(title, selected);
        if (!res?.ok) {
          setErrors({ [res?.field ?? "form"]: res?.error ?? "Could not create the course." });
          return;
        }
        toast.success("Course created");
        router.push(`/dashboard/courses/${res.id}`);
      } catch {
        setErrors({ form: "Network problem. Please try again." });
      }
    });
  }

  const ready = title.trim().length > 0 && selected.length > 0;

  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Create course
      </Button>
      <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
        <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-md">
          <form onSubmit={submit} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
            <DialogHeader className="items-center text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <BookOpen className="h-7 w-7" aria-hidden />
              </span>
              <DialogTitle className="text-lg">How about a working title?</DialogTitle>
              <DialogDescription>
                It&apos;s fine if you can&apos;t think of a good title now. You can change it later.
              </DialogDescription>
            </DialogHeader>

            <div>
              <label htmlFor="new-course-title" className="sr-only">
                Course title
              </label>
              <div className="relative">
                <input
                  id="new-course-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  autoFocus
                  aria-invalid={Boolean(errors.title)}
                  placeholder="e.g. Learn Aquascaping from Scratch"
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 pr-14 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {100 - title.length}
                </span>
              </div>
              {errors.title && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.title}</p>}
            </div>

            <fieldset className="min-w-0">
              <legend className="text-sm font-medium">
                Link offers to this course <span className="text-destructive">*</span>
              </legend>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Buyers of a linked offer get access to this course.
              </p>
              <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border p-1">
                {offers.map((o) => (
                  <label
                    key={o.id}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(o.id)}
                      onChange={() => toggle(o.id)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="min-w-0 flex-1 truncate">{o.title}</span>
                    <span className="text-xs text-muted-foreground">{statusLabel[o.status]}</span>
                  </label>
                ))}
              </div>
              {errors.offers && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.offers}</p>}
            </fieldset>

            {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}

            <Button type="submit" size="lg" disabled={!ready || pending} className="h-11 w-full text-base">
              {pending ? "Creating…" : "Continue"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
