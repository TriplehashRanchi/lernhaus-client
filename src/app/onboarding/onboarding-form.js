"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { slugify } from "@/lib/slug";
import { createCreatorProfile } from "./actions";

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-600">
      {message}
    </p>
  );
}

export default function OnboardingForm({ defaultName = "" }) {
  const [state, action, pending] = useActionState(createCreatorProfile, null);
  const errors = state?.errors ?? {};
  const [name, setName] = useState(state?.values?.displayName ?? defaultName);
  const [slug, setSlug] = useState(state?.values?.slug ?? slugify(defaultName));
  const [slugTouched, setSlugTouched] = useState(Boolean(state?.values?.slug));

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="displayName">Display name</Label>
        <Input
          id="displayName"
          name="displayName"
          required
          maxLength={60}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? "displayName-error" : undefined}
          className="mt-1.5 h-10"
        />
        <FieldError id="displayName-error" message={errors.displayName} />
      </div>

      <div>
        <Label htmlFor="slug">Your page link</Label>
        <div className="mt-1.5 flex items-stretch overflow-hidden rounded-lg border border-border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-red-500">
          <span className="flex items-center border-r border-border bg-muted px-3 text-sm text-muted-foreground">
            /c/
          </span>
          <input
            id="slug"
            name="slug"
            required
            maxLength={30}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase());
            }}
            aria-invalid={Boolean(errors.slug)}
            aria-describedby="slug-help"
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none"
          />
        </div>
        <p id="slug-help" className="mt-1.5 text-sm text-muted-foreground">
          3 to 30 characters: lowercase letters, numbers and hyphens.
        </p>
        <FieldError message={errors.slug} />
      </div>

      <div>
        <Label htmlFor="bio">Bio (optional)</Label>
        <textarea
          id="bio"
          name="bio"
          rows={3}
          maxLength={500}
          defaultValue={state?.values?.bio ?? ""}
          placeholder="Tell students who you are and what you teach"
          aria-invalid={Boolean(errors.bio)}
          className="mt-1.5 block w-full rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
        <FieldError message={errors.bio} />
      </div>

      <div>
        <Label htmlFor="avatar">Profile photo (optional)</Label>
        <input
          id="avatar"
          name="avatar"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={Boolean(errors.avatar)}
          className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-medium file:text-brand-700 hover:file:bg-brand-100"
        />
        <p className="mt-1.5 text-sm text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</p>
        <FieldError message={errors.avatar} />
      </div>

      {errors.form && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.form}
        </p>
      )}

      <Button type="submit" disabled={pending} className="h-11 w-full text-base">
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? "Creating your page…" : "Create my creator page"}
      </Button>
    </form>
  );
}
