"use client";

import { useState, useTransition } from "react";
import { saveProfile } from "@/app/dashboard/automations/whatsapp-actions";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROFILE_LIMITS, VERTICALS } from "@/lib/whatsapp-meta";

const select = "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-red-500";
const area = "min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-red-500";

function Field({ id, label, hint, error, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

// What customers see when they open the chat with the school's number: picture, about line and details.
//   profile: as WhatsApp has it, { about, description, address, email, websites, vertical, picture_url }, or null when
//            it could not be read
export function WhatsappProfile({ profile }) {
  const [pending, startTransition] = useTransition();
  const [about, setAbout] = useState(profile?.about ?? "");
  const [description, setDescription] = useState(profile?.description ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [site1, setSite1] = useState(profile?.websites?.[0] ?? "");
  const [site2, setSite2] = useState(profile?.websites?.[1] ?? "");
  const [vertical, setVertical] = useState(profile?.vertical ?? "EDU");
  // The picture: WhatsApp's own link to start with, then the one uploaded here (picked) until it is saved.
  const [picture, setPicture] = useState(profile?.picture_url ?? "");
  const [picked, setPicked] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("The picture must be 5 MB or smaller.");
    setUploading(true);
    try {
      const data = new FormData();
      data.set("file", file);
      const res = await fetch("/api/dashboard/whatsapp-profile-picture", { method: "POST", body: data });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.url) return toast.error(json?.error ?? "The picture could not be uploaded. Please try again.");
      setPicked(json.url);
      setPicture(json.url);
    } catch {
      toast.error("Network problem. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveProfile({ about, description, address, email, websites: [site1, site2], vertical }, picked).catch(() => null);
      if (!res?.ok) {
        setErrors(res?.fieldErrors ?? {});
        return toast.error(res?.error ?? "Network problem. Please try again.");
      }
      setErrors({});
      setPicked(null);
      if (res.profile?.picture_url) setPicture(res.profile.picture_url);
      toast.success("WhatsApp profile saved");
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-background p-6">
      <h2 className="text-xl font-semibold tracking-tight">WhatsApp profile</h2>
      <p className="mt-1 text-sm text-muted-foreground">What customers see when they open your chat. Your business name is set by WhatsApp and can&apos;t be changed here.</p>
      {!profile && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Your current profile could not be loaded. Reload the page to try again.</p>}

      <form onSubmit={submit} className="mt-6 space-y-5">
        <div className="flex items-center gap-4">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture} alt="Your WhatsApp profile picture" className="h-20 w-20 shrink-0 rounded-full border border-border object-cover" />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-xs text-muted-foreground">No picture</span>
          )}
          <div className="min-w-0">
            <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted has-disabled:pointer-events-none has-disabled:opacity-60">
              {uploading ? "Uploading…" : picture ? "Change picture" : "Choose picture"}
              <input type="file" accept="image/jpeg,image/png" onChange={upload} disabled={uploading} className="sr-only" />
            </label>
            <p className="mt-1.5 text-sm text-muted-foreground">A square JPG or PNG, at least 640 x 640, up to 5 MB.</p>
          </div>
        </div>

        <Field id="wp-about" label="About" hint={`${about.length}/${PROFILE_LIMITS.about}. The short line under your picture.`} error={errors.about}>
          <Input id="wp-about" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={PROFILE_LIMITS.about} placeholder="Open every day, 9 to 6" aria-invalid={Boolean(errors.about)} className="h-11" />
        </Field>
        <Field id="wp-description" label="Description" hint={`${description.length}/${PROFILE_LIMITS.description}`} error={errors.description}>
          <textarea id="wp-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={PROFILE_LIMITS.description} placeholder="What your academy teaches" aria-invalid={Boolean(errors.description)} className={area} />
        </Field>
        <Field id="wp-vertical" label="Category" error={errors.vertical}>
          <select id="wp-vertical" value={vertical} onChange={(e) => setVertical(e.target.value)} aria-invalid={Boolean(errors.vertical)} className={select}>
            {/* A category WhatsApp already has that is not in our short list stays selectable. */}
            {vertical && !VERTICALS.some((v) => v.value === vertical) && <option value={vertical}>{vertical}</option>}
            {VERTICALS.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="wp-email" label="Email" error={errors.email}>
            <Input id="wp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={PROFILE_LIMITS.email} placeholder="hello@example.com" aria-invalid={Boolean(errors.email)} className="h-11" />
          </Field>
          <Field id="wp-address" label="Address" error={errors.address}>
            <Input id="wp-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={PROFILE_LIMITS.address} aria-invalid={Boolean(errors.address)} className="h-11" />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="wp-site1" label="Website" error={errors.websites}>
            <Input id="wp-site1" type="url" value={site1} onChange={(e) => setSite1(e.target.value)} placeholder="https://" aria-invalid={Boolean(errors.websites)} className="h-11" />
          </Field>
          <Field id="wp-site2" label="Second website (optional)">
            <Input id="wp-site2" type="url" value={site2} onChange={(e) => setSite2(e.target.value)} placeholder="https://" className="h-11" />
          </Field>
        </div>

        <Button type="submit" disabled={pending || uploading || !profile} className="h-11 px-6">
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </section>
  );
}
