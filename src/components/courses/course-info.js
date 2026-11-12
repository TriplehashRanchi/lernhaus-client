"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImageIcon } from "lucide-react";
import { saveCourseInfo } from "@/app/dashboard/courses/actions";
import { Field, inputClass } from "@/components/form-field";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const statusLabel = { DRAFT: "Draft", PUBLISHED: "Active", ARCHIVED: "Archived" };

export function CourseInfo({ course, offers, hydrated }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description);
  const [hours, setHours] = useState(course.durationMin ? String(Math.floor(course.durationMin / 60)) : "");
  const [minutes, setMinutes] = useState(course.durationMin ? String(course.durationMin % 60) : "");
  const [offerIds, setOfferIds] = useState(course.offerIds);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(course.thumbnail);
  const [removeCover, setRemoveCover] = useState(false);
  const [errors, setErrors] = useState({});
  const fileRef = useRef(null);
  const objectUrl = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  function pickCover(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrors((x) => ({ ...x, cover: "Image must be 2 MB or smaller" }));
      e.target.value = "";
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    setCoverFile(file);
    setCoverPreview(objectUrl.current);
    setRemoveCover(false);
    setErrors((x) => ({ ...x, cover: undefined }));
  }

  function clearCover() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setCoverFile(null);
    setCoverPreview(null);
    setRemoveCover(true);
    if (fileRef.current) fileRef.current.value = "";
  }

  function toggleOffer(id) {
    setOfferIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setErrors((e) => ({ ...e, offers: undefined }));
  }

  function save() {
    setErrors({});
    const fd = new FormData();
    fd.set("title", title);
    fd.set("description", description);
    fd.set("durationHours", hours);
    fd.set("durationMinutes", minutes);
    fd.set("offerIds", JSON.stringify(offerIds));
    if (coverFile) fd.set("cover", coverFile);
    if (removeCover) fd.set("removeCover", "1");
    startTransition(async () => {
      try {
        const res = await saveCourseInfo(course.id, fd);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success("Changes saved");
        setCoverFile(null);
        setRemoveCover(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Set up your course</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Give it a friendly title, a short description and an appealing cover image.
          </p>
        </div>
        <Button size="lg" onClick={save} disabled={pending || !hydrated}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>

      <Field label="Title" htmlFor="course-title" required error={errors.title}>
        <div className="relative">
          <input
            id="course-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            aria-invalid={Boolean(errors.title)}
            className={cn(inputClass, "pr-16")}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            {title.length} / 100
          </span>
        </div>
      </Field>

      <fieldset>
        <legend className="text-sm font-medium">
          Linked offers <span className="text-destructive">*</span>
        </legend>
        <p className="mt-0.5 text-xs text-muted-foreground">
          People who buy a linked offer get access to this course. At least one is required.
        </p>
        <div className="mt-2 space-y-1 rounded-xl border border-border p-1.5">
          {offers.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted">
              <input
                type="checkbox"
                checked={offerIds.includes(o.id)}
                onChange={() => toggleOffer(o.id)}
                className="h-4 w-4 accent-brand-600"
              />
              <span className="min-w-0 flex-1 truncate font-medium">{o.title}</span>
              <span className="text-xs text-muted-foreground">{statusLabel[o.status]}</span>
            </label>
          ))}
        </div>
        {errors.offers && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.offers}</p>}
      </fieldset>

      <Field label="Description" htmlFor="course-description" error={errors.description}>
        <RichTextEditor
          id="course-description"
          value={description}
          onChange={setDescription}
          placeholder="What will students learn?"
          invalid={Boolean(errors.description)}
        />
      </Field>

      <Field
        label="Duration (optional)"
        hint="The total length of the course. Students see it on course cards once set."
        error={errors.duration}
      >
        <div className="flex items-center gap-2">
          <input
            aria-label="Hours"
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            maxLength={3}
            placeholder="0"
            className={cn(inputClass, "w-24")}
          />
          <span className="text-sm text-muted-foreground">hr</span>
          <input
            aria-label="Minutes"
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            maxLength={3}
            placeholder="00"
            className={cn(inputClass, "w-24")}
          />
          <span className="text-sm text-muted-foreground">min</span>
        </div>
      </Field>

      <Field
        label="Cover image"
        hint="Recommended 750 x 422. JPG, PNG or WebP, up to 2 MB."
        error={errors.cover}
      >
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-border p-3">
          <div className="flex aspect-video w-56 items-center justify-center overflow-hidden rounded-lg bg-muted">
            {coverPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverPreview} alt="Cover preview" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-8 w-8 text-muted-foreground" aria-hidden />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              id="course-cover"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={pickCover}
              className="sr-only"
            />
            <label htmlFor="course-cover" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer")}>
              {coverPreview ? "Change cover" : "Upload cover"}
            </label>
            {coverPreview && (
              <Button type="button" variant="ghost" size="lg" onClick={clearCover}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </Field>
    </div>
  );
}
