"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Camera, Link2 } from "lucide-react";
import { Field, inputClass } from "@/components/form-field";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { slugify } from "@/lib/slug";
import { isAcademy, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { createCreatorProfile } from "./actions";

const card = "rounded-2xl border border-border bg-background";

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export default function OnboardingForm({ defaultName = "" }) {
  const [state, action, pending] = useActionState(createCreatorProfile, null);
  const serverErrors = state?.errors ?? {};
  // A message from the server goes away as soon as the person edits the field it is about.
  const [edited, setEdited] = useState({ state: null, fields: {} });
  const touch = (field) => setEdited((e) => ({ state, fields: { ...(e.state === state ? e.fields : {}), [field]: true } }));
  const errors = Object.fromEntries(Object.entries(serverErrors).filter(([field]) => !(edited.state === state && edited.fields[field])));
  const [name, setName] = useState(state?.values?.displayName ?? defaultName);
  const [slug, setSlug] = useState(state?.values?.slug ?? slugify(defaultName));
  const [slugTouched, setSlugTouched] = useState(Boolean(state?.values?.slug));
  const [about, setAbout] = useState(state?.values?.bio ?? "");
  const [preview, setPreview] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const objectUrl = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setPhotoError("Image must be 2 MB or smaller");
      e.target.value = "";
      return;
    }
    setPhotoError("");
    touch("avatar");
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(f);
    setPreview(objectUrl.current);
  }

  // Submitted by hand instead of with <form action>: React empties a form after an action finishes,
  // which would drop the chosen photo while its preview still showed, after a validation error.
  function onSubmit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  function clearPhoto() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setPreview(null);
    setPhotoError("");
    touch("avatar");
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {/* Photo */}
      <section aria-label="Profile photo" className={cn(card, "flex flex-wrap items-center gap-5 p-6")}>
        <div className="relative shrink-0">
          <Avatar className="size-24">
            {preview && <AvatarImage src={preview} alt="Profile photo preview" />}
            <AvatarFallback className="bg-brand-100 text-2xl font-semibold text-brand-700">{initials(name)}</AvatarFallback>
          </Avatar>
          <label
            htmlFor="avatar"
            title={preview ? "Change photo" : "Upload photo"}
            className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-slate-900 text-white shadow transition hover:bg-slate-700"
          >
            <Camera className="h-4 w-4" aria-hidden />
            <span className="sr-only">{preview ? "Change photo" : "Upload photo"}</span>
          </label>
          <input ref={fileRef} id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Profile photo</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Optional. Your photo shows on your offer pages.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label
              htmlFor="avatar"
              className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-background px-3.5 text-sm font-medium transition hover:bg-muted"
            >
              {preview ? "Change photo" : "Upload photo"}
            </label>
            {preview && (
              <Button type="button" variant="ghost" onClick={clearPhoto} className="h-9">
                Remove
              </Button>
            )}
            <span className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</span>
          </div>
          {(photoError || errors.avatar) && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {photoError || errors.avatar}
            </p>
          )}
        </div>
      </section>

      {/* Name and bio */}
      <section aria-label="About you" className={cn(card, "space-y-5 p-6")}>
        <h2 className="text-lg font-semibold">About you</h2>
        <Field label="Display name" htmlFor="displayName" required hint="The name your students and buyers see." error={errors.displayName}>
          <input
            id="displayName"
            name="displayName"
            required
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              touch("displayName");
              if (!slugTouched) {
                setSlug(slugify(e.target.value));
                touch("slug");
              }
            }}
            aria-invalid={Boolean(errors.displayName)}
            className={inputClass}
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{name.length} / 60</p>
        </Field>

        <Field label="Bio (optional)" htmlFor="bio" error={errors.bio}>
          <textarea
            id="bio"
            name="bio"
            rows={4}
            maxLength={500}
            value={about}
            onChange={(e) => {
              setAbout(e.target.value);
              touch("bio");
            }}
            placeholder="Tell students who you are and what you teach"
            aria-invalid={Boolean(errors.bio)}
            className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{about.length} / 500</p>
        </Field>
      </section>

      {/* Link. An academy's one school has its link fixed in the customer folder. */}
      {isAcademy() ? (
        <input type="hidden" name="slug" value={site.school.slug} />
      ) : (
      <section aria-label="Page link" className={cn(card, "space-y-4 p-6")}>
        <div>
          <h2 className="text-lg font-semibold">Your page link</h2>
          <p className="mt-1 text-sm text-muted-foreground">This is the first part of every offer link you share, so pick one you like.</p>
        </div>
        <Field label="Your page link" htmlFor="slug" required error={errors.slug}>
          <div className="flex items-stretch overflow-hidden rounded-lg border border-border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive">
            <span className="flex items-center border-r border-border bg-muted px-3 text-sm text-muted-foreground">/c/</span>
            <input
              id="slug"
              name="slug"
              required
              maxLength={30}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                touch("slug");
                setSlug(e.target.value.toLowerCase());
              }}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby="slug-help"
              className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
          </div>
          <p id="slug-help" className="mt-1.5 text-xs text-muted-foreground">
            3 to 30 characters: lowercase letters, numbers and hyphens.
          </p>
        </Field>
        <p className="flex items-center gap-2 break-all rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          <Link2 className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            Example offer link: <span className="font-medium text-foreground">/c/{slug || "your-link"}/your-offer</span>
          </span>
        </p>
      </section>
      )}

      {errors.form && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.form}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending} className="h-12 w-full text-base font-semibold">
        {pending && <Spinner size={18} label="Creating" className="text-current" />}
        {pending ? "Creating your profile…" : "Create my creator profile"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">You can change all of this later in Settings.</p>
    </form>
  );
}
