"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { saveProfile } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export function ProfileForm({ displayName, slug, bio, avatarUrl }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [name, setName] = useState(displayName);
  const [link, setLink] = useState(slug);
  const [about, setAbout] = useState(bio ?? "");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [errors, setErrors] = useState({});
  const objectUrl = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setErrors((x) => ({ ...x, avatar: "Image must be 2 MB or smaller" }));
      e.target.value = "";
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(f);
    setFile(f);
    setPreview(objectUrl.current);
    setRemoveAvatar(false);
    setErrors((x) => ({ ...x, avatar: undefined }));
  }

  function clearPhoto() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setFile(null);
    setPreview(null);
    setRemoveAvatar(true);
    if (fileRef.current) fileRef.current.value = "";
  }

  function submit(e) {
    e.preventDefault();
    setErrors({});
    const fd = new FormData();
    fd.set("displayName", name);
    fd.set("slug", link);
    fd.set("bio", about);
    if (file) fd.set("avatar", file);
    if (removeAvatar) fd.set("removeAvatar", "1");
    startTransition(async () => {
      try {
        const res = await saveProfile(fd);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success("Profile saved");
        setFile(null);
        setRemoveAvatar(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar className="size-20">
          {preview && <AvatarImage src={preview} alt="Profile photo" />}
          <AvatarFallback className="bg-brand-100 text-xl font-semibold text-brand-700">{initials(name)}</AvatarFallback>
        </Avatar>
        <div>
          <input ref={fileRef} id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
          <div className="flex flex-wrap gap-2">
            <label htmlFor="profile-photo" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer")}>
              <Upload aria-hidden /> {preview ? "Change photo" : "Upload photo"}
            </label>
            {preview && (
              <Button type="button" variant="ghost" size="lg" onClick={clearPhoto}>
                Remove
              </Button>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</p>
          {errors.avatar && <p role="alert" className="mt-1 text-sm text-destructive">{errors.avatar}</p>}
        </div>
      </div>

      <Field label="Display name" htmlFor="profile-name" required error={errors.displayName}>
        <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-invalid={Boolean(errors.displayName)} className={inputClass} />
      </Field>

      <Field
        label="Your page link"
        htmlFor="profile-slug"
        required
        hint="Changing it breaks links you have already shared."
        error={errors.slug}
      >
        <div className="flex items-stretch overflow-hidden rounded-lg border border-border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive">
          <span className="flex items-center border-r border-border bg-muted px-3 text-sm text-muted-foreground">/c/</span>
          <input
            id="profile-slug"
            value={link}
            onChange={(e) => setLink(e.target.value.toLowerCase())}
            maxLength={30}
            aria-invalid={Boolean(errors.slug)}
            className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
          />
        </div>
      </Field>

      <Field label="Bio (optional)" htmlFor="profile-bio" error={errors.bio}>
        <textarea
          id="profile-bio"
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          rows={4}
          maxLength={500}
          aria-invalid={Boolean(errors.bio)}
          placeholder="Tell students who you are and what you teach"
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
        <p className="mt-1 text-right text-xs text-muted-foreground">{about.length} / 500</p>
      </Field>

      <Button type="submit" size="lg" disabled={pending || !hydrated}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
