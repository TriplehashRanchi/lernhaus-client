"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { savePhone } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { IndiaFlag } from "@/components/icons/india-flag";

export function PhoneForm({ phone }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [value, setValue] = useState(phone ? phone.replace(/^\+91/, "") : "");
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    setError("");
    const fd = new FormData();
    fd.set("phone", value);
    startTransition(async () => {
      try {
        const res = await savePhone(fd);
        if (!res?.ok) {
          setError(res?.fieldErrors?.phone ?? res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success("Phone number saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} aria-label="Phone number" className="space-y-5 p-6">
      <Field label="Mobile number" htmlFor="account-phone" required error={error}>
        <div className="flex items-stretch overflow-hidden rounded-lg border border-border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive">
          <span className="flex items-center gap-2 border-r border-border bg-muted px-3 text-sm text-muted-foreground">
            <IndiaFlag title="India" className="h-4 w-6" /> +91
          </span>
          <input
            id="account-phone"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={14}
            aria-invalid={Boolean(error)}
            className="h-11 min-w-0 flex-1 bg-background px-3 text-sm outline-none"
          />
        </div>
      </Field>
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending || !hydrated} className="h-11 px-6 font-semibold">
          {pending && <Spinner size={16} label="Saving" className="text-current" />}
          Save number
        </Button>
      </div>
    </form>
  );
}
