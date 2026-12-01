"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { BookOpen, ChevronDown, Plus } from "lucide-react";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuOpen]);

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

  const names = offers.filter((o) => selected.includes(o.id)).map((o) => o.title);
  const summary = names.length === 0 ? "Select offers" : names.length <= 2 ? names.join(", ") : names.length + " offers selected";
  const ready = title.trim().length > 0 && selected.length > 0;

  return (
    <>
      {/* The same size as "Create offer" on the Offers page. */}
      <Button size={size} className="h-11 px-5 text-base font-semibold" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Create course
      </Button>
      <Dialog open={open} onOpenChange={(v) => { if (!pending) { setOpen(v); if (!v) setMenuOpen(false); } }}>
        <DialogContent className="grid-cols-[minmax(0,1fr)] p-6 ring-0 sm:p-8" style={{ maxWidth: "min(32rem, calc(100% - 2rem))" }}>
          <form onSubmit={submit} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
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
                  autoComplete="off"
                  aria-invalid={Boolean(errors.title)}
                  placeholder="e.g. Learn Aquascaping from Scratch"
                  className="h-12 w-full rounded-lg border border-border bg-background px-3.5 pr-14 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {100 - title.length}
                </span>
              </div>
              {errors.title && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.title}</p>}
            </div>

            <div ref={menuRef} className="relative min-w-0">
              <p id="offers-label" className="text-sm font-medium">
                Link offers to this course <span className="text-destructive">*</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Buyers of a linked offer get access to this course.</p>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                aria-labelledby="offers-label"
                onClick={() => setMenuOpen((v) => !v)}
                className={"mt-2 flex h-12 w-full items-center justify-between gap-2 rounded-lg border bg-background px-3.5 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 " + (errors.offers ? "border-destructive" : menuOpen ? "border-ring" : "border-border")}
              >
                <span className={"min-w-0 flex-1 truncate " + (selected.length ? "" : "text-muted-foreground")}>{summary}</span>
                <ChevronDown className={"h-4 w-4 shrink-0 text-muted-foreground transition " + (menuOpen ? "rotate-180" : "")} aria-hidden />
              </button>
              {menuOpen && (
                <div role="listbox" aria-multiselectable="true" aria-label="Offers" className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto rounded-lg border border-border bg-background p-1.5 shadow-lg">
                  {offers.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">Create an offer first.</p>}
                  {offers.map((o) => {
                    const on = selected.includes(o.id);
                    return (
                      <label key={o.id} role="option" aria-selected={on} className={"flex cursor-pointer items-center gap-3 rounded-md px-3 py-3 text-sm hover:bg-muted " + (on ? "bg-brand-50" : "")}>
                        <input type="checkbox" checked={on} onChange={() => toggle(o.id)} className="h-4 w-4 accent-brand-600" />
                        <span className="min-w-0 flex-1 truncate">{o.title}</span>
                        <span className="text-xs text-muted-foreground">{statusLabel[o.status]}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {errors.offers && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.offers}</p>}
            </div>

            {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}

            <Button type="submit" size="lg" disabled={!ready || pending} className="h-12 w-full text-base">
              {pending ? "Creating…" : "Continue"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
