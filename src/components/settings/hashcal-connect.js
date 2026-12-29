"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CircleCheck } from "lucide-react";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { connectHashcal, disconnectHashcal } from "@/app/dashboard/bookings/actions";
import { HASHCAL_KEY_URL } from "@/lib/hashcal-meta";

const input =
  "h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";

// Paste, change or remove the school's HashCal key. The saved key is never sent back here.
export function HashcalConnect({ account, isOwner }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!account);
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await connectHashcal({ apiKey });
        if (!res?.ok) return setError(res?.error ?? "Could not connect HashCal.");
        toast.success("HashCal connected");
        setApiKey("");
        setEditing(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  function disconnect() {
    startTransition(async () => {
      const yes = await askConfirm({
        title: "Disconnect HashCal",
        message: "You can't manage booking pages here until you connect again. Your pages and bookings stay in HashCal.",
        action: "Disconnect",
      });
      if (!yes) return;
      const res = await disconnectHashcal().catch(() => null);
      if (!res?.ok) return toast.error("Could not disconnect. Please try again.");
      toast.success("HashCal disconnected");
      setEditing(true);
      router.refresh();
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      {account && (
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <CalendarClock className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold">
              <CircleCheck className="h-5 w-5 text-green-600" aria-hidden /> HashCal connected
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {account.name} (@{account.username}) · key ending {account.last4}
            </p>
          </div>
          {isOwner && !editing && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(true)} disabled={pending}>
                Change
              </Button>
              <Button type="button" variant="outline" onClick={disconnect} disabled={pending} className="text-destructive">
                Disconnect
              </Button>
            </div>
          )}
        </div>
      )}

      {!isOwner && !account && <p className="p-6 text-sm text-muted-foreground">Ask the school owner to connect HashCal.</p>}

      {isOwner && editing && (
        <form onSubmit={save} className="space-y-5 p-6">
          <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
            <p className="font-semibold text-slate-900">Where to get your key</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Sign in to HashCal and connect your Google Calendar there.</li>
              <li>
                Open{" "}
                <a href={HASHCAL_KEY_URL} target="_blank" rel="noreferrer" className="font-medium text-brand-700 underline">
                  HashCal › Settings › API key
                </a>
                , and choose Create API key.
              </li>
              <li>Copy the key and paste it here.</li>
            </ol>
          </div>
          <div>
            <label htmlFor="hashcal-key" className="mb-1.5 block text-sm font-medium text-slate-700">
              HashCal API key
            </label>
            <input
              id="hashcal-key"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setError("");
              }}
              placeholder="hc_live_…"
              aria-invalid={Boolean(error)}
              className={input}
            />
            {error && (
              <p role="alert" className="mt-1.5 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex gap-3">
            <Button type="submit" size="lg" disabled={pending} className="h-11 min-w-36">
              {pending ? "Checking with HashCal…" : account ? "Save" : "Connect HashCal"}
            </Button>
            {account && (
              <Button type="button" size="lg" variant="outline" className="h-11" disabled={pending} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
