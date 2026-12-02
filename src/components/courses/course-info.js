"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ImageIcon, Info, Upload, X } from "lucide-react";
import { saveCourseInfo } from "@/app/dashboard/courses/actions";
import { Field, inputClass } from "@/components/form-field";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const statusLabel = { DRAFT: "Draft", PUBLISHED: "Active", ARCHIVED: "Archived" };

function snapshot({ title, description, hours, minutes, offerIds }) {
  return JSON.stringify({ title, description, hours, minutes, offerIds: [...offerIds].sort() });
}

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
  const [bannerOpen, setBannerOpen] = useState(true);
  const [saved, setSaved] = useState(() =>
    snapshot({
      title: course.title,
      description: course.description,
      hours: course.durationMin ? String(Math.floor(course.durationMin / 60)) : "",
      minutes: course.durationMin ? String(course.durationMin % 60) : "",
      offerIds: course.offerIds,
    })
  );
  const fileRef = useRef(null);
  const objectUrl = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  const current = { title, description, hours, minutes, offerIds };
  const dirty = snapshot(current) !== saved || Boolean(coverFile) || removeCover;
  const chosen = offerIds.map((id) => offers.find((o) => o.id === id)).filter(Boolean);
  const available = offers.filter((o) => !offerIds.includes(o.id) && o.status !== "ARCHIVED");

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
        setSaved(snapshot(current));
        setCoverFile(null);
        setRemoveCover(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-5">
        <h2 className="text-xl font-semibold">Set up your course</h2>
        <Button
          size="lg"
          onClick={save}
          disabled={pending || !hydrated || !dirty}
          className={cn(
            "font-semibold",
            dirty ? "bg-slate-900 text-white hover:bg-slate-800" : "bg-slate-200 text-slate-900"
          )}
        >
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>

      <div className="space-y-7 p-6">
        {bannerOpen && (
          <div role="note" className="flex items-center gap-3 rounded-xl bg-sky-50 px-4 py-3.5 text-sm text-slate-800">
            <Info className="h-5 w-5 shrink-0 text-sky-600" aria-hidden />
            <p className="flex-1">
              Set up your course with a friendly title, a short description and an appealing cover image.
            </p>
            <button
              type="button"
              onClick={() => setBannerOpen(false)}
              aria-label="Dismiss tip"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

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

        <div>
          <p id="offers-label" className="text-sm font-medium">
            Linked offers <span className="text-destructive">*</span>
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            People who buy a linked offer get access to this course. At least one is required.
          </p>
          <div
            aria-labelledby="offers-label"
            className={cn(
              "mt-1.5 flex min-h-12 flex-wrap items-center gap-2 rounded-xl border bg-background px-2.5 py-2",
              errors.offers ? "border-destructive" : "border-border"
            )}
          >
            {chosen.map((o) => (
              <span key={o.id} className="inline-flex max-w-full items-center gap-2 rounded-lg bg-slate-100 py-1.5 pl-3 pr-1.5 text-sm">
                <span className="truncate font-medium">{o.title}</span>
                <span className="text-xs text-muted-foreground">{statusLabel[o.status]}</span>
                <button
                  type="button"
                  aria-label={`Remove offer ${o.title}`}
                  onClick={() => {
                    setOfferIds((ids) => ids.filter((x) => x !== o.id));
                    setErrors((e) => ({ ...e, offers: undefined }));
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-slate-600 hover:bg-slate-300/50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            ))}
            {available.length > 0 && (
              <select
                aria-label="Add offer"
                value=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) {
                    setOfferIds((ids) => [...ids, v]);
                    setErrors((x) => ({ ...x, offers: undefined }));
                  }
                }}
                className="h-9 min-w-40 flex-1 bg-transparent px-2 text-sm text-muted-foreground outline-none"
              >
                <option value="">{chosen.length ? "Add another offer…" : "Select an offer…"}</option>
                {available.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({statusLabel[o.status]})
                  </option>
                ))}
              </select>
            )}
          </div>
          {errors.offers && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.offers}</p>}
        </div>

        <Field label="Description" htmlFor="course-description" error={errors.description}>
          <RichTextEditor
            id="course-description"
            value={description}
            onChange={setDescription}
            placeholder="Add a description here…"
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

        <div>
          <p className="text-sm font-medium">Cover image</p>
          <div className="mt-1.5 grid gap-4 rounded-xl border border-dashed border-border p-4 md:grid-cols-2">
            <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-slate-100">
              {coverPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverPreview} alt="Cover preview" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-14 w-14 text-slate-500" aria-hidden />
              )}
            </div>
            <div className="flex flex-col items-center justify-center gap-4 px-2 py-4 text-center">
              <p className="text-sm text-muted-foreground">
                Upload your cover image here.
                <br />
                Recommended size: 750px × 422px (.jpg, .png or .webp, up to 2 MB).
              </p>
              <input
                ref={fileRef}
                id="course-cover"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={pickCover}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <label
                  htmlFor="course-cover"
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "lg" }),
                    "h-10 cursor-pointer bg-slate-200 px-5 font-semibold text-slate-900 hover:bg-slate-300/50"
                  )}
                >
                  <Upload aria-hidden /> {coverPreview ? "Change cover" : "Upload cover"}
                </label>
                {coverPreview && (
                  <Button type="button" variant="ghost" size="lg" onClick={clearCover}>
                    Remove
                  </Button>
                )}
              </div>
              {errors.cover && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.cover}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
