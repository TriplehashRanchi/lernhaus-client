"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { saveEmailSettings } from "@/app/dashboard/automations/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Field({ id, label, help, error, ...input }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-semibold">
        {label}: <span aria-hidden>*</span>
      </Label>
      {/* The same box as the search field on the Offers page. */}
      <Input id={id} required aria-invalid={Boolean(error)} className="h-12 rounded-lg bg-background px-4 text-base placeholder:text-slate-500 md:text-base" {...input} />
      <p className={`text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}>{error ?? help}</p>
    </div>
  );
}

// Who the automatic emails come from, and where replies go. Until they are saved, emails go out under
// the creator's name.
export function EmailSettingsForm({ settings, creatorName, creatorEmail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fromName, setFromName] = useState(settings.fromName);
  const [replyTo, setReplyTo] = useState(settings.replyTo);
  const [saved, setSaved] = useState(settings);
  const [errors, setErrors] = useState({});

  const ready = fromName.trim() && replyTo.trim() && (fromName !== saved.fromName || replyTo !== saved.replyTo);

  function submit(e) {
    e.preventDefault();
    if (!ready) return;
    startTransition(async () => {
      try {
        const res = await saveEmailSettings({ fromName, replyTo });
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not save.");
          return;
        }
        setErrors({});
        setSaved({ fromName, replyTo });
        toast.success("Email settings saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <h2 className="px-6 pb-4 pt-6 text-2xl font-semibold tracking-tight">Email Settings</h2>
      <form onSubmit={submit} noValidate className="mx-6 mb-6 space-y-5 rounded-xl bg-surface p-5">
        <Field
          id="from-name"
          label="From Name"
          value={fromName}
          onChange={(e) => setFromName(e.target.value)}
          maxLength={60}
          placeholder={creatorName || "From Name"}
          help="The sender name your students see on these emails."
          error={errors.fromName}
        />
        <Field
          id="reply-to"
          type="email"
          label="Reply to Email Address"
          value={replyTo}
          onChange={(e) => setReplyTo(e.target.value)}
          placeholder={creatorEmail || "Reply to Email Address"}
          help="When a student replies, the reply goes to this address."
          error={errors.replyTo}
        />
        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={pending || !ready} className="h-11 px-5 text-sm font-semibold">
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </section>
  );
}
