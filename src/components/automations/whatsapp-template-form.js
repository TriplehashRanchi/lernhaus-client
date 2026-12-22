"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { sendTemplateForApproval } from "@/app/dashboard/automations/whatsapp-actions";
import { ChatBackdrop, WhatsappBubble } from "@/components/automations/whatsapp-preview";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ATTACHMENTS, BODY_MAX, BUTTON_MAX, CATEGORIES, NAME_MAX, WHATSAPP_EVENTS, WHATSAPP_KINDS } from "@/lib/whatsapp-meta";
import { cn } from "@/lib/utils";

const TEMPLATES = "/dashboard/automations/whatsapp/templates";
const select = "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-red-500";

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

// Write a new template and send it to WhatsApp for approval, with the message shown as the student will see it.
//   initial: the template being copied ("Clone"), or the event chosen on the Events page
export function WhatsappTemplateForm({ initial = {} }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const bodyRef = useRef(null);
  const [kind, setKind] = useState(WHATSAPP_EVENTS[initial.kind] ? initial.kind : WHATSAPP_KINDS[0]);
  const [name, setName] = useState(initial.name ?? "");
  const [body, setBody] = useState(initial.body ?? "");
  const [buttonText, setButtonText] = useState(initial.buttonText ?? "");
  const [buttonUrl, setButtonUrl] = useState(initial.buttonUrl ?? "");
  const [category, setCategory] = useState(initial.category ?? "UTILITY");
  // The file above the text: its kind, and where it was uploaded to.
  const [headerType, setHeaderType] = useState(ATTACHMENTS[initial.headerType] ? initial.headerType : "");
  const [file, setFile] = useState(initial.headerUrl ? { url: initial.headerUrl, name: initial.headerName ?? "" } : null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});

  // Uploads the chosen file straight away, so the preview shows it and "Send for approval" has its link.
  async function upload(e) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const rule = ATTACHMENTS[headerType];
    if (picked.size > rule.maxMb * 1024 * 1024) return toast.error(`${rule.label}: the file must be ${rule.maxMb} MB or smaller.`);
    setUploading(true);
    try {
      const data = new FormData();
      data.set("type", headerType);
      data.set("file", picked);
      const res = await fetch("/api/dashboard/whatsapp-attachment", { method: "POST", body: data });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.url) return toast.error(json?.error ?? "The file could not be uploaded. Please try again.");
      setFile({ url: json.url, name: json.name });
      setErrors((old) => ({ ...old, headerType: undefined }));
    } catch {
      toast.error("Network problem. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  // Puts {{variable}} where the cursor is.
  function insert(variable) {
    const el = bodyRef.current;
    const text = `{{${variable}}}`;
    const at = el ? el.selectionStart : body.length;
    const end = el ? el.selectionEnd : body.length;
    setBody(body.slice(0, at) + text + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + text.length, at + text.length);
    });
  }

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await sendTemplateForApproval({ kind, name, body, buttonText, buttonUrl, category, headerType, headerUrl: file?.url ?? "", headerName: file?.name ?? "" }).catch(() => null);
      if (!res?.ok) {
        setErrors(res?.fieldErrors ?? {});
        return toast.error(res?.error ?? "Network problem. Please try again.");
      }
      toast.success("Sent to WhatsApp for approval");
      router.push(TEMPLATES);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <Link href={TEMPLATES} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Templates
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Create new template</h1>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form onSubmit={submit} className="space-y-5 rounded-2xl border border-border bg-background p-6">
          <Field id="wa-kind" label="Template For" hint={WHATSAPP_EVENTS[kind].when} error={errors.kind}>
            <select id="wa-kind" value={kind} onChange={(e) => setKind(e.target.value)} aria-invalid={Boolean(errors.kind)} className={select}>
              {WHATSAPP_KINDS.map((k) => (
                <option key={k} value={k}>
                  {WHATSAPP_EVENTS[k].title}
                </option>
              ))}
            </select>
          </Field>

          <Field id="wa-name" label="Template Name" hint="Lower-case letters, numbers and underscores. Students don't see it." error={errors.name}>
            <Input
              id="wa-name"
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))}
              maxLength={NAME_MAX}
              placeholder="order_confirmed"
              aria-invalid={Boolean(errors.name)}
              className="h-11"
            />
          </Field>

          <Field id="wa-attachment" label="Attachment Type" hint={headerType ? `${ATTACHMENTS[headerType].formats.replace(/^an? /, "").replace(/^./, (c) => c.toUpperCase())}, up to ${ATTACHMENTS[headerType].maxMb} MB. It is sent above the text of every message.` : "A file shown above the text of the message."} error={errors.headerType}>
            <select
              id="wa-attachment"
              value={headerType}
              onChange={(e) => {
                setHeaderType(e.target.value);
                setFile(null);
              }}
              aria-invalid={Boolean(errors.headerType)}
              className={select}
            >
              <option value="">None</option>
              {Object.entries(ATTACHMENTS).map(([value, a]) => (
                <option key={value} value={value}>
                  {a.label}
                </option>
              ))}
            </select>
            {headerType && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3">
                <label className={cn("inline-flex h-9 cursor-pointer items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted", uploading && "pointer-events-none opacity-60")}>
                  {uploading ? "Uploading…" : file ? "Change file" : "Choose file"}
                  <input type="file" accept={ATTACHMENTS[headerType].accept} onChange={upload} disabled={uploading} className="sr-only" />
                </label>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{file ? file.name || "File uploaded" : "No file chosen"}</span>
              </div>
            )}
          </Field>

          <Field id="wa-body" label="Message Body" hint={`Wrap words in *stars* to make them bold. ${body.length}/${BODY_MAX}`} error={errors.body}>
            <textarea
              ref={bodyRef}
              id="wa-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={BODY_MAX}
              rows={7}
              placeholder={"Hi {{name}}, thank you for joining *{{offer}}*. You can start learning now."}
              aria-invalid={Boolean(errors.body)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-red-500"
            />
          </Field>

          <div className="rounded-xl bg-surface p-4">
            <p className="text-sm font-semibold">Variables</p>
            <p className="mt-0.5 text-sm text-muted-foreground">Click one to add it to the message. It is filled in for each student.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {WHATSAPP_EVENTS[kind].variables.map((v) => (
                <button key={v} type="button" onClick={() => insert(v)} className="rounded-full border border-border bg-background px-3 py-1 font-mono text-xs hover:border-primary hover:text-brand-700">
                  {`{{${v}}}`}
                </button>
              ))}
            </div>
          </div>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold">
              CTA Button <span className="font-normal text-muted-foreground">(optional)</span>
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="wa-button" label="Button Name" error={errors.buttonText}>
                <Input id="wa-button" value={buttonText} onChange={(e) => setButtonText(e.target.value)} maxLength={BUTTON_MAX} placeholder="Start learning" aria-invalid={Boolean(errors.buttonText)} className="h-11" />
              </Field>
              <Field id="wa-link" label="Button Link" error={errors.buttonUrl}>
                <Input id="wa-link" type="url" value={buttonUrl} onChange={(e) => setButtonUrl(e.target.value)} placeholder="https://" aria-invalid={Boolean(errors.buttonUrl)} className="h-11" />
              </Field>
            </div>
          </fieldset>

          <Field id="wa-category" label="Message Category" hint={CATEGORIES.find((c) => c.value === category)?.hint} error={errors.category}>
            <select id="wa-category" value={category} onChange={(e) => setCategory(e.target.value)} aria-invalid={Boolean(errors.category)} className={select}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <p className="max-w-sm text-sm text-muted-foreground">WhatsApp reviews every template. After approval it can&apos;t be edited, only copied.</p>
            <Button type="submit" disabled={pending || uploading} className="h-11 px-5">
              {pending ? "Sending…" : "Send for Approval to WhatsApp Team"}
            </Button>
          </div>
        </form>

        <aside className={cn("overflow-hidden rounded-2xl border border-border bg-background lg:sticky lg:top-6")}>
          <p className="px-5 py-4 text-sm font-semibold">Preview</p>
          <ChatBackdrop className="min-h-72 pl-6">
            <WhatsappBubble body={body} buttonText={buttonText} header={headerType ? { type: headerType, url: file?.url, name: file?.name } : null} />
          </ChatBackdrop>
          <p className="px-5 py-3 text-xs text-muted-foreground">The details are examples. Each student gets their own.</p>
        </aside>
      </div>
    </div>
  );
}
