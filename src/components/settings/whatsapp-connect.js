"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, ExternalLink } from "lucide-react";
import { WhatsappLogo } from "@phosphor-icons/react";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { getConnectUrl, refreshWhatsapp } from "@/app/dashboard/automations/whatsapp-actions";
import { cn } from "@/lib/utils";

// Where Engazo's connect window lives; only its messages are trusted.
const ENGAZO = "https://app.engazo.in";

// Connect the school's WhatsApp number, or see the one that is connected.
//   account: null, or { phone, verifiedName, status, paymentUrl }
//   status: connected, needs_payment_method or disconnected
export function WhatsappConnect({ account }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const status = account?.status ?? null;

  // After the connect window is done (the popup says so, or the owner comes back through the return link), ask
  // the server for the real state. What the browser was told is only a hint.
  useEffect(() => {
    const sync = () =>
      startTransition(async () => {
        const res = await refreshWhatsapp().catch(() => null);
        if (res?.ok) toast.success("WhatsApp connected");
        router.replace("/dashboard/automations/whatsapp/account");
        router.refresh();
      });
    const onMessage = (e) => {
      if (e.origin === ENGAZO && e.data?.type === "engazo.connect") sync();
    };
    window.addEventListener("message", onMessage);
    if (new URLSearchParams(window.location.search).get("status") === "connected") sync();
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  function connect() {
    // Opened inside the click, before asking the server: otherwise the browser blocks the window.
    const popup = window.open("", "engazo", "width=560,height=760");
    startTransition(async () => {
      const res = await getConnectUrl().catch(() => null);
      if (res?.connected) {
        popup?.close();
        toast.success("WhatsApp connected");
        return router.refresh();
      }
      if (!res?.url) {
        popup?.close();
        return toast.error(res?.error ?? "Could not start. Please try again.");
      }
      if (popup) popup.location.href = res.url;
      else window.location.href = res.url; // popup blocked: they come back through the return link
    });
  }

  function refresh() {
    startTransition(async () => {
      const res = await refreshWhatsapp().catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Could not refresh. Please try again.");
      toast.success("Up to date");
      router.refresh();
    });
  }

  const good = status === "connected";
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-4 p-6">
        <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-full", good ? "bg-green-50 text-green-600" : "bg-slate-100 text-slate-600")}>
          <WhatsappLogo weight="fill" className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold">
            {good && <CircleCheck className="h-5 w-5 text-green-600" aria-hidden />}
            {status && !good && <CircleAlert className="h-5 w-5 text-amber-600" aria-hidden />}
            {good ? "WhatsApp connected" : status === "needs_payment_method" ? "Meta needs a payment method before you can send" : status === "disconnected" ? "Your number was disconnected" : "No number connected"}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {account ? [account.verifiedName, account.phone].filter(Boolean).join(" · ") || "Your WhatsApp number" : "Connect the number your students will get messages from."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status === "needs_payment_method" && account.paymentUrl && (
            <a href={account.paymentUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:opacity-90">
              Add it at Meta <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          )}
          {account && (
            <Button type="button" variant="outline" onClick={refresh} disabled={pending} className="h-10">
              Refresh
            </Button>
          )}
          {(!account || status === "disconnected") && (
            <Button type="button" onClick={connect} disabled={pending} className="h-10 min-w-40">
              {pending ? "Opening…" : account ? "Connect again" : "Connect WhatsApp"}
            </Button>
          )}
        </div>
      </div>

      {!account && (
        <div className="border-t border-border bg-slate-50 px-6 py-5 text-sm leading-relaxed text-slate-700">
          <p className="font-semibold text-slate-900">Before you start</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Have a phone number ready that can receive a code by SMS or a call.</li>
            <li>A window named Engazo opens. Sign in with Facebook there and choose your number.</li>
            <li>WhatsApp&apos;s own message fees are paid by you to Meta, with a payment method you add at Meta.</li>
          </ul>
        </div>
      )}
      {good && (
        <p className="border-t border-border px-6 py-4 text-sm text-muted-foreground">
          Next, write your messages under <Link href="/dashboard/automations/whatsapp/templates" className="font-medium text-brand-700 hover:underline">Templates</Link>, then switch them on under{" "}
          <Link href="/dashboard/automations/whatsapp/events" className="font-medium text-brand-700 hover:underline">Events Personalisation</Link>.
        </p>
      )}
    </section>
  );
}
