"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Copy, ShieldCheck } from "lucide-react";
import { disconnectRazorpay, saveRazorpay, testRazorpay } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

// Connect the creator's own Razorpay account. The secrets typed here are sent to the server,
// encrypted there, and never come back: this component only learns whether they are saved.
export function RazorpayForm({ keyId, hasSecret, hasWebhook, mode, webhookUrl }) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const connected = Boolean(keyId && hasSecret);

  function run(kind, fn) {
    setNotice(null);
    setBusy(kind);
    startTransition(async () => {
      try {
        await fn();
      } catch {
        setNotice({ tone: "error", text: "Network problem. Please try again." });
      } finally {
        setBusy("");
      }
    });
  }

  function save(e) {
    e.preventDefault();
    setErrors({});
    // Read from the form itself, so nothing typed before the page finished loading is lost.
    const fd = new FormData(e.currentTarget);
    const form = e.currentTarget;
    run("save", async () => {
      const res = await saveRazorpay(fd);
      if (res?.fieldErrors) setErrors(res.fieldErrors);
      if (!res?.ok) {
        setNotice({ tone: "error", text: res?.error ?? "Could not save. Please try again." });
        return;
      }
      form.elements.keySecret.value = "";
      form.elements.webhookSecret.value = "";
      toast.success("Razorpay connected");
      setNotice({ tone: "success", text: `Connected in ${res.mode} mode. Razorpay accepted your keys.` });
      router.refresh();
    });
  }

  function test() {
    run("test", async () => {
      const res = await testRazorpay();
      setNotice(res?.ok ? { tone: "success", text: `Connection works (${res.mode} mode).` } : { tone: "error", text: res?.error ?? "Test failed." });
    });
  }

  function disconnect() {
    if (!window.confirm("Disconnect Razorpay? Your saved keys will be deleted and you will not be able to sell paid offers until you connect again.")) return;
    run("disconnect", async () => {
      const res = await disconnectRazorpay();
      if (!res?.ok) {
        setNotice({ tone: "error", text: res?.error ?? "Could not disconnect." });
        return;
      }
      toast.success("Razorpay disconnected");
      router.refresh();
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast.success("Webhook URL copied");
    } catch {
      toast.error("Could not copy. Select the address and copy it.");
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-3">
        {connected ? (
          <>
            <CheckCircle2 className="h-5 w-5 text-green-600" aria-hidden />
            <p className="font-medium">Connected</p>
            <Badge variant={mode === "live" ? "default" : "secondary"}>{mode === "live" ? "Live mode" : "Test mode"}</Badge>
            <span className="text-sm text-muted-foreground">Key ID {keyId}</span>
          </>
        ) : (
          <p className="font-medium text-muted-foreground">Not connected yet</p>
        )}
      </div>
      {connected && mode === "live" && (
        <p role="note" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          These are live keys: payments will move real money into your Razorpay account.
        </p>
      )}

      <form onSubmit={save} className="space-y-5" noValidate>
        <Field label="Key ID" htmlFor="rzp-key-id" required hint="From Razorpay: Settings, API Keys. It starts with rzp_test_ or rzp_live_." error={errors.keyId}>
          <input
            id="rzp-key-id"
            name="keyId"
            defaultValue={keyId ?? ""}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(errors.keyId)}
            placeholder="rzp_test_xxxxxxxxxxxxxx"
            className={inputClass}
          />
        </Field>
        <Field
          label="Key Secret"
          htmlFor="rzp-key-secret"
          required={!connected}
          hint={connected ? "A secret is saved. Leave this empty to keep it, or enter a new one to replace it." : "Shown only once in Razorpay when you generate the key."}
          error={errors.keySecret}
        >
          <input
            id="rzp-key-secret"
            name="keySecret"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            aria-invalid={Boolean(errors.keySecret)}
            placeholder={connected ? "•••••••••••• (saved)" : ""}
            className={inputClass}
          />
        </Field>
        <Field
          label="Webhook secret"
          htmlFor="rzp-webhook"
          hint={hasWebhook ? "A webhook secret is saved. Leave empty to keep it." : "Needed so Razorpay can confirm payments to us. Set it in the steps below."}
          error={errors.webhookSecret}
        >
          <input
            id="rzp-webhook"
            name="webhookSecret"
            type="password"
            autoComplete="new-password"
            spellCheck={false}
            aria-invalid={Boolean(errors.webhookSecret)}
            placeholder={hasWebhook ? "•••••••••••• (saved)" : ""}
            className={inputClass}
          />
        </Field>

        {notice && (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={notice.tone === "error" ? "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" : "rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800"}
          >
            {notice.text}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="lg" disabled={pending || !hydrated}>
            {busy === "save" && <Spinner size={16} label="" className="text-white" />}
            {busy === "save" ? "Checking with Razorpay…" : "Save and verify"}
          </Button>
          {connected && (
            <>
              <Button type="button" variant="outline" size="lg" disabled={pending || !hydrated} onClick={test}>
                {busy === "test" && <Spinner size={16} label="" />}
                Test connection
              </Button>
              <Button type="button" variant="ghost" size="lg" disabled={pending || !hydrated} onClick={disconnect} className="text-destructive hover:text-destructive">
                Disconnect
              </Button>
            </>
          )}
        </div>
      </form>

      <section aria-labelledby="webhook-help" className="rounded-xl border border-border bg-surface p-4">
        <h3 id="webhook-help" className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden /> Set up the payment webhook
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          The webhook is how Razorpay tells us a payment succeeded, so your buyer gets access even if they close the tab.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>
            In Razorpay, open <span className="font-medium">Settings, Webhooks, Add new webhook</span>.
          </li>
          <li>
            Paste this URL as the webhook URL:
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background px-3 py-2 text-xs">{webhookUrl}</code>
              <Button type="button" variant="outline" size="lg" onClick={copy} aria-label="Copy webhook URL">
                <Copy aria-hidden /> Copy
              </Button>
            </div>
          </li>
          <li>
            Choose a secret, type it in Razorpay, then paste the same secret in the <span className="font-medium">Webhook secret</span> box above.
          </li>
          <li>
            Turn on these events: <span className="font-medium">payment.captured</span>, <span className="font-medium">order.paid</span> and <span className="font-medium">refund.processed</span>.
          </li>
        </ol>
        {webhookUrl.startsWith("http://localhost") && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            This address only works on your own computer. Razorpay cannot reach it, so for testing on your machine use a public tunnel address (for example from ngrok) in place of localhost.
          </p>
        )}
      </section>
    </div>
  );
}
