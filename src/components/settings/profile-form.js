"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Camera, Link2, TriangleAlert } from "lucide-react";
import { saveProfile } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

const card = "rounded-2xl border border-border bg-background";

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

  const dirty = name !== displayName || link !== slug || about !== (bio ?? "") || Boolean(file) || removeAvatar;
  const linkChanged = link !== slug;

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
    <form onSubmit={submit} aria-label="Personal information" className="space-y-5">
      {/* Photo */}
      <section aria-label="Profile photo" className={cn(card, "flex flex-wrap items-center gap-6 p-6")}>
        <div className="relative shrink-0">
          <Avatar className="size-28">
            {preview && <AvatarImage src={preview} alt="Profile photo" />}
            <AvatarFallback className="bg-brand-100 text-3xl font-semibold text-brand-700">{initials(name)}</AvatarFallback>
          </Avatar>
          <label
            htmlFor="profile-photo"
            title={preview ? "Change photo" : "Upload photo"}
            className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-slate-900 text-white shadow transition hover:bg-slate-700"
          >
            <Camera className="h-4 w-4" aria-hidden />
            <span className="sr-only">{preview ? "Change photo" : "Upload photo"}</span>
          </label>
          <input ref={fileRef} id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="break-words text-xl font-semibold">{name.trim() || "Your name"}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">Your photo shows on your offer pages.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label
              htmlFor="profile-photo"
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
          {errors.avatar && <p role="alert" className="mt-2 text-sm text-destructive">{errors.avatar}</p>}
        </div>
      </section>

      {/* Details */}
      <section aria-label="Basic details" className={cn(card, "space-y-5 p-6")}>
        <h2 className="text-lg font-semibold">Basic details</h2>
        <Field label="Display name" htmlFor="profile-name" required error={errors.displayName}>
          <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-invalid={Boolean(errors.displayName)} className={inputClass} />
          <p className="mt-1 text-right text-xs text-muted-foreground">{name.length} / 60</p>
        </Field>

        <Field label="Bio (optional)" htmlFor="profile-bio" error={errors.bio}>
          <textarea
            id="profile-bio"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            rows={5}
            maxLength={500}
            aria-invalid={Boolean(errors.bio)}
            placeholder="Tell students who you are and what you teach"
            className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{about.length} / 500</p>
        </Field>
      </section>

      {/* Link */}
      <section aria-label="Page link" className={cn(card, "space-y-4 p-6")}>
        <div>
          <h2 className="text-lg font-semibold">Your page link</h2>
          <p className="mt-1 text-sm text-muted-foreground">This is the first part of every offer link you share.</p>
        </div>
        <Field label="Your page link" htmlFor="profile-slug" required error={errors.slug}>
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
        <p className="flex items-center gap-2 break-all rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          <Link2 className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            Example offer link: <span className="font-medium text-foreground">/c/{link || "your-link"}/your-offer</span>
          </span>
        </p>
        <p className={cn("flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm", linkChanged ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-600")}>
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Changing it breaks links you have already shared.</span>
        </p>
      </section>

      {/* Save */}
      <div className="flex items-center justify-end gap-4">
        {dirty && <span className="text-sm text-muted-foreground">You have unsaved changes</span>}
        <Button type="submit" size="lg" disabled={pending || !hydrated} className="h-11 px-6 font-semibold">
          {pending && <Spinner size={16} label="Saving" className="text-current" />}
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
