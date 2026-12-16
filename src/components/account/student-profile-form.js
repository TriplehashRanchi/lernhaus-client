"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Lock } from "lucide-react";
import { toast } from "@/components/toast";
import { saveMyProfile } from "@/app/account/actions";
import { Field, inputClass } from "@/components/form-field";
import { IndiaFlag } from "@/components/icons/india-flag";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

function initials(name) {
  return (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

const card = "rounded-2xl border border-border bg-background";
const localPhone = (phone) => (phone ? phone.replace(/^\+91/, "") : "");

// A student's Personal information: photo, full name and mobile number. The e-mail is shown but can't change, as it
// is what they sign in with. (The coach's ProfileForm, without the page link and bio.)
// `locked`: the shared demo account, which every visitor uses, so it is shown but can't be changed.
// `save` is the action that stores it (a student's by default; a team member's on the dashboard).
export function StudentProfileForm({ name: savedName, phone: savedPhone, email, avatarUrl, locked = false, save = saveMyProfile, showPhone = true }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [name, setName] = useState(savedName ?? "");
  const [phone, setPhone] = useState(localPhone(savedPhone));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [errors, setErrors] = useState({});
  const objectUrl = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  const dirty = name !== (savedName ?? "") || phone !== localPhone(savedPhone) || Boolean(file) || removeAvatar;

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
    fd.set("name", name);
    if (showPhone) fd.set("phone", phone);
    if (file) fd.set("avatar", file);
    if (removeAvatar) fd.set("removeAvatar", "1");
    startTransition(async () => {
      try {
        const res = await save(fd);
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
      {locked && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
          This is the shared demo account, so its profile can&apos;t be changed. In your own account you can change your photo, name and phone here.
        </p>
      )}
      <fieldset disabled={locked} className="m-0 min-w-0 space-y-5 border-0 p-0 disabled:opacity-70">
      <section aria-label="Profile photo" className={cn(card, "flex flex-wrap items-center gap-6 p-4 sm:p-6")}>
        <div className="relative shrink-0">
          <Avatar className="size-28">
            {preview && <AvatarImage src={preview} alt="Profile photo" />}
            <AvatarFallback className="bg-brand-100 text-3xl font-semibold text-brand-700">{initials(name || email)}</AvatarFallback>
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
          <p className="mt-0.5 text-sm text-muted-foreground">Your photo shows in the community and in chats.</p>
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

      <section aria-label="Basic details" className={cn(card, "space-y-5 p-4 sm:p-6")}>
        <h2 className="text-lg font-semibold">Basic details</h2>
        <Field label="Full name" htmlFor="profile-name" required error={errors.name}>
          <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" aria-invalid={Boolean(errors.name)} className={inputClass} />
        </Field>

        {showPhone && (
        <Field label="Mobile number (optional)" htmlFor="profile-phone" error={errors.phone}>
          <div className="flex items-stretch overflow-hidden rounded-lg border border-border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive">
            <span className="flex items-center gap-2 border-r border-border bg-muted px-3 text-sm text-muted-foreground">
              <IndiaFlag title="India" className="h-4 w-6" /> +91
            </span>
            <input
              id="profile-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={14}
              aria-invalid={Boolean(errors.phone)}
              className="h-11 min-w-0 flex-1 bg-background px-3 text-sm outline-none"
            />
          </div>
        </Field>
        )}

        <Field label="Email" htmlFor="profile-email">
          <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 text-sm text-muted-foreground">
            <span id="profile-email" className="truncate">{email}</span>
            <Lock className="h-4 w-4 shrink-0" aria-hidden />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">You sign in with this email, so it can&apos;t be changed.</p>
        </Field>
      </section>

      </fieldset>

      <div className="flex items-center justify-end gap-4">
        {dirty && <span className="text-sm text-muted-foreground">You have unsaved changes</span>}
        <Button type="submit" size="lg" disabled={locked || pending || !hydrated || !dirty} className="h-11 px-4 sm:px-6 font-semibold">
          {pending && <Spinner size={16} label="Saving" className="text-current" />}
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
